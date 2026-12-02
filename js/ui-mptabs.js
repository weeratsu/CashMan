/* ui-mptabs.js v1 (Dec 2 2026) — Monthly Planning split into sub-tabs: แผนรายเดือน | สรุปตามกลุ่ม | วิเคราะห์ | ทั้งหมด
 * NO-FLICKER design: renderMonthlyPlan() is wrapped; right after it builds the page (same task, before the browser paints)
 * each block is tagged data-mps="plan|sum|ana|all". A CSS rule keyed on #pt-monthly-plan[data-mpt] hides other tabs —
 * no JS show/hide after paint, so nothing blinks. Late-inserted nodes (search boxes) are tagged by a MutationObserver
 * (runs before paint) from the block they sit next to. Charts reflow when their tab opens.
 * Self-test in console: mpTabsTest()
 */
(function () {
  var KEY = 'cm_mp_tab', TABS = [['plan', 'แผนรายเดือน', 'fa-list-check'], ['sum', 'สรุปตามกลุ่ม', 'fa-layer-group'], ['ana', 'วิเคราะห์', 'fa-chart-pie'], ['all', 'ทั้งหมด', 'fa-table-list']];
  function cur() { try { var t = localStorage.getItem(KEY); return TABS.some(function (x) { return x[0] === t; }) ? t : 'plan'; } catch (e) { return 'plan'; } }
  var css = document.createElement('style');
  css.textContent =
    TABS.slice(0, 3).map(function (t) { return '#pt-monthly-plan[data-mpt="' + t[0] + '"] [data-mps]:not([data-mps="' + t[0] + '"]):not([data-mps="all"]){display:none!important}'; }).join('') +
    '#pt-monthly-plan:not([data-mpt="all"]) .mp-c1>:not([data-mps]){display:none!important}' +
    // first open: keep the page invisible until it's tagged (failsafe below shows it after 2s anyway)
    '#pt-monthly-plan:not([data-mpt])>*{visibility:hidden}' +
    '#mp-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px}#mp-tabs button{font-size:11px;padding:4px 14px;border-radius:999px;cursor:pointer;border:1px solid var(--border);background:transparent;color:var(--text);font-weight:500}' +
    '#mp-tabs button.on{border-color:var(--primary);background:color-mix(in srgb,var(--primary) 14%,transparent);color:var(--primary);font-weight:700}';
  document.head.appendChild(css);

  function bar(host) {
    var b = host.querySelector('#mp-tabs');
    if (!b) { b = document.createElement('div'); b.id = 'mp-tabs'; b.setAttribute('data-mps', 'all');
      b.innerHTML = TABS.map(function (t) { return '<button data-t="' + t[0] + '"><i class="fa-solid ' + t[2] + '" style="font-size:10px;margin-right:5px"></i>' + t[1] + '</button>'; }).join('');
      b.addEventListener('click', function (e) { var x = e.target.closest('button[data-t]'); if (x) window.mpTab(x.dataset.t); }); }
    [].slice.call(b.children).forEach(function (x) { x.classList.toggle('on', x.dataset.t === cur()); });
    return b;
  }
  function tagLate(c1) { // untagged child → copy tag from next (or previous) tagged sibling
    [].slice.call(c1.children).forEach(function (n) { if (n.hasAttribute('data-mps')) return;
      var s = n.nextElementSibling; while (s && !s.hasAttribute('data-mps')) s = s.nextElementSibling;
      var p = n.previousElementSibling; while (p && !p.hasAttribute('data-mps')) p = p.previousElementSibling;
      n.setAttribute('data-mps', (s && s.getAttribute('data-mps')) || (p && p.getAttribute('data-mps')) || 'plan'); });
  }
  function tag() {
    var host = document.getElementById('pt-monthly-plan'); if (!host) return;
    host.setAttribute('data-mpt', cur());
    var cards = [].slice.call(host.children).filter(function (c) { return c.classList.contains('card'); }); if (!cards.length) return;
    var c1 = cards[0]; c1.classList.add('mp-c1');
    var kids = [].slice.call(c1.children), mIdx = kids.findIndex(function (n) { return n.querySelector && n.querySelector('#mp-month'); });
    kids.forEach(function (n, i) {
      if (i < 2 || n.id === 'mp-tabs') n.setAttribute('data-mps', 'all');           // title + description
      else if (mIdx < 0 || i < mIdx) n.setAttribute('data-mps', 'sum');           // Summary (group by …)
      else n.setAttribute('data-mps', 'plan');                                    // month · KPIs · tools · filters · table
    });
    cards.slice(1).forEach(function (c) { c.setAttribute('data-mps', 'ana'); });  // analysis charts
    var b = bar(host); if (kids[1] && b.previousElementSibling !== kids[1]) c1.insertBefore(b, kids[2] || null);
    if (!c1._mpMo) { c1._mpMo = new MutationObserver(function () { tagLate(c1); }); c1._mpMo.observe(c1, { childList: true }); }
    tagLate(c1);
  }
  function reflow() { setTimeout(function () { try { (window.Highcharts && Highcharts.charts || []).forEach(function (ch) {
    if (ch && ch.hasRendered && ch.renderTo && ch.renderTo.isConnected && ch.renderTo.offsetParent && /^mp-chart/.test(ch.renderTo.id || (ch.renderTo.parentNode || {}).id || '')) ch.reflow(); }); } catch (e) { } }, 20); }
  window.mpTab = function (t) { try { localStorage.setItem(KEY, t); } catch (e) { } tag(); reflow(); };
  // wrap the renderer (synchronous tagging = no flash)
  function wrap() {
    var f = window.renderMonthlyPlan; if (typeof f !== 'function' || f._mpTabs) return !!(f && f._mpTabs);
    var w = function () { var r = f.apply(this, arguments); try { tag(); reflow(); } catch (e) { console.warn('mptabs', e); } return r; };
    w._mpTabs = true; window.renderMonthlyPlan = w; return true;
  }
  if (!wrap()) { var iv = setInterval(function () { if (wrap()) clearInterval(iv); }, 100); }
  // safety net: if the page was built before the wrap, tag once it exists
  var k = 0, iv2 = setInterval(function () { var h = document.getElementById('pt-monthly-plan'); if (h && h.querySelector('.card') && !h.querySelector('#mp-tabs')) tag(); if (++k > 100) clearInterval(iv2); }, 150);
  setTimeout(function () { var h = document.getElementById('pt-monthly-plan'); if (h && !h.hasAttribute('data-mpt')) h.setAttribute('data-mpt', 'all'); }, 2000);
  // any other code that rebuilds the page → re-tag before paint
  var iv3 = setInterval(function () { var h = document.getElementById('pt-monthly-plan'); if (!h || h._mpHo) return; h._mpHo = 1;
    new MutationObserver(function () { if (h.querySelector('.card') && !h.querySelector('#mp-tabs')) { try { tag(); } catch (e) { } } }).observe(h, { childList: true }); clearInterval(iv3); }, 150);

  window.mpTabsTest = function () {
    var h = document.getElementById('pt-monthly-plan'), out = {}, keep = cur();
    if (!h || !h.querySelector('.card')) return 'เปิดหน้า Monthly Planning ก่อน';
    TABS.forEach(function (t) { window.mpTab(t[0]);
      var vis = function (sel) { var e = h.querySelector(sel); return !!(e && e.offsetParent !== null); };
      out[t[1]] = { tabBar: vis('#mp-tabs'), summary: !!(h.querySelector('[data-mps="sum"]') && h.querySelector('[data-mps="sum"]').offsetParent), planTable: vis('[data-mps="plan"] table, .mp-c1 > [data-mps="plan"] .tbl'),
        addItem: [].slice.call(h.querySelectorAll('button')).some(function (b) { return /Add Item/.test(b.textContent) && b.offsetParent; }), charts: vis('#mp-chart-account') }; });
    window.mpTab(keep); console.table(out); return out;
  };
})();
