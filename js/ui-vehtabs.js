// ui-vehtabs.js v1 (Nov 29 2026) — Vehicles page split into sub-tabs (same pattern as ui-insttabs / ui-utiltabs).
// Only shows/hides cards inside #vehicles-content: ข้อมูลรถ (original cards) · ประกัน (#vi-card) · Maintenance (#vm-card)
// · น้ำมัน (#vf-card + #vc-card compare) · ทั้งหมด. Non-card elements (vehicle picker etc.) always stay visible.
// Remember last tab. Remove this script → one long page.
(function () {
  var TABS = [['info', 'ข้อมูลรถ', 'fa-car', null], ['ins', 'ประกัน', 'fa-shield-halved', ['vi-card']], ['maint', 'Maintenance', 'fa-screwdriver-wrench', ['vm-card']],
    ['fuel', 'น้ำมัน', 'fa-gas-pump', ['vf-card', 'vc-card']], ['cost', 'ค่าใช้จ่าย', 'fa-chart-pie', ['vcost-card']], ['all', 'ทั้งหมด', 'fa-layer-group', null]];
  var KEY = 'cm_veh_tab';
  function cur() { try { return localStorage.getItem(KEY) || 'info'; } catch (e) { return 'info'; } }
  function tabOf(c) { for (var i = 0; i < TABS.length; i++) if (TABS[i][3] && TABS[i][3].indexOf(c.id) >= 0) return TABS[i][0]; return 'info'; }
  function pill(t, on) {
    return '<button data-vt="' + t[0] + '" style="font-size:11px;padding:4px 14px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') +
      ';background:' + (on ? 'color-mix(in srgb,var(--primary) 14%,transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + ';font-weight:' + (on ? 700 : 500) + '"><i class="fa-solid ' + t[2] + '" style="font-size:10px;margin-right:5px"></i>' + t[1] + '</button>';
  }
  function apply() {
    var el = document.getElementById('vehicles-content'); if (!el || el.offsetParent === null) return;
    var cards = [].slice.call(el.children).filter(function (c) { return c.classList && c.classList.contains('card'); });
    if (!cards.length) return;
    var id = cur(), bar = document.getElementById('veh-tabs');
    if (!bar || !el.contains(bar)) { bar = document.createElement('div'); bar.id = 'veh-tabs'; bar.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 10px';
      bar.addEventListener('click', function (e) { var b = e.target.closest('button[data-vt]'); if (!b) return; try { localStorage.setItem(KEY, b.dataset.vt); } catch (er) { } apply(); });
      el.insertBefore(bar, cards[0]); }
    else if (bar.nextElementSibling !== cards[0] && cards[0].previousElementSibling !== bar && cards.indexOf(bar.nextElementSibling) < 0) el.insertBefore(bar, cards[0]);
    var html = TABS.map(function (t) { return pill(t, t[0] === id); }).join('');
    if (bar._h !== html) { bar.innerHTML = html; bar._h = html; }
    var changed = false;
    cards.forEach(function (c) { var want = (id === 'all' || tabOf(c) === id) ? '' : 'none'; if (c.style.display !== want) { c.style.display = want; changed = true; } });
    if (changed) setTimeout(function () { try { window.dispatchEvent(new Event('resize')); (window.Highcharts && Highcharts.charts || []).forEach(function (ch) { if (ch && ch.hasRendered && ch.renderTo && ch.renderTo.offsetParent) ch.reflow(); }); } catch (e) { } }, 30);
  }
  setInterval(function () { try { apply(); } catch (e) { console.warn('vehtabs', e); } }, 300);
})();
