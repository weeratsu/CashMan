// ui-pocketsim.js v1 (Nov 23 2026) — "Sim" (use in Timeline) at POCKET level.
//   pocket.in_sim: true | false | undefined (undefined = follow the account's Sim tick)
//   Account with pockets → Timeline cash = sum of its ticked pockets (converted to THB), not the whole account.
//   Accounts without pockets → unchanged (account tick).
// Adds a Sim checkbox column to the Pockets table (Accounts page) and overrides cmActualCash().
(function () {
  function rate(cur, d) { if (!cur || cur === 'THB') return 1; try { return (typeof fxRate === 'function' && fxRate(cur, d)) || null; } catch (e) { return null; } }
  function pkOn(a, p) { return p.in_sim === undefined ? (a.in_sim !== false) : !!p.in_sim; }
  function hasPk(a) { return Array.isArray(a.pockets) && a.pockets.length > 0; }
  function anyOn(a) { return hasPk(a) ? a.pockets.some(function (p) { return pkOn(a, p); }) : a.in_sim !== false; }
  function isLoan(a) { return a && a.type === 'loan'; }
  window.cmActualCash = function () {
    try { if (typeof _balInit === 'function') _balInit(); } catch (e) { }
    var tot = 0, n = 0;
    (D.accounts || []).forEach(function (a) {
      if (!a || isLoan(a)) return;
      if (hasPk(a)) {
        a.pockets.forEach(function (p) { if (!pkOn(a, p)) return; var r = rate(p.currency || a.currency || 'THB', p.balance_date); if (r == null) return; tot += (+p.balance || 0) * r; n++; });
      } else {
        if (a.in_sim === false || a.balance === undefined || a.balance === null || a.balance === '') return;
        var r = rate(a.currency || 'THB', a.balance_date); if (r == null) return; tot += (+a.balance) * r; n++;
      }
    });
    return n ? Math.round(tot * 100) / 100 : null;
  };
  window.cmStartCash = function () { var v = window.cmActualCash(); return v === null ? ((D.profile && D.profile.starting_cash) || 0) : v; };
  try { cmActualCash = window.cmActualCash; cmStartCash = window.cmStartCash; } catch (e) { }
  // Nov 23 2026: breakdown popup for "Starting: ฿x (actual balance)" on the Timeline page
  function F2(n) { return (typeof fmt === 'function') ? fmt(n) : (+n || 0).toFixed(2); }
  function X(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  window.cmStartPop = function () {
    var rows = [], tot = 0;
    (D.accounts || []).forEach(function (a) {
      if (!a || isLoan(a)) return;
      var bk = (typeof bankName === 'function' ? bankName(a.bank) : a.bank) || '';
      if (hasPk(a)) {
        a.pockets.forEach(function (p) { if (!pkOn(a, p)) return; var cur = p.currency || a.currency || 'THB', r = rate(cur, p.balance_date); if (r == null) return;
          var v = (+p.balance || 0) * r; tot += v; rows.push({ g: bk + ' · ' + (a.name || ''), n: '👛 ' + (p.name || ''), cur: cur, bal: +p.balance || 0, v: v, d: p.balance_date }); });
      } else if (a.in_sim !== false && a.balance !== undefined && a.balance !== null && a.balance !== '') {
        var cur = a.currency || 'THB', r = rate(cur, a.balance_date); if (r == null) return;
        var v = (+a.balance) * r; tot += v; rows.push({ g: bk, n: a.name || '', cur: cur, bal: +a.balance, v: v, d: a.balance_date });
      }
    });
    rows.sort(function (x, y) { return x.g.localeCompare(y.g) || y.v - x.v; });
    var M = 'font-family:var(--mono);font-size:11px;text-align:right;white-space:nowrap';
    var body = rows.length ? rows.map(function (r) {
      return '<tr><td style="font-size:11px">' + X(r.g) + '</td><td style="font-size:11px">' + X(r.n) + '</td><td style="' + M + '">' + (r.cur !== 'THB' ? X(r.cur) + ' ' + F2(r.bal) + '<div style="font-size:9px;color:var(--text3)">≈ ฿' + F2(r.v) + '</div>' : '฿' + F2(r.v)) + '</td>' +
        '<td style="font-size:10px;color:var(--text3);white-space:nowrap">' + (r.d ? (typeof fmtDate === 'function' ? fmtDate(r.d) : r.d) : '—') + '</td></tr>'; }).join('')
      : '<tr><td colspan="4" style="text-align:center;color:var(--text3);padding:12px">No account ticked for Sim — using Starting cash from Profile ฿' + F2((D.profile && D.profile.starting_cash) || 0) + '</td></tr>';
    var o = document.getElementById('cm-start-ov'); if (o) o.remove();
    o = document.createElement('div'); o.id = 'cm-start-ov';
    o.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10040;display:flex;align-items:center;justify-content:center;padding:16px';
    var dn = null; o.addEventListener('mousedown', function (e) { dn = e.target; }); o.addEventListener('mouseup', function (e) { if (dn === o && e.target === o) o.remove(); dn = null; });
    o.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(560px,96vw);max-height:85vh;overflow:auto;box-shadow:0 10px 40px rgba(0,0,0,.3)">' +
      '<h3 style="margin:0 0 4px;font-size:14px"><i class="fa-solid fa-coins"></i> Starting balance</h3>' +
      '<div style="font-size:10px;color:var(--text3);margin-bottom:10px">Sum of accounts/pockets ticked for Sim (loan accounts excluded) · set in Accounts & Wealth › Accounts</div>' +
      '<table class="tbl" style="width:100%"><thead><tr><th>Bank / Account</th><th>Account / Pocket</th><th class="r">Amount</th><th>As of</th></tr></thead><tbody>' + body + '</tbody>' +
      (rows.length ? '<tfoot><tr style="font-weight:700;border-top:2px solid var(--border)"><td colspan="2">Total (' + rows.length + ')</td><td style="' + M + '">฿' + F2(tot) + '</td><td></td></tr></tfoot>' : '') + '</table>' +
      '<div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="btn btn-ghost" id="cm-start-x">Close</button></div>' +
      '<div style="font-size:9px;color:var(--text3);margin-top:6px;text-align:right">Esc = Close</div></div>';
    document.body.appendChild(o);
    document.getElementById('cm-start-x').onclick = function () { o.remove(); };
    o.tabIndex = -1; o.addEventListener('keydown', function (e) { if (e.key === 'Escape' || e.key === 'Enter') o.remove(); }); setTimeout(function () { o.focus(); }, 20);
  };
  // turn "Starting: ฿x" text into a link (Timeline header is re-rendered often → re-apply)
  function linkStart() {
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) {
      if (n.parentNode && n.parentNode.classList && n.parentNode.classList.contains('cm-start-a')) continue;
      var i = n.nodeValue.indexOf('Starting: ');
      if (i < 0 || !/Starting: \u0e3f/.test(n.nodeValue)) continue;
      var rest = n.nodeValue.slice(i), a = document.createElement('a');
      a.href = '#'; a.className = 'cm-start-a'; a.title = 'See which accounts are included'; a.style.cssText = 'color:var(--primary);text-decoration:underline;cursor:pointer';
      a.textContent = rest; a.onclick = function (e) { e.preventDefault(); cmStartPop(); };
      n.nodeValue = n.nodeValue.slice(0, i); n.parentNode.insertBefore(a, n.nextSibling);
      break;
    }
  }
  function rerender() { try { saveD(); } catch (e) { } ['renderAccounts', 'renderBalances', 'simulate', 'renderAllTabs'].forEach(function (f) { try { if (typeof window[f] === 'function') { window[f](); if (f === 'simulate') return; } } catch (e) { } }); }
  window.pkSim = function (pid, on) {
    (D.accounts || []).forEach(function (a) { (a.pockets || []).forEach(function (p) { if (p.id === pid) p.in_sim = !!on; }); });
    try { saveD(); } catch (e) { } try { if (typeof simulate === 'function') simulate(); } catch (e) { }
    if (typeof toast === 'function') toast(on ? '✓ Used in Timeline' : 'Not used in Timeline');
    paint(true);
  };
  // account tick (acctToggleSim) on an account with pockets → set ALL its pockets to the new state
  function hookAcct() {
    var o = window.acctToggleSim; if (typeof o !== 'function' || o._pks) return;
    var w = function (id) { var r = o.apply(this, arguments);
      var a = (D.accounts || []).find(function (x) { return x.id === id; });
      if (a && hasPk(a)) { a.pockets.forEach(function (p) { p.in_sim = a.in_sim !== false; }); try { saveD(); } catch (e) { } try { if (typeof simulate === 'function') simulate(); } catch (e) { } }
      return r; };
    w._pks = 1; window.acctToggleSim = w; try { acctToggleSim = w; } catch (e) { }
  }
  function paint(force) {
    // 1) Pockets table: add Sim column (first)
    var pk = [].slice.call(document.querySelectorAll('tr[data-pid]'));
    if (pk.length) {
      var tb = pk[0].closest('table'), hr = tb && tb.tHead && tb.tHead.rows[0];
      if (hr && !hr.querySelector('.pks-h')) { var th = document.createElement('th'); th.className = 'pks-h'; th.textContent = 'Sim'; th.title = 'Use this pocket balance in Timeline'; th.style.width = '36px'; hr.insertBefore(th, hr.firstChild); }
      pk.forEach(function (tr) {
        var pid = tr.getAttribute('data-pid'), a = null, p = null;
        (D.accounts || []).forEach(function (x) { (x.pockets || []).forEach(function (y) { if (y.id === pid) { a = x; p = y; } }); });
        if (!p) return;
        var cb = tr.querySelector('.pks-cb');
        if (!cb) { var td = document.createElement('td'); td.style.textAlign = 'center'; cb = document.createElement('input'); cb.type = 'checkbox'; cb.className = 'pks-cb';
          cb.onchange = function () { pkSim(pid, this.checked); }; td.appendChild(cb); tr.insertBefore(td, tr.firstChild); }
        cb.checked = pkOn(a, p);
      });
      [].slice.call(tb.tBodies[0].rows).forEach(function (r) { if (!r.hasAttribute('data-pid') && !r.querySelector('.pks-pad') && r.cells.length === 1) r.cells[0].colSpan = (r.cells[0].colSpan || 1) + 1; });
    }
    // 2) Accounts table: account with pockets → checkbox shows partial state
    (D.accounts || []).forEach(function (a) {
      if (!hasPk(a)) return;
      var on = a.pockets.filter(function (p) { return pkOn(a, p); }).length;
      [].slice.call(document.querySelectorAll('input[type=checkbox][onclick="acctToggleSim(\'' + a.id + '\')"]')).forEach(function (cb) { cb.indeterminate = on > 0 && on < a.pockets.length; cb.checked = on > 0; cb.title = on + '/' + a.pockets.length + ' pockets used in Timeline'; });
    });
  }
  setInterval(function () { try { hookAcct(); paint(); linkStart(); } catch (e) { console.warn('pocketsim', e); } }, 600);
})();
