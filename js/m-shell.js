/* m-shell.js v1 (Dec 11 2026) — CashMan Mobile (Phase 1). Full-screen phone UI drawn ON TOP of the normal app,
 * so it uses exactly the same data, logic and sync (D, saveD, billOccurrences, Pay/Received popups, sheet-sync).
 * On when: screen ≤ 768px (or ?m=1), unless the user chose "เวอร์ชันเต็ม" (localStorage cm_full=1). Remove this script → old UI.
 * Screens: 🏠 Home · 🔔 Bills (ต้องจ่าย / ผ่อนอยู่) · 📅 Calendar (เดือน / รายปี) · 💰 Accounts · ☰ More
 */
(function () {
  var Q = location.search, force = /[?&]m=1/.test(Q); if (force) { try { localStorage.removeItem('cm_full'); } catch (e) { } }
  var on = !/[?&]m=0/.test(Q) && (force || (window.matchMedia('(max-width:768px)').matches && localStorage.getItem('cm_full') !== '1'));
  // ---------- helpers ----------
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function F(n, d) { return (+n || 0).toLocaleString('en-US', { minimumFractionDigits: d == null ? 0 : d, maximumFractionDigits: d == null ? 0 : d }); }
  function B(n) { return '฿' + F(Math.round(n)); }
  function day0(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
  function T() { return day0(new Date()); }
  function iso(d) { d = new Date(d); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function asD(x) { return x instanceof Date ? x : (x ? new Date(String(x).slice(0, 10) + 'T00:00:00') : null); }
  var TH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], TF = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function dshort(d) { d = asD(d); return d ? d.getDate() + ' ' + TH[d.getMonth()] : '–'; }
  function days(d) { return Math.round((day0(d) - T()) / 864e5); }
  function cardName(c) { try { return ((window.cardResolve && cardResolve(c)) || {}).name || c || ''; } catch (e) { return c || ''; } }
  function bankName(id) { var b = (D.banks || []).find(function (x) { return x.id === id; }); return (b && b.name) || ''; }
  function catName(t) { try { return (typeof typeName === 'function' && typeName(t)) || t || 'Other'; } catch (e) { return t || 'Other'; } }
  // v3 (Dec 11 2026): a card statement is only emitted when its PERIOD month is inside the window (BAY 2026-11 due 10/12 was
  // missing from a Dec-only query). Ask a wider window like the main calendar does (±1 month), then keep items whose DUE is in range.
  function occ(f, t) { try { var f0 = day0(f), t1 = new Date(t.getFullYear(), t.getMonth(), t.getDate(), 23, 59, 59), seen = {};
    return (billOccurrences(new Date(f0.getFullYear(), f0.getMonth() - 1, 1), new Date(t1.getFullYear(), t1.getMonth() + 2, 0, 23, 59, 59)) || []).filter(function (o) {
      if (!o || o._surfaced) return false; var d = asD(o.due); if (!d || d < f0 || d > t1) return false; var k = o.key || (o.name + '|' + iso(d)); if (seen[k]) return false; seen[k] = 1; return true; });
  } catch (e) { console.warn('m occ', e); return []; } }
  function isInc(o) { return !!(o._income || o.direction === 'income'); }
  var S = { tab: localStorage.getItem('m_tab') || 'home', bill: 'due', cal: 'month', ym: null, yr: new Date().getFullYear(), selDay: null, open: {} };
  // ---------- CSS ----------
  var css = '#mapp{position:fixed;inset:0;z-index:2000;background:#f5f6f8;color:#1a1d27;font-family:"Noto Sans Thai",Inter,system-ui,sans-serif;display:flex;flex-direction:column;-webkit-text-size-adjust:100%}' +
    'html.dark #mapp{background:#0f1117;color:#e8eaed}#mapp *{box-sizing:border-box}' +
    '#mapp .mt{display:flex;align-items:center;gap:8px;padding:calc(10px + env(safe-area-inset-top)) 14px 6px}#mapp .mt b{font-size:18px;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#mapp .ib{width:36px;height:36px;border-radius:50%;border:1px solid var(--border,#e3e6ee);background:var(--bg2,#fff);display:grid;place-items:center;font-size:14px;color:inherit}' +
    '#mapp .ms{flex:1;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;padding:4px 12px 90px}' +
    '#mapp .hero{background:#4a7aed;color:#fff;border-radius:16px;padding:14px 16px;margin:4px 0 12px}#mapp .hero small{opacity:.85;font-size:12px}#mapp .hero .v{font-size:28px;font-weight:700;margin-top:2px}' +
    '#mapp .hero .s{display:flex;justify-content:space-between;gap:8px;font-size:12px;margin-top:8px;opacity:.92;flex-wrap:wrap}' +
    '#mapp .sec{font-size:13px;font-weight:700;color:var(--text2,#4a5068);margin:14px 2px 8px;display:flex;justify-content:space-between;align-items:center}#mapp .sec a{color:#4a7aed;font-weight:600;font-size:12px}' +
    '#mapp .cd{background:var(--bg2,#fff);border:1px solid var(--border,#e3e6ee);border-radius:14px;padding:11px 12px;margin-bottom:8px;display:flex;align-items:center;gap:10px}' +
    '#mapp .cd .mm{flex:1;min-width:0}#mapp .cd .n{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#mapp .cd .d{font-size:12px;color:var(--text3,#7a8098);margin-top:1px}' +
    '#mapp .cd .a{font-size:15px;font-weight:700;white-space:nowrap;text-align:right}' +
    '#mapp .bt{font-size:13px;font-weight:700;border:0;border-radius:999px;padding:9px 14px;background:#4a7aed;color:#fff;white-space:nowrap}#mapp .bt.g{background:#16a34a}#mapp .bt.l{background:var(--bg3,#eef0f4);color:var(--text2,#4a5068)}' +
    '#mapp .tg{font-size:11px;font-weight:700;padding:1px 8px;border-radius:999px;display:inline-block}#mapp .tg.r{color:#dc2626;background:#fee2e2}#mapp .tg.o{color:#b45309;background:#fef3c7}#mapp .tg.g{color:#15803d;background:#dcfce7}#mapp .tg.b{color:#4a7aed;background:#eef2ff}' +
    '#mapp .pl{display:flex;gap:6px;flex-wrap:wrap;margin:2px 0 10px}#mapp .pl::-webkit-scrollbar{display:none}' +
    '#mapp .pl button{flex:0 0 auto;font-size:13px;padding:7px 14px;border-radius:999px;border:1px solid var(--border,#e3e6ee);background:var(--bg2,#fff);color:var(--text2,#4a5068);font-family:inherit}#mapp .pl button.on{background:#4a7aed;color:#fff;border-color:#4a7aed;font-weight:700}' +
    '#mapp .nv{position:absolute;left:0;right:0;bottom:0;display:flex;background:var(--bg2,#fff);border-top:1px solid var(--border,#e3e6ee);padding:6px 0 calc(8px + env(safe-area-inset-bottom))}' +
    '#mapp .nv button{flex:1;border:0;background:none;font-size:11px;color:var(--text3,#7a8098);font-family:inherit;padding:2px 0}#mapp .nv button i{display:block;font-size:19px;margin-bottom:2px}#mapp .nv button.on{color:#4a7aed;font-weight:700}' +
    '#mapp .fab{position:absolute;right:16px;bottom:calc(76px + env(safe-area-inset-bottom));width:54px;height:54px;border-radius:50%;background:#4a7aed;color:#fff;border:0;font-size:26px;box-shadow:0 6px 16px rgba(74,122,237,.45)}' +
    '#mapp .pg{display:flex;gap:2px;margin-top:7px}#mapp .pg i{flex:1;height:6px;border-radius:3px;background:var(--border,#e3e6ee)}#mapp .pg i.p{background:#4a7aed}#mapp .pg i.n{background:#d97706}' +
    '#mapp .cal{display:grid;grid-template-columns:repeat(7,1fr);gap:3px;background:var(--bg2,#fff);border:1px solid var(--border,#e3e6ee);border-radius:14px;padding:8px}' +
    '#mapp .cal button{aspect-ratio:1;border:0;background:none;border-radius:10px;font-size:13px;color:inherit;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:inherit;padding:0}' +
    '#mapp .cal .h{font-size:11px;color:var(--text3,#7a8098);text-align:center;padding-bottom:2px}#mapp .cal .we{color:#dc2626}#mapp .cal .td{background:#4a7aed;color:#fff;font-weight:700}#mapp .cal .sl{outline:2px solid #4a7aed}#mapp .cal .ot{opacity:.3}' +
    '#mapp .dt{display:flex;gap:2px;margin-top:2px;height:5px}#mapp .dt i{width:5px;height:5px;border-radius:50%;background:#d97706}#mapp .dt i.r{background:#dc2626}#mapp .dt i.g{background:#16a34a}#mapp .dt i.k{background:#9aa0b0}' +
    '#mapp .mo{background:var(--bg2,#fff);border:1px solid var(--border,#e3e6ee);border-radius:14px;padding:10px 12px;margin-bottom:7px}#mapp .mo.cur{border:2px solid #4a7aed;box-shadow:0 0 0 3px rgba(74,122,237,.15)}' +
    '#mapp .mo .h{display:flex;align-items:center;gap:8px;font-size:14px}#mapp .mo .h b{width:44px}#mapp .mo .h .a{margin-left:auto;font-weight:700}' +
    '#mapp .br{height:5px;border-radius:4px;background:var(--bg3,#eef0f4);margin-top:6px;overflow:hidden}#mapp .br i{display:block;height:5px;background:#4a7aed}#mapp .mo.hi .br i{background:#dc2626}' +
    '#mapp .ct{display:flex;justify-content:space-between;font-size:13px;padding:7px 0 2px;border-top:1px solid var(--border,#e3e6ee);margin-top:7px;font-weight:600}' +
    '#mapp .it{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:var(--text2,#4a5068);padding:3px 0 3px 10px}#mapp .it span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#mapp .sm{display:flex;background:var(--bg2,#fff);border:1px solid var(--border,#e3e6ee);border-radius:14px;margin-bottom:10px}#mapp .sm div{flex:1;padding:9px 11px;font-size:11px;color:var(--text3,#7a8098)}#mapp .sm b{display:block;font-size:15px;color:var(--text,#1a1d27)}' +
    '#mapp .tdy{display:flex;align-items:center;gap:8px;margin:12px 0 4px;color:#4a7aed;font-size:12px;font-weight:700}#mapp .tdy:before,#mapp .tdy:after{content:"";flex:1;height:2px;background:#4a7aed;opacity:.35;border-radius:2px}#mapp .cal .dt i.tk{background:#4a7aed;border-radius:2px}#mapp .cal button.td .dt i,#mapp .cal button.sl .dt i{box-shadow:0 0 0 1.5px #fff}#mapp .cal button.td .dt i.tk{background:#fff}#mapp .em{text-align:center;color:var(--text3,#7a8098);font-size:13px;padding:24px 8px}' +
    '#msheet{position:fixed;inset:0;z-index:2100;background:rgba(0,0,0,.4);display:flex;align-items:flex-end}#msheet>div{background:var(--bg2,#fff);color:var(--text,#1a1d27);width:100%;max-height:88dvh;overflow-y:auto;border-radius:20px 20px 0 0;padding:10px 16px calc(16px + env(safe-area-inset-bottom));font-family:"Noto Sans Thai",system-ui,sans-serif}' +
    '#msheet .hd{width:40px;height:4px;border-radius:4px;background:var(--border,#e3e6ee);margin:0 auto 12px}#msheet h3{margin:0 0 4px;font-size:17px}#msheet .f{font-size:12px;color:var(--text3,#7a8098);margin:12px 0 4px}' +
    '#msheet input,#msheet select{width:100%;font-size:16px;padding:11px 12px;border:1px solid var(--border,#e3e6ee);border-radius:12px;background:var(--bg,#f5f6f8);color:inherit;font-family:inherit}' +
    '#msheet .two{display:flex;gap:10px;margin-top:18px}#msheet .two button{flex:1;font-size:15px;font-weight:700;border:0;border-radius:14px;padding:13px;font-family:inherit}#msheet .ok{background:#4a7aed;color:#fff}#msheet .no{background:var(--bg3,#eef0f4);color:var(--text2,#4a5068)}' +
    '#msheet .row{display:flex;justify-content:space-between;gap:8px;font-size:13px;padding:8px 0;border-top:1px solid var(--border,#e3e6ee)}#msheet .dn{color:var(--text3,#7a8098)}#msheet .cu{font-weight:700;color:#d97706}' +
    '#msheet .menu button{display:flex;align-items:center;gap:12px;width:100%;text-align:left;font-size:15px;padding:14px 4px;border:0;border-top:1px solid var(--border,#e3e6ee);background:none;color:inherit;font-family:inherit}' +
    'body.m-on .main,body.m-on .nav,body.m-on #m-menu,body.m-on #m-subbar{visibility:hidden}#mfull{position:fixed;right:10px;bottom:76px;z-index:1500;font-size:12px;padding:8px 12px;border-radius:999px;border:0;background:#4a7aed;color:#fff;box-shadow:0 4px 12px rgba(0,0,0,.2)}' +
    '#pp-ov,#todo-done-ov,#vf-ov,[style*="z-index:10"]{z-index:2200!important}';
  // ---------- sheet (bottom popup) ----------
  function sheet(html, onOk, okTxt) { close(); var o = document.createElement('div'); o.id = 'msheet';
    o.innerHTML = '<div><div class="hd"></div>' + html + (onOk ? '<div class="two"><button class="no">Cancel</button><button class="ok">' + (okTxt || '✓ Save') + '</button></div>' : '') + '</div>';
    document.body.appendChild(o); o.addEventListener('click', function (e) { if (e.target === o || e.target.classList.contains('no')) close(); });
    var k = o.querySelector('.ok'); if (k) k.onclick = function () { if (onOk(o) !== false) close(); }; return o; }
  function close() { var o = document.getElementById('msheet'); if (o) o.remove(); }
  // ---------- data ----------
  function balTotal() { return (D.accounts || []).filter(function (a) { return a && !a.deleted && !a.closed && a.type !== 'loan' && (a.currency || 'THB') === 'THB'; }).reduce(function (s, a) { return s + (+a.balance || 0); }, 0); }
  function dueList() { var t = T(), f = new Date(t.getFullYear(), t.getMonth() - 2, 1), to = new Date(t.getFullYear(), t.getMonth() + 1, t.getDate() + 14);
    return occ(f, to).filter(function (o) { return !o.paid && o.due && !((o.auto_pay || o.auto || o.auto_receive) && o.kind !== 'Card Statement' && days(o.due) < 0); })
      .sort(function (a, b) { return asD(a.due) - asD(b.due); }); }
  function periodEnd() { try { var c = (D.period_cutoffs || []).map(function (x) { return typeof x === 'string' ? x : x && (x.date || x.end || x.cutoff || x.to || ''); }).filter(function (x) { return /^\d{4}-\d{2}-\d{2}/.test(x); }).map(function (x) { return x.slice(0, 10); }).sort(); var t = iso(T()); var nx = c.find(function (x) { return x > t; }); if (nx) { var dd = asD(nx); if (dd && !isNaN(dd)) return dd; } } catch (e) { }
    var t = T(), pd = +((D.profile || {}).payday) || 25; var e = new Date(t.getFullYear(), t.getMonth(), pd); if (e <= t) e = new Date(t.getFullYear(), t.getMonth() + 1, pd); return e; }
  function whenTag(o) { var n = days(o.due); if (n < 0) return '<span class="tg r">Overdue ' + (-n) + ' d</span>'; if (n === 0) return '<span class="tg r">Today</span>'; if (n <= 7) return '<span class="tg o">in ' + n + ' d</span>'; return '<span class="tg b">' + dshort(o.due) + '</span>'; }
  function billCard(o) { var inc = isInc(o), k = S._ol.push(o) - 1;
    var sub = (o.kind === 'Card Statement' ? '💳 ' : '') + (o.card && o.kind !== 'Card Statement' ? '💳 ' + E(cardName(o.card)) + ' · ' : '') + dshort(o.due) + (o.info ? ' · ' + E(String(o.info).replace(/[()]/g, '')) : '');
    var rem = (window.cmPartialFor && cmPartialFor(o.key)) || null, amt = rem ? rem.remaining : o.amount;
    return '<div class="cd"><div class="mm"><div class="n">' + E(o.name) + '</div><div class="d">' + whenTag(o) + ' ' + sub + (rem ? ' · <span class="tg o">Partly paid</span>' : '') + '</div></div>' +
      '<div class="a"' + (inc ? ' style="color:#16a34a"' : '') + '>' + (inc ? '+' : '') + B(amt) + '</div><button class="bt' + (inc ? ' g' : '') + '" data-pay="' + k + '">' + (inc ? 'Receive' : 'Pay') + '</button></div>'; }
  function pay(o) { try { var a = [o.key, o.amount, iso(o.due), o.type || '', o.card || '', !!o.auto_pay, o.utility || o.util_utility || '', o.period || o.util_period || '', o._cardPeriod || ''];
      if (typeof billPayFromCal === 'function') billPayFromCal.apply(null, a); else markRowPaid.apply(null, a);
      var n = 0, iv = setInterval(function () { var open = document.getElementById('pp-ov'); if (open && ++n < 3000) return; clearInterval(iv); setTimeout(render, 300); }, 200); } catch (e) { alert('Cannot pay: ' + (e.message || e)); } }
  // ---------- screens ----------
  // v13: To-Do occurrences (recurring too) — same source as desktop calendar
  function tdOcc(from, to) { var F = iso(from), Tt = iso(to), out = []; (D.todos || []).forEach(function (t) { if (!t || t.done || t.deleted) return;
      var L = []; try { L = typeof _todoOccInRange === 'function' ? _todoOccInRange(t, F, Tt) : (t.due_date && t.due_date >= F && t.due_date <= Tt ? [t.due_date] : []); } catch (e) { L = []; }
      var can = Array.isArray(t.cancelled_occ) ? t.cancelled_occ : [];
      L.forEach(function (d) { if (can.indexOf(d) >= 0) return; var o = t.occ_over && t.occ_over[d]; if (o && o.moved_to) return; out.push({ t: t, d: d, tm: o && o.due_time != null ? o.due_time : t.due_time || '', ti: o && o.title || t.title }); });
      if (t.occ_over) Object.keys(t.occ_over).forEach(function (k) { var m = t.occ_over[k].moved_to; if (m && m >= F && m <= Tt) out.push({ t: t, d: m, src: k, tm: t.occ_over[k].due_time != null ? t.occ_over[k].due_time : t.due_time || '', ti: t.occ_over[k].title || t.title }); }); });
    var ti = iso(T()); if (ti >= F && ti <= Tt) (D.todos || []).forEach(function (t) { if (!t || t.done || t.deleted) return; if (t.deadline_mode === 'asap' || (!t.due_date && !t.recur)) out.push({ t: t, d: ti, asap: 1, tm: '', ti: t.title }); });
    return out.sort(function (a, b) { return ((b.asap ? 1 : 0) - (a.asap ? 1 : 0)) || (a.d + a.tm).localeCompare(b.d + b.tm); }); }
  function tdCard(x) { var od = !x.asap && x.d < iso(T()), when = x.asap ? '<span class="tg r">ASAP</span>' : od ? '<span class="tg r">Overdue ' + dshort(x.d) + '</span>' : '<span class="tg b">' + (x.tm ? '⏰ ' + E(x.tm) : 'Today') + '</span>';
    return '<div class="cd"><div class="mm"><div class="n">' + (x.t.category ? '<span style="color:var(--text3,#7a8098);font-weight:400">[' + E(x.t.category) + ']</span> ' : '') + E(x.ti) + '</div><div class="d">' + when + ' <span style="color:#b45309">⏳ Pending</span></div></div><button data-done="' + E(x.t.id) + '" style="border:1.5px solid #16a34a;background:transparent;color:#16a34a;border-radius:999px;padding:6px 12px;font-weight:600;font-size:12px;white-space:nowrap">○ Done</button></div>'; }
  function home() { var t = T(), L = dueList(), pe = periodEnd(), bal = balTotal();
    var need = L.filter(function (o) { return !isInc(o) && asD(o.due) <= pe; }).reduce(function (s, o) { return s + (+o.amount || 0); }, 0);
    var get = L.filter(function (o) { return isInc(o) && asD(o.due) <= pe; }).reduce(function (s, o) { return s + (+o.amount || 0); }, 0);
    var top = L.filter(function (o) { return days(o.due) <= 7; }).slice(0, 8);
    var td = tdOcc(new Date(t.getFullYear() - 1, t.getMonth(), t.getDate()), t).filter(function (x) { return x.asap || x.d === iso(t) || x.d === x.t.due_date; });
    return '<div class="hero"><small>Cash in accounts today</small><div class="v">' + B(bal) + '</div><div class="s"><span>To pay until ' + dshort(pe) + ' −' + B(need) + (get ? ' · receive +' + B(get) : '') + '</span><span>Left ' + B(bal - need + get) + '</span></div></div>' +
      '<div class="sec">Pay / receive (7 days) <a data-go="bills">See all</a></div>' + (top.length ? top.map(billCard).join('') : '<div class="em">No bills in the next 7 days 🎉</div>') +
      '<div class="sec">Today\'s tasks (' + td.length + ') <a data-full="todos">To-Do</a></div>' + (td.length ? td.map(tdCard).join('') : '<div class="em">No tasks today 🎉</div>'); }
  function insts() { var t = T(), out = [];
    (D.installments || []).forEach(function (x) { if (!x || !x.name || x.status === 'Finished') return;
      var n = parseInt(x.periods, 10) || 1, per = +x.per_period || (+x.total || 0) / n, d0 = +x.billing_day || +x.start_day || 1, done = 0, curI = -1, R = [];
      for (var k = 0; k < n; k++) { var m = new Date(+x.start_year, (+x.start_month || 1) - 1 + k, 1), d = new Date(m.getFullYear(), m.getMonth(), Math.min(d0, new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate()));
        R.push(d); }
      // v2 (Dec 11 2026): "จ่ายแล้ว" = its card statement is PAID, not just "cut". Source 1: paid records I|name|kofn in D.bill_payments.
      // Source 2 (no records): a period cut before the 1st of LAST month has surely been paid; last month's cut = this month's bill (orange).
      var bp = D.bill_payments || {}, pre = 'I|' + x.name + '|', hi = 0;
      Object.keys(bp).forEach(function (q) { if (q.indexOf(pre) !== 0 || !bp[q] || !bp[q].paid) return; var mm = /\|(\d+)of(\d+)/.exec(q.split('::')[0]); if (mm && +mm[1] > hi) hi = +mm[1]; });
      var lim = new Date(t.getFullYear(), t.getMonth() - 1, 1), fb = R.filter(function (d) { return d < lim; }).length;
      done = Math.min(n, Math.max(hi, fb));
      curI = done < n && R[done] <= new Date(t.getFullYear(), t.getMonth() + 1, 0) ? done : -1;
      if (x.status === 'Planned') done = 0;
      out.push({ x: x, n: n, per: per, done: done, cur: curI, R: R, left: Math.max(0, (+x.total || per * n) - per * done) }); });
    return out.filter(function (z) { return z.done < z.n || z.x.status === 'Planned'; }); }
  function bills() { var h = '<div class="pl">' + [['due', 'To pay'], ['inst', 'Installments'], ['card', 'By card']].map(function (p) { return '<button data-bill="' + p[0] + '" class="' + (S.bill === p[0] ? 'on' : '') + '">' + p[1] + '</button>'; }).join('') + '</div>';
    if (S.bill === 'due') { var L = dueList(), g = { late: [], wk: [], later: [] };
      L.forEach(function (o) { var n = days(o.due); (n < 0 ? g.late : n <= 7 ? g.wk : g.later).push(o); });
      return h + (g.late.length ? '<div class="sec">Overdue</div>' + g.late.map(billCard).join('') : '') + '<div class="tdy"><span>● Today ' + T().getDate() + ' ' + TH[T().getMonth()] + '</span></div>' + (g.wk.length ? '<div class="sec">Next 7 days</div>' + g.wk.map(billCard).join('') : '') +
        (g.later.length ? '<div class="sec">Later</div>' + g.later.map(billCard).join('') : '') + (L.length ? '' : '<div class="em">No bills due 🎉</div>'); }
    var I = insts(); S._il = I;
    if (S.bill === 'inst') { var tot = I.reduce(function (s, z) { return s + z.left; }, 0), mo = I.filter(function (z) { return z.cur >= 0 && z.x.status !== 'Planned'; }).reduce(function (s, z) { return s + z.per; }, 0);
      return h + '<div class="hero"><small>Installments left (total)</small><div class="v">' + B(tot) + '</div><div class="s"><span>Per month now ' + B(mo) + '</span><span>' + I.length + ' items</span></div></div>' +
        (I.length ? I.map(function (z, i) { var x = z.x, pl = x.status === 'Planned';
          return '<div class="cd" data-inst="' + i + '" style="display:block"><div style="display:flex;gap:8px;align-items:baseline"><div class="n" style="flex:1;min-width:0;font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + E(x.name) + '</div><div class="a">' + B(z.per) + '</div></div>' +
            '<div class="d" style="display:flex;justify-content:space-between;font-size:12px;color:var(--text3,#7a8098)"><span>' + E(cardName(x.card)) + ' · ' + (pl ? '<span class="tg b">⏳ Planned</span>' : 'Period ' + Math.min(z.done + 1, z.n) + '/' + z.n + (z.cur >= 0 ? ' · charged ' + dshort(z.R[z.cur]) : '')) + '</span><span>' + (z.cur === z.n - 1 && !pl ? '<span class="tg g">Last period</span>' : 'Left ' + B(z.left)) + '</span></div>' +
            '<div class="pg">' + z.R.map(function (d, k) { return '<i class="' + (k < z.done ? 'p' : k === z.cur && !pl ? 'n' : '') + '"></i>'; }).join('') + '</div></div>'; }).join('') : '<div class="em">No installments</div>'); }
    var byC = {}; I.forEach(function (z) { if (z.x.status === 'Planned') return; var c = cardName(z.x.card) || '—'; byC[c] = byC[c] || { n: 0, m: 0, l: 0 }; byC[c].n++; byC[c].m += z.cur >= 0 ? z.per : 0; byC[c].l += z.left; });
    var M = []; for (var k = 0; k < 6; k++) { var m = new Date(T().getFullYear(), T().getMonth() + k, 1), s = 0; I.forEach(function (z) { if (z.x.status === 'Planned') return; z.R.forEach(function (d) { if (d.getFullYear() === m.getFullYear() && d.getMonth() === m.getMonth()) s += z.per; }); }); M.push([TH[m.getMonth()], s]); }
    var mx = Math.max.apply(null, M.map(function (x) { return x[1]; }).concat([1]));
    return h + '<div class="sec">Installments, next 6 months</div><div class="mo">' + M.map(function (x) { return '<div style="display:flex;align-items:center;gap:8px;font-size:12px;margin:5px 0"><span style="width:40px;color:var(--text3,#7a8098)">' + x[0] + '</span><span class="br" style="flex:1;margin:0;height:9px"><i style="width:' + (x[1] / mx * 100) + '%;height:9px"></i></span><b style="width:70px;text-align:right">' + B(x[1]) + '</b></div>'; }).join('') + '</div>' +
      '<div class="sec">By card (this month)</div>' + Object.keys(byC).sort(function (a, b) { return byC[b].m - byC[a].m; }).map(function (c) { var v = byC[c];
        return '<div class="cd"><div class="mm"><div class="n">💳 ' + E(c) + '</div><div class="d">' + v.n + ' items · left ' + B(v.l) + '</div></div><div class="a">' + B(v.m) + '</div></div>'; }).join(''); }
  function instSheet(i) { var z = (S._il || [])[i]; if (!z) return; var x = z.x, nt = (D.inst_notes || {})[x.name];
    sheet('<h3>' + E(x.name) + '</h3><div style="font-size:12px;color:var(--text3,#7a8098)">' + E(cardName(x.card)) + ' · start ' + dshort(z.R[0]) + ' ' + z.R[0].getFullYear() + '</div>' +
      '<div class="sm" style="margin-top:10px"><div>Total<b>' + B(+x.total || z.per * z.n) + '</b></div><div>Per period<b>' + F(z.per, 2) + '</b></div><div>Left<b style="color:#dc2626">' + B(z.left) + '</b></div></div>' +
      z.R.map(function (d, k) { var c = k < z.done ? 'dn' : k === z.cur && x.status !== 'Planned' ? 'cu' : '';
        return '<div class="row ' + c + '"><span>' + (k < z.done ? '✓' : k === z.cur ? '●' : '') + ' ' + (k + 1) + '/' + z.n + ' · ' + dshort(d) + ' ' + String(d.getFullYear()).slice(2) + '</span><span>' + F(z.per, 2) + '</span></div>'; }).join('') +
      (nt ? '<div style="font-size:12px;color:var(--text3,#7a8098);margin-top:10px">📝 ' + E(nt) + '</div>' : '')); }
  function cal() { var h = '<div class="pl">' + [['month', 'Month'], ['year', 'Year']].map(function (p) { return '<button data-cal="' + p[0] + '" class="' + (S.cal === p[0] ? 'on' : '') + '">' + p[1] + '</button>'; }).join('') + '</div>';
    if (S.cal === 'month') { var b = S.ym || new Date(T().getFullYear(), T().getMonth(), 1), f = new Date(b.getFullYear(), b.getMonth(), 1), l = new Date(b.getFullYear(), b.getMonth() + 1, 0);
      var O = occ(f, l), by = {}; O.forEach(function (o) { var k = iso(o.due); (by[k] = by[k] || []).push(o); }); var TD = tdOcc(f, l), tby = {}; TD.forEach(function (x) { (tby[x.d] = tby[x.d] || []).push(x); });
      var hol = function (d) { try { return typeof holidayOn === 'function' && holidayOn(iso(d)); } catch (e) { return false; } };
      var st = (f.getDay() + 6) % 7, g = '<div class="cal">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(function (x, i) { return '<div class="h' + (i > 4 ? ' we' : '') + '">' + x + '</div>'; }).join('');
      for (var i = 0; i < st; i++) g += '<span></span>';
      for (var d = 1; d <= l.getDate(); d++) { var dt = new Date(b.getFullYear(), b.getMonth(), d), k = iso(dt), L = by[k] || [], we = dt.getDay() === 0 || dt.getDay() === 6 || hol(dt);
        var dots = L.slice(0, 3).map(function (o) { return '<i class="' + (o.paid ? 'k' : isInc(o) ? 'g' : days(o.due) < 0 ? 'r' : '') + '"></i>'; }).join(''); if ((tby[k] || []).length) dots += '<i class="tk"></i>';
        g += '<button data-day="' + k + '" class="' + (k === iso(T()) ? 'td ' : '') + (k === S.selDay ? 'sl ' : '') + (we ? 'we' : '') + '">' + d + '<span class="dt">' + dots + '</span></button>'; }
      g += '</div>'; var sd = S.selDay || iso(T()), SL = (by[sd] || []);
      return '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><button class="ib" data-mon="-1">‹</button><b style="flex:1;text-align:center;font-size:16px">' + TF[b.getMonth()] + ' ' + b.getFullYear() + '</b><button class="ib" data-mon="1">›</button></div>' + h + g +
        '<div class="sec">' + (sd === iso(T()) ? '● Today · ' : '') + dshort(sd) + '<span style="display:flex;gap:6px"><a data-add="task" data-addd="' + sd + '">+ Task</a><a data-add="bill" data-addd="' + sd + '">+ Bill</a></span></div>' + ((tby[sd] || []).length ? '<div class="d" style="margin:2px 0 4px;font-weight:700">☑ To-Do (' + tby[sd].length + ')</div>' + tby[sd].map(tdCard).join('') + (SL.length ? '<div class="d" style="margin:8px 0 4px;font-weight:700">🧾 Bills (' + SL.length + ')</div>' : '') : '') + (SL.length ? SL.map(function (o) { return o.paid ? '<div class="cd" style="opacity:.6"><div class="mm"><div class="n">' + E(o.name) + '</div><div class="d"><span class="tg g">✓ Paid</span></div></div><div class="a">' + B(o.amount) + '</div></div>' : billCard(o); }).join('') : ((tby[sd] || []).length ? '' : '<div class="em">No items</div>')); }
    var y = S.yr, O2 = occ(new Date(y, 0, 1), new Date(y, 11, 31)), M = []; for (var m = 0; m < 12; m++) M.push({ out: 0, inc: 0, n: 0, cat: {} });
    O2.forEach(function (o) { var d = asD(o.due); if (!d || d.getFullYear() !== y) return; var r = M[d.getMonth()], a = +o.amount || 0; r.n++;
      if (isInc(o)) { r.inc += a; return; } r.out += a; var c = o.kind === 'Card Statement' ? '💳 Credit cards' : catName(o.type); (r.cat[c] = r.cat[c] || { s: 0, L: [] }).s += a; r.cat[c].L.push(o); });
    var mode = S.ymode || 'out', val = function (r) { return mode === 'inc' ? r.inc : mode === 'net' ? r.inc - r.out : r.out; };
    var vs = M.map(val), mx = Math.max.apply(null, vs.map(Math.abs).concat([1])), tot = vs.reduce(function (s, v) { return s + v; }, 0), hiI = vs.indexOf(Math.max.apply(null, vs));
    return '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><button class="ib" data-yr="-1">‹</button><b style="flex:1;text-align:center;font-size:16px">Year ' + y + '</b><button class="ib" data-yr="1">›</button></div>' + h +
      '<div class="pl">' + [['out', 'Out'], ['inc', 'In'], ['net', 'Net']].map(function (p) { return '<button data-ym="' + p[0] + '" class="' + (mode === p[0] ? 'on' : '') + '">' + p[1] + '</button>'; }).join('') + '</div>' +
      '<div class="sm"><div>' + (mode === 'inc' ? 'In' : mode === 'net' ? 'Net' : 'Out') + ' — year<b>' + B(tot) + '</b></div><div>Avg/month<b>' + B(tot / 12) + '</b></div><div>Highest<b style="color:#dc2626">' + TH[hiI] + '</b></div></div>' +
      M.map(function (r, i) { var v = vs[i], op = S.open['m' + i], cur = y === T().getFullYear() && i === T().getMonth();
        var cats = op && mode !== 'inc' ? Object.keys(r.cat).sort(function (a, b) { return r.cat[b].s - r.cat[a].s; }).map(function (c) { var C = r.cat[c];
          return '<div class="ct"><span>' + E(c) + '</span><span>' + B(C.s) + '</span></div>' + C.L.sort(function (a, b) { return b.amount - a.amount; }).slice(0, 8).map(function (o) {
            return '<div class="it"' + (o.paid ? ' style="text-decoration:line-through;opacity:.6"' : '') + '><span>' + E(o.name) + ' · ' + dshort(o.due) + '</span><span>' + B(o.amount) + '</span></div>'; }).join('') + (C.L.length > 8 ? '<div class="it"><span>+ ' + (C.L.length - 8) + ' more</span><span></span></div>' : ''); }).join('') : '';
        return '<div class="mo' + (i === hiI && mode === 'out' ? ' hi' : '') + (cur ? ' cur' : '') + '" data-mo="' + i + '"><div class="h"><b>' + TH[i] + '</b><span style="font-size:11px;color:var(--text3,#7a8098)">' + (op ? '▼ ' : '') + r.n + ' items</span>' + (cur ? '<span class="tg b">● Today ' + T().getDate() + ' ' + TH[i] + '</span>' : '') + '<span class="a"' + (v < 0 ? ' style="color:#dc2626"' : '') + '>' + B(v) + '</span></div><div class="br"><i style="width:' + (Math.abs(v) / mx * 100) + '%"></i></div>' + cats + '</div>'; }).join(''); }
  function accts() { var A = (D.accounts || []).filter(function (a) { return a && !a.deleted && !a.closed && a.type !== 'loan'; });
    // v4: bank filter pills + collapse pockets (tap account row to expand); state remembered
    var bks = []; A.forEach(function (a) { var b = bankName(a.bank) || 'Other'; if (bks.indexOf(b) < 0) bks.push(b); }); bks.sort();
    var fb = localStorage.getItem('m_bank') || '', op = {}; try { op = JSON.parse(localStorage.getItem('m_acc_open') || '{}'); } catch (e) { }
    var V = A.filter(function (a) { return !fb || (bankName(a.bank) || 'Other') === fb; }), sub = V.reduce(function (s, a) { return s + ((a.currency || 'THB') === 'THB' ? (+a.balance || 0) : 0); }, 0);
    return '<div class="hero" style="background:#1a1d27"><small>' + (fb ? E(fb) : 'All accounts') + ' (THB)</small><div class="v">' + B(fb ? sub : balTotal()) + '</div></div>' +
      '<div class="pl"><button data-bank="" class="' + (fb ? '' : 'on') + '">All</button>' + bks.map(function (b) { return '<button data-bank="' + E(b) + '" class="' + (fb === b ? 'on' : '') + '">' + E(b) + '</button>'; }).join('') + '</div>' +
      V.map(function (a) { var P = a.pockets || [], cur = a.currency && a.currency !== 'THB' ? a.currency + ' ' : '฿', o = !!op[a.id];
        return '<div class="cd"' + (P.length ? ' data-acc="' + E(a.id) + '"' : '') + '><div class="mm"><div class="n">' + (P.length ? (o ? '▾ ' : '▸ ') : '') + E((bankName(a.bank) ? bankName(a.bank) + ' · ' : '') + a.name) + '</div><div class="d">' + (P.length ? P.length + ' pockets · ' : '') + 'Updated ' + dshort(a.balance_date) + '</div></div><div class="a">' + cur + F(a.balance) + '</div>' +
          (P.length ? '' : '<button class="ib" data-ed="' + E(a.id) + '|">✏️</button>') + '</div>' +
          (o ? P.map(function (p) { return '<div class="cd" style="margin-left:16px;background:var(--bg,#f5f6f8)"><div class="mm"><div class="n" style="font-weight:400">› ' + E(p.name) + '</div></div><div class="a" style="font-size:14px">' + B(p.balance) + '</div><button class="ib" data-ed="' + E(a.id) + '|' + E(p.id) + '">✏️</button></div>'; }).join('') : ''); }).join(''); }

  // ---------- 🛡️ Insurance (v8) — data from IPF via ui-inspay.js (window.IPF) ----------
  function insRows() { if (!window.IPF) return null; var sh = Array.isArray(D.inspay_show) ? D.inspay_show : null, t = T();
    return IPF.all().filter(function (b) { return !sh || sh.indexOf(b.main.uid) >= 0; }).map(function (b) { var x = b.main, M = IPF.MODE[x.mode] || IPF.MODE.y, per = IPF.prem(b), yr = per * (M[1] ? 12 / M[1] : 1);
      var P = x.pay || [], pdK = {}; P.forEach(function (p) { pdK[p.due] = 1; }); var du = IPF.dues(x), un = du.filter(function (d) { return !pdK[iso(d)]; });
      var nx = un.find(function (d) { return d >= new Date(t.getFullYear() - 1, t.getMonth(), t.getDate()); }) || null, dd = nx ? days(iso(nx)) : null;
      var st = asD(x.date), pyN = x.py || +((/(\d+)\s*pay/i.exec(x.name || '') || [])[1]) || 0, yrsPaid = 0; if (st) { var ys = {}; P.forEach(function (p) { ys[String(p.due).slice(0, 4)] = 1; }); yrsPaid = Object.keys(ys).length; }
      var sv = Array.isArray(x.sv) ? x.sv : [], cv = yrsPaid && sv[yrsPaid - 1] != null && sv[yrsPaid - 1] !== '' ? +sv[yrsPaid - 1] : null, nv = sv[yrsPaid] != null && sv[yrsPaid] !== '' ? +sv[yrsPaid] : null;
      var paidY = P.filter(function (p) { return String(p.d || p.due).slice(0, 4) === String(t.getFullYear()); }).reduce(function (s, p) { return s + (+p.amt || 0); }, 0);
      var dueY = un.filter(function (d) { return d.getFullYear() === t.getFullYear(); }).length * per;
      var stt = !nx ? 'done' : dd < 0 ? 'late' : dd <= 60 ? 'soon' : 'ok';
      return { b: b, x: x, per: per, yr: yr, mode: M[0], nx: nx, dd: dd, st: stt, pyN: pyN, yp: yrsPaid, cv: cv, nv: nv, paidY: paidY, dueY: dueY, ap: IPF.apOf && IPF.apOf(x.uid), kind: /health|สุขภาพ|ค่ารักษา|cancer|มะเร็ง/i.test(x.name || '') ? 'h' : 'l' }; }).concat(carRows()); }
  function carRows() { var o = []; (D.vehicles || []).forEach(function (v) { if (!v || v.sold || v.deleted) return; var P = (v.insurance || []).slice().sort(function (a, b) { return String(b.end || '').localeCompare(String(a.end || '')); }), seen = {};
      P.forEach(function (p) { var k = p.kind || ''; if (seen[k]) return; seen[k] = 1; var dd = p.end ? days(p.end) : null, ty = T().getFullYear(), prm = +p.premium || 0;
        o.push({ car: 1, v: v, p: p, b: { cust: { id: '', name: v.name || v.plate || 'Car' }, riders: [] }, x: { uid: 'car:' + v.id + ':' + p.id, name: (p.kind || 'Car insurance') + ' – ' + (v.name || v.plate || ''), no: p.policy_no, date: p.start }, per: prm, yr: prm, mode: p.inst ? 'Inst.' : 'Year', nx: p.end ? asD(p.end) : null, dd: dd, st: dd == null ? 'ok' : dd < 0 ? 'late' : dd <= 60 ? 'soon' : 'ok', pyN: 0, yp: 0, cv: null, nv: null, paidY: p.start && String(p.start).slice(0, 4) == ty ? prm : 0, dueY: 0, ap: null, kind: 'c' }); }); }); return o; }
  function insPay(r) { var a = r.ap; if (r.car) { var p = r.p; return p.card_id ? '💳 ' + cardName(p.card_id) : p.inst ? '💳 Inst. · ' + p.inst : ''; } if (!a) return ''; var c = a.card || (a.card_id ? cardName(a.card_id) : ''); return (c ? '💳 ' + c : a.yearly ? '💵 Cash/Direct' : '🤖 Autopay') + (a.dm ? ' · ' + (a.yearly ? '' : 'charged ') + a.dm : '') + (a.yearly ? ' · 🔗 Recurring' : ''); }
  function insTag(r) { return r.st === 'late' ? '<span class="tg r">' + (r.car ? 'Expired' : 'Overdue ' + (-r.dd) + ' d') + '</span>' : r.st === 'soon' ? '<span class="tg o">' + (r.car ? 'Expires in ' : 'in ') + r.dd + ' d</span>' : r.st === 'done' ? '<span class="tg g">✓ Completed</span>' : (r.car ? '<span class="tg g">✓ Covered</span>' : '<span class="tg g">✓ Paid</span>'); }
  function ins() { var R = insRows(); if (!R) return '<div class="em">⚠️ ui-inspay.js must be loaded</div>';
    if (!R.length) return '<div class="em">' + (IPF.S.busy ? '⏳ Loading from IPF…' : IPF.S.err ? '⚠️ ' + E(IPF.S.err) : 'No policies yet (choose in Insurance Payments)') + '</div>';
    var f = localStorage.getItem('m_insf') || '', ppl = []; R.forEach(function (r) { var n = r.b.cust.name || ''; if (ppl.indexOf(n) < 0) ppl.push(n); });
    var V = R.filter(function (r) { return !f || (f === 'soon' ? r.st === 'soon' || r.st === 'late' : f === 'late' ? r.st === 'late' : f === 'h' || f === 'l' || f === 'c' ? r.kind === f : r.b.cust.name === f.slice(2)); });
    V.sort(function (a, b) { return (a.nx ? a.nx.getTime() : 9e15) - (b.nx ? b.nx.getTime() : 9e15); });
    var tot = R.reduce(function (s, r) { return s + r.yr; }, 0), pY = R.reduce(function (s, r) { return s + r.paidY; }, 0), dY = R.reduce(function (s, r) { return s + r.dueY; }, 0), nx = R.filter(function (r) { return r.nx && !r.car; }).sort(function (a, b) { return a.nx - b.nx; })[0];
    var pill = function (k, t) { return '<button data-insf="' + E(k) + '" class="' + (f === k ? 'on' : '') + '">' + t + '</button>'; };
    return '<div class="hero" style="background:#1a1d27"><small>Premiums per year · ' + R.length + ' policies</small><div class="v">' + B(tot) + '</div>' +
      '<div style="display:flex;gap:8px;margin-top:8px;font-size:11px"><div style="flex:1;background:rgba(255,255,255,.08);border-radius:10px;padding:6px 9px">Paid this year<b style="display:block;font-size:14px">' + B(pY) + '</b></div><div style="flex:1;background:rgba(255,255,255,.08);border-radius:10px;padding:6px 9px">Still to pay this year<b style="display:block;font-size:14px;color:#fbbf77">' + B(dY) + '</b></div></div></div>' +
      (nx ? '<div class="cd" style="background:#fff4e5;border-color:#fbbf77;font-size:12px;display:block">⏰ Next due: <b>' + E(nx.x.name) + '</b> · ' + dshort(iso(nx.nx)) + ' (' + (nx.dd < 0 ? 'Overdue ' + (-nx.dd) : 'in ' + nx.dd) + ' d) · ' + B(nx.per) + '</div>' : '') +
      '<div class="pl">' + pill('', 'All') + pill('soon', '⏰ 60 days') + pill('late', '🔴 Overdue') + pill('l', '❤️ Life') + pill('h', '🏥 Health') + pill('c', '🚗 Car') + (ppl.length > 1 ? ppl.map(function (n) { return pill('p:' + n, '👤 ' + E(n)); }).join('') : '') + '</div>' +
      V.map(function (r) { var x = r.x, pc = r.pyN ? Math.min(100, Math.round(r.yp / r.pyN * 100)) : 0;
        return '<div class="cd" data-insd="' + E(x.uid) + '" style="display:block"><div style="display:flex;gap:8px;align-items:center"><div style="width:34px;height:34px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:' + ({ h: '#dcfce7', c: '#dbeafe' }[r.kind] || '#fee2e2') + '">' + ({ h: '🏥', c: '🚗' }[r.kind] || '❤️') + '</div>' +
          '<div class="mm" style="flex:1;min-width:0"><div class="n">' + E(x.name || x.plan) + '</div><div class="d">👤 ' + E(r.b.cust.name) + ' · ' + E(r.mode) + (insPay(r) ? '</div><div class="d" style="color:#7c3aed;font-weight:600">' + E(insPay(r)) : '<span style="color:#d97706"> · ⚠ No card set</span>') + '</div></div>' + insTag(r) + '</div>' +
          (r.pyN ? '<div style="height:6px;background:#eef0f4;border-radius:4px;margin:8px 0 3px;overflow:hidden"><i style="display:block;height:100%;width:' + pc + '%;background:' + (r.st === 'late' ? '#dc2626' : '#4a7aed') + '"></i></div>' : '') +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:4px"><span class="d">' + (r.pyN ? 'Paid ' + r.yp + '/' + r.pyN + ' yrs' : '') + (r.nx ? (r.car ? 'Expires ' : ' · due ') + dshort(iso(r.nx)) + (r.car ? ' ' + String(r.nx.getFullYear()).slice(2) : '') : '') + (r.cv != null ? '<br>Surrender value ' + B(r.cv) : '') + '</span>' +
          '<span style="display:flex;align-items:center;gap:6px"><b>' + B(r.per) + '</b>' + (!r.car && r.nx && (r.st === 'late' || r.st === 'soon') ? '<button class="bt g" data-inspay="' + E(r.b.cust.id) + '|' + E(x.uid) + '|' + iso(r.nx) + '">Pay</button>' : '') + '</span></div></div>'; }).join('') +
      '<div class="d" style="text-align:center;margin:8px 0">Data from IPF' + (IPF.S.at ? ' · ' + dshort(iso(new Date(IPF.S.at))) : '') + ' · <a href="#" data-insre="1">Reload</a></div>'; }
  function insDetail(uid) { var r = (insRows() || []).find(function (z) { return z.x.uid === uid; }); if (!r) return; var x = r.x, D2 = '<div style="display:flex;justify-content:space-between;gap:10px;font-size:13px;padding:7px 0;border-bottom:1px dashed var(--border,#eef0f4)"><span style="color:var(--text3,#7a8098)">';
    var kv = function (k, v) { return v == null || v === '' || v === '–' ? '' : D2 + k + '</span><b style="text-align:right">' + v + '</b></div>'; }, H3 = function (t) { return '<div style="font-size:12px;font-weight:700;color:var(--text2,#4a5068);margin:14px 0 2px">' + t + '</div>'; };
    var yy = function (d) { d = asD(d); return d ? ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + String(d.getFullYear()).slice(2) : ''; };
    var ic = { h: ['#dcfce7', '🏥'], c: ['#dbeafe', '🚗'] }[r.kind] || ['#fee2e2', '❤️'];
    var top = '<div style="display:flex;gap:10px;align-items:center"><div style="width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:20px;background:' + ic[0] + '">' + ic[1] + '</div><div style="flex:1;min-width:0"><div style="font-weight:700;font-size:16px">' + E(x.name || x.plan) + '</div><div class="d">' + (x.no ? 'Policy ' + E(x.no) + ' · ' : '') + E(r.b.cust.name) + '</div></div>' + insTag(r) + '</div>';
    var body = '';
    if (r.car) { var p = r.p, L = p.inst && (D.installments || []).find(function (z) { return String(z.name || '').trim().toLowerCase() === String(p.inst).trim().toLowerCase(); });
      body = H3('Coverage') + kv('Type', E(p.kind)) + kv('Company', E(p.company)) + kv('Sum assured', p.sum_insured ? B(p.sum_insured) : '') + kv('Deductible', p.deductible ? B(p.deductible) : '') + kv('Repair', E(p.repair)) + kv('Start – end', yy(p.start) + ' – ' + yy(p.end)) +
        H3('Payment') + kv('Premium', p.premium ? B(p.premium) + ' / yr' : '') + kv('Channel', L ? '💳 Inst. · ' + E(L.name) : p.inst ? E(p.inst) : '') +
        H3('Contact') + kv('Broker', E(p.broker)) + kv('Phone', p.phone ? '<a href="tel:' + E(p.phone) + '">' + E(p.phone) + '</a>' : '') + (p.note ? H3('Note') + '<div class="d">' + E(p.note) + '</div>' : '');
    } else { var P = (x.pay || []).slice().sort(function (a, b) { return String(b.d || b.due).localeCompare(String(a.d || a.due)); }), st = asD(x.date), en = x.end ? asD(x.end) : st && r.pyN ? new Date(st.getFullYear() + r.pyN, st.getMonth(), st.getDate()) : null;
      body = H3('Coverage') + kv('Sum assured', x.sa ? B(x.sa) : '') + r.b.riders.map(function (z) { return kv('➕ ' + E(z.name || z.plan), (z.sa ? F(z.sa) + ' · ' : '') + B(z.prem) + '/yr'); }).join('') + kv('Start – end', yy(x.date) + (en ? ' – ' + yy(en) : '')) + kv('Pay term', r.pyN ? 'Paid ' + r.yp + '/' + r.pyN + ' yrs' : '') +
        kv('Surrender value', r.cv != null ? B(r.cv) : '') + kv('After next payment', r.nv != null ? B(r.nv) : '') +
        H3('Payment') + kv('Premium', B(r.per) + ' · ' + E(r.mode)) + (r.yr !== r.per ? kv('Per year', B(r.yr)) : '') + (r.ap && r.ap.yearly ? (function () { var y = (D.yearly || []).find(function (z) { return z.name === r.ap.yearly; }); return y && Math.abs((+y.amount || 0) - r.per) > 1 ? kv('⚠ Amount mismatch', 'IPF ' + B(r.per) + ' · Recurring ' + B(y.amount)) : ''; })() : '') + kv('Channel', insPay(r) ? E(insPay(r)) : '<span style="color:#d97706">⚠ Not set</span>') + kv('Next due', r.nx ? yy(r.nx) : '✓ Completed') +
        H3('Payment history' + (P.length > 6 ? ' (6/' + P.length + ')' : '')) + (P.slice(0, 6).map(function (q) { return kv('✓ ' + yy(q.d || q.due), B(q.amt)); }).join('') || '<div class="d">–</div>') +
        (x.note || x.remark ? H3('Note') + '<div class="d">' + E(x.note || x.remark) + '</div>' : ''); }
    var canPay = !r.car && r.nx;
    sheet(top + body + '<div style="display:flex;gap:8px;margin-top:16px"><button data-insx="1" style="flex:1;padding:11px;border:0;border-radius:999px;background:var(--bg3,#eef0f4);font-weight:600;font-size:14px">Close</button>' +
      (canPay ? '<button data-inspay="' + E(r.b.cust.id) + '|' + E(x.uid) + '|' + iso(r.nx) + '" style="flex:2;padding:11px;border:0;border-radius:999px;background:#16a34a;color:#fff;font-weight:700;font-size:14px">Pay ' + B(r.per) + '</button>' : r.car ? '<button data-full="vehicles" style="flex:2;padding:11px;border:0;border-radius:999px;background:#4a7aed;color:#fff;font-weight:700;font-size:14px">🚗 Open vehicle page</button>' : '') + '</div>'); }
  function edBal(v) { var p = v.split('|'), a = (D.accounts || []).find(function (x) { return x.id === p[0]; }); if (!a) return; var pk = p[1] && (a.pockets || []).find(function (x) { return x.id === p[1]; }), t = pk || a;
    sheet('<h3>Edit balance · ' + E(pk ? a.name + ' › ' + pk.name : a.name) + '</h3><div class="f">Balance now</div><input id="m-bal" type="text" inputmode="decimal" value="' + (+t.balance || 0) + '"><div class="f">As of</div><input id="m-bd" type="date" value="' + iso(T()) + '">', function (o) {
      var n = parseFloat(String(o.querySelector('#m-bal').value).replace(/,/g, '')), d = o.querySelector('#m-bd').value || iso(T()); if (isNaN(n)) return false;
      if (pk) { pk.balance = Math.round(n * 100) / 100; pk.balance_date = d; D.pocket_log = D.pocket_log || []; D.pocket_log.push({ id: 'pl' + Date.now().toString(36), date: d, ts: new Date().toISOString(), acct_id: a.id, pocket_id: pk.id, balance: pk.balance });
        a.balance = Math.round(a.pockets.reduce(function (s, x) { return s + (+x.balance || 0); }, 0) * 100) / 100; } else a.balance = Math.round(n * 100) / 100;
      a.balance_date = d; try { if (typeof balLogSave === 'function') balLogSave(a); } catch (e) { } try { saveD(); } catch (e) { } try { simulate(); } catch (e) { } if (typeof toast === 'function') toast('✅ Saved'); render(); }); }
  function more() { sheet('<h3>More</h3><div class="menu">' +
      [['todos', '✅ To-Do / Leave'], ['vehicles', '🚗 Vehicles / Fuel'], ['m:ins', '🛡️ Insurance (mobile)'], ['bills|inspay', '🛡️ Insurance Payments (full)'], ['creditcards', '💳 Credit Cards'], ['timeline', '📈 Timeline'], ['periodview', '🗓️ Period View'], ['setup', '⚙️ Setup']]
        .map(function (x) { return '<button data-full="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      '<button data-sync="1">🔄 Sync with Google Sheet</button><button data-fullv="1">🖥️ Open full version</button></div>'); }
  // v16: add task / bill from mobile (uses the app's own Add popups, raised above the mobile overlay)
  function addNew(kind, iso) { close(); var f = kind === 'task' ? window.addTodo : window.addPlanned; if (typeof f !== 'function') return goFull(kind === 'task' ? 'todos' : 'bills|planned');
    try { f(iso || ''); } catch (e) { console.warn('m add', e); return; }
    var id = kind === 'task' ? 'todo-add-ov' : 'pl-add-ov', seen = 0, n = 0;   // the app's own Add popups (z-index 10000, above the mobile overlay)
    var iv = setInterval(function () { var ov = document.getElementById(id); if (ov) seen = 1; if ((seen && !ov) || ++n > 3000 || (!seen && n > 15)) { clearInterval(iv); render(); } }, 200); }
  function quick() { sheet('<h3>Quick add</h3><div class="menu"><button data-full="vehicles">⛽ Fuel</button><button data-full="todos">🏖️ Leave / To-Do</button><button data-go="accts">💰 Edit account balance</button><button data-add="bill">🧾 Add payment / income (Planned)</button><button data-add="task">☑ Add task</button></div>'); }
  function goFull(t) { if (t === 'm:ins') { close(); S.tab = 'ins'; return render(); } close(); var p = t.split('|'); hide(); var sub = p[1] && document.querySelector('.nav-sub[data-tab="' + p[0] + '"][data-sub="' + p[1] + '"]'), tb = document.querySelector('.nav-tab[data-tab="' + p[0] + '"]');
    try { (sub || tb).click(); } catch (e) { } showBack(); }
  // ---------- frame ----------
  var NAV = [['home', '🏠', 'Home'], ['bills', '🔔', 'Bills'], ['cal', '📅', 'Calendar'], ['accts', '💰', 'Accounts'], ['more', '☰', 'More']], TT = { home: 'CashMan', bills: 'Bills', cal: 'Calendar', accts: 'Accounts', ins: '🛡️ Insurance' };
  function render() { var w = document.getElementById('mapp'); if (!w || w.style.display === 'none' || !window.D) return; S._ol = [];
    var body = ''; try { body = S.tab === 'bills' ? bills() : S.tab === 'cal' ? cal() : S.tab === 'accts' ? accts() : S.tab === 'ins' ? ins() : home(); } catch (e) { console.error('m-shell', e); body = '<div class="em">⚠️ ' + E(e.message || e) + '</div>'; }
    var sc = w.querySelector('.ms'), y = sc ? sc.scrollTop : 0, keep = w._tab === S.tab;
    w.innerHTML = '<div class="mt"><b>' + TT[S.tab] + '</b><button class="ib" data-sync="1">🔄</button></div><div class="ms">' + body + '</div>' + (S.tab === 'home' ? '<button class="fab" data-quick="1">+</button>' : '') +
      '<div class="nv">' + NAV.map(function (n) { return '<button data-go="' + n[0] + '" class="' + (S.tab === n[0] ? 'on' : '') + '"><i>' + n[1] + '</i>' + n[2] + '</button>'; }).join('') + '</div>';
    if (keep) w.querySelector('.ms').scrollTop = y; w._tab = S.tab; }
  function click(e) { var t = e.target.closest('[data-go],[data-pay],[data-done],[data-bill],[data-cal],[data-mon],[data-day],[data-yr],[data-ym],[data-mo],[data-inst],[data-ed],[data-full],[data-fullv],[data-sync],[data-quick],[data-bank],[data-acc],[data-add],[data-insf],[data-insd],[data-inspay],[data-insre],[data-insx]'); if (!t) return; var d = t.dataset;
    if (d.insf != null) { localStorage.setItem('m_insf', d.insf); return render(); }
    if (d.insx) return close();
    if (d.inspay) { close(); var q = d.inspay.split('|'); window.ipPay && ipPay(q[0], q[1], q[2]); return; }
    if (d.insre) { e.preventDefault(); window.IPF && IPF.load(); setTimeout(render, 3000); return; }
    if (d.insd) return insDetail(d.insd);
    if (d.bank != null) { localStorage.setItem('m_bank', d.bank); return render(); }
    if (d.acc && !e.target.closest('[data-ed]')) { var op = {}; try { op = JSON.parse(localStorage.getItem('m_acc_open') || '{}'); } catch (er) { } op[d.acc] = !op[d.acc]; localStorage.setItem('m_acc_open', JSON.stringify(op)); return render(); }
    if (d.go) { if (d.go === 'more') return more(); close(); S.tab = d.go; localStorage.setItem('m_tab', d.go); render(); return; }
    if (d.pay != null) return pay(S._ol[+d.pay]); if (d.done) { try { todoComplete(d.done); } catch (er) { } var n = 0, iv = setInterval(function () { if (document.getElementById('todo-done-ov') && ++n < 3000) return; clearInterval(iv); render(); }, 200); return; }
    if (d.bill) { S.bill = d.bill; return render(); } if (d.cal) { S.cal = d.cal; return render(); } if (d.ym) { S.ymode = d.ym; return render(); }
    if (d.mon) { var b = S.ym || new Date(T().getFullYear(), T().getMonth(), 1); S.ym = new Date(b.getFullYear(), b.getMonth() + +d.mon, 1); S.selDay = null; return render(); }
    if (d.day) { S.selDay = d.day; return render(); } if (d.yr) { S.yr += +d.yr; S.open = {}; return render(); } if (d.mo != null) { S.open['m' + d.mo] = !S.open['m' + d.mo]; return render(); }
    if (d.inst != null) return instSheet(+d.inst); if (d.ed) return edBal(d.ed); if (d.add) return addNew(d.add, d.addd || ''); if (d.quick) return quick(); if (d.full) return goFull(d.full);
    if (d.fullv) { localStorage.setItem('cm_full', '1'); location.reload(); return; }
    if (d.sync) { try { (window.cmSheetSyncNow || window.cmSyncPush)(); if (typeof toast === 'function') toast('🔄 Syncing…'); } catch (er) { } setTimeout(render, 2500); } }
  function show() { var w = document.getElementById('mapp'); if (w) { w.style.display = ''; document.body.classList.add('m-on'); var b = document.getElementById('mback'); if (b) b.remove(); render(); } }
  function hide() { var w = document.getElementById('mapp'); if (w) w.style.display = 'none'; document.body.classList.remove('m-on'); }
  function showBack() { if (document.getElementById('mback')) return; var b = document.createElement('button'); b.id = 'mback'; b.textContent = '← Back to mobile';
    b.style.cssText = 'position:fixed;left:10px;top:calc(8px + env(safe-area-inset-top));z-index:1500;font-size:13px;padding:8px 14px;border-radius:999px;border:0;background:#1a1d27;color:#fff;box-shadow:0 4px 12px rgba(0,0,0,.25)';
    b.onclick = show; document.body.appendChild(b); }
  function boot() { if (!document.body || !window.D || typeof billOccurrences !== 'function') return setTimeout(boot, 150);
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    if (!on) { if (window.matchMedia('(max-width:768px)').matches && localStorage.getItem('cm_full') === '1') { var f = document.createElement('button'); f.id = 'mfull'; f.textContent = '📱 Mobile';
      f.onclick = function () { localStorage.removeItem('cm_full'); location.reload(); }; document.body.appendChild(f); } return; }
    var w = document.createElement('div'); w.id = 'mapp'; document.body.appendChild(w); w.addEventListener('click', click); document.addEventListener('click', function (e) { if (e.target.closest('#msheet')) click(e); });
    document.body.classList.add('m-on'); render();
    var ra = window.renderAllTabs; if (typeof ra === 'function' && !ra._m) { window.renderAllTabs = function () { var r = ra.apply(this, arguments); setTimeout(render, 50); return r; }; window.renderAllTabs._m = 1; }
    setInterval(function () { if (!document.getElementById('msheet') && !document.getElementById('pp-ov') && document.visibilityState === 'visible') render(); }, 15000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') render(); }); }
  window.mShell = { show: show, hide: hide, render: render };
  boot();
})();
