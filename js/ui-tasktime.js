/* ui-tasktime.js v1 (Dec 17 2026) — To-Do add/edit popup (#todo-add-ov): "Due"→"Date", time range + all-day.
 * Fields on the task: due_time (= start, unchanged so every existing view keeps working), due_time_to (end, new), all_day (bool, new).
 * ทั้งวัน ticked → time inputs hidden and cleared. Calendar/To-Do text shows "10:00–11:30" when an end time exists.
 * Saved with the rest of D (sheet-sync pushes the whole D JSON → new fields reach the Sheet automatically). */
(function () {
  function $(id) { return document.getElementById(id); }
  function task(id) { return (D.todos || []).find(function (x) { return x.id === id; }); }
  function deco() { var ov = $('todo-add-ov'); if (!ov || ov.style.display === 'none') return; var tm = $('ta-time'); if (!tm || $('ta-allday')) return;
    // labels
    Array.prototype.forEach.call(ov.querySelectorAll('label'), function (l) { var t = l.textContent.trim(); if (t === 'Due') l.textContent = 'When'; else if (t === 'Due date') l.textContent = 'Date'; else if (t === 'Time') l.textContent = 'Time'; });
    var opt = ov.querySelector('#ta-mode option[value="date"]'); if (opt) opt.textContent = 'Date';
    // replace the single Time box with: ☐ ทั้งวัน · From – To
    var cell = tm.parentElement, grid = cell.parentElement;
    cell.innerHTML = '<label style="font-size:10px;color:var(--text3)">Time</label><label style="font-size:11px;display:inline-flex;gap:4px;align-items:center;cursor:pointer;height:30px"><input type="checkbox" id="ta-allday"> All day</label>';
    var tr = document.createElement('div'); tr.id = 'ta-timewrap'; tr.style.cssText = 'display:grid;grid-template-columns:1fr auto 1fr;gap:6px;align-items:end;margin-top:-2px';
    tr.innerHTML = '<div style="display:flex;flex-direction:column;gap:3px"><label style="font-size:10px;color:var(--text3)">From</label><input id="ta-time" type="time" class="inp"></div><span style="padding-bottom:8px;color:var(--text3)">–</span><div style="display:flex;flex-direction:column;gap:3px"><label style="font-size:10px;color:var(--text3)">To</label><input id="ta-time2" type="time" class="inp"></div>';
    grid.insertAdjacentElement('afterend', tr);
    var ad = $('ta-allday'), sync = function () { tr.style.display = ad.checked ? 'none' : 'grid'; if (ad.checked) { $('ta-time').value = ''; $('ta-time2').value = ''; } };
    ad.addEventListener('change', sync);
    $('ta-time').addEventListener('change', function () { var a = $('ta-time').value, b = $('ta-time2'); if (a && b.value && b.value < a) b.value = ''; });
    // edit → fill from the task
    var bt = ov.querySelector('button.btn-primary'), m = /todoEditSave\('([^']+)'\)/.exec(bt && bt.getAttribute('onclick') || ''), t = m && task(m[1]);
    if (t) { $('ta-time').value = t.due_time || ''; $('ta-time2').value = t.due_time_to || ''; ad.checked = !!t.all_day; }
    else ad.checked = false;
    sync(); }
  function apply(t) { if (!t) return; var ad = $('ta-allday'), a = $('ta-time'), b = $('ta-time2'); if (!ad) return;
    t.all_day = !!ad.checked; t.due_time = ad.checked ? '' : (a.value || ''); t.due_time_to = ad.checked || !a.value ? '' : (b.value && b.value > a.value ? b.value : ''); }
  function boot() { if (!window.D || typeof window.todoAddSave !== 'function' || typeof window.todoEditSave !== 'function') return setTimeout(boot, 300);
    var AS = window.todoAddSave; window.todoAddSave = function () { var ad = $('ta-allday'), v = ad ? { ad: ad.checked, a: $('ta-time').value, b: $('ta-time2').value } : null, n = (D.todos || []).length;
      var r = AS.apply(this, arguments); if (v && D.todos.length > n) { var t = D.todos[D.todos.length - 1]; t.all_day = v.ad; t.due_time = v.ad ? '' : v.a; t.due_time_to = v.ad || !v.a ? '' : (v.b > v.a ? v.b : ''); try { saveD(); } catch (e) { } } return r; };
    var ES = window.todoEditSave; window.todoEditSave = function (id) { var t = task(id); if (t) apply(t); var keep = t ? { a: t.due_time, b: t.due_time_to, ad: t.all_day } : null;
      var r = ES.apply(this, arguments); if (t && keep) { t.due_time = keep.a; t.due_time_to = keep.b; t.all_day = keep.ad; try { saveD(); } catch (e) { } } return r; };
    new MutationObserver(deco).observe(document.body, { childList: true, subtree: true });
    // show the range wherever "HH:MM" of a task is printed in the calendar
    setInterval(function () { document.querySelectorAll('[onclick*="dashCalShow("]').forEach(function (el) { if (el._tr) return; var mm = /dashCalShow\((\d+)\)/.exec(el.getAttribute('onclick') || ''); var o = mm && window._dashCalCache && _dashCalCache[+mm[1]], t = o && o._isTask && o.task;
      el._tr = 1; if (!t || !t.due_time_to || !t.due_time) return; el.innerHTML = el.innerHTML.replace('[' + t.due_time + ']', '[' + t.due_time + '–' + t.due_time_to + ']'); }); }, 800); }
  boot();
})();
