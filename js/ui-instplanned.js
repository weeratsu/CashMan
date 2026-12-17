// ui-instplanned.js v2 (Nov 28 2026)
// Installments not started yet (must be paid by card first, then converted to installments):
//   A) Yearly item in installment mode with NO manual installment of the same name (shows as "Auto" on Installments)
//   B) Manual installment with Status "Planned"
// Bills Reminder: one action row each at the top (full amount, due date), button "✓ Paid → start installments":
//   A → creates the real installment (Active) from the yearly item · B → Status = Active
// While not started, its ↳ row inside the card statement is hidden (display only — statement amount unchanged).
(function () {
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function F(n) { return (typeof fmt === 'function') ? fmt(n) : (+n || 0).toFixed(2); }
  function cn(c) { try { return (typeof window.cardDisplayName === 'function' && window.cardDisplayName(c)) || ((window.cardResolve && window.cardResolve(c)) || {}).name || c; } catch (e) { return c; } }
  function key(n) { return String(n || '').trim().toLowerCase(); }
  function today() { var t = new Date(); t.setHours(0, 0, 0, 0); return t; }
  function dmy(d) { return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(); }
  // next relevant occurrence of a yearly item: from 60 days ago up to 30 days ahead
  function occ(y) { var t = today(), m = (+y.month || 1) - 1, d = +y.billing_day || 1, best = null;
    [t.getFullYear() - 1, t.getFullYear(), t.getFullYear() + 1].forEach(function (yr) { var dt = new Date(yr, m, Math.min(d, new Date(yr, m + 1, 0).getDate()));
      var diff = (dt - t) / 864e5; if (diff >= -60 && diff <= 30 && (!best || Math.abs(diff) < Math.abs((best - t) / 864e5))) best = dt; });
    return best; }
  function list() {
    var man = {}; (D.installments || []).forEach(function (x) { if (x && x.name) man[key(x.name)] = x; });
    var out = [];
    (D.yearly || []).forEach(function (y, yi) {
      if (!y || y.pay_mode !== 'installment' || (y.status && y.status !== 'Active') || y.direction === 'income') return;
      if (man[key(y.name)]) return; var d = occ(y); if (!d) return;
      var n = +y.inst_periods || 1, tot = +y.amount || 0;
      out.push({ src: 'Y', idx: yi, name: y.name, card: y.card, type: y.type || '', periods: n, total: tot, per: Math.round(tot / n * 100) / 100, due: d });
    });
    (D.installments || []).forEach(function (x, i) {
      if (!x || x.status !== 'Planned') return;
      var d = new Date(+x.start_year || today().getFullYear(), (+x.start_month || 1) - 1, +x.start_day || +x.billing_day || 1);
      out.push({ src: 'I', idx: i, name: x.name, card: x.card, type: x.type || '', periods: +x.periods || 1, total: +x.total || (+x.per_period * (+x.periods || 1)), per: +x.per_period || 0, due: d });
    });
    return out.sort(function (a, b) { return a.due - b.due; });
  }
  window.instStart = function (src, i) {
    var o = list().find(function (x) { return x.src === src && x.idx === i; }); if (!o) return;
    cmConfirm('Paid "' + o.name + '" by card ' + cn(o.card) + '  and converted to installments?\n' + o.periods + '  periods · ฿' + F(o.per) + '/period (total ฿' + F(o.total) + ')\n\nPeriod 1/' + o.periods + ' will go on the card statement as usual',
      function () {
        if (src === 'I') { D.installments[i].status = 'Active'; }
        else { var y = D.yearly[i]; if (!D.installments) D.installments = [];
          D.installments.push({ name: String(y.name || '').trim(), type: y.type || '', card: y.card || '', own_by: y.own_by || 'me',
            total: o.total, per_period: o.per, periods: o.periods, start_year: o.due.getFullYear(), start_month: o.due.getMonth() + 1,
            start_day: o.due.getDate(), billing_day: o.due.getDate(), status: 'Active', _fromYearly: String(y.name || '').trim() }); }
        try { saveD(); } catch (e) { }
        ['simulate', 'renderBillReminder', 'renderInstallments', 'renderDashCalendar'].forEach(function (f) { try { if (typeof window[f] === 'function') window[f](); } catch (e) { } });
        if (typeof toast === 'function') toast('✅ Installments started · ' + o.name);
      }, { title: 'Paid → start installments', danger: false });
  };
  function paint() {
    var r = document.getElementById('tab-billreminder'); if (!r) return;
    var tbl = [].slice.call(r.querySelectorAll('table')).find(function (t) { return t.querySelector('tr[data-bkey]'); }); if (!tbl || !tbl.tBodies[0]) return;
    var P = list(), tb = tbl.tBodies[0], names = {}; P.forEach(function (o) { names[key(o.name)] = 1; });
    // hide the ↳ child rows of not-started installments inside statements
    [].slice.call(tb.rows).forEach(function (tr) { if (tr.hasAttribute('data-bkey') || tr.classList.contains('ip-row')) return;
      var t = (tr.cells[0] && tr.cells[0].textContent || '').replace(/^\s*↳\s*/, ''), hit = Object.keys(names).some(function (n) { return key(t).indexOf(n) === 0; });
      tr.classList.toggle('ip-hide', hit); }); // v3: class only — style.display belongs to the statement ▶/▼ toggle
    var sig = JSON.stringify(P.map(function (o) { return [o.src, o.idx, o.name, o.total, +o.due]; })), have = [].slice.call(tb.querySelectorAll('tr.ip-row'));
    if (tb._ipSig === sig && have.length === P.length) return;
    have.forEach(function (x) { x.remove(); }); tb._ipSig = sig;
    var cols = (tbl.tHead && tbl.tHead.rows[0] && tbl.tHead.rows[0].cells.length) || 8, t0 = today();
    // Nov 28 2026 (user): place each row by its due date among the bills (not pinned on top)
    var hc = (tbl.tHead && tbl.tHead.rows[0]) ? [].slice.call(tbl.tHead.rows[0].cells) : [], di = -1;
    hc.forEach(function (c, k) { if (/^\s*due\s*[\u25b2\u25bc]?\s*$/i.test(c.textContent)) di = k; });
    function rowDue(tr) { var c = di >= 0 ? tr.cells[di] : null, m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(c ? c.textContent : tr.textContent);
      return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null; }
    P.forEach(function (o) {
      var dd = Math.round((o.due - t0) / 864e5), st = dd < 0 ? '<span style="color:var(--error);font-weight:700">⚠ Overdue ' + (-dd) + '  days</span>' : dd === 0 ? '<span style="color:var(--error);font-weight:700">📌 Today</span>' : '<span style="color:#b45309">in ' + dd + '  days</span>';
      var tr = document.createElement('tr'); tr.className = 'ip-row';
      tr.style.cssText = 'background:rgba(245,158,11,.10);box-shadow:inset 3px 0 0 #d97706';
      // Nov 28 2026 (user): real cells aligned to the table columns (incl. Category) so it lines up and the category filter works
      tr.setAttribute('data-bkey', 'ip|' + o.src + '|' + o.idx);   // own group for the category filter (not a child of the row above)
      var cat = ''; try { cat = (typeof typeName === 'function' && typeName(o.type)) || o.type || ''; } catch (e) { cat = o.type || ''; }
      var H = hc.map(function (c) { return (c.textContent || '').replace(/[\u25b2\u25bc]/g, '').trim().toLowerCase(); });
      tr.innerHTML = H.map(function (h, k) {
        var S = 'padding:7px 8px;vertical-align:middle';
        if (k === 0 && !h) return '<td style="' + S + '"></td>';
        if (/^bill/.test(h)) return '<td style="' + S + '"><span style="font-size:12px">⏳ <b>' + E(o.name) + '</b></span><div style="font-size:10px;color:#b45309">Not paid / installments not started ·  ' + o.periods + '  periods × ฿' + F(o.per) + '</div></td>';
        if (/categ|type/.test(h)) return '<td style="' + S + '">' + E(cat) + '</td>';
        if (/pay/.test(h)) return '<td style="' + S + ';font-size:10px;color:var(--text3)">' + E(cn(o.card)) + '</td>';
        if (/amount/.test(h)) return '<td style="' + S + ';text-align:right;font-family:var(--mono);font-weight:700">฿' + F(o.total) + '</td>';
        if (/^due/.test(h)) return '<td style="' + S + ';font-size:11px">' + dmy(o.due) + '</td>';
        if (/deadline/.test(h)) return '<td style="' + S + '">—</td>';
        if (/status/.test(h)) return '<td style="' + S + ';font-size:10px">' + st + '<div><button class="btn btn-primary" style="font-size:9px;padding:2px 8px;margin-top:3px" onclick="instStart(\'' + o.src + '\',' + o.idx + ')"><i class="fa-solid fa-check"></i> Paid → start installments</button></div></td>';
        return '<td style="' + S + '"></td>';
      }).join('');
      if (!H.length) tr.innerHTML = '<td colspan="' + cols + '">⏳ ' + E(o.name) + ' ฿' + F(o.total) + ' ' + dmy(o.due) + '</td>';
      // first bill row whose due date is later than this one → insert before it (statement child rows stay with their parent)
      var before = null, rows = [].slice.call(tb.rows).filter(function (x) { return x.hasAttribute('data-bkey') && !x.classList.contains('ip-row'); });
      for (var q = 0; q < rows.length; q++) { var rd = rowDue(rows[q]); if (rd && rd > o.due) { before = rows[q]; break; } }
      if (before) tb.insertBefore(tr, before); else tb.appendChild(tr);
    });
  }
  var _st = document.createElement('style'); _st.textContent = 'tr.ip-hide{display:none!important}'; document.head.appendChild(_st);
  // v8: direct check used by the calendar's Auto filter (no timing dependence on hooks → no flicker)
  window.instNotStarted = function (o) { if (!o || o.kind === 'Card Statement') return false; var n = key(o.name); return list().some(function (x) { return key(x.name) === n; }); };
  // v5: a not-started installment is NOT auto-pay → occurrences get auto_pay=false (calendar "Auto" filter no longer hides it,
  // popup no longer says Auto). Once started (Active manual record) it becomes auto again as usual.
  function hookOcc() {
    var o = window.billOccurrences; if (typeof o !== 'function' || o._ip5) return;
    var w = function () { var r = o.apply(this, arguments), L = list(), nm = {};
      L.forEach(function (x) { nm[key(x.name)] = 1; });
      // v7: also the children inside card statements (calendar re-surfaces those on their own date)
      var mark = function (x) { if (x && x.kind !== 'Card Statement' && nm[key(x.name)]) { x.auto_pay = false; x._notStarted = 1; x.paid = false; } };
      (r || []).forEach(function (x) { mark(x); if (x && Array.isArray(x.children)) x.children.forEach(mark); });
      return r; };
    // v6: copy the other wrappers' markers (e.g. _pp2 from ui-partialpay) so they don't re-wrap us → no endless
    // re-wrap + calendar redraw loop (that loop caused the flicker). Redraw only once, on first hook.
    Object.keys(o).forEach(function (k) { if (k.charAt(0) === '_') w[k] = o[k]; });
    w._ip5 = 1; window.billOccurrences = w; try { billOccurrences = w; } catch (e) { }
    if (!window._ip5Drawn) { window._ip5Drawn = 1; try { if (typeof renderDashCalendar === 'function') renderDashCalendar(); } catch (e) { } }
  }
  setInterval(function () { try { hookOcc(); } catch (e) { console.warn('instplanned occ', e); } }, 400);
  // v4: calendar bill detail popup — installments shown as "auto-pay" (every installment is treated as auto).
  // For one that hasn't started yet: relabel to "⏳ Not paid / installments not started" and swap the 🤖 Auto pill for the start button.
  function popFix() {
    var pop = document.getElementById('dashcal-pop'); if (!pop || pop._ipf) return;
    var L = list(); if (!L.length) return;
    var txt = pop.textContent || '', o = L.find(function (x) { return txt.indexOf(String(x.name).trim()) >= 0; });
    if (!o || !/Installment|auto-pay|Auto-charged/.test(txt)) return;
    pop._ipf = 1;
    var w = document.createTreeWalker(pop, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) {
      if (/auto-pay/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace('auto-pay', 'Not paid / installments not started');
      if (/^\s*Auto-charged\s*$/.test(n.nodeValue)) { n.nodeValue = 'Pay by card yourself → then convert to installments'; n.parentNode.style.color = '#b45309'; }
    }
    [].slice.call(pop.querySelectorAll('span')).forEach(function (sp) {
      if (sp.children.length === 0 && /Auto\s*$/.test(sp.textContent) && /🤖|\ud83e\udd16/.test(sp.textContent)) {
        var b = document.createElement('button'); b.className = 'btn btn-primary'; b.style.cssText = 'font-size:11px';
        b.innerHTML = '<i class="fa-solid fa-check"></i> Paid → start installments';
        b.onclick = function (e) { e.stopPropagation(); try { dashCalClosePop(); } catch (er) { } instStart(o.src, o.idx); };
        sp.replaceWith(b);
      }
    });
  }
  setInterval(function () { try { paint(); } catch (e) { console.warn('instplanned', e); } }, 500);
  setInterval(function () { try { popFix(); } catch (e) { console.warn('instplanned pop', e); } }, 150);
})();
