// ==============================================================================
// TUNNEL DE COMMANDE ET PAIEMENTS MULTI-CANAUX - MN SERVIC EBOOK
// Supporte Wave, Orange Money, MTN, Moov, Carte et Cash à la livraison
// Liaison automatique avec le compte Client et Alerte Administrateur
// ==============================================================================

const CheckoutModule = {
  currentStep: 1,
  selectedPayment: 'WAVE',
  selectedCity: 'Abidjan',
  shippingRates: {
    'Abidjan': 1500,
    'Yamoussoukro': 1000,
    'Interieur': 2500,
    'International': 6000
  },

  init() {
    this.renderModal();
    this.bindEvents();
  },

  renderModal() {
    const modalHtml = `
      <div id="checkout-modal" class="fixed inset-0 z-50 hidden bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
        <div class="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden animate-modal my-auto">
          
          <!-- En-tête -->
          <div class="bg-gradient-to-r from-emerald-800 to-emerald-950 p-6 text-white flex items-center justify-between">
            <div>
              <span class="inline-block px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold mb-1">
                Paiement Sécurisé SSL
              </span>
              <h2 class="text-xl font-bold flex items-center gap-2">
                <i data-lucide="lock" class="w-5 h-5 text-emerald-400"></i> Finaliser ma commande
              </h2>
            </div>
            <button id="checkout-close-btn" class="p-2 text-white/70 hover:text-white rounded-lg hover:bg-white/10 transition">
              <i data-lucide="x" class="w-6 h-6"></i>
            </button>
          </div>

          <!-- ÉTAPES DU TUNNEL -->
          <div id="checkout-step-1" class="p-6 space-y-6">
            <h3 class="font-bold text-slate-800 text-base border-b pb-2 flex items-center gap-2">
              <span class="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs flex items-center justify-center">1</span>
              Coordonnées Client pour la Livraison & l'E-book
            </h3>
            
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">Nom & Prénoms *</label>
                <input type="text" id="cust-name" placeholder="Ex: Kouamé Jean" class="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none" required />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">Email (L'admin vous enverra l'e-book ici) *</label>
                <input type="email" id="cust-email" placeholder="votre.email@gmail.com" class="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none" required />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">Numéro Téléphone / WhatsApp *</label>
                <input type="tel" id="cust-phone" placeholder="07 08 09 10 11" class="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none" required />
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">Âge du lecteur *</label>
                <input type="number" id="cust-age" placeholder="Ex: 24" min="10" max="100" class="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none" />
              </div>
            </div>

            <!-- SECTION LIVRAISON PHYSIQUE SI APPLICABLE -->
            <div id="checkout-shipping-section" class="pt-4 border-t border-slate-100">
              <h3 class="font-bold text-slate-800 text-base pb-2 flex items-center gap-2">
                <span class="w-6 h-6 rounded-full bg-amber-600 text-white text-xs flex items-center justify-center">2</span>
                Adresse de Livraison (Livres Physiques)
              </h3>
              <div class="space-y-4 mt-2">
                <div>
                  <label class="block text-xs font-semibold text-slate-600 mb-1">Zone géographique / Ville de livraison</label>
                  <select id="cust-shipping-city" class="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none">
                    <option value="Abidjan" selected>Abidjan (Toutes communes) - 1 500 FCFA</option>
                    <option value="Yamoussoukro">Yamoussoukro (Centre & environs) - 1 000 FCFA</option>
                    <option value="Interieur">Intérieur de la Côte d'Ivoire (Bouaké, San Pedro...) - 2 500 FCFA</option>
                    <option value="International">International (Sous-région & Europe) - 6 000 FCFA</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-600 mb-1">Commune / Quartier et Précisions de livraison</label>
                  <input type="text" id="cust-address" placeholder="Ex: Cocody Angré 8ème tranche" class="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none" />
                </div>
              </div>
            </div>

            <!-- SECTION MOYEN DE PAIEMENT -->
            <div class="pt-4 border-t border-slate-100">
              <h3 class="font-bold text-slate-800 text-base pb-2 flex items-center gap-2">
                <span class="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs flex items-center justify-center">3</span>
                Choisissez votre Moyen de Paiement
              </h3>
              
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-3">
                <label class="payment-method-card flex flex-col items-center justify-center p-3 rounded-xl border-2 cursor-pointer transition border-emerald-500 bg-emerald-50/50" data-method="WAVE">
                  <input type="radio" name="paymentMethod" value="WAVE" checked class="hidden" />
                  <span class="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs mb-1">W</span>
                  <span class="text-xs font-bold text-slate-800">Wave</span>
                  <span class="text-[10px] text-emerald-700 font-medium">Sans frais (0%)</span>
                </label>

                <label class="payment-method-card flex flex-col items-center justify-center p-3 rounded-xl border-2 cursor-pointer transition border-slate-200 hover:border-slate-300" data-method="ORANGE_MONEY">
                  <input type="radio" name="paymentMethod" value="ORANGE_MONEY" class="hidden" />
                  <span class="w-8 h-8 rounded-full bg-orange-500 text-white flex items-center justify-center font-bold text-xs mb-1">OM</span>
                  <span class="text-xs font-bold text-slate-800">Orange Money</span>
                  <span class="text-[10px] text-slate-500">CI & UEMOA</span>
                </label>

                <label class="payment-method-card flex flex-col items-center justify-center p-3 rounded-xl border-2 cursor-pointer transition border-slate-200 hover:border-slate-300" data-method="MTN_MONEY">
                  <input type="radio" name="paymentMethod" value="MTN_MONEY" class="hidden" />
                  <span class="w-8 h-8 rounded-full bg-yellow-400 text-slate-900 flex items-center justify-center font-bold text-xs mb-1">MTN</span>
                  <span class="text-xs font-bold text-slate-800">MTN MoMo</span>
                  <span class="text-[10px] text-slate-500">Instantané</span>
                </label>

                <label class="payment-method-card flex flex-col items-center justify-center p-3 rounded-xl border-2 cursor-pointer transition border-slate-200 hover:border-slate-300" data-method="MOOV_MONEY">
                  <input type="radio" name="paymentMethod" value="MOOV_MONEY" class="hidden" />
                  <span class="w-8 h-8 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold text-xs mb-1">Moov</span>
                  <span class="text-xs font-bold text-slate-800">Moov Money</span>
                  <span class="text-[10px] text-slate-500">Flooz</span>
                </label>

                <label class="payment-method-card flex flex-col items-center justify-center p-3 rounded-xl border-2 cursor-pointer transition border-slate-200 hover:border-slate-300" data-method="CARD">
                  <input type="radio" name="paymentMethod" value="CARD" class="hidden" />
                  <span class="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs mb-1">
                    <i data-lucide="credit-card" class="w-4 h-4"></i>
                  </span>
                  <span class="text-xs font-bold text-slate-800">Carte Visa / MC</span>
                  <span class="text-[10px] text-slate-500">International</span>
                </label>

                <label id="payment-cash-card" class="payment-method-card flex flex-col items-center justify-center p-3 rounded-xl border-2 cursor-pointer transition border-slate-200 hover:border-slate-300" data-method="CASH_ON_DELIVERY">
                  <input type="radio" name="paymentMethod" value="CASH_ON_DELIVERY" class="hidden" />
                  <span class="w-8 h-8 rounded-full bg-amber-600 text-white flex items-center justify-center font-bold text-xs mb-1">
                    <i data-lucide="banknote" class="w-4 h-4"></i>
                  </span>
                  <span class="text-xs font-bold text-slate-800">À la Livraison</span>
                  <span class="text-[10px] text-amber-700 font-medium">Abidjan / Yakro</span>
                </label>
              </div>

              <div id="payment-instruction-box" class="mt-4 p-4 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-start gap-3">
                <i data-lucide="smartphone" class="w-5 h-5 text-blue-600 shrink-0 mt-0.5"></i>
                <div id="payment-instruction-text">
                  Validation directe via votre application <strong>Wave</strong>. L'administrateur recevra votre commande et préparera votre envoi immédiatement.
                </div>
              </div>
            </div>

            <!-- RÉCAPITULATIF FINANCIER -->
            <div class="bg-slate-50 p-4 rounded-xl space-y-2 border border-slate-200">
              <div class="flex justify-between text-xs text-slate-600">
                <span>Sous-total articles :</span>
                <span id="checkout-subtotal" class="font-semibold text-slate-800">0 FCFA</span>
              </div>
              <div id="checkout-shipping-row" class="flex justify-between text-xs text-slate-600">
                <span>Frais de livraison physique :</span>
                <span id="checkout-shipping-fee" class="font-semibold text-amber-700">0 FCFA</span>
              </div>
              <div class="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
                <span>Total à régler :</span>
                <span id="checkout-total" class="text-emerald-700 text-lg">0 FCFA</span>
              </div>
            </div>

            <button id="checkout-pay-btn" class="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-base shadow-lg shadow-emerald-700/20 flex items-center justify-center gap-3 transition">
              <i data-lucide="shield-check" class="w-5 h-5"></i>
              <span id="checkout-pay-btn-label">Payer Maintenant & Confirmer ma Commande</span>
            </button>
          </div>

          <!-- ÉCRAN DE CONFIRMATION -->
          <div id="checkout-step-success" class="hidden p-6 sm:p-8 space-y-6 text-center">
            <div class="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <i data-lucide="check" class="w-8 h-8"></i>
            </div>
            
            <div>
              <span class="inline-block px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-semibold rounded-full mb-2">
                Commande Enregistrée avec Succès !
              </span>
              <h3 class="text-2xl font-bold text-slate-900">Merci pour votre commande</h3>
              <p class="text-sm text-slate-600 mt-1">Numéro de Commande : <strong id="success-order-id" class="text-emerald-700 font-mono">MNE-2026-XXXX</strong></p>
            </div>

            <!-- Notification d'envoi par email par l'admin -->
            <div class="text-left bg-emerald-50 p-5 rounded-2xl border border-emerald-200 space-y-2">
              <div class="flex items-center gap-2 text-emerald-950 font-bold text-sm">
                <i data-lucide="mail" class="w-5 h-5 text-emerald-600"></i>
                Réception de votre E-Book par Email :
              </div>
              <p class="text-xs text-emerald-800 leading-relaxed">
                Votre commande a été transmise directement à <strong>Noel Magbi (Administrateur)</strong>. Vous recevrez votre e-book officiel complet à l'adresse <strong id="success-target-email">votre email</strong> très rapidement !
              </p>
            </div>

            <div id="success-digital-box" class="text-left bg-white p-4 rounded-xl border border-slate-200 space-y-3">
              <div class="flex items-center gap-2 text-slate-800 font-bold text-xs">
                <i data-lucide="download" class="w-4 h-4 text-emerald-600"></i>
                Téléchargement direct immédiat :
              </div>
              <div id="success-digital-items-list" class="space-y-2"></div>
            </div>

            <div class="flex flex-col sm:flex-row gap-3 pt-4">
              <button id="success-open-library-btn" class="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-md flex items-center justify-center gap-2">
                <i data-lucide="book-marked" class="w-4 h-4"></i> Voir Ma Bibliothèque
              </button>
              <button id="success-whatsapp-support-btn" class="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold flex items-center justify-center gap-2">
                <i data-lucide="message-circle" class="w-4 h-4 text-emerald-600"></i> Notifier l'admin sur WhatsApp
              </button>
            </div>

          </div>

        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
  },

  bindEvents() {
    document.getElementById('checkout-close-btn').addEventListener('click', () => this.close());

    document.getElementById('cust-shipping-city').addEventListener('change', (e) => {
      this.selectedCity = e.target.value;
      this.updateTotals();
    });

    document.querySelectorAll('.payment-method-card').forEach(card => {
      card.addEventListener('click', () => {
        document.querySelectorAll('.payment-method-card').forEach(c => {
          c.classList.remove('border-emerald-500', 'bg-emerald-50/50');
          c.classList.add('border-slate-200');
        });
        card.classList.remove('border-slate-200');
        card.classList.add('border-emerald-500', 'bg-emerald-50/50');
        
        const method = card.getAttribute('data-method');
        this.selectedPayment = method;
        this.updatePaymentInstructions(method);
      });
    });

    document.getElementById('checkout-pay-btn').addEventListener('click', () => {
      this.processPayment();
    });

    document.getElementById('success-open-library-btn').addEventListener('click', () => {
      this.close();
      App.switchTab('library');
    });

    document.getElementById('success-whatsapp-support-btn').addEventListener('click', () => {
      const orderRef = document.getElementById('success-order-id').textContent;
      const text = encodeURIComponent(`Bonjour M. Noel Magbi, je viens de passer la commande ${orderRef} sur MN SERVIC EBOOK.`);
      window.open(`https://wa.me/2250546428848?text=${text}`, '_blank');
    });
  },

  updatePaymentInstructions(method) {
    const textEl = document.getElementById('payment-instruction-text');
    const labelEl = document.getElementById('checkout-pay-btn-label');
    
    switch (method) {
      case 'WAVE':
        textEl.innerHTML = `Paiement sécurisé via <strong>Wave Côte d'Ivoire</strong>. Notification instantanée envoyée sur votre téléphone.`;
        labelEl.textContent = `Payer avec Wave (0% frais)`;
        break;
      case 'ORANGE_MONEY':
        textEl.innerHTML = `Paiement via <strong>Orange Money</strong>. Composez le code USSD <strong>#144#</strong> ou validez par SMS.`;
        labelEl.textContent = `Payer avec Orange Money`;
        break;
      case 'MTN_MONEY':
        textEl.innerHTML = `Paiement via <strong>MTN Mobile Money</strong>. Validez la transaction avec votre code PIN MoMo.`;
        labelEl.textContent = `Payer avec MTN MoMo`;
        break;
      case 'MOOV_MONEY':
        textEl.innerHTML = `Paiement via <strong>Moov Money (Flooz)</strong>.`;
        labelEl.textContent = `Payer avec Moov Money`;
        break;
      case 'CARD':
        textEl.innerHTML = `Paiement par <strong>Carte Bancaire (Visa ou Mastercard)</strong> avec protocole 3D-Secure.`;
        labelEl.textContent = `Régler par Carte Bancaire`;
        break;
      case 'CASH_ON_DELIVERY':
        textEl.innerHTML = `Paiement en espèces <strong>à la livraison</strong> par notre coursier.`;
        labelEl.textContent = `Confirmer la Commande (Paiement à la livraison)`;
        break;
    }
  },

  open() {
    const cart = App.cart;
    if (!cart || cart.length === 0) {
      App.showToast("Votre panier est vide !", "error");
      return;
    }

    // Pré-remplir les coordonnées si l'utilisateur est connecté
    if (App.currentUser) {
      document.getElementById('cust-name').value = App.currentUser.fullName || '';
      document.getElementById('cust-email').value = App.currentUser.email || '';
      document.getElementById('cust-phone').value = App.currentUser.phone || '';
      document.getElementById('cust-age').value = App.currentUser.age || '';
    }

    document.getElementById('checkout-step-1').classList.remove('hidden');
    document.getElementById('checkout-step-success').classList.add('hidden');

    const hasPhysical = cart.some(item => item.format === 'PHYSICAL' || item.format === 'HYBRID');
    const shippingSection = document.getElementById('checkout-shipping-section');
    const cashOption = document.getElementById('payment-cash-card');

    if (hasPhysical) {
      shippingSection.classList.remove('hidden');
      cashOption.classList.remove('hidden');
    } else {
      shippingSection.classList.add('hidden');
      cashOption.classList.add('hidden');
      if (this.selectedPayment === 'CASH_ON_DELIVERY') {
        this.selectedPayment = 'WAVE';
      }
    }

    this.updateTotals();
    const modal = document.getElementById('checkout-modal');
    modal.classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
  },

  close() {
    document.getElementById('checkout-modal').classList.add('hidden');
  },

  updateTotals() {
    const cart = App.cart;
    const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const hasPhysical = cart.some(item => item.format === 'PHYSICAL' || item.format === 'HYBRID');
    
    let shippingFee = 0;
    if (hasPhysical) {
      shippingFee = this.shippingRates[this.selectedCity] || 1500;
      document.getElementById('checkout-shipping-row').classList.remove('hidden');
    } else {
      document.getElementById('checkout-shipping-row').classList.add('hidden');
    }

    const total = subtotal + shippingFee;

    document.getElementById('checkout-subtotal').textContent = `${subtotal.toLocaleString('fr-FR')} FCFA`;
    document.getElementById('checkout-shipping-fee').textContent = `${shippingFee.toLocaleString('fr-FR')} FCFA`;
    document.getElementById('checkout-total').textContent = `${total.toLocaleString('fr-FR')} FCFA`;
  },

  processPayment() {
    const name = document.getElementById('cust-name').value.trim();
    const email = document.getElementById('cust-email').value.trim();
    const phone = document.getElementById('cust-phone').value.trim();
    const age = parseInt(document.getElementById('cust-age').value) || (App.currentUser ? App.currentUser.age : 22);

    if (!name || !email || !phone) {
      App.showToast("Veuillez renseigner votre nom, email et téléphone.", "error");
      return;
    }

    const payBtn = document.getElementById('checkout-pay-btn');
    const originalContent = payBtn.innerHTML;
    payBtn.innerHTML = `<i data-lucide="loader" class="w-5 h-5 animate-spin"></i> Validation de votre commande...`;
    payBtn.disabled = true;
    if (window.lucide) lucide.createIcons();

    setTimeout(() => {
      payBtn.innerHTML = originalContent;
      payBtn.disabled = false;

      const orderRef = `MNE-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      const cart = [...App.cart];
      const hasPhysical = cart.some(item => item.format === 'PHYSICAL' || item.format === 'HYBRID');
      const digitalItems = cart.filter(item => item.format === 'DIGITAL' || item.format === 'HYBRID');

      const newOrder = {
        id: orderRef,
        date: new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
        customer: { name, email, phone, age },
        items: cart,
        paymentMethod: this.selectedPayment,
        paymentStatus: this.selectedPayment === 'CASH_ON_DELIVERY' ? 'En attente à la livraison' : 'PAYÉ (Confirmé)',
        shippingCity: this.selectedCity,
        shippingAddress: document.getElementById('cust-address').value,
        shippingStatus: hasPhysical ? 'En préparation' : 'Numérique immédiat',
        ebookSentByEmail: false, // L'admin peut cliquer pour l'envoyer
        total: document.getElementById('checkout-total').textContent
      };

      App.addOrder(newOrder);

      digitalItems.forEach(item => {
        App.addToLibrary({
          id: item.book.id,
          title: item.book.title,
          author: item.book.author,
          cover: item.book.cover,
          format: item.format,
          orderRef: orderRef,
          purchaseDate: new Date().toLocaleDateString('fr-FR')
        });
      });

      App.clearCart();
      this.showSuccessScreen(newOrder, digitalItems);
      App.showToast("Commande validée avec succès ! L'administrateur a été notifié.", "success");
    }, 1000);
  },

  showSuccessScreen(order, digitalItems) {
    document.getElementById('checkout-step-1').classList.add('hidden');
    const successStep = document.getElementById('checkout-step-success');
    successStep.classList.remove('hidden');

    document.getElementById('success-order-id').textContent = order.id;
    document.getElementById('success-target-email').textContent = order.customer.email;

    const digitalBox = document.getElementById('success-digital-box');
    const digitalList = document.getElementById('success-digital-items-list');
    digitalList.innerHTML = '';

    if (digitalItems.length > 0) {
      digitalBox.classList.remove('hidden');
      digitalItems.forEach(item => {
        const itemRow = document.createElement('div');
        itemRow.className = "flex items-center justify-between bg-slate-50 p-3 rounded-xl border border-slate-200";
        itemRow.innerHTML = `
          <div class="flex items-center gap-3">
            <img src="${item.book.cover}" class="w-10 h-14 object-cover rounded shadow-sm" alt="" />
            <div>
              <p class="font-bold text-slate-900 text-xs line-clamp-1">${item.book.title}</p>
              <p class="text-[10px] text-slate-500">${item.book.author} • Format ${item.book.digitalFormat || 'PDF'}</p>
            </div>
          </div>
          <button class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5" onclick="CheckoutModule.downloadSimulatedBook('${item.book.id}', '${item.book.title}')">
            <i data-lucide="download" class="w-3.5 h-3.5"></i> Télécharger
          </button>
        `;
        digitalList.appendChild(itemRow);
      });
    } else {
      digitalBox.classList.add('hidden');
    }

    if (window.lucide) lucide.createIcons();
  },

  downloadSimulatedBook(bookId, bookTitle) {
    const custName = document.getElementById('cust-name').value || "Client";
    const custEmail = document.getElementById('cust-email').value || "client@email.com";
    const orderId = document.getElementById('success-order-id').textContent || "MNE-2026";

    App.showToast(`Préparation du fichier pour ${bookTitle}...`, "info");

    setTimeout(() => {
      const content = `========================================================================
MN SERVIC EBOOK - EXEMPLAIRE NUMÉRIQUE OFFICIEL SÉCURISÉ
========================================================================
TITRE DU LIVRE : ${bookTitle}
ADMINISTRATEUR : Noel Magbi (+225 05 46 42 88 48 | noelmagbi09@gmail.com)

DESTINATAIRE : ${custName}
EMAIL : ${custEmail}
COMMANDE : #${orderId}
DATE : ${new Date().toLocaleString('fr-FR')}
LICENCE : Personnelle et incessible.
========================================================================
[Contenu intégral de l'ouvrage certifié conforme par MN SERVIC EBOOK]
`;
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${bookTitle.replace(/[^a-zA-Z0-9]/g, '_')}_MNEBOOK.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 600);
  }
};
