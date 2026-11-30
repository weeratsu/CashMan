/* ui-vehfuel.js v1 (Nov 29 2026) — Vehicles step 3: Fuel log. Separate file, does not edit ui-vehicles.js / ui-vehmaint.js.
 * Data on each vehicle:  v.fuel_log = [{id, date, odo, liters, price (฿/L), amount (฿), full (bool), station, fuel, note}]
 * Efficiency (km/L) is computed full-tank to full-tank: km between two FULL fills ÷ liters added after the first one.
 * Saving with a higher odo updates v.odo / v.odo_date (same as Maintenance).
 * Card: KPIs (avg km/L, ฿/km, this month ฿, last 12 months ฿) + monthly bar + log table (icon actions, delete last).
 */
(function () {
  function id() { return 'fl' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function N(n, d) { return (+n || 0).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function DT(d) { return d ? ((typeof fmtDate === 'function') ? fmtDate(d) : d) : '—'; }
  function veh(vid) { return ((window.D && D.vehicles) || []).find(function (v) { return v.id === vid; }) || null; }
  function logs(v) { if (!Array.isArray(v.fuel_log)) v.fuel_log = []; return v.fuel_log; }
  function save() { try { saveD(); } catch (e) { } try { if (window.renderVehicles) renderVehicles(); } catch (e) { } }
  var DEF_FT = ['Gasohol 95', 'Gasohol 91', 'E20', 'E85', 'Benzine 95', 'Diesel B7', 'Diesel B10', 'Premium Diesel'], DEF_ST = ['PTT', 'Shell', 'Bangchak', 'Caltex', 'Esso', 'PT'];
  function mst(k, def) { if (!Array.isArray(D[k])) D[k] = def.slice(); return D[k]; }
  function dl(idn, arr) { return '<datalist id="' + idn + '">' + arr.slice().sort(function (a, b) { return a.localeCompare(b); }).map(function (x) { return '<option value="' + E(x) + '">'; }).join('') + '</datalist>'; }
  function sorted(v) { return logs(v).slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)) || (+a.odo || 0) - (+b.odo || 0); }); }

  // km/L per row (only rows that close a full-to-full segment)
  function calc(v) {
    var L = sorted(v), lastFull = null, acc = 0, out = {};
    L.forEach(function (r) {
      if (lastFull) acc += +r.liters || 0;
      if (r.full && +r.odo > 0) {
        if (lastFull && acc > 0 && +r.odo > +lastFull.odo) out[r.id] = { km: +r.odo - +lastFull.odo, kml: (+r.odo - +lastFull.odo) / acc };
        lastFull = r; acc = 0;
      }
    });
    return out;
  }
  function stats(v) {
    var L = sorted(v), C = calc(v), km = 0, lit = 0, spent = 0;
    Object.keys(C).forEach(function (k) { km += C[k].km; lit += C[k].km / C[k].kml; });
    var first = L.find(function (r) { return +r.odo > 0; }), last = L.slice().reverse().find(function (r) { return +r.odo > 0; });
    L.forEach(function (r, i) { if (i > 0) spent += +r.amount || 0; }); // ฿/km: money after the first fill ÷ distance
    var dist = (first && last) ? (+last.odo - +first.odo) : 0;
    var t = today(), ym = t.slice(0, 7), y1 = new Date(); y1.setFullYear(y1.getFullYear() - 1); var y1s = y1.toISOString().slice(0, 10);
    var mon = 0, yr = 0, by = {};
    L.forEach(function (r) { var a = +r.amount || 0; if (String(r.date).slice(0, 7) === ym) mon += a; if (r.date >= y1s) yr += a; var k = String(r.date).slice(0, 7); by[k] = (by[k] || 0) + a; });
    return { kml: lit > 0 ? km / lit : 0, bpk: dist > 0 ? spent / dist : 0, mon: mon, yr: yr, by: by, n: L.length };
  }

  function card(v) {
    var S = stats(v), C = calc(v), L = sorted(v).reverse();
    var kpi = function (t, val, sub) { return '<div style="flex:1;min-width:120px;border:1px solid var(--border);border-radius:8px;padding:8px 10px"><div style="font-size:10px;color:var(--text3)">' + t + '</div><div style="font-size:16px;font-weight:700">' + val + '</div>' + (sub ? '<div style="font-size:9px;color:var(--text3)">' + sub + '</div>' : '') + '</div>'; };
    // last 12 months bars
    var ms = [], d = new Date(); d.setDate(1);
    for (var i = 11; i >= 0; i--) { var x = new Date(d.getFullYear(), d.getMonth() - i, 1); ms.push(x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2)); }
    var mx = Math.max.apply(null, ms.map(function (k) { return S.by[k] || 0; }).concat([1]));
    var bars = '<div style="display:flex;gap:4px;align-items:flex-end;height:70px;margin:8px 0 2px">' + ms.map(function (k) { var a = S.by[k] || 0, h = Math.round(a / mx * 60);
      return '<div title="' + k + ' · ฿' + N(a, 2) + '" style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:70px"><div style="font-size:8px;color:var(--text3)">' + (a ? N(a) : '') + '</div><div style="width:70%;height:' + Math.max(h, a ? 2 : 0) + 'px;background:var(--primary);border-radius:3px 3px 0 0;opacity:.8"></div></div>'; }).join('') + '</div>' +
      '<div style="display:flex;gap:4px;font-size:8px;color:var(--text3)">' + ms.map(function (k) { return '<div style="flex:1;text-align:center">' + k.slice(5) + '</div>'; }).join('') + '</div>';
    var ico = 'background:none;border:none;cursor:pointer;color:var(--text3);padding:2px 4px;font-size:12px';
    var rows = L.length ? L.map(function (r) { var c = C[r.id];
      return '<tr><td>' + DT(r.date) + '</td><td style="text-align:right">' + (r.odo ? N(r.odo) : '—') + '</td><td style="text-align:right">' + N(r.liters, 2) + '</td><td style="text-align:right">' + (r.price ? N(r.price, 2) : '—') +
        '</td><td style="text-align:right;font-weight:600">' + N(r.amount, 2) + '</td><td style="text-align:center">' + (r.full ? '<span title="เติมเต็มถัง">⛽</span>' : '<span style="color:var(--text3)" title="เติมไม่เต็ม">–</span>') +
        '</td><td style="text-align:right">' + (c ? '<b>' + N(c.kml, 1) + '</b> <span style="font-size:9px;color:var(--text3)">(' + N(c.km) + ' กม.)</span>' : '<span style="color:var(--text3)">—</span>') +
        '</td><td>' + E([r.fuel, r.station].filter(Boolean).join(' · ')) + (r.note ? '<div style="font-size:9px;color:var(--text3)">' + E(r.note) + '</div>' : '') +
        '</td><td style="white-space:nowrap;text-align:right"><button style="' + ico + '" title="แก้ไข" onclick="vfEdit(\'' + v.id + '\',\'' + r.id + '\')"><i class="fa-solid fa-pen"></i></button><button style="' + ico + '" title="ลบ" onclick="vfDel(\'' + v.id + '\',\'' + r.id + '\')"><i class="fa-solid fa-trash"></i></button></td></tr>'; }).join('')
      : '<tr><td colspan="9" style="text-align:center;color:var(--text3);padding:14px">ยังไม่มีบันทึก · กด "เติมน้ำมัน" เพื่อเริ่ม</td></tr>';
    return '<div class="card" id="vf-card" data-vid="' + v.id + '" style="margin-top:12px">' +
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><h2 style="margin:0"><i class="fa-solid fa-gas-pump"></i> Fuel Log</h2><span style="font-size:10px;color:var(--text3)">' + S.n + ' ครั้ง</span>' +
      '<button title="ตั้งค่า ชนิดน้ำมัน / ปั๊ม" style="margin-left:auto;background:none;border:none;cursor:pointer;color:var(--text3);font-size:13px" onclick="vfMaster()"><i class="fa-solid fa-gear"></i></button>' +
      '<button class="btn btn-primary" style="font-size:11px" onclick="vfEdit(\'' + v.id + '\',\'\')"><i class="fa-solid fa-plus"></i> เติมน้ำมัน</button></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' + kpi('อัตราสิ้นเปลือง', S.kml ? N(S.kml, 1) + ' กม./ลิตร' : '—', 'คิดจากเติมเต็มถัง → เต็มถัง') + kpi('ค่าน้ำมันต่อ กม.', S.bpk ? '฿' + N(S.bpk, 2) : '—') +
        kpi('เดือนนี้', '฿' + N(S.mon, 2)) + kpi('12 เดือนล่าสุด', '฿' + N(S.yr, 2), 'เฉลี่ย ฿' + N(S.yr / 12) + '/เดือน') + '</div>' + bars +
      '<div style="overflow:auto;margin-top:10px"><table class="tbl" style="width:100%;font-size:11px"><thead><tr><th>วันที่</th><th style="text-align:right">เลขไมล์</th><th style="text-align:right">ลิตร</th><th style="text-align:right">฿/ลิตร</th><th style="text-align:right">จำนวนเงิน</th><th style="text-align:center">เต็มถัง</th><th style="text-align:right">กม./ลิตร</th><th>น้ำมัน · ปั๊ม</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  }
  function sig(v) { return JSON.stringify([v.odo, v.fuel_log]); }
  function mount() {
    var el = document.getElementById('vehicles-content'); if (!el || !window.D) return;
    var b = el.querySelector('button[onclick^="vhEdit(\'"]:not([onclick="vhEdit(\'\')"])'); if (!b) return;
    var m = /vhEdit\('([^']+)'\)/.exec(b.getAttribute('onclick')); var v = m && veh(m[1]); if (!v) return;
    var c = el.querySelector('#vf-card');
    if (c && c.getAttribute('data-vid') === v.id && c._sig === sig(v)) return;
    var d = document.createElement('div'); d.innerHTML = card(v); var n = d.firstChild; n._sig = sig(v);
    if (c) c.replaceWith(n); else { var mc = el.querySelector('#vm-card'); if (mc && mc.nextSibling) el.insertBefore(n, mc.nextSibling); else el.appendChild(n); }
  }

  // ---------- popup (UI standard: Cancel left / ✓ Save right, Enter/Esc) ----------
  function pop(title, body, onSave) {
    var o = document.getElementById('vf-ov'); if (o) o.remove();
    o = document.createElement('div'); o.id = 'vf-ov'; o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10040;display:flex;align-items:center;justify-content:center;padding:16px';
    var dn = null; o.addEventListener('mousedown', function (e) { dn = e.target; }); o.addEventListener('mouseup', function (e) { if (dn === o && e.target === o) o.remove(); dn = null; });
    o.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(460px,96vw);max-height:90vh;overflow:auto;box-shadow:0 10px 40px rgba(0,0,0,.3)">' +
      '<h3 style="margin:0 0 12px;font-size:14px">' + title + '</h3>' + body + '<div id="vf-err" style="color:var(--error);font-size:10px;min-height:14px"></div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:6px"><button class="btn btn-ghost" id="vf-no">Cancel</button><button class="btn btn-primary" id="vf-yes"><i class="fa-solid fa-check"></i> Save</button></div>' +
      '<div style="font-size:9px;color:var(--text3);margin-top:6px">Enter = Save · Esc = Cancel</div></div>';
    document.body.appendChild(o);
    var yes = function () { var err = onSave(); if (err) { document.getElementById('vf-err').textContent = err; return; } o.remove(); };
    o.querySelector('#vf-no').onclick = function () { o.remove(); }; o.querySelector('#vf-yes').onclick = yes;
    o.addEventListener('keydown', function (e) { if (e.key === 'Escape') o.remove(); else if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); yes(); } });
    var f = o.querySelector('input'); if (f) f.focus();
  }
  window.vfEdit = function (vid, rid) {
    var v = veh(vid); if (!v) return; var L = logs(v), r = rid ? L.find(function (x) { return x.id === rid; }) : null;
    var prev = sorted(v).filter(function (x) { return x !== r; }).pop() || {};
    var x = r || { date: today(), odo: '', liters: '', price: prev.price || '', amount: '', full: true, station: prev.station || '', fuel: prev.fuel || '' };
    var inp = function (k, lbl, type, val, ph) { return '<label style="display:flex;flex-direction:column;gap:2px;font-size:10px;color:var(--text3)">' + lbl + '<input id="vf-' + k + '" type="' + type + '" value="' + E(val) + '" placeholder="' + (ph || '') + '" step="any" class="inp" style="font-size:12px"' +
      (k === 'fuel' ? ' list="vf-dl-ft" autocomplete="off"' : k === 'station' ? ' list="vf-dl-st" autocomplete="off"' : '') + '></label>'; };
    pop('<i class="fa-solid fa-gas-pump"></i> ' + (r ? 'แก้ไขการเติมน้ำมัน' : 'เติมน้ำมัน') + ' · ' + E(v.name || v.plate),
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' + inp('date', 'วันที่', 'date', x.date) + inp('odo', 'เลขไมล์ (กม.)', 'number', x.odo, v.odo ? 'ล่าสุด ' + N(v.odo) : '') +
        inp('liters', 'ลิตร', 'number', x.liters) + inp('price', '฿/ลิตร', 'number', x.price) + inp('amount', 'จำนวนเงิน (฿)', 'number', x.amount, 'คำนวณให้ถ้าเว้นว่าง') +
        inp('fuel', 'ชนิดน้ำมัน', 'text', x.fuel, 'เช่น G95, E20, B7') + inp('station', 'ปั๊ม', 'text', x.station, 'เช่น PTT') +
        '<label style="display:flex;align-items:center;gap:6px;font-size:11px;margin-top:14px"><input id="vf-full" type="checkbox"' + (x.full ? ' checked' : '') + '> ⛽ เติมเต็มถัง</label>' +
        '<label style="grid-column:1/-1;display:flex;flex-direction:column;gap:2px;font-size:10px;color:var(--text3)">โน้ต<input id="vf-note" type="text" value="' + E(x.note || '') + '" class="inp" style="font-size:12px"></label></div>' +
        '<div style="font-size:9px;color:var(--text3);margin-top:6px">ใส่ 2 ใน 3 (ลิตร / ฿ต่อลิตร / จำนวนเงิน) ระบบคำนวณช่องที่เหลือให้ · กม./ลิตร คิดเฉพาะช่วงเติมเต็มถังถึงเต็มถัง · ชนิดน้ำมัน/ปั๊ม เลือกหรือพิมพ์ใหม่ได้ (เพิ่มเข้ามาสเตอร์ให้)</div>' +
        dl('vf-dl-ft', mst('fuel_types', DEF_FT)) + dl('vf-dl-st', mst('fuel_stations', DEF_ST)),
      function () {
        var g = function (k) { return document.getElementById('vf-' + k); }, num = function (k) { var s = g(k).value; return s === '' ? null : +s; };
        var dt = g('date').value, odo = num('odo'), li = num('liters'), pr = num('price'), am = num('amount');
        if (!dt) return 'ใส่วันที่';
        if (li == null && pr && am) li = am / pr; if (am == null && li && pr) am = li * pr; if (pr == null && li && am) pr = am / li;
        if (!(li > 0) || !(am > 0)) return 'ใส่อย่างน้อย 2 ใน 3: ลิตร / ฿ต่อลิตร / จำนวนเงิน';
        var o = { id: r ? r.id : id(), date: dt, odo: odo || 0, liters: Math.round(li * 100) / 100, price: pr ? Math.round(pr * 100) / 100 : 0, amount: Math.round(am * 100) / 100,
          full: g('full').checked, fuel: g('fuel').value.trim(), station: g('station').value.trim(), note: g('note').value.trim() };
        if (r) L[L.indexOf(r)] = o; else L.push(o);
        [['fuel_types', DEF_FT, o.fuel], ['fuel_stations', DEF_ST, o.station]].forEach(function (a) { if (!a[2]) return; var m = mst(a[0], a[1]);
          if (!m.some(function (x) { return x.toLowerCase() === a[2].toLowerCase(); })) m.push(a[2]); });
        if (o.odo && o.odo > (+v.odo || 0)) { v.odo = o.odo; v.odo_date = o.date; }
        save(); if (typeof toast === 'function') toast('⛽ บันทึกแล้ว'); return '';
      });
    ['liters', 'price'].forEach(function (k) { var e = document.getElementById('vf-' + k); if (e) e.addEventListener('input', function () {
      var l = +document.getElementById('vf-liters').value, p = +document.getElementById('vf-price').value, a = document.getElementById('vf-amount');
      if (l > 0 && p > 0 && !a._t) a.value = (l * p).toFixed(2); }); });
    var am = document.getElementById('vf-amount'); if (am) am.addEventListener('input', function () { am._t = am.value !== ''; });
  };
  window.vfDel = function (vid, rid) {
    var v = veh(vid); if (!v) return; var L = logs(v), r = L.find(function (x) { return x.id === rid; }); if (!r) return;
    var go = function () { L.splice(L.indexOf(r), 1); save(); };
    if (typeof cmConfirm === 'function') cmConfirm('ลบบันทึกเติมน้ำมัน ' + DT(r.date) + ' (฿' + N(r.amount, 2) + ')?', go, { title: 'ลบบันทึก', danger: true });
    else if (confirm('ลบ?')) go();
  };
  window.vfStats = stats;
  // ---------- masters: D.fuel_types / D.fuel_stations (typeable dropdown via <datalist>) ----------
  window.vfMaster = function () {
    var ft = mst('fuel_types', DEF_FT).slice(), st = mst('fuel_stations', DEF_ST).slice();
    var ta = function (idn, arr) { return '<textarea id="' + idn + '" class="inp" rows="8" style="width:100%;font-size:12px">' + E(arr.join('\n')) + '</textarea>'; };
    pop('<i class="fa-solid fa-gear"></i> ตั้งค่า ชนิดน้ำมัน / ปั๊ม',
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div><div style="font-size:10px;color:var(--text3);margin-bottom:3px">ชนิดน้ำมัน (1 บรรทัด = 1 รายการ)</div>' + ta('vf-mft', ft) + '</div>' +
      '<div><div style="font-size:10px;color:var(--text3);margin-bottom:3px">ปั๊ม (1 บรรทัด = 1 รายการ)</div>' + ta('vf-mst', st) + '</div></div>',
      function () { var rd = function (i) { var s = {}; return document.getElementById(i).value.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(function (x) { if (!x || s[x.toLowerCase()]) return false; s[x.toLowerCase()] = 1; return true; }); };
        D.fuel_types = rd('vf-mft'); D.fuel_stations = rd('vf-mst'); save(); if (typeof toast === 'function') toast('✅ บันทึกมาสเตอร์แล้ว'); return ''; });
  };
  setInterval(function () { try { mount(); } catch (e) { console.warn('vehfuel', e); } }, 600);
})();
