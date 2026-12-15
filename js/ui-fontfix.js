/* ui-fontfix.js v1 (Dec 15 2026) — use the same font as iXMan / the other apps for numbers too.
 * CashMan showed amounts in a monospace font (var(--mono) = SF Mono/Fira Code/Cascadia). Point --mono at the app font
 * (Noto Sans Thai + Inter) with tabular (equal-width) digits so columns still line up. Undo = remove this file. */
(function () {
  var st = document.createElement('style'); st.id = 'cm-fontfix';
  st.textContent = ":root{--mono:'Noto Sans Thai','Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif}" +
    "body,button,input,select,textarea{font-family:var(--font)}" +
    "body,td,th,input,.kpi-val,[style*='--mono']{font-variant-numeric:tabular-nums}";
  (document.head || document.documentElement).appendChild(st);
})();
