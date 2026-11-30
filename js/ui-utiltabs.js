// ui-utiltabs.js v1 (Nov 27 2026) — Bills & Plans › Utilities split into tabs: บิล | กราฟ | Year-over-year | ทั้งหมด.
// Only shows/hides existing cards inside #bp-utilities (matched by heading). KPI boxes + Refresh row always stay visible.
// Remove this script tag → page returns to the original single long page.
(function () {
  var TABS = [['bills', 'บิล', 'fa-table-list', /All bills/], ['chart', 'กราฟ', 'fa-chart-line', /Monthly utilities|Seasonal average/],
    ['yoy', 'Year-over-year', 'fa-calendar-week', /Year-over-year/], ['all', 'ทั้งหมด', 'fa-layer-group', null]];
  var KEY = 'cm_util_tab';
  function cur() { try { return localStorage.getItem(KEY) || 'bills'; } catch (e) { return 'bills'; } }
  function pill(t, on) {
    return '<button data-ut="' + t[0] + '" onclick="utilTab(\'' + t[0] + '\')" style="font-size:11px;padding:4px 14px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') +
      ';background:' + (on ? 'color-mix(in srgb, var(--primary) 14%, transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + ';font-weight:' + (on ? 700 : 500) + '"><i class="fa-solid ' + t[2] + '" style="font-size:10px;margin-right:5px"></i>' + t[1] + '</button>';
  }
  function apply() {
    var p = document.getElementById('bp-utilities'); if (!p) return;
    var cards = [].slice.call(p.querySelectorAll('.card')).filter(function (c) { var h = c.querySelector('h2'); return h && TABS.some(function (t) { return t[3] && t[3].test(h.textContent); }); });
    if (!cards.length) return;
    var id = cur();
    var bar = document.getElementById('util-tabs');
    if (!bar || !p.contains(bar)) { bar = document.createElement('div'); bar.id = 'util-tabs'; bar.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 10px';
      cards[0].parentNode.insertBefore(bar, cards[0]); }
    var html = TABS.map(function (t) { return pill(t, t[0] === id); }).join('');
    if (bar._h !== html) { bar.innerHTML = html; bar._h = html; }
    var changed = false;
    cards.forEach(function (c) {
      var h = c.querySelector('h2').textContent, tab = null;
      TABS.forEach(function (t) { if (t[3] && t[3].test(h)) tab = t[0]; });
      var want = (id === 'all' || tab === id) ? '' : 'none';
      if (c.style.display !== want) { c.style.display = want; changed = true; }
    });
    // charts drawn while hidden get the wrong size → nudge Highcharts to reflow when they appear
    if (changed) setTimeout(function () { try { window.dispatchEvent(new Event('resize')); } catch (e) { } }, 30);
    // v4: charts may be drawn AFTER the tab switch (or while 0-width) → reflow every visible chart whose size is wrong
    try { (window.Highcharts && Highcharts.charts || []).forEach(function (ch) {
      if (!ch || !ch.renderTo || !ch.hasRendered || !ch.renderTo.isConnected || ch.renderTo.offsetParent === null) return;
      var w = ch.renderTo.clientWidth; if (w > 0 && Math.abs(w - ch.chartWidth) > 4) ch.reflow(); }); } catch (e) { }
  }
  setInterval(function () { try { (window.Highcharts && Highcharts.charts || []).forEach(function (ch) {
    if (!ch || !ch.renderTo || !ch.hasRendered || !ch.renderTo.isConnected || ch.renderTo.offsetParent === null) return;
    var w = ch.renderTo.clientWidth; if (w > 0 && Math.abs(w - ch.chartWidth) > 4) ch.reflow(); }); } catch (e) { } }, 500);
  window.utilTab = function (id) { try { localStorage.setItem(KEY, id); } catch (e) { } apply(); };
  // Nov 27 2026: thinner lines on Utilities charts (main 1.5px, avg/trend 1px, smaller markers)
  function thin() {
    if (!window.Highcharts || !Highcharts.charts) return;
    var p = document.getElementById('bp-utilities'); if (!p) return;
    Highcharts.charts.forEach(function (ch) {
      if (!ch || !ch.renderTo || !p.contains(ch.renderTo) || ch._thin) return;
      // Nov 28 2026 FIX: updating a chart that is hidden / mid-redraw crashed Highcharts ('stacks', 'enabled')
      // and broke other charts (calendar page). Only touch charts that are visible and fully built.
      if (!ch.renderTo.isConnected || ch.renderTo.offsetParent === null || !ch.series || !ch.hasRendered) return;
      ch._thin = 1;
      try { ch.series.forEach(function (s) {
        if (s.type === 'arearange' || s.type === 'areasplinerange' || s.type === 'column') return;
        var dash = s.options.dashStyle && s.options.dashStyle !== 'Solid';
        s.update({ lineWidth: dash ? 1 : 1.5, marker: { radius: 2.5 }, states: { hover: { lineWidth: dash ? 1.5 : 2 } } }, false);
      });
      ch.redraw(false); } catch (e) { }
    });
  }
  setInterval(function () { try { apply(); thin(); } catch (e) { console.warn('utiltabs', e); } }, 500);
  // Nov 27 2026: expanding a bill re-renders the whole page → charts flashed until the 500ms tick.
  // Re-apply the tab right away on any DOM change (MutationObserver runs before the browser paints).
  var _mo = null, _busy = false;
  setInterval(function () {
    var p = document.getElementById('bp-utilities'); if (!p || p._utMo) return; p._utMo = 1;
    _mo = new MutationObserver(function () { if (_busy) return; _busy = true; try { apply(); } catch (e) { } _busy = false; });
    _mo.observe(p, { childList: true, subtree: true });
    apply();
  }, 300);
})();
