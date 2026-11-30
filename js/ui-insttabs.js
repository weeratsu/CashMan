// ui-insttabs.js v1 (Nov 28 2026) — Bills & Plans › Installments split into tabs (same pattern as ui-utiltabs.js).
// Only shows/hides existing cards inside #bp-installments (matched by heading text). Remove this script → original long page.
(function () {
  var TABS = [
    ['list', 'รายการ', 'fa-list', /^\s*Installments\s*$|Installments(?! Summary)(?! Payment)/],
    ['sched', 'ตารางจ่ายรายเดือน', 'fa-calendar-days', /Installments Summary|Monthly Payment Schedule/],
    ['matrix', 'Matrix', 'fa-table-cells', /Installment Payment Matrix/],
    ['detail', 'รายละเอียดราย trx', 'fa-receipt', /Installment Detail/],
    ['all', 'ทั้งหมด', 'fa-layer-group', null]];
  var KEY = 'cm_inst_tab';
  function cur() { try { return localStorage.getItem(KEY) || 'list'; } catch (e) { return 'list'; } }
  function tabOf(h) { for (var i = 0; i < TABS.length; i++) { var t = TABS[i]; if (t[3] && t[3].test(h)) return t[0]; } return null; }
  function pill(t, on) {
    return '<button data-it="' + t[0] + '" onclick="instTab(\'' + t[0] + '\')" style="font-size:11px;padding:4px 14px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') +
      ';background:' + (on ? 'color-mix(in srgb, var(--primary) 14%, transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + ';font-weight:' + (on ? 700 : 500) + '"><i class="fa-solid ' + t[2] + '" style="font-size:10px;margin-right:5px"></i>' + t[1] + '</button>';
  }
  function apply() {
    var p = document.getElementById('bp-installments'); if (!p) return;
    var cards = [].slice.call(p.querySelectorAll(':scope > .card, :scope > div > .card')).filter(function (c) { var h = c.querySelector('h2'); return h && tabOf(h.textContent.trim()); });
    if (!cards.length) return;
    var id = cur();
    var bar = document.getElementById('inst-tabs');
    if (!bar || !p.contains(bar)) { bar = document.createElement('div'); bar.id = 'inst-tabs'; bar.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 10px';
      cards[0].parentNode.insertBefore(bar, cards[0]); }
    var html = TABS.map(function (t) { return pill(t, t[0] === id); }).join('');
    if (bar._h !== html) { bar.innerHTML = html; bar._h = html; }
    var changed = false;
    cards.forEach(function (c) {
      var want = (id === 'all' || tabOf(c.querySelector('h2').textContent.trim()) === id) ? '' : 'none';
      if (c.style.display !== want) { c.style.display = want; changed = true; }
    });
    if (changed) setTimeout(function () { try { window.dispatchEvent(new Event('resize')); } catch (e) { } }, 30);
  }
  window.instTab = function (id) { try { localStorage.setItem(KEY, id); } catch (e) { } apply(); };
  var _busy = false;
  setInterval(function () {
    var p = document.getElementById('bp-installments'); if (!p) return;
    if (!p._itMo) { p._itMo = 1; new MutationObserver(function () { if (_busy) return; _busy = true; try { apply(); } catch (e) { } _busy = false; }).observe(p, { childList: true, subtree: true }); }
    try { apply(); } catch (e) { }
  }, 400);
})();
