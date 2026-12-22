/* ui-vehcost.js v1 (Dec 1 2026) — link expenses to a vehicle (by id) + per-vehicle cost summary.
 * Field: vehicle_id on D.monthly / D.yearly / D.installments / D.planned items ('' = not a car cost). Never by name.
 * UI:  1) "รถ" dropdown injected into the bill Edit/New popups (#rec-edit-ov, #pl-add-ov) — saved on ✓ Save.
 *      2) "สรุปค่าใช้จ่ายรถ" card on the Vehicles page for the selected car: by category, per year, monthly chart,
 *         avg/month, cost per km. Maintenance costs come from v.maint_log (no double entry).
 * Remove the <script> tag → everything else works as before (vehicle_id is just ignored).
 */
(function () {
  'use strict';
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function M(n) { return (+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function N(n) { return (+n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }); }
  function VS() { return (window.D && Array.isArray(D.vehicles)) ? D.vehicles : []; }
  function vName(v) { return v ? (v.name || v.plate || v.id) : ''; }
  function tn(t) { try { return (typeof typeName === 'function' && typeName(t)) || t || 'Other'; } catch (e) { return t || 'Other'; } }
  function vOpts(cur) { return '<option value="">— ไม่ใช่ค่ารถ —</option>' + VS().filter(function (v) { return v.id; }).map(function (v) { return '<option value="' + E(v.id) + '"' + (v.id === cur ? ' selected' : '') + '>🚗 ' + E(vName(v)) + '</option>'; }).join(''); }

  // ---------- 1) inject "รถ" into bill popups ----------
  function arrFor(kind) { return kind === 'monthly' ? D.monthly : kind === 'yearly' ? D.yearly : kind === 'inst' ? D.installments : D.planned; }
  function inject() {
    if (!VS().length) return;
    var ov = document.getElementById('rec-edit-ov');
    if (ov && !ov.querySelector('#vc-veh')) {
      var btn = ov.querySelector('button.btn-primary[onclick^="recEditSave("]'); var m = btn && /recEditSave\('(\w+)',(\d+)\)/.exec(btn.getAttribute('onclick'));
      if (m) { var kind = m[1], i = +m[2], it = (arrFor(kind) || [])[i]; var grid = ov.querySelector('div[style*="grid-template-columns:repeat(auto-fill"]');
        if (it && grid) { var box = document.createElement('div'); box.style.cssText = 'background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0';
          box.innerHTML = '<div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px">รถ</div><select id="vc-veh" class="sel" style="width:100%">' + vOpts(it.vehicle_id || '') + '</select>';
          grid.appendChild(box);
          btn.addEventListener('click', function () { var a = arrFor(kind); if (a && a[i]) a[i].vehicle_id = (document.getElementById('vc-veh') || {}).value || ''; }, true); } }
    }
    var po = document.getElementById('pl-add-ov');
    if (po && po.style.display !== 'none' && po.innerHTML && !po.querySelector('#vc-veh')) {
      var acct = po.querySelector('#pa-acct'); var sv = po.querySelector('button.btn-primary[onclick="plAddSave()"]');
      if (acct && sv) { var idx = (typeof window._plFormIdx === 'number' && window._plFormIdx >= 0) ? window._plFormIdx : -1, P = idx >= 0 ? D.planned[idx] : null;
        var w = document.createElement('div'); w.style.cssText = 'display:flex;flex-direction:column;gap:3px';
        w.innerHTML = '<label style="font-size:10px;color:var(--text3)">รถ</label><select id="vc-veh" class="sel" style="width:100%">' + vOpts(P ? P.vehicle_id || '' : '') + '</select>';
        var row = acct.closest('div[style*="flex-direction:column"]'); if (row && row.parentNode) row.parentNode.insertBefore(w, row.nextSibling);
        sv.addEventListener('click', function () { window._vcPend = (document.getElementById('vc-veh') || {}).value || ''; window._vcPendIdx = idx; window._vcPendN = D.planned.length; }, true); }
    }
    // planned save: apply pending vehicle to edited item or the newly pushed one
    if (window._vcPend !== undefined && (!po || po.style.display === 'none' || !po.innerHTML)) {
      var t = window._vcPendIdx >= 0 ? D.planned[window._vcPendIdx] : (D.planned.length > window._vcPendN ? D.planned[D.planned.length - 1] : null);
      if (t) { t.vehicle_id = window._vcPend; try { saveD(); } catch (e) { } }
      window._vcPend = undefined;
    }
  }

  // ---------- 2) per-vehicle summary ----------
  function occYear(it, kind, y) { // yearly total for one item in calendar year y (simple, status-aware)
    var a = +it.amount || 0; if (it.status && !/^(Active|Planned)$/i.test(it.status) && kind !== 'inst') return 0;
    if (kind === 'monthly') { var s = it.start_mode === 'date' && it.start_date ? it.start_date : '', e = it.end_mode === 'date' && it.end_date ? it.end_date : '', n = 0;
      for (var m = 1; m <= 12; m++) { var ym = y + '-' + ('0' + m).slice(-2); if (s && ym < s.slice(0, 7)) continue; if (e && ym > e.slice(0, 7)) continue; n++; } return { tot: a * n, mo: function (mm) { var ym = y + '-' + ('0' + mm).slice(-2); return (!s || ym >= s.slice(0, 7)) && (!e || ym <= e.slice(0, 7)) ? a : 0; } }; }
    if (kind === 'yearly') { var mo = +it.month || 1; if (it.pay_mode === 'installment') { var k = +it.inst_periods || 1, per = a / k; return { tot: 0, mo: function (mm) { var s = 0; for (var sy = y - Math.ceil(k / 12); sy <= y; sy++) { var off = (y - sy) * 12 + (mm - mo); if (off >= 0 && off < k) s += per; } return s; }, inst: true }; }
      return { tot: a, mo: function (mm) { return mm === mo ? a : 0; } }; }
    if (kind === 'inst') { var sy = +it.start_year, sm = +it.start_month || 1, pp = +it.per_period || ((+it.total || 0) / (+it.periods || 1)), np = +it.periods || 1;
      return { mo: function (mm) { var off = (y - sy) * 12 + (mm - sm); return off >= 0 && off < np ? pp : 0; } }; }
    var dd = String(it.date || ''); return { mo: function (mm) { return dd.slice(0, 4) === String(y) && +dd.slice(5, 7) === mm ? (+it.amount || 0) : 0; } };
  }
  // Dec 1 2026 (user): count mode — 'paid' = only due up to today (default) · 'proj' = whole year incl. upcoming (projection)
  var MODE = 'paid'; try { MODE = localStorage.getItem('cm_vcost_mode') || 'paid'; } catch (e) { }
  var NOWD = (function () { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); })(), NOWYM = NOWD.slice(0, 7);
  window.vcMode = function (m) { MODE = m; try { localStorage.setItem('cm_vcost_mode', m); } catch (e) { } var c = document.getElementById('vcost-card'); if (c) { c._sg = ''; c._qs = ''; } setTimeout(card, 0); };
  // 'due' = paid + upcoming of items that already exist: Active manual installments + dated Planned items
  function committed(it, kind) { return (kind === 'inst' && (!it.status || it.status === 'Active')) || (kind === 'planned' && !!it.date); }
  var MCAT = 'ดูแลรถ / ซ่อม';
  function mcat(l) { var K = (window.vmAllKinds ? vmAllKinds() : window.VM_KINDS) || [], k = K.find(function (x) { return x[0] === l.kind; }); return k ? k[1] : MCAT; }
  // Dec 1 2026 FIX: respect the same start / Hide Before cutoffs as the Timeline (start_cutoff in unified.js) → 'YYYY-MM' or ''
  function cutoff(it, kind) { var d = '';
    if (kind === 'monthly' && it.start_mode === 'date') d = it.start_date || '';
    else if (kind === 'yearly') { if (it.pay_mode === 'installment' && it.inst_hide_before) d = it.inst_hide_before; else if (it.start_mode === 'date') d = it.start_from || ''; }
    else if (kind === 'inst') d = it.hide_before || '';
    return String(d).slice(0, 7); }
  function collect(v, y) { var rows = [], months = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    [['monthly', D.monthly], ['yearly', D.yearly], ['inst', D.installments], ['planned', D.planned]].forEach(function (p) { (p[1] || []).forEach(function (it) {
      if (!it || it.vehicle_id !== v.id || it.direction === 'income') return; var o = occYear(it, p[0], y), t = 0, cut = cutoff(it, p[0]), _mo = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (var m = 1; m <= 12; m++) { if (cut && (y + '-' + ('0' + m).slice(-2)) < cut) continue; if (MODE !== 'proj' && (y + '-' + ('0' + m).slice(-2)) > NOWYM && !(MODE === 'due' && committed(it, p[0]))) continue; var x = o.mo(m) || 0; months[m - 1] += x; t += x; _mo[m - 1] += x; } if (t > 0.005) rows.push({ name: it.name, cat: tn(it.type), amt: t, src: p[0], mo: _mo, card: (it.card && it.card !== 'Cash/Direct') ? it.card : '' }); }); });
    (v.maint_log || []).forEach(function (l) { if (String(l.date || '').slice(0, 4) !== String(y) || !(+l.cost > 0) || (MODE !== 'proj' && String(l.date) > NOWD)) return; months[+l.date.slice(5, 7) - 1] += +l.cost;
      var _it = (l.items || []).map(function (i) { var x = (v.maint_items || []).find(function (m) { return m.id === i; }); return x ? x.name : null; }).filter(Boolean);
      rows.push({ name: ((typeof fmtDate === 'function') ? fmtDate(l.date) : l.date) + ' · ' + mcat(l) + ((_it.length || l.extra) ? ' · ' + _it.concat(l.extra ? [l.extra] : []).join(', ') : (l.note ? ' · ' + l.note : '')) + (l.shop ? ' · ' + l.shop : ''), cat: mcat(l), amt: +l.cost, src: 'maint', when: l.date, mo: (function () { var a = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; a[+l.date.slice(5, 7) - 1] = +l.cost; return a; })(), card: /^card:/.test(l.pay_with || '') ? l.pay_with.slice(5) : '' }); });
    return { rows: rows, months: months, total: rows.reduce(function (s, r) { return s + r.amt; }, 0) }; }
  // Dec 22 2026: category multi-select (CFS) + include credit-card rows toggle (CC) — applied on top of collect()
  var CFS = {}, CC = true, FU = true; try { CFS = JSON.parse(localStorage.getItem('cm_vcost_cats') || '{}'); CC = localStorage.getItem('cm_vcost_cc') !== '0'; FU = localStorage.getItem('cm_vcost_fuel') !== '0'; } catch (e) { }
  function cardNm(id) { var c = (D.cards || []).find(function (x) { return x.id === id || x.name === id; }); return c ? c.name : id; }
  function stmtPer(cid, date) { var c = (D.cards || []).find(function (x) { return x.id === cid || x.name === cid; }); if (!c || !date) return ''; var sd = +c.statement_day || 0, y = +date.slice(0, 4), m = +date.slice(5, 7), d = +date.slice(8, 10);
    if (sd && d > sd) { m++; if (m > 12) { m = 1; y++; } } return y + '-' + ('0' + m).slice(-2); }
  var _collect = collect; collect = function (v, y) { var R = _collect(v, y);
    // Dec 22 2026: fuel fills from the Fuel tab (v.fuel_log) as category "Fuel" (toggle FU)
    if (FU) (v.fuel_log || []).forEach(function (f) { if (!f || String(f.date || '').slice(0, 4) !== String(y) || !(+f.amount > 0) || (MODE !== 'proj' && String(f.date) > NOWD)) return; var mo = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; mo[+f.date.slice(5, 7) - 1] = +f.amount;
      R.rows.push({ name: ((typeof fmtDate === 'function') ? fmtDate(f.date) : f.date) + ' · ⛽ ' + (f.liters ? f.liters + ' L' : '') + (f.price ? ' × ฿' + f.price : '') + (f.station ? ' · ' + f.station : ''), cat: 'Fuel', amt: +f.amount, src: 'fuel', when: f.date, mo: mo, card: '' }); });
    var _KN = (window.vmAllKinds ? vmAllKinds() : (window.VM_KINDS || [])).map(function (k) { return k[1]; }), sel = Object.keys(CFS).filter(function (k) { return CFS[k] && (_KN.indexOf(k) >= 0 || R.rows.some(function (r) { return r.cat === k; })); });
    R.allCats = {}; R.rows.forEach(function (r) { R.allCats[r.cat] = 1; if (r.card) r.note = '💳 ' + cardNm(r.card) + (r.when ? ' · statement ' + stmtPer(r.card, r.when) : ' · on card statement'); });
    // Dec 22 2026 (user): the toggle only applies to Recurring / Installment / Planned items charged to a card — records keyed on the Vehicles page (src 'maint') always count
    var _cat = function (r) { return !sel.length || CFS[r.cat]; }, _isCC = function (r) { return r.card && r.src !== 'maint'; }; R.hiddenCC = CC ? 0 : R.rows.filter(function (r) { return _cat(r) && _isCC(r); }).length;
    var rows = R.rows.filter(function (r) { return _cat(r) && (CC || !_isCC(r)); }), months = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    rows.forEach(function (r) { (r.mo || []).forEach(function (x, i) { months[i] += x; }); });
    return { rows: rows, months: months, total: rows.reduce(function (s, r) { return s + r.amt; }, 0), allCats: R.allCats, hiddenCC: R.hiddenCC }; };
  window.vcCats = function (k) { if (!k) CFS = {}; else CFS[k] = !CFS[k]; try { localStorage.setItem('cm_vcost_cats', JSON.stringify(CFS)); } catch (e) { } var c = document.getElementById('vcost-card'); if (c) { c._sg = ''; c._qs = ''; } setTimeout(card, 0); };
  window.vcFU = function (on) { FU = !!on; try { localStorage.setItem('cm_vcost_fuel', on ? '1' : '0'); } catch (e) { } var c = document.getElementById('vcost-card'); if (c) { c._sg = ''; c._qs = ''; } setTimeout(card, 0); };
  window.vcCC = function (on) { CC = !!on; try { localStorage.setItem('cm_vcost_cc', on ? '1' : '0'); } catch (e) { } var c = document.getElementById('vcost-card'); if (c) { c._sg = ''; c._qs = ''; } setTimeout(card, 0); };
  window.vcList = function (el) { try { localStorage.setItem('cm_vcost_list', el.open ? '1' : '0'); } catch (e) { } };
  var Y = new Date().getFullYear(), CF = '';   // Y = year or 'all' · CF = category filter ('' = all)
  window.vcYear = function (y) { Y = (y === 'all') ? 'all' : (+y || Y); var c = document.getElementById('vcost-card'); if (c) { c._sg = ''; c._qs = ''; } setTimeout(card, 0); };
  window.vcCat = function (k) { CF = k || ''; var c = document.getElementById('vcost-card'); if (c) { c._sg = ''; c._qs = ''; } setTimeout(card, 0); };
  function yrRange(v) { var now = new Date().getFullYear(), mn = now;
    (v.maint_log || []).forEach(function (l) { var y = +String(l.date || '').slice(0, 4); if (y && y < mn) mn = y; });
    [D.monthly, D.yearly, D.installments, D.planned].forEach(function (A) { (A || []).forEach(function (it) { if (!it || it.vehicle_id !== v.id) return;
      var y = +String(it.date || it.start_date || it.start_from || '').slice(0, 4) || +it.start_year || 0; if (y && y < mn) mn = y; }); });
    if (mn < now - 15) mn = now - 15; var r = []; for (var k = mn; k <= now; k++) r.push(k); return r; }
  function selVeh() { var el = document.getElementById('vehicles-content'); if (!el) return null;
    var b = el.querySelector('button[onclick^="vhEdit(\'"]:not([onclick="vhEdit(\'\')"])'); var m = b && /vhEdit\('([^']+)'\)/.exec(b.getAttribute('onclick'));
    return m ? VS().find(function (v) { return v.id === m[1]; }) || null : null; }
  var LAST = null;   // rows of the current view (for the category popup)
  window.vcCatPop = function (k) { if (!LAST) return; var L = LAST.filter(function (r) { return r.cat === k; }).sort(function (a, b) { return String(b.when || '').localeCompare(String(a.when || '')) || b.amt - a.amt; });
    var tot = L.reduce(function (s, r) { return s + r.amt; }, 0), o = document.createElement('div'); o.id = 'vcost-pop';
    o.style.cssText = 'position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px';
    o.innerHTML = '<div style="background:var(--bg2);border-radius:10px;padding:16px 18px;width:min(560px,96vw);max-height:85vh;overflow:auto;box-shadow:0 10px 30px rgba(0,0,0,.3)">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b style="font-size:13px"><i class="fa-solid fa-list"></i> ' + E(k) + ' · ' + (Y === 'all' ? 'ทุกปี' : Y) + '</b><button class="btn btn-ghost" style="font-size:11px;padding:2px 8px" onclick="document.getElementById(\'vcost-pop\').remove()">✕</button></div>' +
      '<table class="tbl"><thead><tr>' + (Y === 'all' ? '<th>ปี</th>' : '') + '<th>รายการ</th><th class="r">ยอด</th></tr></thead><tbody>' +
      L.map(function (r) { return '<tr>' + (Y === 'all' ? '<td style="font-size:10px">' + r.yr + '</td>' : '') + '<td>' + E(r.name) + '</td><td class="r" style="font-family:var(--mono);font-size:10px">฿' + M(r.amt) + '</td></tr>'; }).join('') +
      '<tr style="font-weight:700;background:var(--bg3)"><td' + (Y === 'all' ? ' colspan="2"' : '') + '>TOTAL (' + L.length + ')</td><td class="r" style="font-family:var(--mono);font-size:10px">฿' + M(tot) + '</td></tr></tbody></table>' +
      '<div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="btn btn-primary" onclick="document.getElementById(\'vcost-pop\').remove()">OK</button></div></div>';
    var dn = null; o.addEventListener('mousedown', function (e) { dn = e.target; }); o.addEventListener('mouseup', function (e) { if (dn === o && e.target === o) o.remove(); dn = null; });
    o.tabIndex = -1; o.addEventListener('keydown', function (e) { if (e.key === 'Escape' || e.key === 'Enter') o.remove(); }); document.body.appendChild(o); o.focus(); };
  function card() {
    var el = document.getElementById('vehicles-content'); if (!el || !window.D || el.offsetParent === null) return; var v = selVeh(); if (!v) return;
    // Dec 1 2026 PERF: cheap signature first — skip all heavy work unless data / car / year / filter changed
    var c0 = el.querySelector('#vcost-card'), qs = [v.id, Y, CF, MODE, JSON.stringify(CFS), CC, FU, (v.fuel_log || []).length, D.last_modified || '', (v.maint_log || []).length].join('|');
    if (c0 && c0._qs === qs) return;
    var YR = yrRange(v), all = Y === 'all', R, P = null, perYr = {};
    if (all) { R = { rows: [], months: [], total: 0 }; YR.forEach(function (y) { var c = collect(v, y); c.rows.forEach(function (r) { r.yr = y; R.rows.push(r); }); perYr[y] = c; }); R.total = R.rows.reduce(function (s, r) { return s + r.amt; }, 0); R.allCats = {}; YR.forEach(function (y) { Object.assign(R.allCats, perYr[y].allCats || {}); R.hiddenCC = (R.hiddenCC || 0) + (perYr[y].hiddenCC || 0); }); }
    else { R = collect(v, Y); R.rows.forEach(function (r) { r.yr = Y; }); P = collect(v, Y - 1); }
    var cats0 = {}; R.rows.forEach(function (r) { cats0[r.cat] = 1; }); if (CF && !cats0[CF]) CF = '';
    var FR = CF ? R.rows.filter(function (r) { return r.cat === CF; }) : R.rows, FT = FR.reduce(function (s, r) { return s + r.amt; }, 0); LAST = R.rows;
    var sg = JSON.stringify([v.id, Y, CF, MODE, CFS, CC, FU, R.total, R.rows.length, P && P.total, v.odo]);
    var c = el.querySelector('#vcost-card'); if (c && c._sg === sg) { c._qs = qs; return; }
    var byCat = {}; R.rows.forEach(function (r) { byCat[r.cat] = (byCat[r.cat] || 0) + r.amt; });
    var cats = Object.keys(byCat).sort(function (a, b) { return byCat[b] - byCat[a]; }), mx = cats.length ? byCat[cats[0]] : 0;
    var LG = (v.maint_log || []).filter(function (l) { return +l.odo > 0 && (all || String(l.date || '').slice(0, 4) === String(Y)); }).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    var km = LG.length >= 2 ? (+LG[LG.length - 1].odo - +LG[0].odo) : 0;
    var nYr = all ? Math.max(1, YR.filter(function (y) { return perYr[y] && perYr[y].total > 0; }).length) : 1;
    var nowM = (!all && Y === new Date().getFullYear()) ? new Date().getMonth() + 1 : 12;
    var yrs = []; for (var k = new Date().getFullYear() + 1; k >= YR[0]; k--) yrs.push(k);
    var K = function (l, val, note, cls) { return '<div class="kpi" style="min-width:150px"><div class="kpi-label">' + l + '</div><div class="kpi-val ' + (cls || '') + '">' + val + '</div>' + (note ? '<div class="kpi-note">' + note + '</div>' : '') + '</div>'; };
    var pill = function (k, t) { var on = CF === k; return '<button onclick="vcCat(\'' + String(k).replace(/'/g, "\\'") + '\')" style="font-size:11px;padding:3px 10px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') + ';background:' + (on ? 'color-mix(in srgb,var(--primary) 14%,transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + ';font-weight:' + (on ? 700 : 500) + '">' + E(t) + '</button>'; };
    var h = '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px"><h2 style="margin:0"><i class="fa-solid fa-chart-pie"></i> สรุปค่าใช้จ่ายรถ · ' + E(vName(v)) + '</h2><span style="flex:1"></span>' +
      [['paid', 'จ่ายแล้ว'], ['due', 'รวมที่ต้องจ่าย'], ['proj', 'ประมาณการ']].map(function (m) { var on = MODE === m[0]; return '<button onclick="vcMode(\'' + m[0] + '\')" style="font-size:11px;padding:3px 10px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') + ';background:' + (on ? 'color-mix(in srgb,var(--primary) 14%,transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + ';font-weight:' + (on ? 700 : 500) + '">' + m[1] + '</button>'; }).join('') +
      '<select class="sel" style="font-size:11px" onchange="vcYear(this.value)"><option value="all"' + (all ? ' selected' : '') + '>ทั้งหมด (ทุกปี)</option>' + yrs.map(function (y) { return '<option' + (y === Y ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">' +
      (all ? K('รวมทั้งหมด', '฿' + M(R.total), YR[0] + '–' + YR[YR.length - 1], 'text-error') + K('เฉลี่ย/ปี', '฿' + M(R.total / nYr), nYr + ' ปีที่มีค่าใช้จ่าย') + K('เฉลี่ย/เดือน', '฿' + M(R.total / nYr / 12))
        : K('รวมปี ' + Y, '฿' + M(R.total), P.total ? ((R.total >= P.total ? '▲ ' : '▼ ') + '฿' + M(Math.abs(R.total - P.total)) + ' vs ' + (Y - 1)) : '', 'text-error') +
          K('เฉลี่ย/เดือน', '฿' + M(R.total / 12), nowM < 12 ? 'ถึงตอนนี้ ฿' + M(R.months.slice(0, nowM).reduce(function (s, x) { return s + x; }, 0) / nowM) + '/เดือน' : '')) +
      K('ต่อ กม.', km > 0 ? '฿' + M(R.total / km) : '—', km > 0 ? N(km) + ' กม. (จากเลขไมล์เช็คระยะ)' : 'ต้องมีเลขไมล์ ≥ 2 ครั้ง') + '</div>';
    h += '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px">' + (function () { var _K = (window.vmAllKinds ? vmAllKinds() : (window.VM_KINDS || [])).map(function (k) { return k[1]; }), AC = _K.concat(Object.keys(R.allCats || {}).filter(function (c) { return _K.indexOf(c) < 0; }).sort()), any = AC.some(function (k) { return CFS[k]; }), P2 = function (k, t, on) { return '<button onclick="vcCats(\'' + String(k).replace(/'/g, "\\'") + '\')" style="font-size:11px;padding:3px 10px;border-radius:999px;cursor:pointer;border:1px solid ' + (on ? 'var(--primary)' : 'var(--border)') + ';background:' + (on ? 'color-mix(in srgb,var(--primary) 14%,transparent)' : 'transparent') + ';color:' + (on ? 'var(--primary)' : 'var(--text)') + ';font-weight:' + (on ? 700 : 500) + '">' + (on && k ? '✓ ' : '') + E(t) + '</button>'; };
          return P2('', 'All categories', !any) + AC.map(function (k) { return P2(k, k, !!CFS[k]); }).join('') + '<label style="font-size:11px;display:inline-flex;gap:4px;align-items:center;margin-left:6px;cursor:pointer"><input type="checkbox"' + (CC ? ' checked' : '') + ' onchange="vcCC(this.checked)"> Include credit-card charges' + (R.hiddenCC ? ' <b style="color:#d97706">(' + R.hiddenCC + ' hidden)</b>' : '') + '</label>' + '<label style="font-size:11px;display:inline-flex;gap:4px;align-items:center;margin-left:6px;cursor:pointer"><input type="checkbox"' + (FU ? ' checked' : '') + ' onchange="vcFU(this.checked)"> Include fuel</label>'; })() + '</div>';
    if (!R.rows.length) h += '<div style="color:var(--text3);font-size:11px;padding:10px;text-align:center">' + (R.hiddenCC ? R.hiddenCC + ' item(s) paid by credit card are hidden — tick <b>Include credit-card charges</b>. ' : (Object.keys(CFS).some(function (k) { return CFS[k]; }) ? 'No items in the selected categories' + (all ? '' : ' for ' + Y) + '.' : 'No costs linked to this car' + (all ? '' : ' in ' + Y) + ' — pick the <b>car</b> in the Edit popup of a Monthly / Yearly / Installment / Planned item, or add a maintenance record.')) + '</div>';
    else {
      h += '<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:12px"><div><table class="tbl"><thead><tr><th>หมวด</th><th class="r">ยอด</th><th style="width:35%"></th></tr></thead><tbody>' +
        cats.map(function (k) { return '<tr style="cursor:pointer" title="ดูรายการ" onclick="vcCatPop(\'' + String(k).replace(/'/g, "\\'") + '\')"><td><i class="fa-solid fa-list" style="font-size:9px;color:var(--text3);margin-right:4px"></i>' + E(k) + '</td><td class="r" style="font-family:var(--mono);font-size:10px">฿' + M(byCat[k]) + '</td><td><div style="height:6px;border-radius:3px;background:var(--bg3)"><div style="height:100%;width:' + Math.round(byCat[k] / mx * 100) + '%;background:var(--primary);border-radius:3px"></div></div></td></tr>'; }).join('') +
        '<tr style="font-weight:700;background:var(--bg3)"><td>TOTAL</td><td class="r" style="font-family:var(--mono);font-size:10px">฿' + M(R.total) + '</td><td></td></tr></tbody></table></div>' +
        '<div><div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:6px">' + '' + '</div><div id="vcost-chart" style="height:220px"></div></div></div>' +
        '<details ontoggle="vcList(this)" style="margin-top:8px"' + ((function () { try { return localStorage.getItem('cm_vcost_list') !== '0'; } catch (e) { return true; } })() ? ' open' : '') + '><summary style="cursor:pointer;font-size:11px;color:var(--text2)">รายการทั้งหมด (' + FR.length + ')' + (CF ? ' · ' + E(CF) : '') + '</summary><table class="tbl" style="margin-top:6px"><thead><tr>' + (all ? '<th>ปี</th>' : '') + '<th>รายการ</th><th>หมวด</th><th class="r">ยอด</th></tr></thead><tbody>' +
        FR.slice().sort(function (a, b) { var da = a.when || (a.yr + '-99'), db = b.when || (b.yr + '-99'); return String(db).localeCompare(String(da)) || String(a.cat).localeCompare(String(b.cat)) || (b.amt - a.amt); }).map(function (r) { return '<tr>' + (all ? '<td style="font-size:10px">' + r.yr + '</td>' : '') + '<td>' + E(r.name) + (r.note ? '<div style="font-size:9px;color:#7c3aed">' + E(r.note) + '</div>' : '') + '</td><td style="font-size:10px">' + E(r.cat) + '</td><td class="r" style="font-family:var(--mono);font-size:10px">฿' + M(r.amt) + '</td></tr>'; }).join('') + '</tbody></table></details>';
    }
    var d = document.createElement('div'); d.id = 'vcost-card'; d.className = 'card'; d.style.marginTop = '10px'; d.innerHTML = h; d._sg = sg; d._qs = qs;
    if (c) { d.style.display = c.style.display; c.replaceWith(d); } else { var mc = el.querySelector('#vm-card'); if (mc && mc.nextSibling) el.insertBefore(d, mc.nextSibling); else el.appendChild(d); }
    if (R.rows.length && window.Highcharts) { try {
      var cfg = all ? { cats: YR.map(String), data: YR.map(function (y) { return Math.round(((perYr[y] && perYr[y].rows) || []).filter(function (r) { return !CF || r.cat === CF; }).reduce(function (s, r) { return s + r.amt; }, 0) * 100) / 100; }) }
        : { cats: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], data: (function () { if (!CF) return R.months.map(function (x) { return Math.round(x * 100) / 100; });
          // per-month for one category: recompute from items of that category
          var m = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; [['monthly', D.monthly], ['yearly', D.yearly], ['inst', D.installments], ['planned', D.planned]].forEach(function (p) { (p[1] || []).forEach(function (it) {
            if (!it || it.vehicle_id !== v.id || it.direction === 'income' || tn(it.type) !== CF) return; var o = occYear(it, p[0], Y), cut = cutoff(it, p[0]); for (var q = 1; q <= 12; q++) { if (cut && (Y + '-' + ('0' + q).slice(-2)) < cut) continue; if (MODE !== 'proj' && (Y + '-' + ('0' + q).slice(-2)) > NOWYM && !(MODE === 'due' && committed(it, p[0]))) continue; m[q - 1] += o.mo(q) || 0; } }); });
          (v.maint_log || []).forEach(function (l) { if (mcat(l) === CF && String(l.date || '').slice(0, 4) === String(Y) && +l.cost > 0 && !(MODE !== 'proj' && String(l.date) > NOWD)) m[+l.date.slice(5, 7) - 1] += +l.cost; });
          return m.map(function (x) { return Math.round(x * 100) / 100; }); })() };
      Highcharts.chart('vcost-chart', { chart: { type: 'column', backgroundColor: 'transparent', animation: false }, plotOptions: { series: { animation: false } }, title: { text: all ? 'รายปี' + (CF ? ' · ' + CF : '') : null, style: { fontSize: '11px' } }, credits: { enabled: false }, legend: { enabled: false },
        xAxis: { categories: cfg.cats }, yAxis: { title: { text: null } }, tooltip: { valuePrefix: '฿', valueDecimals: 2 },
        series: [{ name: CF || (all ? 'ทุกหมวด' : String(Y)), data: cfg.data.map(function (val, i) { var fut = all ? (+cfg.cats[i] > +NOWYM.slice(0, 4)) : ((Y + '-' + ('0' + (i + 1)).slice(-2)) > NOWYM); return { y: val, color: !fut ? '#2563eb' : (MODE === 'due' ? '#60a5fa' : '#bfdbfe') }; }), color: '#2563eb' }] }); } catch (e) { } }
  }
  setInterval(function () { try { inject(); } catch (e) { console.warn('vehcost inject', e); } try { card(); } catch (e) { console.warn('vehcost card', e); } }, 1500);
  window.vcCollect = collect;
})();
