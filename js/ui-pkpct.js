/* ui-pkpct.js v1 (Dec 15 2026) — Balances › Account Summary: % of Max Target badge on POCKET rows (accounts already have it).
 * Only pockets with their OWN max_amount (account target is not inherited here, it would mislead per pocket).
 * Colours like the account badge: blue <75% · orange 75–99% · green ✓ max ≥100%. Re-applies after each render. */
(function () {
  function badge(p) { var pc = Math.round(p * 100), c = pc >= 100 ? '#16a34a' : pc >= 75 ? '#d97706' : '#4a7aed';
    return '<span class="pk-pct" style="margin-left:6px;font-size:9px;font-weight:700;padding:1px 6px;border-radius:999px;border:1px solid ' + c + ';color:' + c + '">' + (pc >= 100 ? '✓ max' : pc + '%') + '</span>'; }
  function apply() { if (!window.D) return; var h = Array.prototype.find.call(document.querySelectorAll('h2'), function (x) { return /Account Summary/.test(x.textContent); }); if (!h) return;
    var card = h.closest('.card'); if (!card) return; var A = (D.accounts || []).filter(function (a) { return a && (a.pockets || []).length; }), acc = null;
    card.querySelectorAll('table tbody tr').forEach(function (tr) { var td = tr.children[1]; if (!td) return; var tx = (td.textContent || '').trim();
      if (!/^└/.test(tx)) { var m = A.filter(function (a) { return a.name && tx.indexOf(a.name) === 0; }).sort(function (x, y) { return y.name.length - x.name.length; })[0]; if (m || tx) acc = m || (tr.children.length > 3 ? null : acc); return; }
      if (!acc || td.querySelector('.pk-pct')) return; var nm = tx.replace(/^└\s*/, '');
      var p = acc.pockets.filter(function (q) { return q && q.name && nm.indexOf(q.name) === 0; }).sort(function (x, y) { return y.name.length - x.name.length; })[0];
      var mx = p && +p.max_amount; if (!(mx > 0)) return; var host = td.querySelector('span,b,div') && td.firstElementChild ? td : td;
      var tgt = Array.prototype.find.call(td.querySelectorAll('*'), function (e) { return !e.children.length && e.textContent.trim() === p.name; });
      (tgt || td).insertAdjacentHTML(tgt ? 'afterend' : 'beforeend', badge((+p.balance || 0) / mx));
      td.title = p.name + ': ' + (+p.balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2 }) + ' / ' + mx.toLocaleString('en-US', { minimumFractionDigits: 2 }); }); }
  var q = 0; function sched() { if (q) return; q = 1; setTimeout(function () { q = 0; try { apply(); } catch (e) { console.warn('pkpct', e); } }, 80); }
  function boot() { if (!document.body) return setTimeout(boot, 200); new MutationObserver(sched).observe(document.body, { childList: true, subtree: true }); sched(); }
  boot();
})();
