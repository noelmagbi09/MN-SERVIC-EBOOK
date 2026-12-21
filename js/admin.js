/* ==============================================================================
   BACK-OFFICE ADMINISTRATEUR - MN SERVIC EBOOK
   Réservé à l'administrateur.
   - Livres : création, modification, suppression, import PDF/EPUB
   - Clients : consultation, commandes, suppression du compte, export CSV
   - Commandes : recherche, filtres, paiements, livraison, annulation
   - Ventes : revenus confirmés, panier moyen, graphique 6 mois, top ventes
   - Stocks : ajustement rapide, alertes de stock faible
   Toutes les statistiques proviennent des commandes réelles (aucune donnée fictive).
   ============================================================================== */

const AdminModule = {
  editingBookId: null,
  stagedFile: null,
  activeEmailOrderId: null,
  activeOrderId: null,
  activeClientId: null,

  filters: {
    ordersQuery: '',
    ordersStatus: 'all',
    clientsQuery: '',
    booksQuery: '',
    lowStockOnly: false
  },

  get U() {
    return window.MNEUtils;
  },

  init() {
    this.bindEvents();
  },

  /* ------------------------------------------------------------------ ACCÈS */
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
    // `App.init()` peut être rejoué (DOMContentLoaded) : on ne double pas les écouteurs.
    if (this.eventsBound) return;
    this.eventsBound = true;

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

    /* Import de fichiers */
    const fileInput = document.getElementById('admin-file-upload');
    const dropZone = document.getElementById('admin-file-dropzone');

    if (fileInput) {
      fileInput.addEventListener('change', (event) => {
        const file = event.target.files && event.target.files[0];
        if (file) this.handleSelectedFile(file);
      });
    }

    if (dropZone) {
      ['dragenter', 'dragover'].forEach((eventName) => {
        dropZone.addEventListener(eventName, (event) => {
          event.preventDefault();
          dropZone.classList.add('is-dragging');
        });
      });

      ['dragleave', 'drop'].forEach((eventName) => {
        dropZone.addEventListener(eventName, (event) => {
          event.preventDefault();
          dropZone.classList.remove('is-dragging');
        });
      });

      dropZone.addEventListener('drop', (event) => {
        const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
        if (file) this.handleSelectedFile(file);
      });
    }

    /* Recherches et filtres */
    on('admin-orders-search', 'input', (event) => {
      this.filters.ordersQuery = event.target.value;
      this.renderOrdersTable();
    });
    on('admin-orders-status', 'change', (event) => {
      this.filters.ordersStatus = event.target.value;
      this.renderOrdersTable();
    });
    on('admin-clients-search', 'input', (event) => {
      this.filters.clientsQuery = event.target.value;
      this.renderClientsTable();
    });
    on('admin-books-search', 'input', (event) => {
      this.filters.booksQuery = event.target.value;
      this.renderBooksTable();
    });
    on('admin-books-lowstock', 'change', (event) => {
      this.filters.lowStockOnly = event.target.checked;
      this.renderBooksTable();
    });

    /* Exports */
    on('admin-orders-export-btn', 'click', () => this.exportOrders());
    on('admin-clients-export-btn', 'click', () => this.exportClients());
    on('admin-export-sales-btn', 'click', () => this.exportSales());

    /* Modales commande / client */
    on('admin-order-modal-close', 'click', () => this.closeOrderModal());
    on('admin-client-modal-close', 'click', () => this.closeClientModal());

    /* Email et profil */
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

  /* ------------------------------------------------------------------- VUE */
  refreshView() {
    if (!this.checkAdminAccess()) return;
    this.updateStats();
    this.renderSalesChart();
    this.renderTopBooks();
    this.renderOrdersTable();
    this.renderClientsTable();
    this.renderBooksTable();
    this.renderStockAlert();
    this.loadAdminProfileForm();
    if (window.lucide) lucide.createIcons();
  },

  /* --------------------------------------------------------------- DONNÉES */
  get orders() {
    return Array.isArray(App.orders) ? App.orders : [];
  },

  get books() {
    return Array.isArray(App.books) ? App.books : [];
  },

  get clients() {
    return (App.users || []).filter((user) => user.role !== 'admin');
  },

  ordersOfClient(client) {
    if (!client) return [];
    const email = String(client.email || '').toLowerCase();
    return this.orders.filter((order) => {
      if (!order || !order.customer) return false;
      if (order.userId && order.userId === client.id) return true;
      return String(order.customer.email || '').toLowerCase() === email;
    });
  },

  paymentLabel(status) {
    if (status === 'paid') return 'Payé';
    if (status === 'cancelled') return 'Annulé';
    return 'En attente de confirmation du paiement';
  },

  /* ----------------------------------------------------------- INDICATEURS */
  updateStats() {
    const U = this.U;
    const stats = window.MNSales.computeStats(this.orders);

    const setText = (id, value) => {
      const element = document.getElementById(id);
      if (element) element.textContent = value;
    };

    setText('admin-stat-revenue', U.formatFCFA(stats.paidRevenue));
    setText('admin-stat-pending', U.formatFCFA(stats.pendingRevenue));
    setText('admin-stat-orders', String(stats.orders));
    setText('admin-stat-average', U.formatFCFA(stats.averageBasket));
    setText('admin-stat-books', String(this.books.length));

    const totalUnits = stats.digitalUnits + stats.physicalUnits;
    setText('admin-stat-units', `${totalUnits} article${totalUnits > 1 ? 's' : ''} vendu${totalUnits > 1 ? 's' : ''}`);
    setText('admin-stat-clients', `${this.clients.length} client${this.clients.length > 1 ? 's' : ''}`);

    const paperStock = this.books
      .filter((book) => book.isPhysical)
      .reduce((sum, book) => sum + Math.max(0, Number(book.stockQuantity) || 0), 0);
    setText('admin-stat-stock', `${paperStock} exemplaire${paperStock > 1 ? 's' : ''} papier`);

    const shareEl = document.getElementById('admin-stat-digital-share');
    const splitEl = document.getElementById('admin-stat-revenue-split');
    const hasSales = stats.digitalRevenue + stats.physicalRevenue > 0;
    if (shareEl) {
      shareEl.textContent = hasSales ? `${stats.digitalShare} % e-book` : 'Aucune vente enregistrée';
      shareEl.classList.toggle('is-small', !hasSales);
    }
    if (splitEl) {
      splitEl.textContent = hasSales
        ? `${U.formatFCFA(stats.digitalRevenue)} / ${U.formatFCFA(stats.physicalRevenue)}`
        : 'E-book / papier';
    }

    const chartTotal = document.getElementById('admin-chart-total');
    if (chartTotal) chartTotal.textContent = U.formatFCFA(stats.revenue);
  },

  renderSalesChart() {
    const container = document.getElementById('admin-sales-chart');
    if (!container) return;
    const U = this.U;

    const series = window.MNSales.monthlySeries(this.orders, 6);
    const total = series.reduce((sum, month) => sum + month.revenue, 0);

    if (!total) {
      container.innerHTML = '<p class="sales-chart-empty">Aucune vente enregistrée pour le moment.<br>Le graphique se remplira dès la première commande.</p>';
      return;
    }

    container.innerHTML = series.map((month) => {
      const height = month.revenue ? Math.max(month.share, 4) : 2;
      return `
        <div class="sales-bar" title="${month.label} ${month.year} : ${U.formatFCFA(month.revenue)} (${month.orders} commande${month.orders > 1 ? 's' : ''})">
          <span class="sales-bar-value">${month.revenue ? U.formatFCFA(month.revenue) : '—'}</span>
          <div class="sales-bar-track">
            <div class="sales-bar-fill${month.revenue ? '' : ' is-empty'}" style="height:${height}%"></div>
          </div>
          <span class="sales-bar-label">${month.label}</span>
        </div>
      `;
    }).join('');
  },

  renderTopBooks() {
    const container = document.getElementById('admin-top-books');
    if (!container) return;
    const U = this.U;

    const top = window.MNSales.topBooks(this.orders, 5);
    if (!top.length) {
      container.innerHTML = '<li class="top-books-empty">Aucune vente : les meilleurs titres apparaîtront ici.</li>';
      return;
    }

    container.innerHTML = top.map((entry, index) => `
      <li class="top-book">
        <span class="top-book-rank" aria-hidden="true">${index + 1}</span>
        <span class="top-book-title">
          ${U.escapeHtml(entry.title)}
          <small>${entry.units} exemplaire${entry.units > 1 ? 's' : ''} vendu${entry.units > 1 ? 's' : ''}</small>
        </span>
        <span class="top-book-revenue">${U.formatFCFA(entry.revenue)}</span>
      </li>
    `).join('');
  },

  renderStockAlert() {
    const alert = document.getElementById('admin-stock-alert');
    const text = document.getElementById('admin-stock-alert-text');
    if (!alert || !text) return;

    const low = this.books
      .filter((book) => window.MNSales.stockState(book).level === 'low')
      .map((book) => book.title)
      .slice(0, 4);
    const out = this.books.filter((book) => window.MNSales.stockState(book).level === 'out');

    if (!low.length && !out.length) {
      alert.classList.add('hidden');
      return;
    }

    const parts = [];
    if (out.length) parts.push(`${out.length} titre${out.length > 1 ? 's' : ''} en rupture`);
    if (low.length) parts.push(`stock faible : ${low.join(', ')}${this.books.filter((book) => window.MNSales.stockState(book).level === 'low').length > low.length ? '…' : ''}`);

    text.textContent = parts.join(' • ');
    alert.classList.remove('hidden');
  },

  /* ------------------------------------------------------------- COMMANDES */
  filteredOrders() {
    const query = this.filters.ordersQuery.trim().toLowerCase();
    const status = this.filters.ordersStatus;

    return this.orders.filter((order) => {
      if (!order) return false;
      if (status !== 'all' && window.MNSales.orderStatus(order) !== status) return false;
      if (!query) return true;
      const haystack = [
        order.id,
        order.customer && order.customer.name,
        order.customer && order.customer.email,
        order.customer && order.customer.phone
      ].join(' ').toLowerCase();
      return haystack.includes(query);
    });
  },

  renderOrdersTable() {
    const tbody = document.getElementById('admin-orders-table-body');
    if (!tbody) return;
    const U = this.U;
    const orders = this.filteredOrders();

    const countEl = document.getElementById('admin-orders-count');
    if (countEl) countEl.textContent = String(orders.length);

    tbody.innerHTML = '';

    if (!orders.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" class="admin-empty-cell">
            <div class="admin-empty">
              <strong>Aucune commande pour le moment</strong>
              <span>${this.orders.length ? 'Aucun résultat avec ces filtres.' : 'Les commandes passées par vos clients apparaîtront ici automatiquement.'}</span>
            </div>
          </td>
        </tr>`;
      return;
    }

    orders.forEach((order) => {
      const status = window.MNSales.orderStatus(order);
      const tr = document.createElement('tr');
      const statusClass = status === 'paid' ? 'paid' : status === 'cancelled' ? 'cancelled' : 'pending';
      const hasDigital = (order.items || []).some((item) => item.format !== 'PHYSICAL');

      tr.innerHTML = `
        <td data-label="Commande">
          <button type="button" class="admin-link-btn font-mono" onclick="AdminModule.openOrderModal('${U.escapeHtml(order.id)}')">
            ${U.escapeHtml(order.id)}
          </button>
        </td>
        <td data-label="Date" class="whitespace-nowrap">${U.escapeHtml(order.date || '—')}</td>
        <td data-label="Client">
          <div class="font-semibold text-slate-800">${U.escapeHtml(order.customer && order.customer.name ? order.customer.name : 'Client')}</div>
          <div class="text-[11px] text-slate-500">${U.escapeHtml(order.customer && order.customer.email ? order.customer.email : '')}</div>
          <div class="text-[11px] text-slate-500">${U.escapeHtml(order.customer && order.customer.phone ? order.customer.phone : '')}</div>
        </td>
        <td data-label="Articles" class="text-[11px] text-slate-600 max-w-[220px]">${U.escapeHtml(window.MNSales.itemsSummary(order, 2))}</td>
        <td data-label="Montant" class="font-bold text-emerald-700 whitespace-nowrap">${U.formatFCFA(order.total)}</td>
        <td data-label="Paiement">
          <span class="admin-status admin-status--${statusClass}">${status === 'paid' ? 'Payé' : status === 'cancelled' ? 'Annulé' : 'En attente'}</span>
          <select class="admin-input admin-select admin-select--compact mt-1" aria-label="Statut du paiement ${U.escapeHtml(order.id)}"
            onchange="AdminModule.setPaymentStatus('${U.escapeHtml(order.id)}', this.value)">
            <option value="pending" ${status === 'pending' ? 'selected' : ''}>En attente</option>
            <option value="paid" ${status === 'paid' ? 'selected' : ''}>Payé</option>
            <option value="cancelled" ${status === 'cancelled' ? 'selected' : ''}>Annulé</option>
          </select>
        </td>
        <td data-label="Livraison">
          <select class="admin-input admin-select admin-select--compact" aria-label="Statut de livraison ${U.escapeHtml(order.id)}"
            onchange="AdminModule.updateShippingStatus('${U.escapeHtml(order.id)}', this.value)">
            ${['En préparation', 'Expédié', 'Livré', 'Numérique', 'Annulé'].map((option) => `
              <option value="${option}" ${order.shippingStatus === option ? 'selected' : ''}>${option}</option>
            `).join('')}
          </select>
          ${order.paymentMethodLabel ? `<div class="text-[10px] text-slate-500 mt-1">${U.escapeHtml(order.paymentMethodLabel)}</div>` : ''}
        </td>
        <td data-label="Actions">
          <div class="admin-row-actions">
            ${hasDigital ? (order.ebookSentByEmail
              ? '<span class="admin-status admin-status--paid" title="E-book envoyé par email">Envoyé</span>'
              : `<button type="button" class="admin-icon-btn" title="Envoyer l'e-book" aria-label="Envoyer l'e-book de la commande ${U.escapeHtml(order.id)}"
                   onclick="AdminModule.openSendEmailModal('${U.escapeHtml(order.id)}')">
                   <i data-lucide="send" class="w-3.5 h-3.5" aria-hidden="true"></i>
                 </button>`) : ''}
            <button type="button" class="admin-icon-btn" title="Voir le détail" aria-label="Voir la commande ${U.escapeHtml(order.id)}"
              onclick="AdminModule.openOrderModal('${U.escapeHtml(order.id)}')">
              <i data-lucide="eye" class="w-3.5 h-3.5" aria-hidden="true"></i>
            </button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });

    if (window.lucide) lucide.createIcons();
  },

  findOrder(orderId) {
    return this.orders.find((order) => order.id === orderId);
  },

  setPaymentStatus(orderId, value) {
    if (!this.checkAdminAccess()) return;
    const order = this.findOrder(orderId);
    if (!order) return;

    const status = ['paid', 'pending', 'cancelled'].includes(value) ? value : 'pending';
    const previous = window.MNSales.orderStatus(order);

    order.paymentStatus = this.paymentLabel(status);
    if (status === 'cancelled') {
      order.shippingStatus = 'Annulé';
      if (!order.stockRestored) {
        this.restoreOrderStock(order);
        order.stockRestored = true;
      }
    } else if (status === 'paid') {
      order.paidAt = new Date().toISOString();
      if (order.shippingStatus === 'Annulé') order.shippingStatus = 'En préparation';
      if (previous === 'cancelled' && order.stockRestored) {
        this.deductOrderStock(order);
        order.stockRestored = false;
      }
    } else if (order.stockRestored) {
      this.deductOrderStock(order);
      order.stockRestored = false;
    }

    App.saveOrdersToStorage();
    this.refreshView();
    App.showToast(`Paiement de ${order.id} : ${this.paymentLabel(status)}.`, 'success');
  },

  deductOrderStock(order) {
    (order.items || []).forEach((item) => {
      if (!item || item.format === 'DIGITAL') return;
      const book = App.getBookById(item.bookId);
      if (!book) return;
      book.stockQuantity = Math.max(0, (Number(book.stockQuantity) || 0) - (Number(item.quantity) || 0));
    });
    App.saveBooksToStorage();
    App.renderCatalogue();
  },

  restoreOrderStock(order) {
    (order.items || []).forEach((item) => {
      if (!item || item.format === 'DIGITAL') return;
      const book = App.getBookById(item.bookId);
      if (!book) return;
      book.stockQuantity = Math.max(0, (Number(book.stockQuantity) || 0) + (Number(item.quantity) || 0));
    });
    App.saveBooksToStorage();
    App.renderCatalogue();
  },

  updateShippingStatus(orderId, newStatus) {
    if (!this.checkAdminAccess()) return;
    const allowed = ['En préparation', 'Expédié', 'Livré', 'Numérique', 'Annulé'];
    if (!allowed.includes(newStatus)) return;

    const order = this.findOrder(orderId);
    if (!order) return;

    order.shippingStatus = newStatus;
    App.saveOrdersToStorage();
    App.showToast(`Livraison de ${order.id} : ${newStatus}.`, 'success');
  },

  openOrderModal(orderId) {
    if (!this.checkAdminAccess()) return;
    const order = this.findOrder(orderId);
    if (!order) return App.showToast('Commande introuvable.', 'error');

    this.activeOrderId = order.id;
    const U = this.U;
    const refEl = document.getElementById('admin-order-modal-ref');
    const content = document.getElementById('admin-order-modal-content');
    if (!content) return;
    if (refEl) refEl.textContent = order.id;

    const status = window.MNSales.orderStatus(order);
    const customer = order.customer || {};

    content.innerHTML = `
      <div class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <p class="text-[10px] uppercase tracking-wider text-slate-500 font-bold mb-1">Client</p>
            <p class="font-bold text-slate-900">${U.escapeHtml(customer.name || 'Client')}</p>
            <p class="text-xs text-slate-600">${U.escapeHtml(customer.email || '')}</p>
            <p class="text-xs text-slate-600">${U.escapeHtml(customer.phone || '')}</p>
            ${customer.age ? `<p class="text-xs text-slate-500 mt-1">${Number(customer.age)} ans</p>` : ''}
          </div>
          <div class="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <p class="text-[10px] uppercase tracking-wider text-slate-500 font-bold mb-1">Paiement & livraison</p>
            <p class="text-xs text-slate-700 font-semibold">${U.escapeHtml(order.paymentMethodLabel || order.paymentMethod || '—')}</p>
            <p class="text-xs text-slate-600">${U.escapeHtml(order.paymentStatus || '—')}</p>
            <p class="text-xs text-slate-600 mt-1">${U.escapeHtml(order.shippingStatus || '—')}</p>
            ${order.shippingAddress ? `<p class="text-[11px] text-slate-500 mt-1">${U.escapeHtml(order.shippingAddress)}${order.shippingCity ? ` — ${U.escapeHtml(order.shippingCity)}` : ''}</p>` : ''}
          </div>
        </div>

        <div class="overflow-x-auto rounded-xl border border-slate-200">
          <table class="w-full text-left text-xs">
            <thead class="bg-slate-50 text-[10px] uppercase text-slate-500">
              <tr>
                <th class="py-2 px-3">Article</th>
                <th class="py-2 px-3">Format</th>
                <th class="py-2 px-3">Qté</th>
                <th class="py-2 px-3 text-right">Prix</th>
              </tr>
            </thead>
            <tbody>
              ${(order.items || []).map((item) => `
                <tr class="border-t border-slate-100">
                  <td class="py-2 px-3 font-medium text-slate-800">${U.escapeHtml(item.title || 'Livre')}</td>
                  <td class="py-2 px-3 text-slate-600">${U.escapeHtml(item.format || '—')}</td>
                  <td class="py-2 px-3 text-slate-600">${Number(item.quantity) || 0}</td>
                  <td class="py-2 px-3 text-right font-semibold">${U.formatFCFA((Number(item.price) || 0) * (Number(item.quantity) || 0))}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div class="p-3 rounded-lg bg-slate-50"><span class="block text-[10px] uppercase text-slate-500">Sous-total</span><strong>${U.formatFCFA(order.subtotal || 0)}</strong></div>
          <div class="p-3 rounded-lg bg-slate-50"><span class="block text-[10px] uppercase text-slate-500">Livraison</span><strong>${U.formatFCFA(order.shippingFee || 0)}</strong></div>
          <div class="p-3 rounded-lg bg-slate-50"><span class="block text-[10px] uppercase text-slate-500">Remise</span><strong>−${U.formatFCFA(order.discount || 0)}</strong></div>
          <div class="p-3 rounded-lg bg-emerald-50 border border-emerald-200"><span class="block text-[10px] uppercase text-emerald-700">Total</span><strong class="text-emerald-800">${U.formatFCFA(order.total || 0)}</strong></div>
        </div>

        <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <span class="admin-status admin-status--${status === 'paid' ? 'paid' : status === 'cancelled' ? 'cancelled' : 'pending'}">
            ${status === 'paid' ? 'Payé' : status === 'cancelled' ? 'Annulé' : 'En attente'}
          </span>
          ${status !== 'cancelled' ? `
            <button type="button" class="admin-btn admin-btn--small" onclick="AdminModule.setPaymentStatus('${U.escapeHtml(order.id)}', 'paid'); AdminModule.closeOrderModal();">
              <i data-lucide="check" class="w-3.5 h-3.5" aria-hidden="true"></i> Marquer payé
            </button>
            <button type="button" class="admin-btn admin-btn--small" onclick="AdminModule.cancelOrder('${U.escapeHtml(order.id)}'); AdminModule.closeOrderModal();">
              <i data-lucide="x-circle" class="w-3.5 h-3.5" aria-hidden="true"></i> Annuler la commande
            </button>
          ` : `
            <button type="button" class="admin-btn admin-btn--small" onclick="AdminModule.setPaymentStatus('${U.escapeHtml(order.id)}', 'pending'); AdminModule.closeOrderModal();">
              Rouvrir la commande
            </button>
          `}
          <button type="button" class="admin-btn admin-btn--small" onclick="AdminModule.closeOrderModal()">Fermer</button>
        </div>
      </div>
    `;

    document.getElementById('admin-order-modal').classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
  },

  closeOrderModal() {
    const modal = document.getElementById('admin-order-modal');
    if (modal) modal.classList.add('hidden');
    this.activeOrderId = null;
  },

  cancelOrder(orderId) {
    if (!this.checkAdminAccess()) return;
    const order = this.findOrder(orderId);
    if (!order) return;
    if (!window.confirm(`Annuler la commande ${order.id} ? Le stock papier sera réintégré.`)) return;
    this.setPaymentStatus(orderId, 'cancelled');
  },

  /* ---------------------------------------------------------------- CLIENTS */
  filteredClients() {
    const query = this.filters.clientsQuery.trim().toLowerCase();
    const clients = this.clients;

    if (!query) return clients;
    return clients.filter((client) => [
      client.fullName,
      client.email,
      client.phone
    ].join(' ').toLowerCase().includes(query));
  },

  renderClientsTable() {
    const tbody = document.getElementById('admin-clients-table-body');
    if (!tbody) return;
    const U = this.U;
    const clients = this.filteredClients();

    const countEl = document.getElementById('admin-clients-count');
    if (countEl) countEl.textContent = String(clients.length);

    tbody.innerHTML = '';

    if (!clients.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="admin-empty-cell">
            <div class="admin-empty">
              <strong>Aucun client pour le moment</strong>
              <span>${this.clients.length ? 'Aucun résultat avec cette recherche.' : 'Les comptes créés depuis « Créer un compte » apparaîtront ici.'}</span>
            </div>
          </td>
        </tr>`;
      return;
    }

    clients.forEach((client) => {
      const orders = this.ordersOfClient(client);
      const paid = orders.filter((order) => window.MNSales.isPaid(order));
      const spent = paid.reduce((sum, order) => sum + (Number(order.total) || 0), 0);
      const createdAt = client.createdAt ? new Date(client.createdAt) : null;
      const createdLabel = createdAt && !Number.isNaN(createdAt.getTime())
        ? createdAt.toLocaleDateString('fr-FR')
        : '—';

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td data-label="Client">
          <div class="flex items-center gap-2">
            <span class="inline-grid place-items-center w-8 h-8 rounded-full bg-emerald-50 text-emerald-800 text-[11px] font-extrabold shrink-0">${U.escapeHtml(window.UI && UI.initials ? UI.initials(client.fullName) : 'C')}</span>
            <div class="min-w-0">
              <div class="font-semibold text-slate-800 line-clamp-1">${U.escapeHtml(client.fullName)}</div>
              <div class="text-[11px] text-slate-500">${client.age ? `${Number(client.age)} ans` : 'Âge non renseigné'}</div>
            </div>
          </div>
        </td>
        <td data-label="Contact">
          <div class="text-[11px] text-slate-600">${U.escapeHtml(client.email)}</div>
          <div class="text-[11px] text-slate-500">${U.escapeHtml(client.phone || '—')}</div>
        </td>
        <td data-label="Inscrit le" class="text-[11px] text-slate-600 whitespace-nowrap">${U.escapeHtml(createdLabel)}</td>
        <td data-label="Commandes"><strong>${orders.length}</strong> <span class="text-[11px] text-slate-500">(${paid.length} payée${paid.length > 1 ? 's' : ''})</span></td>
        <td data-label="Dépensé" class="font-bold text-emerald-700 whitespace-nowrap">${U.formatFCFA(spent)}</td>
        <td data-label="Actions">
          <div class="admin-row-actions">
            <button type="button" class="admin-icon-btn" title="Fiche client" aria-label="Voir la fiche de ${U.escapeHtml(client.fullName)}"
              onclick="AdminModule.openClientModal('${U.escapeHtml(client.id)}')">
              <i data-lucide="eye" class="w-3.5 h-3.5" aria-hidden="true"></i>
            </button>
            <button type="button" class="admin-icon-btn" title="Voir ses commandes" aria-label="Filtrer les commandes de ${U.escapeHtml(client.fullName)}"
              onclick="AdminModule.filterOrdersByClient('${U.escapeHtml(client.email)}')">
              <i data-lucide="receipt" class="w-3.5 h-3.5" aria-hidden="true"></i>
            </button>
            <button type="button" class="admin-icon-btn admin-icon-btn--danger" title="Supprimer le compte" aria-label="Supprimer le compte de ${U.escapeHtml(client.fullName)}"
              onclick="AdminModule.deleteClient('${U.escapeHtml(client.id)}')">
              <i data-lucide="user-x" class="w-3.5 h-3.5" aria-hidden="true"></i>
            </button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });

    if (window.lucide) lucide.createIcons();
  },

  openClientModal(clientId) {
    if (!this.checkAdminAccess()) return;
    const client = this.clients.find((user) => user.id === clientId);
    if (!client) return App.showToast('Client introuvable.', 'error');

    this.activeClientId = client.id;
    const U = this.U;
    const orders = this.ordersOfClient(client);
    const paid = orders.filter((order) => window.MNSales.isPaid(order));
    const spent = paid.reduce((sum, order) => sum + (Number(order.total) || 0), 0);

    const nameEl = document.getElementById('admin-client-modal-name');
    const content = document.getElementById('admin-client-modal-content');
    if (!content) return;
    if (nameEl) nameEl.textContent = client.fullName;

    content.innerHTML = `
      <div class="space-y-4">
        <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          <p class="font-bold text-slate-900 text-sm">${U.escapeHtml(client.fullName)}</p>
          <p class="text-slate-600 mt-1">${U.escapeHtml(client.email)}</p>
          <p class="text-slate-600">${U.escapeHtml(client.phone || '—')}</p>
          <p class="text-slate-500 mt-1">${client.age ? `${Number(client.age)} ans` : 'Âge non renseigné'} · Inscrit le ${U.escapeHtml(client.createdAt ? new Date(client.createdAt).toLocaleDateString('fr-FR') : '—')}</p>
        </div>

        <div class="grid grid-cols-3 gap-2 text-center text-xs">
          <div class="p-3 rounded-lg bg-white border border-slate-200"><span class="block text-[10px] uppercase text-slate-500">Commandes</span><strong>${orders.length}</strong></div>
          <div class="p-3 rounded-lg bg-white border border-slate-200"><span class="block text-[10px] uppercase text-slate-500">Payées</span><strong>${paid.length}</strong></div>
          <div class="p-3 rounded-lg bg-white border border-slate-200"><span class="block text-[10px] uppercase text-slate-500">Dépensé</span><strong class="text-emerald-700">${U.formatFCFA(spent)}</strong></div>
        </div>

        <div>
          <p class="text-[10px] uppercase tracking-wider text-slate-500 font-bold mb-2">Dernières commandes</p>
          ${orders.length ? `
            <ul class="space-y-2 text-xs">
              ${orders.slice(0, 5).map((order) => `
                <li class="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-100">
                  <span class="font-mono text-[11px] text-slate-700">${U.escapeHtml(order.id)}</span>
                  <span class="text-slate-500">${U.escapeHtml(order.date || '')}</span>
                  <span class="font-bold text-emerald-700">${U.formatFCFA(order.total)}</span>
                </li>
              `).join('')}
            </ul>
          ` : '<p class="text-xs text-slate-500">Aucune commande enregistrée pour ce client.</p>'}
        </div>

        <div class="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
          <button type="button" class="admin-btn admin-btn--small" onclick="AdminModule.filterOrdersByClient('${U.escapeHtml(client.email)}'); AdminModule.closeClientModal();">
            Voir ses commandes
          </button>
          <button type="button" class="admin-btn admin-btn--small" onclick="AdminModule.closeClientModal()">Fermer</button>
        </div>
      </div>
    `;

    document.getElementById('admin-client-modal').classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
  },

  closeClientModal() {
    const modal = document.getElementById('admin-client-modal');
    if (modal) modal.classList.add('hidden');
    this.activeClientId = null;
  },

  filterOrdersByClient(email) {
    const value = String(email || '');
    this.filters.ordersQuery = value;
    this.filters.ordersStatus = 'all';
    const input = document.getElementById('admin-orders-search');
    if (input) input.value = value;
    const select = document.getElementById('admin-orders-status');
    if (select) select.value = 'all';
    this.renderOrdersTable();
    const section = document.getElementById('admin-orders-title');
    if (section && typeof section.scrollIntoView === 'function') {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  },

  async deleteClient(clientId) {
    if (!this.checkAdminAccess()) return;
    const client = this.clients.find((user) => user.id === clientId);
    if (!client) return;

    const orders = this.ordersOfClient(client);
    const message = orders.length
      ? `Supprimer le compte de ${client.fullName} ? Ses ${orders.length} commande(s) seront conservées dans l'historique.`
      : `Supprimer le compte de ${client.fullName} ?`;
    if (!window.confirm(message)) return;

    App.users = App.users.filter((user) => user.id !== client.id);
    App.saveUsersToStorage();
    this.refreshView();
    App.showToast('Compte client supprimé.', 'info');
  },

  /* ---------------------------------------------------------------- LIVRES */
  filteredBooks() {
    const query = this.filters.booksQuery.trim().toLowerCase();
    return this.books.filter((book) => {
      if (this.filters.lowStockOnly) {
        const level = window.MNSales.stockState(book).level;
        if (level !== 'low' && level !== 'out') return false;
      }
      if (!query) return true;
      return [book.title, book.author, book.isbn, book.categoryName]
        .join(' ').toLowerCase().includes(query);
    });
  },

  renderBooksTable() {
    const tbody = document.getElementById('admin-books-table-body');
    if (!tbody) return;
    const U = this.U;
    const books = this.filteredBooks();

    const countEl = document.getElementById('admin-books-count');
    if (countEl) countEl.textContent = String(books.length);

    tbody.innerHTML = '';

    if (!books.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="4" class="admin-empty-cell">
            <div class="admin-empty">
              <strong>Aucun livre à afficher</strong>
              <span>${this.books.length ? 'Aucun résultat avec ces filtres.' : 'Utilisez « Nouveau livre » pour publier votre premier ouvrage.'}</span>
            </div>
          </td>
        </tr>`;
      return;
    }

    books.forEach((book) => {
      const state = window.MNSales.stockState(book);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td data-label="Livre">
          <div class="admin-book-cell">
            <img src="${U.escapeHtml(book.cover)}" alt="" />
            <div class="min-w-0">
              <div class="admin-book-title line-clamp-2">${U.escapeHtml(book.title)}</div>
              <div class="admin-book-author">${U.escapeHtml(book.author)} · ${U.escapeHtml(book.categoryName)}</div>
              ${book.digitalFileName ? `
                <span class="admin-file-chip${book.digitalFileStored ? '' : ' admin-file-chip--missing'}"
                  title="${book.digitalFileStored ? 'Fichier enregistré dans ce navigateur' : 'Référence sans fichier local'}">
                  <i data-lucide="${book.digitalFileStored ? 'file-check' : 'paperclip'}" class="w-3 h-3" aria-hidden="true"></i>
                  ${U.escapeHtml(book.digitalFileName)}${book.digitalFileSizeFormatted ? ` · ${U.escapeHtml(book.digitalFileSizeFormatted)}` : ''}
                </span>
              ` : '<span class="admin-file-chip admin-file-chip--missing">Aucun fichier PDF/EPUB</span>'}
            </div>
          </div>
        </td>
        <td data-label="Prix">
          <div class="admin-price">
            <span>E-book : ${book.digitalPrice ? U.formatFCFA(book.digitalPrice) : '—'}</span>
            <span class="is-paper">Papier : ${book.physicalPrice ? U.formatFCFA(book.physicalPrice) : '—'}</span>
          </div>
        </td>
        <td data-label="Stock">
          ${book.isPhysical ? `
            <div class="stock-control">
              <button type="button" class="stock-btn" aria-label="Retirer un exemplaire de ${U.escapeHtml(book.title)}"
                onclick="AdminModule.adjustStock('${U.escapeHtml(book.id)}', -1)">−</button>
              <input type="number" min="0" max="100000" step="1" class="stock-input" value="${Number(book.stockQuantity) || 0}"
                aria-label="Stock papier de ${U.escapeHtml(book.title)}"
                onchange="AdminModule.setStock('${U.escapeHtml(book.id)}', this.value)" />
              <button type="button" class="stock-btn" aria-label="Ajouter un exemplaire de ${U.escapeHtml(book.title)}"
                onclick="AdminModule.adjustStock('${U.escapeHtml(book.id)}', 1)">+</button>
            </div>
            <span class="stock-note${state.level === 'low' ? ' is-low' : state.level === 'out' ? ' is-out' : ''}">${state.label}</span>
          ` : '<span class="text-[11px] text-slate-500">Numérique uniquement</span>'}
        </td>
        <td data-label="Actions">
          <div class="admin-row-actions">
            ${book.digitalFileStored ? `
              <button type="button" class="admin-icon-btn" title="Télécharger le fichier" aria-label="Télécharger le fichier de ${U.escapeHtml(book.title)}"
                onclick="AdminModule.downloadEbook('${U.escapeHtml(book.id)}')">
                <i data-lucide="download" class="w-3.5 h-3.5" aria-hidden="true"></i>
              </button>
            ` : ''}
            <button type="button" class="admin-icon-btn" title="Modifier" aria-label="Modifier ${U.escapeHtml(book.title)}"
              onclick="AdminModule.openBookModal('${U.escapeHtml(book.id)}')">
              <i data-lucide="edit-3" class="w-3.5 h-3.5" aria-hidden="true"></i>
            </button>
            <button type="button" class="admin-icon-btn admin-icon-btn--danger" title="Supprimer" aria-label="Supprimer ${U.escapeHtml(book.title)}"
              onclick="AdminModule.deleteBook('${U.escapeHtml(book.id)}')">
              <i data-lucide="trash-2" class="w-3.5 h-3.5" aria-hidden="true"></i>
            </button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });

    if (window.lucide) lucide.createIcons();
  },

  setStock(bookId, value) {
    if (!this.checkAdminAccess()) return;
    const book = App.getBookById(bookId);
    if (!book) return;

    const stock = Math.round(Number(value));
    if (!Number.isFinite(stock) || stock < 0 || stock > 100000) {
      App.showToast('Stock invalide : indiquez un nombre entre 0 et 100 000.', 'error');
      this.renderBooksTable();
      return;
    }

    book.stockQuantity = stock;
    book.isPhysical = book.isPhysical || stock > 0;
    App.saveBooksToStorage();
    App.renderCatalogue();
    this.renderBooksTable();
    this.renderStockAlert();
    this.updateStats();
    App.showToast(`Stock de « ${book.title} » : ${stock} exemplaire(s).`, 'success');
  },

  adjustStock(bookId, delta) {
    const book = App.getBookById(bookId);
    if (!book) return;
    this.setStock(bookId, (Number(book.stockQuantity) || 0) + Number(delta || 0));
  },

  /* -------------------------------------------------------- FICHIERS E-BOOK */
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
      type: file.type || 'application/octet-stream',
      file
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

    const isNew = Boolean(this.stagedFile.file);
    badgeContainer.classList.remove('hidden');
    badgeContainer.innerHTML = `
      <div class="flex items-start justify-between gap-3 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs">
        <div class="flex items-start gap-2 min-w-0">
          <i data-lucide="${isNew ? 'file-plus' : 'file-check'}" class="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true"></i>
          <div class="min-w-0">
            <p class="font-bold text-slate-800 line-clamp-1">${this.U.escapeHtml(this.stagedFile.name)}</p>
            <p class="text-[10px] text-emerald-800 font-semibold">
              ${this.U.escapeHtml(this.stagedFile.sizeFormatted || '')}
              ${isNew ? '• sera enregistré dans ce navigateur' : '• fichier déjà importé'}
            </p>
          </div>
        </div>
        <button type="button" class="text-slate-500 hover:text-red-600 p-1" onclick="AdminModule.clearStagedFile()" aria-label="Retirer le fichier sélectionné">
          <i data-lucide="x" class="w-4 h-4" aria-hidden="true"></i>
        </button>
      </div>
      <p class="text-[10px] text-slate-500 mt-2 leading-relaxed">
        Le fichier est conservé localement (IndexedDB) : vous pourrez le renvoyer au client depuis la bibliothèque de cet appareil.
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

  async downloadEbook(bookId) {
    if (!this.checkAdminAccess()) return;
    const book = App.getBookById(bookId);
    if (!book) return;

    try {
      const record = await window.MNEbooks.get(bookId);
      if (!record || !record.blob) {
        App.showToast("Aucun fichier importé pour ce livre sur cet appareil.", 'error');
        return;
      }
      const url = URL.createObjectURL(record.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = record.name || `${book.id}.${String(book.digitalFormat || 'PDF').toLowerCase()}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      App.showToast('Téléchargement du fichier lancé.', 'success');
    } catch (error) {
      App.showToast('Fichier indisponible : stockage local inaccessible.', 'error');
    }
  },

  /* --------------------------------------------------------------- MODALE LIVRE */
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
      if (titleEl) titleEl.textContent = "Modifier l'ouvrage";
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
          size: 0,
          existing: true
        };
        this.displayFileBadge();
      }
    } else {
      if (titleEl) titleEl.textContent = "Mettre un livre en ligne";
      const form = document.getElementById('admin-book-form');
      if (form) form.reset();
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

  async saveBook() {
    if (!this.checkAdminAccess()) return;
    const U = this.U;

    const title = document.getElementById('b-title').value.trim();
    const author = document.getElementById('b-author').value.trim();
    const category = document.getElementById('b-category').value;
    const origin = document.getElementById('b-origin').value;
    const format = document.getElementById('b-digital-format').value;
    const fallbackCover = typeof FALLBACK_COVER !== 'undefined' ? FALLBACK_COVER : 'covers/default.svg';
    const cover = U.sanitizeImageUrl(document.getElementById('b-cover').value.trim(), fallbackCover);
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

    const categoryMeta = CATEGORIES.find((item) => item.id === category);
    const categoryName = categoryMeta ? categoryMeta.name : 'Général';
    const bookId = this.editingBookId || U.uid('mne-bk');
    const existing = this.editingBookId ? App.getBookById(this.editingBookId) : null;

    let digitalFileName = existing ? existing.digitalFileName : '';
    let digitalFileSizeFormatted = existing ? existing.digitalFileSizeFormatted : '';
    let digitalFileStored = existing ? Boolean(existing.digitalFileStored) : false;

    if (this.stagedFile && this.stagedFile.file) {
      try {
        await window.MNEbooks.save(bookId, this.stagedFile.file);
        digitalFileName = this.stagedFile.name;
        digitalFileSizeFormatted = this.stagedFile.sizeFormatted;
        digitalFileStored = true;
      } catch (error) {
        digitalFileStored = false;
        digitalFileName = this.stagedFile.name;
        digitalFileSizeFormatted = this.stagedFile.sizeFormatted;
        App.showToast(`Fichier non enregistré (${error.message}). Les informations du livre sont conservées.`, 'error');
      }
    } else if (this.stagedFile && this.stagedFile.name) {
      digitalFileName = this.stagedFile.name;
      digitalFileSizeFormatted = this.stagedFile.sizeFormatted;
    } else if (existing && this.stagedFile === null) {
      // Aucun fichier sélectionné : on conserve la référence existante.
      digitalFileStored = Boolean(existing.digitalFileStored);
    }

    const payload = {
      title,
      author,
      category,
      categoryName,
      origin,
      cover,
      digitalFormat: ['PDF', 'EPUB', 'MOBI', 'MP3'].includes(format) ? format : 'PDF',
      digitalPrice,
      physicalPrice,
      stockQuantity,
      description,
      isDigital: digitalPrice > 0,
      isPhysical: physicalPrice > 0,
      digitalFileName,
      digitalFileSizeFormatted,
      digitalFileStored
    };

    if (excerpt) payload.excerpt = excerpt;

    if (existing) {
      Object.assign(existing, payload);
      App.showToast('Livre et fichier mis à jour avec succès.', 'success');
    } else {
      const newBook = Object.assign({
        id: bookId,
        excerpt: excerpt || 'Extrait non disponible pour cet ouvrage.',
        rating: 5,
        reviewsCount: 0,
        pages: 200,
        publisher: 'MN Publishing',
        publicationYear: new Date().getFullYear(),
        language: 'Français',
        isBestseller: false,
        isFeatured: true
      }, payload);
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

    if (window.MNEbooks) window.MNEbooks.remove(book.id).catch(() => {});
    if (App.library) {
      App.library = App.library.filter((item) => item.id !== book.id);
      App.saveLibraryToStorage();
    }

    this.refreshView();
    App.renderCatalogue();
    App.showToast('Livre supprimé du catalogue.', 'info');
  },

  /* ------------------------------------------------------------------ PROFILE */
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

  /* ------------------------------------------------------- EMAIL E-BOOK */
  openSendEmailModal(orderId) {
    if (!this.checkAdminAccess()) return;
    const U = this.U;

    const order = this.findOrder(orderId);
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

    const order = this.findOrder(this.activeEmailOrderId);
    if (order) {
      order.ebookSentByEmail = true;
      App.saveOrdersToStorage();
    }

    App.showToast(`Votre messagerie s'ouvre pour ${emailTo}. Joignez le fichier puis envoyez.`, 'info');
    this.closeEmailModal();
    this.refreshView();
  },

  /* ------------------------------------------------------------- EXPORTS CSV */
  downloadCsv(filename, header, rows) {
    const escapeCell = (value) => `"${String(value == null ? '' : value).replace(/"/g, '""')}"`;
    const lines = [header, ...rows].map((row) => row.map(escapeCell).join(';'));
    const content = `\uFEFF${lines.join('\r\n')}`;
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  },

  exportOrders() {
    if (!this.checkAdminAccess()) return;
    const orders = this.filteredOrders();
    if (!orders.length) return App.showToast('Aucune commande à exporter.', 'info');

    const header = ['Numéro', 'Date', 'Client', 'Email', 'Téléphone', 'Ville', 'Articles', 'Sous-total', 'Livraison', 'Total', 'Paiement', 'Statut', 'Livraison e-book'];
    const rows = orders.map((order) => [
      order.id,
      order.date,
      order.customer && order.customer.name,
      order.customer && order.customer.email,
      order.customer && order.customer.phone,
      order.shippingCity || '',
      (order.items || []).map((item) => `${item.title} x${item.quantity}`).join(' | '),
      order.subtotal || 0,
      order.shippingFee || 0,
      order.total || 0,
      order.paymentMethodLabel || order.paymentMethod || '',
      order.paymentStatus || '',
      order.shippingStatus || ''
    ]);

    this.downloadCsv(`commandes-${new Date().toISOString().slice(0, 10)}.csv`, header, rows);
    App.showToast(`${rows.length} commande(s) exportée(s).`, 'success');
  },

  exportClients() {
    if (!this.checkAdminAccess()) return;
    const clients = this.filteredClients();
    if (!clients.length) return App.showToast('Aucun client à exporter.', 'info');

    const header = ['Nom', 'Email', 'Téléphone', 'Âge', 'Inscrit le', 'Commandes', 'Commandes payées', 'Total dépensé'];
    const rows = clients.map((client) => {
      const orders = this.ordersOfClient(client);
      const paid = orders.filter((order) => window.MNSales.isPaid(order));
      return [
        client.fullName,
        client.email,
        client.phone || '',
        client.age || '',
        client.createdAt ? new Date(client.createdAt).toLocaleDateString('fr-FR') : '',
        orders.length,
        paid.length,
        paid.reduce((sum, order) => sum + (Number(order.total) || 0), 0)
      ];
    });

    this.downloadCsv(`clients-${new Date().toISOString().slice(0, 10)}.csv`, header, rows);
    App.showToast(`${rows.length} client(s) exporté(s).`, 'success');
  },

  exportSales() {
    if (!this.checkAdminAccess()) return;
    const stats = window.MNSales.computeStats(this.orders);
    const series = window.MNSales.monthlySeries(this.orders, 6);
    const top = window.MNSales.topBooks(this.orders, 10);

    const rows = [
      ['Revenus confirmés', stats.paidRevenue],
      ['Revenus en attente', stats.pendingRevenue],
      ['Chiffre d’affaires total', stats.revenue],
      ['Commandes', stats.orders],
      ['Panier moyen', stats.averageBasket],
      ['Exemplaires numériques', stats.digitalUnits],
      ['Exemplaires papier', stats.physicalUnits],
      [],
      ['Mois', 'Chiffre d’affaires', 'Commandes'],
      ...series.map((month) => [`${month.label} ${month.year}`, month.revenue, month.orders]),
      [],
      ['Livre', 'Exemplaires', 'Chiffre d’affaires'],
      ...top.map((book) => [book.title, book.units, book.revenue])
    ];

    this.downloadCsv(`ventes-${new Date().toISOString().slice(0, 10)}.csv`, ['Indicateur', 'Valeur'], rows);
    App.showToast('Synthèse des ventes exportée.', 'success');
  }
};
