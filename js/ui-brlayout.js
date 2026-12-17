// ui-brlayout.js v1 (Nov 29 2026) — Bills Reminder cleanup (layout only, no logic change)
//  • Sub-tabs at the top: Bills to pay | Payment History (remembered) — each shows only its own part
//  • One compact filter panel for the bills list: Status (status pills) · Date (date pickers) · Category (category pills)
//    with labels on the left, "Mark all due paid" moved to the right of the status row
//  • KPI boxes stay on the Bills tab only
(function () {
  var KEY = 'cm_br_sub';
  function sub() { try { return localStorage.getItem(KEY) || 'bills'; } catch (e) { return 'bills'; } }
  function pill(id, on, txt, icon) {
    return '<button data-brs="' + id + '" style="font-size:12px;padding:5px 16px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') +
      ';background:' + (on ? 'color-mix(in srgb,var(--primary) 14%,transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + ';font-weight:' + (on ? 700 : 500) + '"><i class="fa-solid ' + icon + '" style="font-size:11px;margin-right:6px"></i>' + txt + '</button>';
  }
  var css = document.createElement('style');
  css.textContent = '#br-fpanel{border:1px solid var(--border);border-radius:10px;padding:8px 10px;margin:0 0 8px;display:flex;flex-direction:column;gap:6px}' +
    '#br-fpanel .brf-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap}' +
    '#br-fpanel .brf-lbl{font-size:10px;color:var(--text3);min-width:48px;font-weight:600}' +
    '#br-fpanel button{font-size:11px!important;padding:3px 10px!important}' +
    '.brl-hide{display:none!important}';
  document.head.appendChild(css);
  function apply() {
    var root = document.getElementById('tab-billreminder'); if (!root) return;
    // ---------- find the parts ----------
    var cards = [].slice.call(root.querySelectorAll('.card'));
    var histCard = cards.find(function (c) { var h = c.querySelector('h2,h3'); return h && /Payment History/.test(h.textContent); }) ||
      [].slice.call(root.querySelectorAll('*')).find(function (x) { return x.children.length < 40 && /^\s*▶?\s*▼?\s*Payment History/.test((x.firstElementChild || {}).textContent || '') && x.closest('#tab-billreminder') && x.tagName === 'DIV'; });
    var mainTbl = [].slice.call(root.querySelectorAll('table')).find(function (t) { return t.querySelector('tr[data-bkey]') && !(histCard && histCard.contains(t)); });
    var mainCard = mainTbl && (mainTbl.closest('.card') || mainTbl.parentNode);
    // v5 (Nov 29 2026): filter with NO matching bills → no table rows → find the bills card by its filter buttons instead
    if (!mainCard) { var fb = [].slice.call(root.querySelectorAll('button')).find(function (b) { return /All unpaid/.test(b.textContent) && !(histCard && histCard.contains(b)); });
      mainCard = fb && (fb.closest('.card') || fb.parentNode); }
    if (!mainCard && apply._mc && root.contains(apply._mc)) mainCard = apply._mc;
    if (mainCard) apply._mc = mainCard;
    if (!mainCard) return;
    // ---------- sub-tab bar ----------
    var id = sub(), bar = document.getElementById('br-subtabs');
    if (!bar || !root.contains(bar)) {
      bar = document.createElement('div'); bar.id = 'br-subtabs'; bar.style.cssText = 'display:flex;gap:8px;margin:0 0 10px';
      bar.addEventListener('click', function (e) { var b = e.target.closest('button[data-brs]'); if (!b) return; try { localStorage.setItem(KEY, b.dataset.brs); } catch (er) { } bar._h = ''; apply(); window.scrollTo(0, 0); });
      root.insertBefore(bar, root.firstChild);
    }
    var html = pill('bills', id === 'bills', 'Bills to pay', 'fa-file-invoice') + pill('hist', id === 'hist', 'Payment History', 'fa-clock-rotate-left');
    if (bar._h !== html) { bar.innerHTML = html; bar._h = html; }
    // ---------- show / hide ----------
    [].slice.call(root.children).forEach(function (c) {
      if (c === bar) return;
      var isMain = c === mainCard || c.contains(mainCard);
      // v2 fix: a wrapper that holds BOTH the bills table and history must never be hidden (was: whole page blank)
      var isHist = histCard && !isMain && (c === histCard || c.contains(histCard));
      if (isMain && histCard && c.contains(histCard)) histCard.classList.toggle('brl-hide', id !== 'hist');
      var isKpi = !isHist && !isMain && /OVERDUE|DUE TODAY|UPCOMING/i.test(c.textContent || '') && !c.querySelector('table');
      var isBanner = !isHist && !isMain && !isKpi && c.querySelector && (c.querySelector('i.fa-calendar-days, i.fa-calendar') && /Bills/.test(c.textContent || '') && !c.querySelector('table'));
      var show = id === 'hist' ? isHist : !isHist;
      // v4 fix: history lives INSIDE the bills wrapper → in History mode keep the wrapper, hide everything in it except history
      if (isMain && histCard && c.contains(histCard)) {
        show = true;
        var node = histCard; while (node && node.parentNode !== c) { var par = node.parentNode;
          [].slice.call(par.children).forEach(function (sib) { if (sib !== node) sib.classList.toggle('brl-hide', id === 'hist'); });
          node = par; }
        [].slice.call(c.children).forEach(function (sib) { if (sib !== node) sib.classList.toggle('brl-hide', id === 'hist'); });
        histCard.classList.toggle('brl-hide', id !== 'hist');
      }
      c.classList.toggle('brl-hide', !show);
    });
    if (histCard && id === 'hist') { // open the history section if it is collapsed
      var hdr = histCard.querySelector('[onclick*="hist"]'); if (hdr && !histCard._brOpened && !histCard.querySelector('table')) { histCard._brOpened = 1; try { hdr.click(); } catch (e) { } }
    }
    if (id !== 'bills') return;
    // ---------- filter panel (bills) ----------
    var statusBtn = [].slice.call(mainCard.querySelectorAll('button')).find(function (b) { return /All unpaid/.test(b.textContent); });
    var statusRow = statusBtn && statusBtn.parentNode;
    var dateSel = [].slice.call(mainCard.querySelectorAll('select')).find(function (s) { return /Any year|Any month/.test(s.textContent || ''); });
    var dateRow = dateSel && dateSel.parentNode;
    var catBar = document.getElementById('br-catbar');
    if (!statusRow) return;
    var P = document.getElementById('br-fpanel');
    if (!P || !mainCard.contains(P)) { P = document.createElement('div'); P.id = 'br-fpanel'; statusRow.parentNode.insertBefore(P, statusRow); }
    function row(key, label, el) {
      if (!el) return; var r = P.querySelector('.brf-row[data-k="' + key + '"]');
      if (!r) { r = document.createElement('div'); r.className = 'brf-row'; r.dataset.k = key; r.innerHTML = '<span class="brf-lbl">' + label + '</span>'; P.appendChild(r); }
      if (el.parentNode !== r) { el.style.margin = '0'; el.style.flex = '1'; r.appendChild(el); }
    }
    row('st', 'Status', statusRow);
    // v3: status buttons → one dropdown (class="sel"); "Mark all due paid" stays as a button on the right
    var sbtns = [].slice.call(statusRow.querySelectorAll('button')).filter(function (b) { return !/Mark all due paid/.test(b.textContent); });
    if (sbtns.length && !statusRow.querySelector('select.br-st')) {
      var on = sbtns.find(function (b) { return /btn-primary|active/.test(b.className) || /var\(--primary\)/.test(b.getAttribute('style') || ''); }) || sbtns[0];
      var sel = document.createElement('select'); sel.className = 'sel br-st';
      sbtns.forEach(function (b, i) { var o = document.createElement('option'); o.value = i; o.textContent = b.textContent.trim(); if (b === on) o.selected = true; sel.appendChild(o); b.style.display = 'none'; });
      sel.onchange = function () { var b = sbtns[+sel.value]; if (b) b.click(); };
      statusRow.insertBefore(sel, statusRow.firstChild);
    }
    row('dt', 'Date', dateRow);
    if (catBar) { var lb = catBar.querySelector('span'); if (lb && /Category/.test(lb.textContent)) lb.remove(); row('ct', 'Category', catBar); }
    // status row: keep "Mark all due paid" at the far right; drop the stray divider line under it
    statusRow.style.display = 'flex'; statusRow.style.flexWrap = 'wrap'; statusRow.style.gap = '6px'; statusRow.style.alignItems = 'center';
    statusRow.style.borderBottom = 'none'; statusRow.style.paddingBottom = '0';
    var mark = [].slice.call(statusRow.querySelectorAll('button')).find(function (b) { return /Mark all due paid/.test(b.textContent); });
    if (mark) mark.style.marginLeft = 'auto';
    if (dateRow) { dateRow.style.display = 'flex'; dateRow.style.gap = '6px'; dateRow.style.alignItems = 'center'; dateRow.style.flexWrap = 'wrap';
      [].slice.call(dateRow.childNodes).forEach(function (n) { if (n.nodeType === 3 && /Date:/.test(n.nodeValue)) n.nodeValue = ''; if (n.nodeType === 1 && /^\s*Date:\s*$/.test(n.textContent) && !n.querySelector('select')) n.style.display = 'none'; }); }
  }
  setInterval(function () { try { apply(); } catch (e) { console.warn('brlayout', e); } }, 400);
})();
