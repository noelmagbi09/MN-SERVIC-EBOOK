'use strict';

/**
 * Test de fumée du front-end : charge la vraie `index.html` dans jsdom,
 * exécute les modules dans l'ordre du document et parcourt les scénarios
 * critiques (comptes, migration, panier, commande, back-office, XSS, modales).
 *
 *   node --test tests/frontend.smoke.test.js
 */

const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = path.resolve(__dirname, '..');

const SCRIPTS = [
  'js/core/utils.js',
  'js/core/security.js',
  'js/core/sales.js',
  'js/core/ebook-store.js',
  'js/ui.js',
  'js/books-data.js',
  'js/reader.js',
  'js/checkout.js',
  'js/admin.js',
  'js/app.js'
];

function check(condition, message) {
  assert.ok(condition, message);
  console.log(`  ✓ ${message}`);
}

function createApp() {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (error) => {
    if (!/Not implemented: window\.scrollTo|Could not parse CSS/.test(error.message)) {
      errors.push(error.message);
    }
  });
  virtualConsole.on('error', (...args) => errors.push(`console.error: ${args.join(' ')}`));

  // Les scripts externes (CDN) restent hors ligne : seuls les modules locaux sont injectés.
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
    .replace(/<script[^>]*src="https?:[^>]*><\/script>/g, '')
    .replace(/<script src="js\/[^>]*><\/script>/g, '');

  const dom = new JSDOM(html, {
    url: 'http://localhost:4173/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole,
    // Le CDN Tailwind n'est pas chargé : on fournit son objet de configuration.
    beforeParse(win) {
      win.tailwind = { config: {} };
    }
  });

  const { window } = dom;
  window.scrollTo = () => {};
  window.matchMedia = window.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {} }));
  window.confirm = () => true;
  window.open = () => null;
  window.URL.createObjectURL = () => 'blob:test';
  window.URL.revokeObjectURL = () => {};
  // Un lien `download` déclencherait une navigation (non implémentée par jsdom).
  const nativeClick = window.HTMLAnchorElement.prototype.click;
  window.HTMLAnchorElement.prototype.click = function click() {
    if (this.hasAttribute('download')) return;
    return nativeClick.call(this);
  };

  SCRIPTS.forEach((file) => {
    const script = window.document.createElement('script');
    script.textContent = fs.readFileSync(path.join(ROOT, file), 'utf8');
    window.document.body.appendChild(script);
  });

  // Les déclarations `const` globales ne sont pas des propriétés de window.
  window.App = window.eval('App');
  window.CheckoutModule = window.eval('CheckoutModule');
  window.AdminModule = window.eval('AdminModule');
  window.ReaderModule = window.eval('ReaderModule');

  return { window, errors };
}

