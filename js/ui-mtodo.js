/* ui-mtodo.js v1 (Dec 17 2026) — To-Do page on phones (≤768px): compact card per task instead of stacked table cells.
 * Row 1: ▶ title (+note) · row 2: chips (category · priority · when) on one line · status + ✓ Done / ✏️ / ✕ on one line at the end.
 * Overrides index.html's old ≤480px rules and ui-mobile.js's generic table rules (sticky first col / min-width). CSS only. */
(function () {
  var st = document.createElement('style'); st.id = 'cm-mtodo';
  st.textContent = '@media(max-width:768px){' +
    '.todo-fit,.todo-fit .card,#todos-content .card{overflow-x:visible!important}' +
    '.todo-tbl{min-width:0!important;width:100%!important;display:block!important;border:0!important}' +
    '.todo-tbl thead{display:none!important}.todo-tbl tbody{display:block!important}' +
    '.todo-tbl tr{display:block!important}' +
    '.todo-tbl td,.todo-tbl td:first-child{position:static!important;background:transparent!important;border:0!important;white-space:normal!important;width:auto!important;min-width:0!important;padding:0!important}' +
    /* card */
    '.todo-tbl tr.todo-r1{display:grid!important;grid-template-columns:1fr auto;grid-template-areas:"t t" "c s";gap:6px 8px;align-items:center;padding:10px 10px 8px!important;margin-top:8px;border:1px solid var(--border,#e3e6ee)!important;border-bottom:0!important;border-radius:12px 12px 0 0;background:var(--bg2,#fff)}' +
    '.todo-tbl tr.todo-r1>td:nth-child(1){grid-area:t}' +
    '.todo-tbl tr.todo-r1>td.todo-st{grid-area:s;display:flex!important;align-items:center;gap:6px;justify-self:end;padding:0!important}' +
    '.todo-tbl tr.todo-r1>td.todo-st>div{margin:0!important;display:flex;gap:6px;align-items:center}' +
    '.todo-tbl tr.todo-r1>td:last-child:not(.todo-st){grid-area:s;justify-self:end;display:flex!important;gap:6px;align-items:center}' +
    '.todo-tbl tr.todo-r1 input.inp-inline{font-size:15px!important;width:100%!important;padding:2px 0!important}' +
    '.todo-tbl tr.todo-r1 input[data-tf="note"]{font-size:12px!important}' +
    '.todo-tbl .tchip{font-size:11px!important;padding:2px 8px!important;white-space:nowrap}' +
    '.todo-tbl tr.todo-r1 .btn{font-size:12px!important;padding:6px 12px!important;white-space:nowrap}' +
    /* detail row = bottom of the same card */
    '.todo-tbl tr.todo-r2{padding:0 10px 8px!important;border:1px solid var(--border,#e3e6ee)!important;border-top:0!important;border-radius:0 0 12px 12px;background:var(--bg2,#fff)}' +
    '.todo-tbl tr.todo-r2:empty,.todo-tbl tr.todo-r2>td:empty{display:none!important}' +
    '#todos-content .todo-hdr,#todos-content [class*="sort-pause"]{font-size:12px}' +
    '}';
  (document.head || document.documentElement).appendChild(st);
  // put the 3 chip cells in one flex line (grid can't flow siblings) — wrap them once per render
  function pack() { if (window.innerWidth > 768) return; document.querySelectorAll('.todo-tbl tr.todo-r1').forEach(function (tr) { if (tr._mp) return; tr._mp = 1;
      var c = [tr.children[1], tr.children[2], tr.children[3]].filter(Boolean); if (c.length < 3) return;
      var box = document.createElement('td'); box.className = 'mt-chips'; box.style.cssText = 'grid-area:c;display:flex!important;flex-wrap:wrap;gap:4px;align-items:center;min-width:0';
      tr.insertBefore(box, c[0]); c.forEach(function (x) { x.removeAttribute('rowspan'); x.style.cssText = 'display:inline-flex;padding:0;border:0;background:transparent'; box.appendChild(x); }); }); }
  new MutationObserver(function () { clearTimeout(window._mtT); window._mtT = setTimeout(pack, 30); }).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('resize', pack);
})();
