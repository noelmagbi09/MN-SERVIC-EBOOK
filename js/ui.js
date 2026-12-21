/* ==========================================================================
   MN SERVIC EBOOK - COUCHE D'INTERFACE ACCESSIBLE
   Gestion centralisée des modales : Échap, clic sur l'arrière-plan,
   piège de focus, restitution du focus, verrouillage du défilement,
   annonces lecteurs d'écran.
   ========================================================================== */
(function (root) {
  'use strict';

  const FOCUSABLE = [
    'a[href]', 'button:not([disabled])', 'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])', 'textarea:not([disabled])', '[tabindex]:not([tabindex="-1"])'
  ].join(', ');

  const registry = new Map();
  let lastFocusedElement = null;
  let observer = null;
  let liveRegion = null;

  function isVisible(element) {
    if (!element) return false;
    return !element.classList.contains('hidden') && element.getAttribute('aria-hidden') !== 'true';
  }

  function focusableIn(container) {
    return Array.from(container.querySelectorAll(FOCUSABLE))
      .filter((element) => element.offsetParent !== null || element.getClientRects().length > 0);
  }

  function syncBodyScroll() {
    const anyOpen = Array.from(registry.entries()).some(([id]) => {
      const element = document.getElementById(id);
      return element && !element.classList.contains('hidden');
    });
    document.body.classList.toggle('overflow-hidden', anyOpen);
  }

  function onKeydown(event) {
    if (event.key !== 'Escape') {
      if (event.key === 'Tab') trapTab(event);
      return;
    }
    const openIds = Array.from(registry.keys()).filter((id) => {
      const element = document.getElementById(id);
      return element && !element.classList.contains('hidden');
    });
    if (!openIds.length) return;

    // On ferme la modale la plus « haute » dans l'ordre d'ouverture.
    const topId = openIds[openIds.length - 1];
    const config = registry.get(topId);
    event.preventDefault();
    if (config && typeof config.onClose === 'function') config.onClose();
  }

  function trapTab(event) {
    const openIds = Array.from(registry.keys()).filter((id) => {
      const element = document.getElementById(id);
      return element && !element.classList.contains('hidden');
    });
    if (!openIds.length) return;

    const container = document.getElementById(openIds[openIds.length - 1]);
    const focusables = focusableIn(container);
    if (!focusables.length) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;

    if (!container.contains(active)) {
      event.preventDefault();
      first.focus();
      return;
    }
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function applyState(id, open) {
    const element = document.getElementById(id);
    if (!element) return;
    element.setAttribute('aria-hidden', open ? 'false' : 'true');
    element.setAttribute('role', element.getAttribute('role') || 'dialog');
    element.setAttribute('aria-modal', 'true');
    if (open) {
      lastFocusedElement = document.activeElement;
      const config = registry.get(id) || {};
      requestAnimationFrame(() => {
        const target = config.initialFocus && document.querySelector(config.initialFocus);
        const focusables = focusableIn(element);
        const fallback = element.querySelector('[autofocus]') || focusables[0];
        (target || fallback || element).focus({ preventScroll: true });
        if (target || fallback) return;
        element.setAttribute('tabindex', '-1');
        element.focus({ preventScroll: true });
      });
    } else if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
      lastFocusedElement.focus({ preventScroll: true });
      lastFocusedElement = null;
    }
    syncBodyScroll();
  }

  function registerModal(id, config = {}) {
    const element = document.getElementById(id);
    if (!element) return;
    registry.set(id, config);
    applyState(id, !element.classList.contains('hidden'));

    if (observer) observer.observe(element, { attributes: true, attributeFilter: ['class'] });

    if (config.backdrop) {
      const backdrop = typeof config.backdrop === 'string' ? document.querySelector(config.backdrop) : null;
      if (backdrop && !backdrop.dataset.a11yBound) {
        backdrop.dataset.a11yBound = 'true';
        backdrop.addEventListener('click', () => {
          if (typeof config.onClose === 'function') config.onClose();
        });
      }
    }
  }

  function init() {
    liveRegion = document.getElementById('a11y-live');
    if (!observer && typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
          const element = mutation.target;
          if (!element || !element.id) return;
          const open = !element.classList.contains('hidden');
          applyState(element.id, open);
        });
      });
    }
    document.addEventListener('keydown', onKeydown);
  }

  function announce(message, priority = 'polite') {
    if (!liveRegion) return;
    liveRegion.setAttribute('aria-live', priority === 'assertive' ? 'assertive' : 'polite');
    liveRegion.textContent = '';
    setTimeout(() => {
      liveRegion.textContent = message;
    }, 30);
  }

  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return parts.slice(0, 2).map((part) => part[0].toUpperCase()).join('');
  }

  root.UI = Object.freeze({
    init,
    registerModal,
    announce,
    initials,
    isOpen: (id) => {
      const element = document.getElementById(id);
      return Boolean(element && !element.classList.contains('hidden'));
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
