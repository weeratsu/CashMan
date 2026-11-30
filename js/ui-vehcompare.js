/* ui-vehcompare.js v1 (Nov 29 2026) — Vehicles: compare fuel economy across ALL vehicles (reads v.fuel_log via window.vfStats).
 * Card at the bottom of the Vehicles page: table (fills, km driven, liters, ฿ total, km/L, ฿/km, ฿/month) — best km/L 🏆
 * + Highcharts line: km/L per year per vehicle (full-tank → full-tank segments). Display only.
 */
(function () {
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function N(n, d) { return (+n || 0).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function sorted(v) { return (v.fuel_log || []).slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)) || (+a.odo || 0) - (+b.odo || 0); }); }
  function calc(v) { // per vehicle: totals + km/L by year (segment counted in the year of the closing fill)
    var L = sorted(v), lf = null, acc = 0, km = 0, lit = 0, by = {};
    L.forEach(function (r) { if (lf) acc += +r.liters || 0;
      if (r.full && +r.odo > 0) { if (lf && acc > 0 && +r.odo > +lf.odo) { var d = +r.odo - +lf.odo, y = String(r.date).slice(0, 4);
        km += d; lit += acc; by[y] = by[y] || [0, 0]; by[y][0] += d; by[y][1] += acc; } lf = r; acc = 0; } });
    var o = L.filter(function (r) { return +r.odo > 0; }), dist = o.length > 1 ? +o[o.length - 1].odo - +o[0].odo : 0;
    var spent = L.slice(1).reduce(function (a, r) { return a + (+r.amount || 0); }, 0), tot = L.reduce(function (a, r) { return a + (+r.amount || 0); }, 0);
    var months = L.length > 1 ? Math.max(1, (new Date(L[L.length - 1].date) - new Date(L[0].date)) / (864e5 * 30.44)) : 1;
    return { n: L.length, from: L[0] && L[0].date, to: L[L.length - 1] && L[L.length - 1].date, dist: dist, lit: L.reduce(function (a, r) { return a + (+r.liters || 0); }, 0), tot: tot,
      kml: lit > 0 ? km / lit : 0, bpk: dist > 0 ? spent / dist : 0, pm: tot / months, by: by };
  }
  function sig() { return JSON.stringify((D.vehicles || []).map(function (v) { return [v.id, v.name, (v.fuel_log || []).length]; })); }
  function card() {
    var V = (D.vehicles || []).filter(function (v) { return (v.fuel_log || []).length; }).map(function (v) { return { v: v, s: calc(v) }; });
    if (!V.length) return '';
    var best = V.reduce(function (a, b) { return b.s.kml > a.s.kml ? b : a; });
    var th = 'padding:5px 8px;font-size:10px;color:var(--text3);text-align:right;white-space:nowrap', td = 'padding:5px 8px;text-align:right;white-space:nowrap';
    var rows = V.map(function (x) { var s = x.s, b = x === best && V.length > 1;
      return '<tr style="border-top:1px solid var(--border)"><td style="padding:5px 8px"><b>' + E(x.v.name || x.v.plate) + '</b>' + (b ? ' 🏆' : '') + '<div style="font-size:9px;color:var(--text3)">' + E(s.from || '') + ' → ' + E(s.to || '') + '</div></td>' +
        '<td style="' + td + '">' + s.n + '</td><td style="' + td + '">' + N(s.dist) + '</td><td style="' + td + '">' + N(s.lit, 1) + '</td><td style="' + td + '">฿' + N(s.tot) + '</td>' +
        '<td style="' + td + ';font-weight:700;color:' + (b ? 'var(--success,#16a34a)' : 'inherit') + '">' + (s.kml ? N(s.kml, 2) : '—') + '</td><td style="' + td + '">' + (s.bpk ? '฿' + N(s.bpk, 2) : '—') + '</td><td style="' + td + '">฿' + N(s.pm) + '</td></tr>'; }).join('');
    return '<div class="card" id="vc-card" style="margin-top:12px"><h2 style="margin:0 0 8px"><i class="fa-solid fa-scale-balanced"></i> เทียบอัตราสิ้นเปลือง (ทุกคัน)</h2>' +
      '<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:11px"><thead><tr><th style="' + th + ';text-align:left">รถ</th><th style="' + th + '">เติม (ครั้ง)</th><th style="' + th + '">ระยะทาง (กม.)</th><th style="' + th + '">ลิตร</th><th style="' + th + '">ค่าน้ำมันรวม</th><th style="' + th + '">กม./ลิตร</th><th style="' + th + '">฿/กม.</th><th style="' + th + '">เฉลี่ย/เดือน</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div id="vc-chart" style="height:260px;margin-top:10px"></div><div style="font-size:9px;color:var(--text3)">กม./ลิตร คิดจากช่วงเติมเต็มถัง → เต็มถัง · ฿/กม. = ค่าน้ำมันหลังการเติมครั้งแรก ÷ ระยะทาง</div></div>';
  }
  function chart() {
    var el = document.getElementById('vc-chart'); if (!el || !window.Highcharts) return;
    var V = (D.vehicles || []).filter(function (v) { return (v.fuel_log || []).length; }), ys = {};
    var C = V.map(function (v) { var s = calc(v); Object.keys(s.by).forEach(function (y) { ys[y] = 1; }); return s; });
    var Y = Object.keys(ys).sort();
    Highcharts.chart(el, { chart: { type: 'line', backgroundColor: 'transparent' }, title: { text: 'กม./ลิตร รายปี', style: { fontSize: '12px' } }, credits: { enabled: false },
      accessibility: { enabled: false }, xAxis: { categories: Y }, yAxis: { title: { text: 'km/L' } }, tooltip: { shared: true, valueDecimals: 2 },
      series: V.map(function (v, i) { return { name: v.name || v.plate, lineWidth: 1.5, marker: { radius: 3 }, data: Y.map(function (y) { var b = C[i].by[y]; return b && b[1] > 0 ? Math.round(b[0] / b[1] * 100) / 100 : null; }) }; }) });
  }
  setInterval(function () { try {
    var el = document.getElementById('vehicles-content'); if (!el || !window.D || el.offsetParent === null) return;
    var c = el.querySelector('#vc-card'), s = sig();
    if (c && c._sig === s && c.parentNode.lastElementChild === c) return;
    var h = card(); if (!h) { if (c) c.remove(); return; }
    var d = document.createElement('div'); d.innerHTML = h; var n = d.firstChild; n._sig = s;
    if (c) c.remove(); el.appendChild(n); chart();
  } catch (e) { console.warn('vehcompare', e); } }, 800);
})();