test('parcours complet de la boutique', { timeout: 60000 }, async () => {
  const { window, errors } = createApp();
  const document = window.document;

  const App = window.App;
  const S = window.MNESecurity;
  await App.init();

  check(Array.isArray(App.books) && App.books.length === 12, `catalogue chargé (${App.books.length} livres)`);
  check(window.document.querySelectorAll('#books-grid article').length > 0, 'grille du catalogue rendue');
  check(window.document.getElementById('catalogue-count-badge').textContent.includes('12'), 'compteur du catalogue à jour');
  check(App.adminNeedsSetup === true, 'un mot de passe administrateur doit être défini au premier lancement');

  // Bannière : couvertures locales, recherche principale et réinitialisation
  const heroCovers = Array.from(document.querySelectorAll('.hero-stack img'));
  check(heroCovers.length === 3, 'bannière : trois couvertures empilées');
  check(heroCovers.every((img) => /^covers\/mne-bk-\d{3}\.svg$/.test(img.getAttribute('src'))),
    'bannière : couvertures locales (nettes et hors connexion)');

  const heroInput = document.getElementById('hero-search-input');
  check(Boolean(heroInput), 'barre de recherche visible dans la bannière');
  heroInput.value = 'kourouma';
  heroInput.dispatchEvent(new window.Event('input', { bubbles: true }));
  await new Promise((resolve) => setTimeout(resolve, 280));
  check(document.querySelectorAll('#books-grid article').length === 1, 'recherche depuis la bannière filtrée');
  check(document.getElementById('catalogue-count-badge').textContent.includes('1'), 'compteur mis à jour après recherche');
  check(document.getElementById('search-input').value === 'kourouma', 'champs de recherche synchronisés');

  App.searchFromHero('Aya de Yopougon');
  await new Promise((resolve) => setTimeout(resolve, 60));
  check(document.querySelectorAll('#books-grid article').length === 1, 'recherche via le formulaire de la bannière');

  App.resetFilters();
  await new Promise((resolve) => setTimeout(resolve, 80));
  check(document.querySelectorAll('#books-grid article').length === 12, 'filtres réinitialisés (12 livres)');
  check(heroInput.value === '', 'champ de recherche vidé après réinitialisation');
  check(document.querySelectorAll('.book-card .book-cover-img').length === 12, 'chaque carte affiche sa couverture');

  // Inscription client
  await App.registerClient('Kouamé Jean-Marc', 'jean.kouame@gmail.com', '0708091011', '26', 'ClientTest1');
  check(App.currentUser && App.currentUser.email === 'jean.kouame@gmail.com', 'inscription client réussie');
  check(App.currentUser.password === undefined, 'aucun mot de passe en clair sur le compte');
  check(await S.verifyPassword('ClientTest1', App.currentUser), 'mot de passe haché vérifiable');

  // Panier
  App.addToCart('mne-bk-001', 'DIGITAL');
  App.addToCart('mne-bk-001', 'PHYSICAL');
  check(App.cart.length === 2, 'deux formats ajoutés au panier');
  const totals = App.cartDetails();
  check(totals.total === 3000 + 6500 + 1500, `total panier correct (${totals.total})`);

  // Stock : mne-bk-009 a 10 exemplaires
  for (let i = 0; i < 12; i += 1) App.addToCart('mne-bk-009', 'PHYSICAL');
  const stockLine = App.cart.find((line) => line.bookId === 'mne-bk-009');
  check(!stockLine || stockLine.quantity <= 10, `stock papier respecté (${stockLine ? stockLine.quantity : 0})`);
  App.cart = App.cart.filter((line) => line.bookId !== 'mne-bk-009');
  App.saveCartToStorage();

  // Favoris
  App.toggleWishlist('mne-bk-002');
  check(App.wishlist.includes('mne-bk-002'), 'favori ajouté');
  App.switchTab('wishlist');
  check(!window.document.getElementById('view-wishlist').classList.contains('hidden'), 'onglet favoris accessible');

  // Déconnexion puis configuration du mot de passe administrateur
  App.logoutUser();
  await App.loginUser('noelmagbi09@gmail.com', 'un-mot-de-passe-quelconque');
  check(!window.document.getElementById('admin-setup-modal').classList.contains('hidden'),
    'la fenêtre de configuration admin s’ouvre au premier lancement');

  await App.configureAdminPassword('AdminSecurise@2026', 'AdminSecurise@2026');
  check(App.currentUser && App.currentUser.role === 'admin', 'session administrateur ouverte');
  check(App.currentUser.hash && App.currentUser.password === undefined, 'mot de passe administrateur haché');
  const stored = JSON.parse(window.localStorage.getItem('mne_users'));
  check(stored.every((user) => !user.password), 'aucun mot de passe en clair dans le stockage local');
  const session = JSON.parse(window.localStorage.getItem('mne_session'));
  check(!('hash' in session) && !('password' in session), 'session sans donnée sensible');

  // Back-office
  await App.switchTab('admin');
  check(window.document.getElementById('admin-stat-books').textContent === '12', 'statistiques : 12 livres');
  check(window.document.getElementById('admin-orders-table-body').textContent.includes('Aucune commande'),
    'aucune commande fictive affichée');

  // Reconnexion administrateur
  App.logoutUser();
  await App.loginUser('0546428848', 'mauvais-mot-de-passe');
  check(!App.currentUser, 'mauvais mot de passe refusé');
  await App.loginUser('0546428848', 'AdminSecurise@2026');
  check(App.currentUser && App.currentUser.role === 'admin', 'connexion admin par téléphone réussie');

  // Changement de mot de passe administrateur
  const change = await App.changeAdminPassword('AdminSecurise@2026', 'NouveauAdmin@2026', 'NouveauAdmin@2026');
  check(change.success === true, 'changement de mot de passe administrateur');
  App.logoutUser();
  await App.loginUser('noelmagbi09@gmail.com', 'AdminSecurise@2026');
  check(!App.currentUser, 'ancien mot de passe refusé après changement');
  await App.loginUser('noelmagbi09@gmail.com', 'NouveauAdmin@2026');
  check(App.currentUser && App.currentUser.role === 'admin', 'nouveau mot de passe accepté');

  // Checkout : validation puis commande
  App.addToCart('mne-bk-003', 'DIGITAL');
  window.CheckoutModule.open();
  window.document.getElementById('cust-name').value = 'Aïcha Traoré';
  window.document.getElementById('cust-email').value = 'adresse-invalide';
  window.document.getElementById('cust-phone').value = '0708091011';
  window.document.getElementById('cust-age').value = '30';
  window.document.getElementById('cust-address').value = 'Cocody Angré 8e tranche';
  const invalid = window.CheckoutModule.validateForm();
  check(invalid.valid === false, 'email invalide bloqué au checkout');

  window.document.getElementById('cust-email').value = 'aicha.traore@gmail.com';
  window.CheckoutModule.processPayment();
  await new Promise((resolve) => setTimeout(resolve, 900));
  check(App.orders.length === 1, 'commande enregistrée');
  const order = App.orders[0];
  check(order.customer.email === 'aicha.traore@gmail.com', 'coordonnées client enregistrées');
  check(/En attente/.test(order.paymentStatus), `statut de paiement honnête (${order.paymentStatus})`);
  check(App.library.length >= 1, 'livre ajouté à la bibliothèque');
  check(App.cart.length === 0, 'panier vidé après commande');
  check(window.document.getElementById('success-order-id').textContent === order.id, 'écran de confirmation affiché');

  // Téléchargement de l'extrait
  window.CheckoutModule.downloadSample('mne-bk-003');
  check(true, 'téléchargement de l’extrait sans erreur');

  // Suppression d'un livre
  const before = App.books.length;
  window.AdminModule.refreshView();
  window.AdminModule.deleteBook('mne-bk-012');
  check(App.books.length === before - 1, 'livre supprimé du catalogue');

  // Échappement : un titre malveillant ne doit pas créer d'élément
  App.books.push(App.sanitizeBook({
    id: 'mne-bk-xss', title: '<img src=x onerror="window.__xss=1">', author: 'Test', category: 'africaine',
    digitalPrice: 1000, physicalPrice: 0, isDigital: true, description: 'Description de test suffisamment longue.'
  }));
  App.renderCatalogue();
  check(window.__xss === undefined, 'aucune exécution de script via un titre de livre');
  check(!window.document.querySelector('#books-grid img[onerror]'), 'balise injectée échappée');

  // Modales : ouverture / fermeture sans erreur
  App.logoutUser();
  App.openBookDetail('mne-bk-001');
  check(!window.document.getElementById('book-detail-modal').classList.contains('hidden'),
    'fiche produit ouverte');
  App.closeBookDetail();
  check(window.document.getElementById('book-detail-modal').classList.contains('hidden'),
    'fiche produit fermée');

  window.ReaderModule.open('mne-bk-001');
  check(!window.document.getElementById('reader-modal').classList.contains('hidden'), 'lecteur d’extrait ouvert');
  window.ReaderModule.close();
  check(window.document.getElementById('reader-modal').classList.contains('hidden'), 'lecteur d’extrait fermé');

  window.document.getElementById('header-cart-btn').click();
  check(!window.document.getElementById('cart-drawer').classList.contains('hidden'), 'panier latéral ouvert');
  window.document.getElementById('cart-close-btn').click();

  App.openAuthModal();
  await new Promise((resolve) => setTimeout(resolve, 30));
  check(window.document.getElementById('auth-modal').getAttribute('aria-hidden') === 'false',
    'modale de connexion accessible (aria-hidden=false)');
  window.document.getElementById('auth-modal-close').click();
  check(window.document.getElementById('auth-modal').classList.contains('hidden'), 'modale de connexion fermée');

  await App.loginUser('noelmagbi09@gmail.com', 'NouveauAdmin@2026');
  await App.switchTab('admin');
  window.AdminModule.openBookModal();
  check(!window.document.getElementById('admin-book-modal').classList.contains('hidden'),
    'formulaire livre ouvert');
  window.document.getElementById('admin-book-form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise((resolve) => setTimeout(resolve, 50));
  check(!window.document.getElementById('admin-book-modal').classList.contains('hidden'),
    'formulaire incomplet refusé');
  window.AdminModule.closeBookModal();

  // Back-office : stocks, clients, paiements, fichiers et création de livre
  const U = window.MNEUtils;
  const firstOrder = App.orders[0];
  check(firstOrder && window.document.getElementById('admin-orders-table-body').textContent.includes(firstOrder.id),
    'commande réelle listée dans le back-office');
  check(window.document.getElementById('admin-stat-pending').textContent === U.formatFCFA(firstOrder.total),
    'revenus en attente calculés depuis les commandes');

  window.AdminModule.setPaymentStatus(firstOrder.id, 'paid');
  check(window.document.getElementById('admin-stat-revenue').textContent === U.formatFCFA(firstOrder.total),
    'revenus confirmés mis à jour après paiement');
  check(window.document.getElementById('admin-orders-table-body').textContent.includes('Payé'),
    'statut de paiement affiché dans le tableau');

  const stockBook = App.books.find((book) => book.isPhysical);
  const initialStock = Number(stockBook.stockQuantity) || 0;
  window.AdminModule.setStock(stockBook.id, initialStock + 4);
  check(stockBook.stockQuantity === initialStock + 4, 'stock ajusté manuellement');
  window.AdminModule.adjustStock(stockBook.id, -1);
  check(stockBook.stockQuantity === initialStock + 3, 'boutons +/- du stock opérationnels');
  window.AdminModule.setStock(stockBook.id, initialStock);
  check(stockBook.stockQuantity === initialStock, 'stock remis à sa valeur initiale');

  const clientAccount = App.users.find((user) => user.role === 'client');
  window.AdminModule.renderClientsTable();
  check(clientAccount && window.document.getElementById('admin-clients-table-body').textContent.includes(clientAccount.fullName),
    'clients listés avec leurs commandes');
  window.AdminModule.openClientModal(clientAccount.id);
  check(!window.document.getElementById('admin-client-modal').classList.contains('hidden'),
    'fiche client ouverte');
  check(window.document.getElementById('admin-client-modal-content').textContent.includes(clientAccount.email),
    'fiche client : email affiché');
  window.AdminModule.closeClientModal();
  check(window.document.getElementById('admin-client-modal').classList.contains('hidden'),
    'fiche client fermée');

  window.AdminModule.openOrderModal(firstOrder.id);
  check(!window.document.getElementById('admin-order-modal').classList.contains('hidden'),
    'détail de commande ouvert');
  check(window.document.getElementById('admin-order-modal-content').textContent.includes(firstOrder.customer.name),
    'détail de commande : client affiché');
  window.AdminModule.closeOrderModal();

  // Import de fichier : format refusé puis PDF accepté
  window.AdminModule.handleSelectedFile({ name: 'virus.exe', size: 2048, type: 'application/x-msdownload' });
  check(window.AdminModule.stagedFile === null, 'fichier non PDF/EPUB refusé');
  window.AdminModule.handleSelectedFile({ name: 'mon-livre.pdf', size: 4096, type: 'application/pdf' });
  check(window.AdminModule.stagedFile && window.AdminModule.stagedFile.name === 'mon-livre.pdf',
    'fichier PDF accepté pour import');
  check(!window.document.getElementById('admin-file-badge').classList.contains('hidden'),
    'badge du fichier importé affiché');

  // Création d'un livre complet
  const booksBefore = App.books.length;
  window.AdminModule.openBookModal();
  window.document.getElementById('b-title').value = 'Livre de test administrateur';
  window.document.getElementById('b-author').value = 'Awa Koné';
  window.document.getElementById('b-cover').value = 'covers/mne-bk-001.svg';
  window.document.getElementById('b-digital-price').value = '3000';
  window.document.getElementById('b-physical-price').value = '7000';
  window.document.getElementById('b-stock').value = '9';
  window.document.getElementById('b-desc').value = 'Description de test suffisamment longue pour être acceptée.';
  window.AdminModule.handleSelectedFile({ name: 'mon-livre.pdf', size: 4096, type: 'application/pdf' });
  window.document.getElementById('admin-book-form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise((resolve) => setTimeout(resolve, 120));
  const created = App.books.find((book) => book.title === 'Livre de test administrateur');
  check(App.books.length === booksBefore + 1 && Boolean(created), 'livre ajouté au catalogue');
  check(created.digitalFileName === 'mon-livre.pdf', 'référence du fichier PDF enregistrée');
  check(created.digitalFileStored === false, 'stockage binaire indisponible signalé sans bloquer la création');
  check(created.stockQuantity === 9 && created.physicalPrice === 7000, 'prix et stock du nouveau livre conservés');
  check(window.document.getElementById('admin-book-modal').classList.contains('hidden'),
    'formulaire refermé après création');

  // Export CSV
  window.AdminModule.exportOrders();
  window.AdminModule.exportClients();
  window.AdminModule.exportSales();

  // Téléchargement client : repli sur l'extrait sans fichier importé
  await App.downloadEbook('mne-bk-001');

  window.AdminModule.deleteBook(created.id);
  check(App.books.length === booksBefore, 'livre de test supprimé après vérification');

  window.AdminModule.openSendEmailModal(App.orders[0].id);
  check(!window.document.getElementById('admin-email-modal').classList.contains('hidden'),
    'modale d’envoi d’e-mail ouverte');
  window.AdminModule.closeEmailModal();
  App.logoutUser();

  // Compatibilité : un ancien compte avec mot de passe en clair doit survivre
  window.localStorage.setItem('mne_users', JSON.stringify([{
    id: 'usr_legacy', fullName: 'Ancien Client', email: 'ancien@gmail.com',
    phone: '+225 01 02 03 04 05', age: 40, password: 'AncienCompte1', role: 'client'
  }]));
  window.localStorage.removeItem('mne_session');
  App.loadState();
  const legacyBefore = App.users.find((user) => user.email === 'ancien@gmail.com');
  check(legacyBefore && legacyBefore.password === 'AncienCompte1',
    'compte historique conservé avant migration');
  await App.migrateLegacyAccounts();
  const legacyAfter = App.users.find((user) => user.email === 'ancien@gmail.com');
  check(legacyAfter && !legacyAfter.password && legacyAfter.hash, 'compte historique migré vers un hachage');
  await App.loginUser('ancien@gmail.com', 'AncienCompte1');
  check(App.currentUser && App.currentUser.email === 'ancien@gmail.com',
    'connexion possible avec l’ancien mot de passe migré');


  assert.deepEqual(errors, [], `aucune erreur JavaScript inattendue (${errors.join(' | ') || 'aucune'})`);
  window.close();
});
