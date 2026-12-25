/* ui-inspay.js v1 (Dec 8 2026) · v25 Dec 25 2026: name→Insurance link, oldest-first, ส่วนลด (disc) — Bills & Plans › Insurance Payments (two-way with Insurance Plan Finder).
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
  // Dec 10 2026: phone / GitHub Pages has no local config file → remember the IPF connection inside CashMan data (D.ext_cfg, synced via your own Sheet)
  function cfg() { var c = window.LM_SOURCES && window.LM_SOURCES.ipf;
    if (c && c.endpoint) { try { if (window.D) { D.ext_cfg = D.ext_cfg || {}; if (!D.ext_cfg.ipf || D.ext_cfg.ipf.endpoint !== c.endpoint || D.ext_cfg.ipf.token !== c.token) { D.ext_cfg.ipf = { endpoint: c.endpoint, token: c.token }; saveD(); } } } catch (e) { } return c; }
    if (window.D && D.ext_cfg && D.ext_cfg.ipf && D.ext_cfg.ipf.endpoint) return D.ext_cfg.ipf;
    try { return JSON.parse(localStorage.getItem('cm_ipf_cfg') || 'null'); } catch (e) { return null; } }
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
    try { var j = await api({ action: 'get' }); S.rows = (j.rows || []).map(function (c) { var P = Array.isArray(c.bought) ? c.bought : (c.bought ? [c.bought] : []); P.forEach(function (x, i) { if (x && !x.uid) { var k = String(x.no || ((x.name || x.plan || '') + '|' + (x.date || ''))).replace(/\s+/g, ''), h = 0; for (var j = 0; j < k.length; j++) h = (h * 31 + k.charCodeAt(j)) | 0; x.uid = 'p' + (h >>> 0).toString(36); } }); var K = P.filter(function (x) { return x && x.cm; }); if (!K.length) return null; var ks = {}; K.forEach(function (x) { ks[x.uid] = 1; }); return Object.assign({}, c, { bought: P.filter(function (x) { return x && (x.cm || (x.link && ks[x.link]) || (!x.link && (x.kind === 'rider' || x.rider) && K.some(function (m) { return m.date && m.date === x.date; }))); }), notes: [] }); }).filter(Boolean); S.at = new Date(); S.cached = 0; try { localStorage.setItem('cm_inspay_cache', JSON.stringify({ rows: S.rows, at: S.at })); } catch (e) { } }
    catch (e) { S.err = String(e && e.message || e); try { var c = JSON.parse(localStorage.getItem('cm_inspay_cache') || 'null'); if (c && !S.rows) { S.rows = c.rows; S.at = new Date(c.at); } } catch (er) { } }
    S.busy = false; draw(); }
  // ---- policies (book = main + riders; standalone riders too), pay log on main ----
  function books(c) { var P = Array.isArray(c.bought) ? c.bought : (c.bought ? [c.bought] : []); P.forEach(function (x) { x.kind = x.kind || (x.rider ? 'rider' : 'main'); });
    var live = function (x) { return !/lapse|cancel|surrender|ยกเลิก|ขาดอายุ|เวนคืน/i.test(String(x.status || '')); };
    P.forEach(function (x, i) { if (x && !x.uid) { var k = String(x.no || ((x.name || x.plan || '') + '|' + (x.date || ''))).replace(/\s+/g, ''), h = 0; for (var j = 0; j < k.length; j++) h = (h * 31 + k.charCodeAt(j)) | 0; x.uid = 'p' + (h >>> 0).toString(36); } });  // policies without uid were silently dropped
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
      
      '<button class="btn btn-ghost" style="font-size:11px" onclick="ipReload()"' + (S.busy ? ' disabled' : '') + '><i class="fa-solid fa-rotate' + (S.busy ? ' fa-spin' : '') + '"></i> โหลดใหม่</button></div>' +
      (S.err ? '<div style="color:var(--error);font-size:11px;margin-bottom:6px">⚠️ ' + E(S.err) + '</div>' : '') +
      '<p class="text-muted" style="font-size:10px;margin:0 0 10px">บันทึกการจ่ายที่นี่ = บันทึกลง IPF ทันที · แก้ใน IPF ก็เห็นที่นี่ (กดโหลดใหม่)</p>' + ipPills(vis0);
    if (!S.rows) h += '<div style="color:var(--text3);font-size:12px;padding:14px">' + (S.busy ? '⏳ กำลังโหลด…' : 'ยังไม่มีข้อมูล') + '</div>';
    h += '<div style="display:flex;gap:6px;margin:0 0 10px">' + [['list', '<i class="fa-solid fa-list"></i> รายกรมธรรม์'], ['tl', '<i class="fa-solid fa-timeline"></i> Timeline']].map(function (v) { var on = (S.view || 'list') === v[0];
      return '<button onclick="ipView(\'' + v[0] + '\')" style="font-size:11px;padding:4px 14px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') + ';background:' + (on ? 'color-mix(in srgb,var(--primary) 14%,transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + ';font-weight:' + (on ? 700 : 500) + '">' + v[1] + '</button>'; }).join('') + '</div>';
    if (S.view === 'tl') h += yearlyHtml(vis) + timeline(vis);
    (S.view === 'tl' ? [] : vis).forEach(function (b) {
      var x = b.main, P = (x.pay || []).slice(), D2 = (x.py || x.end) ? duesAll(x) : dues(x), t = today(), amt = prem(b), amtM = Math.round((+x.prem || 0) * (MODE[x.mode] || MODE.y)[2] * 100) / 100, _lp = P.filter(function (p) { return +p.amt > amtM + 0.5; }).sort(function (p, q) { return String(p.due).localeCompare(String(q.due)); }).slice(-1)[0];
      if (_lp && b.riders.length) amt = +_lp.amt;  // unpaid rows use latest actual total (rider premium changes yearly)
      var _x0 = 0, sv = svNow(x), paidSum = P.reduce(function (s, p) { return s + (+p.amt || 0); }, 0);
      var hasDc = P.some(function (p) { return +p.disc > 0; }), byDue = {}; P.forEach(function (p) { (byDue[p.due] = byDue[p.due] || []).push(p); });
      var unpaid = D2.filter(function (d) { return d <= t && !byDue[iso(d)]; }), nxt = D2.find(function (d) { return d > t && !byDue[iso(d)]; });
      var open = 0, showD = D2;  // Dec 25: show every instalment (no collapse)
      h += '<div style="border:1px solid var(--border);border-radius:10px;margin:0 0 12px;overflow:hidden">' +
        '<div style="display:flex;gap:6px 16px;flex-wrap:wrap;align-items:center;padding:8px 12px;background:color-mix(in srgb,var(--primary) 7%,transparent);border-bottom:1px solid var(--border)">' +
        '<b style="font-size:13px">👤 ' + E(b.cust.name) + '</b><a href="#" title="ดูรายละเอียดในหน้า Insurance" onclick="ipGoIns(\'' + E(x.uid) + '\');return false" style="font-size:13px;font-weight:700;color:var(--primary);text-decoration:none">' + E(x.name || x.plan || 'กรมธรรม์') + ' <i class="fa-solid fa-arrow-up-right-from-square" style="font-size:9px"></i></a>' + (x.no ? '<span style="font-size:10px;color:var(--text3)">#' + E(x.no) + '</span>' : '') + (b.riders.length ? '<span style="font-size:10px;color:var(--text3)">+ สัญญาเพิ่มเติม ' + b.riders.length + '</span>' : '') + apBadge(x.uid) +
        '<span style="margin-left:auto;font-size:11px">' + (unpaid.length ? '<span style="color:var(--error);font-weight:700">ค้าง ' + unpaid.length + ' งวด</span>' : nxt ? 'งวดถัดไป <b>' + dmy(iso(nxt)) + '</b>' : '✅ ครบ') + '</span></div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:4px 12px;padding:8px 12px;font-size:11px">' +
        [['เบี้ย/งวด', '฿' + F(amt) + ' <span style="color:var(--text3)">(' + (MODE[x.mode] || MODE.y)[0] + ')</span>'], ['ทุนประกัน', x.sa ? '฿' + F(x.sa).replace(/\.00$/, '') : '–'], ['เริ่ม', dmy(x.date)],
          ['จ่ายแล้วรวม', '฿' + F(paidSum) + ' <span style="color:var(--text3)">(' + P.length + ' งวด)</span>'],
          ['มูลค่ากรมธรรม์', (sv ? '<b>฿' + F(sv.v) + '</b> <span style="color:var(--text3);font-size:9px">' + E(sv.at ? (/^\d{4}-/.test(sv.at) ? 'ณ ' + dmy(sv.at) : sv.at) : '') + '</span>' : '<span style="color:var(--text3)">–</span>') +
            ' <button title="แก้มูลค่าเวนคืน" onclick="ipSv(\'' + E(b.cust.id) + '\',\'' + E(x.uid) + '\')" style="background:none;border:none;cursor:pointer;color:var(--text3)"><i class="fa-solid fa-pen"></i></button>']]
          .map(function (a) { return '<div><div style="color:var(--text3);font-size:10px">' + a[0] + '</div><div style="font-weight:600">' + a[1] + '</div></div>'; }).join('') + '</div>' +
        '<div style="padding:0 12px"><table class="tbl" style="width:100%;font-size:11px"><thead><tr><th>งวด</th><th>ครบกำหนด</th><th style="text-align:right">เบี้ยหลัก</th>' + (b.riders.length ? '<th style="text-align:right" title="จ่ายแล้ว = จ่ายจริง − เบี้ยหลัก · ยังไม่จ่าย = เบี้ย rider ปัจจุบัน">เบี้ยเสริม</th>' : '') + (hasDc ? '<th style="text-align:right">ส่วนลด</th>' : '') + '<th style="text-align:right" title="เบี้ยหลัก + เบี้ยเสริม − ส่วนลด">เบี้ยรวม</th><th>สถานะ</th><th style="text-align:right">จ่ายจริง</th><th>วิธีจ่าย</th><th>วันที่จ่าย</th><th>หมายเหตุ</th><th style="text-align:center;width:84px" title="➕ บันทึกการจ่าย · ✏️ แก้ · 🗑 ลบ">จัดการ</th></tr></thead><tbody>' +
        showD.slice().map(function (d) { var k = iso(d), L = byDue[k] || [], n = D2.indexOf(d) + 1, late = !L.length && d <= t;
          var st = L.length ? '<span style="color:var(--success);font-weight:600">✅ จ่ายแล้ว</span>' : late ? '<span style="color:var(--error);font-weight:600">🔴 ค้าง</span>' : apOf(x.uid) ? '<span style="color:#7c3aed;font-weight:600">🤖 Auto</span>' : '<span style="color:var(--text3)">รอ</span>';
          var rows = L.length ? L : [null];
          return rows.map(function (p, i) { return '<tr' + (late ? ' style="background:color-mix(in srgb,var(--error) 5%,transparent)"' : '') + '>' +
            (i ? '<td></td><td></td><td></td>' + (b.riders.length ? '<td></td>' : '') + (hasDc ? '<td></td>' : '') + '<td></td><td></td>' : (function () { var pd2 = L.reduce(function (s2, q) { return s2 + (+q.amt || 0); }, 0), dc = L.reduce(function (s2, q) { return s2 + (+q.disc || 0); }, 0), tt = L.length ? pd2 : amt, rr = Math.max(0, Math.round((tt - amtM + dc) * 100) / 100);  // เบี้ยเสริม = เบี้ยทั้งหมด − เบี้ยหลัก + ส่วนลด
              return '<td>' + n + '</td><td style="white-space:nowrap">' + dmy(k) + (isLast(x, d) ? LASTB : '') + '</td><td style="text-align:right">' + F(Math.min(amtM, tt)) + '</td>' + (b.riders.length ? '<td style="text-align:right;color:var(--text3)">' + (rr ? F(rr) : '–') + '</td>' : '') + (hasDc ? '<td style="text-align:right;color:var(--success)">' + (dc ? F(dc) : '–') + '</td>' : '') + '<td style="text-align:right;font-weight:600">' + F(tt) + '</td><td>' + st + '</td>'; })()) +
            '<td style="text-align:right">' + (p ? F(p.amt) : '–') + '</td><td>' + (p ? E(CH[p.ch] || p.ch || '') + (p.ch === 'card' && p.card_id ? '<div style="font-size:9px;color:var(--text3)">' + E(cardName(p.card_id)) + '</div>' : '') : '') + '</td><td>' + (p ? dmy(p.d) : '') + '</td><td style="font-size:10px">' + (p ? E(p.rm || '') : '') + '</td>' +
            '<td style="white-space:nowrap;text-align:center"><div style="display:inline-flex;gap:10px;align-items:center">' + (p ? '<button title="แก้การจ่ายนี้" onclick="ipPay(\'' + E(b.cust.id) + '\',\'' + E(x.uid) + '\',\'' + k + '\',\'' + E(p.id) + '\')" style="background:none;border:none;cursor:pointer;color:var(--text3)"><i class="fa-solid fa-pen"></i></button>' +
              '<button title="ลบการจ่ายนี้" onclick="ipDel(\'' + E(b.cust.id) + '\',\'' + E(x.uid) + '\',\'' + E(p.id) + '\')" style="background:none;border:none;cursor:pointer;color:var(--text3)"><i class="fa-solid fa-trash"></i></button>'
              : '<button title="บันทึกการจ่าย" onclick="ipPay(\'' + E(b.cust.id) + '\',\'' + E(x.uid) + '\',\'' + k + '\',\'\')" style="background:none;border:none;cursor:pointer;color:var(--primary)"><i class="fa-solid fa-circle-plus"></i></button>') + '</div></td></tr>'; }).join(''); }).join('') +
        '</tbody></table></div>' + (0 ? '<div style="text-align:center;padding:4px"><a href="#" onclick="ipOpen(\'' + E(x.uid) + '\');return false" style="font-size:10px">' + (open ? 'ย่อ (12 เดือนล่าสุด)' : 'ดูทุกงวด (' + D2.length + ')') + '</a></div>' : '') + '</div>';
    });
    if (S.rows && !vis.length) h += '<div style="color:var(--text3);font-size:12px;padding:14px">ไม่มีกรมธรรม์ที่เลือก · กด "เลือกกรมธรรม์"</div>';
    h += '</div>';
    if (host._h !== h) { host.innerHTML = h; host._h = h; if (S.view === 'tl') try { yearlyChart(); } catch (e) { console.warn('ip chart', e); } }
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
    pop('💰 บันทึกการจ่าย · งวด ' + dmy(due), lbl('จำนวนเงิน (฿) · ยอดจ่ายจริง (หักส่วนลดแล้ว)', '<input class="inp ip-amt" type="number" step="any" value="' + E(def.amt) + '">') + lbl('ส่วนลด (฿) · เบี้ยเสริม = เบี้ยทั้งหมด − เบี้ยหลัก + ส่วนลด', '<input class="inp ip-dc" type="number" step="any" min="0" value="' + E(def.disc || '') + '" placeholder="0">') +
      lbl('วิธีจ่าย', '<select class="sel ip-ch" onchange="this.closest(\'div\').querySelector(\'.ip-cw\').style.display=this.value===\'card\'?\'\':\'none\'">' + Object.keys(CH).map(function (k) { return '<option value="' + k + '"' + (k === def.ch ? ' selected' : '') + '>' + CH[k] + '</option>'; }).join('') + '</select>') +
      '<div class="ip-cw" style="display:' + (def.ch === 'card' ? '' : 'none') + '">' + lbl('บัตรที่ใช้จ่าย', '<input class="inp ip-card" list="ip-cards" placeholder="พิมพ์ค้นหาบัตร" value="' + E(cardName(def.card_id)) + '"><datalist id="ip-cards">' + cards().map(function (c) { return '<option value="' + E(cardName(c.id)) + '">'; }).join('') + '</datalist>') + '</div>' +
      lbl('วันที่จ่าย', '<input class="inp ip-d" type="date" value="' + E(def.d) + '">') + lbl('หมายเหตุ', '<input class="inp ip-rm" type="text" value="' + E(def.rm || '') + '" placeholder="เช่น เลขที่ใบเสร็จ">'),
      async function (o) { var amt = +o.querySelector('.ip-amt').value, d = o.querySelector('.ip-d').value; if (!(amt > 0)) return 'ใส่จำนวนเงิน'; if (!d) return 'ใส่วันที่จ่าย';
        var dcv = +o.querySelector('.ip-dc').value || 0; if (dcv < 0) return 'ส่วนลดต้องไม่ติดลบ';
        var rec = { id: p ? p.id : 'y' + Date.now().toString(36), due: due, d: d, amt: amt, disc: dcv, ch: o.querySelector('.ip-ch').value, rm: o.querySelector('.ip-rm').value.trim() };
        if (rec.ch === 'card') { var cn = o.querySelector('.ip-card').value.trim(), cc = cards().find(function (c) { return cardName(c.id) === cn; }); if (!cc) return 'เลือกบัตรจากรายการ'; rec.card_id = cc.id; }
        var j = await api({ action: 'pay', cid: cid, uid: uid, op: 'add', rec: rec }); f.x.pay = j.pay;
        // update rider premiums in IPF: split (paid − main) across riders in proportion to their current premiums
        try { var bk = all().find(function (z) { return z.main.uid === uid; }), mm = (MODE[f.x.mode] || MODE.y)[2], aM = Math.round((+f.x.prem || 0) * mm * 100) / 100, rs = bk ? bk.riders : [], cur = rs.reduce(function (s2, r) { return s2 + (+r.prem || 0); }, 0), nr = Math.round((amt - aM + dcv) / mm * 100) / 100;
          if (rs.length && nr > 0 && Math.abs(nr - cur) > 0.5) { var up = {}, left = nr; rs.forEach(function (r, i) { var v = i === rs.length - 1 ? left : Math.round((cur ? (+r.prem || 0) / cur : 1 / rs.length) * nr * 100) / 100; left = Math.round((left - v) * 100) / 100; up[r.uid] = v; r.prem = v; });
            await api({ action: 'pay', cid: cid, uid: uid, op: 'rprem', rec: up }); if (typeof toast === 'function') toast('🔄 อัปเดตเบี้ยสัญญาเพิ่มเติมใน IPF เป็น ' + F(nr) + '/ปี'); } } catch (e) { console.warn('rprem', e); } S.open[uid] = S.open[uid]; draw(); if (typeof toast === 'function') toast('✅ บันทึกลง IPF แล้ว'); return ''; }); };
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
      async function (o) { D.inspay_show = [].slice.call(o.querySelectorAll('.ip-c')).filter(function (c) { return c.checked; }).map(function (c) { return c.value; }); try { saveD(); } catch (e) { } draw(); if (window.insDraw) insDraw(); return ''; }); };
  // person filter (by customer id, shared with Insurance page) — D.ins_person
  function ipPills(list) { var P = {}, o = []; list.forEach(function (b) { var k = String(b.cust.id); if (!P[k]) { P[k] = { n: b.cust.name, c: 0 }; o.push(k); } P[k].c++; });
    if (o.length < 2) return ''; var cur = D.ins_person || '';
    var pill = function (on, t, v) { return '<button onclick="ipPerson(\'' + v + '\')" style="font-size:11px;padding:3px 12px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') + ';background:' + (on ? 'color-mix(in srgb,var(--primary) 14%,transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + ';font-weight:' + (on ? 700 : 500) + '">' + t + '</button>'; };
    o.sort(function (a, b) { return String(P[a].n).localeCompare(String(P[b].n), 'th'); });
    return '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0 0 10px"><span style="font-size:9px;font-weight:700;color:var(--text3)">👤 คน</span>' + pill(!cur, 'ทั้งหมด (' + list.length + ')', '') +
      o.map(function (k) { return pill(cur === k, E(P[k].n) + ' (' + P[k].c + ')', E(k)); }).join('') + '</div>'; }
  window.ipPerson = function (k) { D.ins_person = k; try { saveD(); } catch (e) { } draw(); if (window.insDraw) insDraw(); };
  // autopay per policy (CashMan-side, by policy uid → {on, card_id}); 🤖 icon = auto-pay (not ⚡)
  function apOf(uid) { var A = (window.D && D.ins_autopay) || {}, b = all().find(function (z) { return z.main.uid === uid; }), x = b && b.main;
    if (x && x.au) return { on: 1, ipf: 1, dm: x.au_dm || '', card_id: x.au_card || (A[uid] && A[uid].card_id) || ((x.pay || []).filter(function (p) { return p.card_id; }).slice(-1)[0] || {}).card_id || '' };   // from IPF ☑ ตัดอัตโนมัติ
    return A[uid] && A[uid].on ? A[uid] : null; }
  function apBadge(uid) { var a = apOf(uid); return '<span onclick="event.stopPropagation();ipAuto(\'' + E(uid) + '\')" title="ตั้งค่า autopay" style="cursor:pointer;font-size:10px;padding:2px 8px;border-radius:999px;border:1px solid ' + (a ? '#8b5cf6;color:#7c3aed;background:color-mix(in srgb,#8b5cf6 10%,transparent)' : 'var(--border);color:var(--text3)') + '">' + (a ? '🤖 Autopay' + (a.dm ? ' ' + E(a.dm) : '') + (a.card_id ? ' · ' + E(cardName(a.card_id)) : '') : '+ Autopay') + '</span>'; }
  window.ipAuto = function (uid) { var bk = all().find(function (z) { return z.main.uid === uid; }); if (!bk) return; var x = bk.main, a = apOf(uid) || {};
    pop('🔁 ตัดอัตโนมัติ (Auto-pay)', '<label style="display:flex;gap:8px;align-items:center;font-size:12px;margin-bottom:10px"><input type="checkbox" class="ap-on"' + (x.au ? ' checked' : '') + '> 🔁 ตัดอัตโนมัติ (Auto-pay)</label>' +
      lbl('วันที่ตัด (วัน/เดือน · เว้นว่าง = ตามวันครบกำหนด)', '<input class="inp ap-d" placeholder="เช่น 24/12" value="' + E(x.au_dm || '') + '">') +
      lbl('บัตรที่ตัด', '<input class="inp ap-c" list="ap-cards" placeholder="พิมพ์ค้นหาบัตร" value="' + E(cardName(x.au_card || a.card_id)) + '"><datalist id="ap-cards">' + cards().map(function (c) { return '<option value="' + E(cardName(c.id)) + '">'; }).join('') + '</datalist>') +
      '<div style="font-size:9px;color:var(--text3)">บันทึกลง IPF ทันที (ช่องเดียวกับฟอร์มกรมธรรม์ใน IPF)</div>',
      async function (o) { var on = o.querySelector('.ap-on').checked, dm = o.querySelector('.ap-d').value.trim(), cn = o.querySelector('.ap-c').value.trim(), cc = cards().find(function (c) { return cardName(c.id) === cn; });
        if (dm && !/^\d{1,2}\/\d{1,2}$/.test(dm)) return 'วันที่ตัดใช้รูปแบบ วัน/เดือน เช่น 24/12'; if (cn && !cc) return 'เลือกบัตรจากรายการ';
        var j = await api({ action: 'pay', cid: bk.cust.id, uid: uid, op: 'au', rec: { au: on, au_dm: dm, card_id: cc ? cc.id : '' } });
        x.au = j.au; x.au_dm = j.au_dm; x.au_card = j.au_card; var A = D.ins_autopay = D.ins_autopay || {}; delete A[uid]; try { saveD(); } catch (e) { }
        draw(); if (window.insDraw) insDraw(); if (typeof toast === 'function') toast('✅ บันทึก Auto-pay ลง IPF แล้ว'); return ''; }); };
  // ---- Timeline: every upcoming / overdue instalment across shown policies, by month ----
  function tlAmt(b) { var x = b.main, aM = Math.round((+x.prem || 0) * (MODE[x.mode] || MODE.y)[2] * 100) / 100, L = (x.pay || []).filter(function (p) { return +p.amt > aM + 0.5; }).sort(function (p, q) { return String(p.due).localeCompare(String(q.due)); }).slice(-1)[0];
    return L && b.riders.length ? +L.amt : prem(b); }
  function apDate(d, dm) { if (!dm) return d; var a = dm.split('/').map(Number), x = new Date(d.getFullYear(), a[1] - 1, a[0]); if (x - d > 200 * 864e5) x.setFullYear(x.getFullYear() - 1); if (d - x > 200 * 864e5) x.setFullYear(x.getFullYear() + 1); return x; }
  // final instalment: next due would fall on/after end of paying years or contract end
  function isLast(x, d) { var st = pd(x.date), s2 = (MODE[x.mode] || MODE.y)[1], nx = addM(d, s2), ep = st && x.py ? addM(st, 12 * x.py) : null, en = pd(x.end); return !!((ep && nx >= ep) || (en && nx >= en)); }
  var LASTB = ' <span style="font-size:9px;padding:1px 6px;border-radius:999px;background:color-mix(in srgb,var(--success) 15%,transparent);color:var(--success);font-weight:700;white-space:nowrap">🏁 งวดสุดท้าย</span>';
  // full schedule (no 12-month cap) for the yearly summary
  function duesAll(x) { var st = pd(x.date), a = pd(x.pd) || st; if (!a) return []; var s2 = (MODE[x.mode] || MODE.y)[1], k = 0, o = [];
    if (st) while (addM(a, (k - 1) * s2) >= st) k--;
    var endPay = st && x.py ? addM(st, 12 * x.py) : null, end = pd(x.end), cap = addM(today(), 12 * 40);
    for (var i = 0; i < 1200; i++, k++) { var d = addM(a, k * s2); if (endPay && d >= endPay) break; if (end && d >= end) break; if (d > cap) break; o.push(d); } return o; }
  function yearly(list) { var Y = {}, ty = today().getFullYear(), ppl = {};
    list.forEach(function (b) { var x = b.main, P = x.pay || [], byDue = {}, amt = tlAmt(b), nm = b.cust.name, open = !x.py && !x.end; P.forEach(function (p) { byDue[p.due] = 1; });
      P.forEach(function (p) { var y = +String(p.d || p.due).slice(0, 4); if (!y) return; var r = Y[y] = Y[y] || { paid: 0, due: 0, n: 0, last: 0, by: {} }; r.paid += +p.amt || 0; r.by[nm] = (r.by[nm] || 0) + (+p.amt || 0); ppl[nm] = 1; });
      duesAll(x).forEach(function (d) { var k = iso(d); if (byDue[k]) return; var y = d.getFullYear(); if (open && y > ty + 1) return; var r = Y[y] = Y[y] || { paid: 0, due: 0, n: 0, last: 0, by: {} };
        r.due += amt; r.n++; if (isLast(x, d)) r.last++; r.by[nm] = (r.by[nm] || 0) + amt; ppl[nm] = 1; }); });
    return { Y: Y, ys: Object.keys(Y).map(Number).sort(), ppl: Object.keys(ppl).sort(function (p, q) { return p.localeCompare(q, 'th'); }), ty: ty }; }
  function yearlyHtml(list) { var R = yearly(list); if (!R.ys.length) return ''; window._ipYr = R; var tp = 0, td = 0;
    var rows = R.ys.map(function (y) { var r = R.Y[y]; tp += r.paid; td += r.due;
      return '<tr' + (y === R.ty ? ' style="background:color-mix(in srgb,var(--primary) 8%,transparent);font-weight:600"' : '') + '><td>' + y + '</td><td class="r" style="color:var(--text3)">' + (r.paid ? F(r.paid) : '–') + '</td><td class="r">' + (r.due ? F(r.due) : '–') + '</td><td class="r" style="font-weight:700">' + F(r.paid + r.due) + '</td><td style="text-align:center">' + (r.n || '–') + '</td><td>' + (r.last ? '🏁 ' + r.last : '') + '</td></tr>'; }).join('');
    return '<div style="border:1px solid var(--border);border-radius:10px;padding:10px 12px;margin:0 0 12px"><div style="font-size:12px;font-weight:700;margin-bottom:6px">📊 สรุปรายปี</div><div id="ip-yrc" style="height:240px"></div>' +
      '<details style="margin-top:6px"><summary style="cursor:pointer;font-size:11px;color:var(--text3)">ตารางรายปี</summary><div style="overflow-x:auto"><table class="tbl" style="width:100%;font-size:11px"><thead><tr><th>ปี</th><th class="r">จ่ายแล้ว</th><th class="r">ต้องจ่าย</th><th class="r">รวม</th><th style="text-align:center">งวดค้าง/รอ</th><th>งวดสุดท้าย</th></tr></thead><tbody>' + rows +
      '<tr style="font-weight:700;background:var(--bg3)"><td>รวม</td><td class="r">' + F(tp) + '</td><td class="r">' + F(td) + '</td><td class="r">' + F(tp + td) + '</td><td></td><td></td></tr></tbody></table></div></details>' +
      '<div style="font-size:9px;color:var(--text3);margin-top:4px">จ่ายแล้ว = ตามบันทึกจ่าย (ปีที่จ่ายจริง) · ต้องจ่าย = งวดที่ยังไม่บันทึก × เบี้ยล่าสุด · แบบต่อปีไม่มีวันสิ้นสุด (เช่น PA) นับถึงปีหน้า</div></div>'; }
  function yearlyChart() { var R = window._ipYr, el = document.getElementById('ip-yrc'); if (!R || !el || !window.Highcharts) return;
    var dk = document.body.classList.contains('dark') || document.documentElement.getAttribute('data-theme') === 'dark', tc = dk ? '#cbd5e1' : '#475569', gc = dk ? '#334155' : '#e5e7eb', C = ['#2563eb', '#db2777', '#059669', '#d97706', '#7c3aed'];
    var ser = R.ppl.map(function (nm, i) { return { name: nm, color: C[i % C.length], data: R.ys.map(function (y) { var v = R.Y[y].by[nm] || 0; return { y: Math.round(v), color: y < R.ty ? Highcharts.color(C[i % C.length]).setOpacity(.45).get() : undefined }; }) }; });
    Highcharts.chart(el, { chart: { type: 'column', backgroundColor: 'transparent', animation: false, style: { fontFamily: 'inherit' } }, title: { text: null }, credits: { enabled: false },
      xAxis: { categories: R.ys.map(String), labels: { style: { color: tc, fontSize: '10px' } }, lineColor: gc, plotBands: [{ from: R.ys.indexOf(R.ty) - .5, to: R.ys.indexOf(R.ty) + .5, color: dk ? 'rgba(59,130,246,.12)' : 'rgba(59,130,246,.08)' }] },
      yAxis: { title: { text: null }, gridLineColor: gc, labels: { style: { color: tc, fontSize: '10px' }, formatter: function () { return this.value >= 1000 ? (this.value / 1000) + 'k' : this.value; } }, stackLabels: { enabled: R.ys.length <= 16, style: { color: tc, fontSize: '9px', textOutline: 'none' }, formatter: function () { return (this.total / 1000).toFixed(0) + 'k'; } } },
      legend: { itemStyle: { color: tc, fontSize: '10px' } }, tooltip: { shared: true, valueDecimals: 0, valuePrefix: '฿' },
      plotOptions: { column: { stacking: 'normal', borderWidth: 0, animation: false }, series: { animation: false } }, series: ser }); }
  function timeline(list) { var t = today(), it = [];
    list.forEach(function (b) { var x = b.main, P = x.pay || [], byDue = {}, ap = apOf(x.uid), amt = tlAmt(b); P.forEach(function (p) { byDue[p.due] = 1; });
      dues(x).forEach(function (d) { var k = iso(d); if (byDue[k]) return; var pd2 = ap ? apDate(d, ap.dm) : d; it.push({ d: pd2, due: d, b: b, amt: amt, ap: ap, late: d < t }); }); });
    it.sort(function (p, q) { return p.d - q.d; });
    if (!it.length) return '<div style="color:var(--text3);padding:14px;font-size:12px">ไม่มีงวดที่ต้องจ่ายใน 12 เดือนข้างหน้า</div>';
    var MN = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'], g = {}, ord = [], tot = 0;
    it.forEach(function (r) { var k = r.late ? 'late' : r.d.getFullYear() + '-' + ('0' + (r.d.getMonth() + 1)).slice(-2); if (!g[k]) { g[k] = []; ord.push(k); } g[k].push(r); tot += r.amt; });
    var h = '<div style="overflow-x:auto"><table class="tbl" style="width:100%;font-size:11px;min-width:760px"><thead><tr><th>วันที่จ่าย</th><th>อีก</th><th>คน</th><th>กรมธรรม์</th><th>งวดครบกำหนด</th><th>วิธีจ่าย</th><th class="r">ยอด</th><th style="text-align:center">จ่าย</th></tr></thead><tbody>';
    ord.forEach(function (k) { var L = g[k], sum = L.reduce(function (s2, r) { return s2 + r.amt; }, 0), lbl2 = k === 'late' ? '🔴 ค้างจ่าย' : MN[+k.slice(5) - 1] + ' ' + k.slice(0, 4);
      h += '<tr style="background:var(--bg3);font-weight:700"><td colspan="6">' + lbl2 + ' <span style="font-weight:400;color:var(--text3)">(' + L.length + ' งวด)</span></td><td class="r">' + F(sum) + '</td><td></td></tr>';
      L.forEach(function (r) { var x = r.b.main, dd = Math.round((r.d - t) / 864e5);
        h += '<tr' + (r.late ? ' style="background:color-mix(in srgb,var(--error) 6%,transparent)"' : '') + '><td style="white-space:nowrap">' + dmy(iso(r.d)) + '</td><td style="white-space:nowrap;' + (r.late ? 'color:var(--error);font-weight:700' : dd <= 7 ? 'color:var(--error)' : dd <= 30 ? 'color:var(--warning)' : 'color:var(--text3)') + '">' + (r.late ? 'เลย ' + (-dd) + ' วัน' : dd === 0 ? 'วันนี้' : dd + ' วัน') + '</td>' +
          '<td>👤 ' + E(r.b.cust.name) + '</td><td>' + E(x.name || x.plan || '') + (r.b.riders.length ? ' <span style="font-size:9px;color:var(--text3)">+ เสริม ' + r.b.riders.length + '</span>' : '') + '</td><td style="white-space:nowrap">' + dmy(iso(r.due)) + (isLast(x, r.due) ? LASTB : '') + '</td>' +
          '<td>' + (r.ap ? '<span style="color:#7c3aed">🔁 Auto</span>' + (r.ap.card_id ? '<div style="font-size:9px;color:var(--text3)">' + E(cardName(r.ap.card_id)) + '</div>' : '') : '<span style="color:var(--text3)">จ่ายเอง</span>') + '</td>' +
          '<td class="r" style="font-weight:600">' + F(r.amt) + (r.b.riders.length ? '<div style="font-size:9px;color:var(--warning)">เบี้ยเสริมอาจเปลี่ยน</div>' : '') + '</td>' +
          '<td style="text-align:center"><button title="บันทึกการจ่าย" onclick="ipPay(\'' + E(r.b.cust.id) + '\',\'' + E(x.uid) + '\',\'' + iso(r.due) + '\',\'\')" style="background:none;border:none;cursor:pointer;color:var(--primary)"><i class="fa-solid fa-circle-plus"></i></button></td></tr>'; }); });
    h += '<tr style="font-weight:700;background:var(--bg3)"><td colspan="6">รวม ' + it.length + ' งวด (ถึง ' + dmy(iso(it[it.length - 1].d)) + ')</td><td class="r">' + F(tot) + '</td><td></td></tr></tbody></table></div>' +
      '<div style="font-size:9px;color:var(--text3);margin-top:4px">วันที่จ่าย = วันตัด Auto-pay ถ้าตั้งไว้ ไม่งั้น = วันครบกำหนด · ยอด = เบี้ยหลัก + เบี้ยเสริมล่าสุดที่จ่ายจริง · ล่วงหน้า 12 เดือน</div>';
    return h; }
  window.ipView = function (v) { S.view = v; draw(); };
  window.IPF = { apBadge: apBadge, apOf: apOf, api: api, pills: ipPills, all: all, prem: prem, dues: dues, svNow: svNow, load: load, S: S, MODE: MODE };  // shared with ui-insurance.js
  window.ipReload = function () { load(); };
  // click policy name → Accounts & Wealth › Insurance, scrolled to that policy
  window.ipGoIns = function (uid) { var s = document.querySelector('.nav-sub[data-sub="acctins"]'); if (!s) return; s.click(); var n = 0, t = setInterval(function () { var el = document.getElementById('ins-pol-' + uid); if (el || ++n > 30) { clearInterval(t); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); el.style.boxShadow = '0 0 0 2px var(--primary)'; setTimeout(function () { el.style.boxShadow = ''; }, 1800); } } }, 100); };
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
    var k = [S.at && +new Date(S.at), S.busy, S.err, D.ins_person, JSON.stringify(D.inspay_show || null), JSON.stringify(S.open), JSON.stringify(D.ins_autopay || null), S.view].join('|'); if (k === _sk) return; _sk = k; draw(); } catch (e) { console.warn('inspay', e); } }, 1500);
})();
