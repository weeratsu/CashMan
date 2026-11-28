// ui-brcat.js v1 (Nov 28 2026) — Bills Reminder:
// 1) category cells that show a type id (e.g. "ty9") → type name
// 2) category filter pills (ทั้งหมด + one per category). Statement row stays visible when any of its ↳ charges match.
(function () {
  var CAT = ''; try { CAT = localStorage.getItem('cm_br_cat') || ''; } catch (e) { }
  function tn(t) { try { return (typeof typeName === 'function' && typeName(t)) || t; } catch (e) { return t; } }
  function root() { return document.getElementById('tab-billreminder'); }
  function table() { var r = root(); if (!r) return null; return [].slice.call(r.querySelectorAll('table')).find(function (t) { return t.querySelector('tr[data-bkey]'); }) || null; }
  function catIdx(tbl) { var h = tbl.tHead && tbl.tHead.rows[0]; if (!h) return -1; return [].slice.call(h.cells).findIndex(function (c) { return /category/i.test(c.textContent); }); }
  function fixIds(tbl, ci) {
    [].slice.call(tbl.tBodies[0] ? tbl.tBodies[0].rows : []).forEach(function (tr) {
      var c = tr.cells[ci]; if (!c || c._brf) return; c._brf = 1;
      var t = (c.textContent || '').trim(); if (/^ty\d+$/.test(t)) c.textContent = tn(t);
    });
  }
  function isChild(tr) { return !tr.hasAttribute('data-bkey') || /^\s*↳/.test((tr.cells[0] && tr.textContent) || ''); }
  function apply() {
    var tbl = table(); if (!tbl || !tbl.tBodies[0]) return; var ci = catIdx(tbl); if (ci < 0) return;
    fixIds(tbl, ci);
    var rows = [].slice.call(tbl.tBodies[0].rows), groups = [], cur = null, cats = {};
    rows.forEach(function (tr) { var c = ((tr.cells[ci] || {}).textContent || '').trim(); if (c && c !== '—') cats[c] = 1;
      if (tr.hasAttribute('data-bkey') || !cur) { cur = { main: tr, kids: [] }; groups.push(cur); } else cur.kids.push(tr); });
    // pills
    var bar = document.getElementById('br-catbar');
    var keys = Object.keys(cats).sort(function (a, b) { return a.localeCompare(b); });
    if (CAT && !cats[CAT]) { CAT = ''; }
    var html = '<span style="font-size:10px;color:var(--text3);margin-right:2px">หมวด</span>' + [''].concat(keys).map(function (k) { var on = CAT === k;
      return '<button data-c="' + k.replace(/"/g, '&quot;') + '" style="font-size:11px;padding:3px 11px;border-radius:999px;cursor:pointer;white-space:nowrap;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') + ';background:' + (on ? 'color-mix(in srgb,var(--primary) 14%,transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + ';font-weight:' + (on ? 700 : 500) + '">' + (k || 'ทั้งหมด') + '</button>'; }).join('');
    if (!bar || !root().contains(bar)) {
      bar = document.createElement('div'); bar.id = 'br-catbar'; bar.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0 8px';
      bar.addEventListener('click', function (e) { var b = e.target.closest('button[data-c]'); if (!b) return; CAT = b.getAttribute('data-c'); try { localStorage.setItem('cm_br_cat', CAT); } catch (er) { } bar._h = ''; apply(); });
      var anchor = tbl.closest('.rec-scroll,.tbl-fit') || tbl, sb = anchor.previousElementSibling;
      if (sb && sb.classList && sb.classList.contains('ts-bar')) anchor = sb;
      anchor.parentNode.insertBefore(bar, anchor);
    }
    if (bar._h !== html) { bar.innerHTML = html; bar._h = html; }
    groups.forEach(function (g) {
      var mc = ((g.main.cells[ci] || {}).textContent || '').trim();
      var kidHit = g.kids.some(function (k) { return ((k.cells[ci] || {}).textContent || '').trim() === CAT; });
      var show = !CAT || mc === CAT || kidHit;
      g.main.classList.toggle('br-cat-hide', !show);
      g.kids.forEach(function (k) { var kc = ((k.cells[ci] || {}).textContent || '').trim(); k.classList.toggle('br-cat-hide', !show || (CAT && mc !== CAT && kc !== CAT)); });
    });
  }
  var st = document.createElement('style'); st.textContent = '.br-cat-hide{display:none!important}'; document.head.appendChild(st);
  setInterval(function () { try { apply(); } catch (e) { console.warn('brcat', e); } }, 500);
})();
