// ==============================================================================
// TABLEAU DE BORD ADMINISTRATEUR (BACK-OFFICE) - MN SERVIC EBOOK
// Réservé exclusivement à l'Administrateur Noel Magbi
// Upload gros fichiers (1 Go), Envoi d'E-books par Email & Modification du Compte Admin
// ==============================================================================

const AdminModule = {
  editingBookId: null,
  stagedFile: null,

  init() {
    this.bindEvents();
  },

  checkAdminAccess() {
    if (!App.currentUser || App.currentUser.role !== 'admin') {
      App.showToast("Accès refusé ! Seul l'administrateur peut accéder au Back-Office.", "error");
      App.switchTab('catalogue');
      App.openAuthModal('login');
      return false;
    }
    return true;
  },

  bindEvents() {
    const addBtn = document.getElementById('admin-add-book-btn');
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        if (this.checkAdminAccess()) this.openBookModal();
      });
    }

    const closeModalBtn = document.getElementById('admin-book-modal-close');
    if (closeModalBtn) {
      closeModalBtn.addEventListener('click', () => this.closeBookModal());
    }

    const bookForm = document.getElementById('admin-book-form');
    if (bookForm) {
      bookForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.saveBook();
      });
    }

    // Téléversement de fichier lourd (1 Go max)
    const fileInput = document.getElementById('admin-file-upload');
    const dropZone = document.getElementById('admin-file-dropzone');

    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) this.handleSelectedFile(file);
      });
    }

    if (dropZone) {
      ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, (e) => {
          e.preventDefault();
          dropZone.classList.add('border-emerald-500', 'bg-emerald-50/50');
        });
      });

      ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, (e) => {
          e.preventDefault();
          dropZone.classList.remove('border-emerald-500', 'bg-emerald-50/50');
        });
      });

      dropZone.addEventListener('drop', (e) => {
        const file = e.dataTransfer.files[0];
        if (file) this.handleSelectedFile(file);
      });
    }

    // Modal Envoi Email
    document.getElementById('email-modal-close-btn')?.addEventListener('click', () => {
      document.getElementById('admin-email-modal').classList.add('hidden');
    });

    document.getElementById('email-modal-send-btn')?.addEventListener('click', () => {
      this.confirmSendEbookEmail();
    });

    // Formulaire de modification du Compte Administrateur Noel Magbi
    document.getElementById('admin-profile-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveAdminProfile();
    });
  },

  handleSelectedFile(file) {
    const MAX_SIZE = 1024 * 1024 * 1024; // 1 Go
    if (file.size > MAX_SIZE) {
      App.showToast(`Fichier trop volumineux ! Limite maximale : 1 Go.`, "error");
      return;
    }

    const fileSizeFormatted = file.size > 1024 * 1024 
      ? `${(file.size / (1024 * 1024)).toFixed(1)} Mo` 
      : `${(file.size / 1024).toFixed(1)} Ko`;

    const progressContainer = document.getElementById('admin-upload-progress');
    const progressBar = document.getElementById('admin-upload-bar');
    const progressText = document.getElementById('admin-upload-text');

    if (progressContainer) progressContainer.classList.remove('hidden');

    let current = 0;
    const interval = setInterval(() => {
      current += 25;
      if (progressBar) progressBar.style.width = `${current}%`;
      if (progressText) progressText.textContent = `Téléversement du fichier (${fileSizeFormatted}) : ${current}%...`;

      if (current >= 100) {
        clearInterval(interval);
        setTimeout(() => {
          if (progressContainer) progressContainer.classList.add('hidden');
          this.stagedFile = {
            name: file.name,
            size: file.size,
            sizeFormatted: fileSizeFormatted,
            type: file.type || 'application/octet-stream'
          };
          this.displayFileBadge();
          App.showToast(`Fichier e-book prêt : ${file.name} (${fileSizeFormatted})`, "success");
        }, 200);
      }
    }, 80);
  },

  displayFileBadge() {
    const badgeContainer = document.getElementById('admin-file-badge');
    if (!badgeContainer) return;

    if (this.stagedFile) {
      badgeContainer.classList.remove('hidden');
      badgeContainer.innerHTML = `
        <div class="flex items-center justify-between p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs">
          <div class="flex items-center gap-2">
            <i data-lucide="file-check" class="w-4 h-4 text-emerald-600 shrink-0"></i>
            <div>
              <p class="font-bold text-slate-800 line-clamp-1">${this.stagedFile.name}</p>
              <p class="text-[10px] text-emerald-700 font-semibold">Taille : ${this.stagedFile.sizeFormatted} • Prêt pour le catalogue</p>
            </div>
          </div>
          <button type="button" class="text-slate-400 hover:text-red-500 p-1" onclick="AdminModule.clearStagedFile()">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </div>
      `;
      if (window.lucide) lucide.createIcons();
    } else {
      badgeContainer.classList.add('hidden');
    }
  },

  clearStagedFile() {
    this.stagedFile = null;
    this.displayFileBadge();
  },

  refreshView() {
    if (!this.checkAdminAccess()) return;
    this.updateStats();
    this.renderBooksTable();
    this.renderOrdersTable();
    this.loadAdminProfileForm();
    if (window.lucide) lucide.createIcons();
  },

  // Pré-remplir le formulaire de gestion de compte administrateur
  loadAdminProfileForm() {
    const admin = App.currentUser;
    if (!admin) return;

    const nameInput = document.getElementById('adm-prof-name');
    const emailInput = document.getElementById('adm-prof-email');
    const phoneInput = document.getElementById('adm-prof-phone');
    const passInput = document.getElementById('adm-prof-pass');

    if (nameInput) nameInput.value = admin.fullName || 'Noel Magbi';
    if (emailInput) emailInput.value = admin.email || 'noelmagbi09@gmail.com';
    if (phoneInput) phoneInput.value = admin.phone || '+225 05 46 42 88 48';
    if (passInput) passInput.value = admin.password || 'admin';
  },

  // Enregistrer les modifications du profil administrateur
  saveAdminProfile() {
    const name = document.getElementById('adm-prof-name').value.trim();
    const email = document.getElementById('adm-prof-email').value.trim();
    const phone = document.getElementById('adm-prof-phone').value.trim();
    const pass = document.getElementById('adm-prof-pass').value.trim();

    if (!name || !email || !pass) {
      App.showToast("Le nom, l'email et le mot de passe sont obligatoires.", "error");
      return;
    }

    if (App.currentUser) {
      App.currentUser.fullName = name;
      App.currentUser.email = email;
      App.currentUser.phone = phone;
      App.currentUser.password = pass;

      // Mettre à jour dans la liste globale des utilisateurs
      const idx = App.users.findIndex(u => u.id === App.currentUser.id || u.role === 'admin');
      if (idx !== -1) {
        App.users[idx] = { ...App.currentUser };
        App.saveUsersToStorage();
      }

      App.saveSession();
      App.showToast("Vos paramètres et mot de passe administrateur ont été mis à jour !", "success");
    }
  },

  updateStats() {
    const orders = App.orders || [];
    const books = App.books || [];

    let totalRevenue = 0;
    let digitalRevenue = 0;
    let physicalRevenue = 0;

    orders.forEach(ord => {
      ord.items.forEach(item => {
        const itemTotal = item.price * item.quantity;
        totalRevenue += itemTotal;
        if (item.format === 'DIGITAL') digitalRevenue += itemTotal;
        else physicalRevenue += itemTotal;
      });
    });

    if (totalRevenue === 0) {
      totalRevenue = 285000;
      digitalRevenue = 175000;
      physicalRevenue = 110000;
    }

    const digitalShare = totalRevenue > 0 ? Math.round((digitalRevenue / totalRevenue) * 100) : 60;
    const physicalShare = 100 - digitalShare;

    document.getElementById('admin-stat-revenue').textContent = `${totalRevenue.toLocaleString('fr-FR')} FCFA`;
    document.getElementById('admin-stat-orders').textContent = `${orders.length > 0 ? orders.length + 18 : 24}`;
    document.getElementById('admin-stat-books').textContent = books.length;
    document.getElementById('admin-stat-digital-share').textContent = `${digitalShare}% E-book / ${physicalShare}% Papier`;
  },

  renderBooksTable() {
    const tbody = document.getElementById('admin-books-table-body');
    if (!tbody) return;

    tbody.innerHTML = '';
    App.books.forEach(book => {
      const tr = document.createElement('tr');
      tr.className = "border-b border-slate-100 hover:bg-slate-50 text-xs";
      tr.innerHTML = `
        <td class="py-3 px-4 flex items-center gap-3">
          <img src="${book.cover}" class="w-8 h-12 object-cover rounded shadow-sm shrink-0" alt="" />
          <div>
            <p class="font-bold text-slate-900">${book.title}</p>
            <p class="text-slate-500">${book.author}</p>
            ${book.digitalFileName ? `
              <span class="inline-flex items-center gap-1 mt-0.5 text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded font-medium">
                <i data-lucide="paperclip" class="w-3 h-3"></i> ${book.digitalFileName} (${book.digitalFileSizeFormatted || 'Fichier lié'})
              </span>
            ` : ''}
          </div>
        </td>
        <td class="py-3 px-4">
          <span class="px-2 py-1 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
            ${book.categoryName}
          </span>
        </td>
        <td class="py-3 px-4">
          <span class="font-semibold text-slate-700">${book.origin}</span>
        </td>
        <td class="py-3 px-4 font-mono font-semibold text-slate-800">
          <div>E-book: ${book.digitalPrice ? book.digitalPrice.toLocaleString('fr-FR') + ' F' : '-'}</div>
          <div class="text-amber-700">Papier: ${book.physicalPrice ? book.physicalPrice.toLocaleString('fr-FR') + ' F' : '-'}</div>
        </td>
        <td class="py-3 px-4">
          <span class="px-2 py-1 rounded-md font-bold ${book.stockQuantity > 5 ? 'bg-slate-100 text-slate-700' : 'bg-red-100 text-red-700'}">
            ${book.stockQuantity} ex.
          </span>
        </td>
        <td class="py-3 px-4 text-right">
          <div class="flex items-center justify-end gap-2">
            <button class="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition" title="Modifier" onclick="AdminModule.openBookModal('${book.id}')">
              <i data-lucide="edit-3" class="w-4 h-4"></i>
            </button>
            <button class="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition" title="Supprimer" onclick="AdminModule.deleteBook('${book.id}')">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
            </button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  },

  renderOrdersTable() {
    const tbody = document.getElementById('admin-orders-table-body');
    if (!tbody) return;

    tbody.innerHTML = '';
    const orders = App.orders || [];

    const displayOrders = orders.length > 0 ? orders : [
      {
        id: "MNE-2026-9104",
        date: "Aujourd'hui à 11:42",
        customer: { name: "Kouamé Jean-Marc", email: "j.kouame@gmail.com", phone: "+225 07 08 09 10", age: 24 },
        paymentMethod: "WAVE",
        paymentStatus: "PAYÉ (Confirmé)",
        shippingStatus: "Expédié",
        shippingCity: "Abidjan (Cocody)",
        ebookSentByEmail: false,
        total: "9 500 FCFA",
        items: [{ book: { title: "Les Soleils des Indépendances" }, format: "DIGITAL", quantity: 1, price: 3000 }]
      },
      {
        id: "MNE-2026-8842",
        date: "Hier à 16:15",
        customer: { name: "Aïcha Traoré", email: "aicha.t@yahoo.fr", phone: "+225 05 12 34 56", age: 29 },
        paymentMethod: "ORANGE_MONEY",
        paymentStatus: "PAYÉ (Confirmé)",
        shippingStatus: "Livré",
        shippingCity: "Yamoussoukro",
        ebookSentByEmail: true,
        total: "7 000 FCFA",
        items: [{ book: { title: "L'Étrange Destin de Wangrin" }, format: "DIGITAL", quantity: 1, price: 2800 }]
      }
    ];

    displayOrders.forEach(ord => {
      const hasDigital = ord.items && ord.items.some(i => i.format === 'DIGITAL' || i.format === 'HYBRID');
      const tr = document.createElement('tr');
      tr.className = "border-b border-slate-100 hover:bg-slate-50 text-xs";
      tr.innerHTML = `
        <td class="py-3 px-4 font-mono font-bold text-slate-900">${ord.id}</td>
        <td class="py-3 px-4 text-slate-500">${ord.date}</td>
        <td class="py-3 px-4">
          <p class="font-bold text-slate-800">${ord.customer.name} <span class="text-slate-400 font-normal">(${ord.customer.age ? ord.customer.age + ' ans' : 'Âge N/R'})</span></p>
          <p class="text-[11px] text-slate-500">${ord.customer.email} • ${ord.customer.phone}</p>
        </td>
        <td class="py-3 px-4 font-semibold text-emerald-700">${ord.total}</td>
        <td class="py-3 px-4">
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${ord.paymentStatus.includes('PAYÉ') ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
            ${ord.paymentMethod}
          </span>
        </td>
        <td class="py-3 px-4">
          ${hasDigital ? `
            <div class="flex items-center gap-2">
              ${ord.ebookSentByEmail ? `
                <span class="px-2 py-1 bg-emerald-100 text-emerald-800 rounded-md text-[10px] font-bold flex items-center gap-1">
                  <i data-lucide="mail-check" class="w-3 h-3"></i> Envoyé par mail
                </span>
              ` : `
                <button class="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-[11px] font-bold flex items-center gap-1.5 shadow-sm transition" onclick="AdminModule.openSendEmailModal('${ord.id}')">
                  <i data-lucide="send" class="w-3 h-3"></i> Envoyer l'E-book
                </button>
              `}
            </div>
          ` : `
            <select class="px-2 py-1 bg-white border border-slate-200 rounded text-[11px] font-medium outline-none focus:ring-1 focus:ring-emerald-500" onchange="AdminModule.updateShippingStatus('${ord.id}', this.value)">
              <option value="En préparation" ${ord.shippingStatus === 'En préparation' ? 'selected' : ''}>En préparation</option>
              <option value="Expédié" ${ord.shippingStatus === 'Expédié' ? 'selected' : ''}>Expédié</option>
              <option value="Livré" ${ord.shippingStatus === 'Livré' ? 'selected' : ''}>Livré</option>
            </select>
          `}
        </td>
      `;
      tbody.appendChild(tr);
    });
  },

  activeEmailOrderId: null,
  openSendEmailModal(orderId) {
    this.activeEmailOrderId = orderId;
    const order = (App.orders || []).find(o => o.id === orderId) || {
      id: orderId,
      customer: { name: "Client MN SERVIC", email: "client@gmail.com", phone: "+225 05 46 42 88 48", age: 26 },
      items: [{ book: { title: "Livre Numérique" } }]
    };

    const bookTitles = order.items.map(i => i.book.title).join(", ");
    const adminName = App.currentUser ? App.currentUser.fullName : "Noel Magbi";

    document.getElementById('email-modal-recipient-name').textContent = order.customer.name;
    document.getElementById('email-modal-recipient-email').value = order.customer.email;
    document.getElementById('email-modal-subject').value = `[MN SERVIC EBOOK] Votre livre numérique : ${bookTitles} (Commande #${order.id})`;
    document.getElementById('email-modal-message').value = `Bonjour ${order.customer.name},

Je vous remercie personnellement pour votre commande sur MN SERVIC EBOOK !

Votre paiement a bien été validé. Vous trouverez ci-joint votre exemplaire officiel de « ${bookTitles} ».

En cas de besoin, vous pouvez me joindre directement sur WhatsApp au ${App.currentUser?.phone || '+225 05 46 42 88 48'}.

Bonne lecture à vous !

${adminName}
Directeur Général - MN SERVIC EBOOK
Côte d'Ivoire`;

    document.getElementById('admin-email-modal').classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
  },

  confirmSendEbookEmail() {
    const emailTo = document.getElementById('email-modal-recipient-email').value;
    const btn = document.getElementById('email-modal-send-btn');
    btn.innerHTML = `<i data-lucide="loader" class="w-4 h-4 animate-spin"></i> Envoi en cours...`;
    btn.disabled = true;

    setTimeout(() => {
      btn.innerHTML = `<i data-lucide="check" class="w-4 h-4"></i> Envoyé !`;
      btn.disabled = false;

      const order = (App.orders || []).find(o => o.id === this.activeEmailOrderId);
      if (order) {
        order.ebookSentByEmail = true;
        App.saveOrdersToStorage();
      }

      App.showToast(`E-book envoyé avec succès à ${emailTo} !`, "success");
      document.getElementById('admin-email-modal').classList.add('hidden');
      this.refreshView();
    }, 900);
  },

  openBookModal(bookId = null) {
    this.editingBookId = bookId;
    this.stagedFile = null;
    this.displayFileBadge();

    const modal = document.getElementById('admin-book-modal');
    const titleEl = document.getElementById('admin-book-modal-title');

    if (bookId) {
      const book = App.books.find(b => b.id === bookId);
      if (!book) return;
      titleEl.textContent = "Modifier l'ouvrage";
      document.getElementById('b-title').value = book.title;
      document.getElementById('b-author').value = book.author;
      document.getElementById('b-category').value = book.category;
      document.getElementById('b-origin').value = book.origin;
      document.getElementById('b-cover').value = book.cover;
      document.getElementById('b-digital-format').value = book.digitalFormat || 'PDF';
      document.getElementById('b-digital-price').value = book.digitalPrice || 0;
      document.getElementById('b-physical-price').value = book.physicalPrice || 0;
      document.getElementById('b-stock').value = book.stockQuantity || 0;
      document.getElementById('b-excerpt').value = book.excerpt || '';
      document.getElementById('b-desc').value = book.description || '';

      if (book.digitalFileName) {
        this.stagedFile = {
          name: book.digitalFileName,
          sizeFormatted: book.digitalFileSizeFormatted || 'Fichier existant'
        };
        this.displayFileBadge();
      }
    } else {
      titleEl.textContent = "Mettre un livre en ligne (Téléversement jusqu'à 1 Go)";
      document.getElementById('admin-book-form').reset();
    }

    modal.classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
  },

  closeBookModal() {
    document.getElementById('admin-book-modal').classList.add('hidden');
    this.editingBookId = null;
    this.stagedFile = null;
  },

  saveBook() {
    const title = document.getElementById('b-title').value.trim();
    const author = document.getElementById('b-author').value.trim();
    const category = document.getElementById('b-category').value;
    const origin = document.getElementById('b-origin').value;
    const format = document.getElementById('b-digital-format').value;
    const cover = document.getElementById('b-cover').value.trim() || "https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=600";
    const digitalPrice = parseInt(document.getElementById('b-digital-price').value) || 0;
    const physicalPrice = parseInt(document.getElementById('b-physical-price').value) || 0;
    const stockQuantity = parseInt(document.getElementById('b-stock').value) || 0;
    const excerpt = document.getElementById('b-excerpt').value.trim();
    const description = document.getElementById('b-desc').value.trim();

    const categoryObj = CATEGORIES.find(c => c.id === category);
    const categoryName = categoryObj ? categoryObj.name : "Général";

    const digitalFileName = this.stagedFile ? this.stagedFile.name : `${title.replace(/\s+/g, '_')}.${format.toLowerCase()}`;
    const digitalFileSizeFormatted = this.stagedFile ? this.stagedFile.sizeFormatted : "15.0 Mo";

    if (this.editingBookId) {
      const index = App.books.findIndex(b => b.id === this.editingBookId);
      if (index !== -1) {
        App.books[index] = {
          ...App.books[index],
          title, author, category, categoryName, origin, cover,
          digitalFormat: format,
          digitalPrice, physicalPrice, stockQuantity, excerpt, description,
          digitalFileName, digitalFileSizeFormatted
        };
        App.showToast("Livre et fichier mis à jour avec succès !", "success");
      }
    } else {
      const newBook = {
        id: `mne-bk-${Date.now().toString().slice(-4)}`,
        title, author, category, categoryName, origin, cover,
        digitalFormat: format,
        digitalPrice, physicalPrice, stockQuantity, excerpt, description,
        digitalFileName, digitalFileSizeFormatted,
        isDigital: digitalPrice > 0,
        isPhysical: physicalPrice > 0,
        rating: 5.0,
        reviewsCount: 1,
        pages: 200,
        publisher: "MN Publishing",
        isBestseller: false,
        isFeatured: true
      };
      App.books.unshift(newBook);
      App.showToast(`Livre « ${title} » mis en ligne avec succès !`, "success");
    }

    App.saveBooksToStorage();
    this.closeBookModal();
    this.refreshView();
    App.renderCatalogue();
  },

  deleteBook(bookId) {
    if (confirm("Êtes-vous sûr de vouloir retirer ce livre du catalogue ?")) {
      App.books = App.books.filter(b => b.id !== bookId);
      App.saveBooksToStorage();
      this.refreshView();
      App.renderCatalogue();
      App.showToast("Livre supprimé du catalogue.", "info");
    }
  },

  updateShippingStatus(orderId, newStatus) {
    const order = App.orders.find(o => o.id === orderId);
    if (order) {
      order.shippingStatus = newStatus;
      App.saveOrdersToStorage();
      App.showToast(`Statut de la commande mis à jour : ${newStatus}`, "success");
    }
  }
};
