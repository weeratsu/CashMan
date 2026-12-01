// ui-accttabs.js v1 (Dec 1 2026) — Accounts & Wealth › Accounts (#acct-list) split into tabs: บัญชี | Pockets | ทั้งหมด.
// Only shows/hides existing .card blocks (matched by h2 text). Same pattern as ui-insttabs / ui-vehtabs. Remove → one long page.
(function () {
  var TABS = [['acct', 'บัญชี', 'fa-building-columns', /^\s*Accounts\b/], ['pk', 'Pockets', 'fa-wallet', /Pockets/], ['all', 'ทั้งหมด', 'fa-layer-group', null]];
  var KEY = 'cm_acct_tab';
  function cur() { try { return localStorage.getItem(KEY) || 'acct'; } catch (e) { return 'acct'; } }
  function tabOf(h) { for (var i = 0; i < TABS.length; i++) if (TABS[i][3] && TABS[i][3].test(h)) return TABS[i][0]; return 'acct'; }
  function pill(t, on) {
    return '<button data-at="' + t[0] + '" style="font-size:11px;padding:4px 14px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') +
      ';background:' + (on ? 'color-mix(in srgb,var(--primary) 14%,transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + ';font-weight:' + (on ? 700 : 500) + '"><i class="fa-solid ' + t[2] + '" style="font-size:10px;margin-right:5px"></i>' + t[1] + '</button>';
  }
  function apply() {
    var p = document.getElementById('acct-list'); if (!p || p.offsetParent === null) return;
    var cards = [].slice.call(p.querySelectorAll('.card')).filter(function (c) { var h = c.querySelector('h2'); return h && c.parentNode && !c.parentNode.closest('.card'); });
    if (cards.length < 2) return;   // nothing to split yet
    var id = cur(), bar = document.getElementById('acct-tabs');
    if (!bar || !p.contains(bar)) { bar = document.createElement('div'); bar.id = 'acct-tabs'; bar.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 10px';
      bar.addEventListener('click', function (e) { var b = e.target.closest('button[data-at]'); if (!b) return; try { localStorage.setItem(KEY, b.dataset.at); } catch (er) { } apply(); });
      cards[0].parentNode.insertBefore(bar, cards[0]); }
    var html = TABS.map(function (t) { return pill(t, t[0] === id); }).join('');
    if (bar._h !== html) { bar.innerHTML = html; bar._h = html; }
    var changed = false;
    cards.forEach(function (c) { var want = (id === 'all' || tabOf(c.querySelector('h2').textContent) === id) ? '' : 'none'; if (c.style.display !== want) { c.style.display = want; changed = true; } });
    if (changed) setTimeout(function () { try { window.dispatchEvent(new Event('resize')); } catch (e) { } }, 30);
  }
  setInterval(function () { try { apply(); } catch (e) { console.warn('accttabs', e); } }, 400);
})();
