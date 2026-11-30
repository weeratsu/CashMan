// ui-vehfuelchart.js v1 (Nov 29 2026) — Fuel Log: replace the small monthly bars with a Highcharts line chart
// (same style as Utilities / Balance Trend): metric pills ฿ / ลิตร / กม.·ลิตร · Average · Trend · range 12m / 3y / All.
// Options remembered in localStorage (cm_vfc). Display only.
(function () {
  var K = 'cm_vfc';
  function opt() { try { return Object.assign({ m: 'baht', avg: true, trend: true, r: '12' }, JSON.parse(localStorage.getItem(K) || '{}')); } catch (e) { return { m: 'baht', avg: true, trend: true, r: '12' }; } }
  function setOpt(o) { try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) { } }
  function veh(id) { return ((window.D && D.vehicles) || []).find(function (v) { return v.id === id; }); }
  function N(n, d) { return (+n || 0).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function ym(s) { return String(s).slice(0, 7); }
  function series(v, o) {
    var L = (v.fuel_log || []).slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)) || (+a.odo || 0) - (+b.odo || 0); });
    if (!L.length) return { cats: [], data: [] };
    var by = {}, lf = null, acc = 0;
    L.forEach(function (r) { var k = ym(r.date); by[k] = by[k] || { b: 0, l: 0, km: 0, kl: 0 }; by[k].b += +r.amount || 0; by[k].l += +r.liters || 0;
      if (lf) acc += +r.liters || 0;
      if (r.full && +r.odo > 0) { if (lf && acc > 0 && +r.odo > +lf.odo) { by[k].km += +r.odo - +lf.odo; by[k].kl += acc; } lf = r; acc = 0; } });
    // continuous months from first to this month
    var s = L[0].date, d = new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, 1), end = new Date(), cats = [];
    while (d <= end) { cats.push(d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2)); d.setMonth(d.getMonth() + 1); }
    if (o.r !== 'all') cats = cats.slice(-(+o.r));
    var data = cats.map(function (k) { var x = by[k]; if (!x) return o.m === 'kml' ? null : 0;
      return o.m === 'baht' ? Math.round(x.b * 100) / 100 : o.m === 'liter' ? Math.round(x.l * 100) / 100 : (x.kl > 0 ? Math.round(x.km / x.kl * 100) / 100 : null); });
    return { cats: cats, data: data };
  }
  function pill(k, v, t, on) { return '<button data-k="' + k + '" data-v="' + v + '" style="font-size:11px;padding:3px 10px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') +
    ';background:' + (on ? 'color-mix(in srgb,var(--primary) 14%,transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + ';font-weight:' + (on ? 700 : 500) + '">' + t + '</button>'; }
  function draw(card, v) {
    var o = opt(), S = series(v, o), box = card.querySelector('#vfc-box');
    var sep = '<span style="width:1px;height:16px;background:var(--border);margin:0 4px"></span>';
    box.querySelector('.vfc-p').innerHTML = pill('m', 'baht', '฿ บาท', o.m === 'baht') + pill('m', 'liter', 'ลิตร', o.m === 'liter') + pill('m', 'kml', 'กม./ลิตร', o.m === 'kml') + sep +
      pill('avg', '1', 'Average', o.avg) + pill('trend', '1', 'Trend', o.trend) + sep + pill('r', '12', '12m', o.r === '12') + pill('r', '36', '3y', o.r === '36') + pill('r', 'all', 'All', o.r === 'all');
    var pts = S.data.map(function (y, i) { return [i, y]; }).filter(function (p) { return p[1] != null; });
    var vals = pts.map(function (p) { return p[1]; }), avg = vals.length ? vals.reduce(function (a, b) { return a + b; }, 0) / vals.length : 0;
    var unit = o.m === 'baht' ? '฿' : o.m === 'liter' ? ' L' : ' km/L', fmt = function (x) { return o.m === 'baht' ? '฿' + N(x) : N(x, o.m === 'kml' ? 2 : 1) + unit; };
    var ser = [{ name: o.m === 'baht' ? 'ค่าน้ำมัน' : o.m === 'liter' ? 'ลิตร' : 'กม./ลิตร', type: 'areaspline', data: S.data, color: '#e8890c', fillOpacity: 0.12, lineWidth: 1.5, marker: { radius: 2.5 }, connectNulls: o.m === 'kml' }];
    var lines = [];
    var tA = null, tB = 0;
    if (pts.length > 1) { var n = pts.length, sx = 0, sy = 0, sxy = 0, sxx = 0; pts.forEach(function (p) { sx += p[0]; sy += p[1]; sxy += p[0] * p[1]; sxx += p[0] * p[0]; });
      tB = (n * sxy - sx * sy) / ((n * sxx - sx * sx) || 1); tA = (sy - tB * sx) / n; }
    var tEnd = tA == null ? null : tA + tB * (S.cats.length - 1);
    // v2: the higher value's label sits ABOVE its line, the lower one BELOW
    var avgUp = !(o.trend && tEnd != null) || avg >= tEnd;
    if (o.avg && vals.length) lines.push({ value: avg, color: '#7c3aed', dashStyle: 'Dash', width: 1, zIndex: 4, label: { text: 'Average ' + fmt(avg), align: 'left', x: 4, y: avgUp ? -5 : 13, style: { color: '#7c3aed', fontSize: '10px', fontWeight: '600' } } });
    if (o.trend && tA != null) { var a = tA, b = tB;
      var td = S.cats.map(function (c, i) { return Math.round((a + b * i) * 100) / 100; }), last = td.length - 1;
      td[last] = { y: td[last], dataLabels: { enabled: true, align: 'right', x: -4, y: avgUp ? 16 : -6, verticalAlign: 'middle', crop: false, overflow: 'allow',
        format: 'Trend ' + (b >= 0 ? '+' : '') + fmt(b) + '/เดือน', style: { color: '#2563eb', fontSize: '10px', fontWeight: '600', textOutline: 'none' } } };
      ser.push({ name: 'Trend', type: 'line', data: td, color: '#2563eb', dashStyle: 'ShortDash', lineWidth: 1, marker: { enabled: false }, enableMouseTracking: false }); }
    var el = box.querySelector('.vfc-c');
    if (el._ch) try { el._ch.destroy(); } catch (e) { }
    el._ch = Highcharts.chart(el, { chart: { backgroundColor: 'transparent', height: 240, spacingTop: 6 }, title: { text: null }, credits: { enabled: false }, accessibility: { enabled: false },
      xAxis: { categories: S.cats, labels: { rotation: S.cats.length > 18 ? -45 : 0, style: { fontSize: '9px' } } },
      yAxis: { title: { text: null }, min: o.m === 'kml' ? null : 0, plotLines: lines, labels: { style: { fontSize: '9px' } } },
      tooltip: { shared: true, pointFormatter: function () { return '<span style="color:' + this.color + '">●</span> ' + this.series.name + ': <b>' + fmt(this.y) + '</b><br>'; } },
      legend: { itemStyle: { fontSize: '10px', fontWeight: 'normal' } }, series: ser });
  }
  setInterval(function () { try {
    var card = document.getElementById('vf-card'); if (!card || card.offsetParent === null || !window.Highcharts) return;
    var v = veh(card.getAttribute('data-vid')); if (!v) return;
    var bars = [].slice.call(card.children).find(function (c) { return /align-items:\s*flex-end/.test(c.getAttribute('style') || '') && /height:\s*70px/.test(c.getAttribute('style') || ''); });
    if (bars) { bars.style.display = 'none'; if (bars.nextElementSibling && !bars.nextElementSibling.id) bars.nextElementSibling.style.display = 'none'; }
    var box = card.querySelector('#vfc-box'), sig = JSON.stringify([(v.fuel_log || []).length, opt()]);
    if (box && box._sig === sig) return;
    if (!box) { box = document.createElement('div'); box.id = 'vfc-box'; box.style.marginTop = '10px';
      box.innerHTML = '<div class="vfc-p" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"></div><div class="vfc-c"></div>';
      box.addEventListener('click', function (e) { var b = e.target.closest('button[data-k]'); if (!b) return; var o = opt();
        if (b.dataset.k === 'avg' || b.dataset.k === 'trend') o[b.dataset.k] = !o[b.dataset.k]; else o[b.dataset.k] = b.dataset.v; setOpt(o); box._sig = ''; });
      var anchor = bars || card.querySelector('table'); if (bars) bars.parentNode.insertBefore(box, bars); else card.appendChild(box); }
    box._sig = sig; draw(card, v);
  } catch (e) { console.warn('vehfuelchart', e); } }, 500);
})();
