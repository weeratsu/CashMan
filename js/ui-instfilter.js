// ui-instfilter.js v3 (Dec 1 2026) — Installments list + Planned Expenses: filter dropdowns → one framed panel.
// Pills drive the ORIGINAL <select>s (value + change event), so all filter logic stays as it was.
// v3 (user): rows with many options (บัตร / หมวด) → type-to-search box + one chip of the current value (✕ clears);
//            short rows stay pills; the whole panel collapses to "ตัวกรอง (n)" + active chips (state remembered).
// Remove this script → original dropdowns.
(function () {
  var LBL = [[/All Status/, 'สถานะ'], [/All Cards/, 'บัตร'], [/All Categories/, 'หมวด'], [/All Sources/, 'ที่มา'], [/All Owners/, 'เจ้าของ']];
  var MANY = 6;   // more options than this → search box instead of pills
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function txt(o) { return o.text.replace(/\s*\(pay:[^)]*\)\s*$/, ''); }
  function pill(v, t, on) {
    return '<button data-v="' + E(v) + '" style="font-size:11px;padding:3px 10px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') +
      ';background:' + (on ? 'color-mix(in srgb,var(--primary) 14%,transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + ';font-weight:' + (on ? 700 : 500) + '">' + t + '</button>';
  }
  function chip(k, lbl, val) { return '<span data-k="' + k + '" style="display:inline-flex;align-items:center;gap:4px;font-size:11px;padding:2px 4px 2px 10px;border-radius:999px;border:1px solid var(--primary);background:color-mix(in srgb,var(--primary) 14%,transparent);color:var(--primary);font-weight:700">' +
    (lbl ? '<span style="font-weight:500;opacity:.75">' + lbl + ':</span>' : '') + E(val) + '<button data-clr="' + k + '" title="ล้าง" style="border:0;background:transparent;color:var(--primary);cursor:pointer;font-size:11px;padding:0 4px">✕</button></span>'; }
  function sels(card) { return [].slice.call(card.querySelectorAll('select')).filter(function (s) { return s.options[0] && LBL.some(function (l) { return l[0].test(s.options[0].text); }); }); }
  function setSel(s, v) { s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); setTimeout(apply, 50); }
  function openKey(card) { return 'cm_if_open_' + (/Planned/.test((card.querySelector('h2') || {}).textContent || '') ? 'pl' : 'inst'); }
  function isOpen(card) { try { return localStorage.getItem(openKey(card)) === '1'; } catch (e) { return false; } }
  function one(card) {
    var S = sels(card); if (!S.length) return;
    var find = function (k) { return sels(card).find(function (x) { return x._ifk === k; }); };
    var P = card.querySelector('.if-panel');
    if (!P) {
      P = document.createElement('div'); P.className = 'if-panel';
      P.style.cssText = 'border:1px solid var(--border);border-radius:10px;padding:6px 10px;margin:0 0 10px;display:flex;flex-direction:column;gap:6px';
      P.innerHTML = '<div class="if-head" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;cursor:pointer"></div><div class="if-body" style="display:flex;flex-direction:column;gap:6px"></div>';
      S[0].parentNode.parentNode.insertBefore(P, S[0].parentNode);
      P.addEventListener('click', function (e) {
        var c = e.target.closest('button[data-clr]'); if (c) { e.stopPropagation(); var s = find(c.dataset.clr); if (s) setSel(s, s.options[0].value); return; }
        var b = e.target.closest('button[data-v]'); if (b) { var s2 = find(b.parentNode.dataset.k); if (s2) setSel(s2, b.dataset.v); return; }
        if (e.target.closest('.if-head') && !e.target.closest('input,label')) { try { localStorage.setItem(openKey(card), isOpen(card) ? '0' : '1'); } catch (er) { } apply(); }
      });
      P.addEventListener('change', function (e) { var i = e.target.closest('input.if-q'); if (!i) return; var s = find(i.dataset.k); if (!s) return;
        var o = [].slice.call(s.options).find(function (x) { return txt(x) === i.value; }); if (o) { i.value = ''; setSel(s, o.value); } });
      P.addEventListener('keydown', function (e) { var i = e.target.closest('input.if-q'); if (!i || e.key !== 'Enter') return; e.preventDefault(); var s = find(i.dataset.k); if (!s) return;
        var q = i.value.trim().toLowerCase(), o = [].slice.call(s.options).slice(1).find(function (x) { return txt(x).toLowerCase().indexOf(q) >= 0; }); if (o) { i.value = ''; setSel(s, o.value); } });
    }
    var head = P.querySelector('.if-head'), body = P.querySelector('.if-body'), open = isOpen(card), act = [];
    LBL.forEach(function (l, i) {
      var s = S.find(function (x) { return l[0].test(x.options[0].text); }); if (!s) return;
      // Planned Expenses → status defaults to "Active (upcoming + overdue)" once per page load
      if (i === 0 && !s._ifDef && /Planned Expenses/.test((card.querySelector('h2') || {}).textContent || '')) { s._ifDef = 1;
        var hasA = [].slice.call(s.options).some(function (o) { return o.value === 'active'; });
        if (hasA && !s.value) { s.value = 'active'; s.dispatchEvent(new Event('change', { bubbles: true })); } }
      // v4 (Dec 7 2026): Installments → status defaults to "Active" once per page load
      if (i === 0 && !window._ifInstDef && /^\s*Installments\s*$/.test((card.querySelector('h2') || {}).textContent || '')) { window._ifInstDef = 1;
        var oa = [].slice.call(s.options).find(function (o) { return /^\s*active\s*$/i.test(o.text) || o.value === 'Active'; });
        if (oa && s.selectedIndex === 0) { s.value = oa.value; s.dispatchEvent(new Event('change', { bubbles: true })); } }
      var k = 'k' + i; s._ifk = k; s.style.display = 'none';
      var cur = s.options[s.selectedIndex]; if (cur && s.selectedIndex > 0) act.push(chip(k, l[1], txt(cur)));
      var r = body.querySelector('.if-row[data-k="' + k + '"]');
      if (!r) { r = document.createElement('div'); r.className = 'if-row'; r.dataset.k = k; r.style.cssText = 'display:flex;gap:6px;align-items:center;flex-wrap:wrap'; body.appendChild(r); }
      var many = s.options.length - 1 > MANY, h = '<span style="font-size:10px;color:var(--text3);font-weight:600;min-width:44px">' + l[1] + '</span>';
      if (many) h += (s.selectedIndex > 0 ? chip(k, '', txt(cur)) : pill(s.options[0].value, 'ทั้งหมด', true)) +
        '<input class="inp if-q" data-k="' + k + '" list="if-dl-' + k + '" autocomplete="off" placeholder="🔍 พิมพ์ค้นหา' + l[1] + '…" style="font-size:11px;padding:3px 8px;width:200px">' +
        '<datalist id="if-dl-' + k + '">' + [].slice.call(s.options).slice(1).map(function (o) { return '<option value="' + E(txt(o)) + '"></option>'; }).join('') + '</datalist>';
      else h += [].slice.call(s.options).map(function (o, j) { return pill(o.value, j === 0 ? 'ทั้งหมด' : E(txt(o)), s.value === o.value); }).join('');
      // v4 BUG FIX: a clicked pill keeps focus → row never redrew → highlight stuck on the first pill. Only skip while TYPING.
      var foc = document.activeElement && document.activeElement.tagName === 'INPUT' && r.contains(document.activeElement);
      if (r._h !== h && !foc) { r.innerHTML = h; r._h = h; }
    });
    // Planned: "Show paid" checkbox (+ "n paid hidden" hint) → own row "แสดง"
    var cb = [].slice.call(card.querySelectorAll('input[type="checkbox"]')).find(function (x) { var l = x.closest('label') || x.parentNode; return /Show paid/.test(l.textContent); });
    if (cb) {
      var lb = cb.closest('label') || cb.parentNode, x = body.querySelector('.if-x');
      if (!x) { x = document.createElement('div'); x.className = 'if-x'; x.style.cssText = 'display:flex;gap:8px;align-items:center;font-size:11px';
        x.innerHTML = '<span style="font-size:10px;color:var(--text3);font-weight:600;min-width:44px">แสดง</span>'; body.appendChild(x); }
      if (lb.parentNode !== x) { var hint = lb.nextElementSibling; x.appendChild(lb); if (hint && /hidden/.test(hint.textContent)) x.appendChild(hint); }
    }
    var hh = '<span style="font-size:11px;font-weight:700;color:var(--text2)"><span style="display:inline-block;width:12px;font-size:9px">' + (open ? '▼' : '▶') + '</span><i class="fa-solid fa-filter" style="font-size:10px"></i> ตัวกรอง' + (act.length ? ' (' + act.length + ')' : '') + '</span>' +
      (open ? '' : (act.join('') || '<span style="font-size:10px;color:var(--text3)">ทั้งหมด</span>'));
    if (head._h !== hh) { head.innerHTML = hh; head._h = hh; }
    var want = open ? 'flex' : 'none'; if (body.style.display !== want) body.style.display = want;
    var old = S[0].parentNode;
    if (old && old !== P && !old.querySelector('select:not([style*="none"]),input,button')) old.style.display = 'none';
  }
  function apply() {
    [].slice.call(document.querySelectorAll('.card')).filter(function (c) { var h = c.querySelector('h2'); return h && c.offsetParent !== null && /^\s*(Installments|Planned Expenses)\s*$/.test(h.textContent); }).forEach(one);
  }
  setInterval(function () { try { apply(); } catch (e) { console.warn('instfilter', e); } }, 500);
})();
