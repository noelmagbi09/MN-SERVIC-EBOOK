/* ==============================================================================
   TUNNEL DE COMMANDE - MN SERVIC EBOOK
   - Validation stricte des coordonnées (email, téléphone ivoirien, âge)
   - Totaux recalculés depuis le catalogue (aucun prix fourni par le client)
   - Statuts de paiement honnêtes : la passerelle Mobile Money est branchée
     côté backend ; en mode statique la confirmation est faite par l'administrateur.
   ============================================================================== */

const CheckoutModule = {
  currentStep: 1,
  selectedPayment: 'WAVE',
  selectedCity: 'Abidjan',
  lastOrder: null,

  init() {
    this.renderModal();
    this.bindEvents();
  },

  shippingRates() {
    return window.MNEUtils.SHIPPING_RATES;
  },

  renderModal() {
    const rates = this.shippingRates();
    const cities = [
      { value: 'Abidjan', label: 'Abidjan (toutes communes)' },
      { value: 'Yamoussoukro', label: 'Yamoussoukro (centre & environs)' },
      { value: 'Interieur', label: "Intérieur de la Côte d'Ivoire (Bouaké, San Pedro…)" },
      { value: 'International', label: 'International (sous-région & Europe)' }
    ];

    const modalHtml = `
      <div id="checkout-modal" class="fixed inset-0 z-50 hidden bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
        aria-labelledby="checkout-title" aria-hidden="true">
        <div class="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden animate-modal my-auto">

          <div class="bg-gradient-to-r from-emerald-800 to-emerald-950 p-6 text-white flex items-center justify-between">
            <div>
              <span class="inline-block px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 text-xs font-semibold mb-1">
                Commande sécurisée
              </span>
              <h2 id="checkout-title" class="text-xl font-bold flex items-center gap-2">
                <i data-lucide="lock" class="w-5 h-5 text-emerald-400" aria-hidden="true"></i> Finaliser ma commande
              </h2>
            </div>
            <button type="button" id="checkout-close-btn" class="p-2 text-white/80 hover:text-white rounded-lg hover:bg-white/10 transition" aria-label="Fermer le tunnel de commande">
              <i data-lucide="x" class="w-6 h-6" aria-hidden="true"></i>
            </button>
          </div>

          <div id="checkout-step-1" class="p-6 space-y-6">
            <h3 class="font-bold text-slate-800 text-base border-b pb-2 flex items-center gap-2">
              <span class="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs flex items-center justify-center">1</span>
              Vos coordonnées
            </h3>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label for="cust-name" class="block text-xs font-semibold text-slate-700 mb-1">Nom & prénoms *</label>
                <input type="text" id="cust-name" autocomplete="name" placeholder="Ex : Kouamé Jean" required
                  class="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none" />
              </div>
              <div>
                <label for="cust-email" class="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
                <input type="email" id="cust-email" autocomplete="email" placeholder="votre.email@gmail.com" required
                  class="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none" />
              </div>
              <div>
                <label for="cust-phone" class="block text-xs font-semibold text-slate-700 mb-1">Téléphone / WhatsApp *</label>
                <input type="tel" id="cust-phone" autocomplete="tel" placeholder="07 08 09 10 11" required
                  class="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none" />
              </div>
              <div>
                <label for="cust-age" class="block text-xs font-semibold text-slate-700 mb-1">Âge *</label>
                <input type="number" id="cust-age" min="10" max="120" placeholder="Ex : 24" required
                  class="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none" />
              </div>
            </div>

            <div id="checkout-shipping-section" class="pt-4 border-t border-slate-100">
              <h3 class="font-bold text-slate-800 text-base pb-2 flex items-center gap-2">
                <span class="w-6 h-6 rounded-full bg-amber-600 text-white text-xs flex items-center justify-center">2</span>
                Adresse de livraison (livres papier)
              </h3>
              <div class="space-y-4 mt-2">
                <div>
                  <label for="cust-shipping-city" class="block text-xs font-semibold text-slate-700 mb-1">Zone de livraison</label>
                  <select id="cust-shipping-city" class="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none">
                    ${cities.map((city) => `
                      <option value="${city.value}">${this.escape(city.label)} — ${window.MNEUtils.formatFCFA(rates[city.value])}</option>
                    `).join('')}
                  </select>
                </div>
                <div>
                  <label for="cust-address" class="block text-xs font-semibold text-slate-700 mb-1">Commune / quartier et précisions *</label>
                  <input type="text" id="cust-address" autocomplete="street-address" placeholder="Ex : Cocody Angré 8e tranche"
                    class="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none" />
                </div>
              </div>
            </div>

            <div class="pt-4 border-t border-slate-100">
              <h3 class="font-bold text-slate-800 text-base pb-2 flex items-center gap-2">
                <span class="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs flex items-center justify-center">3</span>
                Moyen de paiement
              </h3>

              <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-3" role="radiogroup" aria-label="Moyen de paiement">
                ${this.paymentOption('WAVE', 'W', 'bg-blue-600', 'Wave', 'Sans frais')}
                ${this.paymentOption('ORANGE_MONEY', 'OM', 'bg-orange-500', 'Orange Money', 'CI & UEMOA')}
                ${this.paymentOption('MTN_MONEY', 'MTN', 'bg-yellow-400 text-slate-900', 'MTN MoMo', 'Instantané')}
                ${this.paymentOption('MOOV_MONEY', 'Moov', 'bg-blue-500', 'Moov Money', 'Flooz')}
                ${this.paymentOption('CARD', 'CB', 'bg-indigo-600', 'Carte Visa / MC', 'International')}
                ${this.paymentOption('CASH_ON_DELIVERY', '💵', 'bg-amber-600', 'À la livraison', 'Abidjan / Yakro', 'payment-cash-card')}
              </div>

              <p id="payment-instruction-box" class="mt-4 p-4 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-start gap-3">
                <i data-lucide="smartphone" class="w-5 h-5 text-blue-600 shrink-0 mt-0.5" aria-hidden="true"></i>
                <span id="payment-instruction-text">
                  Paiement <strong>Wave</strong> : l'administrateur vous enverra la demande de paiement sur votre numéro après validation de la commande.
                </span>
              </p>

              <p class="mt-2 text-[11px] text-slate-500 leading-relaxed">
                <i data-lucide="info" class="w-3.5 h-3.5 inline" aria-hidden="true"></i>
                La confirmation du paiement Mobile Money est effectuée par l'administrateur (WhatsApp ou appel) avant l'envoi du livre numérique.
              </p>
            </div>

            <div class="bg-slate-50 p-4 rounded-xl space-y-2 border border-slate-200">
              <div class="flex justify-between text-xs text-slate-600">
                <span>Sous-total articles :</span>
                <span id="checkout-subtotal" class="font-semibold text-slate-800">0 FCFA</span>
              </div>
              <div id="checkout-shipping-row" class="flex justify-between text-xs text-slate-600">
                <span>Frais de livraison :</span>
                <span id="checkout-shipping-fee" class="font-semibold text-amber-700">0 FCFA</span>
              </div>
              <div class="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
                <span>Total à régler :</span>
                <span id="checkout-total" class="text-emerald-700 text-lg">0 FCFA</span>
              </div>
            </div>

            <button type="button" id="checkout-pay-btn"
              class="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-base shadow-lg shadow-emerald-700/20 flex items-center justify-center gap-3 transition">
              <i data-lucide="shield-check" class="w-5 h-5" aria-hidden="true"></i>
              <span id="checkout-pay-btn-label">Valider ma commande</span>
            </button>
          </div>

          <div id="checkout-step-success" class="hidden p-6 sm:p-8 space-y-6 text-center">
            <div class="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <i data-lucide="check" class="w-8 h-8" aria-hidden="true"></i>
            </div>

            <div>
              <span class="inline-block px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-semibold rounded-full mb-2">
                Commande enregistrée
              </span>
              <h3 class="text-2xl font-bold text-slate-900">Merci pour votre commande</h3>
              <p class="text-sm text-slate-600 mt-1">Référence : <strong id="success-order-id" class="text-emerald-700 font-mono">MNE-XXXX</strong></p>
              <p id="success-payment-status" class="text-xs text-slate-600 mt-1"></p>
            </div>

            <div class="text-left bg-emerald-50 p-5 rounded-2xl border border-emerald-200 space-y-2">
              <div class="flex items-center gap-2 text-emerald-950 font-bold text-sm">
                <i data-lucide="mail" class="w-5 h-5 text-emerald-600" aria-hidden="true"></i>
                Envoi de votre e-book
              </div>
              <p class="text-xs text-emerald-800 leading-relaxed">
                Votre commande a été transmise à <strong>Noel Magbi (Administrateur)</strong>.
                Après confirmation du paiement, votre exemplaire complet sera envoyé à
                <strong id="success-target-email">votre email</strong>.
              </p>
            </div>

            <div id="success-digital-box" class="text-left bg-white p-4 rounded-xl border border-slate-200 space-y-3">
              <div class="flex items-center gap-2 text-slate-800 font-bold text-xs">
                <i data-lucide="download" class="w-4 h-4 text-emerald-600" aria-hidden="true"></i>
                Vos livres numériques
              </div>
              <div id="success-digital-items-list" class="space-y-2"></div>
            </div>

            <div class="flex flex-col sm:flex-row gap-3 pt-4">
              <button type="button" id="success-open-library-btn"
                class="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-md flex items-center justify-center gap-2">
                <i data-lucide="book-marked" class="w-4 h-4" aria-hidden="true"></i> Voir ma bibliothèque
              </button>
              <button type="button" id="success-whatsapp-support-btn"
                class="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold flex items-center justify-center gap-2">
                <i data-lucide="message-circle" class="w-4 h-4 text-emerald-600" aria-hidden="true"></i> Notifier l'admin sur WhatsApp
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
  },

  paymentOption(method, badge, badgeClass, label, hint, id = '') {
    const checked = method === 'WAVE';
    return `
      <label class="payment-method-card flex flex-col items-center justify-center p-3 rounded-xl border-2 cursor-pointer transition ${checked ? 'border-emerald-500 bg-emerald-50/50' : 'border-slate-200 hover:border-slate-300'}"
        data-method="${method}" ${id ? `id="${id}"` : ''}>
        <input type="radio" name="paymentMethod" value="${method}" class="sr-only" ${checked ? 'checked' : ''} />
        <span class="w-8 h-8 rounded-full ${badgeClass} text-white flex items-center justify-center font-bold text-[10px] mb-1" aria-hidden="true">${badge}</span>
        <span class="text-xs font-bold text-slate-800 text-center">${label}</span>
        <span class="text-[10px] text-slate-600 text-center">${hint}</span>
      </label>
    `;
  },

  escape(value) {
    return window.MNEUtils.escapeHtml(value);
  },

  bindEvents() {
    document.getElementById('checkout-close-btn').addEventListener('click', () => this.close());

    document.getElementById('cust-shipping-city').addEventListener('change', (event) => {
      this.selectedCity = event.target.value;
      this.updateTotals();
    });

    document.querySelectorAll('.payment-method-card').forEach((card) => {
      card.addEventListener('click', () => {
        document.querySelectorAll('.payment-method-card').forEach((other) => {
          other.classList.remove('border-emerald-500', 'bg-emerald-50/50');
          other.classList.add('border-slate-200');
        });
        card.classList.remove('border-slate-200');
        card.classList.add('border-emerald-500', 'bg-emerald-50/50');
        const radio = card.querySelector('input[type="radio"]');
        if (radio) radio.checked = true;
        this.selectedPayment = card.getAttribute('data-method');
        this.updatePaymentInstructions(this.selectedPayment);
      });
    });

    document.getElementById('checkout-pay-btn').addEventListener('click', () => this.processPayment());

    document.getElementById('success-open-library-btn').addEventListener('click', () => {
      this.close();
      App.switchTab('library');
    });

    document.getElementById('success-whatsapp-support-btn').addEventListener('click', () => {
      const orderRef = document.getElementById('success-order-id').textContent;
      const text = encodeURIComponent(`Bonjour M. Noel Magbi, je viens de passer la commande ${orderRef} sur MN SERVIC EBOOK.`);
      window.open(`https://wa.me/2250546428848?text=${text}`, '_blank', 'noopener');
    });
  },

  updatePaymentInstructions(method) {
    const textEl = document.getElementById('payment-instruction-text');
    const labelEl = document.getElementById('checkout-pay-btn-label');
    const labels = {
      WAVE: 'Valider ma commande (Wave)',
      ORANGE_MONEY: 'Valider ma commande (Orange Money)',
      MTN_MONEY: 'Valider ma commande (MTN MoMo)',
      MOOV_MONEY: 'Valider ma commande (Moov Money)',
      CARD: 'Valider ma commande (carte bancaire)',
      CASH_ON_DELIVERY: 'Confirmer la commande (paiement à la livraison)'
    };
    const instructions = {
      WAVE: 'Paiement <strong>Wave</strong> : vous recevrez une demande de paiement sur votre numéro après validation.',
      ORANGE_MONEY: 'Paiement <strong>Orange Money</strong> : vous recevrez une demande de paiement (#144#) après validation.',
      MTN_MONEY: 'Paiement <strong>MTN MoMo</strong> : vous recevrez une demande de paiement sur votre téléphone.',
      MOOV_MONEY: 'Paiement <strong>Moov Money (Flooz)</strong> : vous recevrez une demande de paiement sur votre téléphone.',
      CARD: 'Paiement par <strong>carte bancaire</strong> : un lien de paiement sécurisé vous sera transmis.',
      CASH_ON_DELIVERY: 'Paiement <strong>en espèces à la livraison</strong> par notre coursier (Abidjan / Yamoussoukro).'
    };

    if (textEl) textEl.innerHTML = instructions[method] || instructions.WAVE;
    if (labelEl) labelEl.textContent = labels[method] || labels.WAVE;
  },

  open() {
    if (!App.cart.length) {
      App.showToast('Votre panier est vide.', 'error');
      return;
    }

    if (App.currentUser) {
      document.getElementById('cust-name').value = App.currentUser.fullName || '';
      document.getElementById('cust-email').value = App.currentUser.email || '';
      document.getElementById('cust-phone').value = App.currentUser.phone || '';
      document.getElementById('cust-age').value = App.currentUser.age || '';
    }

    document.getElementById('checkout-step-1').classList.remove('hidden');
    document.getElementById('checkout-step-success').classList.add('hidden');

    const hasPhysical = App.cart.some((line) => line.format !== 'DIGITAL');
    const shippingSection = document.getElementById('checkout-shipping-section');
    const cashOption = document.getElementById('payment-cash-card');

    shippingSection.classList.toggle('hidden', !hasPhysical);
    if (cashOption) cashOption.classList.toggle('hidden', !hasPhysical);

    if (!hasPhysical && this.selectedPayment === 'CASH_ON_DELIVERY') {
      this.selectedPayment = 'WAVE';
      const waveCard = document.querySelector('.payment-method-card[data-method="WAVE"]');
      if (waveCard) waveCard.click();
    }

    this.updateTotals();
    this.updatePaymentInstructions(this.selectedPayment);

    const modal = document.getElementById('checkout-modal');
    modal.classList.remove('hidden');
    document.getElementById('cust-name').focus();
    if (window.lucide) lucide.createIcons();
  },

  close() {
    const modal = document.getElementById('checkout-modal');
    if (modal) modal.classList.add('hidden');
  },

  getTotals() {
    return window.MNEUtils.computeCartTotals(App.cart, App.books, this.selectedCity);
  },

  updateTotals() {
    const totals = this.getTotals();
    const shippingRow = document.getElementById('checkout-shipping-row');

    if (shippingRow) shippingRow.classList.toggle('hidden', !totals.hasPhysical);

    document.getElementById('checkout-subtotal').textContent = window.MNEUtils.formatFCFA(totals.subtotal);
    document.getElementById('checkout-shipping-fee').textContent = window.MNEUtils.formatFCFA(totals.shipping);
    document.getElementById('checkout-total').textContent = window.MNEUtils.formatFCFA(totals.total);
  },

  validateForm() {
    const U = window.MNEUtils;
    const name = document.getElementById('cust-name').value.trim();
    const email = document.getElementById('cust-email').value.trim();
    const phone = document.getElementById('cust-phone').value.trim();
    const age = document.getElementById('cust-age').value;
    const address = document.getElementById('cust-address').value.trim();
    const hasPhysical = App.cart.some((line) => line.format !== 'DIGITAL');

    if (!U.isValidFullName(name)) return { valid: false, message: 'Indiquez un nom et des prénoms valides.', field: 'cust-name' };
    if (!U.isValidEmail(email)) return { valid: false, message: 'Adresse email invalide (exemple : nom@gmail.com).', field: 'cust-email' };
    if (!U.normalizePhone(phone)) return { valid: false, message: 'Numéro de téléphone ivoirien invalide (10 chiffres).', field: 'cust-phone' };
    if (!U.isValidAge(age)) return { valid: false, message: "Indiquez un âge valide (10 à 120 ans).", field: 'cust-age' };
    if (hasPhysical && address.length < 5) {
      return { valid: false, message: 'Précisez la commune et le quartier de livraison.', field: 'cust-address' };
    }

    return {
      valid: true,
      data: {
        name,
        email,
        phone: U.formatPhone(phone),
        age: Number(age),
        address,
        hasPhysical
      }
    };
  },

  processPayment() {
    const U = window.MNEUtils;
    const validation = this.validateForm();

    if (!validation.valid) {
      App.showToast(validation.message, 'error');
      const field = document.getElementById(validation.field);
      if (field) field.focus();
      return;
    }

    const totals = this.getTotals();
    if (!totals.items.length) {
      App.showToast('Votre panier ne contient plus de livre disponible.', 'error');
      return;
    }
    if (totals.hasPhysical && totals.items.some((item) => item.format !== 'DIGITAL'
      && U.checkAvailability(item.book, item.format, item.quantity).available === false)) {
      App.showToast('Stock insuffisant pour un livre papier de votre panier. Ajustez les quantités.', 'error');
      return;
    }

    const payBtn = document.getElementById('checkout-pay-btn');
    const originalHtml = payBtn.innerHTML;
    payBtn.disabled = true;
    payBtn.innerHTML = '<i data-lucide="loader" class="w-5 h-5 animate-spin" aria-hidden="true"></i> Enregistrement de la commande...';
    if (window.lucide) lucide.createIcons();

    setTimeout(() => {
      const orderRef = U.generateOrderNumber();
      const paymentLabels = {
        WAVE: 'Wave', ORANGE_MONEY: 'Orange Money', MTN_MONEY: 'MTN MoMo',
        MOOV_MONEY: 'Moov Money', CARD: 'Carte bancaire', CASH_ON_DELIVERY: 'Paiement à la livraison'
      };

      const order = {
        id: orderRef,
        date: new Date().toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }),
        customer: {
          name: validation.data.name,
          email: validation.data.email,
          phone: validation.data.phone,
          age: validation.data.age
        },
        items: totals.items.map((item) => ({
          bookId: item.bookId,
          title: item.book.title,
          format: item.format,
          quantity: item.quantity,
          price: item.price
        })),
        paymentMethod: this.selectedPayment,
        paymentMethodLabel: paymentLabels[this.selectedPayment] || this.selectedPayment,
        paymentStatus: this.selectedPayment === 'CASH_ON_DELIVERY'
          ? 'À payer à la livraison'
          : 'En attente de confirmation du paiement',
        shippingCity: this.selectedCity,
        shippingAddress: validation.data.address,
        shippingStatus: totals.hasPhysical ? 'En préparation' : 'Numérique',
        subtotal: totals.subtotal,
        shippingFee: totals.shipping,
        total: totals.total,
        ebookSentByEmail: false
      };

      const digitalItems = totals.items.filter((item) => item.format !== 'PHYSICAL');

      App.commitOrder(order);
      digitalItems.forEach((item) => {
        App.addToLibrary({
          id: item.book.id,
          title: item.book.title,
          author: item.book.author,
          cover: item.book.cover,
          format: item.format,
          orderRef,
          purchaseDate: new Date().toLocaleDateString('fr-FR')
        });
      });

      this.lastOrder = order;
      App.clearCart();
      this.showSuccessScreen(order, digitalItems);

      payBtn.innerHTML = originalHtml;
      payBtn.disabled = false;
      if (window.lucide) lucide.createIcons();

      App.showToast(`Commande ${orderRef} enregistrée. L'administrateur a été notifié.`, 'success');
    }, 650);
  },

  showSuccessScreen(order, digitalItems) {
    const U = window.MNEUtils;
    document.getElementById('checkout-step-1').classList.add('hidden');
    document.getElementById('checkout-step-success').classList.remove('hidden');

    document.getElementById('success-order-id').textContent = order.id;
    document.getElementById('success-target-email').textContent = order.customer.email;
    document.getElementById('success-payment-status').textContent =
      `${order.paymentMethodLabel} • ${U.formatFCFA(order.total)} • ${order.paymentStatus}`;

    const digitalBox = document.getElementById('success-digital-box');
    const digitalList = document.getElementById('success-digital-items-list');
    digitalList.innerHTML = '';

    if (!digitalItems.length) {
      digitalBox.classList.add('hidden');
      return;
    }

    digitalBox.classList.remove('hidden');
    digitalItems.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'flex items-center justify-between gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200';
      row.innerHTML = `
        <div class="flex items-center gap-3 min-w-0">
          <img src="${U.escapeHtml(item.book.cover)}" class="w-10 h-14 object-cover rounded shadow-sm shrink-0" alt="" />
          <div class="min-w-0">
            <p class="font-bold text-slate-900 text-xs line-clamp-1">${U.escapeHtml(item.book.title)}</p>
            <p class="text-[10px] text-slate-500">${U.escapeHtml(item.book.author)} • ${U.escapeHtml(item.book.digitalFormat)}</p>
          </div>
        </div>
        <button type="button" class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shrink-0"
          onclick="CheckoutModule.downloadSample('${item.book.id}')">
          <i data-lucide="download" class="w-3.5 h-3.5" aria-hidden="true"></i> Extrait
        </button>
      `;
      digitalList.appendChild(row);
    });

    if (window.lucide) lucide.createIcons();
  },

  /**
   * Télécharge l'extrait fourni dans le catalogue (fichier texte licencié).
   * Le livre intégral est envoyé par l'administrateur après paiement.
   */
  downloadSample(bookId) {
    const U = window.MNEUtils;
    const book = App.getBookById(bookId);
    if (!book) {
      App.showToast('Livre introuvable.', 'error');
      return;
    }

    const buyer = (this.lastOrder && this.lastOrder.customer) || {
      name: App.currentUser ? App.currentUser.fullName : 'Client',
      email: App.currentUser ? App.currentUser.email : 'client@mnservic.ci'
    };
    const orderRef = (this.lastOrder && this.lastOrder.id) || 'MNE-EXEMPLE';

    const content = [
      '================================================================',
      'MN SERVIC EBOOK — EXTRAIT AUTORISÉ',
      '================================================================',
      `TITRE      : ${book.title}`,
      `AUTEUR     : ${book.author}`,
      `ÉDITEUR    : ${book.publisher || 'MN Publishing'}`,
      `FORMAT     : ${book.digitalFormat} — extrait`,
      `ISBN       : ${book.isbn || 'Non renseigné'}`,
      '',
      `DESTINATAIRE : ${buyer.name}`,
      `EMAIL        : ${buyer.email}`,
      `COMMANDE     : #${orderRef}`,
      `DATE         : ${new Date().toLocaleString('fr-FR')}`,
      `LICENCE      : personnelle et incessible — reproduction interdite`,
      '',
      '----------------------------------------------------------------',
      'EXTRAIT',
      '----------------------------------------------------------------',
      book.excerpt,
      '',
      '----------------------------------------------------------------',
      `Pour recevoir l'ouvrage intégral, contactez l'administrateur :`,
      'Noel Magbi — +225 05 46 42 88 48 — noelmagbi09@gmail.com',
      'MN SERVIC EBOOK • Abidjan / Yamoussoukro, Côte d\'Ivoire',
      '================================================================'
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Extrait_${U.slugify(book.title) || 'MN-SERVIC-EBOOK'}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    App.showToast(`Extrait de « ${book.title} » téléchargé.`, 'success');
  },

  /** Rétrocompatibilité avec l'ancien nom utilisé ailleurs dans l'interface. */
  downloadSimulatedBook(bookId) {
    this.downloadSample(bookId);
  }
};
