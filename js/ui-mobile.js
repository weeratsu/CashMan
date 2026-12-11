/* ui-mobile.js v1 (Dec 1 2026) — mobile / responsive polish (≤768px). CSS + tiny JS, no logic change. Remove → old mobile look.
 *  • ☰ Menu button on the bottom bar → full grouped sidebar as a slide-in drawer (groups + sub-pages, like desktop)
 *  • Wide tables scroll sideways inside their card (no page-wide overflow); first column sticky
 *  • Pill rows (filters / sub-tabs) scroll sideways in one line instead of wrapping into tall blocks
 *  • Inline multi-column grids (KPI tiles, detail headers, popup forms) collapse to 2 / 1 columns
 *  • Popups: full-width bottom sheet, sticky Save/Cancel; inputs ≥16px (no iOS zoom), tap targets ≥36px
 *  • Icon-only row buttons always visible & bigger; Highcharts reflow on rotate
 */
(function () {
  var css = document.createElement('style'); css.id = 'cm-mobile-css';
  css.textContent = [
    '@media(max-width:768px){',
    'html,body{overflow-x:hidden}',
    '.main{padding:8px 8px 76px 8px}',
    /* tables */
    '.card{overflow-x:auto;-webkit-overflow-scrolling:touch}',
    '.card table{min-width:max-content}',
    '.card table td:first-child,.card table th:first-child{position:sticky;left:0;z-index:1;background:var(--bg2)}',
    '.card table th:first-child{background:var(--bg3)}',
    '.tbl td,.tbl th{padding:6px 6px;white-space:nowrap}',
    /* pill / filter rows → one scrollable line */
    '#inst-tabs,#util-tabs,#veh-tabs,#br-subtabs,#recur-tabs,.if-row,.brf-row,.idet-c,.idet-t,.vfc-p,#pv-pills{flex-wrap:nowrap!important;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;padding-bottom:2px}',
    '#inst-tabs::-webkit-scrollbar,#veh-tabs::-webkit-scrollbar,.if-row::-webkit-scrollbar,.brf-row::-webkit-scrollbar{display:none}',
    '#inst-tabs>*,#util-tabs>*,#veh-tabs>*,#br-subtabs>*,.if-row>*,.brf-row>*,.idet-c>*,.idet-t>*,.vfc-p>*{flex:0 0 auto!important;white-space:nowrap}',
    '.if-row .if-row,.brf-row>div{display:flex;flex-wrap:nowrap;gap:6px}',
    /* inline grids → fewer columns */
    '[style*="grid-template-columns:repeat(6"],[style*="grid-template-columns:repeat(5"],[style*="grid-template-columns:repeat(4"]{grid-template-columns:repeat(2,minmax(0,1fr))!important}',
    '[style*="min-width:240px"],[style*="min-width:120px"]{min-width:calc(50% - 8px)!important}',
    /* popups → bottom sheet */
    'div[style*="position:fixed;inset:0"]{align-items:flex-end!important;padding:0!important}',
    'div[style*="position:fixed;inset:0"]>div{width:100vw!important;max-width:100vw!important;max-height:88vh!important;border-radius:14px 14px 0 0!important;padding:14px 14px calc(14px + env(safe-area-inset-bottom))!important}',
    /* v2: keyboard open → sheet fits the VISIBLE area (dvh), all fixed popups (any style) scroll inside */
    'div[style*="position:fixed;inset:0"]>div{max-height:88dvh!important;overflow-y:auto!important}',
    '[style*="position:fixed"] input,[style*="position:fixed"] select,[style*="position:fixed"] textarea{font-size:16px!important}',
    /* v3: no overlap / crooked fields — every field fills its cell, same height, iOS date input tamed */
    '[style*="position:fixed"] label{min-width:0}',
    '[style*="position:fixed"] input:not([type=checkbox]):not([type=radio]),[style*="position:fixed"] select,[style*="position:fixed"] textarea{width:100%!important;max-width:100%!important;min-width:0!important;box-sizing:border-box!important;height:40px;margin:0!important}',
    '[style*="position:fixed"] textarea{height:auto}',
    'input[type=date],input[type=month],input[type=time]{-webkit-appearance:none;appearance:none;display:block;text-align:left;min-width:0!important;width:100%!important;line-height:38px}',
    'input[type=date]::-webkit-date-and-time-value{text-align:left;margin:0}',
    '[style*="display:grid"]>*,[style*="display:flex"]>*{min-width:0}',
    '[style*="justify-content:space-between"]{flex-wrap:wrap;gap:8px}',
    '[style*="justify-content:space-between"]>button{flex:1 1 40%}',
    '.card h2,.card>div:first-child[style*="display:flex"]{flex-wrap:wrap;gap:6px}',
    'div[style*="position:fixed;inset:0"]>div [style*="grid-template-columns:1fr 1fr"]{grid-template-columns:1fr!important}',
    'div[style*="position:fixed;inset:0"]>div>div:last-of-type[style*="justify-content:space-between"]{position:sticky;bottom:-14px;background:inherit;padding:8px 0}',
    /* inputs / buttons */
    'input,select,textarea,.inp,.sel{font-size:16px!important;min-height:38px}',
    'input[type=checkbox],input[type=radio]{min-height:0;width:20px;height:20px}',
    '.btn,button{min-height:36px}',
    'td button[title],td .fa-pen,td .fa-trash{font-size:15px!important}',
    'td button[title]{padding:6px 8px!important;opacity:1!important}',
    /* drawer */
    '#m-menu{display:flex!important}',
    'body.m-drawer .nav{top:0!important;bottom:0!important;height:auto!important;width:min(300px,84vw)!important;flex-direction:column!important;align-items:stretch!important;padding:10px 8px!important;border-right:1px solid var(--border);box-shadow:4px 0 24px rgba(0,0,0,.25)!important;overflow:hidden!important}',
    'body.m-drawer .nav-tabs{flex-direction:column!important;overflow-y:auto!important;overflow-x:hidden!important;height:auto!important;align-items:stretch!important}',
    'body.m-drawer .nav-tab{flex-direction:row!important;width:100%!important;height:auto!important;min-width:0!important;justify-content:flex-start!important;gap:10px!important;padding:10px 12px!important}',
    'body.m-drawer .nav-tab span{font-size:13px!important;max-width:none!important}',
    'body.m-drawer .nav-group,body.m-drawer .nav-subwrap,body.m-drawer .nav-brand{display:flex!important}',
    'body.m-drawer .nav-group{display:block!important}',
    'body.m-drawer .nav-sub{padding:8px 10px 8px 38px;font-size:12px}',
    'body.m-drawer .nav-right{flex-direction:column!important}',
    'body.m-drawer .theme-btn{flex-direction:row!important;height:auto!important}',
    'body.m-drawer .theme-btn span{font-size:12px!important}',
    '#m-shade{display:none}body.m-drawer #m-shade{display:block;position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:999}',
    'body.m-drawer #m-menu{display:none!important}',
    '}',
    '#m-menu{display:none}'
  ].join('\n');
  document.head.appendChild(css);

  function mob() { return window.matchMedia('(max-width:768px)').matches; }
  function close() { document.body.classList.remove('m-drawer'); }
  function setup() {
    var nav = document.querySelector('.nav'), tabs = document.getElementById('nav-tabs'); if (!nav || !tabs) return;
    if (!document.getElementById('m-menu')) {
      var b = document.createElement('button'); b.id = 'm-menu'; b.className = 'nav-tab'; b.title = 'เมนูทั้งหมด';
      b.style.cssText = 'flex:0 0 auto;flex-direction:column;justify-content:center;gap:2px;min-width:56px;height:48px;padding:4px 6px';
      b.innerHTML = '<i class="fa-solid fa-bars"></i><span>เมนู</span>';
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); document.body.classList.add('m-drawer'); });
      nav.insertBefore(b, tabs);
      var sh = document.createElement('div'); sh.id = 'm-shade'; sh.addEventListener('click', close); document.body.appendChild(sh);
      // choosing a page closes the drawer
      nav.addEventListener('click', function (e) { if (!document.body.classList.contains('m-drawer')) return;
        var t = e.target.closest('.nav-tab,.nav-sub'); if (t && t.id !== 'm-menu') setTimeout(close, 60); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    }
    if (!mob()) close();
  }
  // swipe-left on the drawer closes it
  var sx = null; document.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', function (e) { if (sx != null && document.body.classList.contains('m-drawer') && sx - e.changedTouches[0].clientX > 60) close(); sx = null; }, { passive: true });
  // rotate / resize → charts fit
  var rt = null; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { setup();
    try { (window.Highcharts && Highcharts.charts || []).forEach(function (c) { if (c && c.hasRendered && c.renderTo && c.renderTo.offsetParent) c.reflow(); }); } catch (e) { } }, 150); });
  setInterval(function () { try { setup(); } catch (e) { } }, 800);
  // v4 (Dec 11 2026): ONE sub-menu bar on mobile, built from the sidebar sub-items (single source of truth).
  // The old per-page .sub-tabs bars missed every add-on page (Insurance Payments, Card Data Guide, Leave Balance…) → hidden on mobile.
  var mcss = document.createElement('style');
  mcss.textContent = '@media(max-width:768px){.sub-tabs{display:none!important}#m-subbar{display:flex;gap:6px;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;padding:2px 0 8px;margin:0 0 6px;position:sticky;top:0;z-index:50;background:var(--bg)}' +
    '#m-subbar::-webkit-scrollbar{display:none}#m-subbar button{flex:0 0 auto;white-space:nowrap;padding:7px 14px;border:1px solid var(--border);border-radius:999px;font-size:12px;background:var(--bg2);color:var(--text2);cursor:pointer;font-family:var(--font)}' +
    '#m-subbar button.on{background:var(--primary);color:#fff;border-color:var(--primary);font-weight:600}}#m-subbar{display:none}';
  document.head.appendChild(mcss);
  function subbar() {
    if (!mob()) return; var main = document.querySelector('.main'); if (!main) return;
    var t = document.querySelector('.nav-tab.active'), id = t && t.dataset.tab;
    var w = id && document.querySelector('.nav-subwrap[data-parent="' + id + '"]');
    var subs = w ? [].slice.call(w.querySelectorAll('.nav-sub')).filter(function (s) { return s.style.display !== 'none'; }) : [];
    var bar = document.getElementById('m-subbar');
    if (!bar) { bar = document.createElement('div'); bar.id = 'm-subbar'; main.insertBefore(bar, main.firstChild);
      bar.addEventListener('click', function (e) { var b = e.target.closest('button[data-i]'); if (!b || !bar._subs) return; var s = bar._subs[+b.dataset.i]; if (s) s.click();
        setTimeout(function () { b.scrollIntoView({ inline: 'center', block: 'nearest' }); }, 50); }); }
    if (bar.parentNode !== main || main.firstChild !== bar) main.insertBefore(bar, main.firstChild);
    var h = subs.map(function (s, i) { return '<button data-i="' + i + '" class="' + (s.classList.contains('active') ? 'on' : '') + '">' + (s.textContent || '').trim() + '</button>'; }).join('');
    bar._subs = subs; bar.style.display = subs.length > 1 ? '' : 'none';
    if (bar._h !== h) { bar.innerHTML = h; bar._h = h; var on = bar.querySelector('.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' }); }
  }
  setInterval(function () { try { subbar(); } catch (e) { } }, 400);
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.nav-tab,.nav-sub')) setTimeout(function () { try { subbar(); } catch (er) { } }, 60); }, true);
})();
