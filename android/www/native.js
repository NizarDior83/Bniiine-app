/* ==========================================================================
   BNIINE ANDROID — Capacitor bridge
   Wires the shared game.js to native Android APIs: haptics, splash, back
   button, wake lock, status bar, screen orientation.
   Loaded AFTER game.js so it patches into modules the game already exposes.
   ========================================================================== */

(async function () {
  'use strict';

  // Capacitor is injected by @capacitor/core when the WebView starts. If we're
  // running in a plain browser (dev preview), Capacitor won't be defined and
  // we just no-op everything — the game still runs with its web fallbacks.
  const cap = (typeof window !== 'undefined' && window.Capacitor) || null;
  const isNative = !!(cap && cap.isNativePlatform && cap.isNativePlatform());

  if (!isNative) {
    console.info('[native] Not running on native Android; skipping Capacitor bridge.');
    return;
  }

  // --- Lazy-import Capacitor plugins so a missing plugin doesn't blow up boot
  async function load(mod) {
    try { return await import(mod); } catch (e) { console.warn('[native] plugin missing:', mod, e); return null; }
  }

  const [
    Haptics,
    App,
    KeepAwake,
    SplashScreen,
    StatusBar,
    ScreenOrientation,
  ] = await Promise.all([
    load('@capacitor/haptics'),
    load('@capacitor/app'),
    load('@capacitor-community/keep-awake'),
    load('@capacitor/splash-screen'),
    load('@capacitor/status-bar'),
    load('@capacitor/screen-orientation'),
  ]);

  // --- Splash: hide as soon as the game's own HTML splash starts
  try {
    await SplashScreen?.SplashScreen.hide({ fadeOutDuration: 250 });
  } catch (_) {}

  // --- Status bar: warm-brown, matches the game palette
  try {
    await StatusBar?.StatusBar.setStyle({ style: 'DARK' });
    await StatusBar?.StatusBar.setBackgroundColor({ color: '#2B1810' });
    await StatusBar?.StatusBar.setOverlaysWebView({ overlay: false });
  } catch (_) {}

  // --- Force portrait so the whole UI stays in one layout
  try {
    await ScreenOrientation?.ScreenOrientation.lock({ orientation: 'portrait' });
  } catch (_) {}

  // --- Keep screen on while the game is focused so nobody times out mid-merge
  try {
    await KeepAwake?.KeepAwake.keepAwake();
  } catch (_) {}

  // --- Native haptics: patch the game's Haptics wrapper (defined in game.js)
  // so tap / merge / legendary all go through native taptic engines.
  if (Haptics?.Haptics && window.__bniine_haptics_ready === undefined) {
    const H = Haptics.Haptics;
    const Style = Haptics.ImpactStyle || { Light: 'LIGHT', Medium: 'MEDIUM', Heavy: 'HEAVY' };
    const NotificationType = Haptics.NotificationType || { Success: 'SUCCESS', Warning: 'WARNING', Error: 'ERROR' };

    // Wrap navigator.vibrate so the existing game code (which calls it) is
    // automatically routed through native haptics without touching game.js.
    const originalVibrate = navigator.vibrate?.bind(navigator);
    navigator.vibrate = (pattern) => {
      try {
        if (!Array.isArray(pattern)) pattern = [pattern];
        const total = pattern.reduce((a, b, i) => (i % 2 === 0 ? a + b : a), 0);
        if (total > 60) H.impact({ style: Style.Heavy });
        else if (total > 20) H.impact({ style: Style.Medium });
        else H.impact({ style: Style.Light });
      } catch (_) { if (originalVibrate) originalVibrate(pattern); }
      return true;
    };

    // Expose a stronger celebration for level-ups and legendary discoveries
    window.__bniine_native_haptics = {
      levelUp:   () => { try { H.notification({ type: NotificationType.Success }); } catch (_) {} },
      legendary: () => { try { H.notification({ type: NotificationType.Success }); H.impact({ style: Style.Heavy }); } catch (_) {} },
      error:     () => { try { H.notification({ type: NotificationType.Error }); } catch (_) {} },
    };
    window.__bniine_haptics_ready = true;
  }

  // --- Android hardware back button: close open modals first, then confirm exit
  App?.App.addListener('backButton', ({ canGoBack }) => {
    // Priority order: any open modal → close it. Otherwise a double-tap-to-exit.
    const openModal = document.querySelector('.modal.is-open');
    if (openModal) {
      const closeBtn = openModal.querySelector('.modal__close');
      if (closeBtn) { closeBtn.click(); return; }
      openModal.classList.remove('is-open');
      openModal.setAttribute('aria-hidden', 'true');
      return;
    }
    const openTutorial = document.querySelector('.tutorial.is-open');
    if (openTutorial) {
      document.getElementById('tutorialSkip')?.click();
      return;
    }
    // No modal open — ask to exit
    if (window.__bniine_back_pressed_at && Date.now() - window.__bniine_back_pressed_at < 2000) {
      App.App.exitApp();
    } else {
      window.__bniine_back_pressed_at = Date.now();
      showExitToast();
    }
  });

  function showExitToast() {
    const t = document.createElement('div');
    t.className = 'toast toast--info';
    t.style.pointerEvents = 'none';
    t.innerHTML = '<span>Press back again to exit</span>';
    (document.getElementById('toasts') || document.body).appendChild(t);
    setTimeout(() => t.remove(), 1800);
  }

  // --- Release wake lock when the app is backgrounded, restore on resume
  App?.App.addListener('appStateChange', async (state) => {
    try {
      if (state.isActive) {
        await KeepAwake?.KeepAwake.keepAwake();
      } else {
        await KeepAwake?.KeepAwake.allowSleep();
      }
    } catch (_) {}
  });

  console.info('[native] Bniine native bridge ready.');
})();

