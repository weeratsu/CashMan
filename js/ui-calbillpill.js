// ui-calbillpill.js v2 (Nov 27 2026)
// 1) A charge whose source item is still Status "Planned" is NOT done → billStatus never returns 'auto_paid' for it.
// 2) Card-linked charge that passed its date WITHOUT a real Pay record = "in the card bill", not paid:
//    day popup shows "💳 On card <card>" instead of "✓ Paid" (no strike-through); Planned → "⏳ Planned".
// v2 fix: the calendar cache is a script-level var (not window.*) → read it via a getter; decide by row text, not o.paid.
(function () {
  function cache() { try { return (typeof _dashCalCache !== 'undefined') ? _dashCalCache : window._dashCalCache; } catch (e) { return null; } }
  function src(o) {
    var nm = String((o && o.name) || '').trim(); if (!nm) return null;
    var k = String(o.key || '').split('|')[0], L = k === 'I' ? D.installments : k === 'Y' ? D.yearly : k === 'M' ? D.monthly : k === 'P' ? D.planned : null;
    if (!L) L = [].concat(D.installments || [], D.yearly || [], D.monthly || []);
    return (L || []).find(function (x) { return x && String(x.name || '').trim() === nm; }) || null;
  }
  // v3: check ALL source lists by name (occurrence key may come from Yearly while the manual installment is Planned)
  function planned(o) { var nm = String((o && o.name) || '').trim(); if (!nm) return false;
    return [].concat(D.installments || [], D.yearly || [], D.monthly || [], D.planned || [])
      .some(function (x) { return x && String(x.name || '').trim() === nm && x.status === 'Planned'; }); }
  function realPaid(o) { var r = (D.bill_payments || {})[o.fullKey || '']; return !!(r && r.paid); }
  function hook() {
    // v4: calendar GRID cells use the same rule — card charge not really paid / Planned → not "done" (no strike)
    ['_calIsPaid', '_calIsPaidG'].forEach(function (fn) {
      var f; try { f = eval(fn); } catch (e) { f = window[fn]; } if (typeof f !== 'function' || f._cbp) return;
      var w2 = function (o) { var r = f.apply(this, arguments);
        if (r && o && !o._income && o.kind !== 'Card Statement' && !realPaid(o) && (planned(o) || (o.card && o.card !== 'Cash/Direct'))) return false;
        return r; };
      w2._cbp = 1; window[fn] = w2; try { if (fn === '_calIsPaid') _calIsPaid = w2; else _calIsPaidG = w2; } catch (e) { }
      window._cbpRedraw = 1;
    });
    var o = window.billStatus; if (typeof o !== 'function' || o._cbp) return;
    var w = function (b, today) { var r = o.apply(this, arguments);
      if ((r === 'auto_paid' || r === 'paid') && b && planned(b) && !realPaid(b)) { var d = Math.round(((b.orig_due || b.due) - today) / 864e5); return d < 0 ? 'overdue' : 'due'; } return r; };
    w._cbp = 1; window.billStatus = w; try { billStatus = w; } catch (e) { }
    // calendar may have rendered before this hook → redraw once so the cells use it too
    setTimeout(function () { try { if (typeof renderDashCalendar === 'function') renderDashCalendar(); } catch (e) { } }, 50);
  }
  function relabel() {
    var pop = document.getElementById('dashcal-pop'), C = cache(); if (!pop || !C) return;
    [].slice.call(pop.querySelectorAll('[onclick^="dashCalShow("]')).forEach(function (row) {
      if (row._cbp2) return;
      var m = /dashCalShow\((\d+)\)/.exec(row.getAttribute('onclick') || ''); if (!m) return;
      var o = C[+m[1]]; row._cbp2 = 1; if (!o || o._isTask || o.kind === 'Card Statement' || o._income) return;
      if (realPaid(o)) return;                                   // really paid → keep ✓ Paid
      var pl = planned(o), card = o.card && o.card !== 'Cash/Direct' ? o.card : '';
      if (!pl && !card) return;
      var nm = (typeof window.cardDisplayName === 'function' && window.cardDisplayName(card)) || card;
      var txt = pl ? '⏳ Planned' : '💳 On card ' + nm, fg = pl ? '#b45309' : '#6d28d9', bg = pl ? 'rgba(245,158,11,.18)' : 'rgba(124,58,237,.12)';
      var hit = false;
      [].slice.call(row.querySelectorAll('span')).forEach(function (sp) {
        if (!hit && sp.children.length === 0 && /^\s*✓\s*(Paid|paid)/.test(sp.textContent)) { sp.textContent = txt; sp.style.color = fg; sp.style.background = bg; hit = true; }
        if (/line-through/.test(sp.getAttribute('style') || '')) sp.style.textDecoration = 'none';
      });
      if (hit) row.style.opacity = '1';
    });
  }
  // v5: grid cells — _calIsPaid is nested inside ui-dashboard.js (can't be wrapped) → fix the rendered cells directly
  function relabelGrid() {
    var cal = document.getElementById('dash-calendar'), C = cache(); if (!cal || !C) return;
    [].slice.call(cal.querySelectorAll('.cl-bill[onclick*="dashCalShow("]')).forEach(function (el) {
      if (el._cbp5) return;
      var m = /dashCalShow\((\d+)\)/.exec(el.getAttribute('onclick') || ''); if (!m) return;
      var o = C[+m[1]]; el._cbp5 = 1; if (!o || o._income || o.kind === 'Card Statement' || realPaid(o)) return;
      var st = el.getAttribute('style') || ''; if (!/line-through/.test(st) && !el.classList.contains('cl-done')) return;
      var pl = planned(o), card = o.card && o.card !== 'Cash/Direct' ? o.card : ''; if (!pl && !card) return;
      el.classList.remove('cl-done');
      el.style.textDecoration = 'none'; el.style.opacity = '1';
      el.style.color = pl ? 'var(--error)' : '#6d28d9';
      el.insertAdjacentHTML('afterbegin', pl ? '<span title="Planned — not paid yet">⏳</span> ' : '<span title="On card statement — statement not paid yet">💳</span> ');
      el.title = (el.title || '') + (pl ? ' · ⏳ Planned (not paid yet)' : ' · 💳 On card statement (statement not paid yet)');
    });
  }
  setInterval(function () { try { hook(); relabel(); relabelGrid(); if (window._cbpRedraw) { window._cbpRedraw = 0; if (typeof renderDashCalendar === 'function') renderDashCalendar(); } } catch (e) { console.warn('calbillpill', e); } }, 250);
  // v6 (Nov 28 2026): the cell restyle ran on a 250ms timer → right after each calendar redraw the cell showed
  // its original (struck/faded) look for a moment, then changed = flicker. Apply it immediately on DOM change instead.
  setInterval(function () {
    var cal = document.getElementById('dash-calendar'); if (!cal || cal._cbpMo) return; cal._cbpMo = 1;
    var busy = false;
    new MutationObserver(function () { if (busy) return; busy = true; try { relabelGrid(); } catch (e) { } busy = false; }).observe(cal, { childList: true, subtree: true });
  }, 300);
})();
