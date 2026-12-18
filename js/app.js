// ==============================================================================
// APPLICATION PRINCIPALE FRONTEND - MN SERVIC EBOOK
// Authentification Sécurisée : Compte Administrateur Protégé & Comptes Clients
// ==============================================================================

const App = {
  books: [],
  cart: [],
  wishlist: [],
  library: [],
  orders: [],
  users: [],
  currentUser: null,
  activeTab: 'catalogue',
  selectedCategory: 'all',
  selectedFormat: 'all',
  selectedOrigin: 'all',
  searchQuery: '',

  init() {
    this.loadState();
    this.renderCategoryPills();
    this.renderCatalogue();
    this.renderWishlist();
    this.renderLibrary();
    this.updateCartBadge();
    this.updateUserUI();
    this.bindGlobalEvents();

    ReaderModule.init();
    CheckoutModule.init();
    AdminModule.init();

    if (window.lucide) lucide.createIcons();

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(err => {
        console.log('SW registration skipped:', err);
      });
    }
  },

  loadState() {
    const savedBooks = localStorage.getItem('mne_books');
    this.books = savedBooks ? JSON.parse(savedBooks) : [...INITIAL_BOOKS];

    const savedCart = localStorage.getItem('mne_cart');
    this.cart = savedCart ? JSON.parse(savedCart) : [];

    const savedWishlist = localStorage.getItem('mne_wishlist');
    this.wishlist = savedWishlist ? JSON.parse(savedWishlist) : [];

    const savedLibrary = localStorage.getItem('mne_library');
    this.library = savedLibrary ? JSON.parse(savedLibrary) : [];

    const savedOrders = localStorage.getItem('mne_orders');
    this.orders = savedOrders ? JSON.parse(savedOrders) : [];

    // GESTION DU COMPTE ADMINISTRATEUR SÉCURISÉ NOEL MAGBI
    const savedUsers = localStorage.getItem('mne_users');
    let loadedUsers = savedUsers ? JSON.parse(savedUsers) : [];

    const adminIndex = loadedUsers.findIndex(u => u.role === 'admin' || u.email.toLowerCase() === DEFAULT_ADMIN.email.toLowerCase());
    if (adminIndex === -1) {
      loadedUsers.unshift({ ...DEFAULT_ADMIN });
    } else {
      // Mise à jour stricte des identifiants confidentiels de l'administrateur
      loadedUsers[adminIndex].email = DEFAULT_ADMIN.email;
      loadedUsers[adminIndex].password = DEFAULT_ADMIN.password;
      loadedUsers[adminIndex].role = 'admin';
    }
    this.users = loadedUsers;
    this.saveUsersToStorage();

    // Session active
    const savedSession = localStorage.getItem('mne_current_user');
    if (savedSession) {
      this.currentUser = JSON.parse(savedSession);
      const freshUser = this.users.find(u => u.id === this.currentUser.id);
      if (freshUser) {
        this.currentUser = freshUser;
      }
    } else {
      this.currentUser = null;
    }
  },

  saveBooksToStorage() {
    localStorage.setItem('mne_books', JSON.stringify(this.books));
  },
  saveCartToStorage() {
    localStorage.setItem('mne_cart', JSON.stringify(this.cart));
    this.updateCartBadge();
  },
  saveWishlistToStorage() {
    localStorage.setItem('mne_wishlist', JSON.stringify(this.wishlist));
    this.renderWishlist();
  },
  saveLibraryToStorage() {
    localStorage.setItem('mne_library', JSON.stringify(this.library));
    this.renderLibrary();
  },
  saveOrdersToStorage() {
    localStorage.setItem('mne_orders', JSON.stringify(this.orders));
  },
  saveUsersToStorage() {
    localStorage.setItem('mne_users', JSON.stringify(this.users));
  },
  saveSession() {
    if (this.currentUser) {
      localStorage.setItem('mne_current_user', JSON.stringify(this.currentUser));
    } else {
      localStorage.removeItem('mne_current_user');
    }
    this.updateUserUI();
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

      if (userNameEl) {
        userNameEl.textContent = this.currentUser.fullName;
      }

      if (this.currentUser.role === 'admin') {
        if (userRoleEl) {
          userRoleEl.textContent = "👑 Administrateur";
          userRoleEl.className = "text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200";
        }
        if (adminTabBtn) adminTabBtn.classList.remove('hidden');
        if (mobileAdminBtn) mobileAdminBtn.classList.remove('hidden');
      } else {
        if (userRoleEl) {
          userRoleEl.textContent = `Client (${this.currentUser.age || 20} ans)`;
          userRoleEl.className = "text-[10px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full";
        }
        if (adminTabBtn) adminTabBtn.classList.add('hidden');
        if (mobileAdminBtn) mobileAdminBtn.classList.add('hidden');

        if (this.activeTab === 'admin') {
          this.switchTab('catalogue');
        }
      }
    } else {
      if (guestBox) guestBox.classList.remove('hidden');
      if (userBox) userBox.classList.add('hidden');
      if (adminTabBtn) adminTabBtn.classList.add('hidden');
      if (mobileAdminBtn) mobileAdminBtn.classList.add('hidden');

      if (this.activeTab === 'admin') {
        this.switchTab('catalogue');
      }
    }

    if (window.lucide) lucide.createIcons();
  },

  openAuthModal(mode = 'login') {
    const modal = document.getElementById('auth-modal');
    const loginSection = document.getElementById('auth-login-section');
    const registerSection = document.getElementById('auth-register-section');

    if (mode === 'login') {
      loginSection.classList.remove('hidden');
      registerSection.classList.add('hidden');
    } else {
      loginSection.classList.add('hidden');
      registerSection.classList.remove('hidden');
    }

    modal.classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
  },

  closeAuthModal() {
    document.getElementById('auth-modal').classList.add('hidden');
  },

  registerClient(fullName, email, phone, age, password) {
    if (!fullName || !email || !phone || !password) {
      this.showToast("Veuillez renseigner tous les champs obligatoires.", "error");
      return;
    }

    // Protection : interdiction de créer un compte avec l'adresse de l'administrateur
    if (email.toLowerCase() === DEFAULT_ADMIN.email.toLowerCase()) {
      this.showToast("Cette adresse email est réservée.", "error");
      return;
    }

    if (this.users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
      this.showToast("Un compte existe déjà avec cette adresse email.", "error");
      return;
    }

    const newUser = {
      id: `usr_${Date.now()}`,
      fullName,
      email: email.toLowerCase(),
      phone,
      age: parseInt(age) || 25,
      password,
      role: 'client'
    };

    this.users.push(newUser);
    this.saveUsersToStorage();

    this.currentUser = newUser;
    this.saveSession();
    this.closeAuthModal();

    this.showToast(`Bienvenue ${fullName} ! Votre compte client est prêt.`, "success");
  },

  // CONNEXION SÉCURISÉE (VÉRIFICATION STRICTE DE L'ADMINISTRATEUR ET DES CLIENTS)
  loginUser(identifier, password) {
    const id = identifier.trim().toLowerCase();
    const cleanPhone = id.replace(/[^0-9]/g, '');

    // 1. Vérification sécurisée du compte Administrateur
    const adminUser = this.users.find(u => u.role === 'admin') || DEFAULT_ADMIN;
    const adminPhoneClean = (adminUser.phone || '').replace(/[^0-9]/g, '');

    const isAdminIdentifier = (id === adminUser.email.toLowerCase() || (cleanPhone && cleanPhone.endsWith('0546428848')));

    if (isAdminIdentifier) {
      if (password === adminUser.password) {
        this.currentUser = adminUser;
        this.saveSession();
        this.closeAuthModal();
        this.showToast(`Bienvenue M. Noel Magbi ! Mode Administrateur activé.`, "success");
        this.switchTab('admin');
        return;
      } else {
        this.showToast("Mot de passe administrateur incorrect.", "error");
        return;
      }
    }

    // 2. Vérification des comptes Clients
    const client = this.users.find(u => 
      u.role !== 'admin' &&
      (u.email.toLowerCase() === id || (u.phone && u.phone.replace(/[^0-9]/g, '').includes(cleanPhone)))
    );

    if (client) {
      if (client.password === password) {
        this.currentUser = client;
        this.saveSession();
        this.closeAuthModal();
        this.showToast(`Heureux de vous revoir, ${client.fullName} !`, "success");
        return;
      } else {
        this.showToast("Mot de passe incorrect.", "error");
        return;
      }
    }

    this.showToast("Aucun compte trouvé avec cet identifiant.", "error");
  },

  logoutUser() {
    this.currentUser = null;
    this.saveSession();
    this.switchTab('catalogue');
    this.showToast("Vous avez été déconnecté.", "info");
  },

  renderCategoryPills() {
    const container = document.getElementById('category-pills-container');
    if (!container) return;

    container.innerHTML = '';
    CATEGORIES.forEach(cat => {
      const btn = document.createElement('button');
      const isActive = this.selectedCategory === cat.id;
      btn.className = `px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition flex items-center gap-2 ${
        isActive 
          ? 'bg-emerald-700 text-white shadow-md shadow-emerald-700/20' 
          : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
      }`;
      btn.innerHTML = `<i data-lucide="${cat.icon}" class="w-4 h-4"></i> ${cat.name}`;
      btn.addEventListener('click', () => {
        this.selectedCategory = cat.id;
        this.renderCategoryPills();
        this.renderCatalogue();
      });
      container.appendChild(btn);
    });

    if (window.lucide) lucide.createIcons();
  },

  renderCatalogue() {
    const grid = document.getElementById('books-grid');
    const emptyState = document.getElementById('catalogue-empty-state');
    const countBadge = document.getElementById('catalogue-count-badge');
    if (!grid) return;

    grid.innerHTML = '';

    let filtered = this.books.filter(b => {
      const matchCat = this.selectedCategory === 'all' || b.category === this.selectedCategory;
      const matchOrigin = this.selectedOrigin === 'all' || b.origin.toLowerCase() === this.selectedOrigin.toLowerCase();

      let matchFormat = true;
      if (this.selectedFormat === 'digital') matchFormat = b.isDigital;
      if (this.selectedFormat === 'physical') matchFormat = b.isPhysical;

      let matchSearch = true;
      if (this.searchQuery.trim() !== '') {
        const q = this.searchQuery.toLowerCase();
        matchSearch = b.title.toLowerCase().includes(q) || 
                      b.author.toLowerCase().includes(q) || 
                      b.description.toLowerCase().includes(q) ||
                      (b.isbn && b.isbn.includes(q));
      }

      return matchCat && matchOrigin && matchFormat && matchSearch;
    });

    if (countBadge) {
      countBadge.textContent = `${filtered.length} livre${filtered.length > 1 ? 's' : ''}`;
    }

    if (filtered.length === 0) {
      if (emptyState) emptyState.classList.remove('hidden');
      return;
    } else {
      if (emptyState) emptyState.classList.add('hidden');
    }

    filtered.forEach(book => {
      const isWishlisted = this.wishlist.includes(book.id);
      const card = document.createElement('div');
      card.className = "bg-white rounded-2xl border border-slate-200/80 hover:border-emerald-300 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col overflow-hidden group";

      card.innerHTML = `
        <div class="relative bg-slate-100 p-4 flex items-center justify-center overflow-hidden cursor-pointer" onclick="App.openBookDetail('${book.id}')">
          <div class="absolute top-3 left-3 z-10 flex flex-col gap-1.5">
            ${book.isDigital ? '<span class="px-2 py-0.5 rounded-md text-[10px] font-bold badge-digital shadow-sm">E-BOOK</span>' : ''}
            ${book.isPhysical ? '<span class="px-2 py-0.5 rounded-md text-[10px] font-bold badge-physical shadow-sm">PAPIER</span>' : ''}
            ${book.isBestseller ? '<span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-600 text-white shadow-sm">TOP VENTE</span>' : ''}
          </div>

          <button class="absolute top-3 right-3 z-10 p-2 rounded-full bg-white/80 backdrop-blur-md text-slate-400 hover:text-rose-500 hover:bg-white shadow-sm transition" onclick="event.stopPropagation(); App.toggleWishlist('${book.id}')" title="Ajouter aux favoris">
            <i data-lucide="heart" class="w-4 h-4 ${isWishlisted ? 'fill-rose-500 text-rose-500' : ''}"></i>
          </button>

          <div class="w-32 h-44 sm:w-36 sm:h-52 book-cover-3d rounded shadow-md overflow-hidden bg-slate-200">
            <div class="book-spine-effect"></div>
            <img src="${book.cover}" alt="${book.title}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />
          </div>

          <button class="absolute bottom-3 inset-x-4 py-2 bg-slate-900/85 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl backdrop-blur-md opacity-0 group-hover:opacity-100 transition-all duration-300 flex items-center justify-center gap-1.5 shadow-lg" onclick="event.stopPropagation(); ReaderModule.open(App.getBookById('${book.id}'))">
            <i data-lucide="eye" class="w-3.5 h-3.5"></i> Lire un extrait gratuit
          </button>
        </div>

        <div class="p-4 sm:p-5 flex-1 flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between text-[11px] text-slate-500 mb-1">
              <span class="font-medium text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded">${book.categoryName}</span>
              <span class="flex items-center gap-1 text-amber-500 font-bold">
                <i data-lucide="star" class="w-3 h-3 fill-amber-400"></i> ${book.rating} (${book.reviewsCount})
              </span>
            </div>

            <h3 class="font-bold text-slate-900 text-sm sm:text-base line-clamp-1 group-hover:text-emerald-700 transition cursor-pointer" onclick="App.openBookDetail('${book.id}')">
              ${book.title}
            </h3>
            <p class="text-xs text-slate-500 italic mb-2">${book.author}</p>
            <p class="text-xs text-slate-600 line-clamp-2 leading-relaxed mb-4">${book.description}</p>
          </div>

          <div class="pt-3 border-t border-slate-100">
            <div class="flex items-baseline justify-between mb-3">
              <div>
                <span class="text-[10px] text-slate-600 block uppercase font-medium">À partir de</span>
                <span class="text-base sm:text-lg font-extrabold text-emerald-700">
                  ${(book.isDigital ? book.digitalPrice : book.physicalPrice).toLocaleString('fr-FR')} <span class="text-xs">FCFA</span>
                </span>
              </div>
              ${book.isPhysical ? `
                <div class="text-right">
                  <span class="text-[10px] text-amber-700 font-medium">Papier : ${book.physicalPrice.toLocaleString('fr-FR')} F</span>
                  <span class="block text-[10px] text-slate-600">Stock: ${book.stockQuantity}</span>
                </div>
              ` : ''}
            </div>

            <div class="grid grid-cols-2 gap-2">
              ${book.isDigital ? `
                <button class="py-2 px-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition" onclick="App.addToCart('${book.id}', 'DIGITAL')">
                  <i data-lucide="download" class="w-3.5 h-3.5"></i> E-Book
                </button>
              ` : ''}

              ${book.isPhysical ? `
                <button class="py-2 px-2 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition ${!book.isDigital ? 'col-span-2' : ''}" onclick="App.addToCart('${book.id}', 'PHYSICAL')">
                  <i data-lucide="truck" class="w-3.5 h-3.5"></i> Papier
                </button>
              ` : ''}
            </div>
          </div>

        </div>
      `;
      grid.appendChild(card);
    });

    if (window.lucide) lucide.createIcons();
  },

  getBookById(id) {
    return this.books.find(b => b.id === id);
  },

  openBookDetail(bookId) {
    const book = this.getBookById(bookId);
    if (!book) return;

    const modal = document.getElementById('book-detail-modal');
    const container = document.getElementById('book-detail-content');
    const isWishlisted = this.wishlist.includes(book.id);

    container.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-12 gap-6 p-6 sm:p-8">
        <div class="md:col-span-5 flex flex-col items-center">
          <div class="w-48 sm:w-56 h-72 rounded-lg book-cover-3d shadow-2xl overflow-hidden bg-slate-200 mb-4">
            <div class="book-spine-effect"></div>
            <img src="${book.cover}" alt="${book.title}" class="w-full h-full object-cover" />
          </div>

          <button class="w-full py-3 bg-slate-900 hover:bg-emerald-800 text-white rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-md transition" onclick="ReaderModule.open(App.getBookById('${book.id}'))">
            <i data-lucide="book-open" class="w-4 h-4 text-emerald-400"></i> Lire les premières pages (Extrait gratuit)
          </button>

          <div class="w-full mt-4 p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-600 space-y-1">
            <div class="flex justify-between"><span>Auteur :</span> <strong class="text-slate-800">${book.author}</strong></div>
            <div class="flex justify-between"><span>Éditeur :</span> <strong>${book.publisher || 'MN Publishing'}</strong></div>
            <div class="flex justify-between"><span>Format :</span> <strong>${book.digitalFormat || 'PDF'} (${book.digitalFileSizeFormatted || 'Téléchargement'})</strong></div>
            <div class="flex justify-between"><span>ISBN :</span> <strong class="font-mono">${book.isbn || '978-2-000-000'}</strong></div>
          </div>
        </div>

        <div class="md:col-span-7 flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-2">
              <span class="px-2.5 py-1 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-lg uppercase tracking-wide">
                ${book.categoryName} • ${book.origin}
              </span>
              <button class="p-2 text-slate-400 hover:text-rose-500 rounded-full" onclick="App.toggleWishlist('${book.id}')">
                <i data-lucide="heart" class="w-5 h-5 ${isWishlisted ? 'fill-rose-500 text-rose-500' : ''}"></i>
              </button>
            </div>

            <h1 class="text-xl sm:text-2xl font-extrabold text-slate-900 mb-1">${book.title}</h1>
            <p class="text-sm text-slate-600 italic mb-4">Par ${book.author}</p>

            <div class="flex items-center gap-2 mb-4 text-xs">
              <div class="flex text-amber-400">
                <i data-lucide="star" class="w-4 h-4 fill-amber-400"></i>
                <i data-lucide="star" class="w-4 h-4 fill-amber-400"></i>
                <i data-lucide="star" class="w-4 h-4 fill-amber-400"></i>
                <i data-lucide="star" class="w-4 h-4 fill-amber-400"></i>
                <i data-lucide="star" class="w-4 h-4 fill-amber-400"></i>
              </div>
              <span class="font-bold text-slate-700">${book.rating} / 5</span>
              <span class="text-slate-600">(${book.reviewsCount} avis certifiés)</span>
            </div>

            <p class="text-xs sm:text-sm text-slate-700 leading-relaxed mb-6 whitespace-pre-line">${book.description}</p>
          </div>

          <div class="space-y-3 pt-4 border-t border-slate-200">
            <h4 class="text-xs font-bold text-slate-900 uppercase tracking-wider">Sélectionnez votre format :</h4>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${book.isDigital ? `
                <div class="p-4 rounded-xl border-2 border-emerald-500 bg-emerald-50/40 cursor-pointer transition flex flex-col justify-between" onclick="App.addToCart('${book.id}', 'DIGITAL'); App.closeBookDetail();">
                  <div>
                    <div class="flex items-center justify-between mb-1">
                      <span class="font-bold text-xs text-emerald-900 flex items-center gap-1.5">
                        <i data-lucide="smartphone" class="w-4 h-4 text-emerald-600"></i> Version E-Book (${book.digitalFormat || 'PDF'})
                      </span>
                      <span class="text-[10px] font-bold text-emerald-800 bg-emerald-200/60 px-1.5 py-0.5 rounded">Instantané</span>
                    </div>
                    <p class="text-[11px] text-slate-600">Accès immédiat et envoi par email par l'administrateur.</p>
                  </div>
                  <div class="mt-3 flex items-center justify-between">
                    <span class="text-base font-extrabold text-emerald-700">${book.digitalPrice.toLocaleString('fr-FR')} FCFA</span>
                    <button class="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm">
                      Ajouter
                    </button>
                  </div>
                </div>
              ` : ''}

              ${book.isPhysical ? `
                <div class="p-4 rounded-xl border-2 border-amber-400 bg-amber-50/40 cursor-pointer transition flex flex-col justify-between" onclick="App.addToCart('${book.id}', 'PHYSICAL'); App.closeBookDetail();">
                  <div>
                    <div class="flex items-center justify-between mb-1">
                      <span class="font-bold text-xs text-amber-900 flex items-center gap-1.5">
                        <i data-lucide="book" class="w-4 h-4 text-amber-600"></i> Livre Broché Papier
                      </span>
                      <span class="text-[10px] font-bold text-amber-800 bg-amber-200/60 px-1.5 py-0.5 rounded">En Stock</span>
                    </div>
                    <p class="text-[11px] text-slate-600">Livraison à domicile (Abidjan, Yamoussoukro, etc.).</p>
                  </div>
                  <div class="mt-3 flex items-center justify-between">
                    <span class="text-base font-extrabold text-amber-700">${book.physicalPrice.toLocaleString('fr-FR')} FCFA</span>
                    <button class="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg shadow-sm">
                      Commander
                    </button>
                  </div>
                </div>
              ` : ''}
            </div>

            ${book.isDigital && book.isPhysical ? `
              <div class="p-3 bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 rounded-xl flex items-center justify-between">
                <div>
                  <span class="text-xs font-bold text-purple-900 flex items-center gap-1.5">
                    <i data-lucide="layers" class="w-4 h-4 text-purple-600"></i> Pack Hybride (E-Book + Livre Papier)
                  </span>
                  <p class="text-[10px] text-purple-700">Lisez immédiatement sur mobile + recevez votre livre papier chez vous.</p>
                </div>
                <button class="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-lg shadow-sm" onclick="App.addToCart('${book.id}', 'HYBRID'); App.closeBookDetail();">
                  ${Math.round((book.digitalPrice + book.physicalPrice) * 0.85).toLocaleString('fr-FR')} FCFA (-15%)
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
    document.getElementById('book-detail-modal').classList.add('hidden');
  },

  addToCart(bookId, format = 'DIGITAL') {
    const book = this.getBookById(bookId);
    if (!book) return;

    let price = book.digitalPrice;
    if (format === 'PHYSICAL') price = book.physicalPrice;
    if (format === 'HYBRID') price = Math.round((book.digitalPrice + book.physicalPrice) * 0.85);

    const existingIndex = this.cart.findIndex(item => item.bookId === bookId && item.format === format);

    if (existingIndex > -1) {
      this.cart[existingIndex].quantity += 1;
    } else {
      this.cart.push({
        bookId: book.id,
        book: book,
        format: format,
        price: price,
        quantity: 1
      });
    }

    this.saveCartToStorage();
    this.renderCartDrawer();
    this.showToast(`« ${book.title} » (${format}) ajouté au panier !`, 'success');
  },

  removeFromCart(index) {
    this.cart.splice(index, 1);
    this.saveCartToStorage();
    this.renderCartDrawer();
    this.showToast("Article retiré du panier", "info");
  },

  updateCartQty(index, delta) {
    if (this.cart[index]) {
      this.cart[index].quantity += delta;
      if (this.cart[index].quantity <= 0) {
        this.removeFromCart(index);
        return;
      }
      this.saveCartToStorage();
      this.renderCartDrawer();
    }
  },

  clearCart() {
    this.cart = [];
    this.saveCartToStorage();
    this.renderCartDrawer();
  },

  updateCartBadge() {
    const badge = document.getElementById('cart-badge-count');
    const mobileBadge = document.getElementById('mobile-cart-badge-count');
    const totalCount = this.cart.reduce((sum, item) => sum + item.quantity, 0);

    if (badge) {
      badge.textContent = totalCount;
      badge.classList.toggle('hidden', totalCount === 0);
    }
    if (mobileBadge) {
      mobileBadge.textContent = totalCount;
      mobileBadge.classList.toggle('hidden', totalCount === 0);
    }
  },

  renderCartDrawer() {
    const container = document.getElementById('cart-items-container');
    const emptyState = document.getElementById('cart-empty-state');
    const footer = document.getElementById('cart-drawer-footer');
    const subtotalEl = document.getElementById('cart-drawer-subtotal');

    if (!container) return;
    container.innerHTML = '';

    if (this.cart.length === 0) {
      if (emptyState) emptyState.classList.remove('hidden');
      if (footer) footer.classList.add('hidden');
      return;
    }

    if (emptyState) emptyState.classList.add('hidden');
    if (footer) footer.classList.remove('hidden');

    let subtotal = 0;
    this.cart.forEach((item, index) => {
      const itemTotal = item.price * item.quantity;
      subtotal += itemTotal;

      const itemEl = document.createElement('div');
      itemEl.className = "flex gap-3 p-3 bg-white rounded-xl border border-slate-200/80 shadow-sm";
      itemEl.innerHTML = `
        <img src="${item.book.cover}" class="w-14 h-20 object-cover rounded-lg shadow-sm shrink-0" alt="" />
        <div class="flex-1 flex flex-col justify-between">
          <div>
            <div class="flex items-start justify-between gap-1">
              <h4 class="font-bold text-xs sm:text-sm text-slate-900 line-clamp-1">${item.book.title}</h4>
              <button class="text-slate-400 hover:text-red-500 transition" onclick="App.removeFromCart(${index})">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </div>
            <p class="text-[11px] text-slate-500">${item.book.author}</p>
            <span class="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
              item.format === 'DIGITAL' ? 'bg-emerald-100 text-emerald-800' : 
              item.format === 'PHYSICAL' ? 'bg-amber-100 text-amber-800' : 'bg-purple-100 text-purple-800'
            }">
              ${item.format === 'DIGITAL' ? '⚡ E-Book' : item.format === 'PHYSICAL' ? '📦 Livre Papier' : '🌟 Pack Hybride'}
            </span>
          </div>

          <div class="flex items-center justify-between mt-2 pt-2 border-t border-slate-100">
            <div class="flex items-center border border-slate-200 rounded-lg bg-slate-50">
              <button class="px-2 py-0.5 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-l" onclick="App.updateCartQty(${index}, -1)">-</button>
              <span class="px-2 text-xs font-semibold">${item.quantity}</span>
              <button class="px-2 py-0.5 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-r" onclick="App.updateCartQty(${index}, 1)">+</button>
            </div>
            <span class="text-xs sm:text-sm font-extrabold text-emerald-700">${itemTotal.toLocaleString('fr-FR')} FCFA</span>
          </div>
        </div>
      `;
      container.appendChild(itemEl);
    });

    if (subtotalEl) {
      subtotalEl.textContent = `${subtotal.toLocaleString('fr-FR')} FCFA`;
    }

    if (window.lucide) lucide.createIcons();
  },

  openCartDrawer() {
    this.renderCartDrawer();
    const drawer = document.getElementById('cart-drawer');
    drawer.classList.remove('translate-x-full');
    document.getElementById('cart-backdrop').classList.remove('hidden');
  },

  closeCartDrawer() {
    const drawer = document.getElementById('cart-drawer');
    drawer.classList.add('translate-x-full');
    document.getElementById('cart-backdrop').classList.add('hidden');
  },

  toggleWishlist(bookId) {
    const index = this.wishlist.indexOf(bookId);
    if (index > -1) {
      this.wishlist.splice(index, 1);
      this.showToast("Livre retiré de vos favoris", "info");
    } else {
      this.wishlist.push(bookId);
      this.showToast("Livre ajouté à vos favoris !", "success");
    }
    this.saveWishlistToStorage();
    this.renderCatalogue();
  },

  renderWishlist() {
    const container = document.getElementById('wishlist-grid');
    const emptyState = document.getElementById('wishlist-empty-state');
    if (!container) return;

    container.innerHTML = '';
    const wishlistedBooks = this.books.filter(b => this.wishlist.includes(b.id));

    if (wishlistedBooks.length === 0) {
      if (emptyState) emptyState.classList.remove('hidden');
      return;
    }

    if (emptyState) emptyState.classList.add('hidden');

    wishlistedBooks.forEach(book => {
      const card = document.createElement('div');
      card.className = "bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between gap-4";
      card.innerHTML = `
        <div class="flex items-center gap-3">
          <img src="${book.cover}" class="w-12 h-16 object-cover rounded shadow-sm" alt="" />
          <div>
            <h4 class="font-bold text-sm text-slate-900">${book.title}</h4>
            <p class="text-xs text-slate-500">${book.author}</p>
            <p class="text-xs font-bold text-emerald-700 mt-1">${(book.isDigital ? book.digitalPrice : book.physicalPrice).toLocaleString('fr-FR')} FCFA</p>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <button class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold" onclick="App.addToCart('${book.id}', 'DIGITAL')">
            Acheter
          </button>
          <button class="p-2 text-slate-400 hover:text-red-500" onclick="App.toggleWishlist('${book.id}')">
            <i data-lucide="trash-2" class="w-4 h-4"></i>
          </button>
        </div>
      `;
      container.appendChild(card);
    });

    if (window.lucide) lucide.createIcons();
  },

  addToLibrary(item) {
    if (!this.library.some(b => b.id === item.id)) {
      this.library.unshift(item);
      this.saveLibraryToStorage();
    }
  },

  renderLibrary() {
    const grid = document.getElementById('library-books-grid');
    const emptyState = document.getElementById('library-empty-state');
    if (!grid) return;

    grid.innerHTML = '';

    if (this.library.length === 0) {
      if (emptyState) emptyState.classList.remove('hidden');
      return;
    }

    if (emptyState) emptyState.classList.add('hidden');

    this.library.forEach(item => {
      const card = document.createElement('div');
      card.className = "bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition flex flex-col justify-between";
      card.innerHTML = `
        <div class="flex gap-4">
          <img src="${item.cover}" class="w-16 h-24 object-cover rounded-lg shadow-sm shrink-0" alt="" />
          <div>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">Licence Personnelle</span>
            <h4 class="font-bold text-sm text-slate-900 mt-1 line-clamp-1">${item.title}</h4>
            <p class="text-xs text-slate-500 mb-2">${item.author}</p>
            <p class="text-[10px] text-slate-400">Acquis le ${item.purchaseDate || 'Récemment'} • Commande #${item.orderRef || 'MNE-2026'}</p>
          </div>
        </div>

        <div class="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2">
          <button class="py-2 px-3 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition" onclick="ReaderModule.open(App.getBookById('${item.id}'), true, { name: App.currentUser ? App.currentUser.fullName : 'Client', email: App.currentUser ? App.currentUser.email : 'client@mnservic.ci' })">
            <i data-lucide="book-open" class="w-3.5 h-3.5"></i> Lire
          </button>
          <button class="py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition" onclick="CheckoutModule.downloadSimulatedBook('${item.id}', '${item.title}')">
            <i data-lucide="download" class="w-3.5 h-3.5"></i> PDF
          </button>
        </div>
      `;
      grid.appendChild(card);
    });

    if (window.lucide) lucide.createIcons();
  },

  addOrder(order) {
    this.orders.unshift(order);
    this.saveOrdersToStorage();
    AdminModule.refreshView();
  },

  switchTab(tabName) {
    if (tabName === 'admin') {
      if (!this.currentUser || this.currentUser.role !== 'admin') {
        this.showToast("Accès strictement réservé à l'administrateur !", "error");
        this.openAuthModal('login');
        return;
      }
    }

    this.activeTab = tabName;

    document.getElementById('view-catalogue').classList.add('hidden');
    document.getElementById('view-library').classList.add('hidden');
    document.getElementById('view-wishlist').classList.add('hidden');
    document.getElementById('view-admin').classList.add('hidden');

    document.querySelectorAll('.nav-tab-btn').forEach(btn => {
      btn.classList.remove('text-emerald-700', 'border-b-2', 'border-emerald-600', 'font-bold');
      btn.classList.add('text-slate-600');
    });

    if (tabName === 'catalogue') {
      document.getElementById('view-catalogue').classList.remove('hidden');
      document.getElementById('nav-catalogue-btn')?.classList.add('text-emerald-700', 'border-b-2', 'border-emerald-600', 'font-bold');
    } else if (tabName === 'library') {
      document.getElementById('view-library').classList.remove('hidden');
      document.getElementById('nav-library-btn')?.classList.add('text-emerald-700', 'border-b-2', 'border-emerald-600', 'font-bold');
      this.renderLibrary();
    } else if (tabName === 'wishlist') {
      document.getElementById('view-wishlist').classList.remove('hidden');
      this.renderWishlist();
    } else if (tabName === 'admin') {
      document.getElementById('view-admin').classList.remove('hidden');
      AdminModule.refreshView();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (window.lucide) lucide.createIcons();
  },

  bindGlobalEvents() {
    document.getElementById('nav-catalogue-btn')?.addEventListener('click', () => this.switchTab('catalogue'));
    document.getElementById('nav-library-btn')?.addEventListener('click', () => this.switchTab('library'));
    document.getElementById('nav-admin-btn')?.addEventListener('click', () => this.switchTab('admin'));

    document.getElementById('mobile-nav-home')?.addEventListener('click', () => this.switchTab('catalogue'));
    document.getElementById('mobile-nav-library')?.addEventListener('click', () => this.switchTab('library'));
    document.getElementById('mobile-nav-cart')?.addEventListener('click', () => this.openCartDrawer());
    document.getElementById('mobile-nav-admin')?.addEventListener('click', () => this.switchTab('admin'));

    document.getElementById('header-cart-btn')?.addEventListener('click', () => this.openCartDrawer());
    document.getElementById('cart-close-btn')?.addEventListener('click', () => this.closeCartDrawer());
    document.getElementById('cart-backdrop')?.addEventListener('click', () => this.closeCartDrawer());
    document.getElementById('cart-checkout-btn')?.addEventListener('click', () => {
      this.closeCartDrawer();
      CheckoutModule.open();
    });

    // Authentification
    document.getElementById('header-login-btn')?.addEventListener('click', () => this.openAuthModal('login'));
    document.getElementById('header-register-btn')?.addEventListener('click', () => this.openAuthModal('register'));
    document.getElementById('header-logout-btn')?.addEventListener('click', () => this.logoutUser());
    document.getElementById('auth-modal-close')?.addEventListener('click', () => this.closeAuthModal());
    document.getElementById('switch-to-register')?.addEventListener('click', () => this.openAuthModal('register'));
    document.getElementById('switch-to-login')?.addEventListener('click', () => this.openAuthModal('login'));

    document.getElementById('login-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('login-id').value;
      const pass = document.getElementById('login-pass').value;
      this.loginUser(id, pass);
    });

    document.getElementById('register-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const fullName = document.getElementById('reg-name').value.trim();
      const email = document.getElementById('reg-email').value.trim();
      const phone = document.getElementById('reg-phone').value.trim();
      const age = document.getElementById('reg-age').value.trim();
      const pass = document.getElementById('reg-pass').value;
      this.registerClient(fullName, email, phone, age, pass);
    });

    const searchInput = document.getElementById('search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = e.target.value;
        this.renderCatalogue();
      });
    }

    document.querySelectorAll('.filter-origin-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-origin-btn').forEach(b => b.classList.remove('bg-emerald-800', 'text-white'));
        btn.classList.add('bg-emerald-800', 'text-white');
        this.selectedOrigin = btn.getAttribute('data-origin');
        this.renderCatalogue();
      });
    });

    document.querySelectorAll('.filter-format-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-format-btn').forEach(b => b.classList.remove('bg-emerald-800', 'text-white'));
        btn.classList.add('bg-emerald-800', 'text-white');
        this.selectedFormat = btn.getAttribute('data-format');
        this.renderCatalogue();
      });
    });

    document.getElementById('book-detail-close-btn')?.addEventListener('click', () => this.closeBookDetail());

    document.getElementById('whatsapp-floating-btn')?.addEventListener('click', () => {
      const msg = encodeURIComponent("Bonjour M. Noel Magbi, je souhaite avoir des renseignements sur vos livres.");
      window.open(`https://wa.me/2250546428848?text=${msg}`, '_blank');
    });
  },

  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    const colors = {
      success: 'bg-emerald-800 text-white border-emerald-600',
      error: 'bg-rose-800 text-white border-rose-600',
      info: 'bg-slate-900 text-white border-slate-700'
    };

    toast.className = `toast px-4 py-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-2.5 shadow-xl ${colors[type] || colors.info}`;
    
    let iconName = 'info';
    if (type === 'success') iconName = 'check-circle';
    if (type === 'error') iconName = 'alert-triangle';

    toast.innerHTML = `<i data-lucide="${iconName}" class="w-4 h-4 shrink-0"></i> <span>${message}</span>`;
    container.appendChild(toast);

    if (window.lucide) lucide.createIcons();

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  }
};

document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
