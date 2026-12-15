/* ui-balrecent.js v1 (Dec 15 2026) — Balances › Account Summary: highlight rows updated recently.
 * Reads the AS OF date (dd/mm/yyyy) of each row; today = strong, ≤3 days = light. Soft left-border + tint (app-wide style).
 * Adds a small legend next to the title. Separate add-on; re-applies after every re-render (MutationObserver). */
(function () {
  var DAYS = 3;
  function day0(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function parse(s) { var m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s || ''); return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null; }
  function apply() { var h = Array.prototype.find.call(document.querySelectorAll('h2'), function (x) { return /Account Summary/.test(x.textContent); }); if (!h) return;
    var card = h.closest('.card'); if (!card) return; var t = day0(new Date());
    card.querySelectorAll('table tbody tr').forEach(function (tr) { if (tr._br === tr.textContent.length) return; tr._br = tr.textContent.length;
      var d = null; Array.prototype.some.call(tr.children, function (td) { var x = parse(td.textContent); if (x && /^\s*\d{1,2}\/\d{1,2}\/\d{4}\s*$/.test(td.textContent)) { d = x; return true; } });
      tr.style.boxShadow = ''; tr.style.background = tr._bg0 != null ? tr._bg0 : tr.style.background; if (tr._bg0 == null) tr._bg0 = tr.style.background; tr.removeAttribute('data-recent');
      if (!d) return; var n = Math.round((t - d) / 864e5); if (n < 0 || n > DAYS) return;
      var c = n === 0 ? '22,163,74' : '74,122,237', a = n === 0 ? .10 : .06;
      tr.style.boxShadow = 'inset 3px 0 0 rgb(' + c + ')'; tr.style.background = 'rgba(' + c + ',' + a + ')'; tr.setAttribute('data-recent', n);
      tr.title = n === 0 ? 'อัปเดตวันนี้' : 'อัปเดตเมื่อ ' + n + ' วันก่อน'; });
    if (!card.querySelector('.br-leg')) h.insertAdjacentHTML('afterend', '<span class="br-leg" style="font-size:10px;color:var(--text3);display:inline-flex;gap:8px;align-items:center;margin-left:8px"><span><i style="display:inline-block;width:10px;height:10px;border-left:3px solid rgb(22,163,74);background:rgba(22,163,74,.12);vertical-align:-1px"></i> วันนี้</span><span><i style="display:inline-block;width:10px;height:10px;border-left:3px solid rgb(74,122,237);background:rgba(74,122,237,.1);vertical-align:-1px"></i> ≤' + DAYS + ' วัน</span></span>'); }
  var q = 0; function sched() { if (q) return; q = 1; setTimeout(function () { q = 0; try { apply(); } catch (e) { console.warn('balrecent', e); } }, 60); }
  function boot() { if (!document.body) return setTimeout(boot, 200); new MutationObserver(sched).observe(document.body, { childList: true, subtree: true }); sched(); }
  boot();
})();
