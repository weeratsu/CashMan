/* ui-vehimport.js v1 (Nov 29 2026) — Import "Road Trip" app CSV (FUEL RECORDS + MAINTENANCE RECORDS) into a vehicle.
 * Button "⬆ Import" on the Fuel Log card → pick CSV(s) → choose target vehicle (or create new from the file's VEHICLE name).
 * Fuel → v.fuel_log (full = not "Partial"; fuel = Octane; station = Location; note = Note + Payment).
 * Maintenance → v.maint_log (shop, cost, odo, note = Description; items matched by name: battery / tires / check up=none).
 * De-dup: same date + odo + amount already present → skipped. Re-import is safe.
 */
(function () {
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function uid(p) { return p + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }
  function csv(text) { // RFC4180-ish
    var rows = [], row = [], f = '', q = false;
    for (var i = 0; i < text.length; i++) { var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += c; }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows;
  }
  function sections(text) {
    var R = csv(text.replace(/^\uFEFF/, '')), S = {}, cur = null, hdr = null;
    R.forEach(function (r) {
      if (r.length === 1 && /^[A-Z][A-Z ]+$/.test(r[0].trim())) { cur = r[0].trim(); S[cur] = []; hdr = null; return; }
      if (!cur || !r.some(function (x) { return String(x).trim(); })) return;
      if (!hdr) { hdr = r; return; }
      var o = {}; hdr.forEach(function (h, i) { o[h] = r[i] == null ? '' : r[i]; }); S[cur].push(o);
    });
    return S;
  }
  function iso(d) { var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(d || '').trim()); return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : ''; }
  var STN = { 'บางจาก': 'Bangchak', 'ปตท': 'PTT', 'ปตท.': 'PTT' };
  function itemFor(v, desc) {
    var d = String(desc).toLowerCase(), its = v.maint_items || [];
    var f = function (re) { var it = its.find(function (x) { return re.test(x.name); }); return it ? [it.id] : []; };
    if (/remote/.test(d)) return [];
    if (/battery/.test(d)) return f(/แบตเตอรี่/);
    if (/tires? chang|tyre chang/.test(d)) return f(/ยาง \(เปลี่ยน\)/);
    if (/oil/.test(d)) return f(/น้ำมันเครื่อง/);
    return [];
  }
  function run(files) {
    var all = []; var n = files.length, done = 0;
    [].slice.call(files).forEach(function (f) { var rd = new FileReader();
      rd.onload = function () { all.push({ name: f.name, S: sections(String(rd.result)) }); if (++done === n) choose(all); }; rd.readAsText(f, 'utf-8'); });
  }
  function choose(all) {
    var V = (D.vehicles || []);
    var body = all.map(function (x, i) {
      var vn = ((x.S.VEHICLE || [])[0] || {}).Name || x.name.replace(/\.csv$/i, ''), fr = (x.S['FUEL RECORDS'] || []).length, mr = (x.S['MAINTENANCE RECORDS'] || []).length;
      var guess = V.find(function (v) { var a = (v.name || '').toLowerCase(), b = vn.toLowerCase(); return a && (b.indexOf(a.split(' ')[0]) >= 0 || a.indexOf(b.split(' ')[0]) >= 0); });
      return '<div style="border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin-bottom:8px"><b>' + E(vn) + '</b> <span style="font-size:10px;color:var(--text3)">' + E(x.name) + ' · ⛽ ' + fr + ' · 🔧 ' + mr + '</span>' +
        '<select class="sel vim-t" data-i="' + i + '" style="width:100%;margin-top:6px;font-size:12px"><option value="__new">➕ สร้างคันใหม่: ' + E(vn) + '</option>' +
        V.map(function (v) { return '<option value="' + E(v.id) + '"' + (guess === v ? ' selected' : '') + '>→ ' + E(v.name || v.plate) + '</option>'; }).join('') + '<option value="__skip">✕ ข้าม</option></select></div>';
    }).join('');
    var go = function () {
      var rep = [];
      [].slice.call(document.querySelectorAll('.vim-t')).forEach(function (s) { var x = all[+s.dataset.i], t = s.value; if (t === '__skip') return;
        var vn = ((x.S.VEHICLE || [])[0] || {}).Name || x.name.replace(/\.csv$/i, ''), v;
        if (t === '__new') { v = { id: uid('veh'), name: vn, plate: '', odo: 0 }; if (!D.vehicles) D.vehicles = []; D.vehicles.push(v); } else v = V.find(function (z) { return z.id === t; });
        if (!v) return; if (!Array.isArray(v.fuel_log)) v.fuel_log = []; if (!Array.isArray(v.maint_log)) v.maint_log = [];
        var fa = 0, fs = 0, ma = 0, ms = 0, maxOdo = +v.odo || 0, maxD = v.odo_date || '';
        (x.S['FUEL RECORDS'] || []).forEach(function (r) {
          var dt = iso(r.Date), odo = +r['Odometer (km)'] || 0, li = +r['Fill Amount'] || 0, am = +r['Total Price'] || 0, pr = +r['Price per Unit'] || 0;
          if (!dt || !(li > 0)) return;
          if (v.fuel_log.some(function (z) { return z.date === dt && (+z.odo || 0) === odo && Math.abs((+z.amount || 0) - am) < 0.01; })) { fs++; return; }
          var st = String(r.Location || '').trim(); st = STN[st] || st;
          v.fuel_log.push({ id: uid('fl'), date: dt, odo: odo, liters: Math.round(li * 100) / 100, price: Math.round(pr * 100) / 100, amount: Math.round(am * 100) / 100,
            full: !/partial/i.test(r['Partial Fill'] || ''), fuel: String(r.Octane || '').trim(), station: st,
            note: [r.Note, r.Payment ? '💳 ' + r.Payment : ''].filter(function (z) { return String(z || '').trim(); }).join(' · '), _imp: 'roadtrip' });
          fa++; if (odo > maxOdo) { maxOdo = odo; maxD = dt; }
          [['fuel_types', r.Octane], ['fuel_stations', st]].forEach(function (a) { var w = String(a[1] || '').trim(); if (!w) return; if (!Array.isArray(D[a[0]])) D[a[0]] = [];
            if (!D[a[0]].some(function (z) { return z.toLowerCase() === w.toLowerCase(); })) D[a[0]].push(w); });
        });
        (x.S['MAINTENANCE RECORDS'] || []).forEach(function (r) {
          var dt = iso(r.Date), odo = +r['Odometer (km)'] || 0, cost = +r.Cost || 0, desc = String(r.Description || '').trim(); if (!dt) return;
          if (v.maint_log.some(function (z) { return z.date === dt && (+z.odo || 0) === odo && Math.abs((+z.cost || 0) - cost) < 0.01; })) { ms++; return; }
          v.maint_log.push({ id: uid('ml'), date: dt, odo: odo, shop: String(r.Location || '').trim(), items: itemFor(v, desc), cost: cost,
            note: [desc, r.Note, r.Payment ? '💳 ' + r.Payment : ''].filter(function (z) { return String(z || '').trim(); }).join(' · '), files: [], _imp: 'roadtrip' });
          ma++; if (odo > maxOdo) { maxOdo = odo; maxD = dt; }
        });
        if (maxOdo > (+v.odo || 0)) { v.odo = maxOdo; v.odo_date = maxD; }
        rep.push((v.name || v.plate) + ': ⛽ +' + fa + (fs ? ' (ซ้ำ ' + fs + ')' : '') + ' · 🔧 +' + ma + (ms ? ' (ซ้ำ ' + ms + ')' : ''));
      });
      try { saveD(); } catch (e) { } try { if (window.renderVehicles) renderVehicles(); } catch (e) { }
      if (typeof cmAsk === 'function') cmAsk(rep.join('\n') || 'ไม่ได้นำเข้า', { title: '✅ นำเข้าแล้ว', cancel: false }); else alert(rep.join('\n'));
    };
    // own popup (UI standard: Cancel left / ✓ Import right, Enter/Esc)
    var o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10040;display:flex;align-items:center;justify-content:center;padding:16px';
    o.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(520px,96vw);max-height:90vh;overflow:auto;box-shadow:0 10px 40px rgba(0,0,0,.3)">' +
      '<h3 style="margin:0 0 10px;font-size:14px"><i class="fa-solid fa-file-import"></i> Import Road Trip CSV</h3><div style="font-size:10px;color:var(--text3);margin-bottom:8px">เลือกคันที่จะนำเข้า · รายการซ้ำ (วันที่+ไมล์+ยอดเดียวกัน) จะข้ามให้</div>' + body +
      '<div style="display:flex;justify-content:space-between;margin-top:6px"><button class="btn btn-ghost" id="vim-no">Cancel</button><button class="btn btn-primary" id="vim-yes"><i class="fa-solid fa-check"></i> Import</button></div>' +
      '<div style="font-size:9px;color:var(--text3);margin-top:6px">Enter = Import · Esc = Cancel</div></div>';
    document.body.appendChild(o);
    var yes = function () { go(); o.remove(); };
    o.querySelector('#vim-no').onclick = function () { o.remove(); }; o.querySelector('#vim-yes').onclick = yes;
    o.tabIndex = -1; o.focus();
    o.addEventListener('keydown', function (e) { if (e.key === 'Escape') o.remove(); else if (e.key === 'Enter') { e.preventDefault(); yes(); } });
  }
  window.vimPick = function () { var i = document.createElement('input'); i.type = 'file'; i.accept = '.csv'; i.multiple = true; i.onchange = function () { if (i.files.length) run(i.files); }; i.click(); };
  setInterval(function () { var c = document.getElementById('vf-card'); if (!c || c.querySelector('.vim-b')) return;
    var add = [].slice.call(c.querySelectorAll('button')).find(function (b) { return /เติมน้ำมัน/.test(b.textContent); }); if (!add) return;
    var b = document.createElement('button'); b.className = 'btn btn-ghost vim-b'; b.style.fontSize = '11px'; b.title = 'นำเข้าจากแอป Road Trip (CSV)';
    b.innerHTML = '<i class="fa-solid fa-file-import"></i> Import'; b.onclick = window.vimPick; add.parentNode.insertBefore(b, add); }, 700);
})();
