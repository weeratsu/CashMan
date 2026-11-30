// ui-instdetail.js v1 (Nov 29 2026) — Bills & Plans › Installments › tab "รายละเอียดราย trx"
// One block per installment (like the old Excel): header (card, name, trx date, total, periods, per period, paid, balance)
// + one row per period: # · cut date · CC period · amount · balance after · status · note (editable, saved in D.inst_notes).
// Reads D.installments + D.bill_payments + billOccurrences(). Display only, except notes.
(function () {
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function F(n) { return (+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function dmy(d) { return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(); }
  function ym(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
  function cn(c) { try { return ((window.cardResolve && window.cardResolve(c)) || {}).name || c || '—'; } catch (e) { return c || '—'; } }
  function effSt(x) { if (x.status !== 'Active') return x.status;
    if (x._fromYearly) return 'Active'; // created by "จ่ายแล้ว → เริ่มผ่อน" = already paid/started
    var R = rows(x); return R.some(function (r) { return r.st === 'paid' || r.st === 'cut'; }) ? 'Active' : 'Planned'; }
  window.instEffStatus = effSt;
  function tn(t) { if (!t) return ''; try { var c = (D.categories || D.types || []).find(function (z) { return z && (z.id === t || z.name === t); }); return (c && c.name) || String(t); } catch (e) { return String(t); } }
  function today() { var t = new Date(); t.setHours(0, 0, 0, 0); return t; }
  var KF = 'cm_idet_f';
  function filt() { try { return localStorage.getItem(KF) || 'active'; } catch (e) { return 'active'; } }
  var occCache = null, occT = 0;
  function occs() { if (occCache && Date.now() - occT < 5000) return occCache;
    var t = today(); try { occCache = billOccurrences(new Date(t.getFullYear() - 2, 0, 1), new Date(t.getFullYear() + 2, 11, 31)) || []; } catch (e) { occCache = []; }
    occT = Date.now(); return occCache; }
  function rows(x) {
    var n = parseInt(x.periods, 10) || 1, per = +x.per_period || ((+x.total || 0) / n), bp = D.bill_payments || {};
    var y = +x.start_year, m = (+x.start_month || 1) - 1, d = +x.billing_day || +x.start_day || 1, out = [], bal = +x.total || per * n;
    var all = occs(), t = today();
    for (var k = 1; k <= n; k++) {
      var mm = new Date(y, m + k - 1, 1), dt = new Date(mm.getFullYear(), mm.getMonth(), Math.min(d, new Date(mm.getFullYear(), mm.getMonth() + 1, 0).getDate()));
      var base = 'I|' + x.name + '|' + k + 'of' + n, pk = Object.keys(bp).find(function (q) { return q.split('::')[0] === base && bp[q] && bp[q].paid; });
      var o = all.find(function (z) { return z && typeof z.key === 'string' && z.key.split('::')[0] === base; });
      var od = o && (o.orig_due instanceof Date ? o.orig_due : (o.orig_due ? new Date(o.orig_due + 'T00:00:00') : null));
      if (od && !isNaN(od)) dt = od;
      var cc = (pk && bp[pk].period) || (o && (o._cardPeriod || (typeof o.key === 'string' && (o.key.split('::')[1] || '')))) || ym(dt);
      if (!/^\d{4}-\d{2}$/.test(cc)) cc = ym(dt);
      bal = Math.round((bal - per) * 100) / 100; if (bal < 0.005) bal = 0;
      var st = pk ? 'paid' : (x.status === 'Planned' ? 'planned' : (dt <= t ? 'cut' : 'pending'));
      out.push({ k: k, n: n, dt: dt, cc: cc, amt: per, bal: bal, st: st });
    }
    return out;
  }
  function block(x, i) {
    var R = rows(x), notes = (D.inst_notes || {}), paid = 0;
    R.forEach(function (r) { if (r.st === 'paid' || r.st === 'cut') paid += r.amt; });
    var total = +x.total || 0, left = Math.max(0, Math.round((total - paid) * 100) / 100);
    var sd = new Date(+x.start_year, (+x.start_month || 1) - 1, +x.start_day || +x.billing_day || 1);
    var nk = x.name, done = R.filter(function (r) { return r.st === 'paid' || r.st === 'cut'; }).length;
    var pct = Math.round(done / R.length * 100);
    var SB = { paid: ['✓ Paid', 'var(--success,#16a34a)'], cut: ['ตัดแล้ว', 'var(--text3)'], pending: ['Pending', 'var(--warning,#d97706)'], planned: ['⏳ Planned', 'var(--primary)'] };
    var h = '<div class="idet-b" style="border:1px solid var(--border);border-radius:10px;margin:0 0 12px;overflow:hidden">' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px 18px;align-items:center;padding:8px 12px;background:color-mix(in srgb,var(--primary) 8%,transparent);border-bottom:1px solid var(--border)">' +
      '<b style="font-size:13px">' + E(x.name) + '</b><span style="font-size:11px;color:var(--text3)"><i class="fa-solid fa-credit-card"></i> ' + E(cn(x.card)) + '</span>' +
      '<span style="margin-left:auto;font-size:11px;color:var(--text3)">คงเหลือ</span><b style="font-size:14px;color:' + (left ? 'var(--danger,#dc2626)' : 'var(--success,#16a34a)') + '">฿' + F(left) + '</b></div>' +
      '<div style="display:grid;grid-template-columns:repeat(6,minmax(90px,1fr));gap:4px 12px;padding:8px 12px;font-size:11px">' +
      [['Trx Date', dmy(sd)], ['Total', '฿' + F(total)], ['งวด', R.length], ['ต่องวด', '฿' + F(R[0] ? R[0].amt : 0)], ['จ่ายแล้ว', '฿' + F(paid) + ' (' + done + '/' + R.length + ')'], ['Status', (x.status === 'Active' && !done) ? '⏳ ยังไม่เริ่ม' : E(x.status || '')]]
        .map(function (a) { return '<div><div style="color:var(--text3);font-size:10px">' + a[0] + '</div><div style="font-weight:600">' + a[1] + '</div></div>'; }).join('') + '</div>' +
      '<div style="height:3px;background:var(--border);margin:0 12px"><div style="height:3px;width:' + pct + '%;background:var(--primary)"></div></div>' +
      '<div style="padding:6px 12px 2px"><input class="idet-n" data-k="' + E(nk) + '" placeholder="📝 โน้ตของรายการนี้ (เช่น ตั้งโอนจากบัญชีไหน)…" value="' + E(notes[nk] || '') + '" style="width:100%;font-size:11px;border:1px dashed var(--border);border-radius:6px;padding:4px 8px;background:transparent;color:var(--text)"></div>' +
      '<table style="width:100%;border-collapse:collapse;font-size:11px;margin:4px 0 6px"><thead><tr style="color:var(--text3);font-size:10px;text-align:left">' +
      '<th style="padding:4px 12px;width:40px">#</th><th>วันที่ตัด</th><th>CC Period</th><th style="text-align:right">ยอดงวด</th><th style="text-align:right">คงเหลือหลังงวด</th><th style="padding-left:14px">สถานะ</th><th style="width:40%">Remarks</th></tr></thead><tbody>' +
      R.map(function (r) { var dim = r.st === 'paid' || r.st === 'cut', s = SB[r.st], key = nk + '|' + r.k;
        return '<tr style="border-top:1px solid var(--border);' + (dim ? 'color:var(--text3)' : '') + '"><td style="padding:3px 12px">' + r.k + '/' + r.n + '</td><td>' + dmy(r.dt) + '</td><td>' + r.cc +
          '</td><td style="text-align:right">' + F(r.amt) + '</td><td style="text-align:right">' + (r.bal ? F(r.bal) : '–') + '</td><td style="padding-left:14px;color:' + s[1] + ';font-weight:600">' + s[0] +
          '</td><td><input class="idet-n" data-k="' + E(key) + '" value="' + E(notes[key] || '') + '" placeholder="—" style="width:100%;font-size:11px;border:none;border-bottom:1px dashed transparent;background:transparent;color:inherit;padding:2px 4px" onfocus="this.style.borderBottomColor=\'var(--border)\'" onblur="this.style.borderBottomColor=\'transparent\'"></td></tr>'; }).join('') +
      '</tbody></table></div>';
    return h;
  }
  function render(card) {
    var f = filt(), q = (card._q || '').toLowerCase(), fc = card._c || '', ft = card._t || '';
    var list = (D.installments || []).filter(function (x) { if (!x || !x.name) return false;
      if (ft && tn(x.type) !== ft) return false;
      if (fc && cn(x.card) !== fc) return false;
      // v6: Active but nothing paid/cut yet (first cut date in the future) = not started → counts as Planned
      var es = effSt(x);
      if (f === 'active' && es !== 'Active') return false; if (f === 'planned' && es !== 'Planned') return false;
      if (f === 'done' && x.status !== 'Finished') return false;
      return !q || (x.name + ' ' + cn(x.card)).toLowerCase().indexOf(q) >= 0; })
      .sort(function (a, b) { return (+a.start_year * 400 + +a.start_month * 32 + (+a.start_day || 0)) - (+b.start_year * 400 + +b.start_month * 32 + (+b.start_day || 0)); });
    var pill = function (id, t) { var on = f === id; return '<button data-idf="' + id + '" style="font-size:11px;padding:3px 12px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') + ';background:' + (on ? 'color-mix(in srgb,var(--primary) 14%,transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + '">' + t + '</button>'; };
    var body = card.querySelector('.idet-body');
    if (!body) {
      card.innerHTML = '<h2 style="margin:0 0 8px"><i class="fa-solid fa-receipt"></i> Installment Detail</h2>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0 0 10px"><span class="idet-p"></span>' +
        '<input class="idet-q" placeholder="🔍 ค้นหารายการ / บัตร" style="margin-left:auto;font-size:11px;padding:4px 10px;border:1px solid var(--border);border-radius:6px;background:transparent;color:var(--text);width:220px"></div><div class="idet-body"></div>';
      body = card.querySelector('.idet-body');
      card.addEventListener('click', function (e) { var c = e.target.closest('button[data-idc]'); if (c) { card._c = c.dataset.idc; render(card); return; }
        var tb = e.target.closest('button[data-idt]'); if (tb) { card._t = tb.dataset.idt; render(card); return; }
        var b = e.target.closest('button[data-idf]'); if (!b) return; try { localStorage.setItem(KF, b.dataset.idf); } catch (er) { } render(card); });
      card.querySelector('.idet-q').addEventListener('input', function () { card._q = this.value; render(card); });
      card.addEventListener('change', function (e) { var t = e.target; if (!t.classList.contains('idet-n')) return;
        if (!D.inst_notes) D.inst_notes = {}; var v = t.value.trim(); if (v) D.inst_notes[t.dataset.k] = v; else delete D.inst_notes[t.dataset.k];
        try { saveD(); } catch (er) { } if (typeof toast === 'function') toast('📝 บันทึกโน้ตแล้ว'); });
    }
    card.querySelector('.idet-p').innerHTML = pill('all', '📋 ทั้งหมด') + pill('active', 'กำลังผ่อน') + pill('planned', '⏳ Planned') + pill('done', 'จบแล้ว');
    var cards = []; (D.installments || []).forEach(function (x) { var c = x && cn(x.card); if (c && cards.indexOf(c) < 0) cards.push(c); }); cards.sort();
    var cp = function (v, t) { var on = fc === v; return '<button data-idc="' + E(v) + '" style="font-size:11px;padding:3px 12px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') + ';background:' + (on ? 'color-mix(in srgb,var(--primary) 14%,transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + '">' + t + '</button>'; };
    var cb = card.querySelector('.idet-c'); if (!cb) { cb = document.createElement('div'); cb.className = 'idet-c'; cb.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px'; body.parentNode.insertBefore(cb, body); }
    var ch = cp('', '💳 ทุกบัตร') + cards.map(function (c) { return cp(c, E(c)); }).join(''); if (cb._h !== ch) { cb.innerHTML = ch; cb._h = ch; }
    var types = []; (D.installments || []).forEach(function (x) { var t = x && tn(x.type); if (t && types.indexOf(t) < 0) types.push(t); }); types.sort();
    var tp = function (v, t) { var on = ft === v; return '<button data-idt="' + E(v) + '" style="font-size:11px;padding:3px 12px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') + ';background:' + (on ? 'color-mix(in srgb,var(--primary) 14%,transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + '">' + t + '</button>'; };
    var tbar = card.querySelector('.idet-t'); if (!tbar) { tbar = document.createElement('div'); tbar.className = 'idet-t'; tbar.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px'; body.parentNode.insertBefore(tbar, body); }
    var th = tp('', '🏷️ ทุกหมวด') + types.map(function (t) { return tp(t, E(t)); }).join(''); if (tbar._h !== th) { tbar.innerHTML = th; tbar._h = th; }
    // v5: one framed filter panel — labelled rows สถานะ / บัตร / หมวด (search on the status row, right)
    var fp = card.querySelector('.idet-fp');
    if (!fp) { fp = document.createElement('div'); fp.className = 'idet-fp';
      fp.style.cssText = 'border:1px solid var(--border);border-radius:10px;padding:8px 10px;margin:0 0 12px;display:flex;flex-direction:column;gap:6px';
      body.parentNode.insertBefore(fp, body);
      var stRow = card.querySelector('.idet-p').parentNode;
      [['สถานะ', stRow], ['บัตร', cb], ['หมวด', tbar]].forEach(function (a) {
        var r = document.createElement('div'); r.style.cssText = 'display:flex;gap:6px;align-items:center;flex-wrap:wrap';
        r.innerHTML = '<span style="font-size:10px;color:var(--text3);font-weight:600;min-width:44px">' + a[0] + '</span>';
        a[1].style.margin = '0'; a[1].style.flex = '1'; r.appendChild(a[1]); fp.appendChild(r); });
      card.querySelector('.idet-p').style.cssText = 'display:flex;gap:6px;flex-wrap:wrap';
      [].slice.call(fp.querySelectorAll('button')).forEach(function () { });
    }
    [].slice.call(fp.querySelectorAll('button')).forEach(function (b) { b.style.padding = '3px 10px'; b.style.fontSize = '11px'; });
    // ---- summary: remaining (unpaid) periods by card × CC period ----
    var S = {}, pers = [], crd = [];
    list.forEach(function (x) { var c = cn(x.card); rows(x).forEach(function (r) { if (r.st === 'paid' || r.st === 'cut') return;
      if (pers.indexOf(r.cc) < 0) pers.push(r.cc); if (crd.indexOf(c) < 0) crd.push(c);
      var k = c + '|' + r.cc; S[k] = (S[k] || 0) + r.amt; }); });
    pers.sort(); crd.sort();
    var sum = '';
    if (pers.length) {
      var th = 'padding:4px 8px;text-align:right;font-size:10px;color:var(--text3);white-space:nowrap', td = 'padding:3px 8px;text-align:right;white-space:nowrap';
      var colT = {}, gt = 0;
      sum = '<div style="border:1px solid var(--border);border-radius:10px;margin:0 0 12px;overflow:auto"><div style="padding:6px 12px;font-weight:700;font-size:12px;background:color-mix(in srgb,var(--primary) 8%,transparent)">📊 สรุปยอดผ่อนคงเหลือ ตามบัตร / งวด</div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:11px"><thead><tr><th style="' + th + ';text-align:left">บัตร</th>' + pers.map(function (p) { return '<th style="' + th + '">' + p + '</th>'; }).join('') + '<th style="' + th + '">รวม</th></tr></thead><tbody>' +
        crd.map(function (c) { var rt = 0; return '<tr style="border-top:1px solid var(--border)"><td style="padding:3px 8px">' + E(c) + '</td>' + pers.map(function (p) { var v = S[c + '|' + p] || 0; rt += v; colT[p] = (colT[p] || 0) + v; return '<td style="' + td + (v ? '' : ';color:var(--text3)') + '">' + (v ? F(v) : '–') + '</td>'; }).join('') + '<td style="' + td + ';font-weight:700">' + F(rt) + '</td></tr>'; gt += rt; return ''; }).join('') +
        '';
      // rebuild rows (map above accumulated totals; re-render properly)
      var body2 = crd.map(function (c) { var rt = 0; return '<tr style="border-top:1px solid var(--border)"><td style="padding:3px 8px">' + E(c) + '</td>' + pers.map(function (p) { var v = S[c + '|' + p] || 0; rt += v; return '<td style="' + td + (v ? '' : ';color:var(--text3)') + '">' + (v ? F(v) : '–') + '</td>'; }).join('') + '<td style="' + td + ';font-weight:700">' + F(rt) + '</td></tr>'; }).join('');
      sum = sum.replace(/<tbody>[\s\S]*$/, '<tbody>' + body2 +
        '<tr style="border-top:2px solid var(--border);font-weight:700"><td style="padding:4px 8px">รวมต่องวด</td>' + pers.map(function (p) { return '<td style="' + td + '">' + F(colT[p] || 0) + '</td>'; }).join('') + '<td style="' + td + ';color:var(--danger,#dc2626)">฿' + F(pers.reduce(function (a, p) { return a + (colT[p] || 0); }, 0)) + '</td></tr></tbody></table></div>');
    }
    var html = sum + (list.length ? list.map(block).join('') : '<div style="color:var(--text3);font-size:12px;padding:12px">ไม่มีรายการ</div>');
    var ae = document.activeElement, editing = ae && ae.classList && ae.classList.contains('idet-n') && card.contains(ae);
    if (card._h !== html && !editing) { body.innerHTML = html; card._h = html; }
  }
  setInterval(function () {
    var p = document.getElementById('bp-installments'); if (!p || !window.D) return;
    var card = document.getElementById('inst-detail');
    if (!card) { var first = p.querySelector('.card'); if (!first) return; card = document.createElement('div'); card.className = 'card'; card.id = 'inst-detail';
      card.innerHTML = '<h2>Installment Detail</h2>'; card.style.display = 'none'; first.parentNode.appendChild(card); }
    if (card.offsetParent !== null) { try { render(card); } catch (e) { console.warn('instdetail', e); } }
  }, 700);
})();
