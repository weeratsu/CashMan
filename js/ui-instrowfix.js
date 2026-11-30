// ui-instrowfix.js v1 (Nov 29 2026) — Installments list: Auto rows (from yearly recurring) are drawn by different code
// (card pill, ฿ mono amounts, date input, orange status badge). Restyle them to match Manual rows. Display only.
(function () {
  function txt(el) { return (el.textContent || '').trim(); }
  function dmy(v) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : '—'; }
  function apply() {
    var p = document.getElementById('bp-installments'); if (!p) return;
    var card = [].slice.call(p.querySelectorAll('.card')).find(function (c) { var h = c.querySelector('h2'); return h && /^\s*Installments\s*$/.test(h.textContent); });
    var tbl = card && card.querySelector('table'); if (!tbl) return;
    var hs = [].slice.call(tbl.querySelectorAll('thead th')).map(function (th) { return txt(th).toUpperCase(); });
    var ix = function (n) { return hs.indexOf(n); };
    var cCard = ix('CARD'), cTot = ix('TOTAL'), cPer = ix('PER PERIOD'), cHide = ix('HIDE BEFORE'), cSt = ix('STATUS'), cSrc = ix('SOURCE');
    if (cSrc < 0) return;
    [].slice.call(tbl.querySelectorAll('tbody tr')).forEach(function (tr) {
      var td = tr.children; if (!td[cSrc] || !/Auto/.test(txt(td[cSrc])) || tr._irf) return;
      tr._irf = 1;
      // card: pill → plain text
      if (td[cCard]) td[cCard].textContent = txt(td[cCard]);
      // amounts: drop ฿ + mono font
      [cTot, cPer].forEach(function (c) { if (!td[c]) return; var v = txt(td[c]).replace(/[฿\s]/g, '');
        td[c].textContent = v; td[c].style.fontFamily = 'inherit'; });
      // status: badge → plain text (ui-statuspill.js then draws the same pill for every row)
      if (td[cSt]) td[cSt].textContent = txt(td[cSt]);
      // hide before: show dd/mm/yyyy text; click → native date picker (input kept, hidden)
      var inp = td[cHide] && td[cHide].querySelector('input[type="date"]');
      if (inp) {
        var sp = document.createElement('span'); sp.textContent = dmy(inp.value); sp.style.cursor = 'pointer'; sp.title = 'คลิกเพื่อแก้ไข';
        inp.style.cssText += ';position:absolute;opacity:0;width:1px;height:1px;pointer-events:none';
        td[cHide].style.position = 'relative';
        sp.onclick = function () { try { inp.showPicker(); } catch (e) { inp.focus(); } };
        inp.addEventListener('change', function () { sp.textContent = dmy(inp.value); });
        td[cHide].insertBefore(sp, td[cHide].firstChild);
      }
    });
  }
  setInterval(function () { try { apply(); } catch (e) { console.warn('instrowfix', e); } }, 500);
})();
