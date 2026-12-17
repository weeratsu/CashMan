/* ui-todoocc.js v3 (Dec 11 2026) — Recurring To-Do: edit ONE occurrence or ALL future.
 * Per-date overrides on the task: t.occ_over = { 'YYYY-MM-DD': { due_time, title, note, moved_to } }.
 *  - "เฉพาะวันนี้"  → writes occ_over[date] (time / title / note / move to another date). Other dates unchanged.
 *  - "ทั้งหมดในอนาคต" → opens the normal To-Do edit (series).
 * Applied in calendar cells + day popup (wraps _todoOccInRange, _calTaskLine, dashCalShow). Separate add-on.
 */
(function () {
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function task(id) { return (D.todos || []).find(function (x) { return x.id === id; }); }
  function isRec(t) { return t && t.recur && t.recur !== 'none' && t.recur !== 'once'; }
  function ov(t, iso) { return t && t.occ_over && t.occ_over[iso] || null; }
  function apply(t) { if (!t || !t.occ_over) return t; var iso = t._occDate || t.due_date, o = ov(t, iso); if (!o) return t;
    var c = Object.assign({}, t); if (o.due_time != null) c.due_time = o.due_time; if (o.title) c.title = o.title; if (o.note != null) c._occNote = o.note; c._occEdited = 1; return c; }
  function rerender() { try { saveD(); } catch (e) { } try { if (window.renderDashCalendar) renderDashCalendar(); } catch (e) { } try { if (window.renderTodos) renderTodos(); } catch (e) { } }
  function close() { var o = document.getElementById('occ-pop'); if (o) o.remove(); }
  function pop(html) { close(); var o = document.createElement('div'); o.id = 'occ-pop'; o.style.cssText = 'position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px';
    o.innerHTML = '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:12px;padding:16px 18px;width:min(400px,96vw);box-shadow:0 10px 40px rgba(0,0,0,.3)">' + html + '</div>';
    o.addEventListener('click', function (e) { if (e.target === o) close(); }); o.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); }); document.body.appendChild(o); return o; }
  function fd(iso) { return typeof fmtDate === 'function' ? fmtDate(iso) : iso; }
  // ---- chooser ----
  window.occEditAsk = function (id, iso) { var t = task(id); if (!t) return; try { dashCalClosePop(); } catch (e) { }
    if (!isRec(t)) return series(id);
    var o = pop('<h3 style="margin:0 0 4px;font-size:14px">✏️ Edit recurring task</h3><div style="font-size:12px;color:var(--text3);margin-bottom:12px">' + E(t.title) + ' · ' + fd(iso) + '</div>' +
      '<div style="display:flex;flex-direction:column;gap:8px"><button class="btn btn-primary" data-a="one" style="justify-content:flex-start"><i class="fa-solid fa-calendar-day"></i> This day only (' + fd(iso) + ')</button>' +
      '<button class="btn btn-ghost" data-a="all" style="justify-content:flex-start"><i class="fa-solid fa-repeat"></i> All (this and future)</button></div>' +
      '<div style="display:flex;justify-content:flex-start;margin-top:12px"><button class="btn btn-ghost" data-a="x">Cancel</button></div>');
    o.querySelector('[data-a=one]').onclick = function () { one(id, iso); }; o.querySelector('[data-a=all]').onclick = function () { close(); series(id); }; o.querySelector('[data-a=x]').onclick = close;
    setTimeout(function () { o.querySelector('[data-a=one]').focus(); }, 30); };
  function series(id) { if (typeof todoEditOpen === 'function') { try { if (window._todoRowCache && !_todoRowCache[id]) renderTodos(); } catch (e) { } todoEditOpen(id); } else if (window.todoJumpTo) todoJumpTo(id, true); }
  // ---- edit one occurrence ----
  function one(id, iso) { var t = task(id); if (!t) return; var x = ov(t, iso) || {};
    var o = pop('<h3 style="margin:0 0 10px;font-size:14px">📅 Edit only ' + fd(iso) + '</h3>' +
      '<label style="display:block;font-size:10px;color:var(--text3);margin-bottom:8px">Task<input class="inp" id="oc-t" value="' + E(x.title || t.title) + '" style="width:100%;box-sizing:border-box"></label>' +
      '<div style="display:flex;gap:8px"><label style="flex:1;font-size:10px;color:var(--text3)">Date (can move)<input class="inp" type="date" id="oc-d" value="' + E(x.moved_to || iso) + '" style="width:100%;box-sizing:border-box"></label>' +
      '<label style="flex:1;font-size:10px;color:var(--text3)">Time<input class="inp" type="time" id="oc-h" value="' + E(x.due_time != null ? x.due_time : (t.due_time || '')) + '" style="width:100%;box-sizing:border-box"></label></div>' +
      '<label style="display:block;font-size:10px;color:var(--text3);margin-top:8px">Note (this day only)<input class="inp" id="oc-n" value="' + E(x.note || '') + '" placeholder="e.g. moved because of a meeting" style="width:100%;box-sizing:border-box"></label>' +
      '<div style="display:flex;justify-content:space-between;gap:8px;margin-top:14px">' + (t.occ_over && (t.occ_over[iso] || Object.keys(t.occ_over).some(function (k) { return t.occ_over[k].moved_to === iso; })) ? '<button class="btn btn-ghost" data-a="rs" style="color:var(--error)">↺ Reset</button>' : '<span></span>') +
      '<span style="display:flex;gap:8px"><button class="btn btn-ghost" data-a="x">Cancel</button><button class="btn btn-primary" data-a="ok"><i class="fa-solid fa-check"></i> Save</button></span></div>');
    var save = function () { var tt = o.querySelector('#oc-t').value.trim(), dd = o.querySelector('#oc-d').value, hh = o.querySelector('#oc-h').value, nn = o.querySelector('#oc-n').value.trim();
      t.occ_over = t.occ_over || {}; var r = {}; if (tt && tt !== t.title) r.title = tt; if (hh !== (t.due_time || '')) r.due_time = hh; if (nn) r.note = nn; if (dd && dd !== iso) r.moved_to = dd;
      if (Object.keys(r).length) t.occ_over[iso] = r; else delete t.occ_over[iso]; close(); rerender(); if (typeof toast === 'function') toast('✅ Edited only ' + fd(iso)); };
    o.querySelector('[data-a=ok]').onclick = save; o.querySelector('[data-a=x]').onclick = close;
    var rs = o.querySelector('[data-a=rs]'); if (rs) rs.onclick = function () { delete t.occ_over[iso]; close(); rerender(); };
    o.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); save(); } }); setTimeout(function () { o.querySelector('#oc-h').focus(); }, 30); }
  // ---- hooks ----
  function boot() { if (!window.D || typeof _todoOccInRange !== 'function' || typeof dashCalShow !== 'function') return setTimeout(boot, 300);  // v2: _calTaskLine is local (inside renderDashCalendar)
    // moved occurrences: drop original date, add the new one (if it falls in the window)
    var R = window._todoOccInRange; window._todoOccInRange = function (t, from, to) { var a = R.apply(this, arguments) || []; if (!t || !t.occ_over) return a;
      var M = t.occ_over, out = a.filter(function (d) { return !(M[d] && M[d].moved_to); });
      Object.keys(M).forEach(function (d) { var m = M[d].moved_to; if (m && m >= from && m <= to && out.indexOf(m) < 0) { out.push(m); (t._mv = t._mv || {})[m] = d; } });
      return out.sort(); };
    // line: apply override + ✎ mark
    var CL = window._calTaskLine; if (CL) window._calTaskLine = function (t, muted) { var src = t && t._mv && t._mv[t._occDate || t.due_date]; var c = t; if (src) c = Object.assign({}, t, { _occSrc: src }); c = apply(src ? Object.assign({}, c, { _occDate: src }) : c); if (src) c._occDate = t._occDate || t.due_date;
      if (src) { var o = ov(t, src) || {}; if (o.due_time != null) c.due_time = o.due_time; if (o.title) c.title = o.title; c._occSrc = src; c._occEdited = 1; }
      var h = CL.call(this, c, muted); if (c._occEdited && h) h = h.replace(/(<[^>]+>)/, '$1<span title="Edited this day only" style="font-size:9px;color:#d97706">✎</span>'); return h; };
    // popup: swap Edit button → chooser, add note/override info
    var DS = window.dashCalShow; window.dashCalShow = function (idx) { var o = window._dashCalCache && _dashCalCache[idx]; var t = o && o._isTask && o.task;
      // v3: NEVER mutate t (for the current due date it IS the real task → changed every day). Swap a clone into the cache.
      if (t) { var key = t._occSrc || t._occDate || t.due_date, base = task(t.id); if (base && base.occ_over && base.occ_over[key]) { var x = base.occ_over[key], c = Object.assign({}, t, { _occDate: key }); if (x.due_time != null) c.due_time = x.due_time; if (x.title) c.title = x.title; _dashCalCache[idx] = Object.assign({}, o, { task: c }); t = c; } }
      var r = DS.apply(this, arguments); if (!t) return r;
      var pop2 = document.getElementById('dashcal-pop'); if (!pop2) return r; var base2 = task(t.id), k2 = t._occSrc || t._occDate || t.due_date;
      pop2.querySelectorAll('button').forEach(function (b) { if (/todoEditOpen|todoJumpTo\([^)]*true/.test(b.getAttribute('onclick') || '') && /Edit/.test(b.textContent)) b.setAttribute('onclick', "occEditAsk('" + t.id + "','" + k2 + "')"); });
      var x2 = base2 && base2.occ_over && base2.occ_over[k2]; if (x2) { var tb = pop2.querySelector('table'); if (tb) { var tr = document.createElement('tr'); tr.innerHTML = '<td style="color:#d97706;padding:3px 0">✎ Edited this day only</td><td style="text-align:right;color:#d97706">' + (x2.moved_to ? 'Moved from ' + fd(k2) + ' ' : '') + (x2.due_time != null ? '⏰ ' + E(x2.due_time || '–') + ' ' : '') + (x2.note ? '· ' + E(x2.note) : '') + '</td>'; tb.appendChild(tr); } }
      return r; };
    // v3: calendar cells — patch time/title of overridden occurrences after each render
    var RC = window.renderDashCalendar; if (RC) window.renderDashCalendar = function () { var r = RC.apply(this, arguments); try { cells(); } catch (e) { console.warn('todoocc', e); } return r; };
    try { if (window.renderDashCalendar) renderDashCalendar(); } catch (e) { } }
  function cells() { if (!window._dashCalCache) return; document.querySelectorAll('[onclick*="dashCalShow("]').forEach(function (el) { var m = /dashCalShow\((\d+)\)/.exec(el.getAttribute('onclick') || ''); if (!m) return;
      var o = _dashCalCache[+m[1]], t = o && o._isTask && o.task; if (!t) return; var base = task(t.id), k = t._occDate || t.due_date, x = base && base.occ_over && base.occ_over[k]; if (!x || el._occ) return; el._occ = 1;
      if (x.due_time != null && t.due_time) el.innerHTML = el.innerHTML.replace(String(t.due_time), E(x.due_time)); if (x.title && t.title) el.innerHTML = el.innerHTML.replace(E(t.title), E(x.title));
      el.insertAdjacentHTML('afterbegin', '<span title="Edited this day only" style="font-size:9px;color:#d97706">✎</span>'); el.title = (el.title || '') + ' · ✎ Edited this day only'; }); }
  boot();
})();
