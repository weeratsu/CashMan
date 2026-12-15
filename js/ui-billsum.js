/* ui-billsum.js v3 (Dec 15 2026) — Bills & Plans › Monthly Total: how much each month costs, grouped by
 * บัตร (Pay by) / Account / หมวด. Sources (tick): Monthly · Yearly · Installments · Planned. Year picker, 12 months + รวม.
 * Rows per group: จ่าย / รับ / สุทธิ (receivable = direction 'income'). Click a group → its items.
 * Data straight from the definitions (no dependence on other pages). Linked by id, shown by name. Prefs in localStorage cm_bsum. */
(function () {
  var MO = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var P = { src: { M: 1, Y: 1, I: 1, P: 1 }, by: 'card', yr: new Date().getFullYear(), open: {} };
  try { Object.assign(P, JSON.parse(localStorage.getItem('cm_bsum') || '{}')); } catch (e) { }
  function sv() { try { localStorage.setItem('cm_bsum', JSON.stringify(P)); } catch (e) { } }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function F(n) { return (+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function cardNm(c) { if (!c || c === 'Cash/Direct') return '💵 Cash/Direct'; var k = (D.cards || []).find(function (x) { return x.id === c || x.name === c; }); return '💳 ' + (k ? k.name : c); }
  function acctNm(id) { if (!id) return '— ไม่ระบุ Account'; var a = (D.accounts || []).find(function (x) { return x.id === id || x.name === id; }); if (!a) return id; var bn = ''; try { bn = typeof bankName === 'function' ? bankName(a.bank) : ''; } catch (e) { } return '🏦 ' + (bn ? bn + ' · ' : '') + a.name; }
  function catNm(t) { try { return typeof typeName === 'function' ? (typeName(t) || t || '— ไม่มีหมวด') : (t || '— ไม่มีหมวด'); } catch (e) { return t || '— ไม่มีหมวด'; } }
  function active(x) { return x && (!x.status || x.status === 'Active' || x.status === 'Planned'); }
  // one entry per (item, month) in the chosen year
  function rows() { var y = P.yr, out = [];
    function push(src, it, m, amt) { if (!(+amt)) return; out.push({ src: src, it: it, m: m, amt: +amt, inc: it.direction === 'income' }); }
    if (P.src.M) (D.monthly || []).forEach(function (it) { if (!active(it)) return; var st = it.start_mode === 'date' && it.start_from ? new Date(it.start_from + 'T00:00:00') : null, en = it.end_date || it.until ? new Date((it.end_date || it.until) + 'T00:00:00') : null;
      for (var m = 0; m < 12; m++) { var d = new Date(y, m, Math.min(+it.billing_day || 1, 28)); if (st && d < new Date(st.getFullYear(), st.getMonth(), 1)) continue; if (en && d > en) continue; push('M', it, m, it.amount); } });
    if (P.src.Y) (D.yearly || []).forEach(function (it) { if (!active(it)) return; var m0 = (+it.month || 1) - 1;
      if (it.start_mode === 'date' && it.start_from && new Date(y, m0, 28) < new Date(it.start_from + 'T00:00:00')) return;
      if (it.pay_mode === 'installment' && +it.inst_periods > 1) { var n = +it.inst_periods, per = (+it.amount || 0) / n; for (var k = 0; k < n; k++) { var mm = m0 + k; if (mm < 12) push('Y', it, mm, per); } var pv = m0 + n - 12; for (var k2 = 0; k2 < pv; k2++) push('Y', it, k2, per); }
      else push('Y', it, m0, it.amount); });
    if (P.src.I) (D.installments || []).forEach(function (it) { if (!it || it.status === 'Cancelled') return; var n = parseInt(it.periods, 10) || 1, per = +it.per_period || (+it.total || 0) / n, sy = +it.start_year, sm = (+it.start_month || 1) - 1;
      for (var k = 0; k < n; k++) { var d = new Date(sy, sm + k, 1); if (d.getFullYear() === y) push('I', it, d.getMonth(), per); } });
    if (P.src.P) (D.planned || []).forEach(function (it) { if (!it || !it.date || it.status === 'Cancelled') return; var d = new Date(it.date + 'T00:00:00'); if (d.getFullYear() === y) push('P', it, d.getMonth(), it.amount); });
    return out; }
  function key(r) { var it = r.it; return P.by === 'acct' ? acctNm(it.account) : P.by === 'cat' ? catNm(it.type) : cardNm(it.card); }
  var SRC = { M: '🔁 Monthly', Y: '📅 Yearly', I: '💳 Installments', P: '🧾 Planned' };
  function render() { var host = document.getElementById('bp-billsum'); if (!host || !window.D) return; var R = rows(), G = {};
    R.forEach(function (r) { var k = key(r), g = G[k] = G[k] || { out: Array(12).fill(0), inc: Array(12).fill(0), items: {} }; (r.inc ? g.inc : g.out)[r.m] += r.amt;
      var ik = r.src + '|' + (r.it.name || ''), it = g.items[ik] = g.items[ik] || { n: r.it.name, src: r.src, inc: r.inc, v: Array(12).fill(0) }; it.v[r.m] += r.amt; });
    var gv = function (k, c) { var g = G[k], a = g.out.some(function (v) { return v; }) ? g.out : g.inc; return c === 12 ? a.reduce(function (p, q) { return p + q; }, 0) : a[c]; }, SO = P.sort || { c: 12, d: -1 };
    var K = Object.keys(G).sort(function (a, b) { if (SO.c === -1) return SO.d * a.localeCompare(b, 'th'); return SO.d * (gv(a, SO.c) - gv(b, SO.c)) || a.localeCompare(b, 'th'); });
    var T = { out: Array(12).fill(0), inc: Array(12).fill(0) }; K.forEach(function (k) { for (var m = 0; m < 12; m++) { T.out[m] += G[k].out[m]; T.inc[m] += G[k].inc[m]; } });
    var sum = function (a) { return a.reduce(function (p, q) { return p + q; }, 0); }, cm = new Date().getFullYear() === P.yr ? new Date().getMonth() : -1;
    var cell = function (v, c, b) { return '<td class="r" style="white-space:nowrap;' + (c ? 'color:' + c + ';' : '') + (b ? 'font-weight:700;' : '') + '">' + (Math.abs(v) > 0.005 ? F(v) : '<span style="color:var(--text3)">–</span>') + '</td>'; };
    var line = function (lbl, a, c, b, cls, st) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + (st ? ' style="' + st + '"' : '') + '><td style="white-space:nowrap;padding-left:22px;font-size:10px;color:var(--text3)">' + lbl + '</td>' + a.map(function (v) { return cell(v, c, b); }).join('') + cell(sum(a), c, 1) + '</tr>'; };
    var ar = function (c) { return SO.c === c ? ' <span style="font-size:8px;color:var(--primary)">' + (SO.d > 0 ? '▲' : '▼') + '</span>' : ''; }, th = function (c, t, r, st) { return '<th' + (r ? ' class="r"' : '') + ' onclick="bsSort(' + c + ')" style="cursor:pointer;user-select:none;' + (st || '') + '">' + t + ar(c) + '</th>'; };
    var hd = '<tr>' + th(-1, { card: 'บัตร / Pay by', acct: 'Account', cat: 'หมวด' }[P.by], 0, 'text-align:left') + MO.map(function (x, i) { return th(i, x + (i === cm ? ' ●' : ''), 1, i === cm ? 'color:var(--primary)' : ''); }).join('') + th(12, 'รวม', 1) + '</tr>';
    var body = K.map(function (k) { var g = G[k], o = !!P.open[k], hasI = sum(g.inc) > 0.005, hasO = sum(g.out) > 0.005, net = g.inc.map(function (v, i) { return v - g.out[i]; });
      var h = '<tr data-bs-g="' + E(k) + '" style="cursor:pointer;background:var(--bg3);font-weight:700"><td style="white-space:nowrap">' + (o ? '▾ ' : '▸ ') + E(k) + ' <span style="font-weight:400;font-size:10px;color:var(--text3)">(' + Object.keys(g.items).length + ')</span></td>' +
        (hasO ? g.out.map(function (v) { return cell(v, 'var(--error)'); }).join('') + cell(sum(g.out), 'var(--error)', 1) : net.map(function (v) { return cell(v, 'var(--success)'); }).join('') + cell(sum(net), 'var(--success)', 1)) + '</tr>';
      if (hasO && hasI && !P.hideNet) h += line('รับ', g.inc, 'var(--success)') + line('สุทธิ', net, null, 1);
      if (o) h += Object.keys(g.items).map(function (ik) { var it = g.items[ik]; return '<tr><td style="padding-left:22px;font-size:11px">' + E(it.n) + ' <span style="font-size:9px;color:var(--text3)">' + SRC[it.src] + (it.inc ? ' · รับ' : '') + '</span></td>' + it.v.map(function (v) { return cell(v, it.inc ? 'var(--success)' : null); }).join('') + cell(sum(it.v), it.inc ? 'var(--success)' : null, 1) + '</tr>'; }).join('');
      return h; }).join('');
    var TN = T.inc.map(function (v, i) { return v - T.out[i]; });
    var foot = '<tr style="border-top:2px solid var(--border);font-weight:700"><td>รวมจ่าย</td>' + T.out.map(function (v) { return cell(v, 'var(--error)', 1); }).join('') + cell(sum(T.out), 'var(--error)', 1) + '</tr>' + (P.hideNet ? '' :
      '<tr style="font-weight:700"><td>รวมรับ</td>' + T.inc.map(function (v) { return cell(v, 'var(--success)', 1); }).join('') + cell(sum(T.inc), 'var(--success)', 1) + '</tr>' +
      '<tr style="font-weight:700;background:var(--bg3)"><td>สุทธิ</td>' + TN.map(function (v) { return cell(v, v < 0 ? 'var(--error)' : 'var(--success)', 1); }).join('') + cell(sum(TN), sum(TN) < 0 ? 'var(--error)' : 'var(--success)', 1) + '</tr>');
    var pill = function (on, attr, t) { return '<button ' + attr + ' style="font-size:11px;padding:4px 12px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') + ';background:' + (on ? 'var(--primary)' : 'var(--bg2)') + ';color:' + (on ? '#fff' : 'var(--text2)') + '">' + t + '</button>'; };
    var ys = []; for (var yy = new Date().getFullYear() - 2; yy <= new Date().getFullYear() + 3; yy++) ys.push(yy);
    host.innerHTML = '<div class="card"><h2><i class="fa-solid fa-table-list"></i> Monthly Total</h2><p class="text-muted" style="font-size:11px;margin:0 0 10px">ยอดรวมแต่ละเดือนจาก Monthly / Yearly / Installments / Planned · แตะกลุ่มเพื่อดูรายการ</p>' +
      '<div style="display:flex;gap:8px 18px;flex-wrap:wrap;align-items:center;margin-bottom:10px;padding:8px 10px;border:1px solid var(--border);border-radius:10px">' +
      '<span style="display:inline-flex;gap:6px;align-items:center"><b style="font-size:10px;color:var(--text3)">ปี</b><button class="btn btn-ghost" data-bs-y="-1" style="padding:2px 8px">‹</button><select class="sel" data-bs-ys="1" style="width:80px">' + ys.map(function (v) { return '<option' + (v === P.yr ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select><button class="btn btn-ghost" data-bs-y="1" style="padding:2px 8px">›</button></span>' +
      '<span style="display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap"><b style="font-size:10px;color:var(--text3)">จัดกลุ่ม</b>' + pill(P.by === 'card', 'data-bs-by="card"', '💳 ตามบัตร') + pill(P.by === 'acct', 'data-bs-by="acct"', '🏦 ตาม Account') + pill(P.by === 'cat', 'data-bs-by="cat"', '🏷 ตามหมวด') + '</span>' +
      '<span style="display:inline-flex;gap:10px;align-items:center;flex-wrap:wrap"><b style="font-size:10px;color:var(--text3)">นับจาก</b>' + Object.keys(SRC).map(function (k) { return '<label style="font-size:11px;cursor:pointer;display:inline-flex;gap:3px;align-items:center"><input type="checkbox" data-bs-src="' + k + '"' + (P.src[k] ? ' checked' : '') + '>' + SRC[k] + '</label>'; }).join('') + '</span>' +
      '<label style="font-size:11px;cursor:pointer;display:inline-flex;gap:3px;align-items:center"><input type="checkbox" data-bs-net="1"' + (P.hideNet ? '' : ' checked') + '>แสดง รับ / สุทธิ</label><span style="flex:1"></span><a href="#" data-bs-all="1" style="font-size:11px">' + (K.every(function (k) { return P.open[k]; }) && K.length ? 'ย่อทั้งหมด' : 'ขยายทั้งหมด') + '</a></div>' +
      '<div style="overflow:auto"><table class="tbl" style="font-size:11px;min-width:1100px"><thead>' + hd + '</thead><tbody>' + (body || '<tr><td colspan="14" style="text-align:center;color:var(--text3);padding:20px">ไม่มีรายการ</td></tr>') + '</tbody><tfoot>' + foot + '</tfoot></table></div></div>'; }
  document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('#bp-billsum [data-bs-g],#bp-billsum [data-bs-by],#bp-billsum [data-bs-y],#bp-billsum [data-bs-all]'); if (!t) return; e.preventDefault(); var d = t.dataset;
    if (d.bsG != null) P.open[d.bsG] = !P.open[d.bsG]; else if (d.bsBy) P.by = d.bsBy; else if (d.bsY) P.yr += +d.bsY; else if (d.bsAll) { var all = Array.prototype.map.call(document.querySelectorAll('#bp-billsum [data-bs-g]'), function (x) { return x.dataset.bsG; }), op = !all.every(function (k) { return P.open[k]; }); P.open = {}; if (op) all.forEach(function (k) { P.open[k] = 1; }); }
    sv(); render(); });
  document.addEventListener('change', function (e) { var t = e.target; if (!t.closest || !t.closest('#bp-billsum')) return; if (t.dataset.bsSrc) P.src[t.dataset.bsSrc] = t.checked ? 1 : 0; else if (t.dataset.bsYs) P.yr = +t.value; else if (t.dataset.bsNet) P.hideNet = !t.checked; else return; sv(); render(); });
  window.bsSort = function (c) { var S0 = P.sort || { c: 12, d: -1 }; if (S0.c === c) { if (S0.d === (c === -1 ? 1 : -1)) P.sort = { c: c, d: -S0.d }; else P.sort = { c: 12, d: -1 }; } else P.sort = { c: c, d: c === -1 ? 1 : -1 }; sv(); render(); };
  // ---- panel + menu item + sub-tab ----
  function mount() { var rec = document.getElementById('bp-recurring'); if (!rec) return false;
    if (!document.getElementById('bp-billsum')) { var p = document.createElement('div'); p.id = 'bp-billsum'; p.className = 'sub-panel'; rec.parentNode.appendChild(p); }
    var tabs = document.querySelector('#tab-bills .sub-tabs'); if (tabs && !tabs.querySelector('[data-bs-tab]')) tabs.insertAdjacentHTML('beforeend', '<span class="sub-tab" data-bs-tab="1" onclick="swBills(this,\'billsum\')">Monthly Total</span>');
    var last = document.querySelector('.nav-sub[data-tab="bills"][data-sub="inspay"]'); if (last && !document.querySelector('.nav-sub[data-sub="billsum"]')) { var n = last.cloneNode(true); n.setAttribute('data-sub', 'billsum'); n.classList.remove('active'); var tx = Array.prototype.find.call(n.childNodes, function (c) { return c.nodeType === 3 && c.textContent.trim(); }); if (tx) tx.textContent = ' Monthly Total'; else n.textContent = 'Monthly Total'; last.parentNode.insertBefore(n, last.nextSibling); }
    return true; }
  function open() { var t = document.querySelector('#tab-bills .sub-tab[data-bs-tab]'); if (t && typeof swBills === 'function') swBills(t, 'billsum'); render(); }
  document.addEventListener('click', function (e) { var s = e.target.closest && e.target.closest('.nav-sub[data-sub="billsum"]'); if (!s) return;
    setTimeout(function () { try { var bt = document.querySelector('.nav-tab[data-tab="bills"]'); if (bt && !document.getElementById('tab-bills').classList.contains('active')) bt.click(); setTimeout(function () { open(); document.querySelectorAll('.nav-sub').forEach(function (x) { x.classList.toggle('active', x === s); }); }, 30); } catch (er) { console.warn('billsum open', er); } }, 0); }, true);
  function boot() { if (!window.D || typeof swBills !== 'function' || !mount()) return setTimeout(boot, 400);
    var o = window.swBills; window.swBills = function (el, tab) { var r = o.apply(this, arguments); if (tab === 'billsum') { var p = document.getElementById('bp-billsum'); if (p) p.classList.add('active'); render(); } return r; };
    var sd = window.saveD; window.saveD = function () { var r = sd.apply(this, arguments); var p = document.getElementById('bp-billsum'); if (p && p.offsetParent !== null) setTimeout(render, 50); return r; };
    setInterval(mount, 2000); }
  boot();
})();
