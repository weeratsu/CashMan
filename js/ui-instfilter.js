// ui-instfilter.js v2 (Nov 29 2026) — Installments list + Planned Expenses: filter dropdowns → one framed pill panel
// (same look as Installment Detail / Bills Reminder). Pills drive the ORIGINAL <select>s (value + change event),
// so all filter logic stays as it was. Remove this script → original dropdowns.
(function () {
  var LBL = [[/All Status/, 'สถานะ'], [/All Cards/, 'บัตร'], [/All Categories/, 'หมวด'], [/All Sources/, 'ที่มา'], [/All Owners/, 'เจ้าของ']];
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pill(v, t, on) {
    return '<button data-v="' + E(v) + '" style="font-size:11px;padding:3px 10px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') +
      ';background:' + (on ? 'color-mix(in srgb,var(--primary) 14%,transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + ';font-weight:' + (on ? 700 : 500) + '">' + t + '</button>';
  }
  function sels(card) { return [].slice.call(card.querySelectorAll('select')).filter(function (s) { return s.options[0] && LBL.some(function (l) { return l[0].test(s.options[0].text); }); }); }
  function one(card) {
    var S = sels(card); if (!S.length) return;
    var P = card.querySelector('.if-panel');
    if (!P) {
      P = document.createElement('div'); P.className = 'if-panel';
      P.style.cssText = 'border:1px solid var(--border);border-radius:10px;padding:8px 10px;margin:0 0 10px;display:flex;flex-direction:column;gap:6px';
      S[0].parentNode.parentNode.insertBefore(P, S[0].parentNode);
      P.addEventListener('click', function (e) { var b = e.target.closest('button[data-v]'); if (!b) return;
        var s = sels(card).find(function (x) { return x._ifk === b.parentNode.dataset.k; }); if (!s) return;
        s.value = b.dataset.v; s.dispatchEvent(new Event('change', { bubbles: true })); setTimeout(apply, 50); });
    }
    LBL.forEach(function (l, i) {
      var s = S.find(function (x) { return l[0].test(x.options[0].text); }); if (!s) return;
      // v3: Planned Expenses → status defaults to "Active (upcoming + overdue)" once per page load
      if (i === 0 && !s._ifDef && /Planned Expenses/.test((card.querySelector('h2') || {}).textContent || '')) { s._ifDef = 1;
        var hasA = [].slice.call(s.options).some(function (o) { return o.value === 'active'; });
        if (hasA && !s.value) { s.value = 'active'; s.dispatchEvent(new Event('change', { bubbles: true })); } }
      s._ifk = 'k' + i; s.style.display = 'none';
      var r = P.querySelector('.if-row[data-k="k' + i + '"]');
      if (!r) { r = document.createElement('div'); r.className = 'if-row'; r.dataset.k = 'k' + i; r.style.cssText = 'display:flex;gap:6px;align-items:center;flex-wrap:wrap'; P.appendChild(r); }
      var h = '<span style="font-size:10px;color:var(--text3);font-weight:600;min-width:44px">' + l[1] + '</span>' +
        [].slice.call(s.options).map(function (o, j) { return pill(o.value, j === 0 ? 'ทั้งหมด' : E(o.text.replace(/\s*\(pay:[^)]*\)\s*$/, '')), s.value === o.value); }).join('');
      if (r._h !== h) { r.innerHTML = h; r._h = h; }
    });
    // Planned: "Show paid" checkbox (+ "n paid hidden" hint) → own row "แสดง"
    var cb = [].slice.call(card.querySelectorAll('input[type="checkbox"]')).find(function (x) { var l = x.closest('label') || x.parentNode; return /Show paid/.test(l.textContent); });
    if (cb) {
      var lb = cb.closest('label') || cb.parentNode, x = P.querySelector('.if-x');
      if (!x) { x = document.createElement('div'); x.className = 'if-x'; x.style.cssText = 'display:flex;gap:8px;align-items:center;font-size:11px';
        x.innerHTML = '<span style="font-size:10px;color:var(--text3);font-weight:600;min-width:44px">แสดง</span>'; P.appendChild(x); }
      if (lb.parentNode !== x) { var hint = lb.nextElementSibling; x.appendChild(lb); if (hint && /hidden/.test(hint.textContent)) x.appendChild(hint); }
    }
    var old = S[0].parentNode;
    if (old && old !== P && !old.querySelector('select:not([style*="none"]),input,button')) old.style.display = 'none';
  }
  function apply() {
    [].slice.call(document.querySelectorAll('.card')).filter(function (c) { var h = c.querySelector('h2'); return h && c.offsetParent !== null && /^\s*(Installments|Planned Expenses)\s*$/.test(h.textContent); }).forEach(one);
  }
  setInterval(function () { try { apply(); } catch (e) { console.warn('instfilter', e); } }, 500);
})();
