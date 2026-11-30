// ui-navgroup.js v1 (Nov 23 2026) — sidebar regrouped (menu only; pages/data unchanged).
// Moves existing buttons (+ their sub-menus) into new groups. Shortcuts:
//   Monthly Planning (top-level)  → clicks the original Payroll & Tax › Monthly Planning sub
//   Setup › Card Data (raw)       → clicks the original Credit Cards › Card Data (raw) sub
// Remove this script tag → original menu.
(function () {
  var GROUPS = [
    ['Overview', ['dashboard', 'billreminder', 'todos']],
    ['Money In & Out', ['bills', 'creditcards', '#mplan']],
    ['Wealth & Future', ['accounts', 'assets', 'retirement']],
    ['Life', ['vehicles', 'wishlist']],
    ['Insights', ['timeline', 'periodview', 'analysis']],
    ['Tax & Income', ['paytax']],
    ['Configuration', ['setup', 'help']]
  ];
  var done = false, tries = 0;
  function sub(tab, s) { return document.querySelector('.nav-sub[data-tab="' + tab + '"][data-sub="' + s + '"]:not(.ng-x)'); }
  function mk() {
    // Monthly Planning shortcut
    if (!document.getElementById('ng-mplan')) {
      var o = sub('paytax', 'monthly-plan'); if (!o) return false;
      var b = document.createElement('button'); b.className = 'nav-tab'; b.id = 'ng-mplan'; b.title = 'Monthly Planning';
      b.innerHTML = '<i class="fa-solid fa-wallet"></i><span>Monthly Planning</span>';
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var x = sub('paytax', 'monthly-plan');
        var t = document.querySelector('.nav-tab[data-tab="paytax"]'); if (t) t.click(); setTimeout(function () { if (x) x.click(); mark(); }, 30); });
      document.getElementById('nav-tabs').appendChild(b);
      o.style.display = 'none';
    }
    // Card Data (raw) → under Setup
    var sw = document.querySelector('.nav-subwrap[data-parent="setup"]'), cd = sub('creditcards', 'ccdata');
    if (sw && cd && !document.getElementById('ng-ccdata')) {
      var c = document.createElement('button'); c.className = 'nav-sub ng-x'; c.id = 'ng-ccdata'; c.innerHTML = '<span>Card Data (raw)</span>';
      c.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var t = document.querySelector('.nav-tab[data-tab="creditcards"]'); if (t) t.click();
        setTimeout(function () { var x = sub('creditcards', 'ccdata'); if (x) x.click(); }, 30); }, true);
      sw.appendChild(c); cd.style.display = 'none';
    }
    return true;
  }
  function mark() { // highlight the Monthly Planning shortcut when that page is showing
    var cdb = document.getElementById('ng-ccdata'); if (cdb && cdb.style.display === 'none') cdb.style.display = ''; // Setup sub-nav may hide it
    if (cdb && cdb.parentNode && cdb.nextSibling) cdb.parentNode.appendChild(cdb); // keep it last under Setup
    var b = document.getElementById('ng-mplan'), x = sub('paytax', 'monthly-plan'); if (!b || !x) return;
    var on = x.classList.contains('active') && document.querySelector('.nav-tab[data-tab="paytax"].active');
    b.classList.toggle('active', !!on);
    var p = document.querySelector('.nav-tab[data-tab="paytax"]'); if (p && on) p.classList.remove('active');
  }
  function build() {
    var nav = document.getElementById('nav-tabs'); if (!nav) return;
    if (!document.querySelector('.nav-tab[data-tab="vehicles"]') && tries < 20) return; // wait for Vehicles menu (injected)
    if (!mk()) return;
    var parts = [];
    GROUPS.forEach(function (g) {
      var h = document.createElement('div'); h.className = 'nav-group'; h.textContent = g[0]; parts.push(h);
      g[1].forEach(function (id) {
        var t = id === '#mplan' ? document.getElementById('ng-mplan') : document.querySelector('.nav-tab[data-tab="' + id + '"]');
        if (!t) return; parts.push(t);
        var w = document.querySelector('.nav-subwrap[data-parent="' + id + '"]'); if (w) parts.push(w);
      });
    });
    // anything not placed (future menus) keeps going at the end, before Configuration
    var placed = parts.slice();
    [].slice.call(nav.children).forEach(function (c) { if (c.classList.contains('nav-group')) c.remove(); });
    [].slice.call(nav.children).forEach(function (c) { if (placed.indexOf(c) < 0) { var cfg = parts.findIndex(function (p) { return p.className === 'nav-group' && p.textContent === 'Configuration'; }); parts.splice(cfg, 0, c); } });
    parts.forEach(function (p) { nav.appendChild(p); });
    done = true;
  }
  // Nov 29 2026: hide the menu until it is regrouped (no jump on refresh); failsafe shows it after 3s.
  var hs = document.createElement('style'); hs.id = 'ng-hide'; hs.textContent = '#nav-tabs{visibility:hidden}';
  (document.head || document.documentElement).appendChild(hs);
  function show() { var s = document.getElementById('ng-hide'); if (s) s.remove(); }
  setTimeout(show, 3000);
  var iv = setInterval(function () { try { tries++; if (!done) { build(); if (done) show(); } else if (tries % 6 === 0) { mk(); mark(); } } catch (e) { console.warn('navgroup', e); show(); } }, 50);
  var tries0 = 0; tries = 0;
})();
