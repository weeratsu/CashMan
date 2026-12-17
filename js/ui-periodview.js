// ui-periodview.js v1 (Nov 27 2026) — Insights › Period View
// One row per pay period (cutoff from → to), columns grouped like the user's Excel:
//   Open | Income | <Type groups: one column per item + group total> | Credit cards (one column per card + total) | Total out | Close
// Data = the SAME simulation the Timeline uses (SIM.dLog events) → numbers always match the Timeline.
//   card_statement → its card column (real money out) · card_charge → shown GREY in its type column, NOT counted
//   payroll_detail → skipped (Net Pay already counts) · Living → own "Daily living" column
// Period cutoffs: D.period_cutoffs = [{from:'YYYY-MM-DD', day:25}] (history; latest from<=date wins). Default day 25.
(function () {
  var COLL = {}; try { COLL = JSON.parse(localStorage.getItem('cm_pv_coll') || '{}'); } catch (e) { }
  function saveColl() { try { localStorage.setItem('cm_pv_coll', JSON.stringify(COLL)); } catch (e) { } }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function F(n) { return (typeof fmt === 'function') ? fmt(n) : (+n || 0).toFixed(2); }
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dmy(d) { return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(); }
  function cutoffs() { if (!Array.isArray(D.period_cutoffs) || !D.period_cutoffs.length) D.period_cutoffs = [{ from: '2000-01-01', day: 25 }]; return D.period_cutoffs.slice().sort(function (a, b) { return a.from < b.from ? -1 : 1; }); }
  function dayFor(d) { var c = cutoffs(), s = iso(d), r = c[0].day; c.forEach(function (x) { if (x.from <= s) r = x.day; }); return Math.min(28, Math.max(1, +r || 25)); }
  // period start for a date: last cutoff day on/before it
  function pStart(d) { var cd = dayFor(d), y = d.getFullYear(), m = d.getMonth(); if (d.getDate() < cd) { m--; if (m < 0) { m = 11; y--; } } return new Date(y, m, cd); }
  function pEnd(s) { var n = new Date(s.getFullYear(), s.getMonth() + 1, dayFor(new Date(s.getFullYear(), s.getMonth() + 1, 1))); n.setDate(n.getDate() - 1); return n; }
  function tName(t) { return (typeof typeName === 'function' ? typeName(t) : t) || t || 'Other'; }
  function cName(c) { return (typeof window.cardDisplayName === 'function' && window.cardDisplayName(c)) || c || ''; }
  function cardObj(c) { return (typeof window.cardResolve === 'function' && window.cardResolve(c)) || (D.cards || []).find(function (x) { return x.name === c || x.id === c; }) || null; }
  var PERIODS = [], COLS = null, ALLP = [];
  // Nov 27 2026: show N periods starting from the CURRENT period (user setting, default 12)
  var NP = parseInt(localStorage.getItem('cm_pv_n') || '12', 10) || 12;
  window.pvN = function (n) { NP = parseInt(n, 10) || 12; try { localStorage.setItem('cm_pv_n', NP); } catch (e) { } render(); };
  window.pvExtend = function (iso2) { if (!D.profile) return; D.profile.end_date = iso2; try { saveD(); } catch (e) { } try { if (typeof simulate === 'function') simulate(); } catch (e) { } render(); if (typeof toast === 'function') toast('✅ Simulation extended to ' + iso2); };
  // Nov 27 2026: estimate flag per item column (D.pv_estimate[colId]=1) + filter all / confirmed / estimate
  var FLT = localStorage.getItem('cm_pv_flt') || 'all';
  function isEst(id) { return !!(D.pv_estimate && D.pv_estimate[id]); }
  window.pvEst = function (id) { id = decodeURIComponent(id); D.pv_estimate = D.pv_estimate || {}; if (D.pv_estimate[id]) delete D.pv_estimate[id]; else D.pv_estimate[id] = 1; try { saveD(); } catch (e) { } render(); };
  window.pvFlt = function (f) { FLT = f; try { localStorage.setItem('cm_pv_flt', f); } catch (e) { } render(); };
  function shown(id) { return FLT === 'all' || (FLT === 'est' ? isEst(id) : !isEst(id)); }
  // Nov 27 2026: real utility bill names carry the period ("ค่าน้ำ 2026-11") → map to the estimate's column
  function nd(e) { var d = String(e.desc || '');
    if (/^ค่าน้ำ\s*\d{4}-\d{2}/.test(d)) return 'Water'; if (/^ค่าไฟ\s*\d{4}-\d{2}/.test(d)) return 'Electricity'; return d; }
  function isReal(e) { return /^ค่า(น้ำ|ไฟ)\s*\d{4}-\d{2}/.test(String(e.desc || '')); }
  // Nov 27 2026: paid / received detection (same records the Pay buttons write) → shown "✓ paid" grey, NOT deducted
  // auto-pay bills and salary are settled automatically on their date
  function isAuto(e) {
    if (e._pet) return true;
    if (e.group === 'payroll_net' || e.group === 'retirement') return true;
    var nm = String(e.desc || '').trim(), hit = false;
    ['monthly', 'yearly', 'installments', 'planned'].forEach(function (k) { (D[k] || []).forEach(function (x) { if (x && String(x.name || '').trim() === nm && x.auto_pay) hit = true; }); });
    return hit;
  }
  function isPaid(e, d) {
    if (isAuto(e)) return true;
    try {
      if (e.group === 'card_statement') {
        var ym = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2);
        var c = cardObj(e.card) || {}, S = +c.statement_day || 1, y = d.getFullYear(), m = d.getMonth() - (S <= 15 ? 1 : 0); if (m < 0) { m += 12; y--; }
        var per = y + '-' + ('0' + (m + 1)).slice(-2), r = (typeof window.cardPaidRecFor === 'function') ? window.cardPaidRecFor(e.card, per) : null;
        return !!(r && r.paid !== false);
      }
      var bp = D.bill_payments || {}, ym2 = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2), nm = e.desc || '';
      return Object.keys(bp).some(function (k) { var r = bp[k]; if (!r || !r.paid) return false; var parts = k.split('::'), kk = parts[0].split('|');
        return kk[1] === nm && (parts[1] === ym2 || (r.paid_date || '').slice(0, 7) === ym2 && false); });
    } catch (er) { return false; }
  }
  // Withdrawals: D.planned_withdrawals = [{id, date, amount, acct_id, pocket_id, for, note}] (manual)
  //              + automatic: pocket linked to a card (card_id) covers that card's statement (up to the pocket balance)
  // a source already counted in the starting balance (ticked Sim) → withdrawal is only a transfer, NOT extra money
  function inSim(aid, pid) { var a = (D.accounts || []).find(function (x) { return x.id === aid; }); if (!a) return false;
    if (pid) { var p = (a.pockets || []).find(function (x) { return x.id === pid; }); if (!p) return false; return p.in_sim === undefined ? a.in_sim !== false : !!p.in_sim; }
    return a.in_sim !== false; }
  function wLabel(aid, pid) { var a = (D.accounts || []).find(function (x) { return x.id === aid; }) || {}, p = (a.pockets || []).find(function (x) { return x.id === pid; });
    return ((typeof bankName === 'function' ? bankName(a.bank) : a.bank) || '') + ' · ' + (a.name || '') + (p ? ' › ' + p.name : ''); }

  function build() {
    if (!window.SIM || !SIM.dLog) return null;
    var start = (typeof cmStartCash === 'function') ? cmStartCash() : (D.profile.starting_cash || 0);
    var P = {}, order = [], bal = start, today = new Date(); today.setHours(0, 0, 0, 0);
    var groups = {}, cards = {}, incs = {}, wcols = {}, W = { used: {} };
    var MW = (D.planned_withdrawals || []).slice().sort(function (x, y) { return x.date < y.date ? -1 : 1; });
    SIM.dLog.forEach(function (en) {
      var ps = pStart(en.date), k = iso(ps);
      if (!P[k]) { P[k] = { from: ps, to: pEnd(ps), open: bal, inc: 0, incItems: [], out: 0, cells: {}, items: {}, grey: {} }; order.push(k); }
      var p = P[k];
      en.events.forEach(function (e) {
        if (e.group === 'payroll_detail' || e._pdfTotal || e.desc === 'Living') return;
        // Nov 27 2026: pet expense (Daily Living & Pets) → own column "สัตว์เลี้ยง", pro-rated merged, auto (never ค้าง)
        var _cn = String((D.profile && D.profile.cat_names) || '').trim();
        if (_cn && String(e.desc || '').indexOf(_cn) === 0) e = Object.assign({}, e, { desc: _cn, type: (typeof typeId === 'function' && typeId('Family')) || 'Family', _pet: 1, _pr: /pro-rated/.test(String(e.desc || '')) }); // Nov 27 2026: pets go under Family
        var a = +e.amount || 0;
        if (e.group === 'card_charge') {          // shown grey in its type column, not counted
          var tg = tName(e.type), col = 'T|' + tg + '|' + nd(e);
          groups[tg] = groups[tg] || {}; groups[tg][col] = nd(e);
          (p.grey[col] = p.grey[col] || []).push({ d: en.date, a: a, desc: e.desc, card: e.card, src: srcOf(e) });
          (p.cch = p.cch || {}); (p.cch[e.card || ''] = p.cch[e.card || ''] || []).push({ d: en.date, a: a, desc: e.desc + (/\(\d+\/\d+\)/.test(e.info || '') && !/\(\d+\/\d+\)/.test(e.desc || '') ? ' ' + (/\(\d+\/\d+\)/.exec(e.info)[0]) : ''), info: tName(e.type) + (/\(\d+\/\d+\)/.test(e.info || '') ? ' · installment' : '') + (/FINAL|✅/.test(e.info || '') ? ' ✅ last period' : '') });
          return;
        }
        // Nov 27 2026: balance starts from TODAY (Sim balance already reflects the past) → items before today never counted.
        // paid → '✓ paid' grey · not paid → '⚠ Unpaid' warning, also not deducted.
        if (en.date < today) { var _pd = isPaid(e, en.date); if (!_pd && a < 0 && e.group !== 'card_charge') (p.over = p.over || []).push({ d: en.date, a: a, desc: e.desc });
          var pc = e.group === 'card_statement' ? 'C|' + (e.card || '') : (a > 0 ? 'I|' + String(e.desc || '').replace(/\s*\(\+Bonus\)/, '') : 'T|' + tName(e.type) + '|' + nd(e));
          if (e.group === 'card_statement') cards[pc] = e.card || ''; else if (a > 0) incs[pc] = pc.slice(2); else { var tg2 = tName(e.type); groups[tg2] = groups[tg2] || {}; groups[tg2][pc] = nd(e); }
          (p.paid = p.paid || {})[pc] = (p.paid[pc] || 0) + Math.abs(a); (p.items[pc] = p.items[pc] || []).push({ d: en.date, a: a, desc: e.desc, info: _pd ? '✓ paid' : '⚠ Pay not pressed (not deducted again)', src: srcOf(e) });
          if (!_pd) (p.unp = p.unp || {})[pc] = 1;
          return;
        }
        bal += a; if (p.from <= today && today <= p.to) { var _it = { d: en.date, a: a, desc: e.desc, info: e.info }; if (a > 0) { p.remIn = (p.remIn || 0) + a; (p.remInL = p.remInL || []).push(_it); } else { p.remOut = (p.remOut || 0) - a; (p.remOutL = p.remOutL || []).push(_it); } }
        // Nov 27 2026: recurring withdrawals — pocket rules (set once): card_id / pays:['C:<cardId>','T:<type>','B:<bill>']
        // withdraw = the bill amount (capped at the bill, not by pocket balance). One pocket per bill.
        if (a < 0) { var co = e.group === 'card_statement' ? cardObj(e.card) : null, tg3 = tName(e.type), bn3 = nd(e), done3 = false;
          (D.accounts || []).forEach(function (ac) { (ac.pockets || []).forEach(function (pk) { if (done3) return;
            var R3 = pk.pays || [], hit = co ? (pk.card_id === co.id || R3.indexOf('C:' + co.id) >= 0) : (e.group !== 'card_charge' && (R3.indexOf('T:' + tg3) >= 0 || R3.indexOf('B:' + bn3) >= 0));
            if (!hit || inSim(ac.id, pk.id)) return; done3 = true;
            var take = -a, wc = 'W|' + ac.id + '|' + pk.id; wcols[wc] = wLabel(ac.id, pk.id);
            p.cells[wc] = (p.cells[wc] || 0) + take; (p.items[wc] = p.items[wc] || []).push({ d: en.date, a: take, desc: 'Withdraw for ' + (co ? cName(e.card) : (e.desc || '')), info: 'auto (pocket rule)', src: '🏧 Pocket pays bill (set in Period View)' });
            p.wd = (p.wd || 0) + take; bal += take; }); }); }
        if (a > 0) { p.inc += a; p.incItems.push({ d: en.date, a: a, desc: e.desc, src: srcOf(e) });
          // Nov 27 2026: income split by source (Net Pay / debt repayment / cashback ...), then a total column
          var il = String(e.desc || 'Income').replace(/\s*\(\+Bonus\)/, '').replace(/^Cashback:.*/, 'Cashback'), ic = 'I|' + il; incs[ic] = il;
          p.cells[ic] = (p.cells[ic] || 0) + a; (p.items[ic] = p.items[ic] || []).push({ d: en.date, a: a, desc: e.desc, info: e.info, src: srcOf(e) });
          return; }
        p.out += -a;
        var col;
        if (e.group === 'card_statement') { col = 'C|' + (e.card || ''); cards[col] = e.card || ''; }
        else if (e.desc === 'Living') { col = 'L|'; }
        else { var g = tName(e.type); col = 'T|' + g + '|' + nd(e); groups[g] = groups[g] || {}; groups[g][col] = nd(e); }
        p.cells[col] = (p.cells[col] || 0) + (-a);
        (p.items[col] = p.items[col] || []).push({ d: en.date, a: a, desc: e.desc, info: e.info, real: isReal(e), src: srcOf(e) });
      });
      p.close = bal;
    });
    order.forEach(function (k, idx) { var p = P[k];
      Object.keys(p.items).forEach(function (col) {
        if (!/\|(Water|Electricity)$/.test(col)) return;
        var L = p.items[col], hasReal = L.some(function (x) { return x.real; }) || (p.paid && p.paid[col]);
        if (!hasReal) { if (L.length) p.est = (p.est || {}), p.est[col] = 1; return; }
        var est = L.filter(function (x) { return !x.real && x.info !== '✓ paid'; }), back = est.reduce(function (t, x) { return t - x.a; }, 0);
        if (!(back > 0.005)) { p.realU = p.realU || {}; p.realU[col] = 1; return; }
        p.items[col] = L.filter(function (x) { return x.real || x.info === '✓ paid'; }); p.cells[col] = Math.max(0, (p.cells[col] || 0) - back); if (!p.cells[col]) delete p.cells[col];
        p.out -= back; p.close += back; (p.realU = p.realU || {})[col] = 1;
        for (var j = idx + 1; j < order.length; j++) { P[order[j]].open += back; P[order[j]].close += back; }
      });
    });
    var dl = +(D.profile && D.profile.daily_living) || 0;
    if (dl > 0) order.forEach(function (k, idx) { var p = P[k], f = p.from < today ? today : p.from; if (p.to < today) return;
      var days = Math.round((p.to - f) / 864e5) + 1; if (days <= 0) return; var amt = Math.round(days * dl * 100) / 100;
      p.cells['L|'] = amt; p.items['L|'] = [{ d: f, a: -amt, desc: 'Daily spending', info: days + '  days × ฿' + F(dl), src: '🍽 Recurring · Daily Living (฿/day)' }]; p.out += amt; p.close -= amt;
      if (p.now) { p.remOut = (p.remOut || 0) + amt; (p.remOutL = p.remOutL || []).push(p.items['L|'][0]); }
      for (var j = idx + 1; j < order.length; j++) { P[order[j]].open -= amt; P[order[j]].close -= amt; } });
    // manual planned withdrawals → added to the period that contains their date
    MW.forEach(function (w) {
      var d = new Date(w.date + 'T00:00:00'), k = iso(pStart(d)), p = P[k]; if (!p) return;
      var wc = 'W|' + (w.acct_id || '') + '|' + (w.pocket_id || ''); wcols[wc] = wLabel(w.acct_id, w.pocket_id);
      p.cells[wc] = (p.cells[wc] || 0) + (+w.amount || 0); (p.items[wc] = p.items[wc] || []).push({ d: d, a: +w.amount || 0, desc: (w.for ? 'Withdraw for ' + w.for : 'Withdraw') , info: w.note || '', wid: w.id, src: '🏧 Period View · planned withdrawal' });
      p.wd = (p.wd || 0) + (+w.amount || 0);
      if (inSim(w.acct_id, w.pocket_id)) { p.items[wc][p.items[wc].length - 1].info = ((w.note || '') + ' · internal transfer (already in balance)').replace(/^ · /, ''); return; }
      // shift this and all later balances
      var started = false; order.forEach(function (kk) { var q = P[kk]; if (kk === k) { started = true; q.close += (+w.amount || 0); return; } if (started) { q.open += (+w.amount || 0); q.close += (+w.amount || 0); } });
    });
    // carry the balance into periods with no events + fill period list
    PERIODS = order.map(function (k) { var p = P[k]; p.key = k; p.past = p.to < today; p.now = p.from <= today && today <= p.to; return p; });
    // columns
    var gNames = Object.keys(groups).sort(function (a, b) { return a.localeCompare(b, undefined, { sensitivity: 'base' }); });
    var cardCols = Object.keys(cards).sort(function (a, b) {
      var A = cardObj(cards[a]) || {}, B = cardObj(cards[b]) || {};
      return (+A.payment_day || 99) - (+B.payment_day || 99) || cName(cards[a]).localeCompare(cName(cards[b]));
    });
    COLS = {
      withdrawals: Object.keys(wcols).sort(function (a, b) { return wcols[a].localeCompare(wcols[b], undefined, { sensitivity: 'base' }); }).map(function (c) { return { id: c, label: wcols[c] }; }),
      incomes: Object.keys(incs).sort(function (a, b) { var A = /^Net Pay/.test(incs[a]) ? 0 : 1, B = /^Net Pay/.test(incs[b]) ? 0 : 1; return A - B || incs[a].localeCompare(incs[b], undefined, { sensitivity: 'base' }); })
        .map(function (c) { return { id: c, label: incs[c] }; }),
      groups: gNames.map(function (g) { return { name: g, cols: Object.keys(groups[g]).sort(function (a, b) { return groups[g][a].localeCompare(groups[g][b], undefined, { sensitivity: 'base' }); }).map(function (c) { return { id: c, label: groups[g][c] }; }) }; }),
      cards: cardCols.map(function (c) { var o = cardObj(cards[c]) || {}; return { id: c, label: cName(cards[c]), due: o.payment_day }; }),
      living: dl > 0
    };
    return true;
  }

  function cell(p, colId, isTotal) {
    var v = p.cells[colId], g = p.grey[colId], pd = p.paid && p.paid[colId];
    if (pd && !v && p.unp && p.unp[colId]) return '<td class="pv-n" style="color:#c2410c" title="Before today, Pay not pressed — not deducted again (today\'s balance already includes it)" onclick="pvPop(\'' + p.key + '\',\'' + encodeURIComponent(colId).replace(/'/g,'%27') + '\')"><span style="font-size:8px">⚠ Unpaid</span> ' + F(pd) + '</td>';
    if (pd && !v) return '<td class="pv-n pv-past" title="Paid/received — not deducted again" onclick="pvPop(\'' + p.key + '\',\'' + encodeURIComponent(colId).replace(/'/g,'%27') + '\')"><span class="pv-paid">✓ paid</span> ' + F(pd) + '</td>';
    if (v) { var past = p.past, ru = p.realU && p.realU[colId], es = !ru && ((p.est && p.est[colId]) || isEst(colId)) && !past;
      return '<td class="pv-n' + (past ? ' pv-past' : '') + '"' + (es ? ' style="font-style:italic;opacity:.6" title="Estimate (no real bill yet)"' : (ru ? ' title="Amount from real bill"' : '')) + ' onclick="pvPop(\'' + p.key + '\',\'' + encodeURIComponent(colId).replace(/'/g,'%27') + '\')">' + (past ? '<span class="pv-paid">paid</span> ' : '') + (ru ? '<span style="font-size:8px">📄</span> ' : '') + F(v) + '</td>'; }
    if (g) { var t = g.reduce(function (s, x) { return s - x.a; }, 0); return '<td class="pv-n pv-grey" title="Card charge ' + E(cName(g[0].card)) + ' — already counted in the card column" onclick="pvPop(\'' + p.key + '\',\'' + encodeURIComponent(colId).replace(/'/g,'%27') + '\')">' + F(t) + '<div class="pv-d">' + dmy(g[0].d).slice(0, 5) + '</div></td>'; }
    return '<td class="pv-n pv-z">–</td>';
  }
  function render() {
    var host = document.getElementById('tab-periodview'); if (!host) return;
    if (!build()) { host.innerHTML = '<div class="card"><p class="text-muted">No simulation yet — open Timeline or press Re-simulate first</p></div>'; return; }
    ALLP = PERIODS; var _ci = ALLP.findIndex(function (x) { return x.now; }); if (_ci < 0) _ci = ALLP.findIndex(function (x) { return !x.past; }); if (_ci < 0) _ci = 0;
    PERIODS = ALLP.slice(_ci, _ci + NP);
    // need more periods than the simulation covers → offer to extend End Date
    var _short = PERIODS.length < NP, _want = null;
    if (PERIODS.length) { var _f = new Date(PERIODS[0].from); _f.setMonth(_f.getMonth() + NP); _f.setDate(_f.getDate() - 1); _want = iso(_f); }
    var C = COLS, cd = cutoffs(), cur = cd[cd.length - 1];
    // header rows
    var h1 = '<th rowspan="2" class="pv-st">Period</th><th rowspan="2" class="pv-st2">To</th><th rowspan="2">Opening</th>';
    var h2 = '';
    function grpHead(key, name, cols, color) {
      var c = !!COLL[key], span = c ? 1 : cols.filter(function (x) { return shown(x.id); }).length + 1;
      h1 += '<th colspan="' + span + '" class="pv-g" style="border-top:3px solid ' + color + '"><span class="pv-tg" onclick="pvColl(\'' + E(key) + '\')">' + (c ? '⊞' : '⊟') + '</span> ' + E(name) + '</th>';
      if (!c) cols.forEach(function (x) { if (!shown(x.id)) return; var es = isEst(x.id), fl = key !== 'CARDS' && key !== 'INC' && key !== 'WD';
        h2 += '<th class="pv-c" title="' + E(x.label) + (fl ? ' · click ☆ to mark/unmark as estimate' : '') + '"' + (es ? ' style="font-style:italic;color:var(--text3)"' : '') + '>' + (fl ? '<span style="cursor:pointer;color:' + (es ? '#d97706' : 'var(--text3)') + '" onclick="pvEst(\'' + encodeURIComponent(x.id).replace(/'/g, '%27') + '\')">' + (es ? '★' : '☆') + '</span> ' : '') + E(x.label) + (x.due ? '<div class="pv-d">Pay ' + x.due + '</div>' : '') + '</th>'; });
      h2 += '<th class="pv-c pv-tot" style="background:color-mix(in srgb,' + color + ' 16%,var(--bg3,#f1f5f9))">Total</th>';
    }
    var PAL = ['#2563eb', '#16a34a', '#ea580c', '#9333ea', '#0891b2', '#db2777', '#ca8a04', '#475569', '#0d9488', '#dc2626'];
    if (C.incomes.length) grpHead('INC', 'Income', C.incomes, '#16a34a');
    if (C.withdrawals.length) grpHead('WD', 'Planned withdrawals', C.withdrawals, '#0891b2');
    C.groups.forEach(function (g, i) { grpHead('T|' + g.name, g.name, g.cols, PAL[i % PAL.length]); });
    if (C.living) { h1 += '<th rowspan="2">Daily spending</th>'; }
    if (C.cards.length) grpHead('CARDS', 'Credit cards', C.cards, '#7c3aed');
    h1 += '<th rowspan="2" class="pv-out">Total out</th><th rowspan="2" class="pv-cl">Closing</th>';
    // body
    var today0 = new Date(); today0.setHours(0, 0, 0, 0);
    var body = PERIODS.map(function (p) {
      var r = '<tr class="' + (p.now ? 'pv-now' : (p.past ? 'pv-pastrow' : '')) + '">' +
        '<td class="pv-st">' + dmy(p.from) + '</td><td class="pv-st2">' + dmy(p.to) + '</td>' +
        '<td class="pv-n">' + (p.to < today0 ? '<span class="pv-z">–</span>' : F(p.open) + (p.now ? '<div class="pv-d">as of today</div>' : '')) + '</td>' +
        '';
      function grp(key, cols) {
        var tot = cols.reduce(function (s, x) { return s + (p.cells[x.id] || 0); }, 0);
        if (!COLL[key]) cols.forEach(function (x) { if (shown(x.id)) r += cell(p, x.id); });
        r += '<td class="pv-n pv-tot">' + (tot ? F(tot) : '–') + '</td>';
      }
      if (C.incomes.length) grp('INC', C.incomes);
      if (C.withdrawals.length) grp('WD', C.withdrawals);
      C.groups.forEach(function (g) { grp('T|' + g.name, g.cols); });
      if (C.living) r += cell(p, 'L|');
      if (C.cards.length) grp('CARDS', C.cards);
      r += '<td class="pv-n pv-out">' + F(p.out) + '</td>' + (p.to < today0 ? '<td class="pv-n pv-z">–</td>' : '<td class="pv-n pv-cl" style="color:' + (p.close < 0 ? 'var(--error)' : 'var(--success)') + '">' + F(p.close) + '</td>') + '</tr>';
      return r;
    }).join('');
    var low = PERIODS.filter(function (p) { return !p.past; }).reduce(function (m, p) { return (!m || p.close < m.close) ? p : m; }, null);
    var neg = PERIODS.filter(function (p) { return !p.past && p.close < 0; }).length;
    // Nov 27 2026: keep the table's scroll position across re-renders (expand/collapse a group)
    var _ow = document.getElementById('pv-wrap'), _sl = _ow ? _ow.scrollLeft : 0, _stp = _ow ? _ow.scrollTop : 0;
    host.innerHTML = '<style>' +
      '#pv-wrap{overflow:auto;max-height:72vh;border:1px solid var(--border);border-radius:8px}' +
      '#pv-t{border-collapse:separate;border-spacing:0;font-size:11px;white-space:nowrap}' +
      '#pv-t th{position:sticky;top:0;background:var(--bg3,#f1f5f9);z-index:2;padding:4px 8px;font-size:10px;font-weight:700;color:var(--text2);border-bottom:1px solid var(--border);border-right:1px solid var(--border)}' +
      '#pv-t thead tr:nth-child(2) th{top:var(--pv-h1,26px)}#pv-t thead tr:first-child th{white-space:nowrap}#pv-t thead th[rowspan]{z-index:5}' +
      '#pv-t td{padding:4px 8px;border-bottom:1px solid var(--border);border-right:1px solid var(--border)}' +
      '#pv-t .pv-st{position:sticky;left:0;z-index:3;background:var(--bg2,#fff);width:96px;min-width:96px;max-width:96px;box-sizing:border-box;white-space:nowrap;overflow:hidden} #pv-t .pv-st2{position:sticky;left:96px;z-index:3;background:var(--bg2,#fff);width:96px;min-width:96px;max-width:96px;box-sizing:border-box;white-space:nowrap;overflow:hidden;box-shadow:2px 0 0 var(--border,#e3e6ee)}' +
      '#pv-t th.pv-st,#pv-t th.pv-st2{z-index:4;background:var(--bg3,#f1f5f9)}' +
      '.pv-n{text-align:right;font-family:var(--mono);cursor:pointer} .pv-z{color:var(--text3);cursor:default}' +
      '.pv-c{max-width:110px;overflow:hidden;text-overflow:ellipsis} .pv-tot{font-weight:700} .pv-g{text-align:center}' +
      '.pv-tg{cursor:pointer;color:var(--primary);font-size:12px} .pv-d{font-size:8px;color:var(--text3);font-weight:400}' +
      '.pv-grey{color:var(--text3);opacity:.6} .pv-past{color:var(--text3)} .pv-paid{font-size:8px;color:var(--success);font-family:inherit}' +
      '.pv-pastrow td{background:var(--bg3,rgba(0,0,0,.03))} .pv-pastrow td.pv-st,.pv-pastrow td.pv-st2{background:var(--bg3,#f1f5f9)}' +
      '.pv-now td{background:#fef9c3!important;font-weight:600} .pv-badge{font-size:8px;padding:1px 6px;border-radius:999px;background:var(--primary);color:#fff}' +
      '.pv-inc{color:var(--success)} .pv-out{font-weight:700} .pv-cl{font-weight:700}' +
      '#pv-t tbody tr:hover td{background:color-mix(in srgb,var(--primary) 7%,transparent)}</style>' +
      '<div class="card"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px"><h2 style="margin:0"><i class="fa-solid fa-table-list"></i> Period View</h2>' +
      '<span style="font-size:10px;color:var(--text3)">Period cut-off day <b>' + cur.day + '</b>' + (cd.length > 1 ? ' (history ' + cd.length + ' ranges)' : '') + ' · same data as Timeline</span>' +
      '<span style="flex:1"></span>' +
      '<span style="font-size:11px;color:var(--text3)">Show</span> <select class="sel" onchange="pvN(this.value)">' + [3, 6, 12, 18, 24, 36].map(function (n) { return '<option value="' + n + '"' + (n === NP ? ' selected' : '') + '>' + n + ' periods</option>'; }).join('') + '</select>' +
      (_short && _want ? ' <a href="#" style="font-size:10px;color:#d97706" title="Simulation runs to ' + E(D.profile.end_date) + '  only" onclick="pvExtend(\'' + _want + '\');return false">⚠ Only ' + PERIODS.length + ' periods — extend to ' + _want + '</a>' : '') + ' ' +
      [['all', 'All'], ['conf', 'Confirmed'], ['est', '★ Estimate']].map(function (x) { var on = FLT === x[0]; return '<button onclick="pvFlt(\'' + x[0] + '\')" style="font-size:11px;padding:3px 11px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') + ';background:' + (on ? 'color-mix(in srgb,var(--primary) 14%,transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + ';font-weight:' + (on ? 700 : 500) + '">' + x[1] + '</button>'; }).join(' ') +
      '<button class="btn btn-ghost" style="font-size:11px;padding:3px 10px" onclick="pvAll(0)">⊞ Collapse all</button><button class="btn btn-ghost" style="font-size:11px;padding:3px 10px" onclick="pvAll(1)">⊟ Expand all</button>' +
      '<button class="btn btn-primary" style="font-size:11px;padding:3px 10px" onclick="pvWd(\'\')"><i class="fa-solid fa-plus"></i> Planned withdrawal</button>' +
      '<button class="btn btn-ghost" style="font-size:11px;padding:3px 10px" onclick="pvPkRules()"><i class="fa-solid fa-wallet"></i> Pocket pays bill</button>' +
      '<button class="btn btn-ghost" style="font-size:11px;padding:3px 10px" onclick="pvCutoff()"><i class="fa-solid fa-gear"></i> Cut-off day</button></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">' +
      (function () { var c = PERIODS.find(function (x) { return x.now; }); if (!c) return '';
        var ov = ALLP.reduce(function (t, x) { return t.concat(x.over || []); }, []), ovT = ov.reduce(function (t, x) { return t - x.a; }, 0);
        var lk = function (k, t) { return '<a href="#" onclick="pvCardPop(\'' + k + '\');return false" style="color:inherit;text-decoration:underline dotted">' + t + '</a>'; };
        var R = function (l, v, col, b) { return '<div style="display:flex;justify-content:space-between;gap:14px;font-size:11px;' + (b ? 'border-top:1px solid var(--border);margin-top:3px;padding-top:3px;font-weight:700;font-size:13px;' : '') + '"><span>' + l + '</span><span style="font-family:var(--mono);color:' + (col || 'inherit') + '">' + v + '</span></div>'; };
        return '<div class="kpi" style="min-width:260px;border:1px solid var(--primary)"><div class="kpi-label">This period ' + dmy(c.from) + ' – ' + dmy(c.to) + '</div>' +
          R('<a href="#" onclick="cmStartPop();return false" style="color:var(--primary)">Balance today 🔍</a>', '฿' + F(c.open)) +
          R(lk('in', '+ To receive'), '+฿' + F(c.remIn || 0), 'var(--success)') + R(lk('out', '− Still to pay'), '−฿' + F(c.remOut || 0), 'var(--error)') +
          ((c.wd || 0) > 0.005 ? R(lk('wd', '+ Planned withdrawals'), '+฿' + F(c.wd), '#0891b2') : '') +
          R('= Carry to next period', (c.close < 0 ? '−' : '') + '฿' + F(Math.abs(c.close)), c.close < 0 ? 'var(--error)' : 'var(--success)', 1) +
          (ov.length ? '<div style="font-size:9px;color:#c2410c;margin-top:4px;cursor:pointer;text-decoration:underline" onclick="pvCardPop(\'over\')">⚠ ' + ov.length + ' items before today not marked paid (฿' + F(ovT) + ') — not deducted again</div>' : '') + '</div>'; })() +
      (low ? '<div class="kpi" style="min-width:180px"><div class="kpi-label">Lowest closing (future)</div><div class="kpi-val" style="color:' + (low.close < 0 ? 'var(--error)' : 'var(--primary)') + '">฿' + F(low.close) + '</div><div style="font-size:9px;color:var(--text3)">Period ' + dmy(low.from) + '</div></div>' : '') +
      '<div class="kpi" style="min-width:150px"><div class="kpi-label">Negative periods</div><div class="kpi-val" style="color:' + (neg ? 'var(--error)' : 'var(--success)') + '">' + neg + ' periods</div></div>' +
      '<div style="font-size:9px;color:var(--text3);align-self:flex-end">Grey = card charge (counted in the card column) · click a number to see items</div></div>' +
      '<div id="pv-wrap"><table id="pv-t"><thead><tr>' + h1 + '</tr><tr>' + h2 + '</tr></thead><tbody>' + body + '</tbody></table></div></div>';
    var now = host.querySelector('.pv-now'); if (now && !host._scrolled) { host._scrolled = 1; setTimeout(function () { var w = document.getElementById('pv-wrap'); w.scrollTop = Math.max(0, now.offsetTop - 60); }, 30); }
    else if (_ow) { var _nw = document.getElementById('pv-wrap'); if (_nw) { _nw.scrollLeft = _sl; _nw.scrollTop = _stp; } }
  }
  window.pvColl = function (k) { COLL[k] = !COLL[k]; saveColl(); render(); };
  window.pvAll = function (open) { (COLS.groups || []).forEach(function (g) { COLL['T|' + g.name] = !open; }); COLL.CARDS = !open; COLL.INC = !open; COLL.WD = !open; saveColl(); render(); };
  // Dec 15 2026: where a figure comes from (shown in the cell popup)
  function srcOf(e) { if (!e) return ''; var g = e.group || '', ic = String(e.icon || ''), d = String(e.desc || '');
    if (g === 'card_statement') return '💳 Card Bills · statement'; if (g === 'card_charge') return '💳 Card Bills · keyed-in extra'; if (g === 'card_pdf') return '📄 Card statement (PDF)';
    if (/^payroll/.test(g)) return '💰 Payroll & Tax'; if (g === 'retirement') return '🏖 Retirement';
    if (/Tax (Refund|Owed)/.test(d)) return '🧾 Payroll & Tax · tax'; if (/^Cashback:/.test(d)) return '💳 Installments · cashback';
    if (ic === '🐱' || e._pet) return '🐱 Recurring · Daily Living & Pets' + (e._pr || /pro-rated/.test(d) ? ' (pro-rated for the first month)' : ' (Cat expense ฿/month)'); if (ic.indexOf('🍽') === 0 || d === 'Living') return '🍽 Recurring · Daily Living (฿/day)';
    if (ic === '📋') return '🔁 Recurring · Monthly'; if (ic === '📆') return '📅 Recurring · Yearly'; if (ic === '📅') return '🧾 Planned'; if (ic === '💳') return '💳 Installments';
    if (ic === '💰') return e.info === 'Full' ? '📅 Recurring · Yearly (income)' : '🔁 Recurring / Planned (income)'; return g ? '· ' + g : ''; }

  // Dec 15 2026: 2-row sticky header — row 2 sits under row 1's REAL height (row 1 can be taller than 26px)
  function pvHdrFix() { var t = document.getElementById('pv-t'); if (!t) return; var r = t.querySelector('thead tr'); if (!r) return; var h = Math.round(r.getBoundingClientRect().height); if (h && t._h1 !== h) { t._h1 = h; t.style.setProperty('--pv-h1', h + 'px'); } }
  setInterval(pvHdrFix, 500); window.addEventListener('resize', pvHdrFix);
  function pop(title, body) {
    var o = document.getElementById('pv-ov'); if (o) o.remove();
    o = document.createElement('div'); o.id = 'pv-ov'; o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10040;display:flex;align-items:center;justify-content:center;padding:16px';
    var dn = null; o.addEventListener('mousedown', function (e) { dn = e.target; }); o.addEventListener('mouseup', function (e) { if (dn === o && e.target === o) o.remove(); dn = null; });
    o.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(480px,96vw);max-height:85vh;overflow:auto;box-shadow:0 10px 40px rgba(0,0,0,.3)">' + title + body +
      '<div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="btn btn-ghost" id="pv-x">Close</button></div><div style="font-size:9px;color:var(--text3);margin-top:6px;text-align:right">Esc = Close</div></div>';
    document.body.appendChild(o); document.getElementById('pv-x').onclick = function () { o.remove(); };
    o.tabIndex = -1; o.addEventListener('keydown', function (e) { if (e.key === 'Escape' || e.key === 'Enter') o.remove(); }); setTimeout(function () { o.focus(); }, 20);
  }
  window.pvPop = function (pk, colEnc) {
    var col = decodeURIComponent(colEnc), p = PERIODS.find(function (x) { return x.key === pk; }); if (!p) return;
    var L = col === 'INC' ? p.incItems : (p.items[col] || []), grey = !L.length && p.grey[col];
    if (grey) L = grey;
    // Nov 28 2026: card statement → also list the charges inside it (items charged to that card in this period)
    if (col.indexOf('C|') === 0 && !grey) { var cc = (p.cch || {})[col.slice(2)] || [];
      if (cc.length) { var sumc = cc.reduce(function (t, x) { return t - x.a; }, 0), st0 = L.reduce(function (t, x) { return t + Math.abs(x.a); }, 0);
        L = L.map(function (x) { return Object.assign({}, x, { _hd: 1 }); }).concat(cc.map(function (x) { return Object.assign({}, x, { _ch: 1 }); }));
        if (st0 - sumc > 0.005) L.push({ d: L[0].d, a: -(st0 - sumc), desc: 'Remainder (other items on the statement)', info: '', _ch: 1 }); } }
    var tot = L.filter(function (x) { return !x._ch; }).reduce(function (s, x) { return s + Math.abs(x.a); }, 0);
    var rows = L.slice().sort(function (a, b) { return (a._ch ? 1 : 0) - (b._ch ? 1 : 0) || a.d - b.d; }).map(function (x) {
      return '<tr' + (x._ch ? ' style="color:var(--text2)"' : (x._hd ? ' style="font-weight:700"' : '')) + '><td style="font-size:11px;white-space:nowrap">' + dmy(x.d) + '</td><td style="font-size:11px' + (x._ch ? ';padding-left:18px' : '') + '">' + (x._ch ? '↳ ' : '') + E(x.desc) + (x.info ? ' <span style="font-size:9px;color:var(--text3)">' + E(x.info) + '</span>' : '') + '</td><td style="font-size:10px;color:var(--text3);white-space:nowrap">' + E(x.src || '') + '</td><td style="text-align:right;font-family:var(--mono);font-size:11px">฿' + F(Math.abs(x.a)) + (x.wid ? ' <a href="#" title="Edit planned withdrawal" style="color:var(--text3);margin-left:6px" onclick="document.getElementById(\'pv-ov\').remove();pvWd(\'' + x.wid + '\');return false"><i class="fa-solid fa-pen"></i></a>' : '') + '</td></tr>'; }).join('');
    pop('<h3 style="margin:0 0 4px;font-size:14px"><i class="fa-solid fa-list"></i> ' + E(col === 'INC' ? 'Income' : (L[0] && L[0].desc) || 'Items') + '</h3><div style="font-size:10px;color:var(--text3);margin-bottom:8px">Period ' + dmy(p.from) + ' – ' + dmy(p.to) + (grey ? ' · card ' + E(cName(L[0].card)) + ' (not counted twice)' : '') + '</div>',
      '<table class="tbl" style="width:100%"><thead><tr><th>Date</th><th>Item</th><th>Source</th><th style="text-align:right">Amount</th></tr></thead><tbody>' + rows + '</tbody><tfoot><tr style="font-weight:700"><td colspan="3">Total</td><td style="text-align:right;font-family:var(--mono)">฿' + F(tot) + '</td></tr></tfoot></table>');
  };
  window.pvCutoff = function () {
    var c = cutoffs(), last = c[c.length - 1];
    var rows = c.map(function (x) { return '<tr><td style="font-size:11px">' + (x.from <= '2000-01-01' ? 'Start' : (typeof fmtDate === 'function' ? fmtDate(x.from) : x.from)) + '</td><td style="font-size:11px">Day ' + x.day + '</td></tr>'; }).join('');
    var o = document.getElementById('pv-ov'); if (o) o.remove();
    o = document.createElement('div'); o.id = 'pv-ov'; o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10040;display:flex;align-items:center;justify-content:center;padding:16px';
    var dn = null; o.addEventListener('mousedown', function (e) { dn = e.target; }); o.addEventListener('mouseup', function (e) { if (dn === o && e.target === o) o.remove(); dn = null; });
    var t = new Date(); t.setHours(0, 0, 0, 0);
    o.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(420px,96vw);box-shadow:0 10px 40px rgba(0,0,0,.3)">' +
      '<h3 style="margin:0 0 4px;font-size:14px"><i class="fa-solid fa-gear"></i> Period cut-off</h3><div style="font-size:10px;color:var(--text3);margin-bottom:8px">Period = cut-off day → the day before next month\'s cut-off (e.g. 25 → 24). Changed job / pay cycle? Add a new range — earlier periods keep the old cycle</div>' +
      '<table class="tbl" style="width:100%;margin-bottom:10px"><thead><tr><th>From</th><th>Cut-off</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div style="display:flex;flex-direction:column;gap:3px"><label style="font-size:10px;color:var(--text3)">Effective from</label><input type="date" id="pv-cf" class="inp" value="' + iso(t) + '"></div>' +
      '<div style="display:flex;flex-direction:column;gap:3px"><label style="font-size:10px;color:var(--text3)">Cut-off day (1–28)</label><input id="pv-cd" class="inp" inputmode="numeric" value="' + last.day + '"></div></div>' +
      '<div id="pv-err" style="color:var(--error);font-size:10px;min-height:14px;margin-top:4px"></div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:6px"><button class="btn btn-ghost" id="pv-no">Cancel</button><button class="btn btn-primary" id="pv-yes"><i class="fa-solid fa-check"></i> Save</button></div>' +
      '<div style="font-size:9px;color:var(--text3);margin-top:6px">Enter = Save · Esc = Cancel</div></div>';
    document.body.appendChild(o);
    var ok = function () {
      var f = document.getElementById('pv-cf').value, d = parseInt(document.getElementById('pv-cd').value, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) { document.getElementById('pv-err').textContent = 'Pick the start date'; return; }
      if (!(d >= 1 && d <= 28)) { document.getElementById('pv-err').textContent = 'Cut-off day must be 1–28'; return; }
      var c2 = cutoffs().filter(function (x) { return x.from !== f; }); c2.push({ from: f, day: d }); D.period_cutoffs = c2;
      try { saveD(); } catch (e) { } o.remove(); render(); if (typeof toast === 'function') toast('✅ Cut-off day set');
    };
    document.getElementById('pv-no').onclick = function () { o.remove(); }; document.getElementById('pv-yes').onclick = ok;
    o.addEventListener('keydown', function (e) { if (e.key === 'Escape') o.remove(); if (e.key === 'Enter') { e.preventDefault(); ok(); } });
    setTimeout(function () { document.getElementById('pv-cd').focus(); }, 30);
  };
  // ---------- manual planned withdrawal (add / edit) ----------
  window.pvWd = function (wid) {
    if (!Array.isArray(D.planned_withdrawals)) D.planned_withdrawals = [];
    var w = D.planned_withdrawals.find(function (x) { return x.id === wid; }) || { date: iso(new Date()), amount: '', acct_id: '', pocket_id: '', for: '', note: '' };
    var opts = '<option value="">— pick account / pocket —</option>';
    (D.accounts || []).filter(function (a) { return a && a.id && a.type !== 'loan'; }).sort(function (x, y) { return wLabel(x.id).localeCompare(wLabel(y.id)); }).forEach(function (a) {
      opts += '<option value="' + E(a.id) + '|"' + (w.acct_id === a.id && !w.pocket_id ? ' selected' : '') + '>' + E(wLabel(a.id)) + '</option>';
      (a.pockets || []).slice().sort(function (x, y) { return (x.name || '').localeCompare(y.name || ''); }).forEach(function (pk) { opts += '<option value="' + E(a.id + '|' + pk.id) + '"' + (w.acct_id === a.id && w.pocket_id === pk.id ? ' selected' : '') + '>&nbsp;&nbsp;› ' + E(pk.name) + '</option>'; });
    });
    var o = document.getElementById('pv-ov'); if (o) o.remove();
    o = document.createElement('div'); o.id = 'pv-ov'; o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10040;display:flex;align-items:center;justify-content:center;padding:16px';
    var dn = null; o.addEventListener('mousedown', function (e) { dn = e.target; }); o.addEventListener('mouseup', function (e) { if (dn === o && e.target === o) o.remove(); dn = null; });
    var f = function (l, h) { return '<div style="display:flex;flex-direction:column;gap:3px"><label style="font-size:10px;color:var(--text3)">' + l + '</label>' + h + '</div>'; };
    o.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(440px,96vw);box-shadow:0 10px 40px rgba(0,0,0,.3)">' +
      '<h3 style="margin:0 0 10px;font-size:14px"><i class="fa-solid fa-money-bill-transfer"></i> ' + (wid ? 'Edit' : 'Add') + ' planned withdrawal</h3>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' + f('Date', '<input type="date" id="pw-d" class="inp" value="' + E(w.date) + '">') + f('Amount (฿)', '<input id="pw-a" class="inp" inputmode="decimal" value="' + (w.amount ? (+w.amount).toFixed(2) : '') + '">') + '</div>' +
      '<div style="margin-top:10px">' + f('Withdraw from', '<select id="pw-s" class="sel" style="width:100%">' + opts + '</select>') + '</div>' +
      '<div style="margin-top:10px">' + f('To pay', '<input id="pw-f" class="inp" value="' + E(w.for) + '" placeholder="e.g. ttb bill, insurance">') + '</div>' +
      '<div style="margin-top:10px">' + f('Note', '<input id="pw-n" class="inp" value="' + E(w.note) + '">') + '</div>' +
      '<div id="pw-err" style="color:var(--error);font-size:10px;min-height:14px;margin-top:4px"></div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:6px"><button class="btn btn-ghost" id="pw-no">Cancel</button><span>' + (wid ? '<button class="btn btn-ghost" id="pw-del" style="color:var(--error);margin-right:6px"><i class="fa-solid fa-trash"></i></button>' : '') + '<button class="btn btn-primary" id="pw-yes"><i class="fa-solid fa-check"></i> Save</button></span></div>' +
      '<div style="font-size:9px;color:var(--text3);margin-top:6px">Enter = Save · Esc = Cancel</div></div>';
    document.body.appendChild(o);
    var ok = function () {
      var d = document.getElementById('pw-d').value, a = parseFloat(String(document.getElementById('pw-a').value).replace(/,/g, '')), src = document.getElementById('pw-s').value.split('|');
      var er = document.getElementById('pw-err');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { er.textContent = 'Pick a date'; return; } if (!(a > 0)) { er.textContent = 'Enter an amount'; return; } if (!src[0]) { er.textContent = 'Pick an account / pocket'; return; }
      var rec = wid ? w : { id: 'wd' + Date.now().toString(36) }; rec.date = d; rec.amount = Math.round(a * 100) / 100; rec.acct_id = src[0]; rec.pocket_id = src[1] || '';
      rec.for = document.getElementById('pw-f').value.trim(); rec.note = document.getElementById('pw-n').value.trim();
      if (!wid) D.planned_withdrawals.push(rec); try { saveD(); } catch (e) { } o.remove(); render(); if (typeof toast === 'function') toast('✅ Planned withdrawal saved');
    };
    document.getElementById('pw-no').onclick = function () { o.remove(); }; document.getElementById('pw-yes').onclick = ok;
    var del = document.getElementById('pw-del'); if (del) del.onclick = function () { o.remove(); cmConfirm('Delete this planned withdrawal?', function () { D.planned_withdrawals = D.planned_withdrawals.filter(function (x) { return x.id !== wid; }); try { saveD(); } catch (e) { } render(); }, { title: 'Delete withdrawal', danger: true }); };
    o.addEventListener('keydown', function (e) { if (e.key === 'Escape') o.remove(); if (e.key === 'Enter') { e.preventDefault(); ok(); } });
    setTimeout(function () { document.getElementById('pw-a').focus(); }, 30);
  };
  // Nov 27 2026: click a row of the "งวดนี้" card → list of items in it
  window.pvCardPop = function (k) {
    var c = PERIODS.find(function (x) { return x.now; }); if (!c) return;
    var L = [], t = '';
    if (k === 'in') { L = c.remInL || []; t = '+ To receive (today – period end)'; }
    else if (k === 'out') { L = c.remOutL || []; t = '− Still to pay (today – period end)'; }
    else if (k === 'wd') { Object.keys(c.items).forEach(function (kk) { if (kk.indexOf('W|') === 0) L = L.concat(c.items[kk].map(function (x) { return Object.assign({}, x, { desc: (x.desc || '') + ' · ' + wLabel(kk.split('|')[1], kk.split('|')[2]) }); })); }); t = '+ Planned withdrawals'; }
    else { L = ALLP.reduce(function (r, x) { return r.concat(x.over || []); }, []); t = '⚠ Before today, Pay not pressed (not deducted again)'; }
    var tot = L.reduce(function (s2, x) { return s2 + Math.abs(x.a); }, 0);
    var rows = L.slice().sort(function (a, b) { return a.d - b.d; }).map(function (x) {
      return '<tr><td style="font-size:11px;white-space:nowrap">' + dmy(x.d) + '</td><td style="font-size:11px">' + E(x.desc) + (x.info ? ' <span style="font-size:9px;color:var(--text3)">' + E(x.info) + '</span>' : '') + '</td><td style="text-align:right;font-family:var(--mono);font-size:11px">฿' + F(Math.abs(x.a)) + '</td></tr>'; }).join('') ||
      '<tr><td colspan="3" style="text-align:center;color:var(--text3);padding:12px">No items</td></tr>';
    pop('<h3 style="margin:0 0 4px;font-size:14px"><i class="fa-solid fa-list"></i> ' + E(t) + '</h3><div style="font-size:10px;color:var(--text3);margin-bottom:8px">Period ' + dmy(c.from) + ' – ' + dmy(c.to) + (k === 'over' ? ' · press Pay in Bills Reminder if already paid' : '') + '</div>',
      '<table class="tbl" style="width:100%"><tbody>' + rows + '</tbody><tfoot><tr style="font-weight:700"><td colspan="2">Total (' + L.length + ')</td><td style="text-align:right;font-family:var(--mono)">฿' + F(tot) + '</td></tr></tfoot></table>');
  };
  // ---------- pocket → what it pays (set once, every period) ----------
  window.pvPkRules = function () {
    var types = {}, bills = {}; (COLS && COLS.groups || []).forEach(function (g) { types[g.name] = 1; g.cols.forEach(function (c) { bills[c.label] = 1; }); });
    var cards = (D.cards || []).filter(function (c) { return c && c.id && (c.status || 'active') === 'active'; });
    var pks = []; (D.accounts || []).forEach(function (a) { (a.pockets || []).forEach(function (p) { if (p && p.id) pks.push({ a: a, p: p }); }); });
    pks.sort(function (x, y) { return wLabel(x.a.id, x.p.id).localeCompare(wLabel(y.a.id, y.p.id)); });
    var opt = function (v, t, on) { return '<option value="' + E(v) + '"' + (on ? ' selected' : '') + '>' + E(t) + '</option>'; };
    var rows = pks.map(function (x) { var R = x.p.pays || [];
      var o = '<optgroup label="บัตร">' + cards.map(function (c) { return opt('C:' + c.id, cName(c.name), x.p.card_id === c.id || R.indexOf('C:' + c.id) >= 0); }).join('') + '</optgroup>' +
        '<optgroup label="หมวด">' + Object.keys(types).sort().map(function (t) { return opt('T:' + t, t, R.indexOf('T:' + t) >= 0); }).join('') + '</optgroup>' +
        '<optgroup label="บิล">' + Object.keys(bills).sort().map(function (b) { return opt('B:' + b, b, R.indexOf('B:' + b) >= 0); }).join('') + '</optgroup>';
      return '<tr><td style="font-size:11px;white-space:nowrap">' + E(wLabel(x.a.id, x.p.id)) + (inSim(x.a.id, x.p.id) ? '<div style="font-size:9px;color:var(--text3)">Sim ticked → already in balance</div>' : '') + '</td>' +
        '<td><select multiple class="sel pkr" data-a="' + E(x.a.id) + '" data-p="' + E(x.p.id) + '" style="width:100%;min-height:58px">' + o + '</select></td></tr>'; }).join('');
    var ov = document.getElementById('pv-ov'); if (ov) ov.remove();
    ov = document.createElement('div'); ov.id = 'pv-ov'; ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10040;display:flex;align-items:center;justify-content:center;padding:16px';
    var dn = null; ov.addEventListener('mousedown', function (e) { dn = e.target; }); ov.addEventListener('mouseup', function (e) { if (dn === ov && e.target === ov) ov.remove(); dn = null; });
    ov.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(640px,96vw);max-height:88vh;overflow:auto;box-shadow:0 10px 40px rgba(0,0,0,.3)">' +
      '<h3 style="margin:0 0 4px;font-size:14px"><i class="fa-solid fa-money-bill-transfer"></i> Pocket pays bill</h3><div style="font-size:10px;color:var(--text3);margin-bottom:8px">Set once, used every period · withdraws the matching bill amount · pick several (Ctrl+click)</div>' +
      '<table class="tbl" style="width:100%"><thead><tr><th>Pocket</th><th>Pays</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div style="display:flex;justify-content:space-between;margin-top:12px"><button class="btn btn-ghost" id="pkr-no">Cancel</button><button class="btn btn-primary" id="pkr-yes"><i class="fa-solid fa-check"></i> Save</button></div>' +
      '<div style="font-size:9px;color:var(--text3);margin-top:6px">Esc = Cancel</div></div>';
    document.body.appendChild(ov);
    document.getElementById('pkr-no').onclick = function () { ov.remove(); };
    document.getElementById('pkr-yes').onclick = function () {
      [].slice.call(ov.querySelectorAll('select.pkr')).forEach(function (sel) {
        var a = (D.accounts || []).find(function (x) { return x.id === sel.dataset.a; }), p = a && (a.pockets || []).find(function (x) { return x.id === sel.dataset.p; }); if (!p) return;
        var v = [].slice.call(sel.selectedOptions).map(function (o) { return o.value; });
        var cs = v.filter(function (x) { return x.indexOf('C:') === 0; });
        p.card_id = cs.length ? cs[0].slice(2) : ''; p.pays = v.filter(function (x) { return x !== 'C:' + p.card_id; });
      });
      try { saveD(); } catch (e) { } ov.remove(); render(); if (typeof toast === 'function') toast('✅ Saved');
    };
    ov.tabIndex = -1; ov.addEventListener('keydown', function (e) { if (e.key === 'Escape') ov.remove(); }); setTimeout(function () { ov.focus(); }, 20);
  };
  window.renderPeriodView = render;

  // ---------- menu + tab (Insights, after Timeline) ----------
  function inj() {
    var tl = document.querySelector('.nav-tab[data-tab="timeline"]'), tabTl = document.getElementById('tab-timeline');
    if (!tl || !tabTl) return;
    if (!document.querySelector('.nav-tab[data-tab="periodview"]')) {
      var b = tl.cloneNode(true); b.dataset.tab = 'periodview'; b.title = 'Period View'; b.classList.remove('active');
      b.innerHTML = '<i class="fa-solid fa-table-list"></i><span>Period View</span>'; tl.parentNode.insertBefore(b, tl.nextSibling);
    }
    if (!document.getElementById('tab-periodview')) {
      var t = document.createElement('div'); t.id = 'tab-periodview'; t.className = tabTl.className.replace(/\bactive\b/, ''); t.style.display = 'none';
      tabTl.parentNode.insertBefore(t, tabTl.nextSibling);
    }
  }
  // show/hide on menu click (works whether or not app.js knows this tab)
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.nav-tab,.nav-sub'); if (!b) return;
    var mine = b.dataset.tab === 'periodview', t = document.getElementById('tab-periodview'); if (!t) return;
    if (mine) {
      e.preventDefault(); e.stopPropagation();
      document.querySelectorAll('.tab-content').forEach(function (x) { if (x !== t) x.classList.remove('active'); }); // same convention as app.js (.active only)
      document.querySelectorAll('.nav-tab,.nav-sub').forEach(function (x) { x.classList.remove('active'); }); b.classList.add('active');
      t.style.display = ''; t.classList.add('active'); t._scrolled = 0; try { if (!window.SIM && typeof simulate === 'function') simulate(); } catch (er) { } render(); window.scrollTo(0, 0);
    } else { t.classList.remove('active'); t.style.display = 'none'; }
  }, true);
  // re-render after a re-simulation if visible
  function hook() { var o = window.simulate; if (typeof o !== 'function' || o._pv) return; var w = function () { var r = o.apply(this, arguments); try { var t = document.getElementById('tab-periodview'); if (t && t.style.display !== 'none') render(); } catch (e) { } return r; }; w._pv = 1; window.simulate = w; try { simulate = w; } catch (e) { } }
  setInterval(function () { try { inj(); hook(); } catch (e) { console.warn('periodview', e); } }, 600);
})();
