/* ui-lmlink.js v3 (Dec 15 2026) — CashMan ↔ LoanMan for Receivable items (two-way).
 * Link on the CashMan item (planned / yearly / monthly / installment, income only):  item.lm = {t:'c', id:<debtor id>} (contract)
 *                                                                                      or {t:'s', id:<person id>} (แชร์เงิน)
 * Shown as the contract / person NAME (looked up live from LoanMan), stored by id.
 * 1) Received in CashMan  → LoanMan: repay txn on the contract, or a share settlement from that person (Code.gs action 'cm').
 *    Remembered in D.lm_synced[<bill key>] = {id, tbl}. Un-mark Received → that LoanMan row is deleted (only rows CashMan created).
 * 2) LoanMan → CashMan: a repay / settlement in LoanMan dated in the bill's month (±10 days of due) marks the bill Received
 *    (amount/date from LoanMan; less than due → partial). Balance is NOT added to any account (unknown where it went).
 * Connection: LegacyMan's config (window.LM_SOURCES.loanman {endpoint, token}) or D.ext_cfg.lm; write uses CM_TOKEN from Code.gs.
 */
/* Dec 23 2026: auto sync both ways DISABLED (user) — set window.LM_AUTO_SYNC=true to re-enable. Link box stays for reference only. */
(function () {
  var CM_TOKEN = 'lm_cm_' + 'Xr7Qp2vN9tLk4sWb', L = { data: null, at: 0, busy: 0, err: '' };
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function F(n) { return (+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function iso(d) { var z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4); return z.toISOString().slice(0, 10); }
  function toast2(m) { try { if (typeof toast === 'function') toast(m); } catch (e) { } }
  if (!window.LM_SOURCES) { var sc = document.createElement('script'); sc.src = '../LegacyMan/js/config-sources.js'; sc.onerror = function () { }; document.head.appendChild(sc); }
  function cfg() { var c = window.LM_SOURCES && window.LM_SOURCES.loanman;
    if (c && c.endpoint) { try { D.ext_cfg = D.ext_cfg || {}; if (!D.ext_cfg.lm || D.ext_cfg.lm.endpoint !== c.endpoint) { D.ext_cfg.lm = { endpoint: c.endpoint, token: c.token }; saveD(); } } catch (e) { } return c; }
    return (window.D && D.ext_cfg && D.ext_cfg.lm && D.ext_cfg.lm.endpoint) ? D.ext_cfg.lm : null; }
  async function load(force) { var c = cfg(); if (!c) { L.err = 'LoanMan not set up (LegacyMan/js/config-sources.js)'; return null; }
    if (L.data && !force && Date.now() - L.at < 5 * 60e3) return L.data; if (L.busy) return L.data; L.busy = 1;
    try { var r = await fetch(c.endpoint + '?token=' + encodeURIComponent(c.token) + '&t=' + Date.now()), j = await r.json(); if (!j || !j.ok) throw new Error(j && j.error || 'read failed'); L.data = j.data || {}; L.at = Date.now(); L.err = '';
      try { localStorage.setItem('cm_lm_cache', JSON.stringify({ d: L.data, at: L.at })); } catch (e) { } }
    catch (e) { L.err = String(e.message || e); if (!L.data) try { var k = JSON.parse(localStorage.getItem('cm_lm_cache') || 'null'); if (k) { L.data = k.d; L.at = k.at; } } catch (er) { } }
    finally { L.busy = 0; } return L.data; }
  async function post(body) { var c = cfg(); if (!c) throw new Error('LoanMan not set up');
    var r = await fetch(c.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action: 'cm', token: CM_TOKEN }, body)) }), j = await r.json();
    if (!j || j.ok === false) throw new Error((j && j.error) || 'LoanMan error'); L.at = 0; return j; }
  // ---- lookups (id → name) ----
  function people() { return (L.data && L.data.people) || []; }
  function debtors() { return ((L.data && L.data.debtors) || []).filter(function (d) { return d && d.kind !== 'hist'; }); }
  function isClosed(d) { return !!(d && (d.closed || /close|ปิด|done/i.test(d.status || '') || (d.bal_now != null && Math.abs(+d.bal_now) < 0.01))); }
  function pName(id) { var p = people().find(function (x) { return x.id === id; }); return p ? p.name : id; }
  function label(lk) { if (!lk) return ''; if (lk.t === 's') return '🍽 Shared bills · ' + pName(lk.id); var d = debtors().find(function (x) { return x.id === lk.id; }); return d ? pName(d.pid) + ' › ' + (d.name || d.id) : lk.id; }
  window.lmLinkLabel = label;
  // ---- which CashMan item does a bill key belong to? ----
  function itemOfKey(key) { var k = String(key || '').split('::')[0], p = k.split('|'), kind = p[0], name = p[1] || '';
    var A = kind === 'P' ? D.planned : kind === 'Y' ? D.yearly : kind === 'M' ? D.monthly : kind === 'I' ? D.installments : null; if (!A) return null;
    return (A || []).find(function (x) { return x && x.name === name && (kind !== 'P' || !p[2] || x.date === p[2]); }) || null; }
  function isRecv(it) { return it && (it.direction === 'income' || /receiv/i.test(it.type || '') || /receiv/i.test((typeof typeName === 'function' ? typeName(it.type) : '') || '')); }
  // ---- suggestion: person name appears in item name ----
  function suggest(it) { var nm = String(it.name || '').toLowerCase(), best = null;
    people().forEach(function (p) { var pn = String(p.name || '').toLowerCase(); if (!pn || nm.indexOf(pn) < 0) return;
      if (/netflix|share|แชร์|spotify|youtube|icloud/i.test(it.name || '')) { best = best || { t: 's', id: p.id }; return; }
      var C = debtors().filter(function (d) { return d.pid === p.id && !isClosed(d); }), am = +it.amount || +it.per_period || 0;
      var c = C.find(function (d) { var w = String(d.name || '').toLowerCase(); return w && nm.indexOf(w) >= 0; }) || C.find(function (d) { var pp = +d.per || +d.inst || +d.pay || 0; return pp && am && Math.abs(pp - am) / am < 0.05; }) || (C.length === 1 ? C[0] : null);
      if (c) best = { t: 'c', id: c.id }; }); return best; }
  // ---- link picker (themed popup) ----
  window.lmPick = async function (kind, idx) { var A = kind === 'P' ? D.planned : kind === 'Y' ? D.yearly : kind === 'M' ? D.monthly : D.installments, it = A && A[idx]; if (!it) return;
    await load(); if (!L.data) return cmAsk ? cmAsk('⚠️ ' + E(L.err || 'Could not load LoanMan'), { title: 'LoanMan', cancel: false }) : null;
    var G = {}; debtors().forEach(function (d) { (G[d.pid] = G[d.pid] || []).push(d); }); var sg = suggest(it), cur = it.lm ? it.lm.t + ':' + it.lm.id : '';
    var opts = '<option value="">— not linked —</option>' + people().slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'th'); }).map(function (p) {
      return '<optgroup label="👤 ' + E(p.name) + '">' + (G[p.id] || []).slice().sort(function (a, b) { return (isClosed(a) - isClosed(b)) || String(b.start || '').localeCompare(String(a.start || '')); }).map(function (d) { var v = 'c:' + d.id, cl = isClosed(d); return '<option value="' + v + '"' + (v === cur ? ' selected' : '') + (cl ? ' style="color:#9ca3af"' : '') + '>' + E(p.name) + ' › ' + E(d.name || d.id) + (cl ? ' (closed)' : '') + '</option>'; }).join('') +
        '<option value="s:' + E(p.id) + '"' + ('s:' + p.id === cur ? ' selected' : '') + '>' + E(p.name) + ' › 🍽 Shared bills</option></optgroup>'; }).join('');
    var ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:10060;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:12px;padding:16px 18px;width:min(420px,96vw)"><h3 style="margin:0 0 4px;font-size:14px">🔗 Link to LoanMan</h3><div style="font-size:11px;color:var(--text3);margin-bottom:10px">' + E(it.name) + '</div>' +
      '<select class="sel" id="lmp-s" style="width:100%">' + opts + '</select>' + (sg && !it.lm ? '<div style="font-size:11px;margin-top:6px">💡 Suggested: <b>' + E(label(sg)) + '</b> <a href="#" id="lmp-sg">✓ Use this</a></div>' : '') +
      '<div style="font-size:10px;color:var(--text3);margin-top:8px">Received in CashMan → repayment recorded in LoanMan · repayment in LoanMan → CashMan marks Received</div>' +
      '<div style="display:flex;justify-content:space-between;gap:8px;margin-top:14px"><button class="btn btn-ghost" id="lmp-x">Cancel</button><button class="btn btn-primary" id="lmp-ok">✓ Save</button></div></div>';
    document.body.appendChild(ov); var sel = ov.querySelector('#lmp-s'), close = function () { ov.remove(); };
    var save = function () { var v = sel.value; if (v) it.lm = { t: v[0], id: v.slice(2) }; else delete it.lm; try { saveD(); } catch (e) { } close(); var l0 = document.querySelector('#rec-edit-ov .lm-link'); if (l0) l0.remove(); decoPop(); refresh(); toast2(v ? '🔗 Linked to LoanMan' : 'Unlinked'); };
    ov.querySelector('#lmp-ok').onclick = save; ov.querySelector('#lmp-x').onclick = close; ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    ov.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); else if (e.key === 'Enter') { e.preventDefault(); save(); } });
    var sgA = ov.querySelector('#lmp-sg'); if (sgA) sgA.onclick = function (e) { e.preventDefault(); sel.value = sg.t + ':' + sg.id; }; setTimeout(function () { sel.focus(); }, 30); };
  function refresh() { ['renderPlanned', 'renderYearly', 'renderMonthly', 'renderInstallments', 'renderBillReminder'].forEach(function (f) { try { if (typeof window[f] === 'function') window[f](); } catch (e) { } }); try { if (window.renderDashCalendar) renderDashCalendar(); } catch (e) { } }
  // ---- 1) CashMan → LoanMan ----
  var busy = 0;
  async function pushOut() { if (window.LM_AUTO_SYNC !== true) return; if (busy || !window.D || !cfg()) return; busy = 1;
    try { var S = D.lm_synced = D.lm_synced || {}, BP = D.bill_payments || {}, ch = 0;
      for (var k in BP) { var r = BP[k]; if (!r || !r.paid || S[k]) continue; var it = itemOfKey(k); if (!it || !it.lm || r._fromLM) continue;
        var amt = +r.paid_amount || +it.amount || 0, dt = r.paid_date || iso(new Date()), cm = 'CM|' + k;
        /* dedupe: same contract/person, same amount, ±3 days, not made by CashMan → link to it, don't add */
        var LD = await load(true), near = function (d) { return Math.abs(new Date(d + 'T00:00:00') - new Date(dt + 'T00:00:00')) <= 3 * 864e5; }, taken = {};
        Object.keys(S).forEach(function (x) { if (S[x] && S[x].id) taken[S[x].id] = 1; });
        var dup = LD && (it.lm.t === 'c' ? (LD.txns || []).find(function (x) { return x.did === it.lm.id && x.type === 'repay' && Math.abs(+x.amt - amt) < 0.01 && near(x.date) && !x.cm && !taken[x.id]; })
                                          : (LD.shares || []).find(function (x) { return x.payer === it.lm.id && x.settle && Math.abs(+x.amt - amt) < 0.01 && near(x.date) && !x.cm && !taken[x.id]; }));
        if (dup) { S[k] = { id: dup.id, tbl: it.lm.t === 'c' ? 'txns' : 'shares', ext: 1 }; ch = 1; toast2('🔗 Already in LoanMan · ' + it.name + ' (not added again)'); continue; }
        try { var j = it.lm.t === 'c' ? await post({ op: 'addtxn', rec: { did: it.lm.id, date: dt, amt: amt, note: 'From CashMan · ' + it.name, cm: cm } })
                                     : await post({ op: 'addshare', rec: { pid: it.lm.id, date: dt, amt: amt, title: '💸 ' + it.name + ' (CashMan)', cm: cm } });
          S[k] = { id: j.id, tbl: it.lm.t === 'c' ? 'txns' : 'shares' }; ch = 1; toast2('🔗 Recorded in LoanMan · ' + it.name); } catch (e) { console.warn('lmlink push', e); L.err = String(e.message || e); } }
      // un-marked → delete in LoanMan
      for (var k2 in S) { var r2 = BP[k2]; if (r2 && r2.paid) continue; var s = S[k2]; if (!s || !s.id || s.ext) { delete S[k2]; ch = 1; continue; }
        try { await post({ op: 'del', tbl: s.tbl, id: s.id }); delete S[k2]; ch = 1; toast2('🔗 Removed from LoanMan'); } catch (e) { console.warn('lmlink del', e); } }
      if (ch) { try { saveD(); } catch (e) { } } } finally { busy = 0; } }
  // ---- 2) LoanMan → CashMan ----
  async function pullIn() { if (window.LM_AUTO_SYNC !== true) return; if (!window.D || typeof billOccurrences !== 'function') return; var any = ['planned', 'yearly', 'monthly', 'installments'].some(function (t) { return (D[t] || []).some(function (x) { return x && x.lm; }); }); if (!any) return;
    var data = await load(); if (!data) return; var t = new Date(), O = []; try { O = billOccurrences(new Date(t.getFullYear() - 1, t.getMonth(), 1), new Date(t.getFullYear(), t.getMonth() + 2, 0)) || []; } catch (e) { return; }
    var BP = D.bill_payments = D.bill_payments || {}, S = D.lm_synced = D.lm_synced || {}, used = {}, ch = 0;
    Object.keys(S).forEach(function (k) { if (S[k] && S[k].id) used[S[k].id] = 1; });
    Object.keys(BP).forEach(function (k) { if (BP[k] && BP[k]._lmId) used[BP[k]._lmId] = 1; });
    O.forEach(function (o) { if (!o || !o.key || !o.due) return; var it = itemOfKey(o.key); if (!it || !it.lm) return;
      var per = o.due.getFullYear() + '-' + ('0' + (o.due.getMonth() + 1)).slice(-2), fk = o.fullKey || (o.key + '::' + per); if (BP[fk] && BP[fk].paid) return;
      var lo = new Date(o.due.getTime() - 10 * 864e5), hi = new Date(o.due.getTime() + 10 * 864e5), inR = function (d) { var x = new Date(String(d) + 'T00:00:00'); return x >= lo && x <= hi; };
      var R = it.lm.t === 'c' ? (data.txns || []).filter(function (x) { return x.did === it.lm.id && x.type === 'repay' && inR(x.date) && !used[x.id]; })
                              : (data.shares || []).filter(function (x) { return x.payer === it.lm.id && x.settle && inR(x.date) && !used[x.id]; });
      if (!R.length) return; var sum = R.reduce(function (s, x) { return s + (it.lm.t === 'c' ? +x.amt || 0 : +(x.split && x.split.me) || +x.amt || 0); }, 0), last = R.map(function (x) { return x.date; }).sort().pop(), due = +o.amount || 0;
      R.forEach(function (x) { used[x.id] = 1; });
      BP[fk] = { paid: sum >= due - 0.005, partial: sum < due - 0.005, paid_amount: Math.round(sum * 100) / 100, paid_date: last, remaining: Math.max(0, Math.round((due - sum) * 100) / 100), due: iso(o.due), type: o.type || '', card: o.card || '', auto_pay: false, _fromLM: 1, _lmId: R[0].id, period: per };
      if (BP[fk].partial) BP[fk].paid = false; ch = 1; toast2('🔗 Received from LoanMan · ' + it.name + ' ฿' + F(sum)); });
    if (ch) { try { saveD(); } catch (e) { } refresh(); } }
  // ---- show link in Edit popup (#rec-edit-ov) + Bills Reminder name badge ----
  function decoPop() { var ov = document.getElementById('rec-edit-ov'); if (!ov || ov.querySelector('.lm-link')) return; var bt = ov.querySelector('button[onclick^="recEditSave("]'); if (!bt) return;
    var m = /recEditSave\('(\w+)',(\d+)\)/.exec(bt.getAttribute('onclick') || ''); if (!m) return; var K = { planned: 'P', yearly: 'Y', monthly: 'M', inst: 'I' }[m[1]]; if (!K) return;
    var A = K === 'P' ? D.planned : K === 'Y' ? D.yearly : K === 'M' ? D.monthly : D.installments, it = A[+m[2]]; if (!it) return;
    // v3: follow the popup's I/E select live (new items / switching to Income show the box without saving first)
    var dsel = ov.querySelector('select[data-f="direction"]'), want = function () { return (dsel ? dsel.value === 'income' : false) || isRecv(it); };
    var d = document.createElement('div'); d.className = 'lm-link'; d.style.cssText = 'border:1px solid ' + (it.lm ? '#8b5cf6' : 'var(--border)') + ';border-radius:8px;padding:6px 8px;margin-top:8px;font-size:11px;display:flex;gap:8px;align-items:center';
    d.innerHTML = '<b style="font-size:9px;color:var(--text3);text-transform:uppercase">🔗 LoanMan</b><span style="flex:1">' + (it.lm ? E(label(it.lm)) : '<span style="color:var(--text3)">Not linked</span>') + '</span><button class="btn btn-ghost" style="font-size:10px" onclick="lmPick(\'' + K + '\',' + m[2] + ')">' + (it.lm ? 'Change' : '+ Link') + '</button>';
    (bt.parentNode && bt.parentNode.parentNode || ov).insertBefore(d, bt.parentNode); d.style.display = want() ? 'flex' : 'none'; if (dsel && !dsel._lm) { dsel._lm = 1; dsel.addEventListener('change', function () { var x = ov.querySelector('.lm-link'); if (x) x.style.display = want() ? 'flex' : 'none'; }); } load().then(function () { var s = d.querySelector('span'); if (s && it.lm) s.textContent = label(it.lm); }); }
  function decoBR() { document.querySelectorAll('button,a').forEach(function (b) { if (b._lm || !/Received/.test(b.textContent || '')) return; var oc = b.getAttribute('onclick') || '', m = /'([PYMI]\|[^']+?)(?:::\d{4}-\d{2})?'/.exec(oc); if (!m) return;
      var it = itemOfKey(m[1].replace(/\\'/g, "'")); b._lm = 1; if (!it || !it.lm) return; b.insertAdjacentHTML('afterend', '<span title="' + E(label(it.lm)) + '" style="font-size:9px;color:#7c3aed;margin-left:4px;cursor:help">🔗 LM</span>'); }); }
  // v3: Edit popup fixes (#rec-edit-ov) — Name field same style as the others; Auto checkbox from the DATA (row HTML cache was stale)
  function fixPop() { var ov = document.getElementById('rec-edit-ov'); if (!ov || ov._fx) return; var bt = ov.querySelector('button[onclick^="recEditSave("]'); if (!bt) return; ov._fx = 1;
    var m = /recEditSave\('(\w+)',(\d+)\)/.exec(bt.getAttribute('onclick') || ''); if (!m) return; var A = m[1] === 'monthly' ? D.monthly : m[1] === 'yearly' ? D.yearly : m[1] === 'inst' ? D.installments : D.planned, it = A && A[+m[2]];
    ov.querySelectorAll('input.inp-inline').forEach(function (x) { x.classList.add('inp'); x.style.cssText += ';border:1px solid var(--border);border-radius:6px;padding:5px 8px;font-size:12px;background:var(--bg2);outline:none'; });
    if (it && m[1] !== 'inst') { var cb = ov.querySelector('input[type=checkbox]:not(.m-chk):not(.y-chk):not(.pl-chk)'); if (cb) cb.checked = !!it.auto_pay; } }
  // ---- boot ----
  function boot() { if (!window.D || typeof saveD !== 'function') return setTimeout(boot, 400);
    var sv = window.saveD; if (!sv._lm) { window.saveD = function () { var o = sv.apply(this, arguments); clearTimeout(window._lmT); window._lmT = setTimeout(pushOut, 900); return o; }; window.saveD._lm = 1; }
    new MutationObserver(function () { fixPop(); decoPop(); clearTimeout(window._lmD); window._lmD = setTimeout(decoBR, 200); }).observe(document.body, { childList: true, subtree: true });
    setTimeout(function () { load().then(function () { pushOut(); pullIn(); }); }, 3000); setInterval(function () { if (!document.hidden) load(true).then(pullIn); }, 5 * 60e3); }
  window.lmLinkSync = function () { return load(true).then(function () { return pushOut(); }).then(pullIn); };
  boot();
})();
