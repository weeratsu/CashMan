/* ui-inspay.js v1 (Dec 8 2026) — Bills & Plans › Insurance Payments (two-way with Insurance Plan Finder).
 * Source of truth = IPF Google Sheet (customer.bought[] contracts, pay log on the book's MAIN contract: pay:[{id,due,d,amt,ch,rm}],
 *   surrender value: sv (yearly list) + sv_now/sv_at). Same structure IPF's customer.html uses → edits show in both apps.
 * Reads with {action:'get'}; writes ONLY with the new {action:'pay'} (one contract at a time — never overwrites other IPF data).
 * Config: window.LM_SOURCES.ipf from ../LegacyMan/js/config-sources.js, or localStorage 'cm_ipf_cfg' {endpoint, token}.
 * Which policies to show: ☑ list kept in D.inspay_show = [uid…] (synced with CashMan).
 * Due dates follow IPF's rule (js/pay.js): start date / first-pay date, mode y/h/q/m, pay years, end date.
 */
(function () {
  var CH = { transfer: '📲 โอน/QR', card: '💳 บัตรเครดิต', bank: '🏦 หักบัญชี', counter: '🏪 เคาน์เตอร์/สาขา', cash: '💵 เงินสด (ตัวแทน)', other: '📌 อื่นๆ' };
  var MODE = { y: ['รายปี', 12, 1], h: ['ราย 6 เดือน', 6, .52], q: ['ราย 3 เดือน', 3, .27], m: ['รายเดือน', 1, .09] };
  var S = { rows: null, at: null, err: '', busy: false, open: {} };
  // show last loaded data immediately, then refresh from IPF in the background
  try { var _c = JSON.parse(localStorage.getItem('cm_inspay_cache') || 'null'); if (_c && _c.rows) { S.rows = _c.rows; S.at = new Date(_c.at); S.cached = 1; } } catch (e) { }
  if (!window.LM_SOURCES) { var sc = document.createElement('script'); sc.src = '../LegacyMan/js/config-sources.js'; sc.onerror = function () { }; document.head.appendChild(sc); }
  function cfg() { var c = window.LM_SOURCES && window.LM_SOURCES.ipf; if (c && c.endpoint) return c; try { return JSON.parse(localStorage.getItem('cm_ipf_cfg') || 'null'); } catch (e) { return null; } }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function F(n) { return (+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function iso(d) { var z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4); return z.toISOString().slice(0, 10); }
  function pd(s) { if (!s) return null; var a = String(s).slice(0, 10).split('-').map(Number); return a[0] ? new Date(a[0], a[1] - 1, a[2]) : null; }
  function addM(d, n) { var x = new Date(d.getFullYear(), d.getMonth() + n, 1), L = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(); x.setDate(Math.min(d.getDate(), L)); return x; }
  function dmy(s) { return s ? String(s).slice(0, 10).split('-').reverse().join('/') : '–'; }
  function today() { var t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); }
  async function api(body) { var c = cfg(); if (!c) throw new Error('ยังไม่ได้ตั้งค่า IPF (ต้องมี LegacyMan/js/config-sources.js ข้าง ๆ CashMan)');
    var r = await fetch(c.endpoint, { method: 'POST', body: JSON.stringify(Object.assign({ token: c.token }, body)) }), j = await r.json();
    if (!j || j.ok === false) throw new Error((j && j.error) || 'API error'); return j; }
  async function load() { if (S.busy) return; S.busy = true; S.err = ''; draw();
    try { var j = await api({ action: 'get' }); S.rows = (j.rows || []).map(function (c) { var P = Array.isArray(c.bought) ? c.bought : (c.bought ? [c.bought] : []); var K = P.filter(function (x) { return x && x.cm; }); if (!K.length) return null; var ks = {}; K.forEach(function (x) { ks[x.uid] = 1; }); return Object.assign({}, c, { bought: P.filter(function (x) { return x && (x.cm || (x.link && ks[x.link])); }), notes: [] }); }).filter(Boolean); S.at = new Date(); S.cached = 0; try { localStorage.setItem('cm_inspay_cache', JSON.stringify({ rows: S.rows, at: S.at })); } catch (e) { } }
    catch (e) { S.err = String(e && e.message || e); try { var c = JSON.parse(localStorage.getItem('cm_inspay_cache') || 'null'); if (c && !S.rows) { S.rows = c.rows; S.at = new Date(c.at); } } catch (er) { } }
    S.busy = false; draw(); }
  // ---- policies (book = main + riders; standalone riders too), pay log on main ----
  function books(c) { var P = Array.isArray(c.bought) ? c.bought : (c.bought ? [c.bought] : []); P.forEach(function (x) { x.kind = x.kind || (x.rider ? 'rider' : 'main'); });
    var live = function (x) { return !x.status || ['bought', 'active'].indexOf(x.status) >= 0; };
    var M = P.filter(function (x) { return x.kind === 'main' && x.uid; }), used = {}, out = M.map(function (m) { return { cust: c, main: m, riders: [] }; });
    P.filter(function (r) { return r.kind === 'rider' && r.link; }).forEach(function (r) { var b = out.find(function (o) { return o.main.uid === r.link; }); if (b) { b.riders.push(r); used[r.uid] = 1; } });
    out.forEach(function (b) { P.filter(function (r) { return r.kind === 'rider' && !used[r.uid] && !r.link && r.date && r.date === b.main.date; }).forEach(function (r) { b.riders.push(r); used[r.uid] = 1; }); });
    P.filter(function (r) { return r.kind === 'rider' && r.uid && !used[r.uid]; }).forEach(function (r) { out.push({ cust: c, main: r, riders: [] }); });
    return out.filter(function (b) { return live(b.main); }); }
  function all() { var o = []; (S.rows || []).forEach(function (c) { books(c).forEach(function (b) { o.push(b); }); }); return o; }
  function prem(b) { var x = b.main, m = MODE[x.mode] || MODE.y; return Math.round(((+x.prem || 0) + b.riders.reduce(function (s, r) { return s + (+r.prem || 0); }, 0)) * m[2] * 100) / 100; }
  function dues(x) { var st = pd(x.date), a = pd(x.pd) || st; if (!a) return []; var s = (MODE[x.mode] || MODE.y)[1], k = 0, o = [], t = today();
    if (st) while (addM(a, (k - 1) * s) >= st) k--;
    var endPay = st && x.py ? addM(st, 12 * x.py) : null, end = pd(x.end);
    for (var i = 0; i < 1200; i++, k++) { var d = addM(a, k * s); if (endPay && d >= endPay) break; if (end && d >= end) break; o.push(d); if (d > addM(t, 12)) break; } return o; }
  function svNow(x) { if (x.sv_now != null && x.sv_now !== '') return { v: +x.sv_now, at: x.sv_at || '' };
    var st = pd(x.date), L = Array.isArray(x.sv) ? x.sv : []; if (!st || !L.length) return null;
    var y = Math.floor((today() - st) / (365.25 * 864e5)); var v = L[Math.min(L.length - 1, Math.max(0, y - 1))]; return v != null && v !== '' ? { v: +v, at: 'ปีที่ ' + y + ' (ตามตาราง)' } : null; }
  function shown() { if (!Array.isArray(D.inspay_show)) D.inspay_show = null; return D.inspay_show; }
  // ---- render ----
  function draw() {
    var host = document.getElementById('inspay-body'); if (!host || !window.D) return;
    var B = all(), sh = shown(), vis0 = B.filter(function (b) { return !sh || sh.indexOf(b.main.uid) >= 0; }), PF = D.ins_person || '', vis = vis0.filter(function (b) { return !PF || String(b.cust.id) === PF; });
    var h = '<div class="card"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px"><h2 style="margin:0"><i class="fa-solid fa-shield-heart"></i> Insurance Payments</h2>' +
      '<span style="font-size:10px;color:var(--text3)">ข้อมูลจาก Insurance Plan Finder' + (S.at ? ' · ' + S.at.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + (S.busy ? ' · ⏳ กำลัง sync…' : '') : '') + '</span><span style="flex:1"></span>' +
      '<button class="btn btn-ghost" style="font-size:11px" onclick="ipChoose()"><i class="fa-solid fa-list-check"></i> เลือกกรมธรรม์ (' + vis.length + '/' + B.length + ')</button>' +
      '<button class="btn btn-ghost" style="font-size:11px" onclick="ipReload()"' + (S.busy ? ' disabled' : '') + '><i class="fa-solid fa-rotate' + (S.busy ? ' fa-spin' : '') + '"></i> โหลดใหม่</button></div>' +
      (S.err ? '<div style="color:var(--error);font-size:11px;margin-bottom:6px">⚠️ ' + E(S.err) + '</div>' : '') +
      '<p class="text-muted" style="font-size:10px;margin:0 0 10px">บันทึกการจ่ายที่นี่ = บันทึกลง IPF ทันที · แก้ใน IPF ก็เห็นที่นี่ (กดโหลดใหม่)</p>' + ipPills(vis0);
    if (!S.rows) h += '<div style="color:var(--text3);font-size:12px;padding:14px">' + (S.busy ? '⏳ กำลังโหลด…' : 'ยังไม่มีข้อมูล') + '</div>';
    vis.forEach(function (b) {
      var x = b.main, P = (x.pay || []).slice(), D2 = dues(x), t = today(), amt = prem(b), sv = svNow(x), paidSum = P.reduce(function (s, p) { return s + (+p.amt || 0); }, 0);
      var byDue = {}; P.forEach(function (p) { (byDue[p.due] = byDue[p.due] || []).push(p); });
      var unpaid = D2.filter(function (d) { return d <= t && !byDue[iso(d)]; }), nxt = D2.find(function (d) { return d > t && !byDue[iso(d)]; });
      var open = S.open[x.uid], showD = open ? D2 : D2.filter(function (d) { return d >= addM(t, -12); });
      h += '<div style="border:1px solid var(--border);border-radius:10px;margin:0 0 12px;overflow:hidden">' +
        '<div style="display:flex;gap:6px 16px;flex-wrap:wrap;align-items:center;padding:8px 12px;background:color-mix(in srgb,var(--primary) 7%,transparent);border-bottom:1px solid var(--border)">' +
        '<b style="font-size:13px">👤 ' + E(b.cust.name) + '</b><b style="font-size:13px">' + E(x.name || x.plan || 'กรมธรรม์') + '</b>' + (x.no ? '<span style="font-size:10px;color:var(--text3)">#' + E(x.no) + '</span>' : '') + (b.riders.length ? '<span style="font-size:10px;color:var(--text3)">+ สัญญาเพิ่มเติม ' + b.riders.length + '</span>' : '') +
        '<span style="margin-left:auto;font-size:11px">' + (unpaid.length ? '<span style="color:var(--error);font-weight:700">ค้าง ' + unpaid.length + ' งวด</span>' : nxt ? 'งวดถัดไป <b>' + dmy(iso(nxt)) + '</b>' : '✅ ครบ') + '</span></div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:4px 12px;padding:8px 12px;font-size:11px">' +
        [['เบี้ย/งวด', '฿' + F(amt) + ' <span style="color:var(--text3)">(' + (MODE[x.mode] || MODE.y)[0] + ')</span>'], ['ทุนประกัน', x.sa ? '฿' + F(x.sa).replace(/\.00$/, '') : '–'], ['เริ่ม', dmy(x.date)],
          ['จ่ายแล้วรวม', '฿' + F(paidSum) + ' <span style="color:var(--text3)">(' + P.length + ' งวด)</span>'],
          ['มูลค่ากรมธรรม์', (sv ? '<b>฿' + F(sv.v) + '</b> <span style="color:var(--text3);font-size:9px">' + E(sv.at ? (/^\d{4}-/.test(sv.at) ? 'ณ ' + dmy(sv.at) : sv.at) : '') + '</span>' : '<span style="color:var(--text3)">–</span>') +
            ' <button title="แก้มูลค่าเวนคืน" onclick="ipSv(\'' + E(b.cust.id) + '\',\'' + E(x.uid) + '\')" style="background:none;border:none;cursor:pointer;color:var(--text3)"><i class="fa-solid fa-pen"></i></button>']]
          .map(function (a) { return '<div><div style="color:var(--text3);font-size:10px">' + a[0] + '</div><div style="font-weight:600">' + a[1] + '</div></div>'; }).join('') + '</div>' +
        '<table class="tbl" style="width:100%;font-size:11px"><thead><tr><th>งวด</th><th>ครบกำหนด</th><th style="text-align:right">เบี้ย</th><th>สถานะ</th><th style="text-align:right">จ่ายจริง</th><th>วิธีจ่าย</th><th>วันที่จ่าย</th><th>หมายเหตุ</th><th style="text-align:center;width:84px" title="➕ บันทึกการจ่าย · ✏️ แก้ · 🗑 ลบ">จัดการ</th></tr></thead><tbody>' +
        showD.slice().reverse().map(function (d) { var k = iso(d), L = byDue[k] || [], n = D2.indexOf(d) + 1, late = !L.length && d <= t;
          var st = L.length ? '<span style="color:var(--success);font-weight:600">✅ จ่ายแล้ว</span>' : late ? '<span style="color:var(--error);font-weight:600">🔴 ค้าง</span>' : '<span style="color:var(--text3)">รอ</span>';
          var rows = L.length ? L : [null];
          return rows.map(function (p, i) { return '<tr' + (late ? ' style="background:color-mix(in srgb,var(--error) 5%,transparent)"' : '') + '>' +
            (i ? '<td></td><td></td><td></td><td></td>' : '<td>' + n + '</td><td>' + dmy(k) + '</td><td style="text-align:right">' + F(amt) + '</td><td>' + st + '</td>') +
            '<td style="text-align:right">' + (p ? F(p.amt) : '–') + '</td><td>' + (p ? E(CH[p.ch] || p.ch || '') + (p.ch === 'card' && p.card_id ? '<div style="font-size:9px;color:var(--text3)">' + E(cardName(p.card_id)) + '</div>' : '') : '') + '</td><td>' + (p ? dmy(p.d) : '') + '</td><td style="font-size:10px">' + (p ? E(p.rm || '') : '') + '</td>' +
            '<td style="white-space:nowrap;text-align:center"><div style="display:inline-flex;gap:10px;align-items:center">' + (p ? '<button title="แก้การจ่ายนี้" onclick="ipPay(\'' + E(b.cust.id) + '\',\'' + E(x.uid) + '\',\'' + k + '\',\'' + E(p.id) + '\')" style="background:none;border:none;cursor:pointer;color:var(--text3)"><i class="fa-solid fa-pen"></i></button>' +
              '<button title="ลบการจ่ายนี้" onclick="ipDel(\'' + E(b.cust.id) + '\',\'' + E(x.uid) + '\',\'' + E(p.id) + '\')" style="background:none;border:none;cursor:pointer;color:var(--text3)"><i class="fa-solid fa-trash"></i></button>'
              : '<button title="บันทึกการจ่าย" onclick="ipPay(\'' + E(b.cust.id) + '\',\'' + E(x.uid) + '\',\'' + k + '\',\'\')" style="background:none;border:none;cursor:pointer;color:var(--primary)"><i class="fa-solid fa-circle-plus"></i></button>') + '</div></td></tr>'; }).join(''); }).join('') +
        '</tbody></table>' + (D2.length > showD.length || open ? '<div style="text-align:center;padding:4px"><a href="#" onclick="ipOpen(\'' + E(x.uid) + '\');return false" style="font-size:10px">' + (open ? 'ย่อ (12 เดือนล่าสุด)' : 'ดูทุกงวด (' + D2.length + ')') + '</a></div>' : '') + '</div>';
    });
    if (S.rows && !vis.length) h += '<div style="color:var(--text3);font-size:12px;padding:14px">ไม่มีกรมธรรม์ที่เลือก · กด "เลือกกรมธรรม์"</div>';
    h += '</div>';
    if (host._h !== h) { host.innerHTML = h; host._h = h; }
  }
  // ---- popups ----
  function pop(title, body, onOk) { var o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10040;display:flex;align-items:center;justify-content:center;padding:16px';
    o.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(460px,96vw);max-height:90vh;overflow:auto;box-shadow:0 10px 40px rgba(0,0,0,.3)"><h3 style="margin:0 0 10px;font-size:14px">' + title + '</h3>' + body +
      '<div class="ip-err" style="color:var(--error);font-size:10px;min-height:14px"></div><div style="display:flex;justify-content:space-between;margin-top:6px"><button class="btn btn-ghost ip-no">Cancel</button><button class="btn btn-primary ip-yes"><i class="fa-solid fa-check"></i> Save</button></div>' +
      '<div style="font-size:9px;color:var(--text3);margin-top:6px">Enter = Save · Esc = Cancel</div></div>';
    document.body.appendChild(o); var close = function () { o.remove(); };
    var ok = async function () { var y = o.querySelector('.ip-yes'); y.disabled = true; y.innerHTML = '⏳'; try { var e = await onOk(o); if (e) { o.querySelector('.ip-err').textContent = e; y.disabled = false; y.innerHTML = '<i class="fa-solid fa-check"></i> Save'; return; } close(); }
      catch (er) { o.querySelector('.ip-err').textContent = String(er && er.message || er); y.disabled = false; y.innerHTML = '<i class="fa-solid fa-check"></i> Save'; } };
    o.querySelector('.ip-no').onclick = close; o.querySelector('.ip-yes').onclick = ok;
    o.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); else if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); ok(); } });
    o.addEventListener('mousedown', function (e) { if (e.target === o) close(); }); var f = o.querySelector('input'); if (f) f.focus(); return o; }
  // card picker: links by D.cards id (stored on the pay record as card_id)
  function cards() { return (window.D && Array.isArray(D.cards)) ? D.cards : []; }
  function cardName(id) { var c = cards().find(function (x) { return x.id === id; }); return c ? (c.name || c.id) + (c.last4 ? ' ·' + c.last4 : '') : ''; }
  function find(cid, uid) { var c = (S.rows || []).find(function (x) { return String(x.id) === String(cid); }); var P = c && (Array.isArray(c.bought) ? c.bought : [c.bought]); return { c: c, x: P && P.find(function (p) { return p && p.uid === uid; }) }; }
  function lbl(t, inner) { return '<label style="display:flex;flex-direction:column;gap:2px;font-size:10px;color:var(--text3);margin-bottom:8px">' + t + inner + '</label>'; }
  window.ipPay = function (cid, uid, due, pid) { var f = find(cid, uid); if (!f.x) return; var p = pid ? (f.x.pay || []).find(function (q) { return q.id === pid; }) : null;
    var b = all().find(function (z) { return z.main.uid === uid; }), def = p || { due: due, d: iso(today()), amt: b ? prem(b) : '', ch: ((f.x.pay || []).slice(-1)[0] || {}).ch || 'transfer', rm: '' };
    pop('💰 บันทึกการจ่าย · งวด ' + dmy(due), lbl('จำนวนเงิน (฿)', '<input class="inp ip-amt" type="number" step="any" value="' + E(def.amt) + '">') +
      lbl('วิธีจ่าย', '<select class="sel ip-ch" onchange="this.closest(\'div\').querySelector(\'.ip-cw\').style.display=this.value===\'card\'?\'\':\'none\'">' + Object.keys(CH).map(function (k) { return '<option value="' + k + '"' + (k === def.ch ? ' selected' : '') + '>' + CH[k] + '</option>'; }).join('') + '</select>') +
      '<div class="ip-cw" style="display:' + (def.ch === 'card' ? '' : 'none') + '">' + lbl('บัตรที่ใช้จ่าย', '<input class="inp ip-card" list="ip-cards" placeholder="พิมพ์ค้นหาบัตร" value="' + E(cardName(def.card_id)) + '"><datalist id="ip-cards">' + cards().map(function (c) { return '<option value="' + E(cardName(c.id)) + '">'; }).join('') + '</datalist>') + '</div>' +
      lbl('วันที่จ่าย', '<input class="inp ip-d" type="date" value="' + E(def.d) + '">') + lbl('หมายเหตุ', '<input class="inp ip-rm" type="text" value="' + E(def.rm || '') + '" placeholder="เช่น เลขที่ใบเสร็จ">'),
      async function (o) { var amt = +o.querySelector('.ip-amt').value, d = o.querySelector('.ip-d').value; if (!(amt > 0)) return 'ใส่จำนวนเงิน'; if (!d) return 'ใส่วันที่จ่าย';
        var rec = { id: p ? p.id : 'y' + Date.now().toString(36), due: due, d: d, amt: amt, ch: o.querySelector('.ip-ch').value, rm: o.querySelector('.ip-rm').value.trim() };
        if (rec.ch === 'card') { var cn = o.querySelector('.ip-card').value.trim(), cc = cards().find(function (c) { return cardName(c.id) === cn; }); if (!cc) return 'เลือกบัตรจากรายการ'; rec.card_id = cc.id; }
        var j = await api({ action: 'pay', cid: cid, uid: uid, op: 'add', rec: rec }); f.x.pay = j.pay; S.open[uid] = S.open[uid]; draw(); if (typeof toast === 'function') toast('✅ บันทึกลง IPF แล้ว'); return ''; }); };
  window.ipDel = function (cid, uid, pid) { var f = find(cid, uid); if (!f.x) return;
    var go = async function () { try { var j = await api({ action: 'pay', cid: cid, uid: uid, op: 'del', id: pid }); f.x.pay = j.pay; draw(); if (typeof toast === 'function') toast('🗑 ลบแล้ว'); } catch (e) { alert(e.message || e); } };
    if (typeof cmConfirm === 'function') cmConfirm('ลบบันทึกการจ่ายนี้? (ลบใน IPF ด้วย)', go, { title: 'ลบการจ่าย', danger: true }); else if (confirm('ลบ?')) go(); };
  window.ipSv = function (cid, uid) { var f = find(cid, uid); if (!f.x) return;
    pop('📈 มูลค่ากรมธรรม์ (เวนคืน)', lbl('มูลค่าตอนนี้ (฿)', '<input class="inp ip-sv" type="number" step="any" value="' + E(f.x.sv_now != null ? f.x.sv_now : '') + '">') + lbl('ณ วันที่', '<input class="inp ip-sa" type="date" value="' + E(f.x.sv_at || iso(today())) + '">') +
      '<div style="font-size:10px;color:var(--text3)">เว้นว่าง = ใช้ตามตารางรายปีที่กรอกใน IPF · WealthMan / LegacyMan ใช้ค่านี้</div>',
      async function (o) { var v = o.querySelector('.ip-sv').value; var j = await api({ action: 'pay', cid: cid, uid: uid, op: 'sv', rec: { sv_now: v === '' ? '' : +v, sv_at: o.querySelector('.ip-sa').value } });
        f.x.sv_now = j.sv_now; f.x.sv_at = j.sv_at; draw(); if (typeof toast === 'function') toast('✅ บันทึกลง IPF แล้ว'); return ''; }); };
  window.ipChoose = function () { var B = all(), sh = shown();
    B = B.slice().sort(function (a, b) { return String(a.cust.name).localeCompare(String(b.cust.name), 'th'); });
    pop('เลือกกรมธรรม์ที่จะแสดง', '<div style="display:flex;flex-direction:column;gap:6px;max-height:50vh;overflow:auto">' + B.map(function (b) { var on = !sh || sh.indexOf(b.main.uid) >= 0;
      return '<label style="display:flex;gap:8px;align-items:center;font-size:12px"><input type="checkbox" class="ip-c" value="' + E(b.main.uid) + '"' + (on ? ' checked' : '') + '> <b style="min-width:48px">' + E(b.cust.name) + '</b> ' + E(b.main.name || b.main.plan || '') + (b.main.no ? ' <span style="color:var(--text3);font-size:10px">#' + E(b.main.no) + '</span>' : '') + '</label>'; }).join('') + '</div>',
      async function (o) { D.inspay_show = [].slice.call(o.querySelectorAll('.ip-c')).filter(function (c) { return c.checked; }).map(function (c) { return c.value; }); try { saveD(); } catch (e) { } draw(); return ''; }); };
  // person filter (by customer id, shared with Insurance page) — D.ins_person
  function ipPills(list) { var P = {}, o = []; list.forEach(function (b) { var k = String(b.cust.id); if (!P[k]) { P[k] = { n: b.cust.name, c: 0 }; o.push(k); } P[k].c++; });
    if (o.length < 2) return ''; var cur = D.ins_person || '';
    var pill = function (on, t, v) { return '<button onclick="ipPerson(\'' + v + '\')" style="font-size:11px;padding:3px 12px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') + ';background:' + (on ? 'color-mix(in srgb,var(--primary) 14%,transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + ';font-weight:' + (on ? 700 : 500) + '">' + t + '</button>'; };
    o.sort(function (a, b) { return String(P[a].n).localeCompare(String(P[b].n), 'th'); });
    return '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0 0 10px"><span style="font-size:9px;font-weight:700;color:var(--text3)">👤 คน</span>' + pill(!cur, 'ทั้งหมด (' + list.length + ')', '') +
      o.map(function (k) { return pill(cur === k, E(P[k].n) + ' (' + P[k].c + ')', E(k)); }).join('') + '</div>'; }
  window.ipPerson = function (k) { D.ins_person = k; try { saveD(); } catch (e) { } draw(); if (window.insDraw) insDraw(); };
  window.IPF = { api: api, pills: ipPills, all: all, prem: prem, dues: dues, svNow: svNow, load: load, S: S, MODE: MODE };  // shared with ui-insurance.js
  window.ipReload = function () { load(); };
  window.ipOpen = function (u) { S.open[u] = !S.open[u]; draw(); };
  // ---- mount sub-page under Bills & Plans (menu item 'inspay' is in index.html) ----
  function panel() { var p = document.getElementById('bp-inspay'); if (p) return p; var u = document.getElementById('bp-utilities'); if (!u) return null;
    p = document.createElement('div'); p.id = 'bp-inspay'; p.className = 'sub-panel'; p.innerHTML = '<div id="inspay-body"></div>'; u.parentNode.insertBefore(p, u.nextSibling); return p; }
  function show(s) { var p = panel(); if (!p) return;
    document.querySelectorAll('.tab-content').forEach(function (t) { t.classList.remove('active'); }); var tb = document.getElementById('tab-bills'); if (tb) tb.classList.add('active');
    document.querySelectorAll('#tab-bills .sub-panel').forEach(function (x) { x.classList.remove('active'); }); p.classList.add('active');
    document.querySelectorAll('.nav-tab').forEach(function (t) { t.classList.toggle('active', t.dataset.tab === 'bills'); });
    document.querySelectorAll('.nav-sub').forEach(function (x) { x.classList.toggle('active', x === s); });
    draw(); if (!S.rows || S.cached || !S.at || Date.now() - S.at > 5 * 60e3) load(); }
  document.addEventListener('click', function (e) { var s = e.target.closest && e.target.closest('.nav-sub[data-sub="inspay"]'); if (!s) return; e.preventDefault(); e.stopImmediatePropagation(); show(s); }, true);
  var _sk = '', _scr = 0; window.addEventListener('scroll', function () { _scr = Date.now(); }, { passive: true, capture: true });
  setInterval(function () { try { panel(); var p = document.getElementById('bp-inspay'); if (!p || p.offsetParent === null || Date.now() - _scr < 800) return;
    var k = [S.at && +new Date(S.at), S.busy, S.err, D.ins_person, JSON.stringify(D.inspay_show || null), JSON.stringify(S.open)].join('|'); if (k === _sk) return; _sk = k; draw(); } catch (e) { console.warn('inspay', e); } }, 1500);
})();
