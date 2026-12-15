/* ui-ccgfilter.js v1 (Dec 15 2026) — Credit Cards › Card Data Guide: filter pills ธนาคาร / Statement / การจ่าย.
 * Filters the rendered rows of #ccguide-body (bank = 2nd line of the card cell, statement/payment = pill text). State in localStorage cm_ccg_f. */
(function () {
  var F = {}; try { F = JSON.parse(localStorage.getItem('cm_ccg_f') || '{}'); } catch (e) { }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function rowInfo(tr) { var td = tr.children; if (td.length < 6) return null; var bk = (td[0].querySelector('div') || {}).textContent || '';
    var m = function (t) { return /auto/i.test(t) ? 'auto' : /manual/i.test(t) ? 'manual' : 'none'; }; return { bank: bk.trim() || '–', stmt: m(td[3].textContent), pay: m(td[5].textContent) }; }
  function apply() { var host = document.getElementById('ccguide-body'); if (!host) return; var tb = host.querySelector('table.tbl tbody'); if (!tb) return;
    var R = Array.prototype.filter.call(tb.children, function (tr) { return tr.tagName === 'TR'; }), I = R.map(rowInfo), banks = [];
    I.forEach(function (x) { if (x && banks.indexOf(x.bank) < 0) banks.push(x.bank); }); banks.sort();
    var bar = host.querySelector('.ccg-fbar'); if (!bar) { bar = document.createElement('div'); bar.className = 'ccg-fbar'; var t = host.querySelector('table.tbl'); (t.closest('div[style*="overflow"]') || t).insertAdjacentElement('beforebegin', bar); }
    var grp = function (k, lbl, opts) { return '<span style="display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap"><b style="font-size:10px;color:var(--text3)">' + lbl + '</b>' +
      [['', 'ทั้งหมด']].concat(opts).map(function (o) { var on = (F[k] || '') === o[0]; return '<button data-k="' + k + '" data-v="' + E(o[0]) + '" style="font-size:11px;padding:3px 10px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') + ';background:' + (on ? 'var(--primary)' : 'var(--bg2)') + ';color:' + (on ? '#fff' : 'var(--text2)') + '">' + E(o[1]) + '</button>'; }).join('') + '</span>'; };
    var ao = [['auto', '🤖 Auto'], ['manual', '✋ Manual']];
    var n = 0; R.forEach(function (tr, i) { var x = I[i]; var ok = !x || ((!F.bank || x.bank === F.bank) && (!F.stmt || x.stmt === F.stmt) && (!F.pay || x.pay === F.pay)); tr.style.display = ok ? '' : 'none'; if (ok && x) n++; });
    bar.style.cssText = 'display:flex;gap:6px 16px;flex-wrap:wrap;align-items:center;margin:0 0 8px';
    bar.innerHTML = grp('bank', 'ธนาคาร', banks.map(function (b) { return [b, b]; })) + grp('stmt', 'Statement', ao) + grp('pay', 'การจ่าย', ao) +
      '<span style="font-size:10px;color:var(--text3)">แสดง ' + n + '/' + I.filter(Boolean).length + ' ใบ' + (F.bank || F.stmt || F.pay ? ' · <a href="#" data-clr="1">ล้าง</a>' : '') + '</span>'; }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.ccg-fbar [data-k],.ccg-fbar [data-clr]'); if (!b) return; e.preventDefault();
    if (b.dataset.clr) F = {}; else F[b.dataset.k] = b.dataset.v; try { localStorage.setItem('cm_ccg_f', JSON.stringify(F)); } catch (er) { } apply(); });
  function boot() { var host = document.getElementById('ccguide-body'); if (!host) return setTimeout(boot, 500);
    var busy = 0; new MutationObserver(function () { if (busy) return; busy = 1; try { if (!host.querySelector('.ccg-fbar') && host.querySelector('table.tbl')) apply(); } finally { busy = 0; } }).observe(host, { childList: true, subtree: true });
    apply(); }
  boot();
})();
