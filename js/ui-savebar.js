// ui-savebar.js v1 (Dec 3 2026) — pages that auto-save on change (Retirement › Pension & Funds, Scenario Setup, Severance…)
// had no visible Save button → users weren't sure it saved. Adds a "✓ บันทึก" bar at the top of each such page:
//  • typing in a field → bar shows "● ยังไม่บันทึก" (orange)  • click Save (or Ctrl+S) → fires the field's own change
//    handler (same code as before = same data path), then shows "✓ บันทึกแล้ว hh:mm". Leaving the field also saves as before.
(function () {
  var PAGES = ['tab-retirement'];
  // v2 (Dec 3 2026) BUG FIX: some Retirement fields had NO change handler → typed value was never saved and the
  // next re-render put the old number back (EPF Balance, RMF/Cash-out date, SSO accumulated, salary).
  // v3: write the value STRAIGHT into D.retirement (don't rely on readRetirement) + stamp modified date per field.
  var FIX = { 'ret-epf-bal': ['epf_balance', 'num'], 'ret-epf-date': ['epf_cashout_date', 'txt'], 'ret-sso-accum': ['sso_accumulated', 'num'],
    'ret-salary': ['last_salary', 'num'], 'ret-sso-months': ['sso_contribution_months', 'num'], 'ret-hire': ['hire_date', 'txt'], 'ret-sepdate': ['separation_date', 'txt'] };
  function stamp(f) { var r = D.retirement; if (!r._mod) r._mod = {}; var now = new Date().toISOString(); r._mod[f] = now; r._mod._last = now; }
  function dmyhm(iso) { var d = new Date(iso); if (isNaN(d)) return ''; return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function write(el) { var k = FIX[el.id]; if (!k || !window.D || !D.retirement) return false;
    var v = k[1] === 'num' ? parseFloat(String(el.value).replace(/,/g, '')) : String(el.value || '');
    if (k[1] === 'num' && isNaN(v)) return false;
    if (D.retirement[k[0]] === v) return true;
    D.retirement[k[0]] = v; stamp(k[0]); return true; }
  document.addEventListener('change', function (e) { var el = e.target; if (!el || !FIX[el.id]) return;
    try {
      write(el);
      try { if (/sso/.test(el.id) && typeof readRetSSO === 'function') readRetSSO(); else if (typeof readRetirement === 'function') readRetirement(); } catch (er) { }
      write(el); // readRetirement may have re-read a formatted/old value → enforce ours
      saveD(); try { simulate(); } catch (er) { }
      if (typeof toast === 'function') toast('✅ บันทึกแล้ว');
    } catch (er) { console.warn('savebar fix', er); }
  }, true);
  // any other field on the page that saves → stamp too
  document.addEventListener('change', function (e) { var el = e.target, r = document.getElementById('tab-retirement');
    if (!r || !r.contains(el) || FIX[el.id] || /ค้นหา/.test(el.placeholder || '') || !window.D || !D.retirement) return;
    stamp(el.id || 'field'); try { saveD(); } catch (er) { } }, false);
  // show "แก้ไขล่าสุด" under each fixed field + on the bar
  function marks() { if (!window.D || !D.retirement) return; var m = D.retirement._mod || {};
    Object.keys(FIX).forEach(function (id) { var el = document.getElementById(id); if (!el) return; var iso = m[FIX[id][0]], g = el.parentNode, s = g.querySelector('.sv-mod');
      if (!iso) { if (s) s.remove(); return; } if (!s) { s = document.createElement('div'); s.className = 'sv-mod'; s.style.cssText = 'font-size:8px;color:var(--text3)'; g.appendChild(s); }
      var t2 = '✎ แก้ไขล่าสุด ' + dmyhm(iso); if (s.textContent !== t2) s.textContent = t2; }); }
  function t() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function bar(root) {
    var b = root.querySelector('.sv-bar');
    if (!b) { b = document.createElement('div'); b.className = 'sv-bar';
      b.style.cssText = 'position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:10px;justify-content:flex-end;padding:6px 10px;margin:0 0 8px;background:var(--bg2);border:1px solid var(--border);border-radius:8px;box-shadow:var(--shadow)';
      b.innerHTML = '<span class="sv-st" style="font-size:11px;color:var(--text3)">ข้อมูลบันทึกอัตโนมัติเมื่อออกจากช่อง</span><button class="btn btn-primary sv-btn" style="font-size:11px"><i class="fa-solid fa-check"></i> บันทึก</button>';
      b.querySelector('.sv-btn').onclick = function () { save(root); };
      root.insertBefore(b, root.firstChild); }
    return b;
  }
  function st(root, txt, col) { var s = bar(root).querySelector('.sv-st'); s.textContent = txt; s.style.color = col; }
  function save(root) {
    var dirty = [].slice.call(root.querySelectorAll('[data-sv-dirty]'));
    dirty.forEach(function (el) { el.removeAttribute('data-sv-dirty'); try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) { } });
    try { saveD(); } catch (e) { }
    st(root, '✓ บันทึกแล้ว ' + t(), 'var(--success,#16a34a)');
    if (typeof toast === 'function') toast('✅ บันทึกแล้ว');
  }
  function hook(root) {
    if (root._sv) return; root._sv = 1;
    root.addEventListener('input', function (e) { var el = e.target; if (!el.matches('input,select,textarea') || el.closest('.sv-bar') || /ค้นหา/.test(el.placeholder || '')) return;
      el.setAttribute('data-sv-dirty', '1'); st(root, '● ยังไม่บันทึก', 'var(--warning,#d97706)'); }, true);
    root.addEventListener('change', function (e) { var el = e.target; if (!el.matches('input,select,textarea') || /ค้นหา/.test(el.placeholder || '')) return;
      el.removeAttribute('data-sv-dirty'); setTimeout(function () { if (!root.querySelector('[data-sv-dirty]')) st(root, '✓ บันทึกแล้ว ' + t(), 'var(--success,#16a34a)'); }, 0); }, true);
  }
  document.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    var r = PAGES.map(function (id) { return document.getElementById(id); }).find(function (x) { return x && x.offsetParent !== null; });
    if (r) { e.preventDefault(); save(r); } } });
  setInterval(function () { PAGES.forEach(function (id) { var r = document.getElementById(id); if (!r || r.offsetParent === null) return; hook(r); var b = bar(r); marks();
    var lm = window.D && D.retirement && D.retirement._mod && D.retirement._mod._last, x = b.querySelector('.sv-last');
    if (lm) { if (!x) { x = document.createElement('span'); x.className = 'sv-last'; x.style.cssText = 'font-size:10px;color:var(--text3);margin-right:auto'; b.insertBefore(x, b.firstChild); }
      var tx = '✎ แก้ไขล่าสุด ' + dmyhm(lm); if (x.textContent !== tx) x.textContent = tx; }
  }); }, 600);
})();
