/* ui-leavebal.js (Dec 4 2026) — To-Do › Leave Balance: snapshot of ADP Eetime "Accruals" per year + meaning of each code/column.
 * Separate file (does not edit ui-leave.js). Data: D.leave_bal = { "2026": { as_of:"2026-12-04", rows:[{code,period,unit,avail,vested,prob,earned,taken}] } }
 * Import: paste the Accruals table text copied from Eetime › My Calendar.
 */
(function () {
  var SEED = { '2026': { as_of: '2026-12-04', rows: [
    ['TH Annual Leave CY', 15.57, 15.57, null, 15.57, 0], ['TH Annual Leave CY Term', 16.275, 16.275, null, 16.275, 0],
    ['TH annual leave HD', -1.59, -1.59, null, 0, 0], ['TH Annual Leave LY', 17, 17, null, 17, 0],
    ['TH Business Leave', 27, 27, null, 3, 0], ['TH Compassionate Leave', 7, 7, null, 7, 0], ['TH Marriage Leave', 0, 0, null, 0, 0]
  ].map(function (r) { return { code: r[0], period: '1/01/2026 - 12/31/2026', unit: 'Day', avail: r[1], vested: r[2], prob: r[3], earned: r[4], taken: r[5] }; }) } };

  // meaning of each accrual code (interpretation — confirm with P&C if unsure)
  var CODES = [
    [/annual leave cy term/i, '🧾', 'พักร้อนปีนี้ (ถ้าลาออก)', 'ยอดพักร้อนปีนี้ที่คิดตามสัดส่วนถึงวันนี้ ใช้คำนวณเงินชดเชยถ้าออกจากงาน — <b>ไม่ใช่สิทธิ์เพิ่ม</b> อย่าบวกกับ CY', 0],
    [/annual leave cy/i, '🏖️', 'พักร้อนปีนี้', 'สิทธิ์ลาพักร้อนของปีปัจจุบัน', 1],
    [/annual leave ly/i, '📦', 'พักร้อนยกมาจากปีก่อน', 'วันพักร้อนที่เหลือจากปีที่แล้วและยกมาใช้ปีนี้ (มักมีวันหมดอายุ)', 1],
    [/annual leave hd/i, '🎄', 'พักร้อนที่หักวันหยุดบริษัท', 'ยอดที่หักจากพักร้อนสำหรับวันหยุดบริษัท/Shutdown — ติดลบ = หักไปแล้ว', 1],
    [/business/i, '📋', 'ลากิจ', 'ลาเพื่อธุระส่วนตัวที่จำเป็น', 0],
    [/compassionate/i, '🕯️', 'ลากรณีครอบครัวเสียชีวิต', 'ลาไว้ทุกข์เมื่อสมาชิกครอบครัวเสียชีวิต', 0],
    [/marriage/i, '💍', 'ลาแต่งงาน', 'ลาสำหรับงานแต่งงานของตัวเอง', 0],
    [/sick/i, '🤒', 'ลาป่วย', 'ลาเมื่อเจ็บป่วย', 0]
  ];
  var COLS = [
    ['avail', 'Available', 'คงเหลือใช้ได้', 'ยอดที่ใช้ได้ตอนนี้ — <b>ดูช่องนี้เป็นหลัก</b>'],
    ['vested', 'Vested', 'สิทธิ์ที่ได้แล้ว', 'ยอดที่เป็นสิทธิ์ของคุณแล้ว (ปกติเท่ากับ Available)'],
    ['prob', 'Probationary', 'ช่วงทดลองงาน', 'ยอดที่ยังล็อกไว้ช่วงทดลองงาน — ว่าง = ไม่มี'],
    ['earned', 'Earned to Date', 'สะสมถึงวันนี้', 'สิทธิ์ที่สะสมได้ถึงวันนี้ในรอบปีนี้'],
    ['taken', 'Taken to Date', 'ใช้ไปแล้ว', 'วันที่ใช้ไปแล้วในรอบนี้']
    // v8: columns from the Eetime PDF Accruals table
    , ['pending', 'Pending Grants', 'รอได้รับ', 'สิทธิ์ที่ระบบจะให้เพิ่มภายในรอบนี้ แต่ยังใช้ไม่ได้ตอนนี้ (เช่น CY 17 วัน)']
    , ['ending', 'Ending Balance', 'ยอดสิ้นรอบ', 'คงเหลือ + รอได้รับ − ที่จองไว้ = ยอดที่จะเหลือตอนสิ้นรอบ']
  ];
  function meta(code) { for (var i = 0; i < CODES.length; i++) if (CODES[i][0].test(code)) return CODES[i]; return [null, '📝', code, '', 0]; }
  // ---- Leave Codes master (Dec 4 2026): D.leave_codes = [{id, code, name, icon, desc, type_id, order, usable}] — everything links by id
  var EETG = [[/annual/i, 'annual'], [/sick/i, 'sick'], [/business/i, 'business'], [/compassion/i, 'compassionate'], [/marri/i, 'marriage'], [/volunt/i, 'volunteer']];
  function oldType(code) { if (/term/i.test(code) || /annual leave hd/i.test(code)) return ''; var g = ''; EETG.forEach(function (x) { if (!g && x[0].test(code)) g = x[1]; });
    var T = (window.D && D.leave_types) || [], t = T.find(function (x) { return x.eet === g; }) || T.find(function (x) { return x.id === ({ annual: 'vacation', sick: 'sick', business: 'personal' })[g]; }); return t ? t.id : ''; }
  function LC() { if (!Array.isArray(D.leave_codes)) D.leave_codes = []; return D.leave_codes; }
  function codeById(id) { return LC().find(function (c) { return c.id === id; }); }
  // source text → id: used ONLY when importing from Eetime; creates a new code if unseen
  function cid(code) { var k = String(code || '').trim(), c = LC().find(function (x) { return String(x.code).toLowerCase() === k.toLowerCase(); }); if (c) return c.id;
    var m = meta(k); c = { id: 'lc' + Date.now().toString(36) + LC().length, code: k, name: m[2], icon: m[1], desc: m[3] || '', type_id: oldType(k), order: /annual leave ly/i.test(k) ? 1 : /annual leave cy$/i.test(k) ? 2 : 1, usable: m[4] ? 1 : 0 };
    LC().push(c); return c.id; }
  function mig() { if (!window.D) return; var ch = 0; Object.keys(B()).forEach(function (y) { (B()[y].rows || []).forEach(function (r) { if (!r.code_id) { r.code_id = cid(r.code); ch = 1; } }); });
    if (Array.isArray(D.leave_fav) && D.leave_fav.some(function (f) { return !codeById(f); })) { D.leave_fav = D.leave_fav.map(function (f) { return codeById(f) ? f : cid(f); }); ch = 1; }
    return ch; }
  function cm(r) { var c = codeById(r.code_id) || {}; return [null, c.icon || '📝', c.name || r.code, c.desc || '', c.usable ? 1 : 0, c]; }
  function codesOfType(tid) { return LC().filter(function (c) { return c.type_id && c.type_id === tid; }).sort(function (a, b) { return (+a.order || 0) - (+b.order || 0); }); }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function N(v) { return v == null || v === '' || isNaN(v) ? '–' : (Math.round(v * 1000) / 1000).toString(); }
  function B() { if (!window.D) return {}; if (!D.leave_bal || typeof D.leave_bal !== 'object') D.leave_bal = {}; Object.keys(SEED).forEach(function (y) { if (!D.leave_bal[y]) D.leave_bal[y] = JSON.parse(JSON.stringify(SEED[y])); }); return D.leave_bal; }
  function save() { try { saveD(); } catch (e) { } render(); }
  var _yr = String(new Date().getFullYear());

  function render() {
    var el = document.getElementById('leavebal-content'); if (!el || !window.D) return; if (mig()) { try { saveD(); } catch (e) { } }
    var all = B(), yrs = Object.keys(all); if (yrs.indexOf(_yr) < 0) yrs.push(_yr); yrs.sort().reverse();
    var snap = all[_yr] || { rows: [] }, rows = snap.rows || [];
    var al = rows.filter(function (r) { return cm(r)[4]; }).reduce(function (s, r) { return s + (+r.avail || 0); }, 0);
    // CashMan-recorded leave this year (from To-Do › Leave) for comparison
    var mine = (Array.isArray(D.leaves) ? D.leaves : []).filter(function (l) { return String(l.date).slice(0, 4) === _yr; });
    var used = mine.reduce(function (s, l) { return s + (typeof leaveDays === 'function' ? leaveDays(l) : 0); }, 0);
    var h = '<div class="card"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px"><h2 style="margin:0"><i class="fa-solid fa-scale-balanced"></i> Leave Balance</h2>' +
      '<select class="sel" style="font-size:11px" onchange="lbYear(this.value)">' + yrs.map(function (y) { return '<option' + (y === _yr ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>' +
      '<span style="font-size:10px;color:var(--text3)">' + (snap.as_of ? 'ข้อมูล ณ ' + E(snap.as_of) + ' (Eetime)' : 'ยังไม่มีข้อมูลปีนี้') + '</span><span style="flex:1"></span>' +
      '<button class="btn btn-ghost" style="font-size:11px;padding:4px 12px" onclick="lbCodes()"><i class="fa-solid fa-gear"></i> Leave codes</button><button class="btn btn-ghost" style="font-size:11px;padding:4px 12px" onclick="lbPdf()"><i class="fa-solid fa-file-pdf"></i> Import PDF timecard</button>' +
      '<button class="btn btn-primary" style="font-size:11px;padding:4px 12px" onclick="lbImport()"><i class="fa-solid fa-paste"></i> วางข้อมูลจาก Eetime</button></div>';
    if (rows.length) {
      // v5 (Dec 4 2026): per-type cards duplicated the table → replaced by 3 summary cards (what's LEFT after booked leave)
      var left = function (r) { return r.ending != null ? +r.ending : (+r.avail || 0) - (+r.planned || 0); };
      var pick = function (re) { return rows.filter(function (r) { return re.test(r.code); }); };
      var sum = function (a, f) { return a.reduce(function (s, r) { return s + f(r); }, 0); };
      var byT = function (tid) { var ids = codesOfType(tid).map(function (c) { return c.id; }); return rows.filter(function (r) { return ids.indexOf(r.code_id) >= 0; }); };
      var vac = rows.filter(function (r) { return cm(r)[4]; }); window._lbVac = vac; var sk = byT('sick'), bz = byT('personal');
      var card = function (ic, t, v, sub, main) { return '<div' + (main ? ' onclick="lbVacPop()" title="ดูวิธีคำนวณ"' : '') + ' style="' + (main ? 'cursor:pointer;' : '') + 'padding:10px 12px;border:' + (main ? '2px solid var(--primary)' : '1px solid var(--border)') + ';border-radius:10px;background:var(--bg2)"><div style="font-size:11px;font-weight:700">' + ic + ' ' + t + '</div>' +
        '<div style="font-family:var(--mono);font-size:20px;font-weight:700;color:' + (v < 0 ? 'var(--error)' : main ? 'var(--primary)' : 'var(--text)') + '">' + N(v) + ' <span style="font-size:10px;font-weight:400;color:var(--text3)">วัน</span></div><div style="font-size:9px;color:var(--text3)">' + sub + '</div></div>'; };
      h += '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px;margin-bottom:10px">' +
        // v7: show what's usable NOW (Available − booked), CY pending grant shown as "+x ปีหน้า"
        card('🏖️', 'พักร้อนใช้ได้ตอนนี้', sum(vac, function (r) { return (+r.avail || 0) - (+r.planned || 0); }),
          'LY + CY + HD หลังหักที่ใช้ไปแล้ว ' + N(sum(vac, function (r) { return +r.planned || 0; })) + ' วัน' +
          (sum(vac, function (r) { return +r.pending || 0; }) ? ' · <b>+' + N(sum(vac, function (r) { return +r.pending || 0; })) + ' วันปีหน้า</b> (CY ยังไม่เข้า)' : ''), 1) +
        card('🤒', 'ลาป่วยเหลือ', sum(sk, left), 'ใช้ไป ' + N(sum(sk, function (r) { return +r.taken || 0; })) + ' จาก ' + N(sum(sk, function (r) { return +r.earned || 0; })) + ' วัน') +
        card('📋', 'ลากิจเหลือ', sum(bz, left), 'ใช้ไป ' + N(sum(bz, function (r) { return +r.taken || 0; })) + ' วัน') + '</div>';
      // v2 (Dec 4 2026): column "บันทึกจริง (CashMan)" — days keyed in To-Do › Leave this year, mapped to each accrual code by leave type name
      var tName = function (id) { var t = (D.leave_types || []).find(function (x) { return x.id === id; }); return String((t && t.name) || id || ''); };
      // count CashMan leave by id: leave.type (type id) → codes with that type_id, filled in 'order' (cap = Available, last code takes the rest)
      var mapC = function (l) { return codesOfType(l.type).filter(function (c) { return rows.some(function (r) { return r.code_id === c.id; }); }); };
      var kept = {}, kl = {};
      mine.slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }).forEach(function (l) { var cs = mapC(l); if (!cs.length) return; var d = typeof leaveDays === 'function' ? leaveDays(l) : 0;
        cs.forEach(function (c, ix) { if (d <= 0) return; var r = rows.find(function (x) { return x.code_id === c.id; }), last = ix === cs.length - 1;
          var take = last ? d : Math.max(0, Math.min(d, (+r.avail || 0) - (kept[c.id] || 0))); if (!take) return;
          kept[c.id] = (kept[c.id] || 0) + take; (kl[c.id] = kl[c.id] || []).push([l, take]); d -= take; }); });
      window._lbKL = kl; window._lbTN = tName;
      // v7: CashMan leave days NOT in Eetime (and vice-versa) — needs snap.days from PDF import
      var ed = snap.days || null, miss = [], extra = [];
      if (ed) { mine.forEach(function (l) { if (!ed[l.date]) miss.push(l); }); Object.keys(ed).forEach(function (k) { if (!mine.some(function (l) { return l.date === k; })) extra.push(k); }); }
      var dmy = function (k) { return k.split('-').reverse().join('/'); };
      var cmp = ed ? ((miss.length || extra.length) ? '<div style="border:1px solid var(--warning);border-radius:8px;padding:8px 10px;margin:0 0 10px;font-size:11px"><b style="color:var(--warning)">⚠️ วันลาไม่ตรงกับ Eetime</b>' +
        (miss.length ? '<div style="margin-top:4px">มีใน CashMan แต่ไม่มีใน Eetime (' + miss.length + '): ' + miss.map(function (l) { return dmy(l.date) + ' ' + E(tName(l.type)); }).join(' · ') + '</div>' : '') +
        (extra.length ? '<div style="margin-top:4px">มีใน Eetime แต่ไม่มีใน CashMan (' + extra.length + '): ' + extra.map(dmy).join(' · ') + '</div>' : '') + '</div>'
        : '<div style="font-size:11px;color:var(--success);margin:0 0 10px">✓ วันลาใน CashMan ตรงกับ Eetime ทุกวัน</div>') : '<div style="font-size:10px;color:var(--text3);margin:0 0 10px">กด Import PDF timecard เพื่อเทียบวันลารายวันกับ Eetime</div>';
      h += cmp;
      var unm = mine.filter(function (l) { return !mapC(l).length; }).reduce(function (s, l) { return s + (typeof leaveDays === 'function' ? leaveDays(l) : 0); }, 0);
      h += '<div style="overflow:auto"><table class="tbl"><thead><tr><th>ประเภท</th>' + COLS.map(function (c) { return '<th class="r" title="' + E(c[3].replace(/<[^>]+>/g, '')) + '">' + c[2] + '<div style="font-size:9px;font-weight:400;color:var(--text3)">' + c[1] + '</div></th>'; }).join('') +
        '<th class="r" title="วันลาที่คีย์ใน To-Do › Leave ปีนี้">บันทึกจริง<div style="font-size:9px;font-weight:400;color:var(--text3)">CashMan</div></th></tr></thead><tbody>' +
        // v6 (Dec 4 2026): ★ favourite leave types float to the top (kept in D.leave_fav, synced)
        rows.slice().sort(function (a, b) { var F = D.leave_fav || []; return (F.indexOf(b.code_id) >= 0) - (F.indexOf(a.code_id) >= 0); }).map(function (r) { var m = cm(r), fav = (D.leave_fav || []).indexOf(r.code_id) >= 0;
          return '<tr onclick="lbDays(\'' + r.code_id + '\')" style="cursor:pointer;' + (fav ? 'background:color-mix(in srgb,var(--warning) 6%,transparent)' : '') + '"><td><b><span onclick="event.stopPropagation();lbFav(\'' + r.code_id + '\')" title="' + (fav ? 'เลิกปักหมุด' : 'ปักหมุดไว้บนสุด') + '" style="cursor:pointer;margin-right:4px;color:' + (fav ? 'var(--warning)' : 'var(--text3)') + '">' + (fav ? '★' : '☆') + '</span>' +
          m[1] + ' ' + E(m[2]) + '</b><div style="font-size:9px;color:var(--text3);margin-left:16px">' + E(r.code) + '</div></td>' +
          COLS.map(function (c) { var v = r[c[0]]; return '<td class="r" style="font-family:var(--mono);' + (c[0] === 'avail' ? 'font-weight:700;' : '') + (+v < 0 ? 'color:var(--error)' : '') + '">' + N(v) + '</td>'; }).join('') +
          (function () { var k = kept[r.code_id] || 0, diff = k && Math.abs(k - (+r.taken || 0)) > 0.01;
            return '<td class="r" style="font-family:var(--mono);font-weight:600;color:' + (k ? (diff ? 'var(--warning)' : 'var(--success)') : 'var(--text3)') + '"' + (diff ? ' title="ไม่ตรงกับ ใช้ไปแล้ว ของ Eetime"' : '') + '>' + (k ? N(k) : '–') + '</td>'; })() + '</tr>'; }).join('') +
        (unm ? '<tr><td colspan="' + (COLS.length + 1) + '" style="font-size:10px;color:var(--text3)">ประเภทอื่นที่จับคู่ไม่ได้</td><td class="r" style="font-family:var(--mono)">' + N(unm) + '</td></tr>' : '') +
        '</tbody></table></div>';
    } else h += '<div style="text-align:center;color:var(--text3);padding:14px;font-size:12px">ยังไม่มีข้อมูลปี ' + E(_yr) + ' — กด “วางข้อมูลจาก Eetime”</div>';
    h += '<div style="font-size:10px;color:var(--text3);margin-top:6px">ลาที่บันทึกใน CashMan ปี ' + E(_yr) + ': <b>' + N(used) + ' วัน</b> (' + mine.length + ' รายการ) — ใช้เทียบกับ “ใช้ไปแล้ว” ของ Eetime</div></div>';
    // glossary
    h += '<div class="card"><h3 style="margin:0 0 8px;font-size:13px"><i class="fa-solid fa-book"></i> ความหมาย</h3>' +
      '<div style="font-size:10px;font-weight:700;color:var(--text3);margin-bottom:4px">ประเภทการลา (Accrual Code)</div><table class="tbl" style="margin-bottom:10px"><tbody>' +
      LC().map(function (c) { return '<tr><td style="white-space:nowrap">' + E(c.icon) + ' <b>' + E(c.name) + '</b><div style="font-size:9px;color:var(--text3)">' + E(c.code) + '</div></td><td style="font-size:11px">' + (c.desc || '') + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<div style="font-size:10px;font-weight:700;color:var(--text3);margin-bottom:4px">คอลัมน์</div><table class="tbl"><tbody>' +
      COLS.map(function (c) { return '<tr><td style="white-space:nowrap"><b>' + c[2] + '</b> <span style="font-size:9px;color:var(--text3)">' + c[1] + '</span></td><td style="font-size:11px">' + c[3] + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<div style="font-size:9px;color:var(--text3);margin-top:6px">CY = Current Year · LY = Last Year · HD = Holiday (หักวันหยุด/Shutdown) · Term = Termination — ความหมาย CY Term/HD เป็นการตีความ ควรยืนยันกับ P&C</div></div>';
    el.innerHTML = h;
  }
  window.lbVacPop = function () {
    var v = window._lbVac || [], ta = 0, tb = 0, tp = 0;
    var td = function (x, b) { return '<td class="r" style="font-family:var(--mono);' + (b ? 'font-weight:700;' : '') + (+x < 0 ? 'color:var(--error)' : '') + '">' + N(x) + '</td>'; };
    var body = v.map(function (r) { var m = cm(r), a = +r.avail || 0, b = +r.planned || 0, p = +r.pending || 0; ta += a; tb += b; tp += p;
      return '<tr><td>' + m[1] + ' ' + E(m[2]) + '<div style="font-size:9px;color:var(--text3)">' + E(r.code) + '</div></td>' + td(a) + td(b ? -b : 0) + td(a - b, 1) + td(p) + '</tr>'; }).join('');
    var o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:9999;display:flex;align-items:center;justify-content:center';
    o.innerHTML = '<div style="background:var(--bg1,#fff);border-radius:12px;padding:16px;width:min(600px,94vw);box-sizing:border-box;max-height:85vh;overflow:auto"><h3 style="margin:0 0 8px">🏖️ วิธีคำนวณพักร้อนใช้ได้ตอนนี้ · ' + E(_yr) + '</h3>' +
      '<div style="overflow-x:auto"><table class="tbl"><thead><tr><th>ประเภท</th><th class="r">คงเหลือใช้ได้</th><th class="r">ใช้ไปแล้ว</th><th class="r">เหลือ</th><th class="r">รอได้รับ (ปีหน้า)</th></tr></thead><tbody>' + body +
      '<tr style="font-weight:700;background:var(--bg3)"><td>รวม</td>' + td(ta) + td(tb ? -tb : 0) + td(ta - tb, 1) + td(tp) + '</tr></tbody></table></div>' +
      '<div style="font-size:10px;color:var(--text3);margin-top:6px">ใช้ได้ตอนนี้ = คงเหลือใช้ได้ − ใช้ไปแล้ว (รวมวันที่ลาล่วงหน้า) · รอได้รับยังไม่นับรวม · ไม่นับ CY Term (ยอดกรณีลาออก)</div>' +
      '<div style="text-align:right;margin-top:10px"><button class="btn btn-ghost" id="lbv-x">ปิด</button></div></div>';
    var close = function () { o.remove(); document.removeEventListener('keydown', k); }, k = function (e) { if (e.key === 'Escape' || e.key === 'Enter') close(); };
    o.addEventListener('click', function (e) { if (e.target === o) close(); }); document.body.appendChild(o); o.querySelector('#lbv-x').onclick = close; document.addEventListener('keydown', k);
  };
  window.lbDays = function (code) {
    var a = ((window._lbKL || {})[code] || []).slice().sort(function (x, y) { return String(y[0].date).localeCompare(String(x[0].date)); }), cc = codeById(code) || {}, m = [null, cc.icon || '📝', cc.name || code], tot = 0;
    var o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:9999;display:flex;align-items:center;justify-content:center';
    o.innerHTML = '<div style="background:var(--bg1,#fff);border-radius:12px;padding:16px;width:min(560px,94vw);box-sizing:border-box;max-height:85vh;overflow:auto"><h3 style="margin:0 0 8px">' + m[1] + ' ' + E(m[2]) + ' · ' + E(_yr) + '</h3>' +
      '<div style="overflow-x:auto"><table class="tbl"><thead><tr><th>วันที่</th><th>ประเภทใน CashMan</th><th class="r">วัน</th><th>หมายเหตุ</th></tr></thead><tbody>' +
      (a.length ? a.map(function (p) { var l = p[0]; tot += p[1]; return '<tr><td style="white-space:nowrap">' + E(l.date) + (l.to && l.to !== l.date ? ' → ' + E(l.to) : '') + '</td><td>' + E(window._lbTN ? window._lbTN(l.type) : l.type) + '</td><td class="r" style="font-family:var(--mono)">' + N(p[1]) + '</td><td style="font-size:10px">' + E(l.note || '') + '</td></tr>'; }).join('') +
        '<tr style="font-weight:700;background:var(--bg3)"><td colspan="2">รวม ' + a.length + ' รายการ</td><td class="r" style="font-family:var(--mono)">' + N(tot) + '</td><td></td></tr>'
        : '<tr><td colspan="4" style="text-align:center;color:var(--text3);padding:12px">ยังไม่มีวันลาที่บันทึกในประเภทนี้</td></tr>') +
      '</tbody></table></div><div style="text-align:right;margin-top:10px"><button class="btn btn-ghost" id="lbd-x">ปิด</button></div></div>';
    var close = function () { o.remove(); document.removeEventListener('keydown', k); }, k = function (e) { if (e.key === 'Escape' || e.key === 'Enter') close(); };
    o.addEventListener('click', function (e) { if (e.target === o) close(); }); document.body.appendChild(o); o.querySelector('#lbd-x').onclick = close; document.addEventListener('keydown', k);
  };
  window.lbCodes = function () {
    mig(); var T = (D.leave_types || []), o = document.createElement('div'); o.id = 'lbc-ov';
    o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10060;display:flex;align-items:center;justify-content:center;padding:12px';
    var opt = function (v) { return '<option value="">— ไม่นับ —</option>' + T.map(function (t) { return '<option value="' + E(t.id) + '"' + (t.id === v ? ' selected' : '') + '>' + E((t.icon || '') + ' ' + t.name) + '</option>'; }).join(''); };
    var row = function (c) { return '<tr data-c="' + E(c.id) + '"><td><input class="inp c-i" value="' + E(c.icon || '') + '" style="text-align:center;width:40px"></td>' +
      '<td><input class="inp c-n" value="' + E(c.name || '') + '" placeholder="ชื่อแสดง"><div style="font-size:9px;color:var(--text3);margin-top:2px;white-space:nowrap">' + E(c.code) + '</div></td>' +
      '<td><input class="inp c-d" value="' + E(String(c.desc || '').replace(/<[^>]+>/g, '')) + '" placeholder="คำอธิบาย"></td>' +
      '<td><select class="sel c-t">' + opt(c.type_id) + '</select></td>' +
      '<td><input class="inp c-o" type="number" min="1" step="1" value="' + (+c.order || 1) + '" style="width:52px;text-align:center"></td>' +
      '<td style="text-align:center"><input type="checkbox" class="c-u"' + (c.usable ? ' checked' : '') + '></td></tr>'; };
    o.innerHTML = '<style>#lbc-ov .inp,#lbc-ov .sel{width:100%;min-width:0;box-sizing:border-box;font-size:11px}#lbc-t{width:100%;border-collapse:collapse;min-width:760px}#lbc-t th{position:sticky;top:0;background:var(--bg3);font-size:10px;font-weight:700;color:var(--text3);text-align:left;padding:6px;white-space:nowrap}#lbc-t td{padding:5px 6px;border-bottom:1px solid var(--border);vertical-align:top}#lbc-t tr:hover td{background:color-mix(in srgb,var(--primary) 4%,transparent)}</style>' +
      '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(980px,96vw);max-height:92vh;display:flex;flex-direction:column;box-sizing:border-box"><h3 style="margin:0 0 4px;font-size:14px"><i class="fa-solid fa-gear"></i> Leave codes (Eetime)</h3>' +
      '<div style="font-size:10px;color:var(--text3);margin-bottom:8px">ลิงก์ด้วย id แก้ชื่อได้ตลอด · รหัสใหม่จาก Eetime จะเพิ่มให้เองตอน import</div>' +
      '<div style="overflow:auto;flex:1;border:1px solid var(--border);border-radius:8px"><table id="lbc-t"><colgroup><col style="width:52px"><col style="width:24%"><col><col style="width:160px"><col style="width:64px"><col style="width:56px"></colgroup>' +
      '<thead><tr><th>ไอคอน</th><th>ชื่อแสดง / รหัส Eetime</th><th>คำอธิบาย</th><th>นับจากประเภทลา</th><th title="น้อย = หักก่อน">ลำดับหัก</th><th title="นับใน พักร้อนใช้ได้ตอนนี้" style="text-align:center">ใช้ได้</th></tr></thead><tbody>' +
      LC().map(row).join('') + '</tbody></table></div><div style="display:flex;justify-content:space-between;gap:8px;margin-top:12px"><button class="btn btn-ghost" id="lbc-no">Cancel</button><button class="btn btn-primary" id="lbc-yes">✓ Save</button></div></div>';
    document.body.appendChild(o);
    var close = function () { o.remove(); }, ok = function () { o.querySelectorAll('[data-c]').forEach(function (r) { var c = codeById(r.getAttribute('data-c')); if (!c) return;
        c.icon = r.querySelector('.c-i').value.trim() || '📝'; c.name = r.querySelector('.c-n').value.trim() || c.code; c.type_id = r.querySelector('.c-t').value;
        c.order = parseInt(r.querySelector('.c-o').value) || 1; c.usable = r.querySelector('.c-u').checked ? 1 : 0; c.desc = r.querySelector('.c-d').value.trim(); });
      close(); save(); };
    o.querySelector('#lbc-no').onclick = close; o.querySelector('#lbc-yes').onclick = ok;
    o.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); if (e.key === 'Enter') { e.preventDefault(); ok(); } });
    var dn = null; o.addEventListener('mousedown', function (e) { dn = e.target; }); o.addEventListener('mouseup', function (e) { if (dn === o && e.target === o) close(); dn = null; });
  };
  window.lbYear = function (y) { _yr = y; render(); };

  // paste import: text copied from Eetime Accruals (tab/newline separated). Each row: code, period, unit, then up to 5 numbers.
  window.lbImport = function () {
    var o = document.getElementById('lb-ov'); if (o) o.remove();
    o = document.createElement('div'); o.id = 'lb-ov'; o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10060;display:flex;align-items:center;justify-content:center;padding:16px';
    var dn = null; o.addEventListener('mousedown', function (e) { dn = e.target; }); o.addEventListener('mouseup', function (e) { if (dn === o && e.target === o) o.remove(); dn = null; });
    o.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(520px,96vw);box-shadow:0 10px 40px rgba(0,0,0,.3)"><h3 style="margin:0 0 8px;font-size:14px"><i class="fa-solid fa-paste"></i> วางข้อมูล Accruals จาก Eetime</h3>' +
      '<div style="font-size:10px;color:var(--text3);margin-bottom:6px">Eetime › My Calendar › ตาราง Accruals → เลือกทั้งตาราง → Copy → วางด้านล่าง (ปีดูจาก Reporting Period)</div>' +
      '<div style="display:flex;gap:8px;margin-bottom:6px"><label style="font-size:10px;color:var(--text3)">ข้อมูล ณ วันที่</label><input id="lb-asof" type="date" class="inp" value="' + new Date().toISOString().slice(0, 10) + '"></div>' +
      '<textarea id="lb-txt" class="inp" style="width:100%;height:180px;font-family:var(--mono);font-size:11px" placeholder="TH Annual Leave CY\t1/01/2027 - 12/31/2027\tDay\t15\t15\t\t15\t0"></textarea>' +
      '<div style="display:flex;justify-content:space-between;gap:8px;margin-top:10px"><button class="btn btn-ghost" onclick="document.getElementById(\'lb-ov\').remove()">Cancel</button><button class="btn btn-primary" onclick="lbDoImport()">✓ Import</button></div></div>';
    document.body.appendChild(o);
  };
  // v3 (Dec 4 2026): import the Eetime "My Timecard" PDF print (Accruals table + Audits leave days)
  // HOW IT WORKS (v4, user-requested note):
  //  1) Accruals table → REPLACES that year's Leave Balance (Eetime is the source of truth).
  //     "ใช้ไปแล้ว" = Taken to Date + Planned Takings (Eetime keeps already-taken days under Planned until imported).
  //  2) Audits → leave days. Per date the highest amount wins: 1.00 = counted by Eetime, 0.00 only = requested/waiting.
  //  3) Adding to To-Do › Leave, matched BY DATE only:
  //     • date not in CashMan → added (note "Eetime" or "รอ Eetime import")
  //     • date already in CashMan, same type → skipped
  //     • date already in CashMan, DIFFERENT type → NOT changed, only listed in the result as "ประเภทไม่ตรง"
  //  4) Holidays (Setup › Holidays) are never touched — Holiday pay codes are ignored.
  //  5) Safe to re-import: nothing is duplicated.
  window.lbFav = function (code) { if (!Array.isArray(D.leave_fav)) D.leave_fav = []; var i = D.leave_fav.indexOf(code);
    if (i >= 0) D.leave_fav.splice(i, 1); else D.leave_fav.push(code); save(); };
  window.lbPdf = function () {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.pdf';
    inp.onchange = function () { var f = inp.files[0]; if (f) lbPdfRead(f); }; inp.click();
  };
  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    return new Promise(function (ok, no) { var s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      s.onload = function () { pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; ok(pdfjsLib); };
      s.onerror = function () { no(new Error('โหลด pdf.js ไม่ได้ (ต้องต่อเน็ต)')); }; document.head.appendChild(s); });
  }
  async function lbPdfRead(file) {
    try {
      var lib = await loadPdfJs(), pdf = await lib.getDocument({ data: await file.arrayBuffer() }).promise, lines = [];
      for (var p = 1; p <= pdf.numPages; p++) { var tc = await (await pdf.getPage(p)).getTextContent(), rows = {};
        tc.items.forEach(function (it) { var y = Math.round(it.transform[5]); (rows[y] = rows[y] || []).push(it); });
        Object.keys(rows).sort(function (a, b) { return b - a; }).forEach(function (y) {
          lines.push(rows[y].sort(function (a, b) { return a.transform[4] - b.transform[4]; }).map(function (i) { return i.str; }).join(' ').replace(/\s+/g, ' ').trim()); }); }
      var txt = lines.join('\n'), yr = (/Dates?:\s*\d+\/\d+\/(\d{4})/.exec(txt) || /\/(20\d\d)\b/.exec(txt) || [0, _yr])[1];
      // ---- Accruals: code · Day · Available · Earned · Taken · Pending grants · Planned takings · Ending
      var a = txt.indexOf('Accruals'), z = txt.indexOf('Totals', a), sec = a >= 0 ? txt.slice(a, z > a ? z : undefined) : '';
      var flat = sec.replace(/\n/g, ' '), re = /(TH [A-Za-z ]+?)\s+Day\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s*(CY Term|CY|HD|LY|Leave)?(?=\s|$)/g, m, out = [];
      while ((m = re.exec(flat))) { var code = (m[1] + (m[8] ? ' ' + m[8] : '')).replace(/\s+/g, ' ').trim(), n = m.slice(2, 8).map(Number);
        out.push({ code: code, period: '1/01/' + yr + ' - 12/31/' + yr, unit: 'Day', avail: n[0], vested: n[0], prob: null, earned: n[1], taken: n[2] + n[4], pending: n[3], planned: n[4], ending: n[5] }); }
      if (!out.length) { alert('ไม่พบตาราง Accruals ในไฟล์นี้ — ใช้ไฟล์ที่ print จาก My Timecard (Range of Dates ทั้งปี)'); return; }
      out.forEach(function (r) { r.code_id = cid(r.code); }); B()[yr] = { as_of: new Date().toISOString().slice(0, 10), rows: out, src: 'pdf', days: null };
      // ---- Audits: leave days (1.00 = counted, 0.00 only = requested, waiting for import)
      var dd = {}, ra = /(\d{1,2})\/(\d{1,2})\/(20\d\d)\s+(?:12:00AM\s+)?(Sick|Annual|Business|Compassionate|Marriage|Volunteer)\s+(\d+\.\d+)/g;
      while ((m = ra.exec(txt))) { var k = m[3] + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2), v = +m[5];
        if (!dd[k] || v > dd[k].v) dd[k] = { t: m[4], v: v }; }
      var dz = {}; Object.keys(dd).forEach(function (k) { dz[k] = { t: dd[k].t, v: dd[k].v }; });
      B()[yr].days = dz;   // v7: kept for the day-by-day CashMan ↔ Eetime check
      var T = D.leave_types || [], tid = function (r, d) { return (T.find(function (t) { return r.test(t.name + ' ' + t.id); }) || {}).id || d; };
      var eid = function (g, d) { var c = LC().find(function (x) { return x.type_id && new RegExp(g, 'i').test(x.code) && !/term|annual leave hd/i.test(x.code); }); return (c && c.type_id) || d; }, map = { Sick: eid('sick', 'sick'), Annual: eid('annual', 'vacation'), Business: eid('business', 'personal'), Compassionate: eid('compassionate', ''), Marriage: eid('marriage', ''), Volunteer: eid('volunteer', '') };
      if (!Array.isArray(D.leaves)) D.leaves = []; var add = 0, wait = [];
      var tn = function (id) { var t = T.find(function (x) { return x.id === id; }); return (t && t.name) || id; }, diff = [];
      Object.keys(dd).sort().forEach(function (k, i) { var x = dd[k]; if (!x.v) wait.push(k);
        var ex = D.leaves.find(function (l) { return l.date === k; }), want = map[x.t] || 'other';
        if (ex) { if (ex.type !== want) diff.push(k.split('-').reverse().join('/') + ' · CM: ' + tn(ex.type) + ' / Eetime: ' + tn(want)); return; }
        D.leaves.push({ id: 'lv' + Date.now().toString(36) + i, date: k, to: k, type: map[x.t] || 'other', kind: 'full', note: x.v ? 'Eetime' : 'รอ Eetime import' }); add++; });
      _yr = yr; save();
      var sick = out.find(function (r) { return /sick/i.test(r.code); });
      alert('✅ นำเข้า Eetime ' + yr + ' แล้ว\n• Accruals ' + out.length + ' ประเภท' + (sick ? ' (ลาป่วย ใช้ไป ' + sick.taken + ' เหลือ ' + sick.ending + ')' : '') +
        '\n• เพิ่มวันลาใน To-Do › Leave ' + add + ' วัน' + (wait.length ? '\n• รอ Eetime นับ: ' + wait.join(', ') : '') +
        (diff.length ? '\n\n⚠️ ประเภทไม่ตรง (ไม่ได้แก้ — เช็คเอง):\n' + diff.join('\n') : ''));
    } catch (e) { console.error(e); alert('อ่าน PDF ไม่ได้: ' + (e && e.message || e)); }
  }
  window.lbDoImport = function () {
    var t = document.getElementById('lb-txt').value, asof = document.getElementById('lb-asof').value;
    var lines = t.split(/\r?\n/), rows = [], cur = null, yr = null;
    lines.forEach(function (ln) {
      var cells = ln.split('\t').map(function (s) { return s.trim(); });
      if (/^TH\s/i.test(cells[0])) {
        cur = { code: cells[0], period: '', unit: 'Day', nums: [] }; rows.push(cur);
        cells.slice(1).forEach(function (c) { take(c); });
      } else if (cur) cells.forEach(function (c) { take(c); });
    });
    function take(c) { if (!cur) return; if (/\d+\/\d+\/(\d{4})/.test(c) && !cur.period) { cur.period = c; yr = yr || /\/(\d{4})/.exec(c)[1]; }
      else if (/^(day|hour)s?$/i.test(c)) cur.unit = c; else if (c === '') cur.nums.push(null); else if (!isNaN(c)) cur.nums.push(+c); }
    rows = rows.map(function (r) {
      var n = r.nums; // tab copy keeps blanks; if 4 values only, Probationary was blank
      if (n.length === 4) n = [n[0], n[1], null, n[2], n[3]]; while (n.length < 5) n.push(null);
      return { code: r.code, period: r.period, unit: r.unit, avail: n[0], vested: n[1], prob: n[2], earned: n[3], taken: n[4] };
    });
    if (!rows.length) { alert('ไม่พบแถวที่ขึ้นต้นด้วย "TH ..."'); return; }
    yr = yr || (asof || '').slice(0, 4) || _yr; rows.forEach(function (r) { r.code_id = cid(r.code); }); B()[yr] = { as_of: asof, rows: rows }; _yr = yr;
    document.getElementById('lb-ov').remove(); save();
  };

  // ---- To-Do sub-menu: add "Balance" next to Tasks | Leave
  function showBal(on) {
    var lc = document.getElementById('leave-content'), tc = document.getElementById('todos-content'), bc = document.getElementById('leavebal-content'); if (!bc) return;
    if (on) {
      var tab = document.getElementById('tab-todos');
      if (tab && !tab.classList.contains('active')) { document.querySelectorAll('.tab-content').forEach(function (x) { x.classList.remove('active'); }); tab.classList.add('active'); }
      if (tc) tc.style.display = 'none'; if (lc) lc.style.display = 'none'; bc.style.display = '';
      document.querySelectorAll('.nav-sub[data-tab="todos"]').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-sub') === 'balance'); });
      render();
    } else bc.style.display = 'none';
    pill(on);
  }
  function pill(on) {
    var p = document.getElementById('lv-pills'); if (!p) return;
    var b = document.getElementById('lb-pill');
    if (!b) { b = document.createElement('button'); b.id = 'lb-pill'; b.onclick = function () { showBal(true); }; b.innerHTML = '<i class="fa-solid fa-scale-balanced"></i> Balance'; } b.onclick = function () { showBal(true); };
    if (!b.parentNode) p.appendChild(b);
    b.style.cssText = 'font-size:11px;padding:4px 14px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') + ';background:' + (on ? 'color-mix(in srgb, var(--primary) 14%, transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + ';font-weight:' + (on ? 700 : 500);
    if (on) p.querySelectorAll('button:not(#lb-pill)').forEach(function (x) { x.style.borderColor = 'var(--border)'; x.style.background = 'transparent'; x.style.color = 'var(--text)'; x.style.fontWeight = 500; });
  }
  function inj() {
    try {
      var lc = document.getElementById('leave-content') || document.getElementById('todos-content'); if (!lc) return false;
      if (!document.getElementById('leavebal-content')) { var bc = document.createElement('div'); bc.id = 'leavebal-content'; bc.style.display = 'none'; lc.parentNode.insertBefore(bc, lc.nextSibling); }
      var w = document.querySelector('.nav-subwrap[data-parent="todos"]');
      if (w && !w.querySelector('[data-sub="balance"]')) { var nb = document.createElement('button'); nb.className = 'nav-sub'; nb.setAttribute('data-tab', 'todos'); nb.setAttribute('data-sub', 'balance'); nb.innerHTML = '<span>Leave Balance</span>'; w.appendChild(nb); }
      pill(false); return !!w && !!document.getElementById('lv-pills');
    } catch (e) { console.error('leavebal inj', e); return false; }
  }
  // Tasks/Leave clicks (sidebar or pills) hide Balance; Balance click shows it
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.nav-sub[data-tab="todos"], #lv-pills button'); if (!b) return;
    var isBal = b.id === 'lb-pill' || b.getAttribute('data-sub') === 'balance';
    setTimeout(function () { showBal(isBal); }, 10);
  });
  var _o = window.lvShowSub; if (typeof _o === 'function') window.lvShowSub = function (s) { _o(s); showBal(false); };
  inj(); var n = 0, t = setInterval(function () { if (inj() || ++n > 60) clearInterval(t); }, 50);
  window.renderLeaveBal = render;
  // ---- To-Do "History" sub-page (Tasks | History | Leave | Balance)
  (function () {
    function mark(on) { ensure(); var p = document.getElementById('lv-pills'), hb = document.getElementById('th-pill'); if (!p || !hb) return;
      hb.style.cssText = 'font-size:11px;padding:4px 14px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') + ';background:' + (on ? 'color-mix(in srgb, var(--primary) 14%, transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + ';font-weight:' + (on ? 700 : 500);
      if (on) p.querySelectorAll('button:not(#th-pill)').forEach(function (x) { x.style.borderColor = 'var(--border)'; x.style.background = 'transparent'; x.style.color = 'var(--text)'; x.style.fontWeight = 500; });
      document.querySelectorAll('.nav-sub[data-tab="todos"]').forEach(function (b) { if (on) b.classList.toggle('active', b.getAttribute('data-sub') === 'history'); else if (b.getAttribute('data-sub') === 'history') b.classList.remove('active'); }); }
    function go(on) { if (on) { var lv = document.querySelector('#lv-pills button'); if (lv && typeof window.lvShowSub === 'function') { try { window.lvShowSub('tasks'); } catch (e) { } } showBal(false);
        var tc = document.getElementById('todos-content'), lc = document.getElementById('leave-content'); if (tc) tc.style.display = ''; if (lc) lc.style.display = 'none'; }
      if (typeof todoShowSub === 'function') todoShowSub(on ? 'history' : 'tasks'); setTimeout(function () { mark(on); }, 20); }
    function inj2() { if (!ensure()) return false; mark(false); return true; }
    function ensure() { var p = document.getElementById('lv-pills'), w = document.querySelector('.nav-subwrap[data-parent="todos"]'); if (!p || !w) return false;
      if (!document.getElementById('th-pill')) { var b = document.createElement('button'); b.id = 'th-pill'; b.innerHTML = '<i class="fa-solid fa-clock-rotate-left"></i> History'; var f = p.querySelector('button'); p.insertBefore(b, f ? f.nextSibling : null); }
      if (!w.querySelector('[data-sub="history"]')) { var nb = document.createElement('button'); nb.className = 'nav-sub'; nb.setAttribute('data-tab', 'todos'); nb.setAttribute('data-sub', 'history'); nb.innerHTML = '<span>History</span>'; var f2 = w.querySelector('.nav-sub'); w.insertBefore(nb, f2 ? f2.nextSibling : null); }
      return true; }
    document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.nav-sub[data-tab="todos"], #lv-pills button'); if (!b) return;
      var isH = b.id === 'th-pill' || b.getAttribute('data-sub') === 'history'; setTimeout(function () { if (isH) go(true); else if (typeof _todoSub !== 'undefined' && _todoSub === 'history') { todoShowSub('tasks'); mark(false); } else mark(false); }, 30); });
    inj2(); var n2 = 0, t2 = setInterval(function () { if (inj2() || ++n2 > 60) clearInterval(t2); }, 50);
  })();
})();
