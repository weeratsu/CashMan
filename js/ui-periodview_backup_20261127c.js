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
  var PERIODS = [], COLS = null;
  // Nov 27 2026: paid / received detection (same records the Pay buttons write) → shown "✓ paid" grey, NOT deducted
  function isPaid(e, d) {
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
        if (e.group === 'payroll_detail' || e._pdfTotal) return;
        var a = +e.amount || 0;
        if (e.group === 'card_charge') {          // shown grey in its type column, not counted
          var tg = tName(e.type), col = 'T|' + tg + '|' + (e.desc || '');
          groups[tg] = groups[tg] || {}; groups[tg][col] = e.desc || '';
          (p.grey[col] = p.grey[col] || []).push({ d: en.date, a: a, desc: e.desc, card: e.card });
          return;
        }
        if (en.date < today && isPaid(e, en.date)) {   // already paid/received → grey, not counted again
          var pc = e.group === 'card_statement' ? 'C|' + (e.card || '') : (a > 0 ? 'I|' + String(e.desc || '').replace(/\s*\(\+Bonus\)/, '') : 'T|' + tName(e.type) + '|' + (e.desc || ''));
          if (e.group === 'card_statement') cards[pc] = e.card || ''; else if (a > 0) incs[pc] = pc.slice(2); else { var tg2 = tName(e.type); groups[tg2] = groups[tg2] || {}; groups[tg2][pc] = e.desc || ''; }
          (p.paid = p.paid || {})[pc] = (p.paid[pc] || 0) + Math.abs(a); (p.items[pc] = p.items[pc] || []).push({ d: en.date, a: a, desc: e.desc, info: '✓ paid' });
          return;
        }
        bal += a;
        if (e.group === 'card_statement' && a < 0) {   // auto withdrawal from pocket linked to this card
          var co = cardObj(e.card);
          (D.accounts || []).forEach(function (ac) { (ac.pockets || []).forEach(function (pk) {
            if (!co || pk.card_id !== co.id || inSim(ac.id, pk.id)) return; var left = (+pk.balance || 0) - (W.used[pk.id] || 0); if (left <= 0.005) return;
            var take = Math.min(left, -a); W.used[pk.id] = (W.used[pk.id] || 0) + take; var wc = 'W|' + ac.id + '|' + pk.id; wcols[wc] = wLabel(ac.id, pk.id);
            p.cells[wc] = (p.cells[wc] || 0) + take; (p.items[wc] = p.items[wc] || []).push({ d: en.date, a: take, desc: 'ถอนจ่าย ' + cName(e.card), info: 'auto (pocket ผูกบัตร)' });
            p.wd = (p.wd || 0) + take; bal += take; }); });
        }
        if (a > 0) { p.inc += a; p.incItems.push({ d: en.date, a: a, desc: e.desc });
          // Nov 27 2026: income split by source (Net Pay / debt repayment / cashback ...), then a total column
          var il = String(e.desc || 'รายรับ').replace(/\s*\(\+Bonus\)/, '').replace(/^Cashback:.*/, 'Cashback'), ic = 'I|' + il; incs[ic] = il;
          p.cells[ic] = (p.cells[ic] || 0) + a; (p.items[ic] = p.items[ic] || []).push({ d: en.date, a: a, desc: e.desc, info: e.info });
          return; }
        p.out += -a;
        var col;
        if (e.group === 'card_statement') { col = 'C|' + (e.card || ''); cards[col] = e.card || ''; }
        else if (e.desc === 'Living') { col = 'L|'; }
        else { var g = tName(e.type); col = 'T|' + g + '|' + (e.desc || ''); groups[g] = groups[g] || {}; groups[g][col] = e.desc || ''; }
        p.cells[col] = (p.cells[col] || 0) + (-a);
        (p.items[col] = p.items[col] || []).push({ d: en.date, a: a, desc: e.desc, info: e.info });
      });
      p.close = bal;
    });
    // manual planned withdrawals → added to the period that contains their date
    MW.forEach(function (w) {
      var d = new Date(w.date + 'T00:00:00'), k = iso(pStart(d)), p = P[k]; if (!p) return;
      var wc = 'W|' + (w.acct_id || '') + '|' + (w.pocket_id || ''); wcols[wc] = wLabel(w.acct_id, w.pocket_id);
      p.cells[wc] = (p.cells[wc] || 0) + (+w.amount || 0); (p.items[wc] = p.items[wc] || []).push({ d: d, a: +w.amount || 0, desc: (w.for ? 'ถอนจ่าย ' + w.for : 'ถอน') , info: w.note || '', wid: w.id });
      p.wd = (p.wd || 0) + (+w.amount || 0);
      if (inSim(w.acct_id, w.pocket_id)) { p.items[wc][p.items[wc].length - 1].info = ((w.note || '') + ' · โอนภายใน (นับใน balance แล้ว)').replace(/^ · /, ''); return; }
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
      living: PERIODS.some(function (p) { return p.cells['L|']; })
    };
    return true;
  }

  function cell(p, colId, isTotal) {
    var v = p.cells[colId], g = p.grey[colId], pd = p.paid && p.paid[colId];
    if (pd && !v) return '<td class="pv-n pv-past" title="จ่าย/รับแล้ว — ไม่หักซ้ำ" onclick="pvPop(\'' + p.key + '\',\'' + encodeURIComponent(colId) + '\')"><span class="pv-paid">✓ paid</span> ' + F(pd) + '</td>';
    if (v) { var past = p.past; return '<td class="pv-n' + (past ? ' pv-past' : '') + '" onclick="pvPop(\'' + p.key + '\',\'' + encodeURIComponent(colId) + '\')">' + (past ? '<span class="pv-paid">paid</span> ' : '') + F(v) + '</td>'; }
    if (g) { var t = g.reduce(function (s, x) { return s - x.a; }, 0); return '<td class="pv-n pv-grey" title="รูดบัตร ' + E(cName(g[0].card)) + ' — นับในคอลัมน์บัตรแล้ว" onclick="pvPop(\'' + p.key + '\',\'' + encodeURIComponent(colId) + '\')">' + F(t) + '<div class="pv-d">' + dmy(g[0].d).slice(0, 5) + '</div></td>'; }
    return '<td class="pv-n pv-z">–</td>';
  }
  function render() {
    var host = document.getElementById('tab-periodview'); if (!host) return;
    if (!build()) { host.innerHTML = '<div class="card"><p class="text-muted">ยังไม่มีผลจำลอง — เปิดหน้า Timeline หรือกด Re-simulate ก่อน</p></div>'; return; }
    var C = COLS, cd = cutoffs(), cur = cd[cd.length - 1];
    // header rows
    var h1 = '<th rowspan="2" class="pv-st">งวด</th><th rowspan="2" class="pv-st2">ถึง</th><th rowspan="2">ยอดต้นงวด</th>';
    var h2 = '';
    function grpHead(key, name, cols, color) {
      var c = !!COLL[key], span = c ? 1 : cols.length + 1;
      h1 += '<th colspan="' + span + '" class="pv-g" style="border-top:3px solid ' + color + '"><span class="pv-tg" onclick="pvColl(\'' + E(key) + '\')">' + (c ? '⊞' : '⊟') + '</span> ' + E(name) + '</th>';
      if (!c) cols.forEach(function (x) { h2 += '<th class="pv-c" title="' + E(x.label) + '">' + E(x.label) + (x.due ? '<div class="pv-d">จ่าย ' + x.due + '</div>' : '') + '</th>'; });
      h2 += '<th class="pv-c pv-tot" style="background:color-mix(in srgb,' + color + ' 16%,transparent)">รวม</th>';
    }
    var PAL = ['#2563eb', '#16a34a', '#ea580c', '#9333ea', '#0891b2', '#db2777', '#ca8a04', '#475569', '#0d9488', '#dc2626'];
    if (C.incomes.length) grpHead('INC', 'รายรับ', C.incomes, '#16a34a');
    if (C.withdrawals.length) grpHead('WD', 'แผนถอน', C.withdrawals, '#0891b2');
    C.groups.forEach(function (g, i) { grpHead('T|' + g.name, g.name, g.cols, PAL[i % PAL.length]); });
    if (C.living) { h1 += '<th rowspan="2">ค่าใช้จ่ายรายวัน</th>'; }
    if (C.cards.length) grpHead('CARDS', 'บัตรเครดิต', C.cards, '#7c3aed');
    h1 += '<th rowspan="2" class="pv-out">รวมหัก</th><th rowspan="2" class="pv-cl">ยอดปลายงวด</th>';
    // body
    var body = PERIODS.map(function (p) {
      var r = '<tr class="' + (p.now ? 'pv-now' : (p.past ? 'pv-pastrow' : '')) + '">' +
        '<td class="pv-st">' + dmy(p.from) + (p.now ? ' <span class="pv-badge">ตอนนี้</span>' : '') + '</td><td class="pv-st2">' + dmy(p.to) + '</td>' +
        '<td class="pv-n">' + F(p.open) + '</td>' +
        '';
      function grp(key, cols) {
        var tot = cols.reduce(function (s, x) { return s + (p.cells[x.id] || 0); }, 0);
        if (!COLL[key]) cols.forEach(function (x) { r += cell(p, x.id); });
        r += '<td class="pv-n pv-tot">' + (tot ? F(tot) : '–') + '</td>';
      }
      if (C.incomes.length) grp('INC', C.incomes);
      if (C.withdrawals.length) grp('WD', C.withdrawals);
      C.groups.forEach(function (g) { grp('T|' + g.name, g.cols); });
      if (C.living) r += cell(p, 'L|');
      if (C.cards.length) grp('CARDS', C.cards);
      r += '<td class="pv-n pv-out">' + F(p.out) + '</td><td class="pv-n pv-cl" style="color:' + (p.close < 0 ? 'var(--error)' : 'var(--success)') + '">' + F(p.close) + '</td></tr>';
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
      '#pv-t thead tr:nth-child(2) th{top:26px}' +
      '#pv-t td{padding:4px 8px;border-bottom:1px solid var(--border);border-right:1px solid var(--border)}' +
      '#pv-t .pv-st{position:sticky;left:0;z-index:3;background:var(--bg2,#fff)} #pv-t .pv-st2{position:sticky;left:96px;z-index:3;background:var(--bg2,#fff)}' +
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
      '<span style="font-size:10px;color:var(--text3)">งวดตัดรอบวันที่ <b>' + cur.day + '</b>' + (cd.length > 1 ? ' (มีประวัติ ' + cd.length + ' ช่วง)' : '') + ' · ข้อมูลเดียวกับ Timeline</span>' +
      '<span style="flex:1"></span><button class="btn btn-ghost" style="font-size:11px;padding:3px 10px" onclick="pvAll(0)">⊞ ย่อทั้งหมด</button><button class="btn btn-ghost" style="font-size:11px;padding:3px 10px" onclick="pvAll(1)">⊟ ขยายทั้งหมด</button>' +
      '<button class="btn btn-primary" style="font-size:11px;padding:3px 10px" onclick="pvWd(\'\')"><i class="fa-solid fa-plus"></i> แผนถอน</button>' +
      '<button class="btn btn-ghost" style="font-size:11px;padding:3px 10px" onclick="pvCutoff()"><i class="fa-solid fa-gear"></i> วันตัดรอบ</button></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">' +
      // Nov 27 2026: today's balance (Sim-ticked accounts/pockets) — click for breakdown
      '<div class="kpi" style="min-width:180px;cursor:pointer" title="คลิกดูว่ารวมจากบัญชีไหนบ้าง" onclick="if(typeof cmStartPop===\'function\')cmStartPop()"><div class="kpi-label">Balance วันนี้ 🔍</div><div class="kpi-val" style="color:var(--primary)">฿' + F(typeof cmStartCash === 'function' ? cmStartCash() : 0) + '</div><div style="font-size:9px;color:var(--text3)">บัญชี/pocket ที่ติ๊ก Sim</div></div>' +
      (low ? '<div class="kpi" style="min-width:180px"><div class="kpi-label">ยอดปลายงวดต่ำสุด (อนาคต)</div><div class="kpi-val" style="color:' + (low.close < 0 ? 'var(--error)' : 'var(--primary)') + '">฿' + F(low.close) + '</div><div style="font-size:9px;color:var(--text3)">งวด ' + dmy(low.from) + '</div></div>' : '') +
      '<div class="kpi" style="min-width:150px"><div class="kpi-label">งวดที่ติดลบ</div><div class="kpi-val" style="color:' + (neg ? 'var(--error)' : 'var(--success)') + '">' + neg + ' งวด</div></div>' +
      '<div style="font-size:9px;color:var(--text3);align-self:flex-end">สีเทา = รูดบัตร (นับในคอลัมน์บัตรแล้ว) · คลิกตัวเลขเพื่อดูรายการ</div></div>' +
      '<div id="pv-wrap"><table id="pv-t"><thead><tr>' + h1 + '</tr><tr>' + h2 + '</tr></thead><tbody>' + body + '</tbody></table></div></div>';
    var now = host.querySelector('.pv-now'); if (now && !host._scrolled) { host._scrolled = 1; setTimeout(function () { var w = document.getElementById('pv-wrap'); w.scrollTop = Math.max(0, now.offsetTop - 60); }, 30); }
    else if (_ow) { var _nw = document.getElementById('pv-wrap'); if (_nw) { _nw.scrollLeft = _sl; _nw.scrollTop = _stp; } }
  }
  window.pvColl = function (k) { COLL[k] = !COLL[k]; saveColl(); render(); };
  window.pvAll = function (open) { (COLS.groups || []).forEach(function (g) { COLL['T|' + g.name] = !open; }); COLL.CARDS = !open; saveColl(); render(); };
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
    var tot = L.reduce(function (s, x) { return s + Math.abs(x.a); }, 0);
    var rows = L.slice().sort(function (a, b) { return a.d - b.d; }).map(function (x) {
      return '<tr><td style="font-size:11px;white-space:nowrap">' + dmy(x.d) + '</td><td style="font-size:11px">' + E(x.desc) + (x.info ? ' <span style="font-size:9px;color:var(--text3)">' + E(x.info) + '</span>' : '') + '</td><td style="text-align:right;font-family:var(--mono);font-size:11px">฿' + F(Math.abs(x.a)) + (x.wid ? ' <a href="#" title="แก้แผนถอน" style="color:var(--text3);margin-left:6px" onclick="document.getElementById(\'pv-ov\').remove();pvWd(\'' + x.wid + '\');return false"><i class="fa-solid fa-pen"></i></a>' : '') + '</td></tr>'; }).join('');
    pop('<h3 style="margin:0 0 4px;font-size:14px"><i class="fa-solid fa-list"></i> ' + E(col === 'INC' ? 'รายรับ' : (L[0] && L[0].desc) || 'รายการ') + '</h3><div style="font-size:10px;color:var(--text3);margin-bottom:8px">งวด ' + dmy(p.from) + ' – ' + dmy(p.to) + (grey ? ' · รูดบัตร ' + E(cName(L[0].card)) + ' (ไม่นับซ้ำ)' : '') + '</div>',
      '<table class="tbl" style="width:100%"><tbody>' + rows + '</tbody><tfoot><tr style="font-weight:700"><td colspan="2">รวม</td><td style="text-align:right;font-family:var(--mono)">฿' + F(tot) + '</td></tr></tfoot></table>');
  };
  window.pvCutoff = function () {
    var c = cutoffs(), last = c[c.length - 1];
    var rows = c.map(function (x) { return '<tr><td style="font-size:11px">' + (x.from <= '2000-01-01' ? 'เริ่มต้น' : (typeof fmtDate === 'function' ? fmtDate(x.from) : x.from)) + '</td><td style="font-size:11px">วันที่ ' + x.day + '</td></tr>'; }).join('');
    var o = document.getElementById('pv-ov'); if (o) o.remove();
    o = document.createElement('div'); o.id = 'pv-ov'; o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10040;display:flex;align-items:center;justify-content:center;padding:16px';
    var dn = null; o.addEventListener('mousedown', function (e) { dn = e.target; }); o.addEventListener('mouseup', function (e) { if (dn === o && e.target === o) o.remove(); dn = null; });
    var t = new Date(); t.setHours(0, 0, 0, 0);
    o.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(420px,96vw);box-shadow:0 10px 40px rgba(0,0,0,.3)">' +
      '<h3 style="margin:0 0 4px;font-size:14px"><i class="fa-solid fa-gear"></i> วันตัดรอบงวด</h3><div style="font-size:10px;color:var(--text3);margin-bottom:8px">งวด = วันตัดรอบ → วันก่อนตัดรอบเดือนถัดไป (เช่น 25 → 24). เปลี่ยนงาน/รอบเงินเดือน ให้เพิ่มช่วงใหม่ — งวดก่อนหน้ายังใช้รอบเดิม</div>' +
      '<table class="tbl" style="width:100%;margin-bottom:10px"><thead><tr><th>ใช้ตั้งแต่</th><th>ตัดรอบ</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div style="display:flex;flex-direction:column;gap:3px"><label style="font-size:10px;color:var(--text3)">เริ่มใช้ตั้งแต่</label><input type="date" id="pv-cf" class="inp" value="' + iso(t) + '"></div>' +
      '<div style="display:flex;flex-direction:column;gap:3px"><label style="font-size:10px;color:var(--text3)">ตัดรอบวันที่ (1–28)</label><input id="pv-cd" class="inp" inputmode="numeric" value="' + last.day + '"></div></div>' +
      '<div id="pv-err" style="color:var(--error);font-size:10px;min-height:14px;margin-top:4px"></div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:6px"><button class="btn btn-ghost" id="pv-no">Cancel</button><button class="btn btn-primary" id="pv-yes"><i class="fa-solid fa-check"></i> Save</button></div>' +
      '<div style="font-size:9px;color:var(--text3);margin-top:6px">Enter = Save · Esc = Cancel</div></div>';
    document.body.appendChild(o);
    var ok = function () {
      var f = document.getElementById('pv-cf').value, d = parseInt(document.getElementById('pv-cd').value, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) { document.getElementById('pv-err').textContent = 'เลือกวันที่เริ่มใช้'; return; }
      if (!(d >= 1 && d <= 28)) { document.getElementById('pv-err').textContent = 'วันตัดรอบต้องอยู่ระหว่าง 1–28'; return; }
      var c2 = cutoffs().filter(function (x) { return x.from !== f; }); c2.push({ from: f, day: d }); D.period_cutoffs = c2;
      try { saveD(); } catch (e) { } o.remove(); render(); if (typeof toast === 'function') toast('✅ ตั้งวันตัดรอบแล้ว');
    };
    document.getElementById('pv-no').onclick = function () { o.remove(); }; document.getElementById('pv-yes').onclick = ok;
    o.addEventListener('keydown', function (e) { if (e.key === 'Escape') o.remove(); if (e.key === 'Enter') { e.preventDefault(); ok(); } });
    setTimeout(function () { document.getElementById('pv-cd').focus(); }, 30);
  };
  // ---------- manual planned withdrawal (add / edit) ----------
  window.pvWd = function (wid) {
    if (!Array.isArray(D.planned_withdrawals)) D.planned_withdrawals = [];
    var w = D.planned_withdrawals.find(function (x) { return x.id === wid; }) || { date: iso(new Date()), amount: '', acct_id: '', pocket_id: '', for: '', note: '' };
    var opts = '<option value="">— เลือกบัญชี / pocket —</option>';
    (D.accounts || []).filter(function (a) { return a && a.id && a.type !== 'loan'; }).sort(function (x, y) { return wLabel(x.id).localeCompare(wLabel(y.id)); }).forEach(function (a) {
      opts += '<option value="' + E(a.id) + '|"' + (w.acct_id === a.id && !w.pocket_id ? ' selected' : '') + '>' + E(wLabel(a.id)) + '</option>';
      (a.pockets || []).slice().sort(function (x, y) { return (x.name || '').localeCompare(y.name || ''); }).forEach(function (pk) { opts += '<option value="' + E(a.id + '|' + pk.id) + '"' + (w.acct_id === a.id && w.pocket_id === pk.id ? ' selected' : '') + '>&nbsp;&nbsp;› ' + E(pk.name) + '</option>'; });
    });
    var o = document.getElementById('pv-ov'); if (o) o.remove();
    o = document.createElement('div'); o.id = 'pv-ov'; o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10040;display:flex;align-items:center;justify-content:center;padding:16px';
    var dn = null; o.addEventListener('mousedown', function (e) { dn = e.target; }); o.addEventListener('mouseup', function (e) { if (dn === o && e.target === o) o.remove(); dn = null; });
    var f = function (l, h) { return '<div style="display:flex;flex-direction:column;gap:3px"><label style="font-size:10px;color:var(--text3)">' + l + '</label>' + h + '</div>'; };
    o.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(440px,96vw);box-shadow:0 10px 40px rgba(0,0,0,.3)">' +
      '<h3 style="margin:0 0 10px;font-size:14px"><i class="fa-solid fa-money-bill-transfer"></i> ' + (wid ? 'แก้' : 'เพิ่ม') + 'แผนถอน</h3>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' + f('วันที่', '<input type="date" id="pw-d" class="inp" value="' + E(w.date) + '">') + f('ยอด (฿)', '<input id="pw-a" class="inp" inputmode="decimal" value="' + (w.amount ? (+w.amount).toFixed(2) : '') + '">') + '</div>' +
      '<div style="margin-top:10px">' + f('ถอนจาก', '<select id="pw-s" class="sel" style="width:100%">' + opts + '</select>') + '</div>' +
      '<div style="margin-top:10px">' + f('เพื่อจ่าย', '<input id="pw-f" class="inp" value="' + E(w.for) + '" placeholder="เช่น บิล ttb, ค่าประกัน">') + '</div>' +
      '<div style="margin-top:10px">' + f('หมายเหตุ', '<input id="pw-n" class="inp" value="' + E(w.note) + '">') + '</div>' +
      '<div id="pw-err" style="color:var(--error);font-size:10px;min-height:14px;margin-top:4px"></div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:6px"><button class="btn btn-ghost" id="pw-no">Cancel</button><span>' + (wid ? '<button class="btn btn-ghost" id="pw-del" style="color:var(--error);margin-right:6px"><i class="fa-solid fa-trash"></i></button>' : '') + '<button class="btn btn-primary" id="pw-yes"><i class="fa-solid fa-check"></i> Save</button></span></div>' +
      '<div style="font-size:9px;color:var(--text3);margin-top:6px">Enter = Save · Esc = Cancel</div></div>';
    document.body.appendChild(o);
    var ok = function () {
      var d = document.getElementById('pw-d').value, a = parseFloat(String(document.getElementById('pw-a').value).replace(/,/g, '')), src = document.getElementById('pw-s').value.split('|');
      var er = document.getElementById('pw-err');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { er.textContent = 'เลือกวันที่'; return; } if (!(a > 0)) { er.textContent = 'ใส่ยอด'; return; } if (!src[0]) { er.textContent = 'เลือกบัญชี / pocket'; return; }
      var rec = wid ? w : { id: 'wd' + Date.now().toString(36) }; rec.date = d; rec.amount = Math.round(a * 100) / 100; rec.acct_id = src[0]; rec.pocket_id = src[1] || '';
      rec.for = document.getElementById('pw-f').value.trim(); rec.note = document.getElementById('pw-n').value.trim();
      if (!wid) D.planned_withdrawals.push(rec); try { saveD(); } catch (e) { } o.remove(); render(); if (typeof toast === 'function') toast('✅ บันทึกแผนถอนแล้ว');
    };
    document.getElementById('pw-no').onclick = function () { o.remove(); }; document.getElementById('pw-yes').onclick = ok;
    var del = document.getElementById('pw-del'); if (del) del.onclick = function () { o.remove(); cmConfirm('ลบแผนถอนนี้?', function () { D.planned_withdrawals = D.planned_withdrawals.filter(function (x) { return x.id !== wid; }); try { saveD(); } catch (e) { } render(); }, { title: 'Delete withdrawal', danger: true }); };
    o.addEventListener('keydown', function (e) { if (e.key === 'Escape') o.remove(); if (e.key === 'Enter') { e.preventDefault(); ok(); } });
    setTimeout(function () { document.getElementById('pw-a').focus(); }, 30);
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
