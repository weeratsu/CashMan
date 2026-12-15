/* ui-baltabs.js v1 (Dec 15 2026) — Accounts & Wealth › Balances: sub-tabs  ตาราง | กราฟ | Log | ทั้งหมด.
 * Shows/hides the cards inside #an-balances-body by their <h2> title (KPI boxes stay on every tab). Same pattern as ui-utiltabs / ui-mptabs:
 * no re-render, MutationObserver re-applies after each render (no flicker), charts reflow when their tab opens. Choice in localStorage cm_bal_tab. */
(function () {
  var TABS = [['tbl', '📋 ตาราง Balance', /Account Summary/], ['chart', '📈 กราฟ', /Balance Trend|Assets by Account/], ['log', '🧾 Log', /Log|History|ประวัติ/], ['all', '☰ ทั้งหมด', null]];
  function cur() { try { return localStorage.getItem('cm_bal_tab') || 'tbl'; } catch (e) { return 'tbl'; } }
  function cards(host) { return Array.prototype.filter.call(host.querySelectorAll('.card'), function (c) { return c.parentElement && !c.parentElement.closest('.card') && c.querySelector('h2'); }); }
  function apply() { var host = document.getElementById('an-balances-body'); if (!host) return; var t = cur(), T = TABS.find(function (x) { return x[0] === t; }) || TABS[0];
    var bar = host.querySelector('.bal-tabs'); if (!bar) { bar = document.createElement('div'); bar.className = 'bal-tabs'; bar.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px'; host.insertBefore(bar, host.firstChild); }
    var html = TABS.map(function (x) { var on = x[0] === t; return '<button data-bt="' + x[0] + '" style="font-size:12px;padding:5px 14px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') + ';background:' + (on ? 'var(--primary)' : 'var(--bg2)') + ';color:' + (on ? '#fff' : 'var(--text2)') + ';font-weight:' + (on ? 700 : 500) + '">' + x[1] + '</button>'; }).join('');
    if (bar._h !== html) { bar.innerHTML = html; bar._h = html; }
    var shown = [];
    cards(host).forEach(function (c) { var h = c.querySelector('h2').textContent, k = TABS.find(function (x) { return x[2] && x[2].test(h); });
      var vis = t === 'all' || (k ? k[0] === t : t === 'tbl'); if (vis && c.style.display === 'none') shown.push(c); var v = vis ? '' : 'none'; if (c.style.display !== v) c.style.display = v; });
    if (shown.length) setTimeout(function () { try { window.dispatchEvent(new Event('resize')); } catch (e) { } shown.forEach(function (c) { c.querySelectorAll('canvas').forEach(function (cv) { var ch = window.Chart && Chart.getChart && Chart.getChart(cv); if (ch) ch.resize(); }); }); }, 30); }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.bal-tabs [data-bt]'); if (!b) return; try { localStorage.setItem('cm_bal_tab', b.dataset.bt); } catch (er) { } apply(); });
  window.balTab = function (k) { try { localStorage.setItem('cm_bal_tab', k); } catch (e) { } apply(); };
  var q = 0; function sched() { if (q) return; q = 1; requestAnimationFrame(function () { q = 0; try { apply(); } catch (e) { console.warn('baltabs', e); } }); }
  function boot() { var host = document.getElementById('an-balances-body'); if (!host) return setTimeout(boot, 400); new MutationObserver(sched).observe(host, { childList: true, subtree: true }); apply(); }
  boot();
})();