/* ==========================================================================
   MOBILE UI: convert the inline Souk Orders panel into a modal.
   Runs on ALL platforms (native + dev-browser preview) so the Android WebView
   and the local `python -m http.server` preview look the same.
   ========================================================================== */
(function setupOrdersModal() {
  'use strict';
  const boot = () => {
    const stalls = document.querySelector('.stalls');
    const hudActions = document.querySelector('.hud__actions');
    if (!stalls || !hudActions || document.getElementById('ordersBtn')) return;

    // 1. Build the modal shell and move the stalls into it (keeps IDs, so
    //    game.js still finds #orders, #freeCrateBtn, #challengeCard, etc.).
    const modal = document.createElement('div');
    modal.className = 'modal modal--orders';
    modal.id = 'ordersModal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-labelledby', 'ordersModalTitle');
    modal.setAttribute('aria-hidden', 'true');
    modal.innerHTML = `
      <div class="modal__panel modal__panel--orders">
        <button class="modal__close" id="ordersModalClose" type="button" aria-label="Close">
          <svg viewBox="0 0 24 24"><use href="#i-close"/></svg>
        </button>
        <h2 id="ordersModalTitle" class="modal__title">Souk Orders</h2>
        <p class="modal__lede">Serve the customers waiting at your stall.</p>
      </div>
    `;
    document.body.appendChild(modal);
    const panel = modal.querySelector('.modal__panel--orders');
    // Remove the redundant title inside the moved stalls, then append everything else.
    const stallsTitle = stalls.querySelector('.stalls__title');
    if (stallsTitle) stallsTitle.remove();
    stalls.classList.add('stalls--in-modal');
    panel.appendChild(stalls);

    // 2. Add a "Souk Orders" button in the HUD, before the Spice Crate button.
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn--icon btn--orders';
    btn.id = 'ordersBtn';
    btn.setAttribute('aria-label', 'Souk Orders');
    btn.innerHTML = `
      <svg viewBox="0 0 64 64"><use href="#i-tea"/></svg>
      <span class="btn__badge" id="ordersBadge" aria-hidden="true">0</span>
    `;
    const crateBtn = document.getElementById('crateBtn');
    if (crateBtn) hudActions.insertBefore(btn, crateBtn); else hudActions.appendChild(btn);

    // 3. Wire open/close.
    const open = () => {
      modal.classList.add('is-open');
      modal.setAttribute('aria-hidden', 'false');
    };
    const close = () => {
      modal.classList.remove('is-open');
      modal.setAttribute('aria-hidden', 'true');
    };
    btn.addEventListener('click', open);
    modal.querySelector('#ordersModalClose').addEventListener('click', close);
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

    // Auto-close when the player picks an order (they need the board back).
    document.getElementById('orders')?.addEventListener('click', (e) => {
      if (e.target.closest('.order')) close();
    });

    // 4. Live badge: pending order count + free-crate indicator.
    const badge = document.getElementById('ordersBadge');
    const refreshBadge = () => {
      const ordersEl = document.getElementById('orders');
      const count = ordersEl ? ordersEl.querySelectorAll('.order:not(.is-done)').length : 0;
      const freeReady = !document.getElementById('freeCrateBtn')?.disabled;
      badge.textContent = String(count);
      btn.classList.toggle('has-free-crate', freeReady);
      badge.style.display = count > 0 ? '' : 'none';
    };
    window.__bniine_orders_updated = refreshBadge;
    // First paint (game.js may not have called renderOrders yet — retry once).
    refreshBadge();
    setTimeout(refreshBadge, 400);
    setInterval(refreshBadge, 3000);   // catches the free-crate cooldown ticking down
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
