// ui-stmtkids.js v1 (Nov 29 2026) — every PAID card statement also marks its installment/monthly children paid
// (so they show under the statement in Payment History). Some pay paths (e.g. Bills Reminder row Pay / partial pay)
// wrote only the statement record. Runs cardMarkChildren() for each paid CB| record — idempotent, never overwrites.
(function () {
  var done = {};
  function run() {
    if (!window.D || typeof window.cardMarkChildren !== 'function') return;
    var bp = D.bill_payments || {}, n = 0;
    Object.keys(bp).forEach(function (k) {
      var r = bp[k]; if (!r || !r.paid || k.indexOf('CB|') !== 0 || done[k]) return;
      var p = k.split('::')[0].split('|'), card = p[1], per = p[2];
      if (!/^\d{4}-\d{2}$/.test(per || '')) return;
      var nm = ((window.cardResolve && window.cardResolve(card)) || {}).name || card;
      try { n += window.cardMarkChildren(nm, per, r.paid_date) || 0; } catch (e) { }
      done[k] = 1;
    });
    if (n) { try { saveD(); } catch (e) { } try { if (typeof renderBillReminder === 'function') renderBillReminder(); } catch (e) { } }
  }
  setInterval(function () { try { run(); } catch (e) { console.warn('stmtkids', e); } }, 1500);
})();
