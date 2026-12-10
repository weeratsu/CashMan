/* ui-fxwm.js v1 (Dec 8 2026) — Accounts & Wealth › FX Rates: pull USD→THB rates from WealthMan (read-only).
 * Source: WealthMan Google Sheet API (action:'get') → D.FX rows {date, rate} (USD per THB, same as LegacyMan reads).
 * Config: window.WM_SHEET from ../WealthMan/js/config-sheet.js (loaded locally) or localStorage 'cm_wm_cfg' {endpoint, token}.
 * Merge into D.fx_log: per date+cur — manual rows in CashMan always win; WealthMan rows are tagged src:'wm' and refreshed.
 * Button "⇩ ดึงจาก WealthMan" next to "Add FX Rate" + auto pull once a day when the FX page is opened.
 */
(function () {
  var DAYK = 'cm_fxwm_day';
  // Dec 10 2026: same as IPF — remember WealthMan connection in D.ext_cfg so phone / GitHub Pages can pull too
  function cfg() { var c = window.WM_SHEET;
    if (c && c.endpoint) { try { if (window.D) { D.ext_cfg = D.ext_cfg || {}; if (!D.ext_cfg.wm || D.ext_cfg.wm.endpoint !== c.endpoint || D.ext_cfg.wm.token !== c.token) { D.ext_cfg.wm = { endpoint: c.endpoint, token: c.token }; saveD(); } } } catch (e) { } return c; }
    if (window.D && D.ext_cfg && D.ext_cfg.wm && D.ext_cfg.wm.endpoint) return D.ext_cfg.wm;
    try { return JSON.parse(localStorage.getItem('cm_wm_cfg') || 'null'); } catch (e) { return null; } }
  // try to load WealthMan's local config (works when both apps sit side by side in G:\My Drive\Develop)
  if (!window.WM_SHEET) { var s = document.createElement('script'); s.src = '../WealthMan/js/config-sheet.js'; s.onerror = function () { }; document.head.appendChild(s); }
  function iso(d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); if (m) return m[0]; var x = new Date(d); return isNaN(x) ? '' : x.toISOString().slice(0, 10); }
  window.fxPullWM = async function (quiet) {
    var c = cfg(); if (!c || !c.endpoint) { if (!quiet) alert('ยังไม่ได้ตั้งค่า WealthMan Sheet\n(ต้องมี WealthMan/js/config-sheet.js ข้าง ๆ CashMan)'); return; }
    try {
      var r = await fetch(c.endpoint, { method: 'POST', body: JSON.stringify({ token: c.token, action: 'get' }) }), j = await r.json();
      if (!j || j.ok === false) throw new Error((j && j.error) || 'API error');
      var rows = ((j.data || {}).FX || []).map(function (x) { return { date: iso(x.date), cur: String(x.cur || x.currency || 'USD').toUpperCase(), rate: +x.rate || +x.thb || 0 }; })
        .filter(function (x) { return x.date && x.rate > 0; });
      if (!Array.isArray(D.fx_log)) D.fx_log = [];
      var add = 0, upd = 0;
      rows.forEach(function (x) {
        var ex = D.fx_log.find(function (f) { return f.date === x.date && String(f.cur).toUpperCase() === x.cur; });
        if (ex) { if (ex.src === 'wm' && Math.abs((+ex.rate || 0) - x.rate) > 1e-6) { ex.rate = x.rate; upd++; } return; }   // manual wins
        D.fx_log.push({ id: 'fx' + Date.now().toString(36) + add, date: x.date, cur: x.cur, rate: Math.round(x.rate * 10000) / 10000, src: 'wm' }); add++;
      });
      // currency master: latest rate follows the newest log row
      (D.currencies || []).forEach(function (cu) { var L = D.fx_log.filter(function (f) { return String(f.cur).toUpperCase() === String(cu.code).toUpperCase(); }).sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0];
        if (L) cu.rate = +L.rate; });
      try { localStorage.setItem(DAYK, new Date().toISOString().slice(0, 10)); } catch (e) { }
      try { saveD(); } catch (e) { } try { if (typeof renderCurrencyFx === 'function') renderCurrencyFx(); } catch (e) { }
      if (!quiet || add || upd) { if (typeof toast === 'function') toast('⇩ WealthMan: +' + add + ' ใหม่' + (upd ? ' · อัปเดต ' + upd : '')); }
    } catch (e) { console.warn('fxPullWM', e); if (!quiet) alert('ดึงจาก WealthMan ไม่ได้: ' + (e && e.message || e)); }
  };
  setInterval(function () { try {
    // v2 (Dec 8 2026): dashed Average line (with value label) for each currency on the FX history chart
    (window.Highcharts && Highcharts.charts || []).forEach(function (ch) {
      if (!ch || !ch.hasRendered || ch._fxAvg || !ch.renderTo || !ch.renderTo.isConnected) return;
      var card = ch.renderTo.closest('.card'); if (!card || !/FX Rates/.test((card.querySelector('h2') || {}).textContent || '')) return;
      ch._fxAvg = 1;
      ch.series.slice().forEach(function (s) { if (s.options._avg) return;
        var pts = (s.options.data || []).map(function (p) { return Array.isArray(p) ? p : (p && typeof p === 'object' ? [p.x, p.y] : [null, p]); }).filter(function (p) { return p[1] != null && !isNaN(p[1]); });
        if (pts.length < 2) return; var a = pts.reduce(function (t, p) { return t + +p[1]; }, 0) / pts.length, xs = pts.map(function (p) { return p[0]; });
        var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
        ch.addSeries({ _avg: 1, name: s.name + ' avg', type: 'line', color: s.color, dashStyle: 'Dash', lineWidth: 1, marker: { enabled: false }, enableMouseTracking: false, showInLegend: false,
          data: [[x0, a], { x: x1, y: a, dataLabels: { enabled: true, format: 'avg ' + a.toFixed(2), align: 'right', y: -6, style: { fontSize: '9px', color: s.color, textOutline: 'none' } } }] }, false); });
      ch.redraw(false);
    });
    var btn = [].slice.call(document.querySelectorAll('button')).find(function (b) { return /Add FX Rate/.test(b.textContent) && b.offsetParent !== null; }); if (!btn) return;
    if (!btn.parentNode.querySelector('.fxwm-b')) { var b = document.createElement('button'); b.className = 'btn btn-ghost fxwm-b'; b.style.cssText = 'font-size:11px;margin-right:6px';
      b.title = 'ดึงเรท USD จาก WealthMan (ไม่ทับที่กรอกเอง)'; b.innerHTML = '<i class="fa-solid fa-cloud-arrow-down"></i> ดึงจาก WealthMan'; b.onclick = function () { window.fxPullWM(false); };
      btn.parentNode.insertBefore(b, btn); }
    // tag WealthMan rows in the history table
    var t = btn.closest('.card') && btn.closest('.card').querySelector('table'); if (t && D.fx_log) [].slice.call(t.querySelectorAll('tbody tr')).forEach(function (tr) {
      if (tr._fxwm) return; var c = tr.cells; if (!c || c.length < 3) return; var d = (c[0].textContent || '').trim().split('/').reverse().join('-'), cur = (c[1].textContent || '').trim();
      var f = D.fx_log.find(function (x) { return x.date === d && x.cur === cur; }); tr._fxwm = 1;
      if (f && f.src === 'wm') c[1].insertAdjacentHTML('beforeend', ' <span style="font-size:9px;padding:1px 6px;border-radius:999px;border:1px solid var(--border);color:var(--text3)">WealthMan</span>'); });
    var day = ''; try { day = localStorage.getItem(DAYK) || ''; } catch (e) { }
    if (day !== new Date().toISOString().slice(0, 10) && cfg()) window.fxPullWM(true);
  } catch (e) { } }, 1000);
})();
