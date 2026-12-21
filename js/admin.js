/* ==============================================================================
   BACK-OFFICE ADMINISTRATEUR - MN SERVIC EBOOK
   Réservé à l'administrateur (Noel Magbi).
   - Statistiques calculées à partir des commandes réelles (aucune donnée fictive)
   - Gestion du catalogue et des fichiers e-book (1 Go max)
   - Transmission d'un e-book par email (via le client de messagerie de l'admin)
   - Modification du compte et du mot de passe (hachage PBKDF2)
   ============================================================================== */

const AdminModule = {
  editingBookId: null,
  stagedFile: null,
  activeEmailOrderId: null,

  init() {
    this.bindEvents();
  },

  get U() {
    return window.MNEUtils;
  },

  checkAdminAccess() {
    if (!App.isAdmin()) {
      App.showToast("Accès refusé : seul l'administrateur peut ouvrir le back-office.", 'error');
      App.switchTab('catalogue');
      App.openAuthModal('login');
      return false;
    }
    return true;
  },

  bindEvents() {
    const on = (id, event, handler) => {
      const element = document.getElementById(id);
      if (element) element.addEventListener(event, handler);
    };

    on('admin-add-book-btn', 'click', () => {
      if (this.checkAdminAccess()) this.openBookModal();
    });
    on('admin-book-modal-close', 'click', () => this.closeBookModal());

    const bookForm = document.getElementById('admin-book-form');
    if (bookForm) {
      bookForm.addEventListener('submit', (event) => {
        event.preventDefault();
        this.saveBook();
      });
    }

    const fileInput = document.getElementById('admin-file-upload');
    const dropZone = document.getElementById('admin-file-dropzone');

    if (fileInput) {
      fileInput.addEventListener('change', (event) => {
        const file = event.target.files[0];
        if (file) this.handleSelectedFile(file);
      });
    }

    if (dropZone) {
      ['dragenter', 'dragover'].forEach((eventName) => {
        dropZone.addEventListener(eventName, (event) => {
          event.preventDefault();
          dropZone.classList.add('border-emerald-500', 'bg-emerald-50/50');
        });
      });

      ['dragleave', 'drop'].forEach((eventName) => {
        dropZone.addEventListener(eventName, (event) => {
          event.preventDefault();
          dropZone.classList.remove('border-emerald-500', 'bg-emerald-50/50');
        });
      });

      dropZone.addEventListener('drop', (event) => {
        const file = event.dataTransfer.files[0];
        if (file) this.handleSelectedFile(file);
      });
    }

    on('email-modal-close-btn', 'click', () => this.closeEmailModal());
    on('email-modal-send-btn', 'click', () => this.confirmSendEbookEmail());

    const profileForm = document.getElementById('admin-profile-form');
    if (profileForm) {
      profileForm.addEventListener('submit', (event) => {
        event.preventDefault();
        this.saveAdminProfile();
      });
    }
  },

  /* --------------------------------------------------------- CATALOGUE / FICHIERS */
  handleSelectedFile(file) {
    const validation = this.U.validateUpload(file);
    if (!validation.valid) {
      App.showToast(validation.message, 'error');
      return;
    }

    this.stagedFile = {
      name: this.U.sanitizeText(file.name, 200),
      size: file.size,
      sizeFormatted: this.U.formatBytes(file.size),
      type: file.type || 'application/octet-stream'
    };

    this.displayFileBadge();
    App.showToast(`Fichier prêt : ${this.stagedFile.name} (${this.stagedFile.sizeFormatted}).`, 'success');
    if (window.UI) UI.announce(`Fichier ${file.name} sélectionné, taille ${this.stagedFile.sizeFormatted}.`);
  },

  displayFileBadge() {
    const badgeContainer = document.getElementById('admin-file-badge');
    if (!badgeContainer) return;

    if (!this.stagedFile) {
      badgeContainer.classList.add('hidden');
      badgeContainer.innerHTML = '';
      return;
    }

    badgeContainer.classList.remove('hidden');
    badgeContainer.innerHTML = `
      <div class="flex items-center justify-between gap-3 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs">
        <div class="flex items-center gap-2 min-w-0">
          <i data-lucide="file-check" class="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true"></i>
          <div class="min-w-0">
            <p class="font-bold text-slate-800 line-clamp-1">${this.U.escapeHtml(this.stagedFile.name)}</p>
            <p class="text-[10px] text-emerald-800 font-semibold">Taille : ${this.U.escapeHtml(this.stagedFile.sizeFormatted)} • Référencé dans le catalogue</p>
          </div>
        </div>
        <button type="button" class="text-slate-500 hover:text-red-600 p-1" onclick="AdminModule.clearStagedFile()" aria-label="Retirer le fichier sélectionné">
          <i data-lucide="x" class="w-4 h-4" aria-hidden="true"></i>
        </button>
      </div>
      <p class="text-[10px] text-slate-500 mt-2 leading-relaxed">
        Le fichier reste sur cet appareil : joignez-le manuellement à l'email lors de l'envoi au client.
      </p>
    `;
    if (window.lucide) lucide.createIcons();
  },

  clearStagedFile() {
    this.stagedFile = null;
    const fileInput = document.getElementById('admin-file-upload');
    if (fileInput) fileInput.value = '';
    this.displayFileBadge();
  },

  /* ------------------------------------------------------------------ VUE GLOBALE */
  refreshView() {
    if (!this.checkAdminAccess()) return;
    this.updateStats();
    this.renderBooksTable();
    this.renderOrdersTable();
    this.loadAdminProfileForm();
    if (window.lucide) lucide.createIcons();
  },

  updateStats() {
    const U = this.U;
    const orders = App.orders || [];
    const books = App.books || [];

    let revenue = 0;
    let digitalRevenue = 0;
    let physicalRevenue = 0;

    orders.forEach((order) => {
      revenue += Number(order.total) || 0;
      (order.items || []).forEach((item) => {
        const amount = (Number(item.price) || 0) * (Number(item.quantity) || 0);
        if (item.format === 'DIGITAL') digitalRevenue += amount;
        else physicalRevenue += amount;
      });
    });

    const digitalBase = digitalRevenue + physicalRevenue;
    const digitalShare = digitalBase > 0 ? Math.round((digitalRevenue / digitalBase) * 100) : 0;

    const revenueEl = document.getElementById('admin-stat-revenue');
    const ordersEl = document.getElementById('admin-stat-orders');
    const booksEl = document.getElementById('admin-stat-books');
    const shareEl = document.getElementById('admin-stat-digital-share');

    if (revenueEl) revenueEl.textContent = U.formatFCFA(revenue);
    if (ordersEl) ordersEl.textContent = String(orders.length);
    if (booksEl) booksEl.textContent = String(books.length);
    if (shareEl) {
      shareEl.textContent = digitalBase > 0
        ? `${digitalShare} % e-book / ${100 - digitalShare} % papier`
        : 'Aucune vente enregistrée';
    }
  },

  loadAdminProfileForm() {
    const admin = App.currentUser;
    if (!admin || admin.role !== 'admin') return;

    const nameInput = document.getElementById('adm-prof-name');
    const emailInput = document.getElementById('adm-prof-email');
    const phoneInput = document.getElementById('adm-prof-phone');
    const currentPass = document.getElementById('adm-prof-current-pass');
    const newPass = document.getElementById('adm-prof-pass');

    if (nameInput) nameInput.value = admin.fullName || '';
    if (emailInput) emailInput.value = admin.email || '';
    if (phoneInput) phoneInput.value = admin.phone || '';
    if (currentPass) currentPass.value = '';
    if (newPass) {
      newPass.value = '';
      newPass.placeholder = 'Laisser vide pour conserver';
    }
  },

  async saveAdminProfile() {
    if (!this.checkAdminAccess()) return;
    const U = this.U;

    const name = document.getElementById('adm-prof-name').value.trim();
    const email = document.getElementById('adm-prof-email').value.trim().toLowerCase();
    const phone = document.getElementById('adm-prof-phone').value.trim();
    const currentPass = document.getElementById('adm-prof-current-pass').value;
    const newPass = document.getElementById('adm-prof-pass').value;

    if (!U.isValidFullName(name)) return App.showToast('Nom invalide.', 'error');
    if (!U.isValidEmail(email)) return App.showToast('Adresse email invalide.', 'error');
    if (!U.normalizePhone(phone)) return App.showToast('Numéro de téléphone invalide (10 chiffres).', 'error');

    const admin = App.users.find((user) => user.role === 'admin');
    if (!admin) return App.showToast('Compte administrateur introuvable.', 'error');

    // Le mot de passe est vérifié avant toute modification du profil.
    if (newPass) {
      if (!currentPass) return App.showToast('Saisissez votre mot de passe actuel pour le modifier.', 'error');
      const result = await App.changeAdminPassword(currentPass, newPass, newPass);
      if (!result.success) return App.showToast(result.message, 'error');
    }

    admin.fullName = name;
    admin.email = email;
    admin.phone = U.formatPhone(phone);
    App.currentUser = admin;
    App.saveUsersToStorage();
    App.saveSession();
    this.loadAdminProfileForm();
    App.showToast(newPass ? 'Profil et mot de passe mis à jour.' : 'Profil administrateur mis à jour.', 'success');
  },

  /* --------------------------------------------------------------- TABLEAU LIVRES */
  renderBooksTable() {
    const tbody = document.getElementById('admin-books-table-body');
    if (!tbody) return;
    const U = this.U;

    tbody.innerHTML = '';

    if (!App.books.length) {
      tbody.innerHTML = `
        <tr><td colspan="6" class="py-8 px-4 text-center text-xs text-slate-500">
          Aucun livre dans le catalogue. Utilisez « Mettre un livre en ligne » pour commencer.
        </td></tr>`;
      return;
    }

    App.books.forEach((book) => {
      const tr = document.createElement('tr');
      tr.className = 'border-b border-slate-100 hover:bg-slate-50 text-xs';
      tr.innerHTML = `
        <td class="py-3 px-4">
          <div class="flex items-center gap-3">
            <img src="${U.escapeHtml(book.cover)}" class="w-8 h-12 object-cover rounded shadow-sm shrink-0" alt="" />
            <div class="min-w-0">
              <p class="font-bold text-slate-900 line-clamp-1">${U.escapeHtml(book.title)}</p>
              <p class="text-slate-500 line-clamp-1">${U.escapeHtml(book.author)}</p>
              ${book.digitalFileName ? `
                <span class="inline-flex items-center gap-1 mt-0.5 text-[10px] text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded font-medium">
                  <i data-lucide="paperclip" class="w-3 h-3" aria-hidden="true"></i>
                  <span class="line-clamp-1">${U.escapeHtml(book.digitalFileName)}</span>
                  ${book.digitalFileSizeFormatted ? `(${U.escapeHtml(book.digitalFileSizeFormatted)})` : ''}
                </span>
              ` : ''}
            </div>
          </div>
        </td>
        <td class="py-3 px-4">
          <span class="px-2 py-1 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
            ${U.escapeHtml(book.categoryName)}
          </span>
        </td>
        <td class="py-3 px-4 font-semibold text-slate-700">${U.escapeHtml(book.origin)}</td>
        <td class="py-3 px-4 font-mono text-slate-800 whitespace-nowrap">
          <div>E-book : ${book.digitalPrice ? U.formatFCFA(book.digitalPrice) : '—'}</div>
          <div class="text-amber-700">Papier : ${book.physicalPrice ? U.formatFCFA(book.physicalPrice) : '—'}</div>
        </td>
        <td class="py-3 px-4">
          <span class="px-2 py-1 rounded-md font-bold ${book.stockQuantity > 5 ? 'bg-slate-100 text-slate-700' : 'bg-red-100 text-red-700'}">
            ${book.stockQuantity} ex.
          </span>
        </td>
        <td class="py-3 px-4 text-right">
          <div class="flex items-center justify-end gap-2">
            <button type="button" class="p-1.5 text-blue-700 hover:bg-blue-50 rounded-lg transition" title="Modifier" aria-label="Modifier ${U.escapeHtml(book.title)}"
              onclick="AdminModule.openBookModal('${book.id}')">
              <i data-lucide="edit-3" class="w-4 h-4" aria-hidden="true"></i>
            </button>
            <button type="button" class="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition" title="Supprimer" aria-label="Supprimer ${U.escapeHtml(book.title)}"
              onclick="AdminModule.deleteBook('${book.id}')">
              <i data-lucide="trash-2" class="w-4 h-4" aria-hidden="true"></i>
            </button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  },

  openBookModal(bookId = null) {
    if (!this.checkAdminAccess()) return;

    const U = this.U;
    this.editingBookId = bookId ? U.sanitizeId(bookId) : null;
    this.stagedFile = null;
    this.displayFileBadge();

    const modal = document.getElementById('admin-book-modal');
    const titleEl = document.getElementById('admin-book-modal-title');
    if (!modal) return;

    if (this.editingBookId) {
      const book = App.getBookById(this.editingBookId);
      if (!book) return;
      titleEl.textContent = "Modifier l'ouvrage";
      document.getElementById('b-title').value = book.title;
      document.getElementById('b-author').value = book.author;
      document.getElementById('b-category').value = book.category;
      document.getElementById('b-origin').value = book.origin;
      document.getElementById('b-cover').value = book.cover;
      document.getElementById('b-digital-format').value = book.digitalFormat;
      document.getElementById('b-digital-price').value = book.digitalPrice;
      document.getElementById('b-physical-price').value = book.physicalPrice;
      document.getElementById('b-stock').value = book.stockQuantity;
      document.getElementById('b-excerpt').value = book.excerpt;
      document.getElementById('b-desc').value = book.description;

      if (book.digitalFileName) {
        this.stagedFile = {
          name: book.digitalFileName,
          sizeFormatted: book.digitalFileSizeFormatted || 'Fichier existant',
          size: 0
        };
        this.displayFileBadge();
      }
    } else {
      titleEl.textContent = "Mettre un livre en ligne (fichier jusqu'à 1 Go)";
      document.getElementById('admin-book-form').reset();
      document.getElementById('b-cover').value = '';
    }

    modal.classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
  },

  closeBookModal() {
    const modal = document.getElementById('admin-book-modal');
    if (modal) modal.classList.add('hidden');
    this.editingBookId = null;
    this.stagedFile = null;
    this.displayFileBadge();
  },

  saveBook() {
    if (!this.checkAdminAccess()) return;
    const U = this.U;

    const title = document.getElementById('b-title').value.trim();
    const author = document.getElementById('b-author').value.trim();
    const category = document.getElementById('b-category').value;
    const origin = document.getElementById('b-origin').value;
    const format = document.getElementById('b-digital-format').value;
    const cover = U.sanitizeImageUrl(document.getElementById('b-cover').value.trim(), FALLBACK_COVER);
    const digitalPrice = Math.max(0, Math.round(Number(document.getElementById('b-digital-price').value) || 0));
    const physicalPrice = Math.max(0, Math.round(Number(document.getElementById('b-physical-price').value) || 0));
    const stockQuantity = Math.max(0, Math.round(Number(document.getElementById('b-stock').value) || 0));
    const excerpt = document.getElementById('b-excerpt').value.trim();
    const description = document.getElementById('b-desc').value.trim();

    if (title.length < 2 || title.length > 255) return App.showToast('Titre invalide (2 à 255 caractères).', 'error');
    if (!U.isValidFullName(author)) return App.showToast('Nom de l’auteur invalide.', 'error');
    if (digitalPrice <= 0 && physicalPrice <= 0) {
      return App.showToast('Indiquez au moins un prix (e-book ou papier).', 'error');
    }
    if (description.length < 20) return App.showToast('Ajoutez une description d’au moins 20 caractères.', 'error');
    if (physicalPrice > 0 && stockQuantity <= 0) {
      App.showToast('Stock papier à 0 : le livre papier ne sera pas proposé à la vente.', 'info');
    }

    const categoryMeta = CATEGORIES.find((item) => item.id === category);
    const categoryName = categoryMeta ? categoryMeta.name : 'Général';

    const digitalFileName = this.stagedFile
      ? this.stagedFile.name
      : `${U.slugify(title) || 'livre'}.${String(format).toLowerCase()}`;
    const digitalFileSizeFormatted = this.stagedFile && this.stagedFile.sizeFormatted
      ? this.stagedFile.sizeFormatted
      : 'À téléverser';

    if (this.editingBookId) {
      const index = App.books.findIndex((book) => book.id === this.editingBookId);
      if (index === -1) return App.showToast('Livre introuvable.', 'error');
      App.books[index] = Object.assign({}, App.books[index], {
        title,
        author,
        category,
        categoryName,
        origin,
        cover,
        digitalFormat: ['PDF', 'EPUB', 'MOBI', 'AUDIO'].includes(format) ? format : 'PDF',
        digitalPrice,
        physicalPrice,
        stockQuantity,
        excerpt: excerpt || App.books[index].excerpt,
        description,
        digitalFileName,
        digitalFileSizeFormatted,
        isDigital: digitalPrice > 0,
        isPhysical: physicalPrice > 0
      });
      App.showToast('Livre et fichier mis à jour avec succès.', 'success');
    } else {
      const newBook = {
        id: U.uid('mne-bk'),
        title,
        author,
        category,
        categoryName,
        origin,
        cover,
        digitalFormat: ['PDF', 'EPUB', 'MOBI', 'AUDIO'].includes(format) ? format : 'PDF',
        digitalPrice,
        physicalPrice,
        stockQuantity,
        excerpt: excerpt || 'Extrait non disponible pour cet ouvrage.',
        description,
        digitalFileName,
        digitalFileSizeFormatted,
        isDigital: digitalPrice > 0,
        isPhysical: physicalPrice > 0,
        rating: 5,
        reviewsCount: 0,
        pages: 200,
        publisher: 'MN Publishing',
        publicationYear: new Date().getFullYear(),
        language: 'Français',
        isBestseller: false,
        isFeatured: true
      };
      App.books.unshift(newBook);
      App.showToast(`Livre « ${title} » mis en ligne.`, 'success');
    }

    App.saveBooksToStorage();
    this.closeBookModal();
    this.refreshView();
    App.renderCatalogue();
  },

  deleteBook(bookId) {
    if (!this.checkAdminAccess()) return;
    const book = App.getBookById(bookId);
    if (!book) return;

    if (!window.confirm(`Retirer « ${book.title} » du catalogue ? Cette action est irréversible.`)) return;

    App.books = App.books.filter((item) => item.id !== book.id);
    App.cart = App.cart.filter((line) => line.bookId !== book.id);
    App.wishlist = App.wishlist.filter((id) => id !== book.id);
    App.saveBooksToStorage();
    App.saveCartToStorage();
    App.saveWishlistToStorage();
    this.refreshView();
    App.renderCatalogue();
    App.showToast('Livre supprimé du catalogue.', 'info');
  },

  /* ------------------------------------------------------------- COMMANDES */
  renderOrdersTable() {
    const tbody = document.getElementById('admin-orders-table-body');
    if (!tbody) return;
    const U = this.U;
    const orders = App.orders || [];

    tbody.innerHTML = '';

    if (!orders.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="py-10 px-4 text-center">
            <p class="text-sm font-semibold text-slate-700">Aucune commande pour le moment</p>
            <p class="text-xs text-slate-500 mt-1">Les commandes passées par vos clients apparaîtront ici automatiquement.</p>
          </td>
        </tr>`;
      return;
    }

    orders.forEach((order) => {
      const hasDigital = (order.items || []).some((item) => item.format !== 'PHYSICAL');
      const isPaid = /pay[ée]|confirm/i.test(order.paymentStatus) && !/attente/i.test(order.paymentStatus);
      const tr = document.createElement('tr');
      tr.className = 'border-b border-slate-100 hover:bg-slate-50 text-xs align-top';
      tr.innerHTML = `
        <td class="py-3 px-4 font-mono font-bold text-slate-900 whitespace-nowrap">${U.escapeHtml(order.id)}</td>
        <td class="py-3 px-4 text-slate-500 whitespace-nowrap">${U.escapeHtml(order.date)}</td>
        <td class="py-3 px-4">
          <p class="font-bold text-slate-800">${U.escapeHtml(order.customer.name)}
            <span class="text-slate-500 font-normal">(${order.customer.age ? `${order.customer.age} ans` : 'âge non renseigné'})</span>
          </p>
          <p class="text-[11px] text-slate-500">${U.escapeHtml(order.customer.email)}</p>
          <p class="text-[11px] text-slate-500">${U.escapeHtml(order.customer.phone)}</p>
          <p class="text-[11px] text-slate-500 mt-1">
            ${(order.items || []).map((item) => `${U.escapeHtml(item.title || 'Livre')} ×${item.quantity}`).join(', ')}
          </p>
        </td>
        <td class="py-3 px-4 font-semibold text-emerald-700 whitespace-nowrap">${U.formatFCFA(order.total)}</td>
        <td class="py-3 px-4">
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
            ${U.escapeHtml(order.paymentMethodLabel || order.paymentMethod)}
          </span>
          <p class="text-[10px] text-slate-500 mt-1">${U.escapeHtml(order.paymentStatus)}</p>
        </td>
        <td class="py-3 px-4">
          ${hasDigital ? `
            ${order.ebookSentByEmail ? `
              <span class="px-2 py-1 bg-emerald-100 text-emerald-800 rounded-md text-[10px] font-bold inline-flex items-center gap-1">
                <i data-lucide="mail-check" class="w-3 h-3" aria-hidden="true"></i> Envoyé par email
              </span>
            ` : `
              <button type="button" class="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-[11px] font-bold inline-flex items-center gap-1.5 shadow-sm transition"
                onclick="AdminModule.openSendEmailModal('${order.id}')">
                <i data-lucide="send" class="w-3 h-3" aria-hidden="true"></i> Envoyer l'e-book
              </button>
            `}
          ` : ''}

          ${order.shippingStatus && order.shippingStatus !== 'Numérique' ? `
            <select class="mt-2 px-2 py-1 bg-white border border-slate-200 rounded text-[11px] font-medium outline-none focus:ring-1 focus:ring-emerald-500"
              aria-label="Statut de livraison de la commande ${U.escapeHtml(order.id)}"
              onchange="AdminModule.updateShippingStatus('${U.escapeHtml(order.id)}', this.value)">
              ${['En préparation', 'Expédié', 'Livré'].map((status) => `
                <option value="${status}" ${order.shippingStatus === status ? 'selected' : ''}>${status}</option>
              `).join('')}
            </select>
          ` : ''}
        </td>
      `;
      tbody.appendChild(tr);
    });

    if (window.lucide) lucide.createIcons();
  },

  updateShippingStatus(orderId, newStatus) {
    if (!this.checkAdminAccess()) return;
    const allowed = ['En préparation', 'Expédié', 'Livré'];
    if (!allowed.includes(newStatus)) return;

    const order = App.orders.find((item) => item.id === orderId);
    if (!order) return;

    order.shippingStatus = newStatus;
    App.saveOrdersToStorage();
    App.showToast(`Statut de la commande mis à jour : ${newStatus}.`, 'success');
  },

  /* -------------------------------------------------------- ENVOI E-BOOK EMAIL */
  openSendEmailModal(orderId) {
    if (!this.checkAdminAccess()) return;
    const U = this.U;

    const order = App.orders.find((item) => item.id === orderId);
    if (!order) return App.showToast('Commande introuvable.', 'error');

    this.activeEmailOrderId = order.id;
    const bookTitles = (order.items || [])
      .filter((item) => item.format !== 'PHYSICAL')
      .map((item) => item.title)
      .filter(Boolean)
      .join(', ') || 'Livre numérique';
    const adminName = App.currentUser ? App.currentUser.fullName : 'Noel Magbi';
    const adminPhone = App.currentUser ? App.currentUser.phone : '+225 05 46 42 88 48';

    document.getElementById('email-modal-recipient-name').textContent = order.customer.name;
    document.getElementById('email-modal-recipient-email').value = order.customer.email;
    document.getElementById('email-modal-subject').value =
      `[MN SERVIC EBOOK] Votre livre numérique : ${bookTitles} (commande ${order.id})`;
    document.getElementById('email-modal-message').value =
`Bonjour ${order.customer.name},

Je vous remercie personnellement pour votre commande sur MN SERVIC EBOOK.

Votre commande ${order.id} est enregistrée. Vous trouverez ci-joint votre exemplaire officiel de « ${bookTitles} ».

En cas de besoin, vous pouvez me joindre directement sur WhatsApp au ${adminPhone}.

Bonne lecture !

${adminName}
Directeur Général - MN SERVIC EBOOK
Abidjan / Yamoussoukro, Côte d'Ivoire`;

    document.getElementById('admin-email-modal').classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
  },

  closeEmailModal() {
    const modal = document.getElementById('admin-email-modal');
    if (modal) modal.classList.add('hidden');
    this.activeEmailOrderId = null;
  },

  confirmSendEbookEmail() {
    if (!this.checkAdminAccess()) return;
    const U = this.U;

    const emailTo = document.getElementById('email-modal-recipient-email').value.trim();
    const subject = document.getElementById('email-modal-subject').value.trim();
    const message = document.getElementById('email-modal-message').value;

    if (!U.isValidEmail(emailTo)) return App.showToast('Adresse email du destinataire invalide.', 'error');
    if (!subject) return App.showToast('Le sujet du message est vide.', 'error');

    const mailto = `mailto:${encodeURIComponent(emailTo)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
    window.location.href = mailto;

    const order = App.orders.find((item) => item.id === this.activeEmailOrderId);
    if (order) {
      order.ebookSentByEmail = true;
      App.saveOrdersToStorage();
    }

    App.showToast(`Votre messagerie s'ouvre pour ${emailTo}. Joignez le fichier puis envoyez.`, 'info');
    this.closeEmailModal();
    this.refreshView();
  }
};
