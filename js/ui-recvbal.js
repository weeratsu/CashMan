/* ui-recvbal.js v1 (Dec 10 2026) — Receivables: when you mark an income/receivable item "Received", pick the account
 * (or pocket) the money went into → its balance goes up by the received amount, with a log entry
 * (D.bal_log via balLogSave, D.pocket_log for pockets — same records as Accounts › Balances).
 * Hooks markRowPaid (Bills Reminder / calendar "Received") AFTER ui-partialpay has recorded the amount + date.
 * Each receipt is applied once: D.recv_bal[key+'|'+date+'|'+amount] = {acct_id, pocket_id, amount, at}. Skip = don't touch balances.
 */
(function () {
  function F(n) { return (+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function iso() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function bank(id) { var b = (D.banks || []).find(function (x) { return x.id === id; }); return (b && b.name) || id || ''; }
  function isIncome(key) { try { var t = new Date(), f = new Date(t.getFullYear() - 1, 0, 1), to = new Date(t.getFullYear() + 1, 11, 31);
    var base = String(key).split('::')[0], o = (billOccurrences(f, to) || []).find(function (x) { return x && typeof x.key === 'string' && (x.key === key || x.key.split('::')[0] === base); });
    // v3: receivables come from Planned (category "Receivable" / ie Income) as well as recurring income
    var nm = (base.split('|')[1] || '').trim().toLowerCase(), pl = (D.planned || []).find(function (p) { return String(p.name || p.desc || '').trim().toLowerCase() === nm; });
    var catN = function (c) { try { return String((typeof typeName === 'function' && typeName(c)) || c || ''); } catch (e) { return String(c || ''); } };
    var inc = function (x) { return !!x && (x._income || x.direction === 'income' || /income|receiv/i.test(String(x.ie || x.io || x.kind_ie || '')) || /receiv|รับ/i.test(catN(x.type || x.category))); };
    return inc(o) || inc(pl) || /receiv/i.test(String(o && (o.type || o.info) || '')); } catch (e) { return false; } }
  window.rbIsIncome = isIncome;   // debug: rbIsIncome('<bill key>')
  function opts() { var o = []; (D.accounts || []).filter(function (a) { return a && !a.deleted && !a.closed && a.type !== 'loan'; }).forEach(function (a) {
    var nm = bank(a.bank) + ' · ' + (a.name || '');
    if (a.pockets && a.pockets.length) a.pockets.forEach(function (p) { o.push({ v: a.id + '|' + p.id, t: nm + ' › ' + (p.name || 'pocket'), last: D.recv_last === a.id + '|' + p.id }); });
    else o.push({ v: a.id + '|', t: nm, last: D.recv_last === a.id + '|' }); });
    return o.sort(function (a, b) { return a.t.localeCompare(b.t); }); }
  function apply(v, amt, date) {
    var p = v.split('|'), a = (D.accounts || []).find(function (x) { return x.id === p[0]; }); if (!a) return false;
    if (p[1]) { var pk = (a.pockets || []).find(function (x) { return x.id === p[1]; }); if (!pk) return false;
      pk.balance = Math.round(((+pk.balance || 0) + amt) * 100) / 100; pk.balance_date = date;
      D.pocket_log = D.pocket_log || []; D.pocket_log.push({ id: 'pl' + Date.now().toString(36), date: date, ts: new Date().toISOString(), acct_id: a.id, pocket_id: pk.id, balance: pk.balance, note: 'Receive' });
      a.balance = Math.round(a.pockets.reduce(function (s, x) { return s + (+x.balance || 0); }, 0) * 100) / 100; }
    else a.balance = Math.round(((+a.balance || 0) + amt) * 100) / 100;
    a.balance_date = date; try { if (typeof balLogSave === 'function') balLogSave(a); } catch (e) { }
    D.recv_last = v; return true; }
  function ask(key, amt, date) {
    var O = opts(); if (!O.length) return;
    var o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10080;display:flex;align-items:center;justify-content:center;padding:16px';
    o.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(400px,96vw);box-shadow:0 10px 40px rgba(0,0,0,.3)">' +
      '<h3 style="margin:0 0 4px;font-size:14px"><i class="fa-solid fa-hand-holding-dollar" style="color:var(--success)"></i> Which account did it go to?</h3>' +
      '<div style="font-size:11px;color:var(--text3);margin-bottom:10px">Received <b style="color:var(--success)">+฿' + F(amt) + '</b> on ' + date.split('-').reverse().join('/') + ' → adds to the selected account balance</div>' +
      '<select class="sel rb-a" style="width:100%">' + O.map(function (x) { return '<option value="' + E(x.v) + '"' + (x.last ? ' selected' : '') + '>' + E(x.t) + '</option>'; }).join('') + '</select>' +
      '<div style="display:flex;justify-content:space-between;margin-top:14px"><button class="btn btn-ghost rb-no">Don\'t update balance</button><button class="btn btn-primary rb-yes"><i class="fa-solid fa-check"></i> Add to account</button></div>' +
      '<div style="font-size:9px;color:var(--text3);margin-top:6px">Enter = Add · Esc = Skip</div></div>';
    document.body.appendChild(o);
    var close = function () { o.remove(); };
    var ok = function () { var v = o.querySelector('.rb-a').value; if (apply(v, amt, date)) { D.recv_bal = D.recv_bal || {}; D.recv_bal[key + '|' + date + '|' + amt] = { acct: v, amount: amt, at: new Date().toISOString() };
      try { saveD(); } catch (e) { } try { if (typeof simulate === 'function') simulate(); } catch (e) { }
      if (typeof toast === 'function') toast('💰 +฿' + F(amt) + ' → ' + o.querySelector('.rb-a').selectedOptions[0].text); } close(); };
    o.querySelector('.rb-no').onclick = close; o.querySelector('.rb-yes').onclick = ok;
    o.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); else if (e.key === 'Enter') { e.preventDefault(); ok(); } });
    setTimeout(function () { o.querySelector('.rb-a').focus(); }, 30);
  }
  // v2 (Dec 10 2026): account picker goes INSIDE the Pay popup (ui-partialpay #pp-ov) for receivables, relabelled "Received"
  var pend = null;
  function inject(o, key) {
    if (o._rb) return; o._rb = 1; var O = opts(); if (!O.length) return;
    var h = o.querySelector('h3'); if (h) h.innerHTML = '<i class="fa-solid fa-hand-holding-dollar" style="color:var(--success)"></i> Received';
    var y = o.querySelector('#pp-yes'); if (y) y.innerHTML = '<i class="fa-solid fa-check"></i> Received';
    [].slice.call(o.querySelectorAll('label')).forEach(function (l) { l.innerHTML = l.innerHTML.replace('Amount paid', 'Amount received').replace('Payment date', 'Date received'); });
    var box = document.createElement('div'); box.style.cssText = 'display:flex;flex-direction:column;gap:3px;margin-top:10px';
    box.innerHTML = '<label style="font-size:10px;color:var(--text3)">Into account (adds balance)</label><select id="rb-acct" class="sel" style="width:100%">' +
      '<option value="">— don\'t update balance —</option>' + O.map(function (x) { return '<option value="' + E(x.v) + '"' + (x.last ? ' selected' : '') + '>' + E(x.t) + '</option>'; }).join('') + '</select>';
    var err = o.querySelector('#pp-err'); if (err) err.parentNode.insertBefore(box, err);
    var grab = function () { var a = o.querySelector('#pp-amt'), d = o.querySelector('#pp-date'), s = o.querySelector('#rb-acct');
      pend = { key: key, amt: parseFloat(String(a && a.value || '').replace(/,/g, '')) || 0, date: (d && d.value) || iso(), acct: s ? s.value : '' }; };
    if (y) y.addEventListener('click', grab, true);
    o.addEventListener('keydown', function (e) { if (e.key === 'Enter') grab(); }, true);
  }
  function done() { var p = pend; pend = null; if (!p || !p.acct || !(p.amt > 0)) return;
    var k = p.key + '|' + p.date + '|' + p.amt; if ((D.recv_bal || {})[k]) return;
    if (apply(p.acct, p.amt, p.date)) { D.recv_bal = D.recv_bal || {}; D.recv_bal[k] = { acct: p.acct, amount: p.amt, at: new Date().toISOString() };
      try { saveD(); } catch (e) { } try { if (typeof simulate === 'function') simulate(); } catch (e) { }
      if (typeof toast === 'function') toast('💰 +฿' + F(p.amt) + ' added to account'); } }
  // (kept for reference — the separate popup is no longer used)
  function check(key) { var r = (D.bill_payments || {})[key]; if (!r || !isIncome(key)) return;
    var parts = Array.isArray(r.parts) && r.parts.length ? r.parts : [{ date: r.paid_date || iso(), amount: +r.paid_amount || +r.amount || 0 }];
    var last = parts[parts.length - 1], amt = +last.amount || 0, d = last.date || iso(); if (!(amt > 0)) return;
    if ((D.recv_bal || {})[key + '|' + d + '|' + amt]) return; ask(key, amt, d); }
  function hook() { var o = window.markRowPaid; if (typeof o !== 'function' || o._rb) return !!(o && o._rb);
    // v3: remember the key of every Pay click (calendar calls billPayFromCal → markRowPaid)
    var bc = window.billPayFromCal; if (typeof bc === 'function' && !bc._rb) { var wb = function (key) { window._rbLastKey = key; return bc.apply(this, arguments); }; wb._rb = 1; Object.keys(bc).forEach(function (p) { wb[p] = bc[p]; }); window.billPayFromCal = wb; }
    var w = function (key) { window._rbLastKey = key; var inc = isIncome(key); pend = null; var r = o.apply(this, arguments); if (!inc) return r;
      var n = 0, seen = false, iv = setInterval(function () { var ov = document.getElementById('pp-ov');
        if (ov) { seen = true; inject(ov, key); if (++n > 3000) clearInterval(iv); return; }
        clearInterval(iv); setTimeout(function () { try { done(); } catch (e) { console.warn('recvbal', e); } }, 80); }, 60); return r; };
    w._rb = 1; Object.keys(o).forEach(function (p) { w[p] = o[p]; }); window.markRowPaid = w; return true; }
  var t = setInterval(function () { if (hook()) { /* keep watching: other add-ons may re-wrap later */ } }, 800);
  // v3: calendar may hold an OLD reference to markRowPaid → also catch the popup directly (key comes from the hidden brpd_ input it reads)
  new MutationObserver(function () { var ov = document.getElementById('pp-ov'); if (!ov || ov._rb || ov._rbChk) return; ov._rbChk = 1;
    if (!/^\s*Pay\s*$/.test((ov.querySelector('h3') || {}).textContent || '')) return;
    var ids = [].slice.call(document.querySelectorAll('input[id^="brpd_"]')).map(function (i) { return i.id.slice(5); });
    var k = window._rbLastKey; if (!k) return; if (!isIncome(k)) return; inject(ov, k);
    var n = 0, iv = setInterval(function () { if (document.getElementById('pp-ov')) { if (++n > 3000) clearInterval(iv); return; } clearInterval(iv); setTimeout(done, 80); }, 60); }).observe(document.body, { childList: true });
})();
