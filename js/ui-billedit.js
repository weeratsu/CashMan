// ui-billedit.js v1 (Nov 23 2026)
// 1) Bills Reminder: ✏️ button on each Monthly / Yearly / Installment / Planned row → opens the same Edit popup as Bills & Plans.
//    Row → source item by key kind|name (M|Y|I|P). Card statements have no source item (no button).
// 2) Pay date inputs hidden in Bills Reminder rows + calendar popup — the Pay popup already asks for the date
//    (bill popup now looks like the task popup).
(function () {
  var KIND = { M: 'monthly', Y: 'yearly', I: 'inst', P: 'planned' };
  var css = document.createElement('style');
  css.textContent = '#calpd,input[id^="brpd_"]{display:none!important}';
  document.head.appendChild(css);
  function arr(k) { return k === 'monthly' ? D.monthly : k === 'yearly' ? D.yearly : k === 'inst' ? D.installments : D.planned; }
  window.billEditFromKey = function (key) {
    var p = String(key || '').split('::')[0].split('|'), k = KIND[p[0]]; if (!k) return;
    var name = p[1] || '', a = arr(k) || [];
    var i = a.findIndex(function (x) { return x && x.name === name; });
    if (i < 0) { alert('Source item not found: "' + name + '" in Bills & Plans'); return; }
    if (k === 'planned' && typeof plEditOpen === 'function') { plEditOpen(i); return; }
    // edit popup reads the rendered row — render that table first if needed
    try { var R = { monthly: 'renderMonthly', yearly: 'renderYearly', inst: 'renderInstallments' }[k]; if (typeof window[R] === 'function') window[R](); } catch (e) { }
    if (typeof recEditOpen === 'function') recEditOpen(k, i);
  };
  function addBtns() {
    var b = document.getElementById('tab-billreminder') || document; 
    [].slice.call(b.querySelectorAll('tr[data-bkey]')).forEach(function (tr) {
      if (tr.querySelector('.be-btn')) return;
      var key = tr.getAttribute('data-bkey') || '', k = KIND[key.split('|')[0]]; if (!k) return;
      var td = tr.lastElementChild; if (!td) return; // Nov 23 2026: icon at row end like other pages
      // v3: plain icons in one row (like Payment History). "แก้งวดนี้" → icon only (calendar-pen = this period only)
      var bar = document.createElement('div'); bar.style.cssText = 'display:flex;gap:8px;margin-top:3px;align-items:center';
      var occ = [].slice.call(td.querySelectorAll('button[onclick^="occEditOverride("]'))[0];
      if (occ) {
        var dot = /\u2022/.test(occ.textContent) ? ' <span style="color:var(--primary)">•</span>' : '';
        occ.innerHTML = '<i class="fa-solid fa-calendar-day"></i>' + dot; occ.title = 'Edit this period only (amount/date/card)';
        occ.style.cssText = 'background:none;border:0;padding:0;cursor:pointer;color:var(--text3);font-size:11px';
        var wrap = occ.parentNode; bar.appendChild(occ); if (wrap && wrap !== td && !wrap.children.length) wrap.remove();
      }
      var btn = document.createElement('button'); btn.className = 'be-btn'; btn.title = 'Edit bill item (all periods)';
      btn.style.cssText = 'background:none;border:0;padding:0;cursor:pointer;color:var(--text3);font-size:11px';
      btn.innerHTML = '<i class="fa-solid fa-pen"></i>';
      btn.onclick = function (e) { e.stopPropagation(); billEditFromKey(key); };
      bar.appendChild(btn);
      // v4: 🗑 (delete source bill) moves from beside the name into the same icon bar — always last, like other tables
      var del = tr.querySelector('button[onclick*="brDeleteSource("]');
      if (del) { del.style.cssText = 'background:none;border:0;padding:0;cursor:pointer;color:var(--text3);font-size:11px'; del.title = 'Delete this bill item'; bar.appendChild(del); }
      td.appendChild(bar);
    });
  }
  setInterval(function () { try { addBtns(); } catch (e) { console.warn('billedit', e); } }, 600);
})();
