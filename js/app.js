/* ==============================================================================
   APPLICATION PRINCIPALE FRONTEND - MN SERVIC EBOOK
   - Authentification locale avec mots de passe hachés (PBKDF2), aucun secret en clair
   - Rendu HTML échappé (protection XSS), validation des données
   - Catalogue, panier, favoris, bibliothèque, back-office
   ============================================================================== */

const U = window.MNEUtils;
const Security = window.MNESecurity;

const STORAGE_KEYS = Object.freeze({
  books: 'mne_books',
  cart: 'mne_cart',
  wishlist: 'mne_wishlist',
  library: 'mne_library',
  orders: 'mne_orders',
  users: 'mne_users',
  session: 'mne_session',
  legacySession: 'mne_current_user',
  meta: 'mne_meta'
});

const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 jours
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCK_MS = 60 * 1000;

const esc = U.escapeHtml;
const formatPrice = U.formatFCFA;

const App = {
  books: [],
  cart: [],
  wishlist: [],
  library: [],
  orders: [],
  users: [],
  currentUser: null,
  adminNeedsSetup: false,
  activeTab: 'catalogue',
  selectedCategory: 'all',
  selectedFormat: 'all',
  selectedOrigin: 'all',
  searchQuery: '',
  loginAttempts: new Map(),

  /* ------------------------------------------------------------------ INIT */
  async init() {
    if (window.UI) UI.init();

    this.loadState();

    let migrationOk = true;
    try {
      await this.migrateLegacyAccounts();
    } catch (error) {
      migrationOk = false;
      console.warn('Migration des comptes impossible :', error);
    }
    // On n'enregistre les comptes qu'après migration (sinon un ancien mot de
    // passe en clair serait effacé avant d'avoir pu être haché).
    if (migrationOk) this.saveUsersToStorage();

    // Les modules créent leurs modales : on les enregistre ensuite.
    ReaderModule.init();
    CheckoutModule.init();
    AdminModule.init();
    this.registerModals();

    this.renderCategoryPills();
    this.renderCatalogue();
    this.renderWishlist();
    this.renderLibrary();
    this.updateCartBadge();
    this.updateUserUI();
    this.bindGlobalEvents();
    this.refreshAdminSetupHint();

    if (window.lucide) lucide.createIcons();

    this.registerServiceWorker();
  },

  registerServiceWorker() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((error) => {
        console.info('Service worker non enregistré :', error && error.message);
      });
    });
  },

  registerModals() {
    if (!window.UI) return;
    UI.registerModal('auth-modal', { onClose: () => this.closeAuthModal() });
    UI.registerModal('admin-setup-modal', { onClose: () => this.closeAdminSetup() });
    UI.registerModal('book-detail-modal', { onClose: () => this.closeBookDetail() });
    UI.registerModal('admin-book-modal', { onClose: () => AdminModule.closeBookModal() });
    UI.registerModal('admin-email-modal', { onClose: () => AdminModule.closeEmailModal() });
    UI.registerModal('admin-order-modal', { onClose: () => AdminModule.closeOrderModal() });
    UI.registerModal('admin-client-modal', { onClose: () => AdminModule.closeClientModal() });
    UI.registerModal('reader-modal', { onClose: () => ReaderModule.close() });
    UI.registerModal('checkout-modal', { onClose: () => CheckoutModule.close() });
  },

  /* --------------------------------------------------------------- DONNÉES */
  loadState() {
    this.books = this.loadBooks();
    this.users = this.loadUsers();
    this.cart = this.loadCart();
    this.wishlist = this.loadWishlist();
    this.library = this.loadLibrary();
    this.orders = this.loadOrders();
    this.restoreSession();
    this.persistAll();
  },

  loadBooks() {
    const saved = U.safeJsonParse(localStorage.getItem(STORAGE_KEYS.books), null);
    const source = Array.isArray(saved) && saved.length ? saved : INITIAL_BOOKS;
    const seen = new Set();
    return source.map((raw, index) => this.sanitizeBook(raw, index)).filter((book) => {
      if (!book || seen.has(book.id)) return false;
      seen.add(book.id);
      return true;
    });
  },

  sanitizeBook(raw, index = 0) {
    if (!raw || typeof raw !== 'object') return null;

    const categoryIds = CATEGORIES.map((category) => category.id);
    const category = categoryIds.includes(raw.category) && raw.category !== 'all' ? raw.category : 'africaine';
    const categoryMeta = CATEGORIES.find((item) => item.id === category);

    const id = U.sanitizeId(raw.id) || `mne-bk-auto-${index}`;
    const digitalPrice = Math.max(0, Math.round(Number(raw.digitalPrice) || 0));
    const physicalPrice = Math.max(0, Math.round(Number(raw.physicalPrice) || 0));
    const isDigital = raw.isDigital !== false && digitalPrice > 0;
    const isPhysical = Boolean(raw.isPhysical) && physicalPrice > 0;

    return {
      id,
      title: U.sanitizeText(raw.title, 255) || 'Titre inconnu',
      author: U.sanitizeText(raw.author, 180) || 'Auteur inconnu',
      category,
      categoryName: U.sanitizeText(raw.categoryName, 100) || (categoryMeta ? categoryMeta.name : 'Général'),
      origin: raw.origin === 'Européenne' || raw.origin === 'Internationale' ? raw.origin : 'Africaine',
      description: U.sanitizeText(raw.description, 1500),
      excerpt: U.sanitizeText(raw.excerpt, 8000) || 'Extrait non disponible pour cet ouvrage.',
      isbn: U.sanitizeText(raw.isbn, 20),
      publisher: U.sanitizeText(raw.publisher, 150),
      publicationYear: U.clamp(Number(raw.publicationYear) || 0, 0, 2100),
      pages: Math.max(1, Math.round(Number(raw.pages) || 1)),
      language: U.sanitizeText(raw.language, 60) || 'Français',
      cover: U.sanitizeImageUrl(raw.cover, FALLBACK_COVER),
      isDigital,
      digitalPrice,
      digitalFileName: U.sanitizeText(raw.digitalFileName, 255),
      digitalFileSizeFormatted: U.sanitizeText(raw.digitalFileSizeFormatted, 40),
      digitalFileStored: Boolean(raw.digitalFileStored),
      digitalFormat: ['PDF', 'EPUB', 'MOBI', 'MP3', 'AUDIO'].includes(raw.digitalFormat) ? raw.digitalFormat : 'PDF',
      isPhysical,
      physicalPrice,
      stockQuantity: U.clamp(Number(raw.stockQuantity) || 0, 0, 100000),
      rating: U.clamp(Number(raw.rating) || 5, 0, 5),
      reviewsCount: Math.max(0, Math.round(Number(raw.reviewsCount) || 0)),
      isBestseller: Boolean(raw.isBestseller),
      isFeatured: Boolean(raw.isFeatured)
    };
  },

  sanitizeUser(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id = U.sanitizeId(raw.id);
    if (!id) return null;

    const email = typeof raw.email === 'string' ? raw.email.trim().toLowerCase() : '';
    if (!U.isValidEmail(email)) return null;

    const user = {
      id,
      fullName: U.sanitizeText(raw.fullName, 150) || 'Utilisateur',
      email,
      phone: U.normalizePhone(raw.phone) ? U.formatPhone(raw.phone) : '',
      age: U.isValidAge(raw.age) ? Number(raw.age) : null,
      role: raw.role === 'admin' ? 'admin' : 'client',
      createdAt: raw.createdAt ? String(raw.createdAt) : ''
    };

    if (raw.hash && raw.salt) {
      user.algo = String(raw.algo || Security.ALGO);
      user.iterations = Number(raw.iterations) || 0;
      user.salt = String(raw.salt);
      user.hash = String(raw.hash);
    }
    return user;
  },

  loadUsers() {
    const saved = U.safeJsonParse(localStorage.getItem(STORAGE_KEYS.users), []);
    const users = (Array.isArray(saved) ? saved : []).map((raw) => this.sanitizeUser(raw)).filter(Boolean);

    // Les anciens comptes (mot de passe en clair) doivent rester migrables :
    // on les réintègre avec leurs champs d'origine, la migration se fera plus bas.
    const legacy = (Array.isArray(saved) ? saved : []).filter(
      (raw) => raw && typeof raw.password === 'string' && raw.password && !raw.hash
    );
    legacy.forEach((raw) => {
      // `sanitizeUser` n'expose jamais le mot de passe : on le rattache
      // explicitement au compte correspondant pour pouvoir le migrer.
      const existing = users.find((item) => item.id === U.sanitizeId(raw.id));
      if (existing) {
        existing.password = String(raw.password);
        return;
      }
      const user = this.sanitizeUser(raw);
      if (user) {
        user.password = String(raw.password);
        users.push(user);
      }
    });

    let admin = users.find((user) => user.role === 'admin');
    if (!admin) {
      admin = Object.assign({}, DEFAULT_ADMIN);
      users.unshift(admin);
    } else {
      // Le rôle et l'adresse de l'administrateur restent verrouillés.
      admin.role = 'admin';
      admin.email = DEFAULT_ADMIN.email;
      admin.phone = admin.phone || DEFAULT_ADMIN.phone;
      admin.fullName = admin.fullName || DEFAULT_ADMIN.fullName;
    }

    this.adminNeedsSetup = !admin.hash && !admin.password;
    return users;
  },

  loadCart() {
    const saved = U.safeJsonParse(localStorage.getItem(STORAGE_KEYS.cart), []);
    if (!Array.isArray(saved)) return [];
    const lines = [];
    saved.forEach((raw) => {
      if (!raw || typeof raw !== 'object') return;
      const bookId = U.sanitizeId(raw.bookId || (raw.book && raw.book.id));
      if (!bookId || !this.getBookById(bookId)) return;
      const format = U.normalizeFormat(raw.format);
      const quantity = U.clamp(Math.round(Number(raw.quantity) || 1), 1, 99);
      const existing = lines.find((line) => line.bookId === bookId && line.format === format);
      if (existing) existing.quantity = Math.min(99, existing.quantity + quantity);
      else lines.push({ bookId, format, quantity });
    });
    return lines;
  },

  loadWishlist() {
    const saved = U.safeJsonParse(localStorage.getItem(STORAGE_KEYS.wishlist), []);
    if (!Array.isArray(saved)) return [];
    return Array.from(new Set(saved
      .map((id) => U.sanitizeId(id))
      .filter((id) => id && this.getBookById(id))));
  },

  loadLibrary() {
    const saved = U.safeJsonParse(localStorage.getItem(STORAGE_KEYS.library), []);
    if (!Array.isArray(saved)) return [];
    const seen = new Set();
    return saved.map((raw) => {
      if (!raw || typeof raw !== 'object') return null;
      const id = U.sanitizeId(raw.id);
      if (!id || seen.has(id)) return null;
      seen.add(id);
      return {
        id,
        title: U.sanitizeText(raw.title, 255) || 'Livre',
        author: U.sanitizeText(raw.author, 180),
        cover: U.sanitizeImageUrl(raw.cover, FALLBACK_COVER),
        format: U.normalizeFormat(raw.format),
        orderRef: U.sanitizeText(raw.orderRef, 40),
        purchaseDate: U.sanitizeText(raw.purchaseDate, 40)
      };
    }).filter(Boolean);
  },

  loadOrders() {
    const saved = U.safeJsonParse(localStorage.getItem(STORAGE_KEYS.orders), []);
    if (!Array.isArray(saved)) return [];
    return saved.map((raw) => {
      if (!raw || typeof raw !== 'object') return null;
      const id = U.sanitizeText(raw.id, 40);
      if (!id) return null;
      const customer = raw.customer && typeof raw.customer === 'object' ? raw.customer : {};
      return {
        id,
        date: U.sanitizeText(raw.date, 60),
        customer: {
          name: U.sanitizeText(customer.name, 150),
          email: U.sanitizeText(customer.email, 191),
          phone: U.sanitizeText(customer.phone, 40),
          age: U.isValidAge(customer.age) ? Number(customer.age) : null
        },
        items: Array.isArray(raw.items) ? raw.items.map((item) => {
          const book = this.getBookById(U.sanitizeId(item && item.bookId));
          const format = U.normalizeFormat(item && item.format);
          const quantity = U.clamp(Math.round(Number(item && item.quantity) || 1), 1, 99);
          return {
            bookId: book ? book.id : U.sanitizeId(item && item.bookId) || '',
            title: book ? book.title : U.sanitizeText(item && item.book && item.book.title, 255),
            format,
            quantity,
            price: book ? U.unitPrice(book, format) : Math.max(0, Number(item && item.price) || 0)
          };
        }) : [],
        paymentMethod: U.sanitizeText(raw.paymentMethod, 40),
        paymentStatus: U.sanitizeText(raw.paymentStatus, 60),
        shippingCity: U.sanitizeText(raw.shippingCity, 60),
        shippingAddress: U.sanitizeText(raw.shippingAddress, 300),
        shippingStatus: U.sanitizeText(raw.shippingStatus, 60),
        total: Math.max(0, Math.round(Number(raw.total) || 0)),
        ebookSentByEmail: Boolean(raw.ebookSentByEmail)
      };
    }).filter(Boolean);
  },

  restoreSession() {
    const session = U.safeJsonParse(localStorage.getItem(STORAGE_KEYS.session), null);
    if (session && session.userId) {
      const freshUser = this.users.find((user) => user.id === U.sanitizeId(session.userId));
      const valid = freshUser && (!session.issuedAt || Date.now() - Number(session.issuedAt) < SESSION_MAX_AGE_MS);
      this.currentUser = valid ? freshUser : null;
      if (!valid) localStorage.removeItem(STORAGE_KEYS.session);
      return;
    }

    // Ancien format de session (contenait les données du compte, mot de passe inclus).
    localStorage.removeItem(STORAGE_KEYS.legacySession);
    this.currentUser = null;
  },

  async migrateLegacyAccounts() {
    let changed = false;
    const users = [];
    for (const user of this.users) {
      if (user.password && !user.hash) {
        const migrated = await Security.migrateLegacyUser(user);
        migrated.role = user.role;
        users.push(migrated);
        changed = true;
      } else if (user.password) {
        users.push(Security.dropPlainPassword(user));
        changed = true;
      } else {
        users.push(user);
      }
    }
    if (changed) {
      this.users = users;
      const admin = this.users.find((user) => user.role === 'admin');
      this.adminNeedsSetup = !admin || (!admin.hash && !admin.password);
      this.saveUsersToStorage();
    }
  },

  persistAll() {
    this.saveBooksToStorage();
    this.saveCartToStorage();
    localStorage.setItem(STORAGE_KEYS.wishlist, JSON.stringify(this.wishlist));
    localStorage.setItem(STORAGE_KEYS.library, JSON.stringify(this.library));
    localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(this.orders));
  },

  /* ------------------------------------------------------------ PERSISTANCE */
  saveBooksToStorage() {
    try {
      localStorage.setItem(STORAGE_KEYS.books, JSON.stringify(this.books));
    } catch (error) {
      this.showToast("Espace de stockage saturé : impossible d'enregistrer le catalogue.", 'error');
    }
  },
  saveCartToStorage() {
    localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(this.cart));
    this.updateCartBadge();
  },
  saveWishlistToStorage() {
    localStorage.setItem(STORAGE_KEYS.wishlist, JSON.stringify(this.wishlist));
    this.renderWishlist();
  },
  saveLibraryToStorage() {
    localStorage.setItem(STORAGE_KEYS.library, JSON.stringify(this.library));
    this.renderLibrary();
  },
  saveOrdersToStorage() {
    localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(this.orders));
  },
  saveUsersToStorage() {
    // On ne stocke jamais de mot de passe en clair : uniquement les hachages.
    const safeUsers = this.users.map((user) => Security.dropPlainPassword(user));
    localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(safeUsers));
  },

  /* ------------------------------------------------------------- SESSIONS */
  session() {
    return U.safeJsonParse(localStorage.getItem(STORAGE_KEYS.session), null);
  },

  saveSession() {
    if (this.currentUser) {
      localStorage.setItem(STORAGE_KEYS.session, JSON.stringify({
        userId: this.currentUser.id,
        role: this.currentUser.role,
        issuedAt: Date.now()
      }));
    } else {
      localStorage.removeItem(STORAGE_KEYS.session);
    }
    this.updateUserUI();
  },

  isAdmin() {
    return Boolean(this.currentUser && this.currentUser.role === 'admin');
  },

  /* ------------------------------------------------------------ AUTHENTIFICATION */
  openAuthModal(mode = 'login') {
    const modal = document.getElementById('auth-modal');
    const loginSection = document.getElementById('auth-login-section');
    const registerSection = document.getElementById('auth-register-section');
    if (!modal || !loginSection || !registerSection) return;

    loginSection.classList.toggle('hidden', mode !== 'login');
    registerSection.classList.toggle('hidden', mode === 'login');

    const errorBox = document.getElementById('auth-error');
    if (errorBox) {
      errorBox.textContent = '';
      errorBox.classList.add('hidden');
    }

    this.refreshAdminSetupHint();
    modal.classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
  },

  closeAuthModal() {
    const modal = document.getElementById('auth-modal');
    if (modal) modal.classList.add('hidden');
  },

  openAdminSetup() {
    this.closeAuthModal();
    const modal = document.getElementById('admin-setup-modal');
    if (!modal) return;
    const form = document.getElementById('admin-setup-form');
    if (form) form.reset();
    const errorBox = document.getElementById('admin-setup-error');
    if (errorBox) {
      errorBox.textContent = '';
      errorBox.classList.add('hidden');
    }
    modal.classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
  },

  closeAdminSetup() {
    const modal = document.getElementById('admin-setup-modal');
    if (modal) modal.classList.add('hidden');
  },

  refreshAdminSetupHint() {
    const hint = document.getElementById('admin-setup-hint');
    if (!hint) return;
    hint.classList.toggle('hidden', !this.adminNeedsSetup);
  },

  showAuthError(message) {
    const errorBox = document.getElementById('auth-error');
    if (!errorBox) {
      this.showToast(message, 'error');
      return;
    }
    errorBox.textContent = message;
    errorBox.classList.remove('hidden');
  },

  findUserByIdentifier(identifier) {
    const value = String(identifier || '').trim().toLowerCase();
    if (!value) return null;
    const phone = U.normalizePhone(value);

    return this.users.find((user) => {
      if (user.email.toLowerCase() === value) return true;
      if (!phone || !user.phone) return false;
      return U.normalizePhone(user.phone) === phone;
    }) || null;
  },

  recordLoginFailure(key) {
    const now = Date.now();
    const entry = this.loginAttempts.get(key) || { count: 0, firstAt: now };
    if (now - entry.firstAt > LOGIN_LOCK_MS) {
      entry.count = 0;
      entry.firstAt = now;
    }
    entry.count += 1;
    this.loginAttempts.set(key, entry);
  },

  isLoginLocked(key) {
    const entry = this.loginAttempts.get(key);
    if (!entry) return false;
    if (Date.now() - entry.firstAt > LOGIN_LOCK_MS) {
      this.loginAttempts.delete(key);
      return false;
    }
    return entry.count >= MAX_LOGIN_ATTEMPTS;
  },

  async registerClient(fullName, email, phone, age, password) {
    const name = String(fullName || '').trim();
    const mail = String(email || '').trim().toLowerCase();
    const rawPhone = String(phone || '').trim();
    const readerAge = Number(age);
    const pass = String(password || '');

    if (!U.isValidFullName(name)) return this.showAuthError('Indiquez votre nom et prénoms (2 caractères minimum).');
    if (!U.isValidEmail(mail)) return this.showAuthError('Adresse email invalide (exemple : nom@gmail.com).');
    if (!U.normalizePhone(rawPhone)) return this.showAuthError('Numéro de téléphone ivoirien invalide (10 chiffres, ex. 07 08 09 10 11).');
    if (!U.isValidAge(readerAge)) return this.showAuthError("L'âge doit être compris entre 10 et 120 ans.");

    const strength = U.checkPasswordStrength(pass);
    if (!strength.valid) return this.showAuthError(`Mot de passe trop faible : ${strength.message}.`);

    if (mail === DEFAULT_ADMIN.email.toLowerCase()) {
      return this.showAuthError('Un compte existe déjà avec cette adresse email.');
    }
    if (this.users.some((user) => user.email === mail)) {
      return this.showAuthError('Un compte existe déjà avec cette adresse email.');
    }
    if (this.users.some((user) => user.phone && U.normalizePhone(user.phone) === U.normalizePhone(rawPhone))) {
      return this.showAuthError('Un compte existe déjà avec ce numéro de téléphone.');
    }

    this.setFormBusy('register-submit', true, 'Création du compte...');
    try {
      const hashed = await Security.hashPassword(pass);
      const newUser = Object.assign({
        id: U.uid('usr'),
        fullName: name,
        email: mail,
        phone: U.formatPhone(rawPhone),
        age: readerAge,
        role: 'client',
        createdAt: new Date().toISOString()
      }, hashed);

      this.users.push(newUser);
      this.saveUsersToStorage();
      this.currentUser = newUser;
      this.saveSession();
      this.closeAuthModal();
      document.getElementById('register-form').reset();
      this.showToast(`Bienvenue ${name} ! Votre compte client est prêt.`, 'success');
    } catch (error) {
      console.error(error);
      this.showAuthError("La création du compte a échoué. Vérifiez que l'application est servie en HTTPS ou via http://localhost.");
    } finally {
      this.setFormBusy('register-submit', false);
    }
  },

  async loginUser(identifier, password) {
    const value = String(identifier || '').trim();
    const pass = String(password || '');
    const key = value.toLowerCase();

    if (!value || !pass) return this.showAuthError('Renseignez votre identifiant et votre mot de passe.');

    if (this.isLoginLocked(key)) {
      const seconds = Math.ceil((LOGIN_LOCK_MS - (Date.now() - this.loginAttempts.get(key).firstAt)) / 1000);
      return this.showAuthError(`Trop de tentatives échouées. Réessayez dans ${seconds} secondes.`);
    }

    const user = this.findUserByIdentifier(value);

    // Administrateur sans mot de passe configuré : première installation.
    if (user && user.role === 'admin' && !user.hash && !user.password) {
      this.adminNeedsSetup = true;
      this.openAdminSetup();
      return;
    }

    let valid = false;
    try {
      if (user && user.hash) {
        valid = await Security.verifyPassword(pass, user);
      } else if (user && user.password) {
        valid = pass === user.password;
        if (valid) {
          const migrated = await Security.migrateLegacyUser(user);
          migrated.role = user.role;
          Object.keys(user).forEach((property) => delete user[property]);
          Object.assign(user, migrated);
          this.saveUsersToStorage();
        }
      }
    } catch (error) {
      console.error(error);
      return this.showAuthError('Connexion impossible : stockage sécurisé indisponible sur ce navigateur.');
    }

    if (!user || !valid) {
      this.recordLoginFailure(key);
      return this.showAuthError('Identifiant ou mot de passe incorrect.');
    }

    this.loginAttempts.delete(key);
    this.currentUser = user;
    this.saveSession();
    this.closeAuthModal();
    document.getElementById('login-form').reset();

    if (user.role === 'admin') {
      this.showToast('Bienvenue M. Noel Magbi ! Mode Administrateur activé.', 'success');
      this.switchTab('admin');
    } else {
      this.showToast(`Heureux de vous revoir, ${user.fullName} !`, 'success');
    }
  },

  async configureAdminPassword(password, confirmation) {
    const pass = String(password || '');
    const confirm = String(confirmation || '');

    const errorBox = document.getElementById('admin-setup-error');
    const showError = (message) => {
      if (errorBox) {
        errorBox.textContent = message;
        errorBox.classList.remove('hidden');
      } else {
        this.showToast(message, 'error');
      }
      if (window.UI) UI.announce(message, 'assertive');
    };

    if (!U.checkPasswordStrength(pass).valid) {
      return showError(`Mot de passe trop faible : ${U.checkPasswordStrength(pass).message}.`);
    }
    if (pass !== confirm) return showError('Les deux mots de passe ne correspondent pas.');

    const admin = this.users.find((user) => user.role === 'admin');
    if (!admin) return showError('Compte administrateur introuvable.');

    this.setFormBusy('admin-setup-submit', true, 'Sécurisation...');
    try {
      const hashed = await Security.hashPassword(pass);
      Object.assign(admin, hashed);
      delete admin.password;
      this.saveUsersToStorage();
      this.adminNeedsSetup = false;
      this.currentUser = admin;
      this.saveSession();
      this.closeAdminSetup();
      this.refreshAdminSetupHint();
      this.showToast('Mot de passe administrateur défini. Conservez-le en lieu sûr.', 'success');
      this.switchTab('admin');
    } catch (error) {
      console.error(error);
      showError("Impossible d'enregistrer le mot de passe sur ce navigateur.");
    } finally {
      this.setFormBusy('admin-setup-submit', false);
    }
  },

  async changeAdminPassword(currentPassword, newPassword, confirmation) {
    if (!this.isAdmin()) return { success: false, message: 'Session administrateur requise.' };

    const admin = this.users.find((user) => user.id === this.currentUser.id);
    if (!admin || !admin.hash) return { success: false, message: 'Compte administrateur introuvable.' };

    const ok = await Security.verifyPassword(String(currentPassword || ''), admin);
    if (!ok) return { success: false, message: 'Mot de passe actuel incorrect.' };

    if (!U.checkPasswordStrength(String(newPassword || '')).valid) {
      return { success: false, message: `Nouveau mot de passe trop faible : ${U.checkPasswordStrength(String(newPassword)).message}.` };
    }
    if (newPassword !== confirmation) return { success: false, message: 'La confirmation ne correspond pas.' };

    const hashed = await Security.hashPassword(newPassword);
    Object.assign(admin, hashed, { createdAt: new Date().toISOString() });
    delete admin.password;
    this.currentUser = admin;
    this.saveUsersToStorage();
    return { success: true, message: 'Mot de passe administrateur mis à jour.' };
  },

  logoutUser() {
    this.currentUser = null;
    localStorage.removeItem(STORAGE_KEYS.legacySession);
    this.saveSession();
    this.switchTab('catalogue');
    this.showToast('Vous avez été déconnecté.', 'info');
  },

  setFormBusy(buttonId, busy, label) {
    const button = document.getElementById(buttonId);
    if (!button) return;
    if (busy) {
      button.dataset.originalHtml = button.innerHTML;
      button.disabled = true;
      button.innerHTML = `<i data-lucide="loader" class="w-4 h-4 animate-spin"></i> ${esc(label || 'Traitement...')}`;
    } else {
      button.disabled = false;
      if (button.dataset.originalHtml) {
        button.innerHTML = button.dataset.originalHtml;
        delete button.dataset.originalHtml;
      }
    }
    if (window.lucide) lucide.createIcons();
  },

  updateUserUI() {
    const guestBox = document.getElementById('header-auth-guest');
    const userBox = document.getElementById('header-auth-user');
    const userNameEl = document.getElementById('header-user-name');
    const userRoleEl = document.getElementById('header-user-role');
    const adminTabBtn = document.getElementById('nav-admin-btn');
    const mobileAdminBtn = document.getElementById('mobile-nav-admin');

    if (this.currentUser) {
      if (guestBox) guestBox.classList.add('hidden');
      if (userBox) userBox.classList.remove('hidden');

      if (userNameEl) userNameEl.textContent = this.currentUser.fullName;

      if (this.isAdmin()) {
        if (userRoleEl) {
          userRoleEl.textContent = '👑 Administrateur';
          userRoleEl.className = 'text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200';
        }
        if (adminTabBtn) adminTabBtn.classList.remove('hidden');
        if (mobileAdminBtn) mobileAdminBtn.classList.remove('hidden');
      } else {
        if (userRoleEl) {
          userRoleEl.textContent = this.currentUser.age ? `Client (${this.currentUser.age} ans)` : 'Client';
          userRoleEl.className = 'text-[10px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full';
        }
        if (adminTabBtn) adminTabBtn.classList.add('hidden');
        if (mobileAdminBtn) mobileAdminBtn.classList.add('hidden');
        if (this.activeTab === 'admin') this.switchTab('catalogue');
      }
    } else {
      if (guestBox) guestBox.classList.remove('hidden');
      if (userBox) userBox.classList.add('hidden');
      if (adminTabBtn) adminTabBtn.classList.add('hidden');
      if (mobileAdminBtn) mobileAdminBtn.classList.add('hidden');
      if (this.activeTab === 'admin') this.switchTab('catalogue');
    }

    if (window.lucide) lucide.createIcons();
  },

  /* --------------------------------------------------------------- CATALOGUE */
  renderCategoryPills() {
    const container = document.getElementById('category-pills-container');
    if (!container) return;

    container.innerHTML = '';
    CATEGORIES.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isActive = this.selectedCategory === cat.id;
      btn.className = `category-pill${isActive ? ' is-active' : ''}`;
      btn.setAttribute('aria-pressed', String(isActive));
      btn.dataset.category = cat.id;
      btn.innerHTML = `<i data-lucide="${esc(cat.icon)}" class="w-4 h-4" aria-hidden="true"></i> <span>${esc(cat.name)}</span>`;
      btn.addEventListener('click', () => {
        this.selectedCategory = cat.id;
        this.renderCategoryPills();
        this.renderCatalogue();
      });
      container.appendChild(btn);
    });

    if (window.lucide) lucide.createIcons();
  },

  filteredBooks() {
    const query = this.searchQuery.trim().toLowerCase();
    return this.books.filter((book) => {
      const matchCat = this.selectedCategory === 'all' || book.category === this.selectedCategory;
      const matchOrigin = this.selectedOrigin === 'all'
        || book.origin.toLowerCase() === this.selectedOrigin.toLowerCase();
      const matchFormat = this.selectedFormat === 'all'
        || (this.selectedFormat === 'digital' && book.isDigital)
        || (this.selectedFormat === 'physical' && book.isPhysical);

      const matchSearch = !query
        || book.title.toLowerCase().includes(query)
        || book.author.toLowerCase().includes(query)
        || book.description.toLowerCase().includes(query)
        || (book.isbn && book.isbn.includes(query));

      return matchCat && matchOrigin && matchFormat && matchSearch;
    });
  },

  /** Réinitialise recherche et filtres, puis revient au catalogue. */
  resetFilters() {
    this.searchQuery = '';
    this.selectedCategory = 'all';
    this.selectedOrigin = 'all';
    this.selectedFormat = 'all';

    ['hero-search-input', 'search-input', 'search-input-mobile'].forEach((id) => {
      const field = document.getElementById(id);
      if (field) field.value = '';
    });

    document.querySelectorAll('.filter-origin-btn').forEach((btn) => {
      const isAll = btn.getAttribute('data-origin') === 'all';
      btn.classList.toggle('is-active', isAll);
      btn.setAttribute('aria-pressed', String(isAll));
    });
    document.querySelectorAll('.filter-format-btn').forEach((btn) => {
      const isAll = btn.getAttribute('data-format') === 'all';
      btn.classList.toggle('is-active', isAll);
      btn.setAttribute('aria-pressed', String(isAll));
    });

    this.renderCategoryPills();
    this.renderCatalogue();
    this.scrollToCatalogue();
    this.showToast('Filtres réinitialisés.', 'success');
  },

  /** Lance une recherche depuis la bannière et amène l'utilisateur au catalogue. */
  searchFromHero(query) {
    const value = String(query || '');
    this.searchQuery = value;
    ['hero-search-input', 'search-input', 'search-input-mobile'].forEach((id) => {
      const field = document.getElementById(id);
      if (field) field.value = value;
    });
    if (this.activeTab !== 'catalogue') this.switchTab('catalogue');
    this.renderCatalogue();
    this.scrollToCatalogue();
  },

  scrollToCatalogue() {
    const section = document.getElementById('catalogue-section');
    if (!section) return;
    if (typeof section.scrollIntoView !== 'function') return;
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    section.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  },

  renderCatalogue() {
    const grid = document.getElementById('books-grid');
    const emptyState = document.getElementById('catalogue-empty-state');
    const countBadge = document.getElementById('catalogue-count-badge');
    if (!grid) return;

    const filtered = this.filteredBooks();
    grid.innerHTML = '';

    if (countBadge) countBadge.textContent = `${filtered.length} livre${filtered.length > 1 ? 's' : ''}`;

    if (filtered.length === 0) {
      if (emptyState) emptyState.classList.remove('hidden');
      return;
    }
    if (emptyState) emptyState.classList.add('hidden');

    filtered.forEach((book, index) => {
      const isWishlisted = this.wishlist.includes(book.id);
      const card = document.createElement('article');
      card.className = 'book-card';
      // L'animation d'apparition ne joue qu'au premier rendu : les recherches et
      // les favoris ne doivent pas faire « clignoter » toute la grille.
      if (this.catalogueHasRendered) card.classList.add('book-card--static');
      card.style.setProperty('--card-index', String(index));
      card.setAttribute('aria-label', `${book.title} de ${book.author}`);

      const lowestPrice = book.isDigital ? book.digitalPrice : book.physicalPrice;
      const formatLabel = book.isDigital && book.isPhysical
        ? 'E-book & papier'
        : book.isDigital ? 'E-book' : 'Papier';

      card.innerHTML = `
        <div class="book-card-cover">
          <div class="book-card-badges">
            ${book.isDigital ? '<span class="book-badge book-badge--digital">E-book</span>' : ''}
            ${book.isPhysical ? '<span class="book-badge book-badge--paper">Papier</span>' : ''}
            ${book.isBestseller ? '<span class="book-badge book-badge--top">Top vente</span>' : ''}
          </div>

          <button type="button" class="book-card-wishlist${isWishlisted ? ' is-active' : ''}"
            onclick="App.toggleWishlist('${book.id}')"
            aria-label="${isWishlisted ? 'Retirer' : 'Ajouter'} ${esc(book.title)} ${isWishlisted ? 'des' : 'aux'} favoris"
            aria-pressed="${isWishlisted}">
            <i data-lucide="heart" class="w-4 h-4" aria-hidden="true"></i>
          </button>

          <button type="button" class="book-cover-button" onclick="App.openBookDetail('${book.id}')"
            aria-label="Voir le détail de ${esc(book.title)}">
            <span class="book-cover-inner">
              <img src="${esc(book.cover)}" alt="Couverture de ${esc(book.title)}" width="600" height="880"
                class="book-cover-img" loading="lazy" decoding="async" />
            </span>
          </button>

          <button type="button" class="book-card-preview" onclick="ReaderModule.open(App.getBookById('${book.id}'))">
            <i data-lucide="eye" class="w-4 h-4" aria-hidden="true"></i>
            <span>Lire un extrait</span>
          </button>
        </div>

        <div class="book-card-body">
          <div class="book-card-meta">
            <span class="book-card-category">${esc(book.categoryName)}</span>
            <span class="book-card-rating" aria-label="Note ${book.rating.toFixed(1)} sur 5">
              <i data-lucide="star" class="w-3 h-3" aria-hidden="true"></i>
              <strong>${book.rating.toFixed(1)}</strong>
              <small>(${book.reviewsCount})</small>
            </span>
          </div>

          <h3 class="book-card-title" onclick="App.openBookDetail('${book.id}')">${esc(book.title)}</h3>
          <p class="book-card-author">${esc(book.author)}</p>
          <p class="book-card-desc">${esc(book.description)}</p>

          <div class="book-card-footer">
            <div class="book-card-price">
              <span>À partir de</span>
              <strong>${formatPrice(lowestPrice)}</strong>
            </div>
            <div class="book-card-format">
              <span>${formatLabel}</span>
              ${book.isPhysical
                ? `<small class="${book.stockQuantity > 0 ? '' : 'is-out'}">${book.stockQuantity > 0 ? `Stock : ${book.stockQuantity}` : 'Rupture de stock'}</small>`
                : '<small>Téléchargement immédiat</small>'}
            </div>
          </div>

          <div class="book-card-actions">
            ${book.isDigital ? `
              <button type="button" class="book-action book-action--digital" onclick="App.addToCart('${book.id}', 'DIGITAL')">
                <i data-lucide="download" class="w-4 h-4" aria-hidden="true"></i>
                <span>E-book</span>
                <strong>${formatPrice(book.digitalPrice)}</strong>
              </button>
            ` : ''}

            ${book.isPhysical ? `
              <button type="button" class="book-action book-action--paper${book.stockQuantity <= 0 ? ' is-disabled' : ''}"
                onclick="App.addToCart('${book.id}', 'PHYSICAL')" ${book.stockQuantity <= 0 ? 'disabled' : ''}>
                <i data-lucide="truck" class="w-4 h-4" aria-hidden="true"></i>
                <span>Papier</span>
                <strong>${formatPrice(book.physicalPrice)}</strong>
              </button>
            ` : ''}
          </div>
        </div>
      `;
      grid.appendChild(card);
    });

    this.catalogueHasRendered = true;

    const heroCount = document.getElementById('hero-books-count');
    if (heroCount) heroCount.textContent = String(this.books.length);

    if (window.lucide) lucide.createIcons();
  },

  getBookById(id) {
    const safeId = U.sanitizeId(id);
    return this.books.find((book) => book.id === safeId) || null;
  },

  openBookDetail(bookId) {
    const book = this.getBookById(bookId);
    if (!book) return;

    const modal = document.getElementById('book-detail-modal');
    const container = document.getElementById('book-detail-content');
    if (!modal || !container) return;

    const isWishlisted = this.wishlist.includes(book.id);
    const stars = Array.from({ length: 5 }, () => '<i data-lucide="star" class="w-4 h-4 fill-amber-400" aria-hidden="true"></i>').join('');

    container.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-12 gap-6 p-6 sm:p-8">
        <div class="md:col-span-5 flex flex-col items-center">
          <div class="w-48 sm:w-56 h-72 rounded-lg book-cover-3d shadow-2xl overflow-hidden bg-slate-200 mb-4">
            <div class="book-spine-effect" aria-hidden="true"></div>
            <img src="${esc(book.cover)}" alt="Couverture de ${esc(book.title)}" class="w-full h-full object-cover" />
          </div>

          <button type="button" class="w-full py-3 bg-slate-900 hover:bg-emerald-800 text-white rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-md transition"
            onclick="ReaderModule.open(App.getBookById('${book.id}'))">
            <i data-lucide="book-open" class="w-4 h-4 text-emerald-400" aria-hidden="true"></i> Lire un extrait gratuit
          </button>

          <dl class="w-full mt-4 p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-600 space-y-1">
            <div class="flex justify-between gap-2"><dt>Auteur :</dt><dd class="font-semibold text-slate-800 text-right">${esc(book.author)}</dd></div>
            <div class="flex justify-between gap-2"><dt>Éditeur :</dt><dd class="text-right">${esc(book.publisher || 'MN Publishing')}</dd></div>
            <div class="flex justify-between gap-2"><dt>Format :</dt><dd class="text-right">${esc(book.digitalFormat)} ${book.digitalFileSizeFormatted ? `(${esc(book.digitalFileSizeFormatted)})` : ''}</dd></div>
            <div class="flex justify-between gap-2"><dt>ISBN :</dt><dd class="font-mono text-right">${esc(book.isbn || 'Non renseigné')}</dd></div>
            ${book.pages ? `<div class="flex justify-between gap-2"><dt>Pages :</dt><dd class="text-right">${book.pages}</dd></div>` : ''}
          </dl>
        </div>

        <div class="md:col-span-7 flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-2 gap-2">
              <span class="px-2.5 py-1 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-lg uppercase tracking-wide">
                ${esc(book.categoryName)} • ${esc(book.origin)}
              </span>
              <button type="button" class="p-2 text-slate-500 hover:text-rose-500 rounded-full" onclick="App.toggleWishlist('${book.id}')"
                aria-label="${isWishlisted ? 'Retirer des favoris' : 'Ajouter aux favoris'}" aria-pressed="${isWishlisted}">
                <i data-lucide="heart" class="w-5 h-5 ${isWishlisted ? 'fill-rose-500 text-rose-500' : ''}" aria-hidden="true"></i>
              </button>
            </div>

            <h2 class="text-xl sm:text-2xl font-extrabold text-slate-900 mb-1">${esc(book.title)}</h2>
            <p class="text-sm text-slate-600 italic mb-4">Par ${esc(book.author)}</p>

            <div class="flex items-center gap-2 mb-4 text-xs">
              <div class="flex text-amber-400" aria-hidden="true">${stars}</div>
              <span class="font-bold text-slate-700">${book.rating.toFixed(1)} / 5</span>
              <span class="text-slate-500">(${book.reviewsCount} avis)</span>
            </div>

            <p class="text-xs sm:text-sm text-slate-700 leading-relaxed mb-6 whitespace-pre-line">${esc(book.description)}</p>
          </div>

          <div class="space-y-3 pt-4 border-t border-slate-200">
            <h3 class="text-xs font-bold text-slate-900 uppercase tracking-wider">Sélectionnez votre format :</h3>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${book.isDigital ? `
                <div class="p-4 rounded-xl border-2 border-emerald-500 bg-emerald-50/40 transition flex flex-col justify-between">
                  <div>
                    <div class="flex items-center justify-between mb-1 gap-2">
                      <span class="font-bold text-xs text-emerald-900 flex items-center gap-1.5">
                        <i data-lucide="smartphone" class="w-4 h-4 text-emerald-600" aria-hidden="true"></i> E-Book (${esc(book.digitalFormat)})
                      </span>
                      <span class="text-[10px] font-bold text-emerald-800 bg-emerald-200/60 px-1.5 py-0.5 rounded">Instantané</span>
                    </div>
                    <p class="text-[11px] text-slate-600">Téléchargement immédiat après confirmation du paiement.</p>
                  </div>
                  <div class="mt-3 flex items-center justify-between gap-2">
                    <span class="text-base font-extrabold text-emerald-700">${formatPrice(book.digitalPrice)}</span>
                    <button type="button" class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm"
                      onclick="App.addToCart('${book.id}', 'DIGITAL'); App.closeBookDetail();">
                      Ajouter
                    </button>
                  </div>
                </div>
              ` : ''}

              ${book.isPhysical ? `
                <div class="p-4 rounded-xl border-2 border-amber-400 bg-amber-50/40 transition flex flex-col justify-between">
                  <div>
                    <div class="flex items-center justify-between mb-1 gap-2">
                      <span class="font-bold text-xs text-amber-900 flex items-center gap-1.5">
                        <i data-lucide="book" class="w-4 h-4 text-amber-600" aria-hidden="true"></i> Livre papier
                      </span>
                      <span class="text-[10px] font-bold ${book.stockQuantity > 0 ? 'text-amber-800 bg-amber-200/60' : 'text-rose-800 bg-rose-100'} px-1.5 py-0.5 rounded">
                        ${book.stockQuantity > 0 ? 'En stock' : 'Rupture'}
                      </span>
                    </div>
                    <p class="text-[11px] text-slate-600">Livraison à domicile (Abidjan, Yamoussoukro, intérieur).</p>
                  </div>
                  <div class="mt-3 flex items-center justify-between gap-2">
                    <span class="text-base font-extrabold text-amber-700">${formatPrice(book.physicalPrice)}</span>
                    <button type="button" class="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg shadow-sm ${book.stockQuantity <= 0 ? 'opacity-50 cursor-not-allowed' : ''}"
                      onclick="App.addToCart('${book.id}', 'PHYSICAL'); App.closeBookDetail();" ${book.stockQuantity <= 0 ? 'disabled' : ''}>
                      Commander
                    </button>
                  </div>
                </div>
              ` : ''}
            </div>

            ${book.isDigital && book.isPhysical ? `
              <div class="p-3 bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span class="text-xs font-bold text-purple-900 flex items-center gap-1.5">
                    <i data-lucide="layers" class="w-4 h-4 text-purple-600" aria-hidden="true"></i> Pack hybride (-15 %)
                  </span>
                  <p class="text-[10px] text-purple-700">E-book immédiat + livre papier livré chez vous.</p>
                </div>
                <button type="button" class="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-lg shadow-sm"
                  onclick="App.addToCart('${book.id}', 'HYBRID'); App.closeBookDetail();">
                  ${formatPrice(U.unitPrice(book, 'HYBRID'))}
                </button>
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;

    modal.classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
  },

  closeBookDetail() {
    const modal = document.getElementById('book-detail-modal');
    if (modal) modal.classList.add('hidden');
  },

  /* ------------------------------------------------------------------ PANIER */
  addToCart(bookId, format = 'DIGITAL') {
    const book = this.getBookById(bookId);
    if (!book) return;

    const normalizedFormat = U.normalizeFormat(format);
    const existing = this.cart.find((line) => line.bookId === book.id && line.format === normalizedFormat);
    const desired = (existing ? existing.quantity : 0) + 1;

    const availability = U.checkAvailability(book, normalizedFormat, desired);
    if (!availability.available) {
      this.showToast(availability.message, 'error');
      return;
    }

    if (existing) existing.quantity = desired;
    else this.cart.push({ bookId: book.id, format: normalizedFormat, quantity: 1 });

    this.saveCartToStorage();
    this.renderCartDrawer();
    const label = normalizedFormat === 'DIGITAL' ? 'e-book' : normalizedFormat === 'PHYSICAL' ? 'livre papier' : 'pack hybride';
    this.showToast(`« ${book.title} » (${label}) ajouté au panier.`, 'success');
  },

  removeFromCart(index) {
    if (!this.cart[index]) return;
    this.cart.splice(index, 1);
    this.saveCartToStorage();
    this.renderCartDrawer();
    this.showToast('Article retiré du panier.', 'info');
  },

  updateCartQty(index, delta) {
    const line = this.cart[index];
    if (!line) return;
    const book = this.getBookById(line.bookId);
    const next = line.quantity + delta;

    if (next <= 0) {
      this.removeFromCart(index);
      return;
    }
    const availability = U.checkAvailability(book, line.format, next);
    if (!availability.available) {
      this.showToast(availability.message, 'error');
      return;
    }
    line.quantity = next;
    this.saveCartToStorage();
    this.renderCartDrawer();
  },

  clearCart() {
    this.cart = [];
    this.saveCartToStorage();
    this.renderCartDrawer();
  },

  cartCount() {
    return this.cart.reduce((sum, line) => sum + line.quantity, 0);
  },

  cartDetails() {
    return U.computeCartTotals(this.cart, this.books, 'Abidjan');
  },

  updateCartBadge() {
    const badge = document.getElementById('cart-badge-count');
    const mobileBadge = document.getElementById('mobile-cart-badge-count');
    const totalCount = this.cartCount();

    [badge, mobileBadge].forEach((element) => {
      if (!element) return;
      element.textContent = String(totalCount);
      element.classList.toggle('hidden', totalCount === 0);
    });

    const cartButton = document.getElementById('header-cart-btn');
    if (cartButton) cartButton.setAttribute('aria-label', `Panier (${totalCount} article${totalCount > 1 ? 's' : ''})`);
  },

  renderCartDrawer() {
    const container = document.getElementById('cart-items-container');
    const emptyState = document.getElementById('cart-empty-state');
    const footer = document.getElementById('cart-drawer-footer');
    const subtotalEl = document.getElementById('cart-drawer-subtotal');
    if (!container) return;

    container.innerHTML = '';

    if (!this.cart.length) {
      if (emptyState) emptyState.classList.remove('hidden');
      if (footer) footer.classList.add('hidden');
      return;
    }

    if (emptyState) emptyState.classList.add('hidden');
    if (footer) footer.classList.remove('hidden');

    let subtotal = 0;
    this.cart.forEach((line, index) => {
      const book = this.getBookById(line.bookId);
      if (!book) return;
      const itemTotal = U.unitPrice(book, line.format) * line.quantity;
      subtotal += itemTotal;

      const itemEl = document.createElement('div');
      itemEl.className = 'flex gap-3 p-3 bg-white rounded-xl border border-slate-200/80 shadow-sm';
      itemEl.innerHTML = `
        <img src="${esc(book.cover)}" class="w-14 h-20 object-cover rounded-lg shadow-sm shrink-0" alt="" />
        <div class="flex-1 flex flex-col justify-between">
          <div>
            <div class="flex items-start justify-between gap-1">
              <h4 class="font-bold text-xs sm:text-sm text-slate-900 line-clamp-1">${esc(book.title)}</h4>
              <button type="button" class="text-slate-500 hover:text-red-600 transition p-1" onclick="App.removeFromCart(${index})"
                aria-label="Retirer ${esc(book.title)} du panier">
                <i data-lucide="trash-2" class="w-3.5 h-3.5" aria-hidden="true"></i>
              </button>
            </div>
            <p class="text-[11px] text-slate-500">${esc(book.author)}</p>
            <span class="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
              line.format === 'DIGITAL' ? 'bg-emerald-100 text-emerald-800'
                : line.format === 'PHYSICAL' ? 'bg-amber-100 text-amber-800'
                  : 'bg-purple-100 text-purple-800'
            }">
              ${line.format === 'DIGITAL' ? '⚡ E-book' : line.format === 'PHYSICAL' ? '📦 Livre papier' : '🌟 Pack hybride'}
            </span>
          </div>

          <div class="flex items-center justify-between mt-2 pt-2 border-t border-slate-100">
            <div class="flex items-center border border-slate-200 rounded-lg bg-slate-50">
              <button type="button" class="px-2 py-1 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-l" onclick="App.updateCartQty(${index}, -1)"
                aria-label="Diminuer la quantité de ${esc(book.title)}">−</button>
              <span class="px-2 text-xs font-semibold" aria-live="polite">${line.quantity}</span>
              <button type="button" class="px-2 py-1 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-r" onclick="App.updateCartQty(${index}, 1)"
                aria-label="Augmenter la quantité de ${esc(book.title)}">+</button>
            </div>
            <span class="text-xs sm:text-sm font-extrabold text-emerald-700">${formatPrice(itemTotal)}</span>
          </div>
        </div>
      `;
      container.appendChild(itemEl);
    });

    if (subtotalEl) subtotalEl.textContent = formatPrice(subtotal);
    if (window.lucide) lucide.createIcons();
  },

  openCartDrawer() {
    this.renderCartDrawer();
    const drawer = document.getElementById('cart-drawer');
    const backdrop = document.getElementById('cart-backdrop');
    if (drawer) {
      drawer.classList.remove('translate-x-full');
      drawer.setAttribute('aria-hidden', 'false');
    }
    if (backdrop) backdrop.classList.remove('hidden');
    const closeButton = document.getElementById('cart-close-btn');
    if (closeButton) closeButton.focus();
  },

  closeCartDrawer() {
    const drawer = document.getElementById('cart-drawer');
    const backdrop = document.getElementById('cart-backdrop');
    if (drawer) {
      drawer.classList.add('translate-x-full');
      drawer.setAttribute('aria-hidden', 'true');
    }
    if (backdrop) backdrop.classList.add('hidden');
    const cartButton = document.getElementById('header-cart-btn');
    if (cartButton) cartButton.focus();
  },

  /* ----------------------------------------------------------------- FAVORIS */
  toggleWishlist(bookId) {
    const book = this.getBookById(bookId);
    if (!book) return;
    const index = this.wishlist.indexOf(book.id);

    if (index > -1) {
      this.wishlist.splice(index, 1);
      this.showToast('Livre retiré de vos favoris.', 'info');
    } else {
      this.wishlist.push(book.id);
      this.showToast('Livre ajouté à vos favoris !', 'success');
    }

    this.saveWishlistToStorage();
    this.renderCatalogue();
    if (this.activeTab === 'wishlist') this.renderWishlist();
    const detailModal = document.getElementById('book-detail-modal');
    if (detailModal && !detailModal.classList.contains('hidden')) this.openBookDetail(book.id);
  },

  renderWishlist() {
    const container = document.getElementById('wishlist-grid');
    const emptyState = document.getElementById('wishlist-empty-state');
    if (!container) return;

    const wishlistedBooks = this.books.filter((book) => this.wishlist.includes(book.id));
    container.innerHTML = '';

    if (emptyState) emptyState.classList.toggle('hidden', wishlistedBooks.length > 0);
    if (!wishlistedBooks.length) return;

    wishlistedBooks.forEach((book) => {
      const card = document.createElement('div');
      card.className = 'bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4';
      card.innerHTML = `
        <div class="flex items-center gap-3">
          <img src="${esc(book.cover)}" class="w-12 h-16 object-cover rounded shadow-sm" alt="" />
          <div>
            <h4 class="font-bold text-sm text-slate-900">${esc(book.title)}</h4>
            <p class="text-xs text-slate-500">${esc(book.author)}</p>
            <p class="text-xs font-bold text-emerald-700 mt-1">${formatPrice(book.isDigital ? book.digitalPrice : book.physicalPrice)}</p>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold"
            onclick="App.addToCart('${book.id}', '${book.isDigital ? 'DIGITAL' : 'PHYSICAL'}')">
            Ajouter au panier
          </button>
          <button type="button" class="p-2 text-slate-500 hover:text-red-600" onclick="App.toggleWishlist('${book.id}')"
            aria-label="Retirer ${esc(book.title)} des favoris">
            <i data-lucide="trash-2" class="w-4 h-4" aria-hidden="true"></i>
          </button>
        </div>
      `;
      container.appendChild(card);
    });

    if (window.lucide) lucide.createIcons();
  },

  /* ------------------------------------------------------------- BIBLIOTHÈQUE */
  addToLibrary(item) {
    if (!item || !U.sanitizeId(item.id)) return;
    if (!this.library.some((entry) => entry.id === item.id)) {
      this.library.unshift(Object.assign({}, item, { format: U.normalizeFormat(item.format) }));
      this.saveLibraryToStorage();
    }
  },

  /** Télécharge le fichier importé par l'administrateur, sinon l'extrait gratuit. */
  async downloadEbook(bookId) {
    const book = this.getBookById(bookId);
    const id = book ? book.id : U.sanitizeId(bookId);
    if (!id) return;

    try {
      const record = window.MNEbooks ? await window.MNEbooks.get(id) : null;
      if (record && record.blob) {
        const url = URL.createObjectURL(record.blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = record.name || `${id}.${String(book && book.digitalFormat || 'PDF').toLowerCase()}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        this.showToast('Téléchargement de votre e-book lancé.', 'success');
        return;
      }
    } catch (error) {
      // Stockage local indisponible : on propose l'extrait gratuit.
    }

    if (window.CheckoutModule && typeof CheckoutModule.downloadSample === 'function') {
      CheckoutModule.downloadSample(id);
      this.showToast("Fichier complet pas encore déposé : l'extrait gratuit a été téléchargé.", 'info');
    } else {
      this.showToast("Le fichier n'est pas encore disponible sur cet appareil.", 'error');
    }
  },

  renderLibrary() {
    const grid = document.getElementById('library-books-grid');
    const emptyState = document.getElementById('library-empty-state');
    if (!grid) return;

    grid.innerHTML = '';
    if (emptyState) emptyState.classList.toggle('hidden', this.library.length > 0);
    if (!this.library.length) return;

    this.library.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition flex flex-col justify-between';
      card.innerHTML = `
        <div class="flex gap-4">
          <img src="${esc(item.cover)}" class="w-16 h-24 object-cover rounded-lg shadow-sm shrink-0" alt="" />
          <div>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">Licence personnelle</span>
            <h4 class="font-bold text-sm text-slate-900 mt-1 line-clamp-1">${esc(item.title)}</h4>
            <p class="text-xs text-slate-500 mb-2">${esc(item.author)}</p>
            <p class="text-[10px] text-slate-500">Acquis le ${esc(item.purchaseDate || 'récemment')}${item.orderRef ? ` • Commande #${esc(item.orderRef)}` : ''}</p>
          </div>
        </div>

        <div class="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2">
          <button type="button" class="py-2 px-3 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition"
            onclick="ReaderModule.open(App.getBookById('${item.id}'), true, ${esc(JSON.stringify({ name: this.currentUser ? this.currentUser.fullName : 'Client', email: this.currentUser ? this.currentUser.email : 'client@mnservic.ci' }))})">
            <i data-lucide="book-open" class="w-3.5 h-3.5" aria-hidden="true"></i> Lire
          </button>
          <button type="button" class="py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition"
            onclick="App.downloadEbook('${item.id}')">
            <i data-lucide="download" class="w-3.5 h-3.5" aria-hidden="true"></i> Télécharger
          </button>
        </div>
      `;
      grid.appendChild(card);
    });

    if (window.lucide) lucide.createIcons();
  },

  /* ---------------------------------------------------------------- COMMANDES */
  addOrder(order) {
    if (!order) return;
    this.orders.unshift(order);
    this.saveOrdersToStorage();
    if (this.isAdmin()) AdminModule.refreshView();
  },

  /** Valide une commande : stock, bibliothèque, commande. */
  commitOrder(order) {
    order.items.forEach((item) => {
      if (item.format === 'DIGITAL') return;
      const book = this.getBookById(item.bookId);
      if (book) book.stockQuantity = Math.max(0, book.stockQuantity - item.quantity);
    });
    this.saveBooksToStorage();
    this.addOrder(order);
    this.renderCatalogue();
  },

  /* ----------------------------------------------------------------- ONGLETS */
  switchTab(tabName) {
    if (tabName === 'admin' && !this.isAdmin()) {
      this.showToast("Accès réservé à l'administrateur.", 'error');
      this.openAuthModal('login');
      return;
    }

    this.activeTab = tabName;

    ['catalogue', 'library', 'wishlist', 'admin'].forEach((view) => {
      const element = document.getElementById(`view-${view}`);
      if (element) element.classList.add('hidden');
    });

    document.querySelectorAll('.nav-tab-btn').forEach((btn) => {
      btn.classList.remove('text-emerald-700', 'border-b-2', 'border-emerald-600', 'font-bold', 'bg-emerald-50');
      btn.classList.add('text-slate-600');
      btn.setAttribute('aria-current', 'false');
    });

    const activateTabButton = (id) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.classList.remove('text-slate-600');
      btn.classList.add('text-emerald-700', 'border-b-2', 'border-emerald-600', 'font-bold');
      btn.setAttribute('aria-current', 'page');
    };

    if (tabName === 'catalogue') {
      document.getElementById('view-catalogue')?.classList.remove('hidden');
      activateTabButton('nav-catalogue-btn');
    } else if (tabName === 'library') {
      document.getElementById('view-library')?.classList.remove('hidden');
      activateTabButton('nav-library-btn');
      this.renderLibrary();
    } else if (tabName === 'wishlist') {
      document.getElementById('view-wishlist')?.classList.remove('hidden');
      activateTabButton('nav-wishlist-btn');
      this.renderWishlist();
    } else if (tabName === 'admin') {
      document.getElementById('view-admin')?.classList.remove('hidden');
      AdminModule.refreshView();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (window.lucide) lucide.createIcons();
  },

  /* ---------------------------------------------------------------- ÉVÉNEMENTS */
  bindGlobalEvents() {
    const on = (id, event, handler) => {
      const element = document.getElementById(id);
      if (element) element.addEventListener(event, handler);
    };

    on('nav-catalogue-btn', 'click', () => this.switchTab('catalogue'));
    on('nav-library-btn', 'click', () => this.switchTab('library'));
    on('nav-wishlist-btn', 'click', () => this.switchTab('wishlist'));
    on('nav-admin-btn', 'click', () => this.switchTab('admin'));

    on('mobile-nav-home', 'click', () => this.switchTab('catalogue'));
    on('mobile-nav-library', 'click', () => this.switchTab('library'));
    on('mobile-nav-wishlist', 'click', () => this.switchTab('wishlist'));
    on('mobile-nav-cart', 'click', () => this.openCartDrawer());
    on('mobile-nav-admin', 'click', () => this.switchTab('admin'));

    on('header-cart-btn', 'click', () => this.openCartDrawer());
    on('cart-close-btn', 'click', () => this.closeCartDrawer());
    on('cart-backdrop', 'click', () => this.closeCartDrawer());
    on('cart-checkout-btn', 'click', () => {
      this.closeCartDrawer();
      CheckoutModule.open();
    });

    // Authentification
    on('header-login-btn', 'click', () => this.openAuthModal('login'));
    on('header-register-btn', 'click', () => this.openAuthModal('register'));
    on('header-logout-btn', 'click', () => this.logoutUser());
    on('auth-modal-close', 'click', () => this.closeAuthModal());
    on('switch-to-register', 'click', () => this.openAuthModal('register'));
    on('switch-to-login', 'click', () => this.openAuthModal('login'));
    on('admin-setup-modal-close', 'click', () => this.closeAdminSetup());
    on('admin-setup-hint-btn', 'click', () => this.openAdminSetup());

    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const identifier = document.getElementById('login-id').value;
        const password = document.getElementById('login-pass').value;
        this.loginUser(identifier, password);
      });
    }

    const registerForm = document.getElementById('register-form');
    if (registerForm) {
      registerForm.addEventListener('submit', (event) => {
        event.preventDefault();
        this.registerClient(
          document.getElementById('reg-name').value,
          document.getElementById('reg-email').value,
          document.getElementById('reg-phone').value,
          document.getElementById('reg-age').value,
          document.getElementById('reg-pass').value
        );
      });
    }

    const setupForm = document.getElementById('admin-setup-form');
    if (setupForm) {
      setupForm.addEventListener('submit', (event) => {
        event.preventDefault();
        this.configureAdminPassword(
          document.getElementById('admin-setup-pass').value,
          document.getElementById('admin-setup-confirm').value
        );
      });
    }

    // Affichage du mot de passe
    document.querySelectorAll('[data-toggle-password]').forEach((button) => {
      button.addEventListener('click', () => {
        const input = document.getElementById(button.getAttribute('data-toggle-password'));
        if (!input) return;
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        button.setAttribute('aria-label', show ? 'Masquer le mot de passe' : 'Afficher le mot de passe');
        button.setAttribute('aria-pressed', String(show));
      });
    });

    // Recherche : champ de la bannière, barre du haut et champ mobile synchronisés
    const SEARCH_FIELDS = ['hero-search-input', 'search-input', 'search-input-mobile'];

    const applySearch = U.debounce((value) => {
      this.searchQuery = value;
      this.renderCatalogue();
    }, 160);

    const syncSearchFields = (value, except) => {
      SEARCH_FIELDS.forEach((id) => {
        const field = document.getElementById(id);
        if (field && field !== except && field.value !== value) field.value = value;
      });
    };

    SEARCH_FIELDS.forEach((id) => {
      const input = document.getElementById(id);
      if (!input) return;
      input.addEventListener('input', (event) => {
        this.searchQuery = event.target.value;
        syncSearchFields(event.target.value, event.target);
        applySearch(event.target.value);
      });
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          this.searchFromHero(event.target.value);
        }
      });
    });

    const heroForm = document.getElementById('hero-search-form');
    if (heroForm) {
      heroForm.addEventListener('submit', (event) => {
        event.preventDefault();
        const field = document.getElementById('hero-search-input');
        this.searchFromHero(field ? field.value : '');
      });
    }

    document.querySelectorAll('[data-hero-query]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const value = chip.getAttribute('data-hero-query') || '';
        syncSearchFields(value, null);
        this.searchFromHero(value);
      });
    });

    const bindFilterGroup = (selector, attribute, apply) => {
      const buttons = document.querySelectorAll(selector);
      buttons.forEach((btn) => {
        btn.addEventListener('click', () => {
          buttons.forEach((other) => {
            other.classList.remove('is-active');
            other.setAttribute('aria-pressed', 'false');
          });
          btn.classList.add('is-active');
          btn.setAttribute('aria-pressed', 'true');
          apply.call(this, btn.getAttribute(attribute));
          this.renderCatalogue();
        });
      });
    };

    bindFilterGroup('.filter-origin-btn', 'data-origin', (value) => {
      this.selectedOrigin = value;
    });
    bindFilterGroup('.filter-format-btn', 'data-format', (value) => {
      this.selectedFormat = value;
    });

    on('book-detail-close-btn', 'click', () => this.closeBookDetail());
    on('book-detail-modal', 'click', (event) => {
      if (event.target.id === 'book-detail-modal') this.closeBookDetail();
    });

    on('whatsapp-floating-btn', 'click', () => {
      const message = encodeURIComponent('Bonjour M. Noel Magbi, je souhaite avoir des renseignements sur vos livres.');
      window.open(`https://wa.me/2250546428848?text=${message}`, '_blank', 'noopener');
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (this.isCartOpen()) {
        this.closeCartDrawer();
        return;
      }
      const detailModal = document.getElementById('book-detail-modal');
      if (detailModal && !detailModal.classList.contains('hidden')) this.closeBookDetail();
    });
  },

  isCartOpen() {
    const drawer = document.getElementById('cart-drawer');
    return Boolean(drawer && !drawer.classList.contains('translate-x-full'));
  },

  /* ------------------------------------------------------------------- TOASTS */
  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const colors = {
      success: 'bg-emerald-800 text-white border-emerald-600',
      error: 'bg-rose-800 text-white border-rose-600',
      info: 'bg-slate-900 text-white border-slate-700'
    };
    const icons = { success: 'check-circle', error: 'alert-triangle', info: 'info' };

    const toast = document.createElement('div');
    toast.className = `toast px-4 py-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-2.5 shadow-xl ${colors[type] || colors.info}`;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
    toast.innerHTML = `<i data-lucide="${icons[type] || 'info'}" class="w-4 h-4 shrink-0" aria-hidden="true"></i><span>${esc(message)}</span>`;
    container.appendChild(toast);

    while (container.children.length > 4) container.removeChild(container.firstElementChild);
    if (window.UI) UI.announce(message, type === 'error' ? 'assertive' : 'polite');
    if (window.lucide) lucide.createIcons();

    setTimeout(() => {
      toast.style.transition = 'all 0.3s ease';
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      setTimeout(() => toast.remove(), 320);
    }, 3800);
  }
};

document.addEventListener('DOMContentLoaded', () => {
  App.init().catch((error) => {
    console.error(error);
    const container = document.getElementById('toast-container');
    if (container) {
      const notice = document.createElement('div');
      notice.className = 'toast px-4 py-3 rounded-xl border bg-rose-800 text-white border-rose-600 text-xs font-semibold shadow-xl';
      notice.textContent = "L'application n'a pas pu démarrer. Rechargez la page ou contactez le support.";
      container.appendChild(notice);
    }
  });
});
