/* ui-mnav.js v1 (Dec 21 2026) — full version on a phone (≤768px): no bottom bar, side menu only.
 * • the bottom .nav bar is hidden; a small floating ☰ button (top-left) opens the side drawer (ui-mobile.js m-drawer)
 * • the drawer scrolls on its own (was overflow:hidden → items low in the list could not be reached), page behind it doesn't scroll
 * CSS + tiny JS, separate add-on. */
(function () {
  var st = document.createElement('style'); st.id = 'cm-mnav';
  st.textContent = '@media(max-width:768px){' +
    'body:not(.m-drawer) .nav{display:none!important}' +
    '.main{padding-bottom:16px!important}' +
    'body.m-drawer .nav{display:flex!important;position:fixed!important;left:0;top:0!important;bottom:0!important;height:100dvh!important;max-height:100dvh!important;overflow-y:auto!important;overflow-x:hidden!important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;z-index:1000!important;padding-bottom:calc(16px + env(safe-area-inset-bottom))!important}' +
    'body.m-drawer .nav-tabs{overflow:visible!important;flex:0 0 auto!important;max-height:none!important}' +
    'body.m-drawer{overflow:hidden!important;touch-action:none}body.m-drawer .nav{touch-action:pan-y}' +
    '#m-fab-menu{position:fixed;left:10px;top:calc(10px + env(safe-area-inset-top));z-index:998;width:42px;height:42px;border-radius:12px;border:1px solid var(--border,#e3e6ee);background:var(--bg2,#fff);color:var(--text,#1a1d27);box-shadow:0 2px 10px rgba(0,0,0,.15);font-size:18px;display:flex;align-items:center;justify-content:center}' +
    'body.m-drawer #m-fab-menu{display:none}' +
    '.main>.card:first-child,.main>div:first-child{margin-top:44px}' +
    '}#m-fab-menu{display:none}@media(max-width:768px){#m-fab-menu{display:flex}}';
  (document.head || document.documentElement).appendChild(st);
  function boot() { if (!document.body) return setTimeout(boot, 100);
    if (!document.getElementById('m-fab-menu')) { var b = document.createElement('button'); b.id = 'm-fab-menu'; b.title = 'Menu'; b.innerHTML = '<i class="fa-solid fa-bars"></i>';
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var m = document.getElementById('m-menu'); if (m) m.click(); else document.body.classList.add('m-drawer');
        var n = document.querySelector('.nav'); if (n) { var a = n.querySelector('.nav-tab.active,.nav-sub.active'); if (a && a.scrollIntoView) setTimeout(function () { a.scrollIntoView({ block: 'center' }); }, 50); } });
      document.body.appendChild(b); } }
  boot();
})();
