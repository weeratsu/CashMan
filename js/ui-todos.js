// ui-todos.js — To-Do list module (finance-aware, but general purpose)
// Tasks with: title, note, deadline mode (none/date/asap), optional time, recurrence
// (none/daily/weekly/monthly/yearly via a TEMPLATE that rolls forward on complete — no data
// explosion), category, priority, done status, and an optional context link to a bill/card.
// Deliberately SEPARATE from Bills Reminder: a To-Do has no amount and no balance impact.
// No personal data hardcoded — all rows live in D.todos.

var _todoFilter='open';   // open | done | all
var _todoCatFilter='';
var _todoSearch='';   // Oct 9 2026: keyword search (title, note, category, link) - combines with status + category filters
function _todoNorm(x){ return String(x==null?'':x).toLowerCase(); }
function _todoMatch(t,q){ if(!q) return true; var hay=_todoNorm([t.title,t.note,t.category,t.link,t.url].join(' '));
 return q.split(/\s+/).filter(Boolean).every(function(w){ return hay.indexOf(w)>=0; }); }
var _todoSearchT=null;
function setTodoSearch(v){ _todoSearch=_todoNorm(v).trim(); clearTimeout(_todoSearchT);
 _todoSearchT=setTimeout(function(){ _todoFrozen=null; _todoTouched={}; renderTodos();
  var el=document.getElementById('todo-search'); if(el){ el.focus(); var n=el.value.length; try{ el.setSelectionRange(n,n); }catch(e){} } },200); }
function clearTodoSearch(){ _todoSearch=''; var el=document.getElementById('todo-search'); if(el) el.value=''; _todoFrozen=null; _todoTouched={}; renderTodos(); }
window.setTodoSearch=setTodoSearch; window.clearTodoSearch=clearTodoSearch;    // '' = all categories; else a category name (combines with status filter)
function setTodoCatFilter(v){_todoFrozen=null;_todoTouched={};_todoCatFilter=v||'';renderTodos();}
var _todoHistOpen=true; var _todoSub='tasks'; function todoShowSub(v){_todoSub=v;renderTodos();}  // collapsible completion-history section (persist across re-renders)
function toggleTodoHist(){_todoHistOpen=!_todoHistOpen;renderTodos();}
var _todoCatOpen=false;  // collapsible category-summary section (persist across re-renders)
function toggleTodoCat(){_todoCatOpen=!_todoCatOpen;renderTodos();}
function clearTodoLog(){if(!confirm('Clear ALL completion history? This cannot be undone.'))return;D.todo_log=[];saveD();renderTodos();}
var _todoSort='urgent_priority';  // urgent_priority (Overdue>ASAP>Priority) | urgency | due | priority | name | category
var _todoAsc=true;

var _todoFrozen=null;   // null = live sort; else array of task ids in frozen display order
var _todoTouched={};    // id -> true for rows edited since the freeze began (highlighted)
function _todoFreeze(){
  if(_todoFrozen) return;
  var rows=document.querySelectorAll('#todos-content tr[data-row]');
  _todoFrozen=Array.prototype.map.call(rows,function(r){return r.getAttribute('data-row');});
}
function todoResort(){_todoFrozen=null;_todoTouched={};renderTodos();}
function setTodoFilter(f){_todoFrozen=null;_todoTouched={};_todoFilter=f;renderTodos();}
function setTodoSort(col){_todoFrozen=null;_todoTouched={};if(_todoSort===col){_todoAsc=!_todoAsc;}else{_todoSort=col;_todoAsc=true;}renderTodos();}
// Sort-mode dropdown: pick a mode directly (always ascending — top band first).
function setTodoSortMode(mode){_todoFrozen=null;_todoTouched={};_todoSort=mode;_todoAsc=true;renderTodos();}

function _todoId(){return 't'+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36);}

/* Add task opens a popup form; the task is added to the list only on Save (nothing jumps while typing). */

