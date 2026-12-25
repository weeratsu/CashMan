/* ui-insurance.js v1 (Dec 8 2026) — Accounts & Wealth › Insurance: year-by-year table per policy (like the Excel sheet).
 * Data = IPF via window.IPF (ui-inspay.js). Links by policy uid. Read-only here; pay log / surrender value are edited on Insurance Payments.
 * Columns: # · ปี · อายุ · เบี้ย · รวมเบี้ย · มูลค่าเวนคืน · เงินคืนสะสม · เวนคืน+เงินคืน · กำไร/ขาดทุน · เสียชีวิตได้ · สถานะ · วันจ่าย
 */
(function () {
  var Y = {};  // open/closed per uid
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function F(n) { return (+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function F0(n) { return n == null || n === '' ? '' : (+n).toLocaleString('en-US', { maximumFractionDigits: 0 }); }
  function pd(s) { if (!s) return null; var a = String(s).slice(0, 10).split('-').map(Number); return a[0] ? new Date(a[0], a[1] - 1, a[2]) : null; }
  function dmy(s) { return s ? String(s).slice(0, 10).split('-').reverse().join('/') : ''; }
  function iso(d) { var z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4); return z.toISOString().slice(0, 10); }
  function dob(c) { return pd(c.dob || c.birth || c.bd || c.birthday); }
  // one row per policy year (year 1 = start year)
  function table(b) {
    var x = b.main, st = pd(x.date); if (!st) return [];
    var mm = (IPF.MODE[x.mode] || IPF.MODE.y)[2], perM = Math.round((+x.prem || 0) * mm * 100) / 100, per = IPF.prem(b), perR = (function () { var L = (x.pay || []).filter(function (p) { return +p.amt > perM + 0.5; }).sort(function (p, q) { return String(p.due).localeCompare(String(q.due)); }).slice(-1)[0]; return L ? Math.round((+L.amt - perM) * 100) / 100 : Math.round((per - perM) * 100) / 100; })(), du = IPF.dues(x), P = x.pay || [], byDue = {}; P.forEach(function (p) { (byDue[p.due] = byDue[p.due] || []).push(p); });
    var sv = Array.isArray(x.sv) ? x.sv : [], po = Array.isArray(x.payouts) ? x.payouts : [], bd = dob(b.cust), end = pd(x.end);
    var pyN = x.py || +((/(\d+)\s*pay/i.exec(x.name || '') || [])[1]) || 0, cov = bd && /ตลอดชีพ|life/i.test(x.name || '') ? 99 - (st.getFullYear() - bd.getFullYear()) : 0;
    var renew = !pyN && !end && !sv.length ? new Date().getFullYear() - st.getFullYear() + 2 : 0;  // yearly-renewable (e.g. PA): show up to next year
    var duY = du.length ? du[du.length - 1].getFullYear() - st.getFullYear() + 1 : 0;  // same schedule as Insurance Payments
    var accR = 0, dacc = 0, n = Math.max(renew, duY, sv.length, pyN, cov, end ? end.getFullYear() - st.getFullYear() : 0, 1), acc = 0, pacc = 0, out = [], ty = new Date().getFullYear();
    for (var i = 1; i <= n; i++) {
      var yr = st.getFullYear() + i - 1, ds = du.filter(function (d) { return d.getFullYear() === yr; });
      var inPay = !pyN || i <= pyN, nN = ds.length || 1, amtM = inPay ? nN * perM : 0, amtR = inPay ? nN * perR : 0, amt = amtM + amtR;
      var paidL = []; ds.forEach(function (d) { (byDue[iso(d)] || []).forEach(function (p) { paidL.push(p); }); });
      var paid = paidL.reduce(function (s, p) { return s + (+p.amt || 0); }, 0);
      var tot = paidL.length ? paid : amt; acc += tot; accR = (accR || 0) + (paidL.length ? Math.max(0, paid - amtM) : amtR);
      var pay = po.filter(function (q) { return String(q.d).slice(0, 4) === String(yr); }).reduce(function (s, q) { return s + (+q.amt || 0); }, 0); pacc += pay;
      var DV = x.div || {}, dvr = DV[yr] || DV[String(yr)], dv = dvr ? +(Array.isArray(dvr) ? dvr[0] : dvr) || 0 : 0, dva = dvr && Array.isArray(dvr) && dvr[1] === 'a'; dacc = (dacc || 0) + dv;
      var v = sv[i - 1]; v = v == null || v === '' ? null : +v;
      var st2 = !amt ? '' : paidL.length ? 'paid' : yr < ty || (yr === ty && ds.some(function (d) { return d <= new Date(); }) && !paidL.length) ? 'late' : 'wait';
      out.push({ i: i, yr: yr, age: bd ? yr - bd.getFullYear() : '', amt: amt, amtM: paidL.length ? Math.min(paid, amtM) : amtM, amtR: paidL.length ? Math.max(0, paid - amtM) : amtR, acc: acc, accR: accR, sv: v, pay: pay, pacc: pacc, dv: dv, dva: dva, dacc: dacc, tot: v == null ? null : v + pacc + dacc,
        pl: v == null ? null : v + pacc + dacc - acc, plM: v == null ? null : v + pacc + dacc - (acc - accR), death: Math.max(+x.sa || 0, v || 0), st: st2, pd: paidL.map(function (p) { return dmy(p.d); }).join(', ') });
    }
    return out;
  }
  function draw() {
    var host = document.getElementById('ins-body'); if (!host || !window.D) return;
    if (!window.IPF) { host.innerHTML = '<div class="card">⚠️ ต้องโหลด ui-inspay.js ก่อน</div>'; return; }
    var S = IPF.S, sh = Array.isArray(D.inspay_show) ? D.inspay_show : null, B0 = IPF.all().filter(function (b) { return !sh || sh.indexOf(b.main.uid) >= 0; }), PF = D.ins_person || '', B = B0.filter(function (b) { return !PF || String(b.cust.id) === PF; });
    var h = '<div class="card"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px"><h2 style="margin:0"><i class="fa-solid fa-shield-heart"></i> Insurance</h2>' +
      '<span style="font-size:10px;color:var(--text3)">ข้อมูลจาก Insurance Plan Finder · แก้การจ่าย/มูลค่าเวนคืนที่ Bills &amp; Plans › Insurance Payments</span><span style="flex:1"></span>' +
      '<button class="btn btn-ghost" style="font-size:11px" onclick="ipChoose()"><i class="fa-solid fa-list-check"></i> เลือกกรมธรรม์ (' + B0.length + '/' + IPF.all().length + ')</button>' + '<button class="btn btn-ghost" style="font-size:11px" onclick="IPF.load()"' + (S.busy ? ' disabled' : '') + '><i class="fa-solid fa-rotate' + (S.busy ? ' fa-spin' : '') + '"></i> โหลดใหม่</button></div>' +
      (S.err ? '<div style="color:var(--error);font-size:11px">⚠️ ' + E(S.err) + '</div>' : '') + (IPF.pills ? IPF.pills(B0) : '');
    if (!S.rows) h += '<div style="color:var(--text3);padding:14px;font-size:12px">' + (S.busy ? '⏳ กำลังโหลด…' : 'ยังไม่มีข้อมูล') + '</div>';
    var T = { prem: 0, sv: 0, death: 0 };
    var parts = B.map(function (b) {
      var x = b.main, R = table(b), K = (function () { var k = 0; R.forEach(function (r) { if (r.st === 'paid') k = r.i; }); return k; })(), NX = (function () { var r = R[K]; if (!r || r.sv == null) return null; var st = pd(x.date); return { v: r.sv, d: st ? new Date(st.getFullYear() + K, st.getMonth(), st.getDate()) : null }; })(), CV = K && R[K - 1] && R[K - 1].sv != null ? R[K - 1].sv : null, ty = new Date().getFullYear(), cur = R.filter(function (r) { return r.yr <= ty; }).slice(-1)[0] || R[0] || {};
      var paid = (x.pay || []).reduce(function (s, p) { return s + (+p.amt || 0); }, 0), svn = IPF.svNow(x), be = R.find(function (r) { return r.pl != null && r.pl >= 0; });
      var total = R.length ? R[R.length - 1].acc : 0; T.prem += paid; T.sv += svn ? svn.v : 0; T.death += +x.sa || 0;
      var card = function (t, v, sub) { return '<div style="padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--bg2)"><div style="font-size:10px;color:var(--text3)">' + t + '</div><div style="font-family:var(--mono);font-size:15px;font-weight:700">' + v + '</div>' + (sub ? '<div style="font-size:9px;color:var(--text3)">' + sub + '</div>' : '') + '</div>'; };
      var o = '<div id="ins-pol-' + E(x.uid) + '" style="border:1px solid var(--border);border-radius:10px;margin:0 0 12px;overflow:hidden;scroll-margin-top:12px;transition:box-shadow .3s"><div style="display:flex;gap:6px 14px;flex-wrap:wrap;align-items:center;padding:8px 12px;background:color-mix(in srgb,var(--primary) 7%,transparent)">' +
        '<b>👤 ' + E(b.cust.name) + '</b><b>' + E(x.name || x.plan || 'กรมธรรม์') + '</b>' + (IPF.apBadge ? IPF.apBadge(x.uid) : '') + (x.no ? '<span style="font-size:10px;color:var(--text3)">#' + E(x.no) + '</span>' : '') + '<span style="font-size:11px;color:var(--text3)">เริ่ม ' + dmy(x.date) + (x.py ? ' · จ่าย ' + x.py + ' ปี' : '') + '</span></div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;padding:10px 12px">' +
        card('เบี้ย/ปี', '฿' + F(IPF.prem(b) * ((IPF.MODE[x.mode] || IPF.MODE.y)[1] ? 12 / (IPF.MODE[x.mode] || IPF.MODE.y)[1] : 1)), (IPF.MODE[x.mode] || IPF.MODE.y)[0] + ' ฿' + F(IPF.prem(b))) +
        card('จ่ายแล้ว', '฿' + F(paid), 'จากทั้งหมด ฿' + F(total)) +
        (function () { var L = R.filter(function (r) { return r.amt && r.st !== 'paid'; }), rem = L.reduce(function (s, r) { return s + r.amt; }, 0);
          return card('เหลือต้องจ่าย', rem ? '฿' + F(rem) : '✅ ครบแล้ว', L.length ? 'อีก ' + L.length + ' ปี · ถึงปี ' + L[L.length - 1].yr : ''); })() +
        card('มูลค่ากรมธรรม์', CV != null ? '฿' + F(CV) : svn ? '฿' + F(svn.v) : '–', (CV != null ? 'ปีที่ ' + K + ' (จ่ายแล้ว ' + K + ' ปี)' : '') + '<span style="display:none">' + (svn && svn.at ? (/^\d{4}-/.test(svn.at) ? 'ณ ' + dmy(svn.at) : svn.at) : '') + '</span>' + (NX && NX.d ? '<br>⬆ จ่ายปีที่ ' + (K + 1) + ' แล้วเป็น <b>฿' + F(NX.v) + '</b> · ' + dmy(iso(NX.d)) : '')) +
        card('เสียชีวิตได้ (ตอนนี้)', '฿' + F(Math.max(+x.sa || 0, svn ? svn.v : 0)), 'ทุนประกันสัญญาหลัก' + (b.riders.length ? ' · ไม่รวม rider' : '')) +
        (function () { var M = D.ins_maturity = D.ins_maturity || {}, po = Array.isArray(x.payouts) ? x.payouts : [], mt = po.filter(function (q) { return /ครบ/.test(q.note || ''); }).slice(-1)[0];
          if (!M[x.uid] && String(x.no) === '3088463667') { M[x.uid] = { amt: 420000, d: '2045-11-29', note: '140% ของทุน · ไม่รวมเงินปันผล (ไม่รับประกัน)' }; try { saveD(); } catch (e) { } }
          var m = mt ? { amt: +mt.amt, d: mt.d, note: 'จาก IPF' } : M[x.uid];
          var dvT = R.length ? R[R.length - 1].dacc : 0, dvA = R.filter(function (r) { return r.dva; }).reduce(function (s, r) { return s + r.dv; }, 0);
          return '<div onclick="insMat(\'' + E(x.uid) + '\')" title="แก้ยอดครบสัญญา" style="cursor:pointer">' + card('ครบสัญญาได้', m ? '฿' + F(m.amt) : '–', m ? (m.d ? dmy(m.d) + ' · ' : '') + E(m.note || '') + (m.amt && total ? ' · ' + (m.amt >= total ? '+' : '') + F(m.amt - total) + ' จากเบี้ยรวม' : '') + (dvT ? '<br>+ ปันผล ฿' + F(dvT) + ' (ได้แล้ว ' + F(dvA) + ' ✓ · ที่เหลือคาดการณ์) = <b>฿' + F(m.amt + dvT) + '</b>' : '') : 'คลิกเพื่อใส่ยอด') + '</div>'; })() +
        card('คุ้มทุนปี', be ? be.yr + (be.age !== '' ? ' (อายุ ' + be.age + ')' : '') : '–', (be ? 'ปีที่ ' + be.i + (b.riders.length ? ' · รวมเบี้ยเสริม' : '') : 'ยังไม่มีตารางเวนคืน') + (function () { var bm = b.riders.length && R.find(function (r) { return r.plM != null && r.plM >= 0; }); return bm ? '<br>ไม่รวมเบี้ยเสริม: <b>' + bm.yr + (bm.age !== '' ? ' (อายุ ' + bm.age + ')' : '') + '</b>' : ''; })()) + '</div>';
      if (b.riders.length) { var rp = 0;
        o += '<div style="padding:0 12px 10px"><div style="font-size:10px;font-weight:700;color:var(--text3);margin-bottom:4px">➕ สัญญาเพิ่มเติม (' + b.riders.length + ')</div><div style="overflow-x:auto"><table class="tbl" style="width:100%;font-size:11px"><thead><tr><th>ชื่อสัญญา</th><th>เริ่ม</th><th class="r">ทุน/ความคุ้มครอง</th><th class="r">เบี้ย/ปี</th><th>สิ้นสุด</th></tr></thead><tbody>' +
          b.riders.map(function (r) { rp += +r.prem || 0; return '<tr><td>' + E(r.name || r.plan || '–') + (r.no ? ' <span style="font-size:9px;color:var(--text3)">#' + E(r.no) + '</span>' : '') + '</td><td>' + dmy(r.date) + '</td><td class="r">' + (r.sa ? F0(r.sa) : '–') + '</td><td class="r">' + F(r.prem) + '<div style="font-size:9px;color:var(--warning)">⚠️ อาจเปลี่ยนตามอายุ</div></td><td>' + (r.end ? dmy(r.end) : r.py ? r.py + ' ปี' : '–') + '</td></tr>'; }).join('') +
          '<tr style="font-weight:700;background:var(--bg3)"><td colspan="3">รวมเบี้ยสัญญาเพิ่มเติม</td><td class="r">' + F(rp) + '</td><td></td></tr></tbody></table></div></div>'; }
      var hasR = R.some(function (r) { return r.amtR; });
      var hasPo = R.some(function (r) { return r.pacc || r.dacc; }), hasDv = R.some(function (r) { return r.dv; }) || /ปันผล/.test(x.name || '') || !!x.div;
      var show = Y[x.uid] ? R : R.filter(function (r) { return Math.abs(r.yr - ty) <= 3 || r === be || r.i === K; });
      o += '<div style="overflow-x:auto;padding:0 12px"><table class="tbl" style="width:100%;font-size:11px;min-width:900px"><thead><tr><th>#</th><th>ปี</th><th>อายุ</th><th class="r">เบี้ยหลัก</th>' + (hasR ? '<th class="r" title="เบี้ยสัญญาเพิ่มเติม (อาจเปลี่ยนตามอายุ)">เบี้ยเสริม</th>' : '') + (hasR ? '<th class="r" title="เบี้ยหลัก + เบี้ยเสริม ของปีนั้น">เบี้ยรวม</th>' : '') + '<th class="r" title="เบี้ยรวม สะสมถึงปีนั้น">เบี้ยสะสม</th><th class="r" title="มูลค่า ณ สิ้นปีกรมธรรม์นั้น (เมื่อจ่ายเบี้ยปีนั้นแล้ว) · ◀ ตอนนี้ = ค่าที่ใช้ในการ์ด">มูลค่าเวนคืน<div style="font-size:9px;font-weight:400">(สิ้นปีกรมธรรม์)</div> <i class="fa-solid fa-pen" title="แก้ตารางมูลค่าเวนคืนทั้งตาราง" onclick="insSv(\'' + E(b.cust.id) + '\',\'' + E(x.uid) + '\')" style="cursor:pointer;font-size:9px;color:var(--text3)"></i></th>' + (hasDv ? '<th class="r" title="✓ = ได้รับจริง · สีเทา = คาดการณ์ (ไม่รับประกัน)">ปันผล</th>' : '') + (hasPo ? '<th class="r" title="เงินคืนตามสัญญา + ปันผล สะสมถึงปีนั้น">เงินคืน+ปันผลสะสม</th><th class="r">เวนคืน+เงินคืน+ปันผล</th>' : '') + '<th class="r" title="นับเบี้ยหลัก + เบี้ยเสริม">กำไร/ขาดทุน' + (hasR ? '<div style="font-size:9px;font-weight:400">รวมเบี้ยเสริม</div>' : '') + '</th>' + (hasR ? '<th class="r" title="นับเฉพาะเบี้ยหลัก (เบี้ยเสริมถือเป็นค่าคุ้มครองจ่ายทิ้ง)">กำไร/ขาดทุน<div style="font-size:9px;font-weight:400">ไม่รวมเบี้ยเสริม</div></th>' : '') + '<th class="r">เสียชีวิตได้</th><th>สถานะ</th><th>วันจ่าย</th></tr></thead><tbody>' +
        show.map(function (r) { var past = r.st === 'paid', now = r.yr === ty, plc = r.pl == null ? '' : r.pl < 0 ? 'color:var(--error)' : 'color:var(--success);font-weight:700';
          return '<tr style="' + (past ? 'color:var(--text3);' : '') + (now ? 'background:color-mix(in srgb,var(--primary) 8%,transparent);font-weight:600' : r.pl != null && r.pl >= 0 ? 'background:color-mix(in srgb,var(--warning) 8%,transparent)' : '') + '">' +
            '<td>' + r.i + '</td><td>' + r.yr + '</td><td>' + r.age + '</td><td class="r">' + (r.amtM ? F(r.amtM) : '–') + '</td>' + (hasR ? '<td class="r" style="color:var(--text3)">' + (r.amtR ? F(r.amtR) : '–') + '</td><td class="r">' + (r.amtM + r.amtR ? F(r.amtM + r.amtR) : '–') + '</td>' : '') + '<td class="r" style="font-weight:700">' + F(r.acc) + '</td>' +
            '<td class="r"' + (r.i === K && K ? ' style="outline:2px solid #16a34a;outline-offset:-2px;font-weight:700" title="ค่าที่ใช้ในการ์ด (ปีกรมธรรม์ที่ครบแล้วล่าสุด)"' : '') + '>' + (r.sv == null ? '' : F(r.sv)) + (r.i === K && K ? ' <span style="color:#16a34a;font-size:9px">◀ ตอนนี้</span>' : '') + '</td>' + (hasDv ? '<td class="r" style="' + (r.dva ? 'color:var(--success);font-weight:600' : 'color:var(--text3)') + '">' + (r.dv ? F(r.dv) + (r.dva ? ' ✓' : '') : '–') + ' <i class="fa-solid fa-pen" title="คีย์ปันผลปีนี้" onclick="insDiv(\'' + E(b.cust.id) + '\',\'' + E(x.uid) + '\',' + r.yr + ')" style="cursor:pointer;font-size:9px;color:var(--text3)"></i></td>' : '') + (hasPo ? '<td class="r">' + (r.pacc + r.dacc ? F(r.pacc + r.dacc) : '') + '</td><td class="r">' + (r.tot == null ? '' : F(r.tot)) + '</td>' : '') +
            '<td class="r" style="' + plc + '">' + (r.pl == null ? '' : (r.pl < 0 ? '(' + F(-r.pl) + ')' : F(r.pl))) + '</td>' + (hasR ? '<td class="r" style="' + (r.plM == null ? '' : r.plM < 0 ? 'color:var(--error)' : 'color:var(--success);font-weight:700') + '">' + (r.plM == null ? '' : (r.plM < 0 ? '(' + F(-r.plM) + ')' : F(r.plM))) + '</td>' : '') + '<td class="r">' + F(r.death) + '</td>' +
            '<td>' + (r.st === 'paid' ? '✅ Paid' : r.st === 'late' ? '<span style="color:var(--error)">🔴 ค้าง</span>' : r.st === 'wait' ? (IPF.apOf && IPF.apOf(x.uid) ? '<span style="color:#7c3aed;font-weight:600">🤖 Auto</span>' : 'Pending') : '') + '</td><td style="white-space:nowrap">' + E(r.pd) + '</td></tr>'; }).join('') +
        '</tbody></table></div>' + (R.length > show.length || Y[x.uid] ? '<div style="text-align:center;padding:4px"><a href="#" onclick="insOpen(\'' + E(x.uid) + '\');return false" style="font-size:10px">' + (Y[x.uid] ? 'ย่อ' : 'ดูทุกปี (' + R.length + ')') + '</a></div>' : '') + '</div>';
      return o; });
    if (B.length > 1) h += '<div style="display:flex;gap:16px;flex-wrap:wrap;font-size:11px;margin:0 0 10px"><span>รวม ' + B.length + ' กรมธรรม์</span><span>จ่ายแล้ว <b>฿' + F(T.prem) + '</b></span><span>มูลค่ากรมธรรม์ <b>฿' + F(T.sv) + '</b></span><span>ทุนประกันรวม <b>฿' + F(T.death) + '</b></span></div>';
    h += parts.join('') + (S.rows && !B.length ? '<div style="color:var(--text3);padding:14px;font-size:12px">ไม่มีกรมธรรม์ที่เลือก (กด เลือกกรมธรรม์)</div>' : '') +
      '<div style="font-size:9px;color:var(--text3)">เสียชีวิตได้ = max(ทุนประกัน, มูลค่าเวนคืน) ของสัญญาหลัก ไม่รวม rider · แถวสีส้ม = เวนคืน+เงินคืน ≥ เบี้ยรวม (คุ้มทุน) · แถวน้ำเงิน = ปีนี้</div></div>';
    if (host._h !== h) { host.innerHTML = h; host._h = h; }
  }
  window.insMat = function (uid) { var M = D.ins_maturity = D.ins_maturity || {}, m = M[uid] || {}, o = document.createElement('div');
    o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10060;display:flex;align-items:center;justify-content:center;padding:12px';
    o.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(420px,96vw);box-sizing:border-box"><h3 style="margin:0 0 10px;font-size:14px">🎯 ยอดครบสัญญา</h3>' +
      '<label style="display:block;font-size:10px;color:var(--text3);margin-bottom:8px">จำนวนเงิน (฿)<input class="inp m-a" type="number" step="any" value="' + E(m.amt || '') + '" style="width:100%;box-sizing:border-box"></label>' +
      '<label style="display:block;font-size:10px;color:var(--text3);margin-bottom:8px">วันครบสัญญา<input class="inp m-d" type="date" value="' + E(m.d || '') + '" style="width:100%;box-sizing:border-box"></label>' +
      '<label style="display:block;font-size:10px;color:var(--text3);margin-bottom:8px">หมายเหตุ<input class="inp m-n" value="' + E(m.note || '') + '" style="width:100%;box-sizing:border-box"></label>' +
      '<div style="font-size:9px;color:var(--text3)">ถ้าใส่เงินคืนหมายเหตุ "ครบสัญญา" ใน IPF จะใช้ค่าจาก IPF แทน</div><div style="display:flex;justify-content:space-between;margin-top:12px"><button class="btn btn-ghost m-no">Cancel</button><button class="btn btn-primary m-ok">✓ Save</button></div></div>';
    document.body.appendChild(o); var close = function () { o.remove(); }, ok = function () { var v = o.querySelector('.m-a').value; if (v === '') delete M[uid]; else M[uid] = { amt: +v, d: o.querySelector('.m-d').value, note: o.querySelector('.m-n').value.trim() }; try { saveD(); } catch (e) { } close(); draw(); };
    o.querySelector('.m-no').onclick = close; o.querySelector('.m-ok').onclick = ok; o.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); if (e.key === 'Enter') { e.preventDefault(); ok(); } }); o.querySelector('.m-a').focus(); };
  window.insDiv = function (cid, uid, yr) { var b = IPF.all().find(function (z) { return z.main.uid === uid; }); if (!b) return; var x = b.main, cur = (x.div || {})[yr], amt = cur ? (Array.isArray(cur) ? cur[0] : cur) : '', kd = cur && Array.isArray(cur) ? cur[1] : 'a';
    var o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10060;display:flex;align-items:center;justify-content:center;padding:12px';
    o.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(380px,96vw);box-sizing:border-box"><h3 style="margin:0 0 10px;font-size:14px">🎁 ปันผลปี ' + yr + '</h3>' +
      '<label style="display:block;font-size:10px;color:var(--text3);margin-bottom:8px">จำนวนเงิน (฿) · เว้นว่าง = ลบ<input class="inp d-a" type="number" step="any" value="' + E(amt) + '" style="width:100%;box-sizing:border-box"></label>' +
      '<label style="display:block;font-size:10px;color:var(--text3);margin-bottom:8px">สถานะ<select class="sel d-k" style="width:100%"><option value="a"' + (kd !== 'f' ? ' selected' : '') + '>✓ ได้รับจริง</option><option value="f"' + (kd === 'f' ? ' selected' : '') + '>คาดการณ์</option></select></label>' +
      '<div class="d-e" style="color:var(--error);font-size:10px;min-height:14px"></div><div style="display:flex;justify-content:space-between;margin-top:8px"><button class="btn btn-ghost d-no">Cancel</button><button class="btn btn-primary d-ok">✓ Save</button></div><div style="font-size:9px;color:var(--text3);margin-top:6px">บันทึกลง IPF ทันที</div></div>';
    document.body.appendChild(o); var close = function () { o.remove(); };
    var ok = async function () { var bt = o.querySelector('.d-ok'); bt.disabled = true; bt.textContent = '⏳';
      try { var c = (IPF.cfg && IPF.cfg()) || null; var j = await IPF.api({ action: 'pay', cid: cid, uid: uid, op: 'div', rec: { year: yr, amt: o.querySelector('.d-a').value, kind: o.querySelector('.d-k').value } });
        x.div = j.div || {}; close(); draw(); if (typeof toast === 'function') toast('✅ บันทึกปันผลลง IPF แล้ว'); }
      catch (e) { o.querySelector('.d-e').textContent = String(e && e.message || e); bt.disabled = false; bt.textContent = '✓ Save'; } };
    o.querySelector('.d-no').onclick = close; o.querySelector('.d-ok').onclick = ok; o.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); if (e.key === 'Enter') { e.preventDefault(); ok(); } }); o.querySelector('.d-a').focus(); };
  // yearly surrender table (policy year 1..N) — paste one value per line; preset from AIA iPoS by policy no
  var SV_PRESET = { 'T228396402': [0, 6750, 20000, 34250, 48500, 64250, 81750, 96000, 110750, 126000, 142000, 159000, 177500, 196500, 215750, 235500, 255250, 275500, 295750, 316500, 320250, 324000, 327500, 331000, 334500, 338000, 341750, 346250, 352000, 360250, 374000] };
  window.insSv = function (cid, uid) { var b = IPF.all().find(function (z) { return z.main.uid === uid; }); if (!b) return; var x = b.main, cur = Array.isArray(x.sv) && x.sv.length ? x.sv : (SV_PRESET[String(x.no || '').trim()] || (+x.prem === 18690 && +x.sa === 250000 ? SV_PRESET.T228396402 : []));
    var o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10060;display:flex;align-items:center;justify-content:center;padding:12px';
    o.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(420px,96vw);box-sizing:border-box"><h3 style="margin:0 0 6px;font-size:14px">📈 ตารางมูลค่าเวนคืน · ' + E(x.name || '') + '</h3>' +
      '<div style="font-size:10px;color:var(--text3);margin-bottom:6px">1 บรรทัด = 1 ปีกรมธรรม์ (ปีที่ 1, 2, …) · "-" หรือว่าง = 0' + (!(x.sv && x.sv.length) && cur.length ? ' · <b style="color:var(--primary)">เติมจากตาราง AIA ให้แล้ว ตรวจแล้วกด Save</b>' : '') + '</div>' +
      '<textarea class="inp s-t" rows="14" style="width:100%;box-sizing:border-box;font-family:var(--mono)">' + cur.map(function (v, i) { return v; }).join('\n') + '</textarea>' +
      '<div class="s-e" style="color:var(--error);font-size:10px;min-height:14px"></div><div style="display:flex;justify-content:space-between;margin-top:8px"><button class="btn btn-ghost s-no">Cancel</button><button class="btn btn-primary s-ok">✓ Save</button></div><div style="font-size:9px;color:var(--text3);margin-top:6px">บันทึกลง IPF ทันที · Esc = Cancel</div></div>';
    document.body.appendChild(o); var close = function () { o.remove(); };
    var ok = async function () { var L = o.querySelector('.s-t').value.split(/\r?\n/).map(function (s) { s = s.replace(/[,\s฿]/g, ''); return s === '' || s === '-' ? 0 : +s; });
      while (L.length && L[L.length - 1] === 0) L.pop(); if (L.some(isNaN)) { o.querySelector('.s-e').textContent = 'มีบรรทัดที่ไม่ใช่ตัวเลข'; return; }
      var bt = o.querySelector('.s-ok'); bt.disabled = true; bt.textContent = '⏳';
      try { var j = await IPF.api({ action: 'pay', cid: cid, uid: uid, op: 'svlist', rec: { sv: L } }); x.sv = j.sv || L; close(); draw(); if (typeof toast === 'function') toast('✅ บันทึกตารางเวนคืนลง IPF แล้ว'); }
      catch (e) { o.querySelector('.s-e').textContent = String(e && e.message || e); bt.disabled = false; bt.textContent = '✓ Save'; } };
    o.querySelector('.s-no').onclick = close; o.querySelector('.s-ok').onclick = ok; o.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); }); };
  window.insDraw = draw;
  window.insOpen = function (u) { Y[u] = !Y[u]; draw(); };
  function show(s) { var p = document.getElementById('acct-ins'); if (!p) return;
    document.querySelectorAll('.tab-content').forEach(function (t) { t.classList.remove('active'); }); var tb = document.getElementById('tab-accounts'); if (tb) tb.classList.add('active');
    document.querySelectorAll('#tab-accounts .sub-panel').forEach(function (x) { x.classList.remove('active'); }); p.classList.add('active');
    document.querySelectorAll('.nav-tab').forEach(function (t) { t.classList.toggle('active', t.dataset.tab === 'accounts'); });
    document.querySelectorAll('.nav-sub').forEach(function (x) { x.classList.toggle('active', x === s); });
    draw(); if (window.IPF && (!IPF.S.rows || IPF.S.cached || !IPF.S.at || Date.now() - IPF.S.at > 5 * 60e3)) IPF.load(); }
  document.addEventListener('click', function (e) { var s = e.target.closest && e.target.closest('.nav-sub[data-sub="acctins"]'); if (!s) return; e.preventDefault(); e.stopImmediatePropagation(); show(s); }, true);
  // perf: rebuild only when data/state changed, and never while the user is scrolling
  var _sk = '', _scr = 0; window.addEventListener('scroll', function () { _scr = Date.now(); }, { passive: true, capture: true });
  setInterval(function () { var p = document.getElementById('acct-ins'); if (!p || p.offsetParent === null || !window.IPF || Date.now() - _scr < 800) return;
    var k = [IPF.S.at && +new Date(IPF.S.at), IPF.S.busy, IPF.S.err, D.ins_person, JSON.stringify(D.inspay_show || null), JSON.stringify(Y), JSON.stringify(D.ins_maturity || null), JSON.stringify(D.ins_autopay || null)].join('|'); if (k === _sk) return; _sk = k; draw(); }, 1500);
})();
