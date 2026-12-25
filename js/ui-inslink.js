/* ui-inslink.js v4 (Dec 11 2026) — link Yearly Recurring items ↔ IPF policies (window.IPF from ui-inspay.js).
 * Link stored on the yearly item: D.yearly[i].ins_uid = policy uid  (synced with CashMan data).
 * 1) Yearly detail row gets a "🛡️ กรมธรรม์" box: dropdown of policies + 💡 suggestion (same month, amount ±10%, person name hint).
 * 2) IPF.linkOf(uid) → the yearly item → card / pay day used by Insurance pages + mobile; mismatch warning vs IPF premium.
 * 3) Payment sync: when a linked yearly bill is marked paid in CashMan (D.bill_payments key "<yearly key>::YYYY-MM"),
 *    a pay record is added to IPF for that year's due (once; remembered in D.ins_synced[key]).
 */
(function () {
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function F(n) { return (+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function iso(d) { var z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4); return z.toISOString().slice(0, 10); }
  function pols() { try { return window.IPF ? IPF.all() : []; } catch (e) { return []; } }
  function lbl(b) { return '👤 ' + (b.cust.name || '') + ' · ' + (b.main.name || b.main.plan || 'กรมธรรม์'); }
  function opts(P, cur) { var G = {}; P.forEach(function (z) { var n = z.cust.name || '–'; (G[n] = G[n] || []).push(z); });
    return Object.keys(G).sort(function (a, b) { return a.localeCompare(b, 'th'); }).map(function (n) { return '<optgroup label="👤 ' + E(n) + '">' + G[n].sort(function (a, b) { return String(a.main.name || '').localeCompare(String(b.main.name || ''), 'th'); }).map(function (z) { return '<option value="' + E(z.main.uid) + '"' + (z.main.uid === cur ? ' selected' : '') + '>' + E(n) + ' · ' + E(z.main.name || z.main.plan || 'กรมธรรม์') + '</option>'; }).join('') + '</optgroup>'; }).join(''); }
  var PH = { mum: /แม่|mum|mom|mother/i, dad: /พ่อ|dad|father/i };
  function score(y, b) { var x = b.main, M = (IPF.MODE[x.mode] || IPF.MODE.y), per = IPF.prem(b), du = IPF.dues(x), s = 0;
    if (M[1] !== 12) return 0;
    if (du.some(function (d) { return d.getMonth() + 1 === +y.month; })) s += 2;
    var a = +y.amount || 0; if (a && per && Math.abs(a - per) / per <= 0.1) s += 2 - Math.abs(a - per) / per * 10;
    var nm = String(y.name || ''), cn = String(b.cust.name || '');
    if (cn && nm.indexOf(cn) >= 0) s += 2; else Object.keys(PH).forEach(function (k) { if (PH[k].test(nm) && PH[k].test(cn)) s += 2; });
    if (/aia/i.test(nm) && /aia/i.test(x.company || 'AIA')) s += .5; return s; }
  function suggest(y) { var used = {}; (D.yearly || []).forEach(function (z) { if (z.ins_uid) used[z.ins_uid] = 1; });
    var best = null; pols().forEach(function (b) { if (used[b.main.uid]) return; var s = score(y, b); if (s >= 4 && (!best || s > best.s)) best = { b: b, s: s }; }); return best && best.b; }
  function linkOf(uid) { return (D.yearly || []).find(function (y) { return y.ins_uid === uid && (!y.status || y.status === 'Active'); }) || null; }
  window.insLinkSet = function (i, uid) { var y = D.yearly[i]; if (!y) return; if (uid) y.ins_uid = uid; else delete y.ins_uid; try { saveD(); } catch (e) { } decorate(); if (typeof toast === 'function') toast(uid ? '🛡️ ผูกกรมธรรม์แล้ว' : 'ยกเลิกการผูก'); };
  // ---- 1) Yearly detail box ----
  function decorate() { var body = document.getElementById('yearly-body'); if (!body || !window.IPF || !window.D) return; var P = pols(); if (!P.length) return;
    body.querySelectorAll('tr.y-detail').forEach(function (tr) { var i = +tr.getAttribute('data-yrow'), y = D.yearly[i], g = tr.querySelector('.rec-det'); if (!y || !g) return;
      var old = g.querySelector('.ins-link'); if (old) old.remove(); if (y.direction === 'income') return;
      var b = y.ins_uid && P.find(function (z) { return z.main.uid === y.ins_uid; }), sg = !y.ins_uid && /insur|ประกัน|aia|allianz|life/i.test((y.name || '') + ' ' + (y.type || '')) ? suggest(y) : null;
      var w = ''; if (b) { var per = IPF.prem(b); if (Math.abs(per - (+y.amount || 0)) > 1) w = '<div style="color:var(--warning);font-size:9px;margin-top:3px">⚠ เบี้ย IPF ฿' + F(per) + ' ≠ ฿' + F(y.amount) + ' <a href="#" onclick="D.yearly[' + i + '].amount=' + per + ';saveD();renderYearly();return false">ใช้ยอด IPF</a></div>'; }
      var d = document.createElement('div'); d.className = 'ins-link'; d.style.cssText = 'background:var(--bg2,#fff);border:1px solid ' + (b ? '#8b5cf6' : 'var(--border)') + ';border-radius:8px;padding:6px 8px;min-width:0;grid-column:span 2';
      d.innerHTML = '<div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px">🛡️ กรมธรรม์ (IPF)</div>' +
        '<select class="sel" style="font-size:10px;max-width:100%" onchange="insLinkSet(' + i + ',this.value)"><option value="">— ไม่ผูก —</option>' + opts(P, y.ins_uid) + '</select>' +
        (sg ? '<div style="font-size:9px;margin-top:3px">💡 แนะนำ: <b>' + E(lbl(sg)) + '</b> <a href="#" onclick="insLinkSet(' + i + ',\'' + E(sg.main.uid) + '\');return false">✓ ผูก</a></div>' : '') + w;
      g.appendChild(d); }); }
  // v2: Edit-yearly popup (#rec-edit-ov) — add the same box there
  function decoPop() { var ov = document.getElementById('rec-edit-ov'); if (!ov || ov.querySelector('.ins-link') || !window.IPF) return;
    var bt = ov.querySelector('button[onclick^="recEditSave(\'yearly\'"]'); if (!bt) return; var i = +((/,(\d+)\)/.exec(bt.getAttribute('onclick')) || [])[1]), y = D.yearly[i]; if (!y || y.direction === 'income') return;
    var P = pols(), host = ov.querySelector('.y-detail .rec-det') || ov.querySelector('.y-detail') || bt.parentNode.parentNode;
    var d = document.createElement('div'); d.className = 'ins-link'; d.style.cssText = 'border:1px solid ' + (y.ins_uid ? '#8b5cf6' : 'var(--border)') + ';border-radius:8px;padding:6px 8px;margin-top:8px;font-size:11px;grid-column:1/-1';
    if (!P.length) { d.innerHTML = '🛡️ กรมธรรม์ (IPF): <span style="color:var(--text3)">ยังไม่มีข้อมูล IPF — เปิด Insurance Payments แล้วกดโหลดใหม่</span>'; host.appendChild(d); return; }
    var b = y.ins_uid && P.find(function (z) { return z.main.uid === y.ins_uid; }), sg = !y.ins_uid ? suggest(y) : null, w = '';
    if (b) { var per = IPF.prem(b); if (Math.abs(per - (+y.amount || 0)) > 1) w = '<div style="color:var(--warning);font-size:10px;margin-top:3px">⚠ เบี้ย IPF ฿' + F(per) + ' ≠ ฿' + F(y.amount) + '</div>'; }
    d.innerHTML = '<div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;margin-bottom:3px">🛡️ กรมธรรม์ (IPF)</div><select class="sel" onchange="insLinkSet(' + i + ',this.value);window._insRePop()"><option value="">— ไม่ผูก —</option>' +
      opts(P, y.ins_uid) + '</select>' +
      (sg ? '<div style="font-size:10px;margin-top:3px">💡 แนะนำ: <b>' + E(lbl(sg)) + '</b> <a href="#" onclick="insLinkSet(' + i + ',\'' + E(sg.main.uid) + '\');window._insRePop();return false">✓ ผูก</a></div>' : '') + w;
    host.appendChild(d); }
  window._insRePop = function () { var l = document.querySelector('#rec-edit-ov .ins-link'); if (l) l.remove(); setTimeout(decoPop, 30); };
  new MutationObserver(function () { if (document.getElementById('rec-edit-ov')) decoPop(); }).observe(document.body, { childList: true });
  // ---- 2) expose to IPF + override autopay card from linked yearly ----
  function hookIPF() { if (!window.IPF || IPF._lk) return; IPF._lk = 1; IPF.linkOf = linkOf;
    var ap = IPF.apOf; IPF.apOf = function (uid) { var y = linkOf(uid), a = ap ? ap(uid) : null; if (!y) return a; if (!a && !y.auto_pay) return null;  // Dec 25: linked Yearly item alone ≠ autopay (only if Yearly is auto-pay or policy has Autopay)
      var c = (D.cards || []).find(function (k) { return k.id === y.card || k.name === y.card; }); return Object.assign({}, a || {}, { on: 1, yearly: y.name, card_id: c ? c.id : (a && a.card_id) || '', card: c ? (c.name || '') + (c.last4 ? ' ·' + c.last4 : '') : (y.card && y.card !== 'Cash/Direct' ? y.card : ''), dm: (y.billing_day || '') + '/' + (y.month || ''), auto: !!y.auto_pay }); }; }
  // ---- 3) payment sync CashMan → IPF ----
  var busy = 0;
  async function sync() { if (busy || !window.IPF || !IPF.api || !window.D || !D.bill_payments) return; var P = pols(); if (!P.length) return; busy = 1;
    try { var S = D.ins_synced = D.ins_synced || {}, ch = 0;
      for (var y of (D.yearly || [])) { if (!y.ins_uid) continue; var b = P.find(function (z) { return z.main.uid === y.ins_uid; }); if (!b) continue;
        var pre = (typeof _billKeyId === 'function' ? _billKeyId('Y', y.name) : 'Y|' + y.name) + '::';
        for (var k in D.bill_payments) { if (k.indexOf(pre) !== 0 || S[k]) continue; var r = D.bill_payments[k]; if (!r || !r.paid) continue;
          var yr = +String(k.slice(pre.length)).slice(0, 4) || +String(r.due || r.paid_date).slice(0, 4), x = b.main, du = IPF.dues(x).filter(function (d) { return d.getFullYear() === yr; })[0];
          if (!du) { S[k] = 'nodue'; ch = 1; continue; } var dk = iso(du);
          if ((x.pay || []).some(function (p) { return p.due === dk; })) { S[k] = 'had'; ch = 1; continue; }
          var cc0 = r.card || y.card, c = (D.cards || []).find(function (q) { return q.id === cc0 || q.name === cc0; }), rec = { id: 'cm' + Date.now().toString(36), due: dk, d: r.paid_date || iso(new Date()), amt: +r.paid_amount || +y.amount || IPF.prem(b), ch: c ? 'card' : 'transfer', rm: 'จาก CashMan · ' + y.name };
          if (c) rec.card_id = c.id;
          try { var j = await IPF.api({ action: 'pay', cid: b.cust.id, uid: x.uid, op: 'add', rec: rec }); x.pay = j.pay || (x.pay || []).concat([rec]); S[k] = rec.id; ch = 1; if (typeof toast === 'function') toast('🛡️ บันทึกจ่าย ' + (x.name || '') + ' ลง IPF แล้ว'); }
          catch (e) { console.warn('inslink sync', e); } } }
      // Dec 25 2026: AUTOPAY — policy set to Autopay (IPF ☑ / CashMan badge / linked auto Yearly) → once the due date has passed and
      // nothing is recorded for that due, add the payment to IPF automatically (amount = premium, card = autopay card). Once per due.
      var A = D.ins_auto_done = D.ins_auto_done || {}, today = iso(new Date());
      for (var b2 of P) { var x2 = b2.main, ap = IPF.apOf ? IPF.apOf(x2.uid) : null; if (!ap) continue; var ly = linkOf(x2.uid); if (ly && !ly.auto_pay && !x2.au && !(D.ins_autopay || {})[x2.uid]) continue;
        var dues = IPF.dues(x2).filter(function (d) { var k = iso(d); return k <= today && k >= iso(new Date(Date.now() - 45 * 864e5)); });
        for (var d2 of dues) { var dk2 = iso(d2), key = x2.uid + '|' + dk2; if (A[key] || (x2.pay || []).some(function (p) { return p.due === dk2; })) continue;
          var cid = ap.card_id || '', rec2 = { id: 'au' + Date.now().toString(36), due: dk2, d: dk2, amt: IPF.prem(b2), ch: cid ? 'card' : 'transfer', rm: 'Autopay (CashMan)' }; if (cid) rec2.card_id = cid;
          try { var j2 = await IPF.api({ action: 'pay', cid: b2.cust.id, uid: x2.uid, op: 'add', rec: rec2 }); x2.pay = j2.pay || (x2.pay || []).concat([rec2]); A[key] = rec2.id; ch = 1; if (typeof toast === 'function') toast('🤖 Autopay recorded · ' + (x2.name || '') + ' ' + dk2); }
          catch (e) { console.warn('autopay', e); } } }
      try { if (ch && typeof window.ipView === 'function') { var lb = document.querySelector('#bp-inspay'); if (lb && lb.offsetParent !== null) IPF.load(); } } catch (e) { }
      if (ch) { try { saveD(); } catch (e) { } } } finally { busy = 0; } }
  // ---- boot ----
  function boot() { if (!window.D || typeof renderYearly !== 'function') return setTimeout(boot, 300); hookIPF();
    var r = window.renderYearly; window.renderYearly = function () { var o = r.apply(this, arguments); try { hookIPF(); decorate(); } catch (e) { console.warn(e); } return o; };
    var sv = window.saveD; if (sv && !sv._lk) { window.saveD = function () { var o = sv.apply(this, arguments); setTimeout(sync, 800); return o; }; window.saveD._lk = 1; }
    setInterval(function () { hookIPF(); if (document.getElementById('yearly-body') && !document.querySelector('#yearly-body .ins-link') && document.querySelector('#yearly-body tr.y-detail')) decorate(); }, 2000);
    setTimeout(sync, 4000); setTimeout(sync, 15000); setInterval(function () { if (!document.hidden) sync(); }, 30 * 60e3); }   // Dec 25 2026: also after IPF has loaded + every 30 min (autopay)
  boot();
})();
