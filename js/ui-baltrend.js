// ui-baltrend.js v4 (Nov 23 2026) — Balance Trend: Bank › Account › Pocket filter (typeable, by id)
// + pills to show/hide Trend and Average lines (with labels). Wraps renderBalances() and redraws #bal-trend.
//   Bank / Account / All → D.balance_log (THB) · Pocket → D.pocket_log {acct_id, pocket_id}
(function () {
  var F = { bank: '', acct: '', pocket: '', trend: false, avg: false };
  try { var s = JSON.parse(localStorage.getItem('cm_baltrend_f') || '{}'); for (var k in F) if (s[k] != null) F[k] = s[k]; } catch (e) { }
  function saveF() { try { localStorage.setItem('cm_baltrend_f', JSON.stringify(F)); } catch (e) { } }
  function E(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function bn(id) { return (typeof bankName === 'function' ? bankName(id) : id) || id || '—'; }
  function acc() { return (D.accounts || []).filter(function (a) { return a && a.id; }); }
  function rate(cur, d) { if (!cur || cur === 'THB') return 1; try { return (typeof fxRate === 'function' && fxRate(cur, d)) || 0; } catch (e) { return 0; } }
  function isLoan(a) { try { return typeof acctIsLoan === 'function' && acctIsLoan(a); } catch (e) { return false; } }
  function cmp(a, b) { return String(a || '').localeCompare(String(b || ''), undefined, { sensitivity: 'base' }); }
  function fm(v) { return (typeof fmt === 'function') ? fmt(v) : (+v).toFixed(2); }

  function seriesAcct(ids) {
    var log = (D.balance_log || []).filter(function (l) { return ids.indexOf(l.acct) >= 0; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var dates = []; log.forEach(function (l) { if (dates.indexOf(l.date) < 0) dates.push(l.date); });
    var last = {}, out = [];
    dates.forEach(function (d) {
      log.filter(function (l) { return l.date === d; }).forEach(function (l) { last[l.acct] = l; });
      var as = 0, li = 0;
      Object.keys(last).forEach(function (k) { var a = acc().find(function (x) { return x.id === k; }); if (!a) return;
        var v = (+last[k].balance) * (rate(last[k].cur || a.currency, d) || last[k].rate || 1); if (isLoan(a)) li += Math.abs(v); else as += v; });
      out.push({ date: d, assets: as, debt: li, net: as - li });
    });
    return out;
  }
  function seriesPocket(aid, pid) {
    var a = acc().find(function (x) { return x.id === aid; }) || {}, p = (a.pockets || []).find(function (x) { return x.id === pid; }) || {};
    var cur = p.currency || a.currency || 'THB';
    var log = (D.pocket_log || []).filter(function (l) { var la = l.acct_id || l.acct, lp = l.pocket_id || l.pocket; return la === aid && lp === pid; })
      .sort(function (x, y) { return (x.date + (x.ts || '')) < (y.date + (y.ts || '')) ? -1 : 1; });
    var by = {}; log.forEach(function (l) { by[l.date] = l; });
    return Object.keys(by).sort().map(function (d) { var v = (+by[d].balance) * (rate(cur, d) || 1); return { date: d, assets: v, debt: 0, net: v }; });
  }
  function draw() {
    var el = document.getElementById('bal-trend'); if (!el || !window.Highcharts) return;
    var A = acc(), ser, pocket = !!(F.pocket && F.acct);
    if (pocket) ser = seriesPocket(F.acct, F.pocket);
    else if (F.acct) ser = seriesAcct([F.acct]);
    else if (F.bank) ser = seriesAcct(A.filter(function (a) { return a.bank === F.bank; }).map(function (a) { return a.id; }));
    else ser = seriesAcct(A.map(function (a) { return a.id; }));
    if (!ser.length) { el.innerHTML = '<div style="text-align:center;color:var(--text3);font-size:11px;padding:60px 0">ยังไม่มีประวัติยอดสำหรับตัวเลือกนี้' + (pocket ? '<br>(ประวัติ pocket เริ่มเก็บตั้งแต่ 10/11/2026)' : '') + '</div>'; return; }
    var hasDebt = ser.some(function (s) { return s.debt > 0; });
    var key = hasDebt ? 'net' : 'assets';   // Trend / Average follow the main line
    var pts = ser.map(function (s) { return [Date.parse(s.date), Math.round(s[key] * 100) / 100]; });
    var S = [{ name: pocket ? 'Balance' : 'Assets', type: 'area', color: '#22c55e', fillOpacity: .15, data: ser.map(function (s) { return [Date.parse(s.date), Math.round(s.assets * 100) / 100]; }) }];
    if (hasDebt) S.push({ name: 'Debt', type: 'line', color: '#ef4444', data: ser.map(function (s) { return [Date.parse(s.date), Math.round(s.debt * 100) / 100]; }) },
      { name: 'Net', type: 'line', color: '#3b82f6', lineWidth: 3, data: ser.map(function (s) { return [Date.parse(s.date), Math.round(s.net * 100) / 100]; }) });
    var avg = pts.reduce(function (t, p) { return t + p[1]; }, 0) / pts.length, plotLines = [];
    if (F.avg) plotLines.push({ value: avg, color: '#8b5cf6', dashStyle: 'Dash', width: 2, zIndex: 5,
      // Nov 23 2026: Average label right + BELOW its line; Trend label sits at the LEFT end above → never overlap
      label: { text: 'Average ฿' + fm(avg), align: 'right', x: -4, y: 14, style: { color: '#8b5cf6', fontSize: '10px', fontWeight: '700' } } });
    if (F.trend && pts.length > 1) {   // least-squares line
      var n = pts.length, x0 = pts[0][0], sx = 0, sy = 0, sxy = 0, sxx = 0;
      pts.forEach(function (p) { var x = (p[0] - x0) / 864e5; sx += x; sy += p[1]; sxy += x * p[1]; sxx += x * x; });
      var m = (n * sxx - sx * sx) ? (n * sxy - sx * sy) / (n * sxx - sx * sx) : 0, b = (sy - m * sx) / n;
      var tl = [pts[0][0], pts[n - 1][0]].map(function (t) { return [t, Math.round((b + m * (t - x0) / 864e5) * 100) / 100]; });
      var perMo = m * 30;
      S.push({ name: 'Trend', type: 'line', color: '#f59e0b', dashStyle: 'ShortDash', lineWidth: 2, marker: { enabled: false }, enableMouseTracking: false, data: tl,
        dataLabels: { enabled: true, allowOverlap: true, formatter: function () { return this.point.index === 1 ? 'Trend ' + (perMo >= 0 ? '+' : '−') + '฿' + fm(Math.abs(perMo)) + '/เดือน' : ''; },
          style: { color: '#b45309', fontSize: '10px', fontWeight: '700', textOutline: 'none' }, align: 'right', x: -4, verticalAlign: 'bottom', y: (F.avg && tl[1][1] < avg) ? 22 : -4 } });
      // Nov 23 2026: both labels on the right; the higher line's label goes ABOVE its line, the lower one BELOW
      if (F.avg && plotLines[0]) plotLines[0].label.y = (tl[1][1] < avg) ? -4 : 14;
    }
    Highcharts.chart('bal-trend', { chart: { backgroundColor: 'transparent' }, credits: { enabled: false }, accessibility: { enabled: false }, title: { text: null },
      xAxis: { type: 'datetime' }, yAxis: { title: { text: '฿' }, plotLines: plotLines }, tooltip: { shared: true, valueDecimals: 2, valuePrefix: '฿' }, series: S });
  }
  // typeable filter: <input list> + datalist; label → id (same style as Account Summary's bank box)
  function box(k, ph, cur, opts) {
    var c = opts.find(function (x) { return x.id === cur; });
    return '<input list="bt-dl-' + k + '" class="inp" autocomplete="off" placeholder="' + ph + '" style="font-size:11px;width:' + (k === 'acct' ? 190 : 140) + 'px;padding:4px 7px" value="' + E(c ? c.n : '') + '"' +
      ' onfocus="this.dataset.prev=this.value;this.value=\'\'" onblur="var t=this;setTimeout(function(){if(!t.value&&t.dataset.prev)t.value=t.dataset.prev},150)"' +
      ' oninput="btPick(\'' + k + '\',this.value)" onkeydown="if(event.key===\'Enter\'&&!this.value)btF(\'' + k + '\',\'\')">' +
      '<datalist id="bt-dl-' + k + '"><option value="' + ph + '"></option>' + opts.map(function (x) { return '<option value="' + E(x.n) + '"></option>'; }).join('') + '</datalist>';
  }
  var _opts = {};
  function pill(on, txt, js, col) {
    return '<button onclick="' + js + '" style="font-size:11px;padding:3px 11px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? col : 'var(--border)') +
      ';background:' + (on ? 'color-mix(in srgb, ' + col + ' 14%, transparent)' : 'transparent') + ';color:' + (on ? col : 'var(--text3)') + ';font-weight:' + (on ? 700 : 500) + '">' + txt + '</button>';
  }
  function bar() {
    var el = document.getElementById('bal-trend'); if (!el) return;
    var h2 = el.parentNode.querySelector('h2'); if (!h2) return;
    var A = acc(), seen = {}, banks = [];
    A.forEach(function (a) { if (a.bank && !seen[a.bank]) { seen[a.bank] = 1; banks.push({ id: a.bank, n: bn(a.bank) }); } });
    banks.sort(function (x, y) { return cmp(x.n, y.n); });
    if (F.bank && !banks.some(function (b) { return b.id === F.bank; })) F.bank = '';
    var accs = A.filter(function (a) { return !F.bank || a.bank === F.bank; }).map(function (a) { return { id: a.id, n: bn(a.bank) + ' · ' + (a.name || ''), b: a.bank }; })
      .sort(function (x, y) { return cmp(x.n, y.n); });
    if (F.acct && !accs.some(function (a) { return a.id === F.acct; })) { F.acct = ''; F.pocket = ''; }
    var ca = A.find(function (a) { return a.id === F.acct; });
    var pks = ((ca && ca.pockets) || []).filter(function (p) { return p && p.id; }).map(function (p) { return { id: p.id, n: p.name || '' }; }).sort(function (x, y) { return cmp(x.n, y.n); });
    if (F.pocket && !pks.some(function (p) { return p.id === F.pocket; })) F.pocket = '';
    _opts = { bank: banks, acct: accs, pocket: pks };
    var html = '<span style="display:inline-flex;gap:5px">' + pill(F.trend, '📈 Trend', "btF('trend')", '#f59e0b') + pill(F.avg, '➖ Average', "btF('avg')", '#8b5cf6') + '</span>' +
      box('bank', 'ทุกธนาคาร', F.bank, banks) + box('acct', 'ทุกบัญชี', F.acct, accs) + (pks.length ? box('pocket', 'ทั้งบัญชี', F.pocket, pks) : '') +
      ((F.bank || F.acct) ? '<button class="btn btn-ghost" style="font-size:11px;padding:3px 8px" onclick="btF(\'clear\')">✕ ล้าง</button>' : '');
    var w = el.parentNode.querySelector('#bt-bar');
    if (!w) {
      var head = document.createElement('div'); head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px';
      h2.parentNode.insertBefore(head, h2); h2.style.margin = '0'; head.appendChild(h2);
      w = document.createElement('div'); w.id = 'bt-bar'; w.style.cssText = 'display:flex;gap:6px;align-items:center;flex-wrap:wrap'; head.appendChild(w);
    }
    if (w._h !== html && !w.contains(document.activeElement)) { w.innerHTML = html; w._h = html; }
  }
  window.btPick = function (k, txt) {
    var L = _opts[k] || [], hit = L.find(function (x) { return x.n === txt; });
    if (hit) btF(k, hit.id); else if (/^ทุก|^ทั้ง/.test(txt)) btF(k, '');
  };
  window.btF = function (k, v) {
    if (k === 'clear') { F.bank = F.acct = F.pocket = ''; }
    else if (k === 'trend' || k === 'avg') { F[k] = !F[k]; }
    else if (k === 'bank') { F.bank = v; F.acct = ''; F.pocket = ''; }
    else if (k === 'acct') { F.acct = v; F.pocket = ''; var a = acc().find(function (x) { return x.id === v; }); if (a && a.bank) F.bank = a.bank; }
    else F.pocket = v;
    saveF(); var w = document.getElementById('bt-bar'); if (w) w._h = '';
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (typeof renderBalances === 'function') renderBalances();
  };
  function hook() {
    var o = window.renderBalances; if (typeof o !== 'function' || o._bt) return;
    var w = function () { var r = o.apply(this, arguments); try { bar(); draw(); } catch (e) { console.warn('baltrend', e); } return r; };
    w._bt = 1; window.renderBalances = w; try { renderBalances = w; } catch (e) { }
  }
  setInterval(function () { try { hook(); var el = document.getElementById('bal-trend'); if (el && !document.getElementById('bt-bar')) { bar(); draw(); } } catch (e) { console.warn('baltrend', e); } }, 500);
})();
