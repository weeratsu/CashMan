// ui-perf.js v2 (Dec 1 2026) — global performance guard for the many add-on pollers (setInterval-based UI patches).
// Load FIRST (before other js/ui-*.js). It wraps window.setInterval so that every polling callback:
//   1) does nothing while the browser tab is hidden (document.hidden),
//   2) does nothing while the user is typing in an input/textarea/select (avoids redraw-while-typing jank),
//   3) is never run more often than every 250 ms (fast 100–150 ms pollers are slowed down).
// Timers created with a number delay ≥ 2000 ms or by libraries (Highcharts etc. use setTimeout) are untouched.
// Remove this script → original behaviour.
(function () {
  var _si = window.setInterval;
  function busy() {
    if (document.hidden) return true;
    var a = document.activeElement;
    if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT') && a.type !== 'checkbox' && a.type !== 'radio' && a.type !== 'button') return true;
    // v2 (Dec 8 2026): a popup/overlay is open → background pages don't need redrawing (was causing lag in popups)
    return !!document.querySelector('body > div[style*="position: fixed"][style*="inset: 0"], body > div[style*="position:fixed"][style*="inset:0"], .modal-overlay.show, .modal.show');
  }
  window.setInterval = function (fn, ms) {
    if (typeof fn !== 'function' || !(+ms < 2000)) return _si.apply(window, arguments);
    var d = Math.max(250, +ms || 0), args = [].slice.call(arguments, 2);
    return _si.call(window, function () { if (busy()) return; fn.apply(this, args); }, d);
  };
  // when the tab becomes visible again, nudge once so pollers catch up immediately
  document.addEventListener('visibilitychange', function () { if (!document.hidden) try { window.dispatchEvent(new Event('cm-wake')); } catch (e) { } });
})();
