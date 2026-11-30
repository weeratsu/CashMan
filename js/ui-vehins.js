/* ui-vehins.js v1 (Nov 29 2026) — Vehicles: Insurance details card. Separate file.
 * Data on each vehicle: v.insurance = [{id, kind ('ชั้น 1','2+','3+','พ.ร.บ.',…), company, policy_no, start, end, premium,
 *   sum_insured, deductible, repair ('ศูนย์'|'อู่'), broker, phone, note}]
 * Card: current policy per kind (status pill: ✓ คุ้มครอง / 🟠 ใกล้หมด ≤60 วัน / 🔴 หมดอายุ) + history table; icon actions, delete last.
 * Company / broker use typeable dropdowns from masters D.ins_companies / D.ins_brokers (auto-grow).
 */
(function () {
  var KINDS = ['ชั้น 1', 'ชั้น 2+', 'ชั้น 2', 'ชั้น 3+', 'ชั้น 3', 'พ.ร.บ.'];
  var DEF_CO = ['Allianz Ayudhya', 'AIA', 'Viriyah', 'Dhipaya', 'Bangkok Insurance', 'Thaivivat', 'MSIG', 'Tokio Marine', 'Muang Thai', 'LMG', 'Krungthai Panich'];
  function id() { return 'vi' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function N(n, d) { return (+n || 0).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function days(iso) { return Math.round((new Date(iso + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 864e5); }
  function addY(iso) { var d = new Date(iso + 'T00:00:00'); d.setFullYear(d.getFullYear() + 1); return d.toISOString().slice(0, 10); }
  function DT(d) { return d ? ((typeof fmtDate === 'function') ? fmtDate(d) : d) : '—'; }
  function veh(vid) { return ((window.D && D.vehicles) || []).find(function (v) { return v.id === vid; }) || null; }
  function pols(v) { if (!Array.isArray(v.insurance)) v.insurance = []; return v.insurance; }
  function mst(k, def) { if (!Array.isArray(D[k])) D[k] = def.slice(); return D[k]; }
  function dl(idn, arr) { return '<datalist id="' + idn + '">' + arr.slice().sort(function (a, b) { return a.localeCompare(b); }).map(function (x) { return '<option value="' + E(x) + '">'; }).join('') + '</datalist>'; }
  function save() { try { saveD(); } catch (e) { } try { if (window.renderVehicles) renderVehicles(); } catch (e) { } }
  function st(p) {
    if (!p.end) return ['—', '#6b7280'];
    var d = days(p.end); if (p.start && days(p.start) > 0) return ['⏳ ยังไม่เริ่ม', '#7c3aed'];
    if (d < 0) return ['หมดอายุ', '#dc2626']; if (d <= 60) return ['ใกล้หมด · ' + d + ' วัน', '#d97706']; return ['✓ คุ้มครอง · ' + d + ' วัน', '#16a34a'];
  }
  function pill(s) { return '<span style="display:inline-block;font-size:10.5px;font-weight:600;padding:2px 10px;border-radius:999px;white-space:nowrap;border:1px solid color-mix(in srgb,' + s[1] + ' 35%,transparent);background:color-mix(in srgb,' + s[1] + ' 12%,transparent);color:' + s[1] + '">' + s[0] + '</span>'; }
  // installments linked by name (e.g. "Car Insurance - Weerat")
  function linkInst(p) { var n = String(p.inst || '').trim().toLowerCase(); if (!n) return null; return (D.installments || []).find(function (x) { return String(x.name || '').trim().toLowerCase() === n; }) || null; }

  function card(v) {
    var P = pols(v).slice().sort(function (a, b) { return String(b.end || '').localeCompare(String(a.end || '')); });
    var cur = {}; P.forEach(function (p) { var k = p.kind || '—'; if (!cur[k] && !(p.start && days(p.start) > 0)) cur[k] = p; });
    var ico = 'background:none;border:none;cursor:pointer;color:var(--text3);padding:2px 4px;font-size:12px';
    var tile = function (p) { var s = st(p), li = linkInst(p);
      return '<div style="flex:1;min-width:240px;border:1px solid var(--border);border-radius:10px;padding:10px 12px">' +
        '<div style="display:flex;align-items:center;gap:8px"><b style="font-size:13px">' + E(p.kind || 'ประกัน') + '</b>' + pill(s) + '</div>' +
        '<div style="font-size:12px;margin-top:4px">' + E(p.company || '—') + (p.policy_no ? ' <span style="color:var(--text3);font-size:10px">#' + E(p.policy_no) + '</span>' : '') + '</div>' +
        '<div style="display:grid;grid-template-columns:auto 1fr;gap:2px 10px;font-size:11px;margin-top:6px;color:var(--text2,var(--text))">' +
        [['คุ้มครอง', DT(p.start) + ' → ' + DT(p.end)], ['เบี้ย', p.premium ? '฿' + N(p.premium, 2) : '—'], ['ทุนประกัน', p.sum_insured ? '฿' + N(p.sum_insured) : '—'],
          ['ค่าเสียหายส่วนแรก', p.deductible ? '฿' + N(p.deductible) : 'ไม่มี'], ['ซ่อม', p.repair || '—'], ['ตัวแทน/โบรก', E([p.broker, p.phone].filter(Boolean).join(' · ') || '—')],
          ['การจ่าย', li ? E(li.name) + ' · ' + (li.periods || 1) + ' งวด (' + E(li.status || '') + ')' : (p.inst ? '<span style="color:var(--text3)">' + E(p.inst) + ' (ไม่พบ)</span>' : '—')]]
          .map(function (a) { return '<span style="color:var(--text3)">' + a[0] + '</span><span>' + a[1] + '</span>'; }).join('') + '</div>' +
        (p.note ? '<div style="font-size:10px;color:var(--text3);margin-top:4px">📝 ' + E(p.note) + '</div>' : '') +
        '<div style="display:flex;justify-content:flex-end;margin-top:4px"><button style="' + ico + '" title="ต่ออายุ (คัดลอกเป็นปีถัดไป)" onclick="viRenew(\'' + v.id + '\',\'' + p.id + '\')"><i class="fa-solid fa-rotate-right"></i></button>' +
        '<button style="' + ico + '" title="แก้ไข" onclick="viEdit(\'' + v.id + '\',\'' + p.id + '\')"><i class="fa-solid fa-pen"></i></button>' +
        '<button style="' + ico + '" title="ลบ" onclick="viDel(\'' + v.id + '\',\'' + p.id + '\')"><i class="fa-solid fa-trash"></i></button></div></div>'; };
    var tiles = Object.keys(cur).map(function (k) { return tile(cur[k]); }).join('');
    var hist = P.filter(function (p) { return cur[p.kind || '—'] !== p; });
    var htbl = hist.length ? '<details style="margin-top:10px"><summary style="cursor:pointer;font-size:11px;color:var(--text3)">ประวัติ / กรมธรรม์อื่น (' + hist.length + ')</summary><table class="tbl" style="width:100%;font-size:11px;margin-top:6px"><thead><tr><th>ประเภท</th><th>บริษัท</th><th>คุ้มครอง</th><th style="text-align:right">เบี้ย</th><th>สถานะ</th><th></th></tr></thead><tbody>' +
      hist.map(function (p) { return '<tr><td>' + E(p.kind || '') + '</td><td>' + E(p.company || '') + '</td><td>' + DT(p.start) + ' → ' + DT(p.end) + '</td><td style="text-align:right">' + (p.premium ? N(p.premium, 2) : '—') + '</td><td>' + pill(st(p)) +
        '</td><td style="white-space:nowrap;text-align:right"><button style="' + ico + '" title="แก้ไข" onclick="viEdit(\'' + v.id + '\',\'' + p.id + '\')"><i class="fa-solid fa-pen"></i></button><button style="' + ico + '" title="ลบ" onclick="viDel(\'' + v.id + '\',\'' + p.id + '\')"><i class="fa-solid fa-trash"></i></button></td></tr>'; }).join('') + '</tbody></table></details>' : '';
    return '<div class="card" id="vi-card" data-vid="' + v.id + '" style="margin-top:12px">' +
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><h2 style="margin:0"><i class="fa-solid fa-shield-halved"></i> Insurance</h2>' +
      '<button class="btn btn-primary" style="margin-left:auto;font-size:11px" onclick="viEdit(\'' + v.id + '\',\'\')"><i class="fa-solid fa-plus"></i> เพิ่มกรมธรรม์</button></div>' +
      (tiles ? '<div style="display:flex;gap:10px;flex-wrap:wrap">' + tiles + '</div>' : '<div style="text-align:center;color:var(--text3);font-size:12px;padding:14px">ยังไม่มีข้อมูลประกัน · กด "เพิ่มกรมธรรม์"</div>') + htbl + '</div>';
  }
  function sig(v) { return JSON.stringify([v.insurance, today(), (D.installments || []).map(function (x) { return x.name + x.status; })]); }
  function mount() {
    var el = document.getElementById('vehicles-content'); if (!el || !window.D) return;
    var b = el.querySelector('button[onclick^="vhEdit(\'"]:not([onclick="vhEdit(\'\')"])'); if (!b) return;
    var m = /vhEdit\('([^']+)'\)/.exec(b.getAttribute('onclick')); var v = m && veh(m[1]); if (!v) return;
    var c = el.querySelector('#vi-card');
    if (c && c.getAttribute('data-vid') === v.id && c._sig === sig(v)) return;
    var d = document.createElement('div'); d.innerHTML = card(v); var n = d.firstChild; n._sig = sig(v);
    if (c) c.replaceWith(n); else { var mc = el.querySelector('#vm-card'); if (mc) el.insertBefore(n, mc); else el.appendChild(n); }
  }
  // ---------- popup (Cancel left / ✓ Save right, Enter/Esc) ----------
  function pop(title, body, onSave) {
    var o = document.getElementById('vi-ov'); if (o) o.remove();
    o = document.createElement('div'); o.id = 'vi-ov'; o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10040;display:flex;align-items:center;justify-content:center;padding:16px';
    var dn = null; o.addEventListener('mousedown', function (e) { dn = e.target; }); o.addEventListener('mouseup', function (e) { if (dn === o && e.target === o) o.remove(); dn = null; });
    o.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(560px,96vw);max-height:90vh;overflow:auto;box-shadow:0 10px 40px rgba(0,0,0,.3)">' +
      '<h3 style="margin:0 0 12px;font-size:14px">' + title + '</h3>' + body + '<div id="vi-err" style="color:var(--error);font-size:10px;min-height:14px"></div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:6px"><button class="btn btn-ghost" id="vi-no">Cancel</button><button class="btn btn-primary" id="vi-yes"><i class="fa-solid fa-check"></i> Save</button></div>' +
      '<div style="font-size:9px;color:var(--text3);margin-top:6px">Enter = Save · Esc = Cancel</div></div>';
    document.body.appendChild(o);
    var yes = function () { var err = onSave(); if (err) { document.getElementById('vi-err').textContent = err; return; } o.remove(); };
    o.querySelector('#vi-no').onclick = function () { o.remove(); }; o.querySelector('#vi-yes').onclick = yes;
    o.addEventListener('keydown', function (e) { if (e.key === 'Escape') o.remove(); else if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); yes(); } });
    var f = o.querySelector('input'); if (f) f.focus();
  }
  window.viEdit = function (vid, pid, preset) {
    var v = veh(vid); if (!v) return; var L = pols(v), p = pid ? L.find(function (x) { return x.id === pid; }) : null;
    var x = p || preset || { kind: 'ชั้น 1', start: today(), end: addY(today()), repair: 'อู่' };
    var inp = function (k, lbl, type, ph, list) { return '<label style="display:flex;flex-direction:column;gap:2px;font-size:10px;color:var(--text3)">' + lbl + '<input id="vi-' + k + '" type="' + type + '" value="' + E(x[k] == null ? '' : x[k]) + '" placeholder="' + (ph || '') + '" step="any" class="inp" style="font-size:12px"' + (list ? ' list="' + list + '" autocomplete="off"' : '') + '></label>'; };
    var instNames = (D.installments || []).map(function (i) { return i.name; }).filter(Boolean);
    pop('<i class="fa-solid fa-shield-halved"></i> ' + (p ? 'แก้ไขกรมธรรม์' : 'เพิ่มกรมธรรม์') + ' · ' + E(v.name || v.plate),
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' + inp('kind', 'ประเภท', 'text', 'ชั้น 1 / พ.ร.บ.', 'vi-dl-k') + inp('company', 'บริษัทประกัน', 'text', 'เลือกหรือพิมพ์', 'vi-dl-co') +
        inp('policy_no', 'เลขกรมธรรม์', 'text') + inp('premium', 'เบี้ยประกัน (฿)', 'number') + inp('start', 'เริ่มคุ้มครอง', 'date') + inp('end', 'สิ้นสุด', 'date') +
        inp('sum_insured', 'ทุนประกัน (฿)', 'number') + inp('deductible', 'ค่าเสียหายส่วนแรก (฿)', 'number', '0 = ไม่มี') +
        '<label style="display:flex;flex-direction:column;gap:2px;font-size:10px;color:var(--text3)">ซ่อม<select id="vi-repair" class="sel"><option' + (x.repair === 'อู่' ? ' selected' : '') + '>อู่</option><option' + (x.repair === 'ศูนย์' ? ' selected' : '') + '>ศูนย์</option></select></label>' +
        inp('inst', 'ผูกกับรายการผ่อน/บิล', 'text', 'เช่น Car Insurance - Weerat', 'vi-dl-i') + inp('broker', 'ตัวแทน / โบรกเกอร์', 'text', '', 'vi-dl-br') + inp('phone', 'เบอร์ติดต่อ / เคลม', 'text') +
        '<label style="grid-column:1/-1;display:flex;flex-direction:column;gap:2px;font-size:10px;color:var(--text3)">โน้ต (ความคุ้มครองเพิ่ม, ผู้ขับขี่ ฯลฯ)<input id="vi-note" type="text" value="' + E(x.note || '') + '" class="inp" style="font-size:12px"></label></div>' +
        dl('vi-dl-k', KINDS) + dl('vi-dl-co', mst('ins_companies', DEF_CO)) + dl('vi-dl-br', mst('ins_brokers', [])) + dl('vi-dl-i', instNames),
      function () {
        var g = function (k) { return document.getElementById('vi-' + k).value.trim(); }, nm = function (k) { var s = g(k); return s === '' ? 0 : +s; };
        if (!g('kind')) return 'ใส่ประเภท'; if (!g('end')) return 'ใส่วันสิ้นสุด';
        var o = { id: p ? p.id : id(), kind: g('kind'), company: g('company'), policy_no: g('policy_no'), premium: nm('premium'), start: g('start'), end: g('end'),
          sum_insured: nm('sum_insured'), deductible: nm('deductible'), repair: g('repair'), inst: g('inst'), broker: g('broker'), phone: g('phone'), note: g('note') };
        if (p) L[L.indexOf(p)] = o; else L.push(o);
        [['ins_companies', DEF_CO, o.company], ['ins_brokers', [], o.broker]].forEach(function (a) { if (!a[2]) return; var m = mst(a[0], a[1]);
          if (!m.some(function (z) { return z.toLowerCase() === a[2].toLowerCase(); })) m.push(a[2]); });
        save(); if (typeof toast === 'function') toast('🛡️ บันทึกแล้ว'); return '';
      });
  };
  window.viRenew = function (vid, pid) {
    var v = veh(vid), p = v && pols(v).find(function (x) { return x.id === pid; }); if (!p) return;
    var n = JSON.parse(JSON.stringify(p)); n.start = p.end || today(); n.end = addY(n.start); n.policy_no = ''; delete n.id;
    window.viEdit(vid, '', n);
  };
  window.viDel = function (vid, pid) {
    var v = veh(vid); if (!v) return; var L = pols(v), p = L.find(function (x) { return x.id === pid; }); if (!p) return;
    var go = function () { L.splice(L.indexOf(p), 1); save(); };
    if (typeof cmConfirm === 'function') cmConfirm('ลบกรมธรรม์ ' + (p.kind || '') + ' ' + (p.company || '') + '?', go, { title: 'ลบกรมธรรม์', danger: true });
    else if (confirm('ลบ?')) go();
  };
  setInterval(function () { try { mount(); } catch (e) { console.warn('vehins', e); } }, 600);
})();
