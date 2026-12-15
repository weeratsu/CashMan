/* ui-ownerfix.js v1 (Dec 14 2026) — after adding/removing an Owner in Setup, re-render the tables that hold
 * OWN BY dropdowns (the Edit popups copy their fields from those table rows, so they showed the old list). */
(function () {
  function rr() { ['renderInstallments', 'renderPlanned', 'renderYearly', 'renderMonthly'].forEach(function (f) { try { if (typeof window[f] === 'function') window[f](); } catch (e) { } }); }
  function boot() { if (typeof window.renderOwners !== 'function') return setTimeout(boot, 300);
    var R = window.renderOwners; window.renderOwners = function () { var o = R.apply(this, arguments); if (window._ownBoot) setTimeout(rr, 0); return o; };
    setTimeout(function () { window._ownBoot = 1; }, 3000); }
  boot();
})();
