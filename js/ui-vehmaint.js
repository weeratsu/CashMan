/* ui-vehmaint.js v1 (Nov 19 2026) — Vehicles step 2: Maintenance. Separate file, does not edit ui-vehicles.js.
 * Data on each vehicle (linked by id):
 *   v.maint_items = [{id, name, km, months}]              — schedule; due = whichever comes first (km OR time)
 *   v.maint_log   = [{id, date, odo, shop, items:[item ids], cost, note, files:[paths]}]
 * Status per item from its latest log: next km = last odo + km, next date = last date + months.
 * Saving a log with a higher odo updates v.odo / v.odo_date. Receipts copy to Car Documents\<vehicle>\Maintenance.
 */
(function () {
  var DEF = [['น้ำมันเครื่อง + กรอง', 10000, 6], ['กรองอากาศ', 20000, 12], ['กรองแอร์', 20000, 12], ['น้ำมันเบรก', 40000, 24],
    ['ผ้าเบรก (ตรวจ)', 20000, 12], ['สลับยาง / ตั้งศูนย์', 10000, 6], ['ยาง (เปลี่ยน)', 50000, 48], ['แบตเตอรี่', 0, 24],
    ['น้ำมันเกียร์', 40000, 24], ['หัวเทียน', 100000, 60], ['น้ำยาหม้อน้ำ', 40000, 24]];
  var WARN_KM = 1000, WARN_D = 30, ROOT = 'G:\\My Drive\\Documents\\Car Documents';
  function id(p) { return p + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function N(n) { return (+n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }); }
  function M(n) { return (+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function addM(iso, m) { var d = new Date(iso + 'T00:00:00'); d.setMonth(d.getMonth() + (+m || 0)); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function days(iso) { return Math.round((new Date(iso + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 864e5); }
  function DT(d) { return d ? ((typeof fmtDate === 'function') ? fmtDate(d) : d) : '—'; }
  function veh(vid) { return ((window.D && D.vehicles) || []).find(function (v) { return v.id === vid; }) || null; }
  function items(v) { if (!Array.isArray(v.maint_items)) v.maint_items = DEF.map(function (x) { return { id: id('mi'), name: x[0], km: x[1], months: x[2] }; }); return v.maint_items; }
  function logs(v) { if (!Array.isArray(v.maint_log)) v.maint_log = []; autoKind(v); return v.maint_log; }
  // Dec 1 2026 (user): one-time auto type for OLD records (no kind yet) from note/extra text. Never touches records that already have a kind.
  function guessKind(l) { var t = String((l.note || '') + ' ' + (l.extra || '')).toLowerCase();
    if (/check\s*up|เช็คระยะ|service/.test(t) || (l.items || []).length) return 'service';
    if (/car\s*wash|ล้างรถ|เคลือบ|ขัดสี|wax/.test(t)) return 'wash';
    if (/tire|tyre|ยาง|เติมลม|inflation/.test(t)) return 'tire';
    if (/battery|แบต|remote|repair|ซ่อม|เปลี่ยน/.test(t)) return 'repair';
    if (/honda|toyota|ศูนย์/i.test(String(l.shop || ''))) return 'service';
    return 'other'; }
  function autoKind(v) { if (v._kindAuto) return; v._kindAuto = 1; var n = 0;
    (v.maint_log || []).forEach(function (l) { if (!l.kind) { l.kind = guessKind(l); n++; } });
    if (n) { try { saveD(); } catch (e) { } if (typeof toast === 'function') toast('✅ จัดประเภทบันทึกเก่าอัตโนมัติ ' + n + ' รายการ — แก้ได้ที่ ✏️'); } }
  function save() { try { saveD(); } catch (e) { } try { if (window.renderVehicles) renderVehicles(); } catch (e) { } }
  // ---- Dec 1 2026: shop master (id-based) + paid-with (card / account / cash, by id) ----
  // Dec 1 2026 (user): record type → sub-category in the vehicle cost summary (id stored, label shown)
  var KINDS = [['service', 'เช็คระยะ'], ['repair', 'ซ่อม'], ['wash', 'ล้างรถ'], ['tire', 'ยาง / เติมลม'], ['other', 'อื่น ๆ']];
  // Dec 22 2026: user-added types (D.vm_kinds = [[id,label]]) appended after the defaults
  function allKinds() { var X = (window.D && Array.isArray(D.vm_kinds)) ? D.vm_kinds : []; return KINDS.concat(X.filter(function (x) { return x && !KINDS.some(function (k) { return k[0] === x[0]; }); })); }
  window.VM_KINDS = KINDS; window.vmAllKinds = allKinds;
  function kindName(k) { var x = allKinds().find(function (z) { return z[0] === (k || 'service'); }); return x ? x[1] : (k || ''); }
  function shops() { if (!Array.isArray(D.vm_shops)) D.vm_shops = []; if (!D._vmShopMig) { D._vmShopMig = 1;   // one-time: old free-text shops → master list
      ((D.vehicles) || []).forEach(function (v) { (v.maint_log || []).forEach(function (l) { if (l.shop && !l.shop_id) l.shop_id = shopPick(l.shop); }); }); }
    return D.vm_shops; }
  function shopName(sid) { var s = (D.vm_shops || []).find(function (x) { return x.id === sid; }); return s ? s.name : ''; }
  function shopPick(txt) { txt = String(txt || '').trim(); if (!txt) return ''; var L = Array.isArray(D.vm_shops) ? D.vm_shops : (D.vm_shops = []);
    var s = L.find(function (x) { return String(x.name).trim().toLowerCase() === txt.toLowerCase(); }); if (s) return s.id;
    s = { id: id('sh'), name: txt }; L.push(s); return s.id; }
  function shopInput(l) { var L = shops().slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
    return '<input id="vm-shop" class="inp" list="vm-shop-dl" autocomplete="off" value="' + E(l.shop_id ? shopName(l.shop_id) : (l.shop || '')) + '" placeholder="พิมพ์ค้นหา หรือพิมพ์ชื่อใหม่">' +
      '<datalist id="vm-shop-dl">' + L.map(function (s) { return '<option value="' + E(s.name) + '"></option>'; }).join('') + '</datalist>'; }
  function payName(p) { if (!p) return ''; if (p === 'cash') return 'เงินสด / โอน';
    var m = /^(card|acct):(.+)$/.exec(p); if (!m) return p;
    if (m[1] === 'card') { try { if (typeof window.cardDisplayName === 'function') { var n = window.cardDisplayName(m[2]); if (n) return '💳 ' + n; } } catch (e) { }
      var c = (D.cards || []).find(function (x) { return x.id === m[2]; }); return '💳 ' + (c ? c.name : m[2]); }
    var a = (D.accounts || []).find(function (x) { return x.id === m[2]; }); var bn = a && a.bank ? ((typeof bankName === 'function') ? bankName(a.bank) : a.bank) : '';
    return '🏦 ' + (a ? (bn ? bn + ' · ' : '') + a.name : m[2]); }
  function payOpts(cur) { var o = '<option value="">— ไม่ระบุ —</option><option value="cash"' + (cur === 'cash' ? ' selected' : '') + '>เงินสด / โอน</option>';
    var C = (D.cards || []).filter(function (c) { return c.id; }).map(function (c) { return { v: 'card:' + c.id, n: payName('card:' + c.id) }; }).sort(function (a, b) { return a.n.localeCompare(b.n); });
    var A = (D.accounts || []).filter(function (a) { return a.id; }).map(function (a) { return { v: 'acct:' + a.id, n: payName('acct:' + a.id) }; }).sort(function (a, b) { return a.n.localeCompare(b.n); });
    if (C.length) o += '<optgroup label="บัตรเครดิต">' + C.map(function (x) { return '<option value="' + E(x.v) + '"' + (cur === x.v ? ' selected' : '') + '>' + E(x.n) + '</option>'; }).join('') + '</optgroup>';
    if (A.length) o += '<optgroup label="บัญชี">' + A.map(function (x) { return '<option value="' + E(x.v) + '"' + (cur === x.v ? ' selected' : '') + '>' + E(x.n) + '</option>'; }).join('') + '</optgroup>';
    return o; }
  // manage shops popup (rename / delete unused) — opened from ⚙️ next to the field
  window.vmShops = function () { var L = shops(), used = {}; ((D.vehicles) || []).forEach(function (v) { (v.maint_log || []).forEach(function (l) { if (l.shop_id) used[l.shop_id] = (used[l.shop_id] || 0) + 1; }); });
    var tmp = L.map(function (s) { return { id: s.id, name: s.name }; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    var o = document.createElement('div'); o.id = 'vm-sh-ov'; o.style.cssText = 'position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px';
    function body() { return '<div style="background:var(--bg2);border-radius:10px;padding:16px 18px;width:min(460px,96vw);max-height:85vh;overflow:auto"><b style="font-size:13px"><i class="fa-solid fa-store"></i> ร้าน / ศูนย์</b>' +
      '<table class="tbl" style="margin-top:8px"><thead><tr><th>ชื่อ</th><th class="r">ใช้</th><th></th></tr></thead><tbody>' +
      (tmp.map(function (s, i) { return '<tr><td><input class="inp vsh-n" data-i="' + i + '" value="' + E(s.name) + '" style="width:100%"></td><td class="r" style="font-size:10px">' + (used[s.id] || 0) + '</td><td>' +
        (used[s.id] ? '' : '<button class="del-btn" onclick="vmShDel(' + i + ')"><i class="fa-solid fa-trash"></i></button>') + '</td></tr>'; }).join('') || '<tr><td colspan="3" style="color:var(--text3);text-align:center;padding:10px">ยังไม่มี — พิมพ์ชื่อในช่องร้านแล้ว Save จะเพิ่มให้เอง</td></tr>') +
      '</tbody></table><div style="display:flex;justify-content:space-between;margin-top:12px"><button class="btn btn-ghost" onclick="document.getElementById(\'vm-sh-ov\').remove()">Cancel</button><button class="btn btn-primary" onclick="vmShSave()"><i class="fa-solid fa-check"></i> Save</button></div></div>'; }
    function read() { [].slice.call(o.querySelectorAll('.vsh-n')).forEach(function (e) { tmp[+e.dataset.i].name = e.value; }); }
    window.vmShDel = function (i) { read(); tmp.splice(i, 1); o.innerHTML = body(); };
    window.vmShSave = function () { read(); if (tmp.some(function (s) { return !String(s.name).trim(); })) { if (typeof toast === 'function') toast('ใส่ชื่อให้ครบ'); return; }
      D.vm_shops = tmp.map(function (s) { return { id: s.id, name: String(s.name).trim() }; }); save(); o.remove();
      var dl = document.getElementById('vm-shop-dl'); if (dl) dl.innerHTML = D.vm_shops.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (s) { return '<option value="' + E(s.name) + '"></option>'; }).join(''); };
    o.innerHTML = body(); o.addEventListener('mousedown', function (e) { if (e.target === o) o.remove(); }); document.body.appendChild(o); };

  function status(v, it) {
    var last = logs(v).filter(function (l) { return (l.items || []).indexOf(it.id) >= 0; }).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)) || (+b.odo || 0) - (+a.odo || 0); })[0];
    if (!last) return { st: 'none' };
    var r = { last: last }, s = 'ok';
    if (+it.km > 0 && +last.odo > 0) { r.nextKm = +last.odo + +it.km; if (+v.odo > 0) { r.kmLeft = r.nextKm - +v.odo; if (r.kmLeft < 0) s = 'over'; else if (r.kmLeft <= WARN_KM) s = 'soon'; } }
    if (+it.months > 0 && last.date) { r.nextDate = addM(last.date, it.months); r.dLeft = days(r.nextDate); if (r.dLeft < 0) s = 'over'; else if (r.dLeft <= WARN_D && s !== 'over') s = 'soon'; }
    r.st = s; return r;
  }
  var ST = { ok: ['✓ ปกติ', 'var(--success)'], soon: ['🟠 ใกล้ถึง', 'var(--warning)'], over: ['🔴 เกินกำหนด', 'var(--error)'], none: ['— ยังไม่มีประวัติ', 'var(--text3)'] };
  function badge(s) { var x = ST[s]; return '<span style="font-size:9px;font-weight:700;padding:1px 7px;border-radius:999px;border:1px solid ' + x[1] + ';color:' + x[1] + ';white-space:nowrap">' + x[0] + '</span>'; }
  function every(it) { var a = []; if (+it.km > 0) a.push(N(it.km) + ' กม.'); if (+it.months > 0) a.push(it.months + ' เดือน'); return a.join(' หรือ ') || '—'; }
  function left(r) {
    var a = [];
    if (r.kmLeft != null) a.push(r.kmLeft < 0 ? 'เกิน ' + N(-r.kmLeft) + ' กม.' : 'อีก ' + N(r.kmLeft) + ' กม.');
    else if (r.nextKm) a.push('ที่ ' + N(r.nextKm) + ' กม.');
    if (r.dLeft != null) a.push(r.dLeft < 0 ? 'เกิน ' + (-r.dLeft) + ' วัน' : 'อีก ' + r.dLeft + ' วัน');
    return a.join(' หรือ ');
  }

  // ---------- render (appended under the vehicle detail) ----------
  function card(v) {
    var IT = items(v), order = { over: 0, soon: 1, ok: 2, none: 3 };
    var rows = IT.map(function (it) { return { it: it, r: status(v, it) }; }).sort(function (a, b) { return order[a.r.st] - order[b.r.st]; });
    var h = '<div class="card" id="vm-card" data-vid="' + v.id + '"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px"><h2 style="margin:0"><i class="fa-solid fa-screwdriver-wrench"></i> Maintenance</h2>' +
      (v.odo ? '<span style="font-size:10px;color:var(--text3)">เลขไมล์ปัจจุบัน ' + N(v.odo) + ' กม.</span>' : '<span style="font-size:10px;color:var(--warning)">⚠️ ยังไม่มีเลขไมล์ปัจจุบัน — คำนวณได้แค่ตามเวลา</span>') +
      '<span style="flex:1"></span><button class="btn btn-ghost" style="font-size:11px;padding:3px 10px" onclick="vmItems(\'' + v.id + '\')"><i class="fa-solid fa-list-check"></i> ตั้งรายการ</button>' +
      '<button class="btn btn-primary" style="font-size:11px;padding:4px 12px" onclick="vmLog(\'' + v.id + '\',\'\')"><i class="fa-solid fa-plus"></i> บันทึกงานรถ</button></div>' +
      '<table class="tbl"><thead><tr><th>รายการ</th><th>ทุก</th><th>ครั้งล่าสุด</th><th>ครั้งถัดไป</th><th>สถานะ</th></tr></thead><tbody>' +
      rows.map(function (x) { var r = x.r;
        return '<tr><td style="font-weight:600">' + E(x.it.name) + '</td><td style="font-size:10px">' + every(x.it) + '</td>' +
          '<td style="font-size:10px">' + (r.last ? DT(r.last.date) + (r.last.odo ? ' · ' + N(r.last.odo) + ' กม.' : '') : '—') + '</td>' +
          '<td style="font-size:10px">' + (r.last ? [r.nextKm ? N(r.nextKm) + ' กม.' : '', r.nextDate ? DT(r.nextDate) : ''].filter(Boolean).join(' / ') + '<div style="color:var(--text3);font-size:9px">' + left(r) + '</div>' : '—') + '</td>' +
          '<td>' + badge(r.st) + '</td></tr>'; }).join('') +
      '</tbody></table>';
    var LG = logs(v).slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    var tot = LG.reduce(function (s, l) { return s + (+l.cost || 0); }, 0);
    h += '<div style="display:flex;align-items:center;gap:8px;margin:12px 0 4px"><b style="font-size:12px"><i class="fa-solid fa-clock-rotate-left"></i> ประวัติ</b><span style="font-size:10px;color:var(--text3)">' + LG.length + ' ครั้ง · รวม ฿' + M(tot) + '</span></div>' +
      '<table class="tbl"><thead><tr><th>วันที่</th><th>ประเภท</th><th class="r">เลขไมล์</th><th>ร้าน/ศูนย์</th><th>รายการที่ทำ</th><th class="r">ค่าใช้จ่าย</th><th>ไฟล์</th><th></th></tr></thead><tbody>' +
      (LG.map(function (l) {
        var nm = (l.items || []).map(function (i) { var it = IT.find(function (x) { return x.id === i; }); return it ? it.name : null; }).filter(Boolean);
        return '<tr><td style="font-size:10px;white-space:nowrap">' + DT(l.date) + '</td><td style="font-size:10px;white-space:nowrap">' + E(kindName(l.kind)) + '</td><td class="r" style="font-size:10px">' + (l.odo ? N(l.odo) : '—') + '</td><td style="font-size:10px">' + E(l.shop_id ? shopName(l.shop_id) : (l.shop || '')) + (l.pay_with ? '<div style="font-size:9px;color:var(--text3)">' + E(payName(l.pay_with)) + '</div>' : '') + '</td>' +
          '<td style="font-size:10px">' + E(nm.concat(l.extra ? [l.extra] : []).join(', ')) + (l.note ? '<div style="color:var(--text3);font-size:9px">' + E(l.note) + '</div>' : '') + '</td>' +
          '<td class="r" style="font-family:var(--mono);font-size:10px">' + (l.cost ? '฿' + M(l.cost) : '—') + '</td>' +
          '<td>' + (l.files || []).map(function (p, i) { return '<a href="#" title="' + E(p) + '" onclick="return vmOpen(event,\'' + v.id + '\',\'' + l.id + '\',' + i + ')"><i class="fa-solid fa-file-lines"></i></a> '; }).join('') + '</td>' +
          '<td style="white-space:nowrap"><button class="btn btn-ghost" style="font-size:10px;padding:2px 7px;margin-right:4px" onclick="vmLog(\'' + v.id + '\',\'' + l.id + '\')"><i class="fa-solid fa-pen"></i></button>' +
          '<button class="del-btn" onclick="vmLogDel(\'' + v.id + '\',\'' + l.id + '\')"><i class="fa-solid fa-trash"></i></button></td></tr>';
      }).join('') || '<tr><td colspan="8" style="text-align:center;color:var(--text3);padding:12px">ยังไม่มีประวัติ — กด บันทึกงานรถ</td></tr>') + '</tbody></table></div>';
    return h;
  }
  function mount() {
    var el = document.getElementById('vehicles-content'); if (!el || !window.D) return;
    var b = el.querySelector('button[onclick^="vhEdit(\'"]:not([onclick="vhEdit(\'\')"])'); if (!b) return;
    var m = /vhEdit\('([^']+)'\)/.exec(b.getAttribute('onclick')); var v = m && veh(m[1]); if (!v) return;
    var c = el.querySelector('#vm-card');
    if (c && c.getAttribute('data-vid') === v.id && c._sig === sig(v)) return;
    var d = document.createElement('div'); d.innerHTML = card(v); var n = d.firstElementChild || d.firstChild; if (!n) return; n._sig = sig(v);   // Dec 22 2026: firstChild could be a text node → _sig never matched → card rebuilt every 600 ms (page felt slow)
    if (c) c.replaceWith(n); else el.appendChild(n);
  }
  function sig(v) { return JSON.stringify([v.odo, v.maint_items, v.maint_log]); }

  // ---------- popups (UI standard: Cancel left / ✓ Save right, Enter/Esc) ----------
  // after Manage items (stacked) → rebuild the checkbox list in the open log popup, keep ticks
  function refreshItemsInLog() { var lo = document.getElementById('vm-ov'); if (!lo) return; var a = lo.querySelector('#vm-it-add'); if (!a) return; var box = a.parentNode;
    var m = /vmItQuick\('([^']+)'\)/.exec(a.getAttribute('onclick') || ''), v = m && veh(m[1]); if (!v) return;
    var on = {}; box.querySelectorAll('.vm-it:checked').forEach(function (x) { on[x.value] = 1; }); box.querySelectorAll('label').forEach(function (x) { if (x.querySelector('.vm-it')) x.remove(); });
    items(v).forEach(function (it) { a.insertAdjacentHTML('beforebegin', '<label style="font-size:11px;display:flex;align-items:center;gap:5px"><input type="checkbox" class="vm-it" value="' + it.id + '"' + (on[it.id] ? ' checked' : '') + '> ' + E(it.name) + '</label>'); }); }
  function pop(title, body, onSave, wide) {
    // Dec 22 2026: window._vmStack = open on top of the current popup (e.g. Manage items from the log) instead of replacing it
    var stack = window._vmStack && document.getElementById('vm-ov'); window._vmStack = 0; var o = stack ? null : document.getElementById('vm-ov'); if (o) o.remove();
    o = document.createElement('div'); o.id = stack ? 'vm-ov2' : 'vm-ov'; o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10040;display:flex;align-items:center;justify-content:center;padding:16px';
    var dn = null; o.addEventListener('mousedown', function (e) { dn = e.target; }); o.addEventListener('mouseup', function (e) { if (dn === o && e.target === o) o.remove(); dn = null; });
    o.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(' + (wide || 520) + 'px,96vw);max-height:90vh;overflow:auto;box-shadow:0 10px 40px rgba(0,0,0,.3)">' +
      '<h3 style="margin:0 0 12px;font-size:14px">' + title + '</h3>' + body + '<div id="vm-err" style="color:var(--error);font-size:10px;min-height:14px"></div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:6px"><button class="btn btn-ghost" id="vm-no">Cancel</button><button class="btn btn-primary" id="vm-yes"><i class="fa-solid fa-check"></i> Save</button></div>' +
      '<div style="font-size:9px;color:var(--text3);margin-top:6px">Enter = Save · Esc = Cancel</div></div>';
    document.body.appendChild(o);
    var ok = function () { var e = onSave(); if (e) { o.querySelector('#vm-err').textContent = e; return; } o.remove(); if (stack) refreshItemsInLog(); };
    o.querySelector('#vm-no').onclick = function () { o.remove(); };
    o.querySelector('#vm-yes').onclick = ok; if (stack) o.style.zIndex = 10050;
    o.addEventListener('keydown', function (e) { if (stack) e.stopPropagation(); if (e.key === 'Escape') o.remove(); if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); ok(); } });
    setTimeout(function () { var f = o.querySelector('input,select'); if (f) f.focus(); }, 30);
  }
  function fld(lbl, html) { return '<div style="display:flex;flex-direction:column;gap:3px"><label style="font-size:10px;color:var(--text3)">' + lbl + '</label>' + html + '</div>'; }
  function g(i) { var e = document.getElementById(i); return e ? e.value : ''; }


  // Dec 22 2026: add a maintenance item right from the log popup (themed inline input — no native prompt)

  window.vmKindQuick = function (sel) { var prev = sel._prev || 'service'; sel.value = prev; if (document.getElementById('vm-kd-new')) return;
    sel.insertAdjacentHTML('afterend', '<span id="vm-kd-new" style="display:flex;gap:4px;align-items:center;margin-top:4px"><input class="inp" id="vm-kd-nm" placeholder="Type name" style="flex:1;font-size:11px;height:28px"><button class="btn btn-ghost" id="vm-kd-x" style="font-size:11px;padding:2px 8px">Cancel</button><button class="btn btn-primary" id="vm-kd-ok" style="font-size:11px;padding:2px 8px">✓ Add</button></span>');
    var nm = document.getElementById('vm-kd-nm'); nm.focus(); var done = function () { var w = document.getElementById('vm-kd-new'); if (w) w.remove(); };
    var ok = function () { var n = nm.value.trim(); if (!n) { nm.focus(); return; } var ex = allKinds().find(function (k) { return String(k[1]).trim().toLowerCase() === n.toLowerCase(); }), kid;
      if (ex) kid = ex[0]; else { if (!Array.isArray(D.vm_kinds)) D.vm_kinds = []; kid = 'k' + Date.now().toString(36); D.vm_kinds.push([kid, n]); try { saveD(); } catch (e) { }
        var o = document.createElement('option'); o.value = kid; o.textContent = n; sel.insertBefore(o, sel.querySelector('option[value="__add"]')); }
      sel.value = kid; sel._prev = kid; done(); };
    document.getElementById('vm-kd-ok').onclick = function (e) { e.preventDefault(); ok(); }; document.getElementById('vm-kd-x').onclick = function (e) { e.preventDefault(); done(); };
    document.getElementById('vm-kd-new').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); ok(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(); } }, true); };
  document.addEventListener('focusin', function (e) { if (e.target && e.target.id === 'vm-kind' && e.target.value !== '__add') e.target._prev = e.target.value; });
  window.vmItQuick = function (vid) { var v = veh(vid), a = document.getElementById('vm-it-add'); if (!v || !a || document.getElementById('vm-it-new')) return;
    a.insertAdjacentHTML('beforebegin', '<span id="vm-it-new" style="display:inline-flex;gap:4px;align-items:center"><input class="inp" id="vm-it-nm" placeholder="Item name" style="width:150px;font-size:11px;height:28px"><input class="inp" id="vm-it-km" type="number" placeholder="km" style="width:70px;font-size:11px;height:28px"><input class="inp" id="vm-it-mo" type="number" placeholder="months" style="width:70px;font-size:11px;height:28px"><button class="btn btn-ghost" id="vm-it-x" style="font-size:11px;padding:2px 8px">Cancel</button><button class="btn btn-primary" id="vm-it-ok" style="font-size:11px;padding:2px 8px">✓ Add</button></span>');
    a.style.display = 'none'; var nm = document.getElementById('vm-it-nm'); nm.focus();
    var done = function () { var w = document.getElementById('vm-it-new'); if (w) w.remove(); a.style.display = ''; };
    var ok = function () { var n = nm.value.trim(); if (!n) { nm.focus(); return; } var IT = items(v), ex = IT.find(function (x) { return String(x.name).trim().toLowerCase() === n.toLowerCase(); });
      var it = ex || { id: id('mi'), name: n, km: +document.getElementById('vm-it-km').value || 0, months: +document.getElementById('vm-it-mo').value || 0 }; if (!ex) { IT.push(it); (window._vmPendIt = window._vmPendIt || []).push(it); }
      done(); var box = a.parentNode, cb = box.querySelector('.vm-it[value="' + it.id + '"]');
      if (!cb) { a.insertAdjacentHTML('beforebegin', '<label style="font-size:11px;display:flex;align-items:center;gap:5px"><input type="checkbox" class="vm-it" value="' + it.id + '" checked> ' + E(it.name) + '</label>'); } else cb.checked = true; };
    document.getElementById('vm-it-ok').onclick = function (e) { e.preventDefault(); ok(); }; document.getElementById('vm-it-x').onclick = function (e) { e.preventDefault(); done(); };
    document.getElementById('vm-it-new').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); ok(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(); } }, true); };
  window.vmLog = function (vid, lid) {
    var v = veh(vid); if (!v) return; var IT = items(v), l = logs(v).find(function (x) { return x.id === lid; }) || { date: today(), odo: v.odo || '', items: [], files: [] };
    var body = '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
      fld('วันที่', '<input type="date" id="vm-date" class="inp" value="' + E(l.date) + '">') +
      fld('เลขไมล์ (กม.)', '<input id="vm-odo" class="inp" inputmode="numeric" value="' + E(l.odo) + '" placeholder="' + (v.odo ? 'ล่าสุด ' + N(v.odo) : '') + '">') +
      fld('ร้าน / ศูนย์ <a href="#" onclick="vmShops();return false" title="จัดการรายชื่อร้าน" style="margin-left:4px"><i class="fa-solid fa-gear"></i></a>', shopInput(l)) +
      fld('ค่าใช้จ่าย (฿)', '<div style="display:flex;gap:6px"><input id="vm-cost" class="inp" style="flex:1" inputmode="decimal" placeholder="พิมพ์ 1200+350+80 ได้" value="' + (l.cost ? (+l.cost).toFixed(2) : '') + '" onblur="vmCalcFix(this)"><button type="button" class="btn btn-ghost" title="เครื่องคิดเลข รวมหลายบิล" onclick="vmCalc()"><i class="fa-solid fa-calculator"></i></button></div>') +
      fld('จ่ายด้วย', '<select id="vm-pay" class="sel" style="width:100%">' + payOpts(l.pay_with || '') + '</select>') +
      fld('ประเภท', '<select id="vm-kind" class="sel" style="width:100%" onchange="if(this.value===\'__add\')vmKindQuick(this)">' + allKinds().map(function (k) { return '<option value="' + k[0] + '"' + ((l.kind || 'service') === k[0] ? ' selected' : '') + '>' + k[1] + '</option>'; }).join('') + '<option value="__add">+ Add type…</option></select>') + '</div>' +
      '<div style="margin-top:10px">' + fld('รายการที่ทำ (เลือกได้หลายข้อ)', '<div style="display:flex;flex-wrap:wrap;gap:6px 14px;padding:6px 0">' +
        IT.map(function (it) { return '<label style="font-size:11px;display:flex;align-items:center;gap:5px"><input type="checkbox" class="vm-it" value="' + it.id + '"' + ((l.items || []).indexOf(it.id) >= 0 ? ' checked' : '') + '> ' + E(it.name) + '</label>'; }).join('') + '<a href="#" id="vm-it-add" onclick="vmItQuick(\'' + E(vid) + '\');return false" style="font-size:11px;align-self:center">+ Add item</a><a href="#" onclick="window._vmStack=1;vmItems(\'' + E(vid) + '\');return false" title="Manage items (name / km / months)" style="font-size:11px;align-self:center">⚙️ Manage items</a></div>') + '</div>' +
      '<div style="margin-top:6px">' + fld('ไฟล์ใบเสร็จ', '<div style="display:flex;gap:8px;align-items:flex-start"><textarea id="vm-files" class="inp" rows="2" style="flex:1;font-size:10px" placeholder="กด Browse เลือกได้หลายไฟล์">' + E((l.files || []).join('\n')) + '</textarea>' +
        '<label class="btn btn-ghost" style="font-size:11px;cursor:pointer"><i class="fa-solid fa-folder-open"></i> Browse<input type="file" multiple style="display:none" onchange="vmPicked(this,\'' + v.id + '\')"></label></div>' +
        '<div id="vm-dir" style="font-size:9px;color:var(--text3)">📁 ' + ROOT + '\\' + E(v.folder || v.plate || v.name || '') + '\\Maintenance</div>') + '</div>' +
      '<div style="margin-top:10px">' + fld('งาน / อะไหล่อื่น ๆ (นอกรอบ)', '<input id="vm-extra" class="inp" value="' + E(l.extra || '') + '" placeholder="เช่น เปลี่ยนมอเตอร์น้ำฉีดกระจก">') + '</div>' +
      '<div style="margin-top:10px">' + fld('หมายเหตุ', '<input id="vm-note" class="inp" value="' + E(l.note || '') + '">') + '</div>';
    pop('<i class="fa-solid fa-screwdriver-wrench"></i> ' + (lid ? 'แก้' : '') + 'บันทึกงานรถ · ' + E(v.name || v.plate), body, function () {
      var d = g('vm-date'), odo = parseFloat(String(g('vm-odo')).replace(/,/g, '')) || 0, its = [].slice.call(document.querySelectorAll('.vm-it:checked')).map(function (x) { return x.value; });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return 'เลือกวันที่';
      if (!its.length && !g('vm-extra').trim() && (g('vm-kind') || 'service') === 'service') return 'เลือกรายการที่ทำอย่างน้อย 1 ข้อ';   // only "เช็คระยะ" needs items
      // Dec 22 2026: re-read the vehicle — a sync after quick-add may have replaced D (old object → save lost)
      v = veh(vid) || v; var _l2 = lid && logs(v).find(function (x) { return x.id === lid; }); if (lid && _l2) l = _l2;
      var rec = lid ? l : { id: id('ml') };
      var sid = shopPick(g('vm-shop'));   // Dec 1 2026: shop by id (new name → added to master list)
      rec.date = d; rec.odo = odo || ''; rec.shop_id = sid; rec.shop = sid ? shopName(sid) : ''; rec.cost = calcEval(g('vm-cost')) || parseFloat(String(g('vm-cost')).replace(/,/g, '')) || 0;
      rec.pay_with = g('vm-pay') || ''; rec.kind = g('vm-kind') || 'service';
      rec.items = its; rec.extra = g('vm-extra').trim(); rec.note = g('vm-note').trim(); rec.files = g('vm-files').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
      (window._vmPendIt || []).forEach(function (it) { var I2 = items(v); if (!I2.some(function (x) { return x.id === it.id; })) I2.push(it); }); window._vmPendIt = [];
      if (!lid) logs(v).push(rec);
      if (odo > (+v.odo || 0)) { v.odo = odo; v.odo_date = d; }
      save(); if (typeof toast === 'function') toast('✅ บันทึกงานรถแล้ว'); return '';
    }, 600);
  };
  window.vmLogDel = function (vid, lid) {
    var v = veh(vid); if (!v) return; var l = logs(v).find(function (x) { return x.id === lid; }); if (!l) return;
    cmConfirm('ลบประวัติเช็คระยะวันที่ ' + DT(l.date) + '?\n(ไฟล์ในเครื่องไม่ถูกลบ)', function () { v.maint_log = logs(v).filter(function (x) { return x.id !== lid; }); save(); }, { title: 'Delete maintenance record', danger: true });
  };
  window.vmItems = function (vid) {
    var v = veh(vid); if (!v) return; var tmp = JSON.parse(JSON.stringify(items(v)));
    function rowsH() { return tmp.map(function (it, i) { return '<tr><td><input class="inp vmi-n" data-i="' + i + '" value="' + E(it.name) + '" style="width:100%"></td>' +
      '<td><input class="inp vmi-k" data-i="' + i + '" inputmode="numeric" value="' + (it.km || '') + '" placeholder="—" style="width:90px"></td>' +
      '<td><input class="inp vmi-m" data-i="' + i + '" inputmode="numeric" value="' + (it.months || '') + '" placeholder="—" style="width:60px"></td>' +
      '<td><button class="del-btn" onclick="vmItemDel(' + i + ')"><i class="fa-solid fa-trash"></i></button></td></tr>'; }).join(''); }
    function read() { [].slice.call(document.querySelectorAll('.vmi-n')).forEach(function (e) { var i = +e.dataset.i; tmp[i].name = e.value; tmp[i].km = parseFloat(String(document.querySelector('.vmi-k[data-i="' + i + '"]').value).replace(/,/g, '')) || 0; tmp[i].months = parseFloat(document.querySelector('.vmi-m[data-i="' + i + '"]').value) || 0; }); }
    function redraw() { document.getElementById('vmi-body').innerHTML = rowsH(); }
    window.vmItemDel = function (i) { read(); var it = tmp[i]; var used = logs(v).some(function (l) { return (l.items || []).indexOf(it.id) >= 0; });
      if (used) { alert('"' + it.name + '" มีในประวัติแล้ว ลบไม่ได้ (ประวัติจะเสีย)\nแก้ชื่อหรือรอบได้'); return; } tmp.splice(i, 1); redraw(); };
    window.vmItemAdd = function () { read(); tmp.push({ id: id('mi'), name: '', km: 0, months: 0 }); redraw(); var n = document.querySelectorAll('.vmi-n'); if (n.length) n[n.length - 1].focus(); };
    pop('<i class="fa-solid fa-list-check"></i> รายการเช็คระยะ · ' + E(v.name || v.plate),
      '<div style="font-size:10px;color:var(--text3);margin-bottom:6px">ครบกำหนดเมื่อถึง กม. <b>หรือ</b> เวลา อย่างใดอย่างหนึ่งก่อน · เว้นว่าง = ไม่ใช้เงื่อนไขนั้น</div>' +
      '<table class="tbl"><thead><tr><th>รายการ</th><th>ทุก (กม.)</th><th>ทุก (เดือน)</th><th></th></tr></thead><tbody id="vmi-body">' + rowsH() + '</tbody></table>' +
      '<button class="btn btn-ghost" style="font-size:11px;margin-top:6px" onclick="vmItemAdd()"><i class="fa-solid fa-plus"></i> เพิ่มรายการ</button>',
      function () { read(); if (tmp.some(function (x) { return !String(x.name).trim(); })) return 'ใส่ชื่อรายการให้ครบ';
        v = veh(vid) || v; v.maint_items = tmp; save(); return ''; }, 560);   // Dec 22 2026: km/months optional (0 = no schedule, e.g. one-off parts)
  };
  window.vmPicked = async function (el, vid) {
    var fs = el && el.files ? [].slice.call(el.files) : []; el.value = ''; if (!fs.length) return;
    var v = veh(vid), out = document.getElementById('vm-files'), info = document.getElementById('vm-dir'), fold = (v && (v.folder || v.plate || v.name)) || 'Vehicle';
    try {
      var root = await window.cmFolder('car_docs'), dir = await (await root.getDirectoryHandle(fold, { create: true })).getDirectoryHandle('Maintenance', { create: true });
      var cur = out.value.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
      for (var k = 0; k < fs.length; k++) {
        info.textContent = '⏳ กำลัง copy ' + (k + 1) + '/' + fs.length + ' …';
        var nm = fs[k].name, dot = nm.lastIndexOf('.'), b = dot > 0 ? nm.slice(0, dot) : nm, x = dot > 0 ? nm.slice(dot) : '', n = nm, i = 2;
        while (true) { try { await dir.getFileHandle(n); n = b + ' (' + (i++) + ')' + x; } catch (e) { break; } }
        var w = await (await dir.getFileHandle(n, { create: true })).createWritable(); await w.write(fs[k]); await w.close();
        cur.push(ROOT + '\\' + fold + '\\Maintenance\\' + n);
      }
      out.value = cur.join('\n'); info.textContent = '✅ copy แล้ว ' + fs.length + ' ไฟล์ → 📁 ' + ROOT + '\\' + fold + '\\Maintenance';
    } catch (e) { info.textContent = '⚠️ copy ไม่สำเร็จ: ' + (e && e.message || e); }
  };
  window.vmOpen = function (ev, vid, lid, i) {
    ev.preventDefault(); var v = veh(vid), l = v && logs(v).find(function (x) { return x.id === lid; }), p = l && (l.files || [])[i]; if (!p) return false;
    if (typeof utilViewDoc === 'function') utilViewDoc(p); else window.open('file:///' + p.replace(/\\/g, '/'));
    return false;
  };
  window.vmStatus = status; // for calendar / alerts later
  setInterval(function () { try { mount(); } catch (e) { console.warn('vehmaint', e); } }, 600);
  // Dec 1 2026 (user): cost calculator — type "1200+350+80" in the field (auto-sums on blur), or 🧮 → add bills one by one
  function calcEval(s) { s = String(s || '').replace(/,/g, '').replace(/[x×]/gi, '*').replace(/÷/g, '/'); if (!/^[\d+\-*/.()\s]+$/.test(s)) return null;
    var t = s.match(/\d+(?:\.\d+)?|[+\-*/()]/g) || [], p = 0;   // tiny safe parser (no eval)
    function ex() { var v = te(); while (t[p] === '+' || t[p] === '-') { var o = t[p++], r = te(); v = o === '+' ? v + r : v - r; } return v; }
    function te() { var v = fa(); while (t[p] === '*' || t[p] === '/') { var o = t[p++], r = fa(); v = o === '*' ? v * r : v / r; } return v; }
    function fa() { var x = t[p++]; if (x === '(') { var v = ex(); p++; return v; } if (x === '-') return -fa(); return parseFloat(x) || 0; }
    try { var r = ex(); return isFinite(r) ? Math.round(r * 100) / 100 : null; } catch (e) { return null; } }
  window.vmCalcFix = function (el) { if (!el || !/[+\-*/x×÷]/i.test(String(el.value).replace(/^-/, ''))) return; var r = calcEval(el.value); if (r != null) el.value = r.toFixed(2); };
  window.vmCalc = function () { var tgt = document.getElementById('vm-cost'); if (!tgt) return; var L = [];
    var cur = parseFloat(String(tgt.value).replace(/,/g, '')); if (cur > 0) L.push(cur);
    var o = document.createElement('div'); o.id = 'vm-calc-ov'; o.style.cssText = 'position:fixed;inset:0;z-index:10060;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;padding:16px';
    function tot() { return Math.round(L.reduce(function (s, x) { return s + x; }, 0) * 100) / 100; }
    function draw() { o.innerHTML = '<div style="background:var(--bg2);border-radius:10px;padding:14px 16px;width:300px;max-width:100%;box-shadow:0 10px 30px rgba(0,0,0,.3)"><b style="font-size:13px"><i class="fa-solid fa-calculator"></i> รวมหลายบิล</b>' +
      '<div style="max-height:200px;overflow:auto;margin:8px 0">' + (L.map(function (x, i) { return '<div style="display:flex;justify-content:space-between;font-family:var(--mono);font-size:11px;padding:2px 0;border-bottom:1px dashed var(--border)"><span>' + (i + 1) + '.</span><span>฿' + M(x) + ' <a href="#" onclick="vmCalcDel(' + i + ');return false" style="color:var(--error)">✕</a></span></div>'; }).join('') || '<div style="font-size:10px;color:var(--text3)">ยังไม่มีบิล</div>') + '</div>' +
      '<input id="vm-calc-in" class="inp" style="width:100%;box-sizing:border-box" inputmode="decimal" placeholder="ยอดบิล แล้ว Enter (พิมพ์ 100+50 ได้)">' +
      '<div style="display:flex;justify-content:space-between;font-weight:700;margin:8px 0"><span>รวม</span><span style="font-family:var(--mono)">฿' + M(tot()) + '</span></div>' +
      '<div style="display:flex;justify-content:space-between"><button class="btn btn-ghost" onclick="document.getElementById(\'vm-calc-ov\').remove()">Cancel</button><button class="btn btn-primary" onclick="vmCalcOk()"><i class="fa-solid fa-check"></i> ใช้ยอดนี้</button></div></div>';
      var i = document.getElementById('vm-calc-in'); i.focus();
      i.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') o.remove(); if (e.key === 'Enter') { e.preventDefault(); if (!i.value.trim()) { vmCalcOk(); return; } var r = calcEval(i.value); if (r != null && r !== 0) { L.push(r); draw(); } } }); }
    window.vmCalcDel = function (i) { L.splice(i, 1); draw(); };
    window.vmCalcOk = function () { var i = document.getElementById('vm-calc-in'), r = i && i.value.trim() ? calcEval(i.value) : null; if (r) L.push(r); tgt.value = tot().toFixed(2); o.remove(); tgt.focus(); };
    o.addEventListener('mousedown', function (e) { if (e.target === o) o.remove(); }); document.body.appendChild(o); draw(); };
  // Dec 1 2026 (user): Setup › Vehicles › "ร้าน / ศูนย์" card — same master list as the ⚙️ popup (D.vm_shops, by id)
  function shopCard() {
    var host = document.getElementById('setup-x-veh') || document.getElementById('setup-veh'); if (!host || !window.D) return;
    var c = document.getElementById('vm-shop-card');
    var used = {}; ((D.vehicles) || []).forEach(function (v) { (v.maint_log || []).forEach(function (l) { if (l.shop_id) used[l.shop_id] = (used[l.shop_id] || 0) + 1; }); });
    var L = shops().slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
    var sg = JSON.stringify([L, used]); if (c && c._sg === sg && host.contains(c)) return;
    if (!c || !host.contains(c)) { c = document.createElement('div'); c.id = 'vm-shop-card'; c.className = 'card'; c.style.marginTop = '10px'; host.appendChild(c); }
    c._sg = sg;
    c.innerHTML = '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><h2 style="margin:0"><i class="fa-solid fa-store"></i> ร้าน / ศูนย์</h2><span style="flex:1"></span>' +
      '<button class="btn btn-primary" style="font-size:11px;padding:4px 12px" onclick="vmShopAdd()"><i class="fa-solid fa-plus"></i> Add</button></div>' +
      '<p class="text-muted" style="font-size:10px;margin-bottom:6px">ใช้เป็นตัวเลือกในบันทึกงานรถ · แก้ชื่อแล้วทุกบันทึกเปลี่ยนตาม · ลบได้เฉพาะที่ยังไม่ถูกใช้</p>' +
      '<table class="tbl"><thead><tr><th>ชื่อ</th><th class="r">ใช้ (ครั้ง)</th><th></th></tr></thead><tbody>' +
      (L.map(function (s) { return '<tr><td>' + E(s.name) + '</td><td class="r">' + (used[s.id] || 0) + '</td><td style="white-space:nowrap"><button class="btn btn-ghost" style="font-size:10px;padding:2px 7px;margin-right:4px" title="Edit" onclick="vmShopEdit(\'' + s.id + '\')"><i class="fa-solid fa-pen"></i></button>' +
        (used[s.id] ? '' : '<button class="del-btn" onclick="vmShopDelId(\'' + s.id + '\')"><i class="fa-solid fa-trash"></i></button>') + '</td></tr>'; }).join('') ||
       '<tr><td colspan="3" style="text-align:center;color:var(--text3);padding:12px">ยังไม่มีร้าน</td></tr>') + '</tbody></table>';
  }
  function shopPop(title, val, onOk) { pop(title, fld('ชื่อร้าน / ศูนย์ *', '<input id="vm-sh-name" class="inp" value="' + E(val || '') + '">'), function () { var n = g('vm-sh-name').trim(); if (!n) return 'ใส่ชื่อ'; var dup = (D.vm_shops || []).some(function (x) { return x.name.trim().toLowerCase() === n.toLowerCase() && x.name !== val; }); if (dup) return 'มีชื่อนี้แล้ว'; onOk(n); save(); shopCard(); }); }
  window.vmShopAdd = function () { shopPop('<i class="fa-solid fa-plus"></i> เพิ่มร้าน / ศูนย์', '', function (n) { shops().push({ id: id('sh'), name: n }); }); };
  window.vmShopEdit = function (sid) { var s = shops().find(function (x) { return x.id === sid; }); if (!s) return; shopPop('<i class="fa-solid fa-pen"></i> แก้ร้าน / ศูนย์', s.name, function (n) { s.name = n; ((D.vehicles) || []).forEach(function (v) { (v.maint_log || []).forEach(function (l) { if (l.shop_id === sid) l.shop = n; }); }); }); };
  window.vmShopDelId = function (sid) { var s = shops().find(function (x) { return x.id === sid; }); if (!s) return; cmConfirm('ลบร้าน "' + s.name + '"?', function () { D.vm_shops = shops().filter(function (x) { return x.id !== sid; }); save(); shopCard(); }, { title: 'Delete shop', danger: true }); };
  setInterval(function () { try { shopCard(); } catch (e) { console.warn('vm shop card', e); } }, 700);
})();
