// ==============================================================================
// LECTEUR D'EXTRAITS ET DRM WATERMARKING INTERACTIF - MN SERVIC EBOOK
// Permet la lecture in-browser sans téléchargement requis (PRD 3.2 & TRD 2.1)
// ==============================================================================

const ReaderModule = {
  currentBook: null,
  fontSize: 16,
  theme: 'light', // 'light' | 'sepia' | 'dark'

  init() {
    this.renderModal();
    this.bindEvents();
  },

  renderModal() {
    const modalHtml = `
      <div id="reader-modal" class="fixed inset-0 z-50 hidden bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
        role="dialog" aria-modal="true" aria-labelledby="reader-book-title" aria-hidden="true">
        <div class="bg-white dark:bg-zinc-900 rounded-2xl w-full max-w-4xl h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-modal">
          
          <!-- En-tête du Lecteur -->
          <div class="px-6 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between bg-slate-50 dark:bg-zinc-800/50">
            <div class="flex items-center gap-3">
              <span class="p-2 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 rounded-lg">
                <i data-lucide="book-open" class="w-5 h-5"></i>
              </span>
              <div>
                <h3 id="reader-book-title" class="font-bold text-slate-900 dark:text-white line-clamp-1 text-sm sm:text-base">Titre du Livre</h3>
                <p id="reader-book-author" class="text-xs text-slate-500 dark:text-zinc-400">Auteur</p>
              </div>
            </div>

            <!-- Contrôles du Lecteur : Thème & Taille de police -->
            <div class="flex items-center gap-2">
              <div class="flex items-center bg-white dark:bg-zinc-700 rounded-lg border border-slate-200 dark:border-zinc-600 p-1">
                <button type="button" id="reader-font-dec" class="px-2 py-1 text-xs font-bold hover:bg-slate-100 dark:hover:bg-zinc-600 rounded text-slate-700 dark:text-slate-200" aria-label="Réduire la taille du texte">A−</button>
                <button type="button" id="reader-font-inc" class="px-2 py-1 text-xs font-bold hover:bg-slate-100 dark:hover:bg-zinc-600 rounded text-slate-700 dark:text-slate-200" aria-label="Augmenter la taille du texte">A+</button>
              </div>

              <!-- Thèmes -->
              <div class="flex items-center bg-white dark:bg-zinc-700 rounded-lg border border-slate-200 dark:border-zinc-600 p-1">
                <button type="button" id="theme-btn-light" class="w-6 h-6 rounded-full bg-white border border-slate-300 mx-0.5" aria-label="Thème clair" aria-pressed="true"></button>
                <button type="button" id="theme-btn-sepia" class="w-6 h-6 rounded-full bg-[#fbf0d9] border border-amber-200 mx-0.5" aria-label="Thème sépia" aria-pressed="false"></button>
                <button type="button" id="theme-btn-dark" class="w-6 h-6 rounded-full bg-zinc-900 border border-zinc-700 mx-0.5" aria-label="Thème sombre" aria-pressed="false"></button>
              </div>

              <!-- Fermer -->
              <button type="button" id="reader-close-btn" class="p-2 text-slate-500 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-200 dark:hover:bg-zinc-700 transition" aria-label="Fermer le lecteur">
                <i data-lucide="x" class="w-5 h-5"></i>
              </button>
            </div>
          </div>

          <!-- Zone de Lecture avec Watermark Anti-piratage -->
          <div id="reader-viewport" class="flex-1 overflow-y-auto p-6 sm:p-12 relative custom-scrollbar reader-mode-light">
            <div class="max-w-2xl mx-auto space-y-6">
              
              <div class="text-center pb-8 border-b border-dashed border-slate-300/60 dark:border-zinc-700">
                <span class="inline-block px-3 py-1 bg-emerald-50 text-emerald-700 text-xs font-semibold rounded-full uppercase tracking-wider mb-2">
                  Extrait Officiel Prévisualisé
                </span>
                <h1 id="reader-viewport-title" class="font-serif-book text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white"></h1>
                <p id="reader-viewport-author" class="text-sm text-slate-500 mt-1 italic"></p>
                <p class="text-xs text-amber-600 font-medium mt-2">© Éditions MN SERVIC EBOOK - Diffusion autorisée</p>
              </div>

              <!-- Texte de l'Extrait -->
              <div id="reader-content-text" class="font-serif-book leading-relaxed whitespace-pre-line text-slate-800 dark:text-zinc-200">
                <!-- Texte injecté dynamiquement -->
              </div>

              <!-- Bannière incitative fin d'extrait -->
              <div id="reader-cta-box" class="mt-12 p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center">
                <h4 class="font-bold text-emerald-900 dark:text-emerald-200 text-lg mb-2">Vous avez aimé cet extrait ?</h4>
                <p class="text-sm text-emerald-700 dark:text-emerald-400 mb-4">Commandez le livre complet en format numérique ou recevez-le chez vous en version papier !</p>
                <div class="flex flex-wrap justify-center gap-3">
                  <button id="reader-buy-digital-btn" class="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-2 transition">
                    <i data-lucide="download" class="w-4 h-4"></i> Acheter en E-Book
                  </button>
                  <button id="reader-buy-physical-btn" class="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-sm font-semibold shadow-md flex items-center gap-2 transition">
                    <i data-lucide="truck" class="w-4 h-4"></i> Commander le Livre Papier
                  </button>
                </div>
              </div>
            </div>

            <!-- Filigrane discret anti-piratage (DRM Léger selon TRD 5.2) -->
            <div id="reader-watermark" class="watermark-overlay text-slate-400 dark:text-zinc-600">
              MN SERVIC EBOOK • Aperçu Sécurisé • Contact : +225 05 46 42 88 48
            </div>
          </div>

          <!-- Pied de page du lecteur -->
          <div class="px-6 py-3 border-t border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/40 flex items-center justify-between text-xs text-slate-500">
            <span id="reader-page-indicator">Extrait gratuit : Pages 1 à 15</span>
            <div class="flex items-center gap-4">
              <span class="flex items-center gap-1 text-emerald-600 font-medium">
                <i data-lucide="shield-check" class="w-4 h-4"></i> Aperçu Sécurisé
              </span>
            </div>
          </div>

        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
  },

  bindEvents() {
    document.getElementById('reader-close-btn').addEventListener('click', () => this.close());
    
    // Zoom texte
    document.getElementById('reader-font-inc').addEventListener('click', () => {
      if (this.fontSize < 24) {
        this.fontSize += 2;
        this.applyFontSize();
      }
    });

    document.getElementById('reader-font-dec').addEventListener('click', () => {
      if (this.fontSize > 12) {
        this.fontSize -= 2;
        this.applyFontSize();
      }
    });

    // Thèmes de lecture
    document.getElementById('theme-btn-light').addEventListener('click', () => this.setTheme('light'));
    document.getElementById('theme-btn-sepia').addEventListener('click', () => this.setTheme('sepia'));
    document.getElementById('theme-btn-dark').addEventListener('click', () => this.setTheme('dark'));


    // Boutons d'achat depuis le lecteur
    document.getElementById('reader-buy-digital-btn').addEventListener('click', () => {
      if (this.currentBook) {
        this.close();
        App.addToCart(this.currentBook.id, 'DIGITAL');
      }
    });

    document.getElementById('reader-buy-physical-btn').addEventListener('click', () => {
      if (this.currentBook) {
        this.close();
        App.addToCart(this.currentBook.id, 'PHYSICAL');
      }
    });
  },

  open(book, isFullPurchase = false, buyerDetails = null) {
    if (!book) {
      App.showToast('Livre introuvable.', 'error');
      return;
    }
    this.currentBook = book;
    
    document.getElementById('reader-book-title').textContent = book.title;
    document.getElementById('reader-book-author').textContent = book.author;
    document.getElementById('reader-viewport-title').textContent = book.title;
    document.getElementById('reader-viewport-author').textContent = `Par ${book.author} • ${book.categoryName}`;
    document.getElementById('reader-content-text').textContent = book.excerpt;

    // Personnaliser le watermark DRM
    const watermarkEl = document.getElementById('reader-watermark');
    if (isFullPurchase && buyerDetails) {
      watermarkEl.textContent = `LICENCE PERSONNELLE : ${buyerDetails.name} (${buyerDetails.email}) • MN SERVIC EBOOK • Commande validée`;
      watermarkEl.style.color = '#ef4444';
      document.getElementById('reader-cta-box').classList.add('hidden');
      document.getElementById('reader-page-indicator').textContent = `Ouvrage intégral — version licenciée (${book.pages || 250} pages)`;
    } else {
      watermarkEl.textContent = 'MN SERVIC EBOOK • Aperçu gratuit • noelmagbi09@gmail.com • +225 05 46 42 88 48';
      watermarkEl.style.color = '';
      document.getElementById('reader-cta-box').classList.remove('hidden');
      document.getElementById('reader-page-indicator').textContent = `Extrait gratuit : premières pages (sur ${book.pages || '?'} pages)`;
    }

    this.applyFontSize();
    const modal = document.getElementById('reader-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    document.getElementById('reader-close-btn').focus();

    if (window.lucide) lucide.createIcons();
  },

  close() {
    const modal = document.getElementById('reader-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    modal.classList.add('hidden');
    modal.setAttribute('aria-hidden', 'true');
  },

  applyFontSize() {
    const textEl = document.getElementById('reader-content-text');
    if (textEl) {
      textEl.style.fontSize = `${this.fontSize}px`;
      textEl.style.lineHeight = `${this.fontSize * 1.7}px`;
    }
  },

  setTheme(themeName) {
    this.theme = themeName;
    const viewport = document.getElementById('reader-viewport');
    if (!viewport) return;
    viewport.classList.remove('reader-mode-light', 'reader-mode-sepia', 'reader-mode-dark');
    viewport.classList.add(`reader-mode-${themeName}`);

    ['light', 'sepia', 'dark'].forEach((name) => {
      const button = document.getElementById(`theme-btn-${name}`);
      if (button) button.setAttribute('aria-pressed', String(name === themeName));
    });
  }
};
