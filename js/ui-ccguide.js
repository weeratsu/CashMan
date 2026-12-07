/* ui-ccguide.js v1 (Dec 7 2026) — Credit Cards › Card Data Guide
 * One row per card: how its STATEMENT and PAYMENT reach CashMan (auto / manual / where), when to expect the update.
 * Defaults are filled per bank from the current pipeline (GmailSaver → Drive → parse_cardbills.py → card_bills.json;
 * GmailSaver payment mails → card_payments.json). Every field is editable per card and stored in D.card_guide[cardId].
 */
(function () {
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  // per-bank defaults (what the current scripts actually do)
  var BANK = {
    BAY: { stmt: 'auto', stmtHow: 'อีเมล statement@krungsri.com → GmailSaver เก็บ PDF → รัน run_cardbills.bat', pay: 'auto', payHow: 'อีเมลแจ้งชำระ admin@krungsri.com → card_payments.json' },
    KBank: { stmt: 'auto', stmtHow: 'อีเมล K-eMailStatement → GmailSaver เก็บ PDF → รัน run_cardbills.bat', pay: 'auto', payHow: 'อีเมล K PLUS "Result of Bill Payment" → card_payments.json' },
    ttb: { stmt: 'auto', stmtHow: 'อีเมล estatement@eservice.ttbbank.com → GmailSaver เก็บ PDF → รัน run_cardbills.bat', pay: 'manual', payHow: 'กด Mark paid ใน Card Bills / Bills Reminder เอง' },
    UOB: { stmt: 'manual', stmtHow: 'UOB ส่งอีเมลไม่มีไฟล์แนบ → ดาวน์โหลด eStatement จากแอป TMRW → วางไว้ใน Credit Card Statements (root) → รัน run_cardbills.bat', pay: 'manual', payHow: 'กด Mark paid เอง' },
    BBL: { stmt: 'manual', stmtHow: 'ยังไม่มี parser → ใส่ยอดเองใน Card Bills (Extra spend)', pay: 'manual', payHow: 'กด Mark paid เอง' }
  };
  var ST = { auto: ['🤖 Auto', '#16a34a'], manual: ['✋ Manual', '#d97706'], none: ['— ไม่ใช้', '#6b7280'] };
  // v5: c.bank is a bank ID (bk1…) → resolve to the bank's name first, then fall back to the card name
  function bankOf(c) { var id = c.bank || c.issuer || '', bk = (D.banks || []).find(function (x) { return x && (x.id === id || x.name === id); });
    var b = [(bk && (bk.name || bk.short || bk.code)) || '', id, c.name || ''].join(' ');
    return Object.keys(BANK).find(function (k) { return new RegExp('\\b' + k + '\\b', 'i').test(b); }) || ''; }
  function g(c) { if (!D.card_guide) D.card_guide = {}; var d = BANK[bankOf(c)] || { stmt: 'manual', stmtHow: '', pay: 'manual', payHow: '' };
    var o = D.card_guide[c.id] || {}; return { stmt: o.stmt || d.stmt, stmtHow: o.stmtHow != null ? o.stmtHow : d.stmtHow, pay: o.pay || d.pay, payHow: o.payHow != null ? o.payHow : d.payHow, note: o.note || '', _d: !D.card_guide[c.id] }; }
  function pill(s) { var p = ST[s] || ST.manual; return '<span style="font-size:10px;font-weight:700;padding:2px 9px;border-radius:999px;white-space:nowrap;color:' + p[1] + ';border:1px solid color-mix(in srgb,' + p[1] + ' 35%,transparent);background:color-mix(in srgb,' + p[1] + ' 12%,transparent)">' + p[0] + '</span>'; }
  function day(n) { return n ? n + (n == 1 || n == 21 || n == 31 ? 'st' : n == 2 || n == 22 ? 'nd' : n == 3 || n == 23 ? 'rd' : 'th') : '—'; }
  function render() {
    var el = document.getElementById('ccguide-body'); if (!el || !window.D) return;
    var C = (D.cards || []).filter(function (c) { return c && c.active !== false; }).slice().sort(function (a, b) { return (bankOf(a) + a.name).localeCompare(bankOf(b) + b.name); });
    var nA = C.filter(function (c) { return g(c).stmt === 'auto'; }).length;
    var h = '<div class="card"><h2><i class="fa-solid fa-route"></i> Card Data Guide</h2>' +
      '<p class="text-muted" style="font-size:11px;margin:0 0 10px">บิลและการจ่ายของแต่ละบัตรเข้า CashMan ยังไง · Statement auto ' + nA + '/' + C.length + ' ใบ · กด ✏️ แก้โน้ตของแต่ละใบได้</p>' +
      '<div style="font-size:10px;color:var(--text3);border:1px dashed var(--border);border-radius:8px;padding:6px 10px;margin:0 0 10px">' +
      '🔄 <b>ลำดับปกติ:</b> ธนาคารส่งอีเมลหลังวันตัดรอบ 1–3 วัน → GmailSaver เก็บ PDF เข้า <code>Documents\\Bills\\Credit Card Statements</code> (ทุกเช้า ~06:00) → รัน <code>run_cardbills.bat</code> → ยอดขึ้นใน Card Bills · การจ่ายอัปเดตหลังอีเมลแจ้งชำระมาถึง (มักวันเดียวกัน)</div>' +
      '<div style="overflow:auto"><table class="tbl" style="font-size:11px"><thead><tr><th>บัตร</th><th>ตัดรอบ</th><th>ยอดขึ้นราว</th><th>Statement</th><th>ได้มายังไง</th><th>การจ่าย</th><th>อัปเดตยังไง</th><th>โน้ต</th><th></th></tr></thead><tbody>' +
      C.map(function (c) { var x = g(c), sd = +c.statement_day || 0, eta = sd ? day(Math.min(28, sd + 3)) : '—';
        return '<tr><td><b>' + E(c.name) + '</b>' + (c.last4 ? ' <span style="color:var(--text3);font-size:9px">····' + E(c.last4) + '</span>' : '') + '<div style="font-size:9px;color:var(--text3)">' + E(bankOf(c) || c.bank || '') + '</div></td>' +
          '<td>' + day(sd) + '</td><td title="วันตัดรอบ + ~3 วัน">' + (x.stmt === 'auto' ? eta : 'หลังวางไฟล์') + '</td>' +
          '<td>' + pill(x.stmt) + '</td><td style="font-size:10px;max-width:260px">' + E(x.stmtHow) + '</td>' +
          '<td>' + pill(x.pay) + '</td><td style="font-size:10px;max-width:200px">' + E(x.payHow) + '</td>' +
          '<td style="font-size:10px;max-width:180px">' + (x.note ? E(x.note) : '<span style="color:var(--text3)">—</span>') + (x._d ? '<div style="font-size:9px;color:var(--text3)">ค่าเริ่มต้นตามธนาคาร</div>' : '') + '</td>' +
          '<td><button title="แก้ไข" onclick="ccgEdit(\'' + E(c.id) + '\')" style="background:none;border:none;cursor:pointer;color:var(--text3)"><i class="fa-solid fa-pen"></i></button></td></tr>'; }).join('') +
      '</tbody></table></div></div>';
    if (el._h !== h) { el.innerHTML = h; el._h = h; }
  }
  window.ccgEdit = function (id) {
    var c = (D.cards || []).find(function (x) { return x.id === id; }); if (!c) return; var x = g(c);
    var sel = function (k, v) { return '<select id="ccg-' + k + '" class="sel" style="width:100%">' + ['auto', 'manual', 'none'].map(function (o) { return '<option value="' + o + '"' + (o === v ? ' selected' : '') + '>' + ST[o][0] + '</option>'; }).join('') + '</select>'; };
    var ta = function (k, v, ph) { return '<textarea id="ccg-' + k + '" class="inp" rows="2" style="width:100%" placeholder="' + ph + '">' + E(v) + '</textarea>'; };
    var lb = function (t) { return '<div style="font-size:10px;color:var(--text3);margin:8px 0 2px">' + t + '</div>'; };
    var o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10040;display:flex;align-items:center;justify-content:center;padding:16px';
    o.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(520px,96vw);max-height:90vh;overflow:auto;box-shadow:0 10px 40px rgba(0,0,0,.3)">' +
      '<h3 style="margin:0 0 6px;font-size:14px"><i class="fa-solid fa-pen"></i> ' + E(c.name) + '</h3>' +
      lb('Statement') + sel('stmt', x.stmt) + lb('ได้มายังไง / วางไฟล์ที่ไหน') + ta('stmtHow', x.stmtHow, 'เช่น ดาวน์โหลดจากแอป แล้ววางใน …') +
      lb('การจ่าย') + sel('pay', x.pay) + lb('อัปเดตการจ่ายยังไง') + ta('payHow', x.payHow, 'เช่น ตัดบัญชีอัตโนมัติ / กด Mark paid เอง') +
      lb('โน้ต') + ta('note', x.note, 'เช่น ตั้งโอนจากบัญชีไหน, ต้องรอวันไหน') +
      '<div style="display:flex;justify-content:space-between;margin-top:12px"><button class="btn btn-ghost" id="ccg-no">Cancel</button><div style="display:flex;gap:6px"><button class="btn btn-ghost" id="ccg-rs" title="กลับเป็นค่าเริ่มต้นตามธนาคาร">Reset</button><button class="btn btn-primary" id="ccg-yes"><i class="fa-solid fa-check"></i> Save</button></div></div>' +
      '<div style="font-size:9px;color:var(--text3);margin-top:6px">Esc = Cancel</div></div>';
    document.body.appendChild(o);
    var close = function () { o.remove(); }, v = function (k) { return document.getElementById('ccg-' + k).value.trim(); };
    o.querySelector('#ccg-no').onclick = close;
    o.querySelector('#ccg-rs').onclick = function () { delete D.card_guide[id]; try { saveD(); } catch (e) { } close(); render(); };
    o.querySelector('#ccg-yes').onclick = function () { if (!D.card_guide) D.card_guide = {}; D.card_guide[id] = { stmt: v('stmt'), stmtHow: v('stmtHow'), pay: v('pay'), payHow: v('payHow'), note: v('note') };
      try { saveD(); } catch (e) { } if (typeof toast === 'function') toast('✅ บันทึกแล้ว'); close(); render(); };
    o.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    o.addEventListener('mousedown', function (e) { if (e.target === o) close(); });
  };
  // v2: same info + ✏️ edit inside each card's expanded body on Credit Cards › Overview (ccbody_<index into D.cards>)
  function inOverview() {
    document.querySelectorAll('[id^="ccbody_"]').forEach(function (b) {
      if (b.offsetParent === null) return; var i = +b.id.slice(7), c = (D.cards || [])[i]; if (!c) return;
      var x = g(c), h = '<div style="font-size:11px;font-weight:700;margin-bottom:4px">🔄 ข้อมูลบิล / การจ่าย <button title="แก้ไข" onclick="ccgEdit(\'' + E(c.id) + '\')" style="background:none;border:none;cursor:pointer;color:var(--text3)"><i class="fa-solid fa-pen"></i></button></div>' +
        '<div style="display:grid;grid-template-columns:auto 1fr;gap:3px 10px;font-size:11px;align-items:start">' +
        '<span>Statement</span><span>' + pill(x.stmt) + ' <span style="color:var(--text3);font-size:10px">' + E(x.stmtHow) + '</span></span>' +
        '<span>การจ่าย</span><span>' + pill(x.pay) + ' <span style="color:var(--text3);font-size:10px">' + E(x.payHow) + '</span></span>' +
        (x.note ? '<span>โน้ต</span><span style="font-size:10px">' + E(x.note) + '</span>' : '') + '</div>';
      var s = b.querySelector('.ccg-sec'); if (!s) { s = document.createElement('div'); s.className = 'ccg-sec'; s.style.cssText = 'border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin:8px 0'; b.appendChild(s); }
      if (s._h !== h) { s.innerHTML = h; s._h = h; }
    });
  }
  var _r = render; render = function () { _r(); try { inOverview(); } catch (e) { } };
  // v4: app.js menu router only knows a fixed list of subs → open 'ccguide' ourselves (same way it does 'ccfund')
  document.addEventListener('click', function (e) { var s = e.target.closest && e.target.closest('.nav-sub[data-sub="ccguide"]'); if (!s) return;
    setTimeout(function () { try { var t = document.querySelector('#tab-creditcards .sub-tab') || s; window.swCC(t, 'ccguide');
      var p = document.getElementById('cc-ccguide'); if (p) p.classList.add('active');
      document.querySelectorAll('.nav-sub').forEach(function (x) { x.classList.toggle('active', x === s); }); _r(); } catch (er) { console.warn('ccguide open', er); } }, 0); }, true);
  // v3 (Dec 7 2026): the sub-page switcher swCC() didn't know 'ccguide' → panel never became active (blank page)
  (function hook() { if (typeof window.swCC !== 'function') return setTimeout(hook, 150); if (window.swCC._cg) return;
    var o = window.swCC; window.swCC = function (el, tab) { var r = o.apply(this, arguments);
      if (tab === 'ccguide') { var p = document.getElementById('cc-ccguide'); if (p) p.classList.add('active'); try { _r(); } catch (e) { } } return r; };
    window.swCC._cg = 1; window.swCC._cf = o._cf; })();
  setInterval(function () { try { var p = document.getElementById('cc-ccguide'); if (p && p.offsetParent !== null) _r(); inOverview(); } catch (e) { console.warn('ccguide', e); } }, 700);
})();
