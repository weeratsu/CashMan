// ui-tablesort.js v1 (Nov 27 2026) — click a header to sort, for every table (pages + popups) that has no sort of its own.
// 1st click ▲ asc · 2nd ▼ desc · 3rd = original order. Numbers (฿, commas, −), dates dd/mm/yyyy and text sort by value.
// Skipped: tables whose headers already have onclick (own sort), grouped headers (rowspan/colspan, e.g. Period View),
// tables with < 3 rows. Expandable detail rows (*-detail) stay under their main row. tfoot (totals) stays at the bottom.
(function () {
  if (window.__tableSort) return; window.__tableSort = true;
  var st = document.createElement('style');
  st.textContent = 'th.tsrt{cursor:pointer;user-select:none}th.tsrt:hover{color:var(--primary)}th .tsa{font-size:8px;margin-left:3px;color:var(--primary)}';
  document.head.appendChild(st);
  function val(td) {
    if (!td) return { n: null, t: '' };
    var t = (td.textContent || '').trim(), f = td.querySelector('input:not([type=checkbox]),select');
    if (f) t = f.tagName === 'SELECT' ? ((f.options[f.selectedIndex] || {}).text || '') : (f.value || t);
    var d = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(t); if (d) return { n: +new Date(+d[3], d[2] - 1, +d[1]), t: t };
    var c = t.replace(/[฿$,\s]|THB|USD/g, '').replace(/[−–]/g, '-'), m = /^[+-]?\d+(\.\d+)?%?$/.test(c) ? parseFloat(c) : null;
    return { n: (m === null || isNaN(m)) ? null : m, t: t.toLowerCase() };
  }
  function isDetail(tr) { return /(^|\s)[\w-]+-detail(\s|$)/.test(tr.className || ''); }
  function eligible(tbl) {
    if (tbl._tsrt === 0) return false;
    var h = tbl.tHead; if (!h || h.rows.length !== 1) return false;
    var ths = [].slice.call(h.rows[0].cells);
    if (ths.some(function (th) { return th.hasAttribute('onclick') || th.colSpan > 1 || th.rowSpan > 1; })) return false;
    var tb = tbl.tBodies[0]; return !!(tb && tb.rows.length >= 3);
  }
  function setup(tbl) {
    if (tbl._tsrt) return; if (!eligible(tbl)) { tbl._tsrt = 0; return; } tbl._tsrt = 1;
    [].slice.call(tbl.tHead.rows[0].cells).forEach(function (th, ci) {
      if (!(th.textContent || '').trim()) return; th.classList.add('tsrt'); th.title = th.title || 'คลิกเพื่อเรียง';
      th.addEventListener('click', function () {
        var tb = tbl.tBodies[0]; if (!tb) return;
        if (!tb._orig) { tb._orig = [].slice.call(tb.rows); }
        var dir = tbl._sc === ci ? (tbl._sd === 1 ? -1 : tbl._sd === -1 ? 0 : 1) : 1; tbl._sc = ci; tbl._sd = dir;
        [].slice.call(tbl.tHead.querySelectorAll('.tsa')).forEach(function (x) { x.remove(); });
        if (dir) th.insertAdjacentHTML('beforeend', '<span class="tsa">' + (dir > 0 ? '▲' : '▼') + '</span>');
        var groups = [], cur = null;
        (dir ? [].slice.call(tb.rows) : tb._orig).forEach(function (r) { if (isDetail(r) && cur) cur.push(r); else { cur = [r]; groups.push(cur); } });
        if (dir) groups.sort(function (a, b) { var x = val(a[0].cells[ci]), y = val(b[0].cells[ci]);
          if (x.n !== null && y.n !== null) return (x.n - y.n) * dir; if (x.n !== null) return -1; if (y.n !== null) return 1;
          return x.t.localeCompare(y.t, 'th', { numeric: true }) * dir; });
        groups.forEach(function (g) { g.forEach(function (r) { tb.appendChild(r); }); });
      });
    });
  }
  // tables re-render often → re-scan; a fresh table element gets set up again
  setInterval(function () { try { [].slice.call(document.querySelectorAll('table')).forEach(setup); } catch (e) { console.warn('tablesort', e); } }, 700);
})();