// v320 (Nov 1 2026): URL field + clickable links (To-Do rows, calendar popup)
function todoLinkify(s){var e=esc(String(s||''));return e.replace(/(https?:\/\/[^\s<]+)/g,function(u){return '<a href="'+u+'" target="_blank" rel="noopener" onclick="event.stopPropagation()" style="color:var(--primary);word-break:break-all">'+u+'</a>';});}
function todoUrlA(u){if(!u)return '';var h=/^https?:\/\//i.test(u)?u:'https://'+u;return '<a href="'+esc(h)+'" target="_blank" rel="noopener" onclick="event.stopPropagation()" style="color:var(--primary);word-break:break-all;font-size:10px"><i class="fa-solid fa-link"></i> '+esc(u.replace(/^https?:\/\//i,'').slice(0,60))+(u.length>68?'\u2026':'')+'</a>';}
window.todoLinkify=todoLinkify;window.todoUrlA=todoUrlA;
function addTodo(prefillISO){
readAll();
var cats=(D.todo_cats||['Other']).slice().sort(function(a,b){return a.localeCompare(b);});
var ov=document.getElementById('todo-add-ov');
if(!ov){ov=document.createElement('div');ov.id='todo-add-ov';
 ov.style.cssText='position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px';
 ov.addEventListener('mousedown',function(e){if(e.target===ov)todoAddClose();});
 document.body.appendChild(ov);}
var row=function(lbl,html){return '<div style="display:flex;flex-direction:column;gap:3px"><label style="font-size:10px;color:var(--text3)">'+lbl+'</label>'+html+'</div>';};
ov.innerHTML='<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(460px,96vw);box-shadow:0 10px 40px rgba(0,0,0,.3)" onkeydown="if(event.key===\'Escape\')todoAddClose();if(event.key===\'Enter\'&&event.target.tagName!==\'TEXTAREA\'){event.preventDefault();todoAddSave();}">'
 +'<h3 style="margin:0 0 12px;font-size:14px"><i class="fa-solid fa-plus"></i> New task</h3>'
 +'<div style="display:grid;gap:10px">'
 +row('Task *','<input id="ta-title" class="inp" placeholder="What needs doing?" style="width:100%">')
 +row('Note','<input id="ta-note" class="inp" placeholder="note / idea" style="width:100%">')
 +row('Link (URL)','<input id="ta-url" class="inp" type="url" placeholder="https://…" style="width:100%">')
 +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'
 +row('Category','<select id="ta-cat" class="sel">'+cats.map(function(c){return '<option>'+esc(c)+'</option>';}).join('')+'</select>')
 +row('Priority','<select id="ta-pri" class="sel"><option value="1">\ud83d\udd34 High</option><option value="2" selected>\ud83d\udfe1 Normal</option><option value="3">\ud83d\udfe3 Low</option></select>')
 +'</div>'
 +'<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px">'
 +row('Due','<select id="ta-mode" class="sel" onchange="document.getElementById(\'ta-datewrap\').style.visibility=this.value===\'date\'?\'visible\':\'hidden\'"><option value="none">None</option><option value="date">Date</option><option value="asap">ASAP</option></select>')
 +'<div id="ta-datewrap" style="visibility:hidden">'+row('Due date','<input id="ta-date" type="date" class="inp">')+'</div>'
 +row('Time','<input id="ta-time" type="time" class="inp">')
 +'</div>'
 +row('Deadline (optional)','<input id="ta-dl" type="date" class="inp" title="Last day it must be done \u2014 shows as a bar in the calendar">')
 +'<div style="display:grid;grid-template-columns:1fr auto 1fr 1.3fr;gap:10px;align-items:end">'
 +row('Repeat','<select id="ta-recur" class="sel" onchange="todoAddRecurUI()"><option value="none">once</option><option value="daily">daily</option><option value="weekly">weekly</option><option value="monthly">monthly</option><option value="yearly">yearly</option></select>')
 +'<div class="ta-rw" style="visibility:hidden">'
 +row('Every','<div style="display:flex;gap:4px;align-items:center"><input id="ta-every" type="number" min="1" value="1" class="inp" style="width:60px"><span id="ta-unit" style="font-size:10px;color:var(--text3)">day(s)</span></div>')
 +'</div>'
 +'<div id="ta-dowwrap" style="visibility:hidden">'+row('On day','<select id="ta-dow" class="sel">'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(function(n,i){return '<option value="'+i+'">'+n+'</option>';}).join('')+'</select>')+'</div>'
 +'<div class="ta-rw" style="visibility:hidden">'+row('Until (optional)','<input id="ta-until" type="date" class="inp">')+'</div>'
 +'<div class="ta-rw" style="visibility:hidden;grid-column:1/-1"><label style="display:flex;gap:6px;align-items:center;font-size:11px;cursor:pointer"><input id="ta-fromdone" type="checkbox"> นับรอบถัดไปจากวันที่ทำ <span style="font-size:9px;color:var(--text3)">(เช่น บริจาคเลือด: ทำวันที่ 26 → รอบหน้าวันที่ 26)</span></label></div>'
 +'</div>'
 +'</div>'
 +'<div id="ta-err" style="color:var(--error);font-size:10px;min-height:14px;margin-top:6px"></div>'
 +'<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px"><button class="btn btn-ghost" onclick="todoAddClose()">Cancel</button><button class="btn btn-primary" onclick="todoAddSave()"><i class="fa-solid fa-floppy-disk"></i> Save</button></div>'
 +'<div style="font-size:9px;color:var(--text3);margin-top:6px">Enter = Save \u00b7 Esc = Cancel</div>'
 +'</div>';
ov.style.display='flex';
setTimeout(function(){if(prefillISO&&/^\d{4}-\d{2}-\d{2}$/.test(prefillISO)){var dm=document.getElementById('ta-mode');var dd=document.getElementById('ta-date');var dw=document.getElementById('ta-datewrap');if(dm)dm.value='date';if(dw)dw.style.visibility='visible';if(dd)dd.value=prefillISO;}var e=document.getElementById('ta-title');if(e)e.focus();},30);
}
function todoAddClose(){window._cmFromCal=false;var ov=document.getElementById('todo-add-ov');if(ov){ov.style.display='none';ov.innerHTML='';}}
// Nov 10 2026: repeat details in the Add popup (every N, weekday for weekly, until)
function todoAddRecurUI(){var r=(document.getElementById('ta-recur')||{}).value||'none';
 document.querySelectorAll('#todo-add-ov .ta-rw').forEach(function(w){w.style.visibility=r==='none'?'hidden':'visible';});
 var u=document.getElementById('ta-unit');if(u)u.textContent={daily:'day(s)',weekly:'week(s)',monthly:'month(s)',yearly:'year(s)'}[r]||'';
 var dw=document.getElementById('ta-dowwrap');if(dw)dw.style.visibility=r==='weekly'?'visible':'hidden';
 var dd=document.getElementById('ta-date'),ds=document.getElementById('ta-dow');
 if(ds&&!ds._set){ds.value=String((dd&&dd.value?new Date(dd.value+'T00:00:00'):new Date()).getDay());}
 if(ds)ds.onchange=function(){ds._set=1;};}
window.todoAddRecurUI=todoAddRecurUI;
function todoAddSave(){
var g=function(id){var e=document.getElementById(id);return e?String(e.value).trim():'';};
var title=g('ta-title');
if(!title){var er=document.getElementById('ta-err');if(er)er.textContent='Please enter a task name';var te=document.getElementById('ta-title');if(te)te.focus();return;}
var mode=g('ta-mode')||'none', due=g('ta-date');
if(mode==='date'&&!due){var er2=document.getElementById('ta-err');if(er2)er2.textContent='Pick a date (or set Deadline to None/ASAP)';return;}
var recur=g('ta-recur')||'none';
var d0=due?new Date(due+'T00:00:00'):new Date();
var t={id:_todoId(),title:title,note:g('ta-note'),url:g('ta-url'),
 deadline_mode:mode,due_date:mode==='date'?due:'',due_time:g('ta-time'),deadline_date:(g('ta-dl')&&(mode!=='date'||g('ta-dl')>=due))?g('ta-dl'):'',
 recur:recur,recur_every:Math.max(1,parseInt(g('ta-every'))||1),
 recur_dow:(recur==='weekly'&&g('ta-dow')!=='')?parseInt(g('ta-dow')):d0.getDay(),
 recur_dom:d0.getDate(),recur_month:d0.getMonth()+1,recur_until:recur!=='none'?g('ta-until'):'',recur_from_done:recur!=='none'&&!!(document.getElementById('ta-fromdone')||{}).checked,
 category:g('ta-cat')||((D.todo_cats&&D.todo_cats[0])||'Other'),priority:parseInt(g('ta-pri'))||2,
 done:false,done_date:'',link_type:'',link_ref:''};
D.todos.push(t);
var _fc=!!window._cmFromCal;
saveD();
todoAddClose();
if(_fc&&typeof window._dashCalAfterSave==='function'){try{renderTodos();}catch(e){}window._dashCalAfterSave();if(typeof toast==='function')toast('\u2705 Task added');return;}
// keep current order; just highlight the new row so it's easy to find
_todoFreeze();_todoTouched[t.id]=true;
renderTodos();
var r=document.querySelector('#todos-content tr[data-row="'+t.id+'"]');if(r&&r.scrollIntoView){try{r.scrollIntoView({behavior:'smooth',block:'center'});}catch(e){}}
if(typeof toast==='function')toast('\u2705 Task added');
}

function todoSaveAll(){
// Fields already persist on change; this is an explicit confirm-save for peace of mind.
saveD();
if(typeof toast==='function')toast('\u2705 All tasks saved');
}
function delTodo(id){
if(!confirm('Delete this task?'))return;
D.todos=D.todos.filter(function(t){return t.id!==id;});
saveD();renderTodos();
}

function todoSaveField(id,f,el){
var t=(D.todos||[]).find(function(x){return x.id===id;});if(!t)return;
_todoFreeze();_todoTouched[id]=true;
var v=el.value;
if(f==='priority'){t[f]=parseInt(v)||2;}
else if(f==='recur_every'){t[f]=Math.max(1,parseInt(v)||1);}
else if(f==='recur_dow'||f==='recur_dom'||f==='recur_month'){t[f]=parseInt(v)||0;}
else if(f==='due_date'){t[f]=v||'';}
else{t[f]=v;}
// Setting an "until" end date that already passed should stop the task NOW (not only on next
// complete): if the current occurrence's due date is on/after 'until', there are no more
// occurrences to do — mark it done (kept in the list, struck through; history preserved).
if(f==='recur_until'&&t.recur&&t.recur!=='none'&&v&&!t.done){
  var _cur=(t.deadline_mode==='date'&&t.due_date)?t.due_date:'';
  if(_cur&&_cur>v){t.done=true;t.done_date=(_billISO?_billISO(new Date()):new Date().toISOString().slice(0,10));if(typeof toast==='function')toast('\u2705 Recurring ended \u00b7 marked done');}
}
saveD();
if(typeof toast==='function')toast('\u2705 Saved');
if(['deadline_mode','recur','recur_every','due_date','priority','category','recur_until'].indexOf(f)>=0)renderTodos();
}

// Advance a YYYY-MM-DD by the task's recurrence rule. Returns the next ISO date.
function _todoNextDate(t,fromISO){
var base=fromISO?new Date(fromISO+'T00:00:00'):new Date();
var y=base.getFullYear(),m=base.getMonth(),d=base.getDate();
var n=Math.max(1,t.recur_every||1); // interval multiplier (every N units)
if(t.recur==='daily'){var nd=new Date(y,m,d+n);return _billISO(nd);}
if(t.recur==='weekly'){
// v282 (user Oct 14 2026): weekly recurrence lands on a FIXED weekday (recur_dow), not +7 from the
// completion date. 'ทุกวันจันทร์' must stay Monday no matter which day it was completed. Find the
// next occurrence of recur_dow strictly AFTER the base date; for interval n>1 add (n-1) extra weeks.
var tgt=(t.recur_dow==null)?base.getDay():(parseInt(t.recur_dow)||0);
var delta=(tgt-base.getDay()+7)%7; if(delta===0)delta=7;  // always move to the NEXT target weekday
var nd2=new Date(y,m,d+delta+7*(n-1));
return _billISO(nd2);}
if(t.recur==='monthly'){var dom=t.recur_dom||d;var nm=m+n,ny=y;while(nm>11){nm-=12;ny++;}var nd3=new Date(ny,nm,Math.min(dom,dim(ny,nm)));return _billISO(nd3);}
if(t.recur==='yearly'){var mo=(t.recur_month||1)-1,dom2=t.recur_dom||d;var nd4=new Date(y+n,mo,Math.min(dom2,dim(y+n,mo)));return _billISO(nd4);}
return '';
}
// Expand a recurring task into all occurrence dates within [fromISO,toISO] (inclusive).
// Google-Calendar-style: a recurring task with no recur_until repeats indefinitely; we only
// materialise the dates that fall inside the visible window. Non-recurring tasks return their
// single due_date if it lies in range. Respects recur_until (stop after that date).
function _todoOccInRange(t,fromISO,toISO){
  var out=[];
  if(t.deadline_mode!=='date'||!t.due_date)return out;
  var until=(t.recur&&t.recur!=='none'&&t.recur_until)?t.recur_until:null;
  if(!t.recur||t.recur==='none'){ if(t.due_date>=fromISO&&t.due_date<=toISO)out.push(t.due_date); return out; }
  // Walk from the task's current due_date forward. Cap iterations for safety.
  var cur=t.due_date, guard=0;
  // If the first due is already past the window end, nothing to show.
  while(cur&&cur<=toISO&&guard<800){
    guard++;
    if(until&&cur>until)break;
    if(cur>=fromISO&&cur<=toISO)out.push(cur);
    var nx=_todoNextDate(t,cur);
    if(!nx||nx<=cur)break; // safety: no progress
    cur=nx;
  }
  return out;
}
// Inverse of _todoNextDate: the PREVIOUS occurrence (roll back N units). Used to undo a completion
// that advanced the due date, when the log has no stored occurrence date to restore.
function _todoPrevDate(t,fromISO){
var base=fromISO?new Date(fromISO+'T00:00:00'):new Date();
var y=base.getFullYear(),m=base.getMonth(),d=base.getDate();
var n=Math.max(1,t.recur_every||1);
if(t.recur==='daily'){return _billISO(new Date(y,m,d-n));}
if(t.recur==='weekly'){return _billISO(new Date(y,m,d-7*n));}
if(t.recur==='monthly'){var dom=t.recur_dom||d;var nm=m-n,ny=y;while(nm<0){nm+=12;ny--;}return _billISO(new Date(ny,nm,Math.min(dom,dim(ny,nm))));}
if(t.recur==='yearly'){var mo=(t.recur_month||1)-1,dom2=t.recur_dom||d;return _billISO(new Date(y-n,mo,Math.min(dom2,dim(y-n,mo))));}
return '';
}

// Complete a task. Recurring tasks roll forward to the next occurrence (stay open);
// one-time tasks are marked done.
function todoComplete(id){
var t=(D.todos||[]).find(function(x){return x.id===id;});if(!t)return;
var todayISO=_billISO(new Date());
// Show a date-picker overlay (default today) so the user can set the completion date — supports
// backlogging. Confirm calls todoConfirmComplete(id, iso); Cancel leaves the task unchanged.
var _ov=document.getElementById('todo-done-ov');if(_ov)_ov.remove();
var ov=document.createElement('div');ov.id='todo-done-ov';
ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px';
ov.innerHTML='<div style="background:var(--bg);border:1px solid var(--border);border-radius:10px;max-width:340px;width:100%;box-shadow:0 12px 40px rgba(0,0,0,.3)">'+
'<div style="padding:12px 16px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:8px"><i class="fa-solid fa-circle-check" style="color:var(--success)"></i><span style="font-weight:700;font-size:13px">Complete task</span></div>'+
'<div style="padding:16px;display:flex;flex-direction:column;gap:10px"><div style="font-size:11px;color:var(--text2)">'+esc(t.title||'')+'</div>'+
'<label style="font-size:10px;color:var(--text2)">Completed on</label>'+
'<input type="date" id="todo-done-date" value="'+todayISO+'" style="font-size:13px;padding:6px 8px">'+
'<div style="font-size:9px;color:var(--text3)">Recurring tasks roll to the next occurrence from this date.</div></div>'+
'<div style="padding:12px 16px;border-top:1px solid var(--border);display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-ghost" onclick="todoCancelComplete()">Cancel</button><button class="btn btn-primary" onclick="todoConfirmComplete(\''+t.id+'\')"><i class="fa-solid fa-check"></i> Complete</button></div>'+
'</div>';
document.body.appendChild(ov);
ov.addEventListener('mousedown',function(e){if(e.target===ov)todoCancelComplete();});
var di=document.getElementById('todo-done-date');if(di){di.focus();}
}
function todoCancelComplete(){var ov=document.getElementById('todo-done-ov');if(ov)ov.remove();renderTodos();}
function todoConfirmComplete(id){
var t=(D.todos||[]).find(function(x){return x.id===id;});if(!t){todoCancelComplete();return;}
var todayISO=_billISO(new Date());
var di=document.getElementById('todo-done-date');
var doneISO=(di&&di.value)?di.value:todayISO;
if(!/^\d{4}-\d{2}-\d{2}$/.test(doneISO))doneISO=todayISO;
var _ov=document.getElementById('todo-done-ov');if(_ov)_ov.remove();
if(!D.todo_log)D.todo_log=[];
var wasRecurring=!!(t.recur&&t.recur!=='none');
var occDue=(t.deadline_mode==='date'&&t.due_date)?t.due_date:'';
D.todo_log.push({id:_todoId(),todo_id:t.id,title:t.title||'',category:t.category||'',
priority:t.priority||2,done_date:doneISO,due_date:occDue,recurring:wasRecurring,recur:t.recur||'none',recur_every:t.recur_every||1,recur_dow:t.recur_dow||0,recur_dom:t.recur_dom||1,recur_month:t.recur_month||1});
if(wasRecurring){
// Roll forward from the COMPLETION date (or a later existing due date), so the next occurrence
// follows when it was actually done — supports backlogging.
// v294 (user Oct 19 2026): 'every N days' (daily) counts N days from the DONE date — a "do again N days
// AFTER I did it" cadence (e.g. clean the fountain every 7 days). Doing it early (done 19 while due 20)
// must make the next one 19+7=26, NOT 20+7=27. Weekly/monthly/yearly keep anchoring to their fixed
// weekday/day-of-month, so for those we roll from the later of the due date or the done date.
var from=(t.recur==='daily'||t.recur_from_done)?doneISO:((occDue&&occDue>doneISO)?occDue:doneISO);
// Dec 28 2026: 'นับจากวันที่ทำ' → next = done date + N (re-anchor day-of-month/weekday/month to the done date)
if(t.recur_from_done&&t.recur!=='daily'){var _dd=new Date(doneISO+'T00:00:00');t.recur_dom=_dd.getDate();t.recur_dow=_dd.getDay();t.recur_month=_dd.getMonth()+1;}
var next=_todoNextDate(t,from);
// Stop recurring once the next occurrence would fall past the "until" end date — mark done
// instead of rolling forever (keeps the task + its history, just no new occurrences).
if(next&&t.recur_until&&next>t.recur_until){
t.done=true;t.done_date=doneISO;toast('\u2705 Done \u00b7 recurring ended '+fmtDate(t.recur_until));}
else if(next){t.due_date=next;t.deadline_mode='date';toast('\u2705 Logged \u00b7 rolled to '+fmtDate(next));}
else{t.done=true;t.done_date=doneISO;toast('\u2705 Done');}
}else{
t.done=true;t.done_date=doneISO;toast('\u2705 Done');
}
saveD();renderTodos();if(typeof renderDashCalendar==='function'){try{renderDashCalendar();}catch(e){}}
}

// ===== Cancel a single occurrence (recurring continues) =====
// Cancels ONLY this round's occurrence. Recurring tasks roll forward to the next occurrence
// exactly like completing does, so the series stays alive. The cancelled occurrence is written
// to todo_log with cancelled:true so it shows in Completion History; a non-recurring task is
// flagged done+cancelled so it stays in the table (greyed/struck/italic) instead of vanishing.
function todoCancelOccurrence(id,occISO){
var t=(D.todos||[]).find(function(x){return x.id===id;});if(!t)return;
var todayISO=_billISO(new Date());
if(!D.todo_log)D.todo_log=[];
var wasRecurring=!!(t.recur&&t.recur!=='none');
// The occurrence being cancelled: the explicit date passed from the calendar popup, else the task's own due date.
var occDue=occISO||((t.deadline_mode==='date'&&t.due_date)?t.due_date:'');
// Record this specific cancelled occurrence date so the calendar can still show it (struck), even for
// recurring tasks whose due_date rolls forward to the next occurrence.
if(occDue){if(!Array.isArray(t.cancelled_occ))t.cancelled_occ=[];if(t.cancelled_occ.indexOf(occDue)<0)t.cancelled_occ.push(occDue);}
D.todo_log.push({id:_todoId(),todo_id:t.id,title:t.title||'',category:t.category||'',
priority:t.priority||2,done_date:todayISO,due_date:occDue,cancelled:true,recurring:wasRecurring,recur:t.recur||'none',recur_every:t.recur_every||1,recur_dow:t.recur_dow||0,recur_dom:t.recur_dom||1,recur_month:t.recur_month||1});
if(wasRecurring){
var from=(t.recur==='daily')?(occDue||todayISO):((occDue&&occDue>todayISO)?occDue:todayISO);
var next=_todoNextDate(t,from);
if(next&&t.recur_until&&next>t.recur_until){t.done=true;t.cancelled=true;t.done_date=todayISO;toast('\u2715 Cancelled \u00b7 recurring ended '+fmtDate(t.recur_until));}
else if(next){t.due_date=next;t.deadline_mode='date';toast('\u2715 Cancelled this round \u00b7 next '+fmtDate(next));}
else{t.done=true;t.cancelled=true;t.done_date=todayISO;toast('\u2715 Cancelled');}
}else{
t.done=true;t.cancelled=true;t.done_date=todayISO;toast('\u2715 Cancelled');
}
saveD();renderTodos();if(typeof renderDashCalendar==='function'){try{renderDashCalendar();}catch(e){}}
}

function todoReopen(id){
var t=(D.todos||[]).find(function(x){return x.id===id;});if(!t)return;
t.done=false;t.done_date='';
t.cancelled=false;
// Find the newest log entry for this task (the occurrence being reopened) so we can restore its date.
var _li=-1;if(D.todo_log&&D.todo_log.length){for(var i=D.todo_log.length-1;i>=0;i--){if(D.todo_log[i].todo_id===t.id){_li=i;break;}}}
var _L=(_li>=0)?D.todo_log[_li]:null;
var _occDate=_L?(_L.due_date||_L.done_date):'';
// Drop just this occurrence's date from cancelled_occ (not the whole array) so other cancelled rounds stay.
if(_occDate&&Array.isArray(t.cancelled_occ)){t.cancelled_occ=t.cancelled_occ.filter(function(d){return d!==_occDate;});}
else if(Array.isArray(t.cancelled_occ)){t.cancelled_occ=[];}
// Recurring: roll the live due_date BACK to the reopened occurrence so it reappears on that date
// (completion/cancel had advanced it to the next occurrence). One-time: just un-done above.
var _wasRecurring=!!(_L&&_L.recurring)||!!(t.recur&&t.recur!=='none');
if(_wasRecurring&&_occDate){t.due_date=_occDate;t.deadline_mode='date';}
// Remove the log entry for this reopened occurrence.
if(_li>=0)D.todo_log.splice(_li,1);
saveD();renderTodos();if(typeof renderDashCalendar==='function'){try{renderDashCalendar();}catch(e){}}
}

// Undo a specific completion from history. Removes the log entry and restores the task:
// recurring → roll the task's due_date BACK to the completed occurrence's date (re-open it);
// one-time → mark not-done again. Safe if the task was since deleted (just drops the log row).
function todoUndoLog(logId){
if(!D.todo_log)return;
var idx=-1;for(var i=0;i<D.todo_log.length;i++){if(D.todo_log[i].id===logId){idx=i;break;}}
if(idx<0)return;
var L=D.todo_log[idx];
var t=(D.todos||[]).find(function(x){return x.id===L.todo_id;});
if(!confirm('Undo completion of "'+(L.title||'task')+'"'+(L.done_date?' (done '+fmtDate(L.done_date)+')':'')+'?'))return;
if(t){
t.cancelled=false;
// If this log entry was a cancelled occurrence, drop its date from cancelled_occ so the calendar
// stops drawing the struck copy (otherwise undo shows the live row AND the struck one = 2 rows).
if(L.cancelled&&Array.isArray(t.cancelled_occ)){var _cd=L.due_date||L.done_date;t.cancelled_occ=t.cancelled_occ.filter(function(d){return d!==_cd;});}
if(L.recurring){
// Roll the task's due date BACK to the completed occurrence. Prefer the logged occurrence date;
// if it wasn't stored, step the current (advanced) due date back one interval so undo reverses
// the forward roll that completion applied.
if(L.due_date){t.due_date=L.due_date;t.deadline_mode='date';}
else{var _tmpl={recur:L.recur||t.recur,recur_every:L.recur_every||t.recur_every,recur_dow:(L.recur_dow!=null?L.recur_dow:t.recur_dow),recur_dom:(L.recur_dom!=null?L.recur_dom:t.recur_dom),recur_month:(L.recur_month!=null?L.recur_month:t.recur_month)};
var _pv=(t.deadline_mode==='date'&&t.due_date)?_todoPrevDate(_tmpl,t.due_date):'';
if(_pv){t.due_date=_pv;t.deadline_mode='date';}}
t.done=false;t.done_date='';
}else{
t.done=false;t.done_date='';
}
}
D.todo_log.splice(idx,1);
saveD();renderTodos();if(typeof renderDashCalendar==='function'){try{renderDashCalendar();}catch(e){}}
toast('\u21a9\ufe0f Completion undone');
}
// Edit a history entry's Done-on or Was-due date (backlogging fixes). For recurring entries,
// editing the Done-on date re-rolls the task's NEXT due date from the corrected completion date.
function todoEditLog(logId,field,el){
if(!D.todo_log)return;var L=D.todo_log.find(function(x){return x.id===logId;});if(!L)return;
var iso=el.value||'';// native date → YYYY-MM-DD
if(field==='done_date')L.done_date=iso;else if(field==='due_date')L.due_date=iso;
// If recurring, recompute the task's next due from the corrected completion date (latest wins).
if(field==='done_date'&&L.recurring&&L.todo_id){
var t=(D.todos||[]).find(function(x){return x.id===L.todo_id;});
if(t&&iso){var tmpl={recur:L.recur||t.recur,recur_every:L.recur_every||t.recur_every,recur_dow:(L.recur_dow!=null?L.recur_dow:t.recur_dow),recur_dom:(L.recur_dom!=null?L.recur_dom:t.recur_dom),recur_month:(L.recur_month!=null?L.recur_month:t.recur_month)};
var nx=_todoNextDate(tmpl,iso);if(nx&&!t.done){t.due_date=nx;t.deadline_mode='date';}}
}
saveD();renderTodos();if(typeof toast==='function')toast('\u2705 History updated');
}


// Urgency rank for sorting: overdue(0) < today(1) < asap(2) < soon(3) < later(4) < none(5) < done(9)
function _todoRank(t,today){
if(t.done)return 9;
if(t.deadline_mode==='asap')return 0;// ASAP on top — act now, no specific date
if(t.deadline_mode!=='date'||!t.due_date)return 5;
var diff=Math.round((new Date(t.due_date+'T00:00:00')-today)/86400000);if(diff<0&&t.deadline_date&&new Date(t.deadline_date+'T00:00:00')>=today)diff=0;
if(diff<0)return 1;if(diff===0)return 2;if(diff<=7)return 3;return 4;
}
// Effective due timestamp for within-band date ordering (ASAP/none sort last within their band).
function _todoDueMs(t){if(t.deadline_mode==='date'&&t.due_date){return new Date(t.due_date+'T00:00:00').getTime();}return Infinity;}
// Urgency+Priority rank: Overdue FIRST, then ASAP, then due today/soon/upcoming/none.
// (Differs from _todoRank, which puts ASAP above overdue.) Used by the 'urgent_priority' sort mode;
// within each band the comparator then sorts by priority (High→Low) and due date.
function _todoRankUP(t,today){
  if(t.done)return 9;
  if(t.deadline_mode==='date'&&t.due_date){
    var diff=Math.round((new Date(t.due_date+'T00:00:00')-today)/86400000);if(diff<0&&t.deadline_date&&new Date(t.deadline_date+'T00:00:00')>=today)diff=0;
    if(diff<0)return 0;           // Overdue first
    if(t.deadline_mode==='asap')return 1;
    if(diff===0)return 2;if(diff<=7)return 3;return 4;
  }
  if(t.deadline_mode==='asap')return 1;// ASAP (no date) after overdue
  return 5;
}

function _todoStatusBadge(t,today){
if(t.done&&t.cancelled)return '<span style="color:var(--text3);font-style:italic">\u2715 \u0e22\u0e01\u0e40\u0e25\u0e34\u0e01'+(t.done_date?' '+fmtDate(t.done_date):'')+'</span>';
if(t.done)return '<span style="color:var(--success)">\u2705 Done'+(t.done_date?' '+fmtDate(t.done_date):'')+'</span>';
if(t.deadline_mode==='asap')return '<span style="color:var(--error);font-weight:700">\u2757 ASAP</span>';
if(t.deadline_mode!=='date'||!t.due_date)return '<span style="color:var(--text3)">\u2014 no deadline</span>';
var diff=Math.round((new Date(t.due_date+'T00:00:00')-today)/86400000);if(diff<0&&t.deadline_date&&new Date(t.deadline_date+'T00:00:00')>=today)return '<span style="color:var(--warning);font-weight:600">\u23f3 by '+fmtDate(t.deadline_date)+'</span>';
if(diff<0)return '<span style="color:var(--error);font-weight:600">\u26a0\ufe0f Overdue '+(-diff)+'d</span>';
if(diff===0)return '<span style="color:#dc2626;font-weight:700">\ud83d\udccc Due today</span>';
if(diff<=7)return '<span style="color:var(--warning);font-weight:600">\ud83d\udd14 Due in '+diff+'d</span>';
return '<span style="color:var(--primary)">\ud83d\udcc5 in '+diff+'d</span>';
}

function _todoRecurLabel(t){
if(!t.recur||t.recur==='none')return '';
var DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
var s='';var n=Math.max(1,t.recur_every||1);var ev=(n>1?'every '+n+' ':'');
if(t.recur==='daily')s=(n>1?'every '+n+' days':'daily');
else if(t.recur==='weekly')s=ev+(n>1?'weeks':'weekly')+' \u00b7 '+DOW[t.recur_dow||0];
else if(t.recur==='monthly')s=ev+(n>1?'months':'monthly')+' \u00b7 day '+(t.recur_dom||1);
else if(t.recur==='yearly')s=ev+(n>1?'years':'yearly')+' \u00b7 '+MON[(t.recur_month||1)-1]+' '+(t.recur_dom||1);
return '<span style="font-size:8px;color:var(--primary);background:var(--primary-bg,rgba(59,130,246,0.1));padding:1px 5px;border-radius:4px">\ud83d\udd01 '+s+'</span>';
}

// Context-link options: bills (monthly/yearly/installment names) + cards.

// ---- To-Do calm summary (Oct 9 2026) ----
var _todoEditOpen={};
function todoEditToggle(id){ _todoEditOpen[id]=!_todoEditOpen[id]; var el=document.getElementById('tedit_'+id); if(el) el.style.display=_todoEditOpen[id]?'grid':'none'; var c=document.getElementById('tcar_'+id); if(c) c.style.transform='rotate('+(_todoEditOpen[id]?'90':'0')+'deg)'; }
// v288 (user Oct 14 2026): per-column chip builders so the task list shows REAL columns
// (Task / Category / Priority / Deadline / Status / Delete) instead of cramming everything into
// one left cell. Each returns a bare chip (or '' / dash) for its own <td>.
function _tdCat(t){ return t.category?'<span class="tchip">'+esc(t.category)+'</span>':'<span style="color:var(--text3)">\u2014</span>'; }
function _tdPri(t){ if(t.priority===1)return '<span class="tchip t-hi">\ud83d\udd34 High</span>'; if(t.priority===3)return '<span class="tchip">\u26aa Low</span>'; return '<span class="tchip">\ud83d\udfe1 Med</span>'; }
function _tdDue(t,MON,DOW){
 var out=[];
 var dl='';
 if(t.deadline_mode==='date'&&t.due_date){ var d=t.due_date.split('-'); dl='\ud83d\udcc5 '+(+d[2])+' '+MON[(+d[1])-1]+(+d[0]!==new Date().getFullYear()?' '+d[0]:''); }
 else if(t.deadline_mode==='asap') dl='\u26a1 ASAP';
 if(t.due_time) dl+=(dl?' ':'\u23f0 ')+esc(String(t.due_time).slice(0,5));
 if(dl) out.push('<span class="tchip">'+dl+'</span>');
 if(t.recur&&t.recur!=='none'){
  var n=+(t.recur_every||1), u={daily:'\u0e27\u0e31\u0e19',weekly:'\u0e2a\u0e31\u0e1b\u0e14\u0e32\u0e2b\u0e4c',monthly:'\u0e40\u0e14\u0e37\u0e2d\u0e19',yearly:'\u0e1b\u0e35'}[t.recur]||'';
  var r='\ud83d\udd01 '+(n>1?'\u0e17\u0e38\u0e01 '+n+' '+u:{daily:'\u0e17\u0e38\u0e01\u0e27\u0e31\u0e19',weekly:'\u0e17\u0e38\u0e01\u0e2a\u0e31\u0e1b\u0e14\u0e32\u0e2b\u0e4c',monthly:'\u0e17\u0e38\u0e01\u0e40\u0e14\u0e37\u0e2d\u0e19',yearly:'\u0e17\u0e38\u0e01\u0e1b\u0e35'}[t.recur]);
  if(t.recur==='weekly') r+=' ('+DOW[t.recur_dow||0]+')';
  if(t.recur_from_done&&t.recur!=='daily') r+=' (\u0e19\u0e31\u0e1a\u0e08\u0e32\u0e01\u0e27\u0e31\u0e19\u0e17\u0e35\u0e48\u0e17\u0e33)'; else if(t.recur==='monthly') r+=' (\u0e27\u0e31\u0e19\u0e17\u0e35\u0e48 '+(t.recur_dom||1)+')';
  out.push('<span class="tchip">'+r+'</span>');
 }
 if(t.link) out.push('<span class="tchip">\ud83d\udd17 link</span>');
 return out.length?out.join(' '):'<span style="color:var(--text3)">\u2014</span>';
}
function _todoSummary(t,MON,DOW){
 // v292 (user Oct 18 2026): the second row shows ONLY the link (if any). Category/Priority/Deadline AND
 // recurrence are already in their own columns (recurrence renders inside the Deadline column via _tdDue),
 // so repeating them here was pure duplication. Keep the row minimal — just a link chip when present.
 var p=[];
 if(t.link) p.push('<span class="tchip">\ud83d\udd17 '+esc(String(t.link).replace(/^\w+:/,''))+'</span>');
 return p.length?p.join(''):'';
}
window.todoEditToggle=todoEditToggle;window.addTodo=addTodo;
function _todoLinkOptions(t){
var h='<option value="">\u2014 no link</option>';
var groups=[];
if(D.cards&&D.cards.length)groups.push(['card',D.cards.map(function(c){return c.name;})]);
var billNames=[];
(D.monthly||[]).forEach(function(b){if(b.name)billNames.push(b.name);});
(D.yearly||[]).forEach(function(b){if(b.name)billNames.push(b.name);});
(D.installments||[]).forEach(function(b){if(b.name)billNames.push(b.name);});
if(billNames.length)groups.push(['bill',billNames]);
groups.forEach(function(g){
h+='<optgroup label="'+(g[0]==='card'?'Cards':'Bills')+'">';
g[1].forEach(function(nm){
var val=g[0]+'::'+nm;var cur=(t.link_type&&t.link_ref)?(t.link_type+'::'+t.link_ref):'';
h+='<option value="'+esc(val)+'"'+(cur===val?' selected':'')+'>'+esc(nm)+'</option>';
});
h+='</optgroup>';
});
return h;
}

function todoSaveLink(id,el){
var t=(D.todos||[]).find(function(x){return x.id===id;});if(!t)return;
_todoFreeze();_todoTouched[id]=true;
var v=el.value;
if(!v){t.link_type='';t.link_ref='';}
else{var p=v.split('::');t.link_type=p[0]||'';t.link_ref=p.slice(1).join('::')||'';}
saveD();
}

function renderTodos(){
var el=document.getElementById('todos-content');if(!el)return;
if(!D){el.innerHTML='<p class="text-muted">No data.</p>';return;}
if(!D.todos)D.todos=[];
var today=new Date();today.setHours(0,0,0,0);

var items=D.todos.slice().filter(function(t){
if(_todoSearch&&!_todoMatch(t,_todoSearch))return false;
if(_todoCatFilter&&(t.category||'')!==_todoCatFilter)return false;
if(_todoFilter==='all')return true;
if(_todoFilter==='open')return !t.done||!!t.cancelled;
if(_todoFilter==='done')return !!t.done&&!t.cancelled;
// Urgency-band filters apply to OPEN tasks only (done tasks are history). Cancelled-this-round stays visible.
if(t.done&&!t.cancelled)return false;
if(t.done&&t.cancelled)return (_todoFilter==='all'||_todoFilter==='open');
var rk=_todoRank(t,today);// 0 asap,1 overdue,2 today,3 soon,4 upcoming/later,5 none
if(_todoFilter==='asap')return rk===0;
if(_todoFilter==='overdue')return rk===1;
if(_todoFilter==='today')return rk===2;
if(_todoFilter==='soon')return rk===3;
if(_todoFilter==='upcoming')return rk===4;
return true;
});
var _c=function(a,b){var r=0;
if(_todoSort==='urgency'){r=_todoRank(a,today)-_todoRank(b,today);if(r===0)r=_todoDueMs(a)-_todoDueMs(b);}
else if(_todoSort==='urgent_priority'){r=_todoRankUP(a,today)-_todoRankUP(b,today);if(r===0)r=(a.priority||2)-(b.priority||2);if(r===0)r=_todoDueMs(a)-_todoDueMs(b);}
else if(_todoSort==='due')r=((a.due_date||'zzzz')).localeCompare(b.due_date||'zzzz');
else if(_todoSort==='priority')r=(a.priority||2)-(b.priority||2);
else if(_todoSort==='name')r=(a.title||'').localeCompare(b.title||'');
else if(_todoSort==='category')r=(a.category||'').localeCompare(b.category||'');
if(r===0){r=_todoRank(a,today)-_todoRank(b,today);if(r===0)r=_todoDueMs(a)-_todoDueMs(b);}
return _todoAsc?r:-r;
};
// Sort freeze: while you are editing, rows keep the order they had when editing began, so a
// re-render (after a save) never makes the row you're typing in jump away. Fresh order is
// applied on: Re-sort button, header click, sort-mode change, filter change, or leaving the page.
if(_todoFrozen){
  var _pos={};_todoFrozen.forEach(function(id,ix){_pos[id]=ix;});
  items.sort(function(a,b){
    var pa=(a.id in _pos)?_pos[a.id]:1e9, pb=(b.id in _pos)?_pos[b.id]:1e9;
    if(pa!==pb) return pa-pb;
    return _c(a,b);                      // brand-new rows (not in snapshot) go to the end
  });
}else{
  items.sort(_c);
}

var openCount=D.todos.filter(function(t){return !t.done;}).length;
var overdue=D.todos.filter(function(t){return !t.done&&t.deadline_mode==='date'&&t.due_date&&(new Date((t.deadline_date||t.due_date)+'T00:00:00')<today);}).length;
// Summary-card band counts (reuse _todoRank: 0 asap,1 overdue,2 today,3 soon)
var _sumAsap=0,_sumToday=0,_sumSoon=0;
D.todos.forEach(function(t){if(t.done)return;var rk=_todoRank(t,today);if(rk===0)_sumAsap++;else if(rk===2)_sumToday++;else if(rk===3)_sumSoon++;});
// Completions in the last 30 days from todo_log
var _done30=0;(function(){var cut=new Date(today.getTime()-30*86400000);(D.todo_log||[]).forEach(function(L){if(!L.done_date)return;var dd=new Date(L.done_date+'T00:00:00');if(!isNaN(dd.getTime())&&dd>=cut)_done30++;});})();

var catOpts=function(sel){return (D.todo_cats||['Other']).slice().sort(function(a,b){return a.localeCompare(b);}).map(function(c){
return '<option'+(sel===c?' selected':'')+'>'+esc(c)+'</option>';}).join('');};

var h='<div class="card">';
h+='<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">';
h+='<h2 style="margin:0"><i class="fa-solid fa-list-check"></i> To-Do</h2>';
h+='<span style="flex:1"></span>';
h+='<button class="btn btn-primary" style="font-size:11px;padding:4px 12px" onclick="addTodo()"><i class="fa-solid fa-plus"></i> Add Task</button>';

h+='<button class="btn btn-ghost" style="font-size:10px;padding:4px 10px" onclick="exportTrxExcel(\'todos\')" title="Export To-Do list to Excel"><i class="fa-solid fa-download"></i> Excel</button>';
h+='<button class="btn btn-ghost" style="font-size:10px;padding:4px 10px" onclick="document.getElementById(\'imp-todos\').click()" title="Import To-Do list from Excel (adds rows)"><i class="fa-solid fa-upload"></i> Import</button>';
h+='<input type="file" id="imp-todos" accept=".xlsx,.xls" style="display:none" onchange="importTrxExcel(\'todos\',event)">';
h+='</div>';

// ===== Summary card (6 tiles) =====
var _tile=function(label,val,color,bg){return '<div style="flex:1;min-width:88px;background:'+(bg||'var(--bg3)')+';border-radius:8px;padding:10px 12px;text-align:center"><div style="font-size:20px;font-weight:700;line-height:1.1;color:'+(color||'var(--text)')+'">'+val+'</div><div style="font-size:10px;color:var(--text3);margin-top:2px">'+label+'</div></div>';};
h+='<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">';
h+=_tile('Open',openCount,'var(--text)',null);
h+=_tile('\u26a1 ASAP',_sumAsap,_sumAsap?'var(--warning)':'var(--text3)',_sumAsap?'rgba(245,158,11,0.10)':null);
h+=_tile('\ud83d\udd34 Overdue',overdue,overdue?'var(--error)':'var(--text3)',overdue?'rgba(220,38,38,0.08)':null);
h+=_tile('\ud83d\udccc Due today',_sumToday,_sumToday?'var(--accent)':'var(--text3)',_sumToday?'rgba(59,130,246,0.10)':null);
h+=_tile('\ud83d\udd1c Due in 7d',_sumSoon,'var(--text)',null);
h+=_tile('\u2705 Done (30d)',_done30,_done30?'var(--success)':'var(--text3)',_done30?'rgba(16,185,129,0.10)':null);
h+='</div>';

// ===== Category breakdown (open tasks by category) =====
(function(){
var open=D.todos.filter(function(t){return !t.done;});
var map={};
open.forEach(function(t){var k=(t.category||'\u2014');if(!map[k])map[k]={n:0,od:0};map[k].n++;
var rk=_todoRank(t,today);if(rk===1)map[k].od++;});
var keys=Object.keys(map).sort(function(a,b){return map[b].n-map[a].n||a.localeCompare(b);});
h+='<div style="margin-bottom:12px">';
h+='<button class="btn btn-ghost" style="font-size:11px;padding:4px 10px" onclick="toggleTodoCat()"><i class="fa-solid fa-chevron-'+(_todoCatOpen?'down':'right')+'"></i> By category ('+keys.length+')</button>';
if(_todoCatOpen){
if(!keys.length){h+='<div style="font-size:11px;color:var(--text3);padding:6px 4px">No open tasks.</div>';}
else{
h+='<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">';
keys.forEach(function(k){var m=map[k];
h+='<div style="background:var(--bg3);border-radius:6px;padding:6px 12px;font-size:11px"><span style="color:var(--text3)">'+esc(k)+'</span> <b>'+m.n+'</b>'+(m.od?' <span style="color:var(--error)" title="overdue">\u25cf'+m.od+'</span>':'')+'</div>';});
h+='</div>';}
}
h+='</div>';
})();

// Nov 10 2026: grouped pill filters (Status | When) + tools row (search, category, sort)
var _pill=function(c){var on=_todoFilter===c[0];
 return '<button onclick="setTodoFilter(\''+c[0]+'\')" style="font-size:11px;padding:3px 12px;border-radius:999px;cursor:pointer;border:1px solid '+(on?'var(--primary)':'var(--border)')+
 ';background:'+(on?'color-mix(in srgb, var(--primary) 14%, transparent)':'transparent')+';color:'+(on?'var(--primary)':'var(--text2,var(--text))')+';font-weight:'+(on?'700':'500')+'">'+c[1]+'</button>';};
var _grp=function(lbl,arr){return '<span style="display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap"><span style="font-size:9px;font-weight:700;color:var(--text3);letter-spacing:.5px">'+lbl+'</span>'+arr.map(_pill).join('')+'</span>';};
h+='<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;margin:6px 0">';
h+=_grp('STATUS',[['open','Open'],['done','Done'],['all','All']]);
h+='<span style="width:1px;height:18px;background:var(--border)"></span>';
h+=_grp('WHEN',[['asap','\u2757 ASAP'],['overdue','\u26a0\ufe0f Overdue'],['today','\ud83d\udccc Today'],['soon','\ud83d\udd14 Soon'],['upcoming','\ud83d\udcc5 Upcoming']]);
h+='</div>';
h+='<div class="filterbar" style="gap:8px;align-items:center">';
// Category filter dropdown (combines with the status chips above).
var _tcats=(D.todo_cats||[]).slice().sort(function(a,b){return a.localeCompare(b);});
var _sortOpts=[['urgent_priority','\ud83d\udd25 Overdue > ASAP > Priority'],['urgency','Urgency'],['priority','Priority'],['due','Due date'],['name','Task name'],['category','Category']];
h+='<span class="todo-search-wrap"><i class="fa-solid fa-magnifying-glass"></i><input id="todo-search" type="search" placeholder="ค้นหา task / note / category" value="'+esc(_todoSearch)+'" oninput="setTodoSearch(this.value)" onkeydown="if(event.key===\'Escape\')clearTodoSearch()">'+(_todoSearch?'<button class="todo-search-x" title="ล้าง" onclick="clearTodoSearch()">\u00d7</button>':'')+'</span>';
h+='<select class="sel" style="font-size:10px;padding:2px 8px" onchange="setTodoCatFilter(this.value)" title="Filter by category"><option value="">All categories</option>'+_tcats.map(function(cn){return '<option value="'+esc(cn)+'"'+(_todoCatFilter===cn?' selected':'')+'>'+esc(cn)+'</option>';}).join('')+'</select>';
h+='<span style="flex:1"></span>';
h+='<label style="font-size:10px;color:var(--text3)"><i class="fa-solid fa-arrow-down-wide-short"></i> Sort</label><select class="sel" style="font-size:10px;padding:2px 8px" onchange="setTodoSortMode(this.value)" title="Sort order">'+_sortOpts.map(function(o){return '<option value="'+o[0]+'"'+(_todoSort===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select>';
h+='</div>';

if(!items.length&&_todoSearch){h+='<p class="text-muted" style="font-size:12px;padding:10px 0">ไม่พบ task ที่ตรงกับ "'+esc(_todoSearch)+'" — <a href="#" onclick="clearTodoSearch();return false;">ล้างคำค้น</a></p>';}
else if(!items.length){
h+='<p class="text-muted" style="font-size:11px">'+(D.todos.length?'No tasks match this filter.':'No tasks yet \u2705')+'</p>';
h+='</div>';
el.innerHTML=h;return;
}

var _ar=function(col){return _todoSort===col?(_todoAsc?' \u25b2':' \u25bc'):'';};
if(_todoFrozen){h+='<div style="display:flex;align-items:center;gap:8px;font-size:10px;color:var(--text3);background:var(--primary-bg,rgba(79,70,229,.08));border-radius:6px;padding:5px 10px;margin:6px 0"><i class="fa-solid fa-lock"></i> Order paused while you edit (edited rows outlined)<span style="flex:1"></span><button class="btn btn-primary" style="font-size:10px;padding:3px 10px" onclick="todoResort()"><i class="fa-solid fa-arrow-down-wide-short"></i> Re-sort now</button></div>';}
h+='<div class="todo-fit"><table class="tbl todo-tbl" style="font-size:11px;width:100%"><thead><tr>'+
'<th style="text-align:left"><span style="cursor:pointer" onclick="setTodoSort(\'name\')">Task'+_ar('name')+'</span></th>'+'<th style="cursor:pointer;white-space:nowrap" onclick="setTodoSort(\'category\')">Category'+_ar('category')+'</th>'+'<th style="cursor:pointer;white-space:nowrap" onclick="setTodoSort(\'priority\')">Priority'+_ar('priority')+'</th>'+'<th style="white-space:nowrap">Due</th>'+
'<th class="todo-st" style="cursor:pointer;width:150px" onclick="setTodoSort(\'urgency\')">Status'+_ar('urgency')+'</th>'+
'<th style="width:40px"></th></tr></thead><tbody>';

var DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

items.forEach(function(t){
var overdueRow=!t.done&&t.deadline_mode==='date'&&t.due_date&&(new Date((t.deadline_date||t.due_date)+'T00:00:00')<today);
var dueToday=!t.done&&t.deadline_mode==='date'&&t.due_date&&(Math.round((new Date(t.due_date+'T00:00:00')-today)/86400000)===0);
var rowStyle=t.done?'opacity:.55;':(overdueRow?'background:rgba(220,38,38,0.06);box-shadow:inset 3px 0 0 var(--error)':(dueToday?'background:rgba(245,158,11,0.08);box-shadow:inset 3px 0 0 var(--warning)':((t.deadline_mode==='asap')?'background:rgba(220,38,38,0.06);box-shadow:inset 3px 0 0 var(--error)':'')));

// Deadline editor cell — mode dropdown + conditional date/time or recurrence day pickers.
var dlCell='<select class="sel" data-tid="'+t.id+'" data-tf="deadline_mode" onchange="todoSaveField(\''+t.id+'\',\'deadline_mode\',this)" style="font-size:10px"><option value="none"'+(t.deadline_mode==='none'?' selected':'')+'>None</option><option value="date"'+(t.deadline_mode==='date'?' selected':'')+'>Date</option><option value="asap"'+(t.deadline_mode==='asap'?' selected':'')+'>ASAP</option></select>';
if(t.deadline_mode==='date'){
dlCell+=' <input type="date" class="inp-inline" value="'+esc(t.due_date||'')+'" data-tid="'+t.id+'" data-tf="due_date" onchange="todoSaveField(\''+t.id+'\',\'due_date\',this)" style="width:130px" title="Due / start date">';
dlCell+=' <span style="font-size:9px;color:var(--text3)">\u2192 \u23f0</span><input type="date" class="inp-inline" value="'+esc(t.deadline_date||'')+'" data-tid="'+t.id+'" data-tf="deadline_date" onchange="todoSaveField(\''+t.id+'\',\'deadline_date\',this)" style="width:130px" title="Deadline (optional) \u2014 last day; calendar shows a bar from due to here">';
}
// Time can be set for ANY deadline mode (e.g. recurring 'every day at 09:00', or an ASAP-by time).
dlCell+=' <input type="time" class="inp-inline" value="'+esc(t.due_time||'')+'" data-tid="'+t.id+'" data-tf="due_time" onchange="todoSaveField(\''+t.id+'\',\'due_time\',this)" style="width:74px" title="Optional time">';
// Recurrence row (under deadline)
var recCell='<select class="sel" data-tid="'+t.id+'" data-tf="recur" onchange="todoSaveField(\''+t.id+'\',\'recur\',this)" style="font-size:9px"><option value="none"'+(t.recur==='none'?' selected':'')+'>once</option><option value="daily"'+(t.recur==='daily'?' selected':'')+'>daily</option><option value="weekly"'+(t.recur==='weekly'?' selected':'')+'>weekly</option><option value="monthly"'+(t.recur==='monthly'?' selected':'')+'>monthly</option><option value="yearly"'+(t.recur==='yearly'?' selected':'')+'>yearly</option></select>';
if(t.recur&&t.recur!=='none'){var _unit=(t.recur==='daily'?'day':t.recur==='weekly'?'week':t.recur==='monthly'?'month':'year');recCell+=' <span style="font-size:8px;color:var(--text3)">every</span> <input type="number" min="1" class="inp-inline" value="'+(t.recur_every||1)+'" data-tid="'+t.id+'" data-tf="recur_every" onchange="todoSaveField(\''+t.id+'\',\'recur_every\',this)" style="width:40px" title="Repeat every N '+_unit+'s"> <span style="font-size:8px;color:var(--text3)">'+_unit+'(s)</span>';}
if(t.recur==='weekly'){recCell+=' <select class="sel" data-tid="'+t.id+'" data-tf="recur_dow" onchange="todoSaveField(\''+t.id+'\',\'recur_dow\',this)" style="font-size:9px">'+DOW.map(function(dn,di){return '<option value="'+di+'"'+((t.recur_dow||0)===di?' selected':'')+'>'+dn+'</option>';}).join('')+'</select>';}
else if(t.recur==='monthly'){recCell+=' <select class="sel" data-tid="'+t.id+'" data-tf="recur_dom" onchange="todoSaveField(\''+t.id+'\',\'recur_dom\',this)" style="font-size:9px">'+Array.from({length:31},function(_,k){return k+1;}).map(function(dn){return '<option value="'+dn+'"'+((t.recur_dom||1)===dn?' selected':'')+'>'+dn+'</option>';}).join('')+'</select>';}
else if(t.recur==='yearly'){recCell+=' <select class="sel" data-tid="'+t.id+'" data-tf="recur_month" onchange="todoSaveField(\''+t.id+'\',\'recur_month\',this)" style="font-size:9px">'+MON.map(function(mn,mi){return '<option value="'+(mi+1)+'"'+((t.recur_month||1)===(mi+1)?' selected':'')+'>'+mn+'</option>';}).join('')+'</select> <select class="sel" data-tid="'+t.id+'" data-tf="recur_dom" onchange="todoSaveField(\''+t.id+'\',\'recur_dom\',this)" style="font-size:9px">'+Array.from({length:31},function(_,k){return k+1;}).map(function(dn){return '<option value="'+dn+'"'+((t.recur_dom||1)===dn?' selected':'')+'>'+dn+'</option>';}).join('')+'</select>';}
// "Until" end date for recurring tasks — once the next occurrence would fall past this date the
// task is marked done instead of rolling forever (stop a recurring task without deleting it).
if(t.recur&&t.recur!=='none'){recCell+=' <span style="font-size:8px;color:var(--text3)">until</span> <input type="date" class="inp-inline" value="'+esc(t.recur_until||'')+'" data-tid="'+t.id+'" data-tf="recur_until" onchange="todoSaveField(\''+t.id+'\',\'recur_until\',this)" style="width:120px" title="Stop recurring after this date (task is marked done, not deleted)">';}

var _rs=rowStyle+(_todoTouched[t.id]?';box-shadow:inset 3px 0 0 var(--primary);background:var(--primary-bg,rgba(59,130,246,0.06))':'');  // v291: soft left-bar + faint tint instead of a hard outline box
// Two-row layout (Oct 9 2026): row 1 = done ☐ | task + note | status | ✕ ; row 2 = category · priority · deadline · repeat · link
h+='<tr class="todo-r1" data-row="'+t.id+'" style="'+_rs+'">'+

'<td><div style="display:flex;align-items:flex-start;gap:6px"><span class="todo-caret" id="tcar_'+t.id+'" onclick="todoEditToggle(\''+t.id+'\')" title="Show details" style="cursor:pointer;flex:none;font-size:10px;color:var(--text3);margin-top:6px;transition:transform .15s;display:inline-block;user-select:none;transform:rotate('+(_todoEditOpen[t.id]?'90':'0')+'deg)">\u25b6</span><div style="flex:1;min-width:0"><input class="inp-inline" value="'+esc(t.title||'')+'" data-tid="'+t.id+'" data-tf="title" onchange="todoSaveField(\''+t.id+'\',\'title\',this)" style="font-weight:600;font-size:12px;width:100%'+(t.done?';text-decoration:line-through':'')+(t.cancelled?';font-style:italic;color:var(--text3)':'')+'">'+
'<input class="inp-inline" value="'+esc(t.note||'')+'" placeholder="note / idea" data-tid="'+t.id+'" data-tf="note" onchange="todoSaveField(\''+t.id+'\',\'note\',this)" style="font-size:10px;color:var(--text3);width:100%"></div></div></td>'+'<td rowspan="2" onclick="todoEditToggle(\''+t.id+'\')" title="\u0e04\u0e25\u0e34\u0e01\u0e40\u0e1e\u0e37\u0e48\u0e2d\u0e41\u0e01\u0e49\u0e44\u0e02" style="vertical-align:top;padding-top:10px;white-space:nowrap;cursor:pointer">'+_tdCat(t)+'</td>'+'<td rowspan="2" onclick="todoEditToggle(\''+t.id+'\')" title="\u0e04\u0e25\u0e34\u0e01\u0e40\u0e1e\u0e37\u0e48\u0e2d\u0e41\u0e01\u0e49\u0e44\u0e02" style="vertical-align:top;padding-top:10px;white-space:nowrap;cursor:pointer">'+_tdPri(t)+'</td>'+'<td rowspan="2" onclick="todoEditToggle(\''+t.id+'\')" title="\u0e04\u0e25\u0e34\u0e01\u0e40\u0e1e\u0e37\u0e48\u0e2d\u0e41\u0e01\u0e49\u0e44\u0e02" style="vertical-align:top;padding-top:10px;cursor:pointer">'+_tdDue(t,MON,DOW)+'</td>'+'<td class="todo-st" rowspan="2" style="vertical-align:top;padding-top:10px">'+_todoStatusBadge(t,today)+// v285 (user Oct 14 2026): Done/Reopen button lives at the END of the row in the STATUS column
// (like the Pay button in Bill Reminder), not in front of the task where it overlapped the title.
'<div style="margin-top:6px">'+(t.done
  ?'<button class="btn" style="font-size:9px;padding:3px 9px;background:var(--success,#16a34a);color:#fff;border:none;border-radius:5px;white-space:nowrap" title="Reopen this task" onclick="todoReopen(\''+t.id+'\')"><i class="fa-solid fa-rotate-left"></i> Reopen</button>'
  :'<button class="btn btn-primary" style="font-size:9px;padding:3px 10px;white-space:nowrap" title="Mark this task done" onclick="todoComplete(\''+t.id+'\')"><i class="fa-solid fa-check"></i> Done</button>')+'</div>'+'</td>'+
'<td rowspan="2" style="vertical-align:top;padding-top:8px"><button class="del-btn" title="Delete" onclick="delTodo(\''+t.id+'\')"><i class="fa-solid fa-xmark"></i></button></td>'+
'</tr>'+
'<tr class="todo-r2" style="'+_rs+'"><td>'+
// Calm summary line (Oct 9 2026): readable chips; tap ✎ to open the full editors (kept below, hidden).
'<div class="todo-sum" onclick="todoEditToggle(\''+t.id+'\')" title="แตะเพื่อแก้ไข" style="cursor:pointer;display:flex;align-items:center;gap:6px;padding-left:16px">'+''+'<span>'+_todoSummary(t,MON,DOW)+'</span></div>'+
'<div class="todo-meta" id="tedit_'+t.id+'" style="display:'+(_todoEditOpen[t.id]?'grid':'none')+';grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;background:var(--bg3,rgba(0,0,0,0.015));border:1px dashed var(--border);border-radius:10px;padding:10px;margin-top:4px">'+'<div style="display:flex;flex-direction:column;gap:3px;background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><span style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em">\u0e2b\u0e21\u0e27\u0e14 \u00b7 CATEGORY</span>'+'<select class="sel" data-tid="'+t.id+'" data-tf="category" onchange="todoSaveField(\''+t.id+'\',\'category\',this)" style="font-size:11px;width:100%">'+catOpts(t.category)+'</select>'+'</div>'+'<div style="display:flex;flex-direction:column;gap:3px;background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><span style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em">\u0e04\u0e27\u0e32\u0e21\u0e2a\u0e33\u0e04\u0e31\u0e0d \u00b7 PRIORITY</span>'+'<select class="sel" data-tid="'+t.id+'" data-tf="priority" onchange="todoSaveField(\''+t.id+'\',\'priority\',this)" style="font-size:11px;width:100%"><option value="1"'+(t.priority===1?' selected':'')+'>\ud83d\udd34 High</option><option value="2"'+((t.priority||2)===2?' selected':'')+'>\ud83d\udfe1 Normal</option><option value="3"'+(t.priority===3?' selected':'')+'>\u26aa Low</option></select>'+'</div>'+'<div style="display:flex;flex-direction:column;gap:3px;background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><span style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em">\u0e40\u0e23\u0e34\u0e48\u0e21 / \u0e01\u0e33\u0e2b\u0e19\u0e14 \u00b7 DUE \u2192 DEADLINE</span>'+'<div class="todo-dl" style="display:flex;flex-wrap:wrap;gap:4px;align-items:center">'+dlCell+'</div>'+'</div>'+'<div style="display:flex;flex-direction:column;gap:3px;background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><span style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em">\u0e17\u0e33\u0e0b\u0e49\u0e33 \u00b7 REPEAT</span>'+'<div class="todo-dl" style="display:flex;flex-wrap:wrap;gap:4px;align-items:center">'+recCell+'</div>'+'</div>'+'<div style="display:flex;flex-direction:column;gap:3px;background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><span style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em">\u0e25\u0e34\u0e07\u0e01\u0e4c \u00b7 LINK</span>'+'<select class="sel" data-tid="'+t.id+'" data-tf="link" onchange="todoSaveLink(\''+t.id+'\',this)" style="font-size:10px;width:100%">'+_todoLinkOptions(t)+'</select>'+'</div>'+'</div></td></tr>';
});
h+='</tbody></table></div>';

h+='<p class="text-muted" style="font-size:9px;margin-top:8px">\ud83d\udca1 Recurring tasks roll forward to the next occurrence when you complete them (no duplicate rows). To-Dos are for <b>actions</b> \u2014 anything with an amount that moves your balance belongs in Bills &amp; Plans instead.</p>';
h+='</div>';
h='<div style="display:'+(_todoSub==='history'?'none':'')+'">'+h+'</div><div style="display:'+(_todoSub==='history'?'':'none')+'">';
// ===== Completion History (collapsible) =====
var log=(D.todo_log||[]).slice().sort(function(a,b){return (b.done_date||'').localeCompare(a.done_date||'');});
h+='<div class="card" style="margin-top:12px">';
h+='<h2 style="font-size:12px;cursor:pointer;user-select:none;margin:0" onclick="toggleTodoHist()"><span style="display:inline-block;width:12px">'+(_todoHistOpen?'\u25bc':'\u25b6')+'</span> \u2705 Completion History <span style="font-weight:400;color:var(--text3);font-size:10px">('+log.length+')</span></h2>';
h+='<div style="display:'+(_todoHistOpen?'':'none')+';margin-top:8px">';
if(!log.length){h+='<p class="text-muted" style="font-size:11px">No completed tasks yet. Completing a task (including each recurring occurrence) records it here.</p>';}
else{
h+='<div style="display:flex;justify-content:flex-end;margin-bottom:6px"><button class="btn btn-ghost" style="font-size:9px;padding:2px 8px;color:var(--error)" onclick="clearTodoLog()"><i class="fa-solid fa-trash"></i> Clear history</button></div>';
h+='<div class="todo-fit" style="overflow-x:auto"><table class="tbl todo-tbl" style="font-size:11px;width:100%;table-layout:auto"><thead><tr><th style="min-width:220px;text-align:left">Task</th><th style="min-width:90px">Category</th><th style="white-space:nowrap!important">Done on</th><th style="white-space:nowrap!important">Was due</th><th style="white-space:nowrap!important;min-width:72px">Type</th><th style="width:44px"></th></tr></thead><tbody>';
log.forEach(function(L){
h+='<tr><td style="min-width:220px;white-space:normal;word-break:normal;overflow-wrap:anywhere">'+esc(L.title||'')+'</td>'+
'<td style="font-size:10px;color:var(--text3)">'+esc(L.category||'')+'</td>'+
'<td style="white-space:nowrap"><input type="date" class="inp-inline" value="'+esc(L.done_date||'')+'" onchange="todoEditLog(\''+L.id+'\',\'done_date\',this)" style="width:130px" title="Completion date (editable)"></td>'+
'<td style="white-space:nowrap"><input type="date" class="inp-inline" value="'+esc(L.due_date||'')+'" onchange="todoEditLog(\''+L.id+'\',\'due_date\',this)" style="width:130px" title="Original due date (editable)"></td>'+
'<td style="white-space:nowrap">'+(L.cancelled?'<span style="font-size:8px;color:var(--text3);background:rgba(0,0,0,0.06);padding:1px 5px;border-radius:4px;margin-right:3px">\u2715 cancelled</span>':'')+(L.recurring?'<span style="font-size:8px;color:var(--primary);background:var(--primary-bg,rgba(59,130,246,0.1));padding:1px 5px;border-radius:4px">\ud83d\udd01 recurring</span>':'<span style="font-size:8px;color:var(--text3)">one-time</span>')+'</td>'+
'<td style="white-space:nowrap;text-align:center"><button class="btn btn-ghost" style="font-size:11px;padding:3px 7px;line-height:1;border-radius:5px" title="Undo this completion" onclick="todoUndoLog(\''+L.id+'\')"><i class="fa-solid fa-rotate-left"></i></button></td></tr>';
});
h+='</tbody></table></div>';
}
h+='</div></div></div>';
el.innerHTML=h;_todoRO();
}


// ===== Dashboard card: To-Do — Due & Upcoming =====
// Shows OPEN tasks that need action, relative to today: overdue, due today, due soon (<=30d),
// plus ASAP tasks (no date). Mirrors the Bills 'Due & Upcoming' card pattern.
function renderDashTodos(){
var el=document.getElementById('dash-todos');if(!el)return;
if(!D||!D.todos){el.innerHTML='';return;}
var today=new Date();today.setHours(0,0,0,0);
var HORIZON=30;
var items=D.todos.filter(function(t){
if(t.done)return false;
if(t.deadline_mode==='asap')return true;
if(t.deadline_mode!=='date'||!t.due_date)return false;
var diff=Math.round((new Date(t.due_date+'T00:00:00')-today)/86400000);
return diff<=HORIZON; // overdue (negative) through 30 days out
});
if(!items.length){el.innerHTML='';return;}
// Sort by urgency then date
items.sort(function(a,b){var r=_todoRank(a,today)-_todoRank(b,today);if(r===0)r=_todoDueMs(a)-_todoDueMs(b);return r;});
var h='<div class="card"><h2><i class="fa-solid fa-list-check"></i> To-Do &mdash; Due &amp; Upcoming</h2>';
h+='<table class="tbl" style="font-size:11px"><thead><tr><th>Task</th><th>Category</th><th>When</th><th>Status</th></tr></thead><tbody>';
items.slice(0,12).forEach(function(t){
var overdueRow=t.deadline_mode==='date'&&t.due_date&&(new Date(t.due_date+'T00:00:00')<today);
var dueToday=t.deadline_mode==='date'&&t.due_date&&(Math.round((new Date(t.due_date+'T00:00:00')-today)/86400000)===0);
var rs=overdueRow?'background:rgba(220,38,38,0.06);box-shadow:inset 3px 0 0 var(--error)':(dueToday?'background:rgba(245,158,11,0.08);box-shadow:inset 3px 0 0 var(--warning)':(t.deadline_mode==='asap'?'background:rgba(220,38,38,0.06);box-shadow:inset 3px 0 0 var(--error)':''));
var whenTxt,relTxt='';
if(t.deadline_mode==='asap'){whenTxt='<span style="color:var(--error);font-weight:600">ASAP</span>';}
else{var diff=Math.round((new Date(t.due_date+'T00:00:00')-today)/86400000);
whenTxt=fmtDate(t.due_date)+(t.due_time?' '+esc(t.due_time):'');
relTxt=' <span style="font-size:8px;color:var(--text3)">'+(diff===0?'today':diff>0?'in '+diff+'d':(-diff)+'d ago')+'</span>';}
h+='<tr style="'+rs+'"><td>'+esc(t.title||'')+'</td>'+
'<td style="font-size:10px;color:var(--text3)">'+esc(t.category||'')+'</td>'+
'<td style="white-space:nowrap">'+whenTxt+relTxt+'</td>'+
'<td>'+_todoStatusBadge(t,today)+'</td></tr>';
});
h+='</tbody></table>';
var overdueN=items.filter(function(t){return t.deadline_mode==='date'&&t.due_date&&(new Date(t.due_date+'T00:00:00')<today);}).length;
var openN=D.todos.filter(function(t){return !t.done;}).length;
h+='<div style="display:flex;gap:8px;margin-top:8px;font-size:10px">';
h+='<div style="flex:1;background:var(--bg3);border-radius:6px;padding:6px 10px"><span style="color:var(--text3)">Open tasks</span> <b>'+openN+'</b></div>';
if(overdueN)h+='<div style="flex:1;background:rgba(220,38,38,0.08);border-radius:6px;padding:6px 10px"><span style="color:var(--error)">Overdue</span> <b style="color:var(--error)">'+overdueN+'</b></div>';
h+='</div>';
h+='<div style="margin-top:8px"><button class="btn btn-ghost" style="font-size:10px;padding:3px 10px" onclick="document.querySelector(\'.nav-tab[data-tab=&quot;todos&quot;]\').click()"><i class="fa-solid fa-arrow-right"></i> Open To-Do</button></div>';
h+='</div>';
el.innerHTML=h;
}
window._todoOccInRange=_todoOccInRange;

// Jump from elsewhere (e.g. Dashboard calendar popup) to a task in the To-Do list: switch tab,
// relax filters so the task is visible, scroll to it, flash-highlight, optionally open its editor.
function todoJumpTo(id,openEdit){
var t=(D.todos||[]).find(function(x){return x.id===id;});if(!t)return;
var b=document.querySelector('.nav-tab[data-tab="todos"]');if(b)b.click();
_todoSearch='';_todoCatFilter='';
if(t.done&&!t.cancelled){_todoFilter='all';}else if(_todoFilter!=='all'&&_todoFilter!=='open'){_todoFilter='open';}
if(openEdit)_todoEditOpen[id]=true;
renderTodos();
setTimeout(function(){
var r=document.querySelector('[data-row="'+id+'"]');if(!r)return;
try{r.scrollIntoView({block:'center',behavior:'smooth'});}catch(e){r.scrollIntoView();}
var rows=[r];if(r.nextElementSibling&&r.nextElementSibling.classList.contains('todo-r2'))rows.push(r.nextElementSibling);
rows.forEach(function(x){x.style.transition='background .4s';x.style.background='rgba(59,130,246,0.18)';x.style.boxShadow='inset 3px 0 0 var(--primary)';});
setTimeout(function(){rows.forEach(function(x){x.style.background='';});},2200);
if(openEdit){var ed=document.getElementById('tedit_'+id);if(ed){ed.style.display='grid';var c=document.getElementById('tcar_'+id);if(c)c.style.transform='rotate(90deg)';}}
},120);
}
window.todoJumpTo=todoJumpTo;

// v318 (UI standard, user Oct 30 2026): task rows are READ-ONLY text; ✏️ -> popup (all fields) -> Save.
// Exceptions kept clickable: ▶ toggle, Done/Reopen, ✕ delete. Completion History keeps its own controls.
var _todoRowCache={};
function _todoRO(){try{
 var tb=document.querySelector('#todos-content table.todo-tbl');if(!tb||!tb.querySelectorAll)return;_todoRowCache={};
 tb.querySelectorAll('tr.todo-r1').forEach(function(r1){
  var id=r1.getAttribute('data-row'),r2=r1.nextElementSibling;
  _todoRowCache[id]={r2:r2?r2.innerHTML:''};
  [r1,r2].forEach(function(r){if(!r)return;r.querySelectorAll('input,select,textarea').forEach(function(el){
   if(el.type==='checkbox')return;
   var h=el.parentElement,hid=false;while(h&&h!==r){if(h.style&&h.style.display==='none'){hid=true;break;}h=h.parentElement;}
   if(hid)return;
   var txt=el.tagName==='SELECT'?((el.options[el.selectedIndex]||{}).text||''):(el.value||'');
   if(el.type==='date'&&txt&&typeof fmtDate==='function')txt=fmtDate(txt);
   var sp=document.createElement('div');sp.textContent=txt;if(el.getAttribute('data-tf')==='note'&&/https?:\/\//.test(txt)){sp.innerHTML=todoLinkify(txt);}sp.style.cssText=(el.getAttribute('style')||'')+';border:0;background:none;padding:2px 0;min-height:0';
   if(!txt){if(el.getAttribute('data-tf')==='note'){el.parentNode.removeChild(el);return;}sp.textContent='\u2014';}
   el.parentNode.replaceChild(sp,el);});});
  try{var _tt=(D.todos||[]).find(function(x){return x.id===id;});if(_tt&&_tt.url){var _c=r1.querySelector('td:first-child')||r1.cells[0];var _tc=r1.cells&&r1.cells.length>1?r1.cells[0]:_c;var _hold=null;r1.querySelectorAll('td').forEach(function(td){if(!_hold&&(td.textContent||'').indexOf(_tt.title||'\u0000')>=0)_hold=td;});(_hold||_tc).insertAdjacentHTML('beforeend','<div style="margin-top:2px">'+todoUrlA(_tt.url)+'</div>');}}catch(_e){}
  var del=r1.querySelector('button.del-btn');if(del)del.insertAdjacentHTML('beforebegin','<button class="btn btn-ghost" style="font-size:10px;padding:2px 7px;margin-bottom:4px" title="Edit" onclick="todoEditOpen(\''+id+'\')"><i class="fa-solid fa-pen"></i></button><br>');
 });}catch(e){console.error('_todoRO',e);}}
function todoEditOpen(id){
 var t=(D.todos||[]).find(function(x){return x.id===id;});if(!t)return;
 addTodo();var ov=document.getElementById('todo-add-ov');if(!ov)return;
 var $=function(k){return document.getElementById(k);};
 var h3=ov.querySelector('h3');if(h3)h3.innerHTML='<i class="fa-solid fa-pen"></i> Edit task';
 $('ta-title').value=t.title||'';$('ta-note').value=t.note||'';if($('ta-url'))$('ta-url').value=t.url||'';
 if($('ta-cat')){var cs=$('ta-cat');if(t.category&&!cs.querySelector('option[value="'+t.category+'"]')&&Array.prototype.every.call(cs.options,function(o){return o.text!==t.category;}))cs.insertAdjacentHTML('beforeend','<option>'+esc(t.category)+'</option>');cs.value=t.category||'';}
 $('ta-pri').value=String(t.priority||2);$('ta-mode').value=t.deadline_mode||'none';
 $('ta-datewrap').style.visibility=(t.deadline_mode==='date')?'visible':'hidden';$('ta-date').value=t.due_date||'';
 $('ta-time').value=t.due_time||'';$('ta-dl').value=t.deadline_date||'';$('ta-recur').value=t.recur||'none';
 // Nov 10 2026: same layout as New task — repeat details use the popup's own fields; only the bill/card Link select is borrowed from the row editor
 $('ta-every').value=String(t.recur_every||1);$('ta-until').value=t.recur_until||'';if($('ta-fromdone'))$('ta-fromdone').checked=!!t.recur_from_done;
 $('ta-dow').value=String(t.recur_dow!=null?t.recur_dow:0);$('ta-dow')._set=1;todoAddRecurUI();
 var c=_todoRowCache[id],extra='';
 if(c&&c.r2){var tmp=document.createElement('div');tmp.innerHTML='<table><tbody><tr>'+c.r2+'</tr></tbody></table>';
  var ls=tmp.querySelector('select[data-tf="link"]');if(ls){ls.removeAttribute('onchange');ls.className='sel';ls.style.cssText='width:100%';
   extra='<div style="display:flex;flex-direction:column;gap:3px;margin-top:10px"><label style="font-size:10px;color:var(--text3)">Linked bill / card</label>'+ls.outerHTML+'</div>';}}
 var err=$('ta-err');if(err&&extra)err.insertAdjacentHTML('beforebegin','<div id="ta-extra">'+extra+'</div>');
 var sv=ov.querySelector('button.btn-primary');if(sv)sv.setAttribute('onclick','todoEditSave(\''+id+'\')');
 var box=ov.firstElementChild;if(box)box.setAttribute('onkeydown',"if(event.key==='Escape')todoAddClose();if(event.key==='Enter'&&event.target.tagName!=='TEXTAREA'){event.preventDefault();todoEditSave('"+id+"');}");
}
function todoEditSave(id){
 var t=(D.todos||[]).find(function(x){return x.id===id;});if(!t)return;
 var g=function(k){var e=document.getElementById(k);return e?String(e.value).trim():'';};
 var title=g('ta-title');if(!title){var er=document.getElementById('ta-err');if(er)er.textContent='Please enter a task name';return;}
 var mode=g('ta-mode')||'none',due=g('ta-date');
 if(mode==='date'&&!due){var er2=document.getElementById('ta-err');if(er2)er2.textContent='Pick a date (or set Due to None/ASAP)';return;}
 t.title=title;t.note=g('ta-note');t.url=g('ta-url');t.category=g('ta-cat')||t.category;t.priority=parseInt(g('ta-pri'))||2;
 t.deadline_mode=mode;t.due_date=mode==='date'?due:'';t.due_time=g('ta-time');
 var dl=g('ta-dl');t.deadline_date=(dl&&(mode!=='date'||dl>=due))?dl:'';  // Dec 17 2026: keep deadline for ASAP/none tasks too
 var rc=g('ta-recur')||'none';if(rc!==t.recur){t.recur=rc;if(rc!=='none'&&t.due_date){var d0=new Date(t.due_date+'T00:00:00');t.recur_dow=d0.getDay();t.recur_dom=d0.getDate();t.recur_month=d0.getMonth()+1;}}
 if(rc!=='none'){t.recur_every=Math.max(1,parseInt(g('ta-every'))||1);t.recur_until=g('ta-until');t.recur_from_done=!!(document.getElementById('ta-fromdone')||{}).checked;
  if(rc==='weekly'&&g('ta-dow')!=='')t.recur_dow=parseInt(g('ta-dow'));}
 else t.recur_until='';
 var ex=document.getElementById('ta-extra');
 if(ex)ex.querySelectorAll('[data-tf]').forEach(function(e){var f=e.getAttribute('data-tf'),v=e.value;
  if(f==='link'){if(!v){t.link_type='';t.link_ref='';}else{var p=v.split('::');t.link_type=p[0]||'';t.link_ref=p.slice(1).join('::')||'';}return;}
  if(['title','note','category','priority','deadline_mode','due_date','due_time','deadline_date','recur'].indexOf(f)>=0)return;
  if(f==='recur_every')t[f]=Math.max(1,parseInt(v)||1);else if(f==='recur_dow'||f==='recur_dom'||f==='recur_month')t[f]=parseInt(v)||0;else t[f]=v;});
 saveD();todoAddClose();_todoFreeze();_todoTouched[id]=true;renderTodos();
 try{if(typeof renderDashCalendar==='function')renderDashCalendar();}catch(e){}
 if(typeof toast==='function')toast('\u2705 Saved');
}
window.todoEditOpen=todoEditOpen;window.todoEditSave=todoEditSave;
