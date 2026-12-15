// ui-bills.js — Recurring, Installments, Planned

function swBills(el,tab){document.querySelectorAll('#tab-bills .sub-panel').forEach(function(p){p.classList.remove('active')});document.querySelectorAll('#tab-bills .sub-tab').forEach(function(t){t.classList.remove('active')});el.classList.add('active');document.getElementById('bp-'+tab).classList.add('active');
if(tab==='installments'){try{renderInstMatrix()}catch(e){}}
if(tab==='cardbills'){try{renderCardBills()}catch(e){console.error('renderCardBills:',e)}}
if(tab==='utilities'){try{renderUtilities()}catch(e){console.error('renderUtilities:',e)}}if(tab==='cardtxns'){try{renderCardTxns()}catch(e){console.error('renderCardTxns:',e)}}if(tab==='cardsummary'){try{renderCardSummary()}catch(e){console.error('renderCardSummary:',e)}}}

// Bulk-apply a single start date to all bills.
// Monthly -> start_mode/start_date; Yearly -> start_mode/start_from;
// Installments -> hide_before (manual items) + inst_hide_before on installment-mode Yearly items.
// Empty date clears the start (back to "always"/no cutoff).
function applyBulkStartDate(){
readAll();
var el=document.getElementById('bulk-start-date');
var val=el?el.value:'';
// Which bill types to apply to (checkboxes; default all checked)
var doM=document.getElementById('bulk-apply-monthly'),doY=document.getElementById('bulk-apply-yearly'),doI=document.getElementById('bulk-apply-inst');
var applyM=doM?doM.checked:true, applyY=doY?doY.checked:true, applyI=doI?doI.checked:true;
if(!applyM&&!applyY&&!applyI){toast('Select at least one bill type');return;}
var mCount=applyM?(D.monthly||[]).length:0;
var yCount=applyY?(D.yearly||[]).length:0;
var iCount=applyI?(D.installments||[]).length:0;
var yInstCount=applyI?(D.yearly||[]).filter(function(y){return y.pay_mode==='installment'}).length:0;
if(!(mCount+yCount+iCount+yInstCount)){toast('No bills to update for the selected types');return;}
var verb=val?('set start date to '+fmtDate(val)+' on'):'clear the start date on';
var partsMsg=[];
if(applyM)partsMsg.push('\u2022 '+mCount+' monthly');
if(applyY)partsMsg.push('\u2022 '+yCount+' yearly');
if(applyI)partsMsg.push('\u2022 '+iCount+' installment(s) + '+yInstCount+' auto installment(s) (Hide Before)');
if(!confirm('This will '+verb+':\n'+partsMsg.join('\n')+'\n\nThis OVERWRITES any existing start date on the selected bills. Continue?'))return;
// v3 (user rule 13 Oct 'ทับทุกตัวเสมอ'): SETTING a date OVERWRITES every selected bill's start,
// unconditionally (reverses the v2 no-overwrite guard, which left bills on their old dates so
// applying 01/07 appeared to do nothing). CLEARING (val empty) clears all, as before.
if(applyM)(D.monthly||[]).forEach(function(m){if(val){m.start_mode='date';m.start_date=val;}else{m.start_mode='forever';m.start_date='';}});
if(applyY)(D.yearly||[]).forEach(function(y){if(val){y.start_mode='date';y.start_from=val;}else{y.start_mode='forever';y.start_from='';}});
if(applyI){
(D.installments||[]).forEach(function(x){x.hide_before=val||'';});
// installment-mode yearly items get the Hide Before cutoff (overwrite too)
(D.yearly||[]).forEach(function(y){if(y.pay_mode==='installment'){y.inst_hide_before=val||'';}});
}
saveD();simulate();renderAllTabs();
var tParts=[];if(applyM)tParts.push('monthly');if(applyY)tParts.push('yearly');if(applyI)tParts.push('installments');
toast((val?'\u2705 Start date set to '+fmtDate(val):'\u2705 Cleared start date')+' on '+tParts.join(', '));
}

// ===== Credit Card Bills (auto-calc per card per month + manual override) =====
var _cbYear=null,_cbMonth=null; // selected period; null => current month
var _cbSort='due'; // card bills sort: 'name' | 'due' | 'amount' (default: due date)
function setCbSort(v){_cbSort=v;renderCardBills();}
// Apply the manual override typed for a card (explicit button so user sees it saved)
function applyCardExtra(card,y,m,per){
var el=document.getElementById('cbex_'+card.replace(/[^a-zA-Z0-9]/g,'_'));
var val=el?el.value:'';
setCardBillExtra(card,y,m,val,per);
toast(val===''||parseFloat(String(val).replace(/,/g,''))===0?'\u2705 Extra cleared for '+card:'\u2705 Saved extra spend for '+card);
}
// Back-compat alias (older markup / muscle memory)
function applyCardOverride(card,y,m){return applyCardExtra(card,y,m);}
function _cbToday(){var d=new Date();return {y:d.getFullYear(),m:d.getMonth()};}
function _cbPeriod(){if(_cbYear===null||_cbMonth===null){var t=_cbToday();return {y:t.y,m:t.m};}return {y:_cbYear,m:_cbMonth};}
function _cbKey(card,y,m){var per=y+'-'+(m+1<10?'0':'')+(m+1);return (typeof window.cardExtraKey==='function')?window.cardExtraKey(card,per):card+'::'+per;}
// Paid-status for a card statement in Card Bills, kept IN SYNC with Bills Reminder's ledger.
// The statement occurrence key (see ui-billreminder billOccurrences) is:
//   'CB|'+cardName+'|'+mk  then period-suffixed with '::'+mk   (mk = 'YYYY-MM').
// Period of the statement shown in a given view-month (= due month in Card Bills).
// Inverse of the forecast rule: period = (statement_day<=15 ? viewMonth-1 : viewMonth).
// For the paid key we delegate to the CENTRAL helper (window.cardStmtKey) so Card Bills reads/writes
// the SAME canonical key 'CB|card|PERIOD::dueMonth' that Bill Reminder uses — no more view-month key.
function _cbPeriodForView(card,y,m){
  var c=(D.cards||[]).find(function(x){return x.id===card||x.name===card;});
  var S=c&&c.statement_day?parseInt(c.statement_day)||1:1;
  var per=(S<=15)?(m-1):m, py=y;
  while(per<0){per+=12;py--;} while(per>11){per-=12;py++;}
  return py+'-'+(per+1<10?'0':'')+(per+1);
}
function _cbStmtKey(card,y,m){
  var per=_cbPeriodForView(card,y,m);
  if(typeof window.cardStmtKey==='function') return window.cardStmtKey(card,per);
  var mk=y+'-'+(m+1<10?'0':'')+(m+1); return 'CB|'+card+'|'+per+'::'+mk; // fallback
}
function cbPaidRec(card,y,m,per){
  // per: explicit statement period (YYYY-MM) from the occurrence key when known (authoritative).
  // Fall back to the view-month inverse only when not supplied (non-PDF cards).
  if(!/^\d{4}-\d{2}$/.test(per||'')) per=_cbPeriodForView(card,y,m);
  // PREFIX-match the paid ledger on 'CB|card|period::' so a record keyed ::period and one keyed
  // ::dueMonth(period+1) BOTH resolve — the two writers historically disagreed on the suffix
  // (requirements §3.6). period alone identifies the statement; the dueMonth suffix is cosmetic.
  var bp=D.bill_payments||{};
  // v-id: records are keyed by card ID (CB|c3|...). Resolve name->id and scan BOTH id and name prefixes
  // (name kept for any legacy pre-refactor record). period alone identifies the statement; dueMonth suffix is cosmetic.
  var _cid=(typeof window.cardResolve==='function')?((window.cardResolve(card)||{}).id||card):card;
  var _pfxs=['CB|'+_cid+'|'+per+'::','CB|'+card+'|'+per+'::'];
  for(var kk in bp){ for(var _pi=0;_pi<_pfxs.length;_pi++){ if(kk.indexOf(_pfxs[_pi])===0){ var r=bp[kk]; if(r&&r.paid) return r; } } }
  // not found by prefix -> defer to central helper (exact canonical key) as a last resort
  if(typeof window.cardPaidRec==='function') return window.cardPaidRec(card,per);
  return bp[pfx+per]||null;
}
function cbMarkPaid(card,y,m,amt,per){
  if(!/^\d{4}-\d{2}$/.test(per||'')) per=_cbPeriodForView(card,y,m);
  if(typeof window.cardMarkPaid==='function'){ window.cardMarkPaid(card,per,amt||0); }
  else { if(!D.bill_payments)D.bill_payments={}; D.bill_payments['CB|'+card+'|'+per+'::'+per]={paid:true,paid_date:(new Date()).toISOString().slice(0,10),paid_amount:amt||0,type:'Credit Card',card:card}; }
  saveD();renderCardBills();if(typeof renderBillReminder==='function')try{renderBillReminder()}catch(e){}if(typeof simulate==='function')try{simulate()}catch(e){}if(typeof renderDashBills==='function')try{renderDashBills()}catch(e){}
  toast('\u2705 Marked '+card+' statement paid');
}
function cbUnpaid(card,y,m,per){
if(!/^\d{4}-\d{2}$/.test(per||'')) per=_cbPeriodForView(card,y,m);
// Delete EVERY paid key matching 'CB|card|period::' (covers ::period and ::dueMonth suffix variants).
if(D.bill_payments){var _cid2=(typeof window.cardResolve==='function')?((window.cardResolve(card)||{}).id||card):card;var _pfx2=['CB|'+_cid2+'|'+per+'::','CB|'+card+'|'+per+'::'];Object.keys(D.bill_payments).forEach(function(kk){for(var _i=0;_i<_pfx2.length;_i++){if(kk.indexOf(_pfx2[_i])===0){delete D.bill_payments[kk];break;}}});}
if(typeof window.cardUnmarkPaid==='function'){ try{window.cardUnmarkPaid(card,per);}catch(e){} }
saveD();renderCardBills();if(typeof renderBillReminder==='function')try{renderBillReminder()}catch(e){}if(typeof simulate==='function')try{simulate()}catch(e){}if(typeof renderDashBills==='function')try{renderDashBills()}catch(e){}
toast('Marked '+card+' statement unpaid');
}
function cbStepMonth(delta){var p=_cbPeriod();var m=p.m+delta,y=p.y;while(m>11){m-=12;y++}while(m<0){m+=12;y--}_cbYear=y;_cbMonth=m;renderCardBills();}
function cbThisMonth(){var t=_cbToday();_cbYear=t.y;_cbMonth=t.m;renderCardBills();}
// Extra-spend setter (empty or 0 clears). Effective statement = auto (Known) + extra.
function setCardBillExtra(card,y,m,val,per){
if(!D.cardbill_extra)D.cardbill_extra={};
// `per` (YYYY-MM) binds the extra to the statement's PERIOD so it matches what Bills Reminder reads
// (billOccurrences keys PDF-managed statements by period, which can differ from the view/due month).
// Non-PDF cards (or callers without a period) fall back to the view-month key — unchanged behaviour.
// v320 (user Oct 13 2026): when no explicit period is supplied, bind the extra to the box's REAL
// statement period (_cbPeriodForView) — NOT the raw view-month (_cbKey). A card whose box has no
// occurrence this view (e.g. BAY JCB in Aug, period 2026-07) otherwise fell back to the view-month
// key (2026-08), colliding with another view where that period is the real one (Sep JCB = 2026-08),
// so an extra typed in one month leaked into the other.
var _perEff=(/^\d{4}-\d{2}$/.test(per||''))?per:((typeof _cbPeriodForView==='function')?_cbPeriodForView(card,y,m):'');
var k=(/^\d{4}-\d{2}$/.test(_perEff||''))?((typeof window.cardExtraKey==='function')?window.cardExtraKey(card,_perEff):(card+'::'+_perEff)):_cbKey(card,y,m);
var num=parseFloat(String(val).replace(/,/g,''));
if(val===''||isNaN(num)||num===0){delete D.cardbill_extra[k];}else{D.cardbill_extra[k]=num;}
saveD();renderCardBills();if(typeof renderBillReminder==='function')try{renderBillReminder()}catch(e){}if(typeof simulate==='function')try{simulate()}catch(e){}if(typeof renderDashBills==='function')try{renderDashBills()}catch(e){}
}
// Back-compat alias
function setCardBillOverride(card,y,m,val){return setCardBillExtra(card,y,m,val);}
// Sum charges per card for the given month using billOccurrences (payment-date based).
function cardBillData(y,m){
// v316 REDESIGN — 1 box = 1 period. Each card shows EXACTLY the statement period that
// corresponds to the current view month (period = _cbPeriodForView(card,y,m)), not whichever
// statement's due-date happens to land in month m. This keeps the period badge, paid-check,
// and cardbill_extra all aligned on the SAME period (fixes paid-but-shows-To-Pay + lost rows).
var from=new Date(y,m-2,1), to=new Date(y,m+4,0);
var occ=(typeof billOccurrences==='function')?billOccurrences(from,to):[];
var byCard={};
// v316: period each card's box represents in THIS view month (same rule Bill Reminder uses).
function _occPer(o){ // statement period from the occurrence (key is authoritative)
  if(o&&typeof o.key==='string'&&o.key.indexOf('CB|')===0){var mk=(o.key.split('|')[2]||'').split('::')[0];if(/^\d{4}-\d{2}$/.test(mk))return mk;}
  if(o&&/^\d{4}-\d{2}$/.test(o.card_period||''))return o.card_period;
  return '';
}
occ.forEach(function(o){var c=o.card;if(!c||c==='Cash/Direct')return;if(typeof window.cardDisplayName==='function'&&/^c\d+$/.test(String(c))){var _nm=window.cardDisplayName(c);if(_nm)c=_nm;}
if(o._surfaced)return;
// 1 box = 1 period: keep ONLY occurrences whose statement period == this card's target period
// for the current view month. Everything else belongs to another box (another month's view).
var tgt=(typeof _cbPeriodForView==='function')?_cbPeriodForView(c,y,m):'';
var per=_occPer(o);
if(tgt&&per&&per!==tgt)return;
if(!byCard[c])byCard[c]={items:[],total:0};
byCard[c].items.push(o);
// KNOWN (auto) = actual charges only. A consolidated 'Card Statement' bakes extra spend into
// its amount, so use the sum of its underlying children instead (extra is added separately in the UI).
var known;
if(o.kind==='Card Statement'&&o._pdfDriven){
  // PDF statement (from card_bills) is authoritative for the whole period: its own amount IS the
  // known total (children are shown for info but excluded from the sum). Fixes Card Bills showing
  // 0 while the statement line shows the PDF amount.
  known=(o.amount||0);
}
else if(o.kind==='Card Statement'&&o.children&&o.children.length){known=o.children.reduce(function(s,ch){return s+(ch.amount||0);},0);}
else if(o.kind==='Card Statement'){known=0;}
else{known=(o.amount||0);}
byCard[c].total+=known;});
return byCard;
}
var _cbOpen={};// per-card collapse state in Card Bills, keyed by card name
function _cbId(name){return 'cbbody_'+String(name).replace(/[^a-zA-Z0-9]/g,'_');}
function cbToggle(name){_cbOpen[name]=!(_cbOpen[name]===undefined?_cbDefaultOpen(name):_cbOpen[name]);var b=document.getElementById(_cbId(name));var cx=document.getElementById('cbcx_'+String(name).replace(/[^a-zA-Z0-9]/g,'_'));if(b)b.style.display=_cbOpen[name]?'':'none';if(cx)cx.textContent=_cbOpen[name]?'\u25bc':'\u25b6';}
// Default: expand cards that still need paying (eff>0 & not paid), collapse paid / nothing-to-pay.
var _cbDefaultOpenMap={};
function _cbDefaultOpen(name){return !!_cbDefaultOpenMap[name];}
function cbExpandAll(open){var _p=_cbPeriod();(D.cards||[]).forEach(function(c){_cbOpen[c.name]=open;});renderCardBills();}
// v178: pay-method badge for a Card Bills charge row — Auto (system pays) vs Manual (you tap to pay).
// A charge is 'manual' when it's planned on a card but auto_pay is false (you tap to pay it).
// Card statements themselves are neither — they carry no auto_pay meaning here, so no badge.
function _cbPayBadge(o){
if(!o||o.kind==='Card Statement')return'';
if(o.auto_pay===true)return ' <span style="font-size:8px;padding:1px 5px;border-radius:4px;background:var(--primary);color:#fff">\u26a1 Auto</span>';
return ' <span style="font-size:8px;padding:1px 5px;border-radius:4px;background:#f59e0b;color:#fff" title="Planned on this card but you tap to pay">\u270b Manual</span>';
}
function renderCardBills(){
var el=document.getElementById('cardbills-content');if(!el)return;
if(!D){el.innerHTML='<p class="text-muted">No data.</p>';return;}
var p=_cbPeriod(),y=p.y,m=p.m;
var MONF=['January','February','March','April','May','June','July','August','September','October','November','December'];
var data=cardBillData(y,m);
var cards=(D.cards||[]).slice();
// Sort card blocks per _cbSort
function _cbEff(cd){var dd=data[cd.name];var au=dd?dd.total:0;
var _ep='';try{((dd&&dd.items)||[]).forEach(function(_o){if(_o&&_o.kind==='Card Statement'&&typeof _o.key==='string'&&_o.key.indexOf('CB|')===0){var _mk=(_o.key.split('|')[2]||'').split('::')[0];if(/^\d{4}-\d{2}$/.test(_mk))_ep=_mk;}});}catch(_e){}
var ex=parseFloat((D.cardbill_extra||{})[(/^\d{4}-\d{2}$/.test(_ep||'')?window.cardExtraKey(cd.name,_ep):((typeof _cbPeriodForView==='function'&&/^\d{4}-\d{2}$/.test(_cbPeriodForView(cd.name,y,m)||''))?window.cardExtraKey(cd.name,_cbPeriodForView(cd.name,y,m)):_cbKey(cd.name,y,m)))])||0;return au+ex;}
function _cbDue(cd){return cd.payment_day||cd.deadline||99;}
if(_cbSort==='due')cards.sort(function(a,b){return _cbDue(a)-_cbDue(b)||a.name.localeCompare(b.name)});
else if(_cbSort==='amount')cards.sort(function(a,b){return _cbEff(b)-_cbEff(a)||a.name.localeCompare(b.name)});
else cards.sort(function(a,b){return a.name.localeCompare(b.name)});
var h='';
// Period navigator
h+='<div class="card" style="margin-bottom:10px"><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">';
h+='<button class="btn btn-ghost" style="font-size:11px;padding:3px 10px" onclick="cbStepMonth(-1)"><i class="fa-solid fa-chevron-left"></i></button>';
h+='<span style="font-size:14px;font-weight:700;min-width:150px;text-align:center">'+MONF[m]+' '+y+'</span>';
h+='<button class="btn btn-ghost" style="font-size:11px;padding:3px 10px" onclick="cbStepMonth(1)"><i class="fa-solid fa-chevron-right"></i></button>';
h+='<button class="btn btn-ghost" style="font-size:10px;padding:3px 10px" onclick="cbThisMonth()"><i class="fa-solid fa-calendar-day"></i> This month</button>';
h+='<span style="font-size:10px;color:var(--text3);margin-left:6px">Sort:</span><select class="sel" style="font-size:10px;padding:2px 6px" onchange="setCbSort(this.value)"><option value="name"'+(_cbSort==='name'?' selected':'')+'>Card name</option><option value="due"'+(_cbSort==='due'?' selected':'')+'>Due date</option><option value="amount"'+(_cbSort==='amount'?' selected':'')+'>Amount (high\u2192low)</option></select>';
h+='<button class="btn btn-ghost" style="font-size:9px;padding:3px 8px;margin-left:4px" onclick="cbExpandAll(true)" title="Expand all cards"><i class="fa-solid fa-angles-down"></i> Expand all</button>';
h+='<button class="btn btn-ghost" style="font-size:9px;padding:3px 8px" onclick="cbExpandAll(false)" title="Collapse all cards"><i class="fa-solid fa-angles-up"></i> Collapse all</button>';
h+='<span style="flex:1"></span>';
var grand=0;cards.forEach(function(c){var d=data[c.name];var auto=d?d.total:0;
var _gp='';try{((d&&d.items)||[]).forEach(function(_o){if(_o&&_o.kind==='Card Statement'&&typeof _o.key==='string'&&_o.key.indexOf('CB|')===0){var _mk=(_o.key.split('|')[2]||'').split('::')[0];if(/^\d{4}-\d{2}$/.test(_mk))_gp=_mk;}});}catch(_e){}
var _gk=(/^\d{4}-\d{2}$/.test(_gp||''))?window.cardExtraKey(c.name,_gp):((typeof _cbPeriodForView==='function'&&/^\d{4}-\d{2}$/.test(_cbPeriodForView(c.name,y,m)||''))?window.cardExtraKey(c.name,_cbPeriodForView(c.name,y,m)):_cbKey(c.name,y,m));
var ex=parseFloat((D.cardbill_extra||{})[_gk])||0;grand+=(auto+ex);});
h+='<span style="font-size:12px;font-weight:700">Total due: <span style="font-family:var(--mono);color:var(--error)">\u0e3f'+fmt(grand)+'</span></span>';
h+='</div>';
// Period paid/unpaid summary — how many cards are settled vs still owing this month
var _sumPaidN=0,_sumPaidAmt=0,_sumDueN=0,_sumDueAmt=0;
cards.forEach(function(c){var dd=data[c.name];var au=dd?dd.total:0;
var _fp='';try{((dd&&dd.items)||[]).forEach(function(_o){if(_o&&_o.kind==='Card Statement'&&typeof _o.key==='string'&&_o.key.indexOf('CB|')===0){var _mk=(_o.key.split('|')[2]||'').split('::')[0];if(/^\d{4}-\d{2}$/.test(_mk))_fp=_mk;}});}catch(_e){}
var ex=parseFloat((D.cardbill_extra||{})[(/^\d{4}-\d{2}$/.test(_fp||'')?window.cardExtraKey(c.name,_fp):((typeof _cbPeriodForView==='function'&&/^\d{4}-\d{2}$/.test(_cbPeriodForView(c.name,y,m)||''))?window.cardExtraKey(c.name,_cbPeriodForView(c.name,y,m)):_cbKey(c.name,y,m)))])||0;var eff=au+ex;if(eff<=0)return;var pr=(typeof cbPaidRec==='function')?cbPaidRec(c.name,y,m,_fp):null;if(pr&&pr.paid){_sumPaidN++;_sumPaidAmt+=eff;}else{_sumDueN++;_sumDueAmt+=eff;}});
h+='<div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:8px">';
h+='<div style="flex:1;min-width:150px;padding:6px 10px;border-radius:6px;background:var(--success-bg);border:1px solid var(--success)"><div style="font-size:9px;color:var(--success);font-weight:700"><i class="fa-solid fa-circle-check"></i> PAID</div><div style="font-size:13px;font-weight:700">'+_sumPaidN+' card'+(_sumPaidN!==1?'s':'')+' · <span style="font-family:var(--mono);color:var(--success)">\u0e3f'+fmt(_sumPaidAmt)+'</span></div></div>';
h+='<div style="flex:1;min-width:150px;padding:6px 10px;border-radius:6px;background:var(--warning-bg);border:1px solid var(--warning)"><div style="font-size:9px;color:var(--warning);font-weight:700"><i class="fa-solid fa-hourglass-half"></i> STILL TO PAY</div><div style="font-size:13px;font-weight:700">'+_sumDueN+' card'+(_sumDueN!==1?'s':'')+' · <span style="font-family:var(--mono);color:var(--warning)">\u0e3f'+fmt(_sumDueAmt)+'</span></div></div>';
h+='</div>';
h+='</div>';
if(!cards.length){h+='<p class="text-muted" style="font-size:11px">No credit cards set up yet. Add cards in Setup \u2192 Credit Cards.</p>';el.innerHTML=h;return;}
// One card block each
cards.forEach(function(c){
var d=data[c.name];var auto=d?d.total:0;var items=d?d.items:[];
// Period of the statement shown in this view-month. For PDF-managed cards the statement occurrence
// is keyed CB|card|PERIOD (period can differ from the view/due month), so bind extra to that PERIOD
// — matching what Bills Reminder reads. Non-PDF cards: _cbPer stays '' and we use the view-month key.
var _cbPer='';
try{(items||[]).forEach(function(_o){ if(_o&&_o.kind==='Card Statement'&&typeof _o.key==='string'&&_o.key.indexOf('CB|')===0){ var _mk=(_o.key.split('|')[2]||'').split('::')[0]; if(/^\d{4}-\d{2}$/.test(_mk))_cbPer=_mk; } });}catch(_e){}
var _cbPerEff=(_cbPer)?_cbPer:((typeof _cbPeriodForView==='function')?_cbPeriodForView(c.name,y,m):'');
var k=(/^\d{4}-\d{2}$/.test(_cbPerEff||''))?window.cardExtraKey(c.name,_cbPerEff):_cbKey(c.name,y,m);
var extra=parseFloat((D.cardbill_extra||{})[k])||0;
var eff=auto+extra;
var _cbPaidNow=(typeof cbPaidRec==='function')?cbPaidRec(c.name,y,m,_cbPer):null;
// Nov 23 2026: snapshot amount still owed per card for LegacyMan (read-only consumer). Only for the CURRENT month view.
try{var _t0=_cbToday();if(y===_t0.y&&m===_t0.m){_cbSnap=_cbSnap||{};_cbSnap[c.name]={due:Math.round(((_cbPaidNow&&_cbPaidNow.paid)?0:eff)*100)/100,eff:Math.round(eff*100)/100,
  inst:_cbInstLeft(c),
  items:(function(){try{var L=[];((data[c.name]&&data[c.name].items)||[]).forEach(function(o){var v=+(o.amount||o.remaining||0);if(Math.abs(v)>0.005)L.push({n:String(o.name||o.kind||''),k:String(o.kind||''),v:Math.round(v*100)/100});});
    var cid=c.id||((D.cards||[]).find(function(x){return x.name===c.name;})||{}).id;[c.name,cid].filter(function(x,i,a){return x&&a.indexOf(x)===i;}).forEach(function(k){(ccCalcDebt(k).items||[]).forEach(function(o){if(o.remaining>0.005&&!o._future)L.push({n:String(o.name||''),k:'ผ่อนคงเหลือ',v:Math.round(o.remaining*100)/100,note:String(o.note||'')});});});return L;}catch(e){return [];}})(),
  paid:!!(_cbPaidNow&&_cbPaidNow.paid),period:_cbPerEff||'',deadline:(_cbStmtOcc0(data,c.name)||'')};}}catch(_e){}
_cbDefaultOpenMap[c.name]=false;// v338: default collapsed (user Oct 26)
var _cbIsOpen=(_cbOpen[c.name]===undefined)?_cbDefaultOpenMap[c.name]:_cbOpen[c.name];
// v318b: show the ACTUAL statement occurrence due/deadline (the adapter already computes it as
// statement_day+due_offset in the correct pay month = period+1), NOT a value re-derived from the
// VIEW month. Re-deriving from the view month put the wrong month (e.g. period 2026-10 shown as
// "23 Oct" instead of its real "22 Nov") and the wrong day (payment_day instead of stmt+offset).
var _cbStmtOcc=null;try{((data[c.name]&&data[c.name].items)||[]).forEach(function(_o){if(_o&&_o.kind==='Card Statement')_cbStmtOcc=_o;});}catch(_e){}
var payTxt='\u2014',dlTxt='\u2014';
if(_cbStmtOcc&&_cbStmtOcc.due instanceof Date){var _d=_cbStmtOcc.due;payTxt=ord(_d.getDate())+' '+MONF[_d.getMonth()].slice(0,3)+(_d.getFullYear()!==y?' '+_d.getFullYear():'');}
if(_cbStmtOcc&&_cbStmtOcc.deadline instanceof Date){var _dl=_cbStmtOcc.deadline;dlTxt=ord(_dl.getDate())+' '+MONF[_dl.getMonth()].slice(0,3)+(_dl.getFullYear()!==y?' '+_dl.getFullYear():'');}
// Fallback (no statement occurrence this box): derive day from statement_day+due_offset in view month.
if(payTxt==='\u2014'){var payDay=(c.statement_day?((parseInt(c.statement_day)||0)+(parseInt(c.due_offset)||0)):(c.payment_day||c.deadline||null));if(payDay)payTxt=ord(Math.min(payDay,dim(y,m)))+' '+MONF[m].slice(0,3);}
h+='<div class="card" style="margin-bottom:8px">';
h+='<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:6px;cursor:pointer" onclick="cbToggle(\''+c.name.replace(/'/g,"\\'")+'\')">';
h+='<span id="cbcx_'+c.name.replace(/[^a-zA-Z0-9]/g,'_')+'" style="color:var(--text3);width:12px">'+(_cbIsOpen?'\u25bc':'\u25b6')+'</span>';
h+='<i class="fa-solid fa-credit-card" style="color:var(--primary)"></i><span style="font-weight:700;font-size:13px">'+esc(c.name)+'</span>';
// Status badge for this card+period: PAID (settled) / TO PAY (has amount, unpaid) / NO CHARGES (nothing this month)
var _cbPr=(typeof cbPaidRec==='function')?cbPaidRec(c.name,y,m,_cbPer):null;
if(eff>0&&_cbPr&&_cbPr.paid){h+='<span style="font-size:9px;font-weight:700;padding:2px 8px;border-radius:10px;background:var(--success-bg);color:var(--success);border:1px solid var(--success)"><i class="fa-solid fa-circle-check"></i> PAID</span>';}
else if(eff>0){h+='<span style="font-size:9px;font-weight:700;padding:2px 8px;border-radius:10px;background:var(--warning-bg);color:var(--warning);border:1px solid var(--warning)"><i class="fa-solid fa-hourglass-half"></i> TO PAY</span>';}
else{h+='<span style="font-size:9px;font-weight:700;padding:2px 8px;border-radius:10px;background:var(--bg3);color:var(--text3);border:1px solid var(--border)"><i class="fa-solid fa-minus"></i> NO CHARGES</span>';}
h+='<span style="font-size:9px;color:var(--text3)">Planned pay '+payTxt+' &middot; <b style="color:var(--warning)">deadline '+dlTxt+'</b></span>';
if(_cbPer){h+='<span title="statement period (billing cycle this box belongs to)" style="font-size:9px;font-weight:700;padding:2px 8px;border-radius:10px;background:var(--primary-bg,rgba(59,130,246,0.12));color:var(--primary);border:1px solid var(--primary)"><i class="fa-solid fa-calendar-days" style="font-size:8px;margin-right:3px"></i>\u0e07\u0e27\u0e14 '+_cbPer+'</span>';}
h+='<span style="flex:1"></span>';
h+='<span style="font-size:11px">Effective: <span style="font-family:var(--mono);font-weight:700;color:var(--error)">\u0e3f'+fmt(eff)+'</span></span>';
h+='</div>';
h+='<div id="'+_cbId(c.name)+'" style="display:'+(_cbIsOpen?'':'none')+'">';
// breakdown
if(items.length){
h+='<table class="tbl" style="font-size:10px"><thead><tr><th>Charge</th><th>Kind</th><th>Due</th><th class="r">Amount</th></tr></thead><tbody>';
// Expand each occurrence. Consolidated card statements carry their real underlying charges in
// `children` — list those individually so the auto total's composition is explicit.
items.sort(function(a,b){return a.due-b.due}).forEach(function(o){
var kids=(o.children&&o.children.length)?o.children.slice():null;
if(kids){
kids.sort(function(a,b){return a.due-b.due}).forEach(function(ch){
// v322 (user Oct 14 2026): show the charge's billing period after its name so you can verify it
// folded under the correct card-statement period (e.g. 'Netflix 2026-10' / 'iCloud 2026-10').
var _chPer=(ch.card_period&&/^\d{4}-\d{2}$/.test(ch.card_period))?ch.card_period:((ch.service_period&&/^\d{4}-\d{2}$/.test(ch.service_period))?ch.service_period:'');
// v323 (user Oct 14 2026): for an ADVANCE bill (pay-before-use, e.g. Netflix/iCloud) the SERVICE
// period is one month AFTER the statement cycle it's billed on. The charge still folds under the
// card statement by card_period, but the badge should show the service month (card_period + 1).
// Detect advance from the bill definition (occurrence may not carry billing_mode).
if(_chPer){var _bdef=((D.monthly||[]).concat(D.yearly||[])).filter(function(b){return b&&b.name===ch.name;})[0];
if(_bdef&&_bdef.billing_mode==='advance'){var _pp=_chPer.split('-'),_py=+_pp[0],_pm=+_pp[1];_pm++;if(_pm>12){_pm=1;_py++;}_chPer=_py+'-'+(_pm<10?'0':'')+_pm;}}
h+='<tr><td>'+esc(ch.name)+(_chPer?' <span style="font-size:8px;color:var(--primary);font-family:var(--mono)">'+_chPer+'</span>':'')+(ch.info?' <span style="font-size:8px;color:var(--text3)">'+esc(ch.info)+'</span>':'')+_cbPayBadge(ch)+'</td><td style="font-size:9px;color:var(--text3)">'+esc(ch.kind||'')+'</td><td style="font-size:9px">'+fmtDate(_billISO(ch.orig_due||ch.due))+'</td><td class="r" style="font-family:var(--mono)">\u0e3f'+fmt(ch.amount)+'</td></tr>';
});
// BREAKDOWN (real PDF statement): other spend = PDF total \u2212 auto-detected charges (installment+recurring).
// Shows what the bank billed beyond the itemised charges, so the PDF total reconciles.
if(o._pdfDriven){var _oth=Math.round(((o.amount||0)-kids.reduce(function(sx,c){return sx+(c.amount||0);},0))*100)/100;
if(_oth>0.009){h+='<tr><td style="color:var(--text2)"><i class="fa-solid fa-receipt" style="font-size:8px;color:var(--text3);margin-right:4px"></i>\u0e2a\u0e48\u0e27\u0e19\u0e17\u0e35\u0e48\u0e40\u0e2b\u0e25\u0e37\u0e2d (other spend)</td><td style="font-size:9px;color:var(--text3)">\u0e22\u0e2d\u0e14\u0e1a\u0e34\u0e25 \u2212 \u0e1c\u0e48\u0e2d\u0e19/recurring</td><td></td><td class="r" style="font-family:var(--mono);color:var(--text2)">\u0e3f'+fmt(_oth)+'</td></tr>';}}
}else{
h+='<tr><td>'+esc(o.name)+(o.info?' <span style="font-size:8px;color:var(--text3)">'+esc(o.info)+'</span>':'')+_cbPayBadge(o)+'</td><td style="font-size:9px;color:var(--text3)">'+esc(o.kind)+'</td><td style="font-size:9px">'+fmtDate(_billISO(o.orig_due||o.due))+'</td><td class="r" style="font-family:var(--mono)">\u0e3f'+fmt(o.amount)+'</td></tr>';
}
});
h+='<tr style="font-weight:700;background:var(--bg3)"><td colspan="3">Auto-calculated total</td><td class="r" style="font-family:var(--mono)">\u0e3f'+fmt(auto)+'</td></tr>';
h+='</tbody></table>';
}else{
h+='<p class="text-muted" style="font-size:10px;margin:4px 0">No charges auto-detected on this card for '+MONF[m]+' '+y+'.</p>';
}
// Known (auto) + Extra spend = Total. Extra is added on top of the auto-detected total.
h+='<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end;margin-top:6px;font-size:10px">';
h+='<div><div style="color:var(--text3)">Known (auto)</div><div style="font-family:var(--mono);font-weight:600;padding:3px 0">\u0e3f'+fmt(auto)+'</div></div>';
h+='<div style="font-size:14px;color:var(--text3);padding-bottom:2px">+</div>';
h+='<div><div style="color:var(--text3)">Extra spend this period</div><input type="text" class="inp inp-num" id="cbex_'+c.name.replace(/[^a-zA-Z0-9]/g,'_')+'" value="'+(extra?extra.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'')+'" placeholder="0.00" style="width:110px;padding:2px 6px;font-size:10px" onkeydown="if(event.key===\'Enter\')applyCardExtra(\''+c.name.replace(/'/g,"\\'")+'\','+y+','+m+',\''+_cbPer+'\')"></div>';
h+='<button class="btn btn-primary" style="font-size:9px;padding:3px 10px" onclick="applyCardExtra(\''+c.name.replace(/'/g,"\\'")+'\','+y+','+m+',\''+_cbPer+'\')"><i class="fa-solid fa-check"></i> Save</button>';
h+='<div style="font-size:14px;color:var(--text3);padding-bottom:2px">=</div>';
h+='<div><div style="color:var(--text3)">Total to pay</div><div style="font-family:var(--mono);font-weight:700;color:var(--error);padding:3px 0">\u0e3f'+fmt(eff)+'</div></div>';
if(extra>0)h+='<span style="font-size:9px;color:var(--primary)">+\u0e3f'+fmt(extra)+' extra added</span><button class="btn btn-ghost" style="font-size:9px;padding:2px 8px" onclick="setCardBillExtra(\''+c.name.replace(/'/g,"\\'")+'\','+y+','+m+',\'\',\''+_cbPer+'\')"><i class="fa-solid fa-xmark"></i> Clear extra</button>';
else h+='<span style="font-size:9px;color:var(--text3)">Add un-recorded spend for this period (leave blank for none)</span>';
h+='</div>';
// Paid-status row (synced with Bills Reminder)
var _pr=cbPaidRec(c.name,y,m,_cbPer);
h+='<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:6px;padding-top:6px;border-top:1px dashed var(--border);font-size:10px">';
if(_pr&&_pr.paid){
h+='<span style="font-size:10px;color:var(--success);font-weight:600"><i class="fa-solid fa-circle-check"></i> Statement paid</span>';
h+='<span style="font-size:9px;color:var(--text3)">on '+(_pr.paid_date?fmtDate(_pr.paid_date):'—')+(_pr.paid_amount?' · ฿'+fmt(_pr.paid_amount):'')+'</span>';
h+='<button class="btn btn-ghost" style="font-size:9px;padding:2px 8px" onclick="cbUnpaid(\''+c.name.replace(/'/g,"\\'")+'\','+y+','+m+',\''+_cbPer+'\')"><i class="fa-solid fa-rotate-left"></i> Mark unpaid</button>';
}else if(eff>0){
h+='<span style="font-size:10px;color:var(--warning);font-weight:600"><i class="fa-solid fa-hourglass-half"></i> Not paid yet</span>';
h+='<button class="btn btn-primary" style="font-size:9px;padding:3px 10px" onclick="cbMarkPaid(\''+c.name.replace(/'/g,"\\'")+'\','+y+','+m+','+eff+',\''+_cbPer+'\')"><i class="fa-solid fa-check"></i> Mark statement paid</button>';
}else{
h+='<span style="font-size:9px;color:var(--text3)">Nothing to pay this month</span>';
}
h+='</div>';
h+='</div>';
h+='</div>';
});
h+='<div style="font-size:9px;color:var(--text3);margin-top:4px"><i class="fa-solid fa-info-circle" style="margin-right:3px"></i> Auto total = sum of everything charged to the card that posts in the selected month (monthly, yearly, installments, planned). Set a manual override to use a statement figure instead.</div>';
el.innerHTML=h;
// Nov 23 2026: persist snapshot (D.card_due) only when it changed -> goes to the Sheet with the normal sync
try{if(_cbSnap){var _ns={at:new Date().toISOString().slice(0,10),cards:_cbSnap};var _o=D.card_due||{};
  if(JSON.stringify(_o.cards||{})!==JSON.stringify(_ns.cards)||_o.at!==_ns.at){D.card_due=_ns;if(typeof saveD==='function')saveD();}}_cbSnap=null;}catch(_e){}
}
var _cbSnap=null;
// remaining installment balance for a card: installments may store card NAME or card ID (e.g. 'c1')
function _cbInstLeft(c){try{if(typeof ccCalcDebt!=='function')return 0;var cid=c.id||((D.cards||[]).find(function(x){return x.name===c.name;})||{}).id;
  var a=ccCalcDebt(c.name).inst||0,b=(cid&&cid!==c.name)?(ccCalcDebt(cid).inst||0):0;return Math.round((a+b)*100)/100;}catch(e){return 0;}}
function _cbStmtOcc0(data,name){var r='';try{((data[name]&&data[name].items)||[]).forEach(function(o){if(o&&o.kind==='Card Statement'&&o.deadline instanceof Date){var d=o.deadline;r=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}});}catch(e){}return r;}

var _mExpanded={};
// v347: keep the expanded detail grid inside the visible table area (table may scroll sideways) — like To-Do.
function _recFitDet(){try{document.querySelectorAll('.rec-det').forEach(function(d){
 var t=d.closest('table');if(!t)return;var p=t.parentNode;
 // walk up to the nearest element that actually limits width (scroll wrapper / card)
 var lim=(t.closest&&t.closest('.rec-scroll'))||p;while(lim&&lim!==document.body&&!(lim.classList&&lim.classList.contains('rec-scroll'))){var cs=getComputedStyle(lim);if(/auto|scroll|hidden/.test(cs.overflowX)||lim.classList.contains('card'))break;lim=lim.parentNode;}
 var vw=Math.min((lim&&lim.clientWidth)||window.innerWidth,document.documentElement.clientWidth||window.innerWidth);
 var td=d.parentNode,off=0;try{off=Math.max(0,td.getBoundingClientRect().left-(lim?lim.getBoundingClientRect().left:0)+((lim&&lim.scrollLeft)||0));}catch(e){}
 d.style.width=Math.max(240,vw-off-24)+'px';});}catch(e){}}
window.addEventListener('resize',function(){_recFitDet();});
try{if(window.ResizeObserver){var _ro=new ResizeObserver(function(){_recFitDet();});setTimeout(function(){['monthly-body','yearly-body'].forEach(function(id){var e=document.getElementById(id);if(e&&e.closest('.card'))_ro.observe(e.closest('.card'));});},500);}}catch(e){}
// v349: Account column (destination account from Setup > Bank & Account) for Recurring / Planned.
function _acctOptsSel(sel){var a=(D.accounts||[]).slice().map(function(x){var bn=(x.bank&&typeof bankName==='function')?bankName(x.bank):(x.bank||'');return {id:x.id,l:(bn?bn+' \u00b7 ':'')+(x.name||'')};}).sort(function(p,q){return p.l.localeCompare(q.l);});
return '<option value="">\u2014</option>'+a.map(function(x){return '<option value="'+esc(x.id)+'"'+(x.id===sel?' selected':'')+'>'+esc(x.l)+'</option>';}).join('');}
function _acctLbl(id){var x=(D.accounts||[]).find(function(a){return a.id===id;});if(!x)return '';var bn=(x.bank&&typeof bankName==='function')?bankName(x.bank):(x.bank||'');return (bn?bn+' \u00b7 ':'')+(x.name||'');}
// v352 (UI standard, user Oct 30 2026): rows are READ-ONLY; edit via ✏️ -> popup -> Save. Exceptions kept
// clickable in the row: select checkbox, Auto checkbox, ▶ toggle, delete.
var _recCache={monthly:{},yearly:{},planned:{},inst:{}};
function _roize(root){
 root.querySelectorAll('input,select,textarea').forEach(function(el){
  if(el.type==='checkbox')return;
  var h=el.parentElement,hid=false;while(h&&h!==root){if(h.style&&h.style.display==='none'){hid=true;break;}h=h.parentElement;}
  if(hid){el.remove();return;}
  var txt=el.tagName==='SELECT'?((el.options[el.selectedIndex]||{}).text||''):(el.value||'');
  if(el.type==='date'&&txt&&typeof fmtDate==='function')txt=fmtDate(txt);
  var s=document.createElement('span');s.textContent=txt||'\u2014';s.style.cssText='font-size:11px;white-space:pre-wrap;'+(el.style.color?'color:'+el.style.color+';':'')+(el.style.fontWeight?'font-weight:'+el.style.fontWeight+';':'');
  el.parentNode.replaceChild(s,el);});
}
function _recRO(kind){try{
 var body=document.getElementById(kind+'-body');if(!body||!body.querySelectorAll)return;
 if(kind==='inst'){var CI=_recCache.inst={};body.querySelectorAll('tr[data-idx]').forEach(function(tr){var ck=tr.querySelector('input.inst-chk');if(!ck||ck.getAttribute('data-auto')!==null)return;var i=tr.getAttribute('data-idx');CI[i]={main:tr.innerHTML,det:''};_roize(tr);var last=tr.lastElementChild;if(last){last.insertAdjacentHTML('afterbegin','<button class="btn btn-ghost" style="font-size:10px;padding:2px 7px;margin-right:4px" title="Edit" onclick="recEditOpen(\'inst\','+i+')"><i class="fa-solid fa-pen"></i></button>');last.style.whiteSpace='nowrap';}});return;}
 var p=kind==='monthly'?'m':(kind==='yearly'?'y':'pl'),ra=kind==='monthly'?'data-mrow':(kind==='yearly'?'data-yrow':'data-plrow'),C=_recCache[kind]={};
 body.querySelectorAll('tr.'+p+'-main').forEach(function(tr){
  var i=tr.getAttribute(ra),det=body.querySelector('tr.'+p+'-detail['+ra+'="'+i+'"]');
  C[i]={main:tr.innerHTML,det:det?det.innerHTML:''};
  _roize(tr);if(det)_roize(det);
  var last=tr.lastElementChild;if(last)last.insertAdjacentHTML('afterbegin','<button class="btn btn-ghost" style="font-size:10px;padding:2px 7px;margin-right:4px" title="Edit" onclick="recEditOpen(\''+kind+'\','+i+')"><i class="fa-solid fa-pen"></i></button>');
  last&&(last.style.whiteSpace='nowrap');
 });}catch(e){console.error('_recRO',e);}}
function _noSaveHandlers(h){return h.replace(/ onchange="([^"]*)"/g,function(m,b){return /saveD|readAll/.test(b)?'':m;});}
function recEditOpen(kind,i){
 if(kind==='planned'&&typeof plEditOpen==='function'){plEditOpen(i);return;}   // Nov 10 2026: Planned uses the Add form layout
 var c=(_recCache[kind]||{})[i];if(!c)return;var arr=kind==='monthly'?D.monthly:(kind==='yearly'?D.yearly:(kind==='inst'?D.installments:D.planned)),it=arr[i];if(!it)return;
 var hdr=document.getElementById(kind+'-hdr'),heads=hdr?Array.prototype.map.call(hdr.children,function(th){return (th.textContent||'').replace(/[\u25b2\u25bc]/g,'').trim();}):[];
 var t=document.createElement('table');t.innerHTML='<tbody><tr>'+_noSaveHandlers(c.main)+'</tr></tbody>';
 var tds=t.querySelectorAll('td'),boxes='';
 var BOX='background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0',LBL='font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px';
 for(var k=(kind==='inst'?1:2);k<tds.length-1;k++){if(kind==='inst'&&/^source$/i.test(heads[k]||''))continue;boxes+='<div style="'+BOX+'"><div style="'+LBL+'">'+(heads[k]||'')+'</div>'+tds[k].innerHTML+'</div>';}
 var dt=document.createElement('table');dt.innerHTML='<tbody><tr>'+_noSaveHandlers(c.det)+'</tr></tbody>';
 var dtd=dt.querySelectorAll('td'),detH=dtd.length?dtd[dtd.length-1].innerHTML:'';
 var ov=document.getElementById('rec-edit-ov');if(ov)ov.remove();
 ov=document.createElement('div');ov.id='rec-edit-ov';
 ov.style.cssText='position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px';
 ov.addEventListener('click',function(e){if(e.target===ov)recEditClose();});
 ov.innerHTML='<style>#rec-edit-ov .sel,#rec-edit-ov input:not([type=checkbox]),#rec-edit-ov textarea{width:100%!important;max-width:none!important;box-sizing:border-box}#rec-edit-ov .rec-det{width:auto!important;position:static!important}</style>'+
  '<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(760px,96vw);max-height:90vh;overflow:auto;box-shadow:0 10px 40px rgba(0,0,0,.3)">'+
  ((window._recNew&&window._recNew.i===i&&window._recNew.kind===kind)?'<h3 style="margin:0 0 12px;font-size:14px"><i class="fa-solid fa-plus"></i> New '+kind+' recurring</h3>':'<h3 style="margin:0 0 12px;font-size:14px"><i class="fa-solid fa-pen"></i> Edit '+(kind==='inst'?'installment':kind)+' \u00b7 '+esc(it.name||'')+'</h3>')+
  '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px;font-size:11px;margin-bottom:10px">'+boxes+'</div>'+
  '<div class="'+(kind==='monthly'?'m':(kind==='yearly'?'y':'pl'))+'-detail">'+detH+'</div>'+
  '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px"><button class="btn btn-ghost" onclick="recEditClose()">Cancel</button><button class="btn btn-primary" onclick="recEditSave(\''+kind+'\','+i+')"><i class="fa-solid fa-check"></i> Save</button></div>'+
  '<div style="font-size:9px;color:var(--text3);margin-top:6px;text-align:right">Enter = Save \u00b7 Esc = Cancel</div></div>';
 document.body.appendChild(ov);
 ov.addEventListener('keydown',function(e){if(e.key==='Escape')recEditClose();else if(e.key==='Enter'&&e.target.tagName!=='TEXTAREA'){e.preventDefault();recEditSave(kind,i);}});
 setTimeout(function(){var f=ov.querySelector('input:not([type=checkbox])');if(f)f.focus();},30);
}
function recEditClose(){var ov=document.getElementById('rec-edit-ov');if(ov)ov.remove();
 var n=window._recNew;if(n){window._recNew=null;var A=n.kind==='yearly'?D.yearly:D.monthly;if(A[n.i]===n.it){A.splice(n.i,1);saveD();}   // Cancel on a NEW item = discard it
 if(n.kind==='yearly'){renderYearly();try{filterYearly();}catch(e){}}else{renderMonthly();try{filterMonthly();}catch(e){}}}}
function recEditSave(kind,i){
 var ov=document.getElementById('rec-edit-ov');if(!ov)return;var arr=kind==='monthly'?D.monthly:(kind==='yearly'?D.yearly:(kind==='inst'?D.installments:D.planned));
 var cb=kind==='inst'?null:ov.querySelector('input[type=checkbox]:not(.m-chk):not(.y-chk):not(.pl-chk)');if(cb&&arr[i])arr[i].auto_pay=cb.checked;
 readAll();
 var _isNew=!!(window._recNew&&window._recNew.i===i&&window._recNew.kind===kind);
 if(_isNew&&arr[i]&&(!String(arr[i].name||'').trim()||!(+arr[i].amount>0))){
  var _q=function(f){return ov.querySelector('[data-f="'+f+'"]');};
  if(typeof cmCheckReq==='function')cmCheckReq([[_q('name'),!String(arr[i].name||'').trim(),'Enter a name'],[_q('amount'),!(+arr[i].amount>0),'Enter an amount > 0']]);
  if(typeof toast==='function')toast('\u26a0\ufe0f Please fill the highlighted fields');return;}
 window._recNew=null;saveD();recEditClose();
 if(kind==='monthly'){renderMonthly();try{filterMonthly();}catch(e){}}else if(kind==='yearly'){renderYearly();try{filterYearly();}catch(e){}}else if(kind==='inst'){try{if(typeof autoFinishInstallments==='function')autoFinishInstallments();}catch(e){}try{simulate();}catch(e){}renderInst();try{filterInst();}catch(e){}try{renderInstMonthly();}catch(e){}}else{try{simulate();}catch(e){}renderPlanned();try{filterPlanned();}catch(e){}}
 try{if(typeof renderBillReminder==='function')renderBillReminder();}catch(e){}try{if(typeof simulate==='function')simulate();}catch(e){}
 var r=document.querySelector('#'+kind+'-body tr[data-'+(kind==='monthly'?'mrow':(kind==='yearly'?'yrow':(kind==='inst'?'idx':'plrow')))+'="'+i+'"]');if(r){r.style.boxShadow='inset 3px 0 0 var(--primary)';r.style.background='var(--primary-bg,rgba(59,130,246,0.06))';}
 if(typeof toast==='function')toast('\u2705 Saved');
}
window.recEditOpen=recEditOpen;window.recEditClose=recEditClose;window.recEditSave=recEditSave;
function mToggle(i){_mExpanded[i]=!_mExpanded[i];renderMonthly();if(typeof filterMonthly==='function')try{filterMonthly()}catch(e){}}
function renderMonthly(){
document.getElementById('monthly-hdr').innerHTML='<th style="width:24px"><input type="checkbox" onchange="toggleAllMonthly(this.checked)"></th><th style="width:20px"></th>'+sHdr('monthly','name','Name')+sHdr('monthly','direction','I/E')+sHdr('monthly','type','Type')+sHdr('monthly','amount','Amount')+sHdr('monthly','billing_day','Bill Day')+sHdr('monthly','card','Pay By')+sHdr('monthly','account','Account')+sHdr('monthly','auto_pay','Auto')+sHdr('monthly','status','Status')+'<th></th>';
document.getElementById('monthly-body').innerHTML=D.monthly.map(function(m,i){var ep2=effPayment(m),ed=ep2.day,sh=m.card!=='Cash/Direct'&&(ed!==m.billing_day||ep2.monthShift>0),ms=ep2.monthShift;
var dirCls=m.direction==='income'?'color:var(--success);font-weight:600':'';
var st=m.status||'Active';var stStyle=st==='Hold'?'color:var(--warning)':st==='Cancelled'?'color:var(--error);text-decoration:line-through':'color:var(--success)';
var rowOpac=st!=='Active'?'opacity:.5;':'';
var open=!!_mExpanded[i];
var em=m.end_mode||'forever';var endHtml='<select class="sel" style="font-size:9px;width:80px" data-mi="'+i+'" data-f="end_mode" onchange="var dr=this.closest(\'.m-detail\').querySelector(\'.m-enddt\');if(dr)dr.style.display=this.value===\'date\'?\'\':\'none\'"><option value="forever"'+(em==='forever'?' selected':'')+'>∞ Forever</option><option value="date"'+(em==='date'?' selected':'')+'>📅 Until</option></select>';
endHtml+='<input type="date" class="inp m-enddt" value="'+(em==='date'?(m.end_date||''):'')+'" style="width:120px;font-size:9px;margin-left:4px;display:'+(em==='date'?'':'none')+'" data-mi="'+i+'" data-f="end_date">';
var sm2=m.start_mode||'forever';var startHtml='<select class="sel" style="font-size:9px;width:80px" data-mi="'+i+'" data-f="start_mode" onchange="var dr=this.closest(\'.m-detail\').querySelector(\'.m-startdt\');if(dr)dr.style.display=this.value===\'date\'?\'\':\'none\'"><option value="forever"'+(sm2==='forever'?' selected':'')+'>∞ Always</option><option value="date"'+(sm2==='date'?' selected':'')+'>📅 From</option></select>';
startHtml+='<input type="date" class="inp m-startdt" value="'+(sm2==='date'?(m.start_date||''):'')+'" style="width:120px;font-size:9px;margin-left:4px;display:'+(sm2==='date'?'':'none')+'" data-mi="'+i+'" data-f="start_date">';
var dmode=m.deadline_mode||(m.card&&m.card!=='Cash/Direct'?'card':'custom');
var dlHtml='<select class="sel" style="font-size:9px;width:70px" data-mi="'+i+'" data-f="deadline_mode" onchange="var dr=this.closest(\'.m-detail\').querySelector(\'.m-dldd\');if(dr)dr.style.display=this.value===\'custom\'?\'\':\'none\'">'+(m.card&&m.card!=='Cash/Direct'?'<option value="card"'+(dmode==='card'?' selected':'')+'>Card</option>':'')+'<option value="custom"'+(dmode==='custom'?' selected':'')+'>Day</option></select>';
dlHtml+='<input type="number" class="inp inp-num m-dldd" min="1" max="31" value="'+(m.deadline_day||'')+'" placeholder="dd" style="width:46px;font-size:9px;margin-left:4px;display:'+(dmode==='custom'?'':'none')+'" data-mi="'+i+'" data-f="deadline_day">';
var effTxt=(sh?'<span class="shifted">'+ord(ed)+(ms>0?' +1mo':'')+'</span>':'<span class="orig">'+ord(ed)+'</span>');
// main row
var mainRow='<tr class="m-main" data-mrow="'+i+'" style="'+(m.direction==='income'?'background:rgba(16,185,129,0.05)':'')+rowOpac+'"><td><input type="checkbox" class="m-chk" data-idx="'+i+'" onchange="updateMonthlyBulk()"></td>'+
'<td><span style="display:inline-block;cursor:pointer;user-select:none;font-size:10px;color:var(--text3);transition:transform .15s;transform:rotate('+(open?'90':'0')+'deg)" onclick="mToggle('+i+')" title="Show details">\u25b6</span></td>'+
'<td><input class="inp-inline" value="'+esc(m.name)+'" data-mi="'+i+'" data-f="name"></td>'+
'<td><select class="sel" style="'+dirCls+'" data-mi="'+i+'" data-f="direction">'+dirOpts(m.direction)+'</select></td>'+
'<td><span style="display:inline-flex;align-items:center;gap:4px">'+typeIcon(m.type)+'<select class="sel" data-mi="'+i+'" data-f="type">'+tOpts(m.type)+'</select></span></td>'+
'<td class="r"><input class="inp inp-num" type="text" value="'+fmt(m.amount)+'" style="width:90px;padding:2px 4px;font-size:11px" data-mi="'+i+'" data-f="amount" onfocus="var v=parseFloat(this.value.replace(/,/g,\'\'));this.value=v||\'\';" onblur="this.value=(parseFloat(this.value.replace(/,/g,\'\'))||0).toLocaleString(\'en-US\',{minimumFractionDigits:2,maximumFractionDigits:2})"></td>'+'<td class="r"><input type="number" class="inp inp-num" value="'+m.billing_day+'" min="1" max="31" style="width:46px;font-size:11px" data-mi="'+i+'" data-f="billing_day"></td>'+
'<td><select class="sel" data-mi="'+i+'" data-f="card">'+cOpts(m.card)+'</select></td>'+'<td><select class="sel" style="font-size:10px;max-width:150px" data-mi="'+i+'" data-f="account" onchange="readAll();saveD();" title="Transfer to account">'+_acctOptsSel(m.account)+'</select></td>'+'<td class="r"><input type="checkbox" '+(m.auto_pay?'checked':'')+' title="'+(m.auto_pay?'Auto-charged':'Manual payment')+'" onchange="D.monthly['+i+'].auto_pay=this.checked;saveD();if(typeof renderBillReminder===\'function\')try{renderBillReminder()}catch(e){}"></td>'+
'<td><select class="sel" style="font-size:9px;'+stStyle+'" data-mi="'+i+'" data-f="status"><option value="Active"'+(st==='Active'?' selected':'')+' style="color:var(--success)">Active</option><option value="Hold"'+(st==='Hold'?' selected':'')+' style="color:var(--warning)">Hold</option><option value="Cancelled"'+(st==='Cancelled'?' selected':'')+' style="color:var(--error)">Cancelled</option></select></td>'+
'<td><button class="del-btn" onclick="if(!confirm(\'Delete this item?\'))return;readAll();D.monthly.splice('+i+',1);saveD();simulate();renderAllTabs()"><i class="fa-solid fa-trash"></i></button></td></tr>';
// detail row (timing/period settings) — spans all columns, hidden unless expanded
var detail='<tr class="m-detail" data-mrow="'+i+'" style="'+(open?'':'display:none;')+(m.direction==='income'?'background:rgba(16,185,129,0.03)':'background:var(--bg3)')+rowOpac+'"><td></td><td></td><td colspan="10" style="padding:8px 10px">'+
'<div class="rec-det" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;font-size:10px;position:sticky;left:8px;box-sizing:border-box;max-width:100%">'+

'<div style="background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px">Effective pay</div><div style="padding:3px 0">'+effTxt+'</div></div>'+
'<div style="background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px">Deadline</div><div style="display:flex;align-items:center">'+dlHtml+'</div></div>'+
'<div style="background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px">Starts</div><div style="display:flex;align-items:center">'+startHtml+'</div></div>'+
'<div style="background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px" title="\u0e08\u0e48\u0e32\u0e22\u0e2b\u0e25\u0e31\u0e07\u0e43\u0e0a\u0e49 (arrears)=\u0e1a\u0e31\u0e15\u0e23/\u0e04\u0e48\u0e32\u0e44\u0e1f/\u0e04\u0e48\u0e32\u0e19\u0e49\u0e33 \u00b7 \u0e08\u0e48\u0e32\u0e22\u0e01\u0e48\u0e2d\u0e19\u0e43\u0e0a\u0e49 (advance)=Netflix/iCloud">Billing</div>'+'<select class="sel" style="font-size:9px;width:118px" data-mi="'+i+'" data-f="billing_mode" onchange="readAll();D.monthly['+i+'].billing_mode=this.value;saveD();if(typeof renderBillReminder===\'function\')try{renderBillReminder()}catch(e){}if(typeof simulate===\'function\')try{simulate()}catch(e){}"><option value="advance"'+((m.billing_mode==='advance')?' selected':'')+'>\u2192 \u0e08\u0e48\u0e32\u0e22\u0e01\u0e48\u0e2d\u0e19\u0e43\u0e0a\u0e49</option><option value="arrears"'+((m.billing_mode==='advance')?'':' selected')+'>\u2190 \u0e08\u0e48\u0e32\u0e22\u0e2b\u0e25\u0e31\u0e07\u0e43\u0e0a\u0e49</option></select></div>'+
'<div style="background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px">Period</div>'+'<select class="sel" style="font-size:9px;width:118px" data-mi="'+i+'" data-f="period_rule" onchange="readAll();D.monthly['+i+'].period_rule=this.value;saveD();if(typeof renderBillReminder===\'function\')try{renderBillReminder()}catch(e){}if(typeof simulate===\'function\')try{simulate()}catch(e){}"><option value="prev"'+((m.period_rule==='prev')?' selected':'')+'>\u0e40\u0e14\u0e37\u0e2d\u0e19\u0e01\u0e48\u0e2d\u0e19 statement (prev)</option><option value="same"'+((m.period_rule==='prev')?'':' selected')+'>\u0e40\u0e14\u0e37\u0e2d\u0e19\u0e40\u0e14\u0e35\u0e22\u0e27\u0e01\u0e31\u0e1a statement (same)</option></select></div>'+
'<div style="background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px">Ends</div><div style="display:flex;align-items:center">'+endHtml+'</div></div>'+
'<div style="background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px" title="Link this recurring bill to a utility so months with a real UtilityLog bill skip this forecast (no double-count). Saves automatically.">Utility link</div><div style="display:flex;align-items:center"><select class="sel" style="font-size:9px;width:110px" data-mi="'+i+'" data-f="util_link" onchange="D.monthly['+i+'].util_link=this.value;saveD();if(typeof simulate===\'function\')simulate();if(typeof toast===\'function\')toast(\'\\u2705 Saved\')"><option value=""'+(!m.util_link?' selected':'')+'>\u2014 None</option><option value="electric"'+(m.util_link==='electric'?' selected':'')+'>\u26a1 Electricity</option><option value="water"'+(m.util_link==='water'?' selected':'')+'>\ud83d\udca7 Water</option></select></div></div>'+
'<div style="background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px" title="Link this recurring bill to a credit card so months with a real statement (from card_bills) skip this forecast (no double-count). Saves automatically.">Card link</div><div style="display:flex;align-items:center"><select class="sel" style="font-size:9px;width:110px" data-mi="'+i+'" data-f="card_link" onchange="D.monthly['+i+'].card_link=this.value;saveD();if(typeof simulate===\'function\')simulate();if(typeof toast===\'function\')toast(\'\\u2705 Saved\')"><option value=""'+(!m.card_link?' selected':'')+'>\u2014 None</option>'+((D.cards||[]).map(function(_c){return '<option value="'+esc(_c.name)+'"'+(m.card_link===_c.name?' selected':'')+'>\ud83d\udcb3 '+esc(_c.name)+'</option>';}).join(''))+'</select></div></div>'+

'<div style="background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0;grid-column:1/-1"><div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px">Remarks</div><textarea class="inp" rows="2" placeholder="\u0e42\u0e19\u0e49\u0e15\u0e40\u0e1e\u0e34\u0e48\u0e21\u0e40\u0e15\u0e34\u0e21" style="width:100%;font-size:11px;resize:vertical;box-sizing:border-box" data-mi="'+i+'" data-f="remarks" onchange="D.monthly['+i+'].remarks=this.value;saveD();">'+esc(m.remarks||'')+'</textarea></div>'+'</div></td></tr>';
return mainRow+detail}).join('');_recFitDet();_recRO('monthly');}

/* Add Monthly / Add Yearly open a popup form (same pattern as To-Do / Planned): the item is added
   only on Save, then the page scrolls to the new row and outlines it. Advanced timing (start/end,
   deadline, utility link, installment periods) is still set in the row's ▶ detail after saving. */
function _recAddOpen(kind){
readAll();
var Y=kind==='yearly';
var ov=document.getElementById('rec-add-ov');
if(!ov){ov=document.createElement('div');ov.id='rec-add-ov';
 ov.style.cssText='position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px';
 ov.addEventListener('mousedown',function(e){if(e.target===ov)recAddClose();});
 document.body.appendChild(ov);}
var row=function(lbl,html){return '<div style="display:flex;flex-direction:column;gap:3px"><label style="font-size:10px;color:var(--text3)">'+lbl+'</label>'+html+'</div>';};
var monthSel='<select id="ra-month" class="sel">'+MO.map(function(mn,mi){return '<option value="'+(mi+1)+'"'+(mi===new Date().getMonth()?' selected':'')+'>'+mn+'</option>';}).join('')+'</select>';
ov.innerHTML='<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(480px,96vw);box-shadow:0 10px 40px rgba(0,0,0,.3)" onkeydown="if(event.key===\'Escape\')recAddClose();if(event.key===\'Enter\'){event.preventDefault();recAddSave(\''+kind+'\');}">'
 +'<h3 style="margin:0 0 12px;font-size:14px"><i class="fa-solid fa-plus"></i> New '+(Y?'yearly':'monthly')+' recurring</h3>'
 +'<div style="display:grid;gap:10px">'
 +row('Name *','<input id="ra-name" class="inp" placeholder="'+(Y?'e.g. Car insurance':'e.g. Netflix')+'" style="width:100%">')
 +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'
 +row('Income / Expense','<select id="ra-dir" class="sel">'+dirOpts('expense')+'</select>')
 +row('Type','<select id="ra-type" class="sel">'+tOpts((D.types[0]&&D.types[0].id)||'')+'</select>')
 +'</div>'
 +'<div style="display:grid;grid-template-columns:'+(Y?'1fr 1fr 1fr':'1fr 1fr')+';gap:10px">'
 +row('Amount *','<input id="ra-amt" class="inp inp-num" inputmode="decimal" placeholder="0.00">')
 +row('Billing day *','<input id="ra-day" type="number" min="1" max="31" class="inp inp-num" value="1">')
 +(Y?row('Month','<span>'+monthSel+'</span>'):'')
 +'</div>'
 +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'+row('Card','<select id="ra-card" class="sel">'+cOpts('Cash/Direct')+'</select>')+row('Account','<select id="ra-acct" class="sel">'+_acctOptsSel('')+'</select>')+'</div>'
 +(Y?row('Pay mode','<div style="display:flex;gap:8px;align-items:center"><select id="ra-pay" class="sel" onchange="document.getElementById(\'ra-perwrap\').style.visibility=this.value===\'installment\'?\'visible\':\'hidden\'"><option value="full">Full</option><option value="installment">Installment</option></select><span id="ra-perwrap" style="visibility:hidden;font-size:10px;color:var(--text3)"><input id="ra-per" type="number" min="1" max="60" value="10" class="inp inp-num" style="width:56px"> periods</span></div>'):'')
 +'<label style="display:inline-flex;align-items:center;gap:6px;font-size:10px;color:var(--text2)"><input type="checkbox" id="ra-auto"> Auto-charged (auto-pay)</label>'
 +'</div>'
 +'<div id="ra-err" style="color:var(--error);font-size:10px;min-height:14px;margin-top:6px"></div>'
 +'<div style="display:flex;justify-content:space-between;gap:8px;margin-top:4px"><button class="btn btn-ghost" onclick="recAddClose()">Cancel</button><span style="display:flex;gap:8px"><button class="btn btn-ghost" onclick="recAddSaveMore(\''+kind+'\')" title="Save, then open all fields (deadline, starts/ends, billing, period, links, remarks)"><i class="fa-solid fa-sliders"></i> Save &amp; more details</button><button class="btn btn-primary" onclick="recAddSave(\''+kind+'\')"><i class="fa-solid fa-check"></i> Save</button></span></div>'
 +'<div style="font-size:9px;color:var(--text3);margin-top:6px">Enter = Save \u00b7 Esc = Cancel \u00b7 deadline, starts/ends, billing, period'+(Y?'':', links')+' \u2192 Save &amp; more details</div>'
 +'</div>';
ov.style.display='flex';
setTimeout(function(){var e=document.getElementById('ra-name');if(e)e.focus();},30);
}
function recAddClose(){var ov=document.getElementById('rec-add-ov');if(ov){ov.style.display='none';ov.innerHTML='';}}
function recAddSave(kind){
var Y=kind==='yearly';
var g=function(id){var e=document.getElementById(id);return e?String(e.value).trim():'';};
var err=function(m,f){var e=document.getElementById('ra-err');if(e)e.textContent=m;var fe=document.getElementById(f);if(fe&&typeof cmMarkReq==='function')cmMarkReq(fe,m);if(fe&&fe.focus)fe.focus();};
var name=g('ra-name'); if(!name){err('Please enter a name','ra-name');return;}
var amt=parseFloat(g('ra-amt').replace(/,/g,'')); if(!(amt>0)){err('Enter an amount greater than 0','ra-amt');return;}
var day=parseInt(g('ra-day'),10); if(!(day>=1&&day<=31)){err('Billing day must be 1-31','ra-day');return;}
var ae=document.getElementById('ra-auto'), auto=!!(ae&&ae.checked);
var base={name:name,type:g('ra-type')||D.types[0]||'Other',amount:amt,billing_day:day,card:g('ra-card')||'Cash/Direct',account:g('ra-acct'),
 direction:g('ra-dir')||'expense',status:'Active',start_mode:'forever',deadline_mode:((g('ra-card')||'Cash/Direct')!=='Cash/Direct'?'card':'custom'),deadline_day:'',auto_pay:auto};
var list,idx,sel;
if(Y){
 var pm=g('ra-pay')||'full', per=pm==='installment'?Math.max(1,Math.min(60,parseInt(g('ra-per'),10)||1)):1;
 base.month=parseInt(g('ra-month'),10)||1; base.pay_mode=pm; base.inst_periods=per; base.own_by='me'; base.start_from='';
 D.yearly.push(base); idx=D.yearly.length-1; sel='#yearly-body tr.y-main[data-yrow="'+idx+'"]';
}else{
 base.start_date=''; base.end_mode='forever'; base.end_date='';
 D.monthly.push(base); idx=D.monthly.length-1; sel='#monthly-body tr.m-main[data-mrow="'+idx+'"]';
}
saveD();recAddClose();
simulate();renderAllTabs();
try{Y?filterYearly():filterMonthly();}catch(e){}
var r=document.querySelector(sel);
if(r){r.style.boxShadow='inset 3px 0 0 var(--primary)';r.style.background='var(--primary-bg,rgba(59,130,246,0.06))';if(r.scrollIntoView){try{r.scrollIntoView({behavior:'smooth',block:'center'});}catch(e){}}}
if(typeof toast==='function')toast('\u2705 '+(Y?'Yearly':'Monthly')+' item added');
// Nov 20 2026: "Save & more details" → open the full Edit popup for the new item (deadline, starts/ends, billing, period, links, remarks)
if(window._recAddMore){window._recAddMore=false;setTimeout(function(){try{recEditOpen(Y?'yearly':'monthly',idx);}catch(e){}},80);}
}
function recAddSaveMore(kind){window._recAddMore=true;recAddSave(kind);if(document.getElementById('ra-err')&&document.getElementById('ra-err').textContent)window._recAddMore=false;}
// Nov 20 2026 (user): ONE form for Add + Edit, Monthly + Yearly. Add = create a draft row with full defaults,
// open the same Edit popup titled "New …"; Save keeps it (Name + Amount required), Cancel/✕/Esc discards it.
function _recNewDraft(kind){readAll();var Y=kind==='yearly';
 var it={name:'',type:(D.types[0]&&D.types[0].id)||'Other',amount:0,billing_day:1,card:'Cash/Direct',account:'',direction:'expense',status:'Active',
  start_mode:'forever',deadline_mode:'custom',deadline_day:'',auto_pay:false,remarks:''};
 if(Y){it.month=new Date().getMonth()+1;it.pay_mode='full';it.inst_periods=1;it.own_by='me';it.start_from='';}
 else{it.start_date='';it.end_mode='forever';it.end_date='';it.util_link='';it.card_link='';}
 var A=Y?D.yearly:D.monthly;A.push(it);var i=A.length-1;window._recNew={kind:kind,i:i,it:it};
 if(Y){renderYearly();try{filterYearly();}catch(e){}}else{renderMonthly();try{filterMonthly();}catch(e){}}
 recEditOpen(kind,i);
 if(!document.getElementById('rec-edit-ov')){window._recNew=null;A.splice(i,1);_recAddOpen(kind);}   // safety: fall back to the old quick form
}
function addMonthly(){_recNewDraft('monthly');}

function toggleAllMonthly(c){document.querySelectorAll('.m-chk').forEach(function(cb){var tr=cb.closest('tr');if(tr&&tr.style.display!=='none')cb.checked=c});updateMonthlyBulk()}
function updateMonthlyBulk(){var n=document.querySelectorAll('.m-chk:checked').length;var el=document.getElementById('monthly-bulk');if(el)el.style.display=n>0?'':'none';var c=document.getElementById('m-sel-count');if(c)c.textContent=n}
function deleteSelectedMonthly(){var idxs=[];document.querySelectorAll('.m-chk:checked').forEach(function(cb){idxs.push(parseInt(cb.dataset.idx))});if(!idxs.length)return;if(!confirm('Delete '+idxs.length+' monthly item(s)?'))return;readAll();idxs.sort(function(a,b){return b-a});idxs.forEach(function(i){D.monthly.splice(i,1)});saveD();renderMonthly();filterMonthly();toast('\ud83d\uddd1\ufe0f Deleted '+idxs.length+' item(s)')}

// YEARLY

var _yExpanded={};
function yToggle(i){_yExpanded[i]=!_yExpanded[i];renderYearly();if(typeof filterYearly==='function')try{filterYearly()}catch(e){}}
function renderYearly(){
document.getElementById('yearly-hdr').innerHTML='<th style="width:24px"><input type="checkbox" onchange="toggleAllYearly(this.checked)"></th><th style="width:20px"></th>'+sHdr('yearly','name','Name')+sHdr('yearly','direction','I/E')+sHdr('yearly','type','Type')+sHdr('yearly','amount','Amount')+sHdr('yearly','billing_day','Day')+sHdr('yearly','month','Month')+sHdr('yearly','card','Card')+sHdr('yearly','account','Account')+sHdr('yearly','auto_pay','Auto')+sHdr('yearly','status','Status')+'<th></th>';
document.getElementById('yearly-body').innerHTML=D.yearly.map(function(y,i){
var yDirCls=y.direction==='income'?'color:var(--success);font-weight:600':'';
var yst=y.status||'Active';var ystStyle=yst==='Hold'?'color:var(--warning)':yst==='Cancelled'?'color:var(--error);text-decoration:line-through':'color:var(--success)';
var yRowOpac=yst!=='Active'?'opacity:.5;':'';
var open=!!_yExpanded[i];
var dmode=(y.deadline_mode||(y.card&&y.card!=='Cash/Direct'?'card':'custom'));
var dlHtml='<select class="sel" style="font-size:9px;width:70px" data-yi="'+i+'" data-f="deadline_mode" onchange="var dr=this.closest(\'.y-detail\').querySelector(\'.y-dldd\');if(dr)dr.style.display=this.value===\'custom\'?\'\':\'none\'">'+((y.card&&y.card!=='Cash/Direct')?'<option value="card"'+(dmode==='card'?' selected':'')+'>Card</option>':'')+'<option value="custom"'+(dmode==='custom'?' selected':'')+'>Day</option></select><input type="number" class="inp inp-num y-dldd" min="1" max="31" value="'+(y.deadline_day||'')+'" placeholder="dd" style="width:46px;font-size:9px;margin-left:4px;display:'+(dmode==='custom'?'':'none')+'" data-yi="'+i+'" data-f="deadline_day">';
var smode=(y.start_mode||'forever');
var startHtml='<select class="sel" style="font-size:9px;width:80px" data-yi="'+i+'" data-f="start_mode" onchange="var dr=this.closest(\'.y-detail\').querySelector(\'.y-startdt\');if(dr)dr.style.display=this.value===\'date\'?\'\':\'none\'"><option value="forever"'+(smode==='forever'?' selected':'')+'>∞ Always</option><option value="date"'+(smode==='date'?' selected':'')+'>📅 From</option></select><input type="date" class="inp y-startdt" value="'+(smode==='date'?(y.start_from||''):'')+'" style="width:120px;font-size:9px;margin-left:4px;display:'+(smode==='date'?'':'none')+'" data-yi="'+i+'" data-f="start_from">';
var periodsHtml=(y.pay_mode==='installment'?'<input type="number" class="inp inp-num" value="'+y.inst_periods+'" min="1" max="60" style="width:46px;font-size:10px" data-yi="'+i+'" data-f="inst_periods">':'<input type="number" class="inp inp-num" value="1" min="1" max="1" disabled style="width:46px;font-size:10px;opacity:.5" data-yi="'+i+'" data-f="inst_periods">');
var payModeHtml='<select class="sel" data-yi="'+i+'" data-f="pay_mode" onchange="readAll();if(this.value===\'full\')D.yearly['+i+'].inst_periods=1;saveD();renderYearly();filterYearly()"><option value="full"'+(y.pay_mode==='full'?' selected':'')+'>Full</option><option value="installment"'+(y.pay_mode==='installment'?' selected':'')+'>Installment</option></select>';
// main row
var mainRow='<tr class="y-main" data-yrow="'+i+'" style="'+(y.direction==='income'?'background:rgba(16,185,129,0.05)':'')+yRowOpac+'"><td><input type="checkbox" class="y-chk" data-idx="'+i+'" onchange="updateYearlyBulk()"></td>'+
'<td><span style="display:inline-block;cursor:pointer;user-select:none;font-size:10px;color:var(--text3);transition:transform .15s;transform:rotate('+(open?'90':'0')+'deg)" onclick="yToggle('+i+')" title="Show details">\u25b6</span></td>'+
// Nov 20 2026: pay-mode flag beside the name
'<td><div style="display:flex;align-items:center;gap:5px"><input class="inp-inline" value="'+esc(y.name)+'" data-yi="'+i+'" data-f="name" style="flex:1;min-width:0">'+(y.pay_mode==='installment'?'<span title="จ่ายแบบผ่อน" style="white-space:nowrap;font-size:9px;font-weight:700;padding:1px 7px;border-radius:999px;border:1px solid var(--primary);color:var(--primary)">ผ่อน '+(y.inst_periods||1)+' งวด</span>':'<span title="จ่ายเต็มจำนวน" style="white-space:nowrap;font-size:9px;padding:1px 7px;border-radius:999px;border:1px solid var(--border);color:var(--text3)">Full</span>')+'</div></td>'+
'<td><select class="sel" style="'+yDirCls+'" data-yi="'+i+'" data-f="direction">'+dirOpts(y.direction)+'</select></td>'+
'<td><span style="display:inline-flex;align-items:center;gap:4px">'+typeIcon(y.type)+'<select class="sel" data-yi="'+i+'" data-f="type">'+tOpts(y.type)+'</select></span></td>'+
'<td class="r"><input class="inp inp-num" type="text" value="'+fmt(y.amount)+'" style="width:90px;padding:2px 4px;font-size:11px" data-yi="'+i+'" data-f="amount" onfocus="var v=parseFloat(this.value.replace(/,/g,\'\'));this.value=v||\'\';" onblur="this.value=(parseFloat(this.value.replace(/,/g,\'\'))||0).toLocaleString(\'en-US\',{minimumFractionDigits:2,maximumFractionDigits:2})"></td>'+
'<td class="r"><input type="number" class="inp inp-num" value="'+y.billing_day+'" min="1" max="31" style="width:46px;font-size:11px" data-yi="'+i+'" data-f="billing_day"></td>'+
'<td><select class="sel" style="width:56px;font-size:10px" data-yi="'+i+'" data-f="month">'+MO.map(function(mn,mi){return '<option value="'+(mi+1)+'"'+(y.month===mi+1?' selected':'')+'>'+mn+'</option>'}).join('')+'</select></td>'+
'<td><select class="sel" data-yi="'+i+'" data-f="card">'+cOpts(y.card)+'</select></td>'+'<td><select class="sel" style="font-size:10px;max-width:150px" data-yi="'+i+'" data-f="account" onchange="readAll();saveD();" title="Transfer to account">'+_acctOptsSel(y.account)+'</select></td>'+
'<td class="r"><input type="checkbox" '+(y.auto_pay?'checked':'')+' title="'+(y.auto_pay?'Auto-charged':'Manual payment')+'" onchange="D.yearly['+i+'].auto_pay=this.checked;saveD();if(typeof renderBillReminder===\'function\')try{renderBillReminder()}catch(e){}"></td>'+
'<td><select class="sel" style="font-size:9px;'+ystStyle+'" data-yi="'+i+'" data-f="status"><option value="Active"'+(yst==='Active'?' selected':'')+' style="color:var(--success)">Active</option><option value="Hold"'+(yst==='Hold'?' selected':'')+' style="color:var(--warning)">Hold</option><option value="Cancelled"'+(yst==='Cancelled'?' selected':'')+' style="color:var(--error)">Cancelled</option></select></td>'+
'<td><button class="del-btn" onclick="if(!confirm(\'Delete this item?\'))return;readAll();D.yearly.splice('+i+',1);saveD();simulate();renderAllTabs()"><i class="fa-solid fa-trash"></i></button></td></tr>';
// detail row
var detail='<tr class="y-detail" data-yrow="'+i+'" style="'+(open?'':'display:none;')+(y.direction==='income'?'background:rgba(16,185,129,0.03)':'background:var(--bg3)')+yRowOpac+'"><td></td><td></td><td colspan="10" style="padding:8px 10px">'+
'<div class="rec-det" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;font-size:10px;position:sticky;left:8px;box-sizing:border-box;max-width:100%">'+
'<div style="background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px">Pay Mode</div>'+payModeHtml+'</div>'+
'<div style="background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px">Periods</div>'+periodsHtml+'</div>'+
'<div style="background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px">Deadline</div><div style="display:flex;align-items:center">'+dlHtml+'</div></div>'+
'<div style="background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px">Starts</div><div style="display:flex;align-items:center">'+startHtml+'</div></div>'+
'<div style="background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px" title="\u0e08\u0e48\u0e32\u0e22\u0e2b\u0e25\u0e31\u0e07\u0e43\u0e0a\u0e49 (arrears) \u00b7 \u0e08\u0e48\u0e32\u0e22\u0e01\u0e48\u0e2d\u0e19\u0e43\u0e0a\u0e49 (advance)">Billing</div>'+'<select class="sel" style="font-size:9px;width:118px" data-yi="'+i+'" data-f="billing_mode" onchange="readAll();D.yearly['+i+'].billing_mode=this.value;saveD();if(typeof renderBillReminder===\'function\')try{renderBillReminder()}catch(e){}if(typeof simulate===\'function\')try{simulate()}catch(e){}"><option value="advance"'+((y.billing_mode==='advance')?' selected':'')+'>\u2192 \u0e08\u0e48\u0e32\u0e22\u0e01\u0e48\u0e2d\u0e19\u0e43\u0e0a\u0e49</option><option value="arrears"'+((y.billing_mode==='advance')?'':' selected')+'>\u2190 \u0e08\u0e48\u0e32\u0e22\u0e2b\u0e25\u0e31\u0e07\u0e43\u0e0a\u0e49</option></select></div>'+
'<div style="background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px">Period</div>'+'<select class="sel" style="font-size:9px;width:118px" data-yi="'+i+'" data-f="period_rule" onchange="readAll();D.yearly['+i+'].period_rule=this.value;saveD();if(typeof renderBillReminder===\'function\')try{renderBillReminder()}catch(e){}if(typeof simulate===\'function\')try{simulate()}catch(e){}"><option value="prev"'+((y.period_rule==='prev')?' selected':'')+'>\u0e40\u0e14\u0e37\u0e2d\u0e19\u0e01\u0e48\u0e2d\u0e19 statement (prev)</option><option value="same"'+((y.period_rule==='prev')?'':' selected')+'>\u0e40\u0e14\u0e37\u0e2d\u0e19\u0e40\u0e14\u0e35\u0e22\u0e27\u0e01\u0e31\u0e1a statement (same)</option></select></div>'+
'<div style="align-self:center"><button class="btn btn-primary" style="font-size:10px;padding:4px 10px" onclick="yMaterialize('+i+')" title="สร้างรายการจริงจากรายการนี้ (installment ถ้าตั้งผ่อน / planned ถ้าจ่ายทีเดียว) — แก้/ลบได้">\u2795 สร้างรายการจริง</button></div>'+
'<div style="background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0;grid-column:1/-1"><div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px">Remarks</div><textarea class="inp" rows="2" placeholder="\u0e42\u0e19\u0e49\u0e15\u0e40\u0e1e\u0e34\u0e48\u0e21\u0e40\u0e15\u0e34\u0e21" style="width:100%;font-size:11px;resize:vertical;box-sizing:border-box" data-yi="'+i+'" data-f="remarks" onchange="D.yearly['+i+'].remarks=this.value;saveD();">'+esc(y.remarks||'')+'</textarea></div>'+'</div></td></tr>';
return mainRow+detail}).join('');_recFitDet();_recRO('yearly');}

function addYearly(){_recNewDraft('yearly');}

function toggleAllYearly(c){document.querySelectorAll('.y-chk').forEach(function(cb){var tr=cb.closest('tr');if(tr&&tr.style.display!=='none')cb.checked=c});updateYearlyBulk()}
function updateYearlyBulk(){var n=document.querySelectorAll('.y-chk:checked').length;var el=document.getElementById('yearly-bulk');if(el)el.style.display=n>0?'':'none';var c=document.getElementById('y-sel-count');if(c)c.textContent=n}
function deleteSelectedYearly(){var idxs=[];document.querySelectorAll('.y-chk:checked').forEach(function(cb){idxs.push(parseInt(cb.dataset.idx))});if(!idxs.length)return;if(!confirm('Delete '+idxs.length+' yearly item(s)?'))return;readAll();idxs.sort(function(a,b){return b-a});idxs.forEach(function(i){D.yearly.splice(i,1)});saveD();renderYearly();filterYearly();toast('\ud83d\uddd1\ufe0f Deleted '+idxs.length+' item(s)')}

// INSTALLMENTS


function togInstMonth(el){el.nextElementSibling.classList.toggle('open');el.querySelector('.arr').classList.toggle('open')}

// v339: matrix cell is PAID when that month's card statement is paid (installments post into the
// card bill), or for non-card installments when an I|<name>::YYYY-MM paid record exists.
// v341: tiny caption under each matrix amount: short card name + statement period (MM/YY).
function _instCellSub(inst,y,m0){
var c=inst.card||'';if(!c||c==='Cash/Direct')return '';
var co=(D.cards||[]).find(function(x){return x.id===c||x.name===c;})||{};
var nm=co.name||c;var sh=nm.length>6?nm.slice(0,6)+'..':nm;
var rule=co.period_rule||((co.statement_day||15)<=15?'prev':'same');
var py=y,pm=m0+(rule==='prev'?0:1);if(pm<1){pm=12;py--;}
return '<div style="font-size:7.5px;line-height:1.1;color:var(--text3);opacity:.85;text-decoration:none;font-family:var(--font,inherit);font-weight:400" title="'+esc(nm)+' \u00b7 \u0e07\u0e27\u0e14 '+py+'-'+(pm<10?'0':'')+pm+'">'+esc(sh)+' \u00b7 '+String(py).slice(2)+'-'+(pm<10?'0':'')+pm+'</div>';}
function _instCellPaid(inst,y,m0){
try{
var per=y+'-'+(m0+1<10?'0':'')+(m0+1);
var c=inst.card||'';
if(c&&c!=='Cash/Direct'&&typeof cbPaidRec==='function'){var co=(D.cards||[]).find(function(x){return x.id===c||x.name===c;})||{};var rule=co.period_rule||((co.statement_day||15)<=15?'prev':'same');var py=y,pm=m0+(rule==='prev'?0:1);if(pm<1){pm=12;py--;}var sp=py+'-'+(pm<10?'0':'')+pm;var r=cbPaidRec(c,py,pm,sp);if(r&&r.paid)return true;}
var bp=D.bill_payments||{},pre='I|'+(inst.name||'')+'::';
for(var k in bp){if(k.indexOf(pre)===0&&bp[k]&&bp[k].paid&&(k.slice(pre.length,pre.length+7)===per||(bp[k].period===per)))return true;}
}catch(e){}
return false;}
function renderInstMonthly(){
var _mNow=new Date();var _mTodayMs=Date.UTC(_mNow.getFullYear(),_mNow.getMonth(),_mNow.getDate());
var _mRecentMs=_mTodayMs-40*86400000;
function _instLastDueMs(inst){var cc=D.cards.find(function(x){return x.id===inst.card||x.name===inst.card});var dl=cc?(cc.payment_day||15):15;var sh=(cc&&inst.billing_day&&inst.billing_day>cc.statement_day)?1:0;var per=inst.periods||0;if(per<=0)return null;var lm=(inst.start_month-1)+(per-1)+sh,ly=inst.start_year;while(lm>11){lm-=12;ly++;}return Date.UTC(ly,lm,Math.min(dl,dim(ly,lm)));}
var all=allInstallments().filter(function(x){
if(x.status==='Cancelled'||x.status==='Hold')return false;
if(x.status==='Active'||x.status==='Planned')return true;
// Finished: keep only if its last period ended within the recent window (~40 days)
var _ld=_instLastDueMs(x);if(_ld==null)return false;var _sv=(window._instMatrixStart||'');var _sm=/^\d{4}-\d{2}$/.test(_sv)?Date.UTC(+_sv.slice(0,4),+_sv.slice(5,7),1):_mRecentMs;return _ld>=Math.min(_sm,_mRecentMs);// v337: Finished visible if last period >= matrix Start-from month
});
if(!all.length){
document.getElementById('inst-monthly-kpis').innerHTML='<div class="kpi"><div class="kpi-label">No active installments</div></div>';
document.getElementById('inst-monthly-table').innerHTML='';return}
var sd=new Date(D.profile.start_date+'T00:00:00'),ed=new Date(D.profile.end_date+'T00:00:00');
var months={},monthKeys=[];
var cur=new Date(sd.getFullYear(),sd.getMonth(),1);
while(cur<=ed){var mk=cur.getFullYear()+'-'+(cur.getMonth()+1<10?'0':'')+(cur.getMonth()+1);
months[mk]={label:MO[cur.getMonth()]+' '+cur.getFullYear(),items:[],total:0};
monthKeys.push(mk);cur.setMonth(cur.getMonth()+1)}
all.forEach(function(inst){
var sy=inst.start_year||parseInt(D.profile.start_date.slice(0,4)),sm=inst.start_month||1;
for(var p=0;p<inst.periods;p++){
var m=sm+p-1,y=sy+Math.floor(m/12);m=m%12+1;
var mk=y+'-'+(m<10?'0':'')+m;
if(months[mk]){months[mk].items.push({name:inst.name,amount:inst.per_period,card:inst.card,info:'('+(p+1)+'/'+inst.periods+')'});
months[mk].total+=inst.per_period}}});
var now=new Date();var nowMk=now.getFullYear()+'-'+(now.getMonth()+1<10?'0':'')+(now.getMonth()+1);
var thisMonth=months[nowMk]||{total:0,items:[]};
var nextMk=now.getFullYear()+'-'+(now.getMonth()+2<10?'0':'')+(now.getMonth()+2);
if(now.getMonth()===11)nextMk=(now.getFullYear()+1)+'-01';
var nextMonth=months[nextMk]||{total:0,items:[]};
var peakMonth={label:'-',total:0};var activeMonths=0;
monthKeys.forEach(function(mk){var m=months[mk];if(m.total>0){activeMonths++;if(m.total>peakMonth.total)peakMonth={label:m.label,total:m.total}}});
var payNet=computePayroll(1).net;
document.getElementById('inst-monthly-kpis').innerHTML=
'<div class="kpi"><div class="kpi-label">This Month</div><div class="kpi-val text-error">\u0e3f'+fmt(thisMonth.total)+'</div><div class="kpi-note">'+thisMonth.items.length+' items'+(payNet>0?' \u2022 '+(thisMonth.total/payNet*100).toFixed(1)+'% of pay':'')+'</div></div>'+
'<div class="kpi"><div class="kpi-label">Next Month</div><div class="kpi-val text-warning">\u0e3f'+fmt(nextMonth.total)+'</div><div class="kpi-note">'+nextMonth.items.length+' items</div></div>'+
'<div class="kpi"><div class="kpi-label">Peak Month</div><div class="kpi-val text-primary">\u0e3f'+fmt(peakMonth.total)+'</div><div class="kpi-note">'+esc(peakMonth.label)+'</div></div>'+
'<div class="kpi"><div class="kpi-label">Active Months</div><div class="kpi-val">'+activeMonths+'</div><div class="kpi-note">with payments</div></div>';
var h='<table class="tbl" style="margin-top:8px"><thead><tr><th style="width:28px"></th><th>Month</th><th class="r">Items</th><th class="r">Total</th><th class="r">% of Pay</th></tr></thead><tbody>';
monthKeys.forEach(function(mk){var m=months[mk];if(m.total===0)return;
var isNow=mk===nowMk;
var rowStyle=isNow?'background:var(--primary-bg);font-weight:600':'';
h+='<tr style="cursor:pointer;'+rowStyle+'" onclick="togInstMonth(this)">';
h+='<td><span class="arr" style="font-size:8px;color:var(--text3)">\u25b6</span></td>';
h+='<td style="font-size:11px">'+(isNow?'\u{1f4cd} ':'')+esc(m.label)+'</td>';
h+='<td class="r" style="font-size:10px;color:var(--text3)">'+m.items.length+'</td>';
h+='<td class="r" style="font-family:var(--mono);font-size:11px;font-weight:600;color:var(--error)">\u0e3f'+fmt(m.total)+'</td>';
h+='<td class="r" style="font-family:var(--mono);font-size:10px;color:var(--text3)">'+(payNet>0?(m.total/payNet*100).toFixed(1)+'%':'-')+'</td></tr>';
h+='<tr class="acc-body"><td colspan="5" style="padding:0">';
h+='<div style="padding:4px 8px 4px 32px;background:var(--bg3)">';
m.items.forEach(function(it){
h+='<div style="display:flex;gap:6px;padding:2px 0;font-size:10px">';
h+='<span style="flex:1">'+esc(it.name)+'</span>';
if(it.card)h+='<span class="day-card">'+esc((function(c){try{var k=(D.cards||[]).find(function(x){return x.id===c||x.name===c;});return k?(k.name||c):c;}catch(e){return c;}})(it.card))+'</span>';
h+='<span style="font-size:8px;padding:0 4px;border-radius:4px;background:var(--bg3);color:var(--text3);font-family:var(--mono)">'+esc(it.info)+'</span>';
h+='<span style="font-family:var(--mono);min-width:70px;text-align:right">\u0e3f'+fmt(it.amount)+'</span>';
h+='</div>'});
h+='</div></td></tr>'});
h+='</tbody></table>';
document.getElementById('inst-monthly-table').innerHTML=h}


// Auto-finish: a MANUAL installment whose LAST period has already passed (fully paid) and is
// still marked 'Active' is switched to 'Finished'. Runs before render; saves only if changed.
function autoFinishInstallments(){
if(!D||!Array.isArray(D.installments))return false;
var today=new Date();today=new Date(today.getFullYear(),today.getMonth(),today.getDate());
var changed=false;
D.installments.forEach(function(inst){
var _st=inst.status||'Active';if(_st!=='Active'&&_st!=='Finished')return;
var per=inst.periods||0;if(per<=0)return;
var cardObj=(D.cards||[]).find(function(x){return x.id===inst.card||x.name===inst.card;});
var dl=cardObj?(cardObj.payment_day||15):15;
var shift=(cardObj&&inst.billing_day&&inst.billing_day>cardObj.statement_day)?1:0;
var lastM=(inst.start_month-1)+(per-1)+shift,lastY=inst.start_year;while(lastM>11){lastM-=12;lastY++;}
var lastD=new Date(lastY,lastM,Math.min(dl,dim(lastY,lastM)));
if(lastD<today){if(_st!=='Finished'){inst.status='Finished';changed=true;}}
else if(_st==='Finished'){inst.status='Active';changed=true;}// v336: start date edited later -> periods still running -> back to Active
});
if(changed){saveD&&saveD();}
return changed;
}
function renderInst(){autoFinishInstallments();var all=allInstallments();
all.forEach(function(x,i){x._oi=i});
if(instSortState.col){var sc=instSortState.col,sa=instSortState.asc;
all.sort(function(a,b){var va,vb;
if(sc==='start_month'){va=(a.start_year||0)*10000+(a.start_month||0)*100+(a.start_day||0);vb=(b.start_year||0)*10000+(b.start_month||0)*100+(b.start_day||0);return sa?va-vb:vb-va}
va=a[sc];vb=b[sc];
if(typeof va==='number'&&typeof vb==='number')return sa?va-vb:vb-va;
va=String(va||'').toLowerCase();vb=String(vb||'').toLowerCase();
return sa?va.localeCompare(vb):vb.localeCompare(va)})}
var normalPay2=computePayroll(1);var annualIncome2=normalPay2.net*12+(computePayroll(12).net-normalPay2.net);
var activeInst=all.filter(function(x){return x.status==='Active'||x.status==='Planned'});
var instMonthly=activeInst.reduce(function(s,x){return s+x.per_period},0);
var instTotal=activeInst.reduce(function(s,x){return s+x.total},0);
document.getElementById('inst-kpis').innerHTML=
'<div class="kpi"><div class="kpi-label">Active Items</div><div class="kpi-val">'+activeInst.length+'</div></div>'+
'<div class="kpi"><div class="kpi-label">Peak Monthly</div><div class="kpi-val text-error">\u0e3f'+fmt(instMonthly)+'</div><div class="kpi-note">'+(normalPay2.net>0?(instMonthly/normalPay2.net*100).toFixed(1)+'% of net pay':'')+'</div></div>'+
'<div class="kpi"><div class="kpi-label">Total Committed</div><div class="kpi-val">\u0e3f'+fmt(instTotal)+'</div><div class="kpi-note">'+(annualIncome2>0?(instTotal/annualIncome2*100).toFixed(1)+'% of annual income':'')+'</div></div>';
var instByType={};activeInst.forEach(function(x){var t=x.type||'';if(!instByType[t])instByType[t]={items:[],total:0};instByType[t].items.push(x);instByType[t].total+=x.total});
var igH='';Object.keys(instByType).sort().forEach(function(t){var g=instByType[t];
var _tLabel=(typeof typeName==='function'&&t)?typeName(t):(t||'\u2014');
igH+='<div class="acc-header" onclick="this.querySelector(\'.arr\').classList.toggle(\'open\');this.nextElementSibling.classList.toggle(\'open\')">'+
'<span class="arr">\u25b6</span><span style="flex:1;font-weight:600;font-size:12px">'+esc(_tLabel)+'</span>'+
'<span style="font-size:9px;color:var(--text3);margin-right:8px">'+(annualIncome2>0?(g.total/annualIncome2*100).toFixed(1)+'%':'')+'</span>'+
'<span style="font-family:var(--mono);font-size:11px;font-weight:600;min-width:90px;text-align:right">\u0e3f'+fmt(g.total)+'</span></div>'+
'<div class="acc-body">';
g.items.forEach(function(it){
igH+='<div class="day-row" style="padding-left:32px"><span class="day-name" style="font-size:11px">'+esc(it.name)+'</span>'+
'<span style="font-size:9px;color:var(--text3);margin:0 6px">'+esc((function(c){try{var k=(D.cards||[]).find(function(x){return x.id===c||x.name===c;});return k?(k.name||c):(c||'');}catch(e){return c||'';}})(it.card))+'</span>'+
'<span class="day-amt" style="font-size:10px">\u0e3f'+fmt(it.per_period)+'/mo</span>'+
'<span style="font-size:9px;color:var(--text3);min-width:35px;text-align:right;margin-right:4px">'+(annualIncome2>0?(it.total/annualIncome2*100).toFixed(1)+'%':'')+'</span>'+
'<span class="day-bal" style="font-size:10px;min-width:80px">\u0e3f'+fmt(it.total)+'</span></div>'});
igH+='</div>'});
document.getElementById('inst-summary-groups').innerHTML=igH;

// Sortable headers for manual installments
var iHdr='<th style="width:24px"><input type="checkbox" id="inst-select-all" onchange="toggleAllInst(this.checked)"></th>'+iSH('name','Item')+iSH('type','Type')+iSH('card','Card')+iSH('own_by','Own By')+
iSH('total','Total')+iSH('per_period','Per Period')+iSH('periods','Periods')+
iSH('start_month','Start Date')+'<th title="Hide periods before this date on Timeline & Bills Reminder (does not change the installment)">Hide Before</th><th>Status</th><th>Source</th><th></th>';
document.getElementById('inst-hdr').innerHTML=iHdr;

// Render rows - manual items are editable, auto items are read-only
var rows='';
var manualCount=D.installments.length;
all.forEach(function(inst,i){
var isAuto=inst.source==='Yearly';
var st=inst.status||'Active';
var stTag='<span class="tag tag-'+st.toLowerCase()+'">'+st+'</span>';
var srcTag=isAuto?'<span class="tag tag-auto">Auto</span>':'<span class="tag" style="background:var(--bg3);color:var(--text3)">Manual</span>';
var opac=st==='Finished'||st==='Cancelled'?'opacity:.4;':'';

if(isAuto){
var ai=inst._oi-manualCount;
// Nov 20 2026: show names (type/card are stored as ids)
rows+='<tr data-idx="'+inst._oi+'" style="'+opac+'"><td style="width:24px"><input type="checkbox" class="inst-chk" data-auto="'+ai+'" value="'+inst._oi+'" onchange="updateInstBulkActions()"></td><td>'+esc(inst.name)+'</td><td><span style="display:inline-flex;align-items:center;gap:4px">'+typeIcon(inst.type)+esc(typeof typeName==='function'?typeName(inst.type):inst.type)+'</span></td><td><span class="tag tag-auto" style="font-size:9px">'+esc((inst.card&&inst.card!=='Cash/Direct'&&typeof window.cardResolve==='function'&&(window.cardResolve(inst.card)||{}).name)||inst.card)+'</span></td>'+
'<td>'+esc(typeof ownerName==='function'?ownerName(inst.own_by):inst.own_by)+'</td><td class="r" style="font-family:var(--mono);font-size:10px">\u0e3f'+fmt(inst.total)+'</td>'+
'<td class="r" style="font-family:var(--mono);font-size:10px">\u0e3f'+fmt(inst.per_period)+'</td>'+
'<td class="r" style="font-family:var(--mono)">'+inst.periods+'</td>'+
'<td style="font-size:10px">'+((inst.start_day||1)<10?'0':'')+(inst.start_day||1)+'/'+(inst.start_month<10?'0':'')+inst.start_month+'/'+inst.start_year+'</td>'+
'<td><input type="date" class="inp" value="'+(inst.hide_before||'')+'" title="Hide periods before this date (Timeline & Bills Reminder). Saved on the source Yearly item." style="width:115px;padding:2px 4px;font-size:10px" onchange="setAutoInstHideBefore('+ai+',this.value)"></td>'+
'<td>'+stTag+'</td><td>'+srcTag+'</td>'+
'<td><button class="del-btn" title="Convert to editable" onclick="cmConfirm(\'แปลง &quot;'+esc(inst.name).replace(/\'/g,'')+'&quot; เป็นรายการผ่อนที่แก้ไขได้?\\nรายการ Auto จาก Yearly จะถูกแทนด้วยรายการ Manual\',function(){convertAutoInst('+ai+')},{title:\'Convert to editable\',danger:false})" style="font-size:9px;padding:2px 5px">\u270f\ufe0f</button></td></tr>'}
else{
rows+='<tr data-idx="'+inst._oi+'" style="'+opac+'"><td style="width:24px"><input type="checkbox" class="inst-chk" value="'+inst._oi+'" onchange="updateInstBulkActions()"></td><td><input class="inp-inline" value="'+esc(inst.name)+'" data-ii="'+inst._oi+'" data-f="name"></td>'+
'<td><span style="display:inline-flex;align-items:center;gap:4px">'+typeIcon(inst.type)+'<select class="sel" data-ii="'+inst._oi+'" data-f="type">'+tOpts(inst.type)+'</select></span></td>'+
'<td><select class="sel" data-ii="'+inst._oi+'" data-f="card">'+cOnlyOpts(inst.card)+'</select></td>'+
'<td><select class="sel" data-ii="'+inst._oi+'" data-f="own_by">'+oOpts(inst.own_by)+'</select></td>'+
'<td class="r"><input class="inp inp-num" type="text" value="'+fmt(inst.total)+'" style="width:80px;padding:2px 4px;font-size:10px" data-ii="'+inst._oi+'" data-f="total" onchange="calcPP('+i+')" onfocus="var v=parseFloat(this.value.replace(/,/g,\'\'));this.value=v||\'\';" onblur="this.value=(parseFloat(this.value.replace(/,/g,\'\'))||0).toLocaleString(\'en-US\',{minimumFractionDigits:2,maximumFractionDigits:2})"></td>'+
'<td class="r"><input class="inp inp-num" type="text" value="'+fmt(inst.per_period)+'" style="width:80px;padding:2px 4px;font-size:10px" data-ii="'+inst._oi+'" data-f="per_period" onfocus="var v=parseFloat(this.value.replace(/,/g,\'\'));this.value=v||\'\';" onblur="this.value=(parseFloat(this.value.replace(/,/g,\'\'))||0).toLocaleString(\'en-US\',{minimumFractionDigits:2,maximumFractionDigits:2})"></td>'+
'<td class="r"><input type="number" class="inp inp-num" value="'+inst.periods+'" min="1" max="60" style="width:40px;padding:2px 4px;font-size:10px" data-ii="'+inst._oi+'" data-f="periods" onchange="calcPP('+i+')"></td>'+
'<td><input type="date" class="inp" value="'+inst.start_year+'-'+(inst.start_month<10?'0':'')+inst.start_month+'-'+((inst.start_day||1)<10?'0':'')+(inst.start_day||1)+'" style="width:115px;padding:2px 4px;font-size:10px" data-ii="'+inst._oi+'" data-f="start_date"></td>'+
'<td><input type="date" class="inp" value="'+(inst.hide_before||'')+'" title="Hide periods before this date (Timeline & Bills Reminder)" style="width:115px;padding:2px 4px;font-size:10px" data-ii="'+inst._oi+'" data-f="hide_before"></td>'+
'<td><select class="sel" data-ii="'+inst._oi+'" data-f="status">'+STATUSES.map(function(s){return '<option'+(st===s?' selected':'')+'>'+s+'</option>'}).join('')+'</select></td>'+
'<td>'+srcTag+'</td>'+
'<td><button class="del-btn" onclick="if(confirm(\'Delete this item?\')){{readAll();D.installments.splice('+inst._oi+',1);saveD();simulate();renderAllTabs()}}"><i class="fa-solid fa-trash"></i></button></td></tr>'}});
document.getElementById('inst-body').innerHTML=rows;_recRO('inst');
populateInstDropdown()}

var instSortState={col:null,asc:true};

function iSH(col,label){
var arrow=instSortState.col===col?(instSortState.asc?' \u25b2':' \u25bc'):'';
var isNum=col==='total'||col==='per_period'||col==='periods'||col==='start_month';
return '<th style="cursor:pointer" onclick="readAll();sortInst(\''+col+'\')" '+(isNum?'class="r"':'')+'>'+label+arrow+'</th>'}


function calcPP(idx){
var inst=D.installments[idx];if(!inst)return;
readAll();
if(inst.total>0&&inst.periods>0){
inst.per_period=Math.round(inst.total/inst.periods*100)/100;
renderInst()}}



function sortInst(col){
if(instSortState.col===col)instSortState.asc=!instSortState.asc;else{instSortState.col=col;instSortState.asc=true}
renderInst();renderInstMonthly();filterInst()}


function toggleAllInst(checked){
document.querySelectorAll('.inst-chk').forEach(function(cb){
var tr=cb.closest('tr');
if(tr&&tr.style.display==='none')return;
cb.checked=checked});
updateInstBulkActions()}


function updateInstBulkActions(){
var count=0;
document.querySelectorAll('.inst-chk:checked').forEach(function(cb){
var tr=cb.closest('tr');
if(tr&&tr.style.display!=='none')count++});
var el=document.getElementById('inst-bulk-actions');
var countEl=document.getElementById('inst-sel-count');
if(el)el.style.display=count>0?'':'none';
if(countEl)countEl.textContent=count}


function deleteSelectedInst(){
var manualIndices=[],autoIndices=[];
document.querySelectorAll('.inst-chk:checked').forEach(function(cb){
var tr=cb.closest('tr');if(tr&&tr.style.display==='none')return;
if(cb.dataset.auto!=null){autoIndices.push(parseInt(cb.dataset.auto))}
else{manualIndices.push(parseInt(cb.value))}});
var total=manualIndices.length+autoIndices.length;
if(total===0)return;
if(!confirm('Delete '+total+' selected installment(s)?'))return;
readAll();
manualIndices.sort(function(a,b){return b-a});
manualIndices.forEach(function(idx){D.installments.splice(idx,1)});
if(autoIndices.length>0){
var autoItems=[];
D.yearly.forEach(function(y,yi){if(y.pay_mode==='installment'){autoItems.push(yi)}});
autoIndices.sort(function(a,b){return b-a});
autoIndices.forEach(function(ai){
if(ai>=0&&ai<autoItems.length){D.yearly[autoItems[ai]].pay_mode='full';D.yearly[autoItems[ai]].inst_periods=1}})}
saveD();simulate();renderAllTabs();
toast('\ud83d\uddd1\ufe0f Deleted '+total+' item(s)')}

var plannedSortState={col:null,asc:true};

function pSH(col,label){var st=plannedSortState;var arrow=st.col===col?(st.asc?' \u25b2':' \u25bc'):'';
var isNum=['amount'].indexOf(col)>=0;
return '<th style="cursor:pointer" onclick="readAll();sortPlanned(\''+col+'\')" '+(isNum?'class="r"':'')+'>'+label+arrow+'</th>'}


function renderInstMatrix(){
var el=document.getElementById('inst-matrix');if(!el)return;
// Include Active/Planned, PLUS recently-finished installments whose last period ended within ~40 days
// (same principle as the Installment Timeline gantt). Exclude Cancelled/Hold.
var _mNow=new Date();var _mTodayMs=Date.UTC(_mNow.getFullYear(),_mNow.getMonth(),_mNow.getDate());
var _mRecentMs=_mTodayMs-40*86400000;
function _instLastDueMs(inst){var cc=D.cards.find(function(x){return x.id===inst.card||x.name===inst.card});var dl=cc?(cc.payment_day||15):15;var sh=(cc&&inst.billing_day&&inst.billing_day>cc.statement_day)?1:0;var per=inst.periods||0;if(per<=0)return null;var lm=(inst.start_month-1)+(per-1)+sh,ly=inst.start_year;while(lm>11){lm-=12;ly++;}return Date.UTC(ly,lm,Math.min(dl,dim(ly,lm)));}
var all=allInstallments().filter(function(x){
if(x.status==='Cancelled'||x.status==='Hold')return false;
if(x.status==='Active'||x.status==='Planned')return true;
var _ld=_instLastDueMs(x);if(_ld==null)return false;var _sv=(window._instMatrixStart||'');var _sm=/^\d{4}-\d{2}$/.test(_sv)?Date.UTC(+_sv.slice(0,4),+_sv.slice(5,7),1):_mRecentMs;return _ld>=Math.min(_sm,_mRecentMs);// v337: Finished visible if last period >= matrix Start-from month
});
// Nov 16 2026: card filter (by card id) — dropdown injected next to 'Start from'
(function(){
  var cs=document.getElementById('inst-startmonth');
  if(cs&&!document.getElementById('inst-mcard')){var s=document.createElement('select');s.id='inst-mcard';s.className='sel';s.style.cssText='min-width:160px';
    s.onchange=function(){window._instMatrixCard=this.value;renderInstMatrix();};cs.parentNode.insertBefore(s,cs.nextSibling);
    var lb=document.createElement('span');lb.style.cssText='font-size:10px;color:var(--text3);margin:0 4px 0 10px;white-space:nowrap';lb.textContent='Card';cs.parentNode.insertBefore(lb,s);}
  var sel=document.getElementById('inst-mcard');if(!sel)return;
  var cid=function(x){var c=D.cards.find(function(k){return k.id===x.card||k.name===x.card});return c?c.id||c.name:(x.card||'');};
  var ids={};all.forEach(function(x){var k=cid(x);if(k)ids[k]=1;});
  var cur=window._instMatrixCard||'';
  sel.innerHTML='<option value="">All cards</option>'+Object.keys(ids).map(function(k){var c=D.cards.find(function(z){return z.id===k||z.name===k});return '<option value="'+esc(k)+'"'+(k===cur?' selected':'')+'>'+esc(c?c.name:k)+'</option>';}).join('');
  if(cur&&ids[cur])all=all.filter(function(x){return cid(x)===cur;});
})();
if(!all.length){el.innerHTML='<div class="text-muted" style="font-size:10px;padding:8px">No active installments.</div>';return}

// Build month range from profile — but extend the START backward to cover any recently-finished
// installment whose periods fall before the simulation start (so they aren't zero-column-filtered out).
var sd=new Date(D.profile.start_date+'T00:00:00'),ed=new Date(D.profile.end_date+'T00:00:00');
var _rangeStart=new Date(sd.getFullYear(),sd.getMonth(),1);
all.forEach(function(inst){
var cc=D.cards.find(function(x){return x.id===inst.card||x.name===inst.card});var _sh=(cc&&inst.billing_day&&inst.billing_day>cc.statement_day)?1:0;
var _m0=(inst.start_month-1)+_sh,_y0=inst.start_year;while(_m0>11){_m0-=12;_y0++;}while(_m0<0){_m0+=12;_y0--;}
var _d0=new Date(_y0,_m0,1);
// v317 (user Oct 13 2026): extend the matrix START backward to the FIRST payment month of EVERY shown
// installment (Active/Planned included), not just recently-finished ones. Many installments began a few
// months before the sim start (e.g. Sony Bravia/Car Insurance from Jul, others from Aug/Sep) — without
// this their already-paid earlier months were cut off and could never be viewed. Now the full
// installment history is visible; the per-row "skip months with no payments" rule still hides any
// truly empty month, so the table stays compact.
if(_d0<_rangeStart)_rangeStart=_d0;
});
var months=[],cur=new Date(_rangeStart.getFullYear(),_rangeStart.getMonth(),1);
while(cur<=ed){months.push({y:cur.getFullYear(),m:cur.getMonth()});cur.setMonth(cur.getMonth()+1)}
// v318 (user Oct 13 2026): 'Start from' dropdown so the matrix doesn't grow unbounded as time passes.
// Populate it with every month in the full range (earliest installment month -> sim end), remember the
// user's choice across renders in _instMatrixStart, DEFAULT to the current month (so by default you see
// now onward, not years of history), and clamp the displayed `months` to the chosen start.
(function(){
  var MOA=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  var sel=document.getElementById('inst-startmonth');
  var _now=new Date(), _nowKey=_now.getFullYear()+'-'+((_now.getMonth()<10?'0':'')+_now.getMonth());
  function _mk(mo){return mo.y+'-'+((mo.m<10?'0':'')+mo.m);}
  // v318b FIX: honor the user's just-made dropdown choice. onchange re-renders, so read the live
  // <select> value FIRST and store it — otherwise the remembered _instMatrixStart overrode it and the
  // month never changed.
  if(sel && sel.value){ window._instMatrixStart=sel.value; }
  // default start = current month if it's within range, else the earliest month
  if(typeof window._instMatrixStart==='undefined'||window._instMatrixStart===null){
    var hasNow=months.some(function(mo){return _mk(mo)===_nowKey;});
    window._instMatrixStart=hasNow?_nowKey:(months.length?_mk(months[0]):_nowKey);
  }
  if(sel){
    // rebuild options to reflect the current data range
    var opts='';
    months.forEach(function(mo){var k=_mk(mo);opts+='<option value="'+k+'"'+(k===window._instMatrixStart?' selected':'')+'>'+MOA[mo.m]+' '+String(mo.y).slice(2)+'</option>';});
    sel.innerHTML=opts;
    // if the remembered start is no longer in range, fall back to earliest
    if(months.length && !months.some(function(mo){return _mk(mo)===window._instMatrixStart;})){ window._instMatrixStart=_mk(months[0]); sel.value=window._instMatrixStart; }
  }
  // clamp displayed months to the chosen start
  if(window._instMatrixStart){
    var si=-1; for(var _i=0;_i<months.length;_i++){ if(_mk(months[_i])===window._instMatrixStart){si=_i;break;} }
    if(si>0) months=months.slice(si);
  }
})();

// Build matrix: for each installment, determine which months have payments
var matrix={};// key: instIdx, value: {monthKey: amount}
var instNames=[];
all.forEach(function(inst,idx){
instNames.push({name:inst.name,card:inst.card||'',total:inst.total||0,perPeriod:inst.per_period||0,periods:inst.periods||1});
matrix[idx]={};
var sy=inst.start_year||parseInt(D.profile.start_date.slice(0,4)),sm=inst.start_month||1;
// Apply card month shift
var c=D.cards.find(function(x){return x.id===inst.card||x.name===inst.card});
var monthShift=(c&&inst.billing_day&&inst.billing_day>c.statement_day)?1:0;
for(var p=0;p<inst.periods;p++){
var m=sm-1+p+monthShift,y=sy;
while(m>11){m-=12;y++}
var mk=y+'-'+(m<10?'0':'')+m;
matrix[idx][mk]=inst.per_period}});

// Sort by last payment date > start payment date > name
var lastMonth={},firstMonth={};
for(var li=0;li<instNames.length;li++){
var mks=Object.keys(matrix[li]);mks.sort();
lastMonth[li]=mks.length?mks[mks.length-1]:'9999-99';
firstMonth[li]=mks.length?mks[0]:'9999-99'}
var order=[];for(var i=0;i<instNames.length;i++)order.push(i);
order.sort(function(a,b){var d1=lastMonth[a].localeCompare(lastMonth[b]);if(d1!==0)return d1;var d2=firstMonth[a].localeCompare(firstMonth[b]);if(d2!==0)return d2;return instNames[a].name.localeCompare(instNames[b].name)});
// Hide zero-total columns: drop any installment with no payments inside the visible month range.
var _monthKeys=months.map(function(mo){return mo.y+'-'+(mo.m<10?'0':'')+mo.m;});
order=order.filter(function(idx){var t=0;_monthKeys.forEach(function(mk){t+=matrix[idx][mk]||0;});return t>0;});
if(!order.length){el.innerHTML='<div class="text-muted" style="font-size:10px;padding:8px">No installment payments fall within the simulation period.</div>';return;}

// Render table
var h='<table class="tbl" style="font-size:10px;white-space:nowrap">';
// Header: Month | inst1 | inst2 | ... | Total
h+='<thead><tr><th style="position:sticky;left:0;background:var(--bg3);z-index:1;min-width:70px">Month</th>';
order.forEach(function(idx){
var inf=instNames[idx];
h+='<th class="r" style="min-width:75px;font-size:8px" title="'+esc(inf.name)+'">'+esc(inf.name.length>12?inf.name.slice(0,11)+'\u2026':inf.name)+'</th>'});
h+='<th class="r" style="min-width:80px;font-weight:700;background:var(--primary-bg)">Total</th></tr></thead><tbody>';

// Read threshold
var threshEl=document.getElementById('inst-threshold');
var threshold=threshEl?pn(threshEl.value):10000;
var grandTotal=0;
var colTotals={};order.forEach(function(idx){colTotals[idx]=0});

months.forEach(function(mo){
var mk=mo.y+'-'+(mo.m<10?'0':'')+mo.m;
var rowTotal=0;var hasAny=false;
order.forEach(function(idx){var v=matrix[idx][mk]||0;rowTotal+=v;if(v>0)hasAny=true;colTotals[idx]+=v});
if(!hasAny)return;// skip months with no payments
grandTotal+=rowTotal;
var overThreshold=threshold>0&&rowTotal>threshold;
var isNow=(mo.y===new Date().getFullYear()&&mo.m===new Date().getMonth());
var rowStyle='';var stickyBg='var(--bg2)';
if(isNow&&overThreshold){rowStyle='background:linear-gradient(90deg,rgba(74,122,237,.18),rgba(220,38,38,.12));font-weight:700;border-top:2px solid var(--primary);border-bottom:2px solid var(--primary)';stickyBg='rgba(74,122,237,.18)'}
else if(isNow){rowStyle='background:var(--primary-bg);font-weight:700;border-top:2px solid var(--primary);border-bottom:2px solid var(--primary)';stickyBg='var(--primary-bg)'}
else if(overThreshold){rowStyle='background:var(--error-bg)';stickyBg='var(--error-bg)'}
var nowLabel=isNow?'<span style="display:inline-block;background:var(--primary);color:#fff;font-size:7px;padding:1px 5px;border-radius:8px;margin-right:4px;font-weight:700;letter-spacing:.5px;vertical-align:middle">NOW</span>':'';
h+='<tr style="'+rowStyle+'"><td style="position:sticky;left:0;background:'+stickyBg+';z-index:1;font-weight:600">'+nowLabel+(overThreshold?'\u26a0\ufe0f ':'')+ MO[mo.m]+' '+String(mo.y).slice(2)+'</td>';
order.forEach(function(idx){
var v=matrix[idx][mk]||0;
var _ip=v>0&&_instCellPaid(all[idx],mo.y,mo.m);
var cellStyle='font-family:var(--mono);color:'+(v>0?'var(--text)':'var(--border)');
if(isNow&&v>0)cellStyle+=';font-weight:600;color:var(--primary)';
if(_ip)cellStyle+=';color:var(--text3);opacity:.55;text-decoration:line-through;font-weight:400';
h+='<td class="r" style="'+cellStyle+'"'+(_ip?' title="\u0e08\u0e48\u0e32\u0e22\u0e41\u0e25\u0e49\u0e27"':'')+'>'+
(v>0?(_ip?'<span style="color:var(--success);text-decoration:none;display:inline-block;margin-right:3px">\u2713</span>':'')+'\u0e3f'+fmt(v)+_instCellSub(all[idx],mo.y,mo.m):'\u2014')+'</td>'});
h+='<td class="r" style="font-family:var(--mono);font-weight:700;color:'+(overThreshold?'#fff':'var(--error)')+';background:'+(overThreshold?'var(--error)':'var(--error-bg)')+';border-radius:'+(overThreshold?'4px':'0')+'">\u0e3f'+fmt(rowTotal)+(overThreshold?' \u26a0\ufe0f':'')+'</td></tr>'});

// Footer: column totals
h+='<tr style="font-weight:700;background:var(--bg3)"><td style="position:sticky;left:0;background:var(--bg3);z-index:1">TOTAL</td>';
order.forEach(function(idx){
h+='<td class="r" style="font-family:var(--mono);font-size:9px">\u0e3f'+fmt(colTotals[idx])+'</td>'});
h+='<td class="r" style="font-family:var(--mono);color:var(--error);font-size:11px">\u0e3f'+fmt(grandTotal)+'</td></tr>';

var _nm=0,_cnt={};order.forEach(function(idx){_cnt[idx]=0;});months.forEach(function(mo){var mk=mo.y+'-'+(mo.m<10?'0':'')+mo.m;var any=false;order.forEach(function(idx){if((matrix[idx][mk]||0)>0){_cnt[idx]++;any=true;}});if(any)_nm++;});
h+='<tr style="background:var(--bg3);color:var(--text2)"><td style="position:sticky;left:0;background:var(--bg3);z-index:1;font-weight:700">AVG / mo</td>';
order.forEach(function(idx){h+='<td class="r" style="font-family:var(--mono);font-size:9px">\u0e3f'+fmt(_cnt[idx]?Math.round(colTotals[idx]/_cnt[idx]*100)/100:0)+'</td>'});
h+='<td class="r" style="font-family:var(--mono);font-weight:700;color:var(--primary);font-size:11px" title="Grand total \u00f7 '+_nm+' months">\u0e3f'+fmt(_nm?Math.round(grandTotal/_nm*100)/100:0)+'</td></tr>';
h+='</tbody></table>';
el.innerHTML=h;

// Highcharts areaspline — render into inst-matrix-chart
var chartDiv=document.getElementById('inst-matrix-chart');
if(!chartDiv||typeof Highcharts==='undefined')return;
// Build chart data from variables already in scope (months, order, matrix, instNames)
var cLabels=[],cTotals=[];
months.forEach(function(mo2){
var mk2=mo2.y+'-'+(mo2.m<10?'0':'')+mo2.m;
var rt2=0;order.forEach(function(idx2){rt2+=matrix[idx2][mk2]||0});
if(rt2>0){cLabels.push(MO[mo2.m]+' '+String(mo2.y).slice(2));cTotals.push(Math.round(rt2*100)/100)}});
if(!cLabels.length){chartDiv.innerHTML='';return}
try{
var dk=document.documentElement.classList.contains('dark');
var tc=dk?'#e8eaed':'#1a1d27',tc2=dk?'#6b7185':'#7a8098',gc=dk?'#353849':'#d4d7e0',bg2=dk?'#1a1d27':'#fff';
var sc=dk?'#f87171':'#dc2626';
Highcharts.chart(chartDiv,{
chart:{type:'areaspline',backgroundColor:'transparent',height:280},
title:{text:'Monthly Installment Payments',style:{color:tc,fontWeight:'600',fontSize:'13px'}},
xAxis:{categories:cLabels,labels:{style:{color:tc2,fontSize:'9px'},rotation:-45},lineColor:gc},
yAxis:{title:{text:null},labels:{style:{color:tc2,fontSize:'9px'},formatter:function(){return'\u0e3f'+Highcharts.numberFormat(this.value/1000,0)+'K'}},gridLineColor:gc,min:0,
plotLines:(function(){var pl=[];var _av=cTotals.length?Math.round(cTotals.reduce(function(s,v){return s+v;},0)/cTotals.length*100)/100:0;var _tUp=threshold>=_av;if(threshold>0)pl.push({color:dk?'#fbbf24':'#d97706',width:2,value:threshold,dashStyle:'ShortDash',label:{text:'Threshold \u0e3f'+fmt(threshold),style:{color:dk?'#fbbf24':'#d97706',fontSize:'9px',fontWeight:'600'},align:'right',x:-4,y:_tUp?-4:12},zIndex:4});if(_av>0)pl.push({color:dk?'#60a5fa':'#2563eb',width:2,value:_av,dashStyle:'Dot',label:{text:'Avg \u0e3f'+fmt(_av),style:{color:dk?'#60a5fa':'#2563eb',fontSize:'9px',fontWeight:'600'},align:'right',x:-4,y:(threshold>0&&_tUp)?12:-4},zIndex:4});return pl;})()},
tooltip:{backgroundColor:bg2,borderColor:gc,style:{color:tc,fontSize:'10px'},
pointFormat:'\u0e3f{point.y:,.2f}'},
plotOptions:{areaspline:{marker:{enabled:false,states:{hover:{enabled:true,radius:3}}}}},
series:[{name:'Installment Total',data:cTotals,color:sc,
fillColor:{linearGradient:{x1:0,y1:0,x2:0,y2:1},stops:[[0,sc+'40'],[1,sc+'05']]},
lineWidth:2}],
legend:{enabled:false},credits:{enabled:false}});
}catch(ce){console.error('InstChart:',ce)}
}


var _plExpanded={};
function plToggle(i){_plExpanded[i]=!_plExpanded[i];renderPlanned();if(typeof filterPlanned==='function')try{filterPlanned()}catch(e){}}
// A Planned row is "paid" if any paid-ledger entry exists for its occurrence. The ledger key is
// 'P|'+name+'|'+date+'::'+YYYY-MM (the period month may be card-shifted), so match by the stable
// 'P|name|date::' prefix rather than reconstructing the shifted month.
var _planShowPaid=false;
function _planIsPaid(p){
  if(!p||!D.bill_payments)return false;
  var keys=Object.keys(D.bill_payments);
  // card-statement injected row (_fromCard) is keyed CB|card|period::dueMonth
  if(p&&p._fromCard&&p._cardKey){
    var parts=String(p._cardKey).split('|');
    var per=parts[parts.length-1], card=parts.slice(0,-1).join('|');
    var cpfx='CB|'+card+'|'+per+'::';
    for(var c=0;c<keys.length;c++){if(keys[c].indexOf(cpfx)===0){var rc=D.bill_payments[keys[c]];if(rc&&rc.paid)return true;}}
    return false;
  }
  var pfx='P|'+(p.name||'')+'|'+(p.date||'')+'::';
  for(var i=0;i<keys.length;i++){var k=keys[i];if(k.indexOf(pfx)===0){var r=D.bill_payments[k];if(r&&r.paid)return true;}}
  return false;
}
// Status for a planned row: 'paid' | 'overdue' | 'upcoming'. Paid wins; else date<today => overdue.
function _planStatus(p){
  if(_planIsPaid(p))return 'paid';
  var d=p&&p.date?p.date:'';
  if(d){var t=new Date();var ts=t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0');if(d<=ts&&p.auto_pay)return 'paid';/* v343: auto-pay past due = auto-charged (same as Bill Reminder) */if(d<ts)return 'overdue';}
  return 'upcoming';
}
// Small coloured status pill for the Planned table Status column.
function _plToday(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function _plPayRec(p){if(!p||!D.bill_payments)return null;var pfx='P|'+(p.name||'')+'|'+(p.date||'')+'::',ks=Object.keys(D.bill_payments);for(var i=0;i<ks.length;i++){if(ks[i].indexOf(pfx)===0){var r=D.bill_payments[ks[i]];if(r&&r.paid)return r;}}return null;}
function _planStatusBadge(p){
  var s=_planStatus(p);
  if(s==='paid')return '<span style="font-size:8px;padding:1px 6px;border-radius:8px;background:var(--success);color:#fff;white-space:nowrap">\u2705 Paid</span>';
  if(s==='overdue')return '<span style="font-size:8px;padding:1px 6px;border-radius:8px;background:var(--error);color:#fff;white-space:nowrap">\ud83d\udd34 Overdue</span>';
  return '<span style="font-size:8px;padding:1px 6px;border-radius:8px;background:var(--bg3);color:var(--text2);border:1px solid var(--border);white-space:nowrap">\ud83d\udd35 Upcoming</span>';
}
function renderPlanned(){
if(!D||!D.planned)return;
document.getElementById('planned-hdr').innerHTML='<th style="width:24px"><input type="checkbox" onchange="toggleAllPlanned(this.checked)"></th><th style="width:20px"></th>'+pSH('name','Name')+'<th>I/E</th>'+pSH('type','Type')+pSH('amount','Amount')+pSH('date','Date')+pSH('card','Card')+pSH('account','Account')+'<th>Status</th><th title="Auto-pay / auto-deduct vs manual">Auto</th><th></th>';
document.getElementById('planned-body').innerHTML=D.planned.map(function(p,i){
var dirCls=p.direction==='income'?'color:var(--success);font-weight:600':'';
var open=!!_plExpanded[i];
var mainRow='<tr class="pl-main" data-plrow="'+i+'" style="'+(p.direction==='income'?'background:rgba(16,185,129,0.05)':'')+'"><td><input type="checkbox" class="pl-chk" data-idx="'+i+'" onchange="updatePlannedBulk()"></td>'+
'<td><span style="display:inline-block;cursor:pointer;user-select:none;font-size:10px;color:var(--text3);transition:transform .15s;transform:rotate('+(open?'90':'0')+'deg)" onclick="plToggle('+i+')" title="Show details">\u25b6</span></td>'+
'<td><input class="inp-inline" value="'+esc(p.name)+'" data-pli="'+i+'" data-f="name" onchange="readAll();saveD()"></td>'+
'<td><select class="sel" style="'+dirCls+'" data-pli="'+i+'" data-f="direction" onchange="readAll();saveD();simulate();renderAllTabs()">'+dirOpts(p.direction)+'</select></td>'+
'<td><span style="display:inline-flex;align-items:center;gap:4px">'+typeIcon(p.type)+'<select class="sel" data-pli="'+i+'" data-f="type" onchange="readAll();saveD()">'+tOpts(p.type)+'</select></span></td>'+
'<td class="r"><input class="inp inp-num" type="text" value="'+fmt(p.amount)+'" style="width:90px;padding:2px 4px;font-size:11px" data-pli="'+i+'" data-f="amount" onfocus="var v=parseFloat(this.value.replace(/,/g,\'\'));this.value=v||\'\';" onblur="this.value=(parseFloat(this.value.replace(/,/g,\'\'))||0).toLocaleString(\'en-US\',{minimumFractionDigits:2,maximumFractionDigits:2});readAll();saveD();simulate();renderAllTabs()"></td>'+
'<td><input type="date" class="inp" value="'+(p.date||'')+'" style="width:120px;font-size:10px" data-pli="'+i+'" data-f="date" onchange="readAll();saveD();simulate();renderAllTabs()"></td>'+
'<td><select class="sel" data-pli="'+i+'" data-f="card" onchange="readAll();saveD();simulate();renderAllTabs()">'+cOpts(p.card)+'</select></td>'+'<td><select class="sel" style="font-size:10px;max-width:150px" data-pli="'+i+'" data-f="account" onchange="readAll();saveD();" title="Transfer to account">'+_acctOptsSel(p.account)+'</select></td>'+
'<td class="r">'+_planStatusBadge(p)+'</td>'+
'<td class="r"><input type="checkbox" '+(p.auto_pay?'checked':'')+' title="'+(p.auto_pay?'Auto-charged':'Manual payment')+'" onchange="D.planned['+i+'].auto_pay=this.checked;saveD();if(typeof renderBillReminder===\'function\')try{renderBillReminder()}catch(e){}"></td>'+
'<td><button class="del-btn" onclick="if(!confirm(\'Delete this item?\'))return;readAll();D.planned.splice('+i+',1);saveD();simulate();renderAllTabs()"><i class="fa-solid fa-trash"></i></button></td></tr>';
var detail='<tr class="pl-detail" data-plrow="'+i+'" style="'+(open?'':'display:none;')+(p.direction==='income'?'background:rgba(16,185,129,0.03)':'background:var(--bg3)')+'"><td></td><td></td><td colspan="10" style="padding:8px 10px">'+
'<div class="rec-det" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;font-size:10px;position:sticky;left:8px;box-sizing:border-box;max-width:100%">'+
'<div style="background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0"><div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px">Own By</div><select class="sel" data-pli="'+i+'" data-f="own_by" onchange="readAll();saveD()">'+oOpts(p.own_by)+'</select></div>'+
'<div style="background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0;grid-column:span 2"><div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px">Notes</div><input class="inp" value="'+esc(p.notes||'')+'" data-pli="'+i+'" data-f="notes" style="font-size:10px;width:100%" onchange="readAll();saveD()"></div>'+
'<div style="background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0;grid-column:1/-1"><div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px">Remarks</div><textarea class="inp" rows="2" style="width:100%;font-size:11px;resize:vertical;box-sizing:border-box" data-pli="'+i+'" data-f="remarks" onchange="D.planned['+i+'].remarks=this.value;saveD();">'+esc(p.remarks||'')+'</textarea></div>'+
'</div></td></tr>';
return mainRow+detail}).join('');_recFitDet();_recRO('planned');try{document.querySelectorAll('#planned-body tr[data-plrow]').forEach(function(tr){var p=D.planned[+tr.getAttribute('data-plrow')];tr.classList.toggle('pl-done',!!p&&_planStatus(p)==='paid');});}catch(e){}
// Warn about planned items whose date falls outside the simulation window (they won't appear on the Timeline)
var _pw=document.getElementById('planned-window-warn');
if(_pw){
var sd=D.profile&&D.profile.start_date?new Date(D.profile.start_date+'T00:00:00'):null;
var ed=D.profile&&D.profile.end_date?new Date(D.profile.end_date+'T00:00:00'):null;
var outside=[];
D.planned.forEach(function(p){if(!p.date)return;var d=new Date(p.date+'T00:00:00');if(sd&&ed&&d<sd&&(p._fromUtility||p._fromCard))return;if(sd&&ed&&(d<sd||d>ed))outside.push(p)});
var noDate=D.planned.filter(function(p){return !p.date}).length;
var msgs=[];
if(outside.length)msgs.push('<b>'+outside.length+'</b> planned item(s) fall <b>outside the simulation window</b> ('+(sd?sd.toLocaleDateString('en-GB'):'?')+' \u2192 '+(ed?ed.toLocaleDateString('en-GB'):'?')+') and won\'t show on the Timeline. '+'<a href="#" onclick="plShowOutside();return false;" style="color:inherit;text-decoration:underline">View list</a>');window._plOutside=outside;
if(noDate)msgs.push('<b>'+noDate+'</b> planned item(s) have <b>no date</b> set and are skipped.');
_pw.innerHTML=msgs.length?'<div style="background:rgba(217,119,6,0.12);border:1px solid var(--warning);border-radius:6px;padding:8px 10px;font-size:10px;color:var(--warning);margin-top:8px"><i class="fa-solid fa-triangle-exclamation" style="margin-right:4px"></i>'+msgs.join('<br>')+'</div>':'';
}
populatePlannedFilters()}


function plShowOutside(){
  var list=(window._plOutside||[]).slice().sort(function(a,b){return String(b.date).localeCompare(String(a.date));});
  var ov=document.createElement('div');ov.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px';
  var rows=list.map(function(p){return '<tr><td style="padding:4px 8px">'+esc(p.name)+'</td><td style="padding:4px 8px;white-space:nowrap">'+esc(p.date)+'</td><td style="padding:4px 8px;text-align:right">'+(Number(p.amount)||0).toLocaleString('en-US',{minimumFractionDigits:2})+'</td></tr>';}).join('');
  ov.innerHTML='<div style="background:var(--bg2,#fff);border-radius:10px;max-width:560px;width:100%;max-height:80vh;display:flex;flex-direction:column;box-shadow:0 10px 40px rgba(0,0,0,.3)">'
   +'<div style="padding:10px 14px;font-weight:700;border-bottom:1px solid var(--border)">Outside simulation window ('+list.length+')</div>'
   +'<div style="overflow:auto;padding:6px"><table style="width:100%;font-size:11px;border-collapse:collapse"><thead><tr><th style="text-align:left;padding:4px 8px">Name</th><th style="text-align:left;padding:4px 8px">Date</th><th style="text-align:right;padding:4px 8px">Amount</th></tr></thead><tbody>'+rows+'</tbody></table></div>'
   +'<div style="padding:8px 14px;border-top:1px solid var(--border);text-align:right"><button class="btn btn-ghost" onclick="this.closest(\'div[style*=fixed]\').remove()">Close</button></div></div>';
  ov.addEventListener('mousedown',function(e){ov._down=e.target;});
  ov.addEventListener('click',function(e){if(e.target===ov&&ov._down===ov)ov.remove();});
  document.addEventListener('keydown',function k(e){if(e.key==='Escape'){ov.remove();document.removeEventListener('keydown',k);}});
  document.body.appendChild(ov);
}
window.plShowOutside=plShowOutside;

/* Add Planned opens a popup form (same pattern as To-Do): the item is added only on Save,
   then the page scrolls to the new row and outlines it so it's easy to find. */
var _plNewIdx=-1;
function addPlanned(prefillISO){
readAll();
// Nov 10 2026: ONE form for Add + Edit (user chose the Add layout as standard). editIdx>=0 → Edit mode.
var _ei=(typeof window._plEditIdx==='number')?window._plEditIdx:-1;window._plEditIdx=-1;var P=_ei>=0?D.planned[_ei]:null;window._plFormIdx=_ei;window._plOldKey=P?(P.name||'')+'|'+(P.date||''):'';
var ov=document.getElementById('pl-add-ov');
if(!ov){ov=document.createElement('div');ov.id='pl-add-ov';
 ov.style.cssText='position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px';
 ov.addEventListener('mousedown',function(e){if(e.target===ov)plAddClose();});
 document.body.appendChild(ov);}
var row=function(lbl,html){return '<div style="display:flex;flex-direction:column;gap:3px"><label style="font-size:10px;color:var(--text3)">'+lbl+'</label>'+html+'</div>';};
ov.innerHTML='<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(480px,96vw);box-shadow:0 10px 40px rgba(0,0,0,.3)" onkeydown="if(event.key===\'Escape\')plAddClose();if(event.key===\'Enter\'&&event.target.tagName!==\'TEXTAREA\'){event.preventDefault();plAddSave();}">'
 +'<h3 style="margin:0 0 12px;font-size:14px"><i class="fa-solid fa-'+(P?'pen':'plus')+'"></i> '+(P?'Edit planned item':'New planned item')+'</h3>'
 +(P?'<div style="font-size:10px;color:var(--text3);margin:-6px 0 10px">Status: '+_planStatusBadge(P)+'</div>':'')
 +'<div style="display:grid;gap:10px">'
 +row('Name *','<input id="pa-name" class="inp" placeholder="e.g. Car insurance renewal" style="width:100%" value="'+esc(P?P.name||'':'')+'">')
 +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'
 +row('Income / Expense','<select id="pa-dir" class="sel">'+dirOpts(P?P.direction||'expense':'expense')+'</select>')
 +row('Type','<select id="pa-type" class="sel">'+tOpts(P?P.type:((D.types[0]&&D.types[0].id)||''))+'</select>')
 +'</div>'
 +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'
 +row('Amount *','<input id="pa-amt" class="inp inp-num" inputmode="decimal" placeholder="0.00" value="'+(P&&P.amount?P.amount:'')+'">')
 +row('Date *','<input id="pa-date" type="date" class="inp" value="'+(P?P.date||'':'')+'">')
 +'</div>'
 +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'
 +row('Card','<select id="pa-card" class="sel">'+cOpts(P?P.card||'Cash/Direct':'Cash/Direct')+'</select>')
 +row('Own By','<select id="pa-own" class="sel">'+oOpts(P?P.own_by||'Me':'Me')+'</select>')
 +'</div>'
 +row('Account','<select id="pa-acct" class="sel" style="width:100%">'+_acctOptsSel(P?P.account||'':'')+'</select>')
 +row('Notes','<input id="pa-notes" class="inp" style="width:100%" value="'+esc(P?P.notes||'':'')+'">')
 +row('Remarks','<textarea id="pa-rem" class="inp" rows="2" style="width:100%;resize:vertical;box-sizing:border-box">'+esc(P?P.remarks||'':'')+'</textarea>')
 +'<label style="display:inline-flex;align-items:center;gap:6px;font-size:10px;color:var(--text2)"><input type="checkbox" id="pa-auto"'+(P&&P.auto_pay?' checked':'')+'> Auto-charged (auto-pay)</label>'
 // Nov 13 2026: paid / received status + date, right in the Edit form (not for card-statement rows)
 +((P&&!P._fromCard)?(function(){var r=_plPayRec(P),inc=(P.direction==='income');
   return '<div style="border-top:1px dashed var(--border);padding-top:8px;display:grid;grid-template-columns:auto 1fr 1fr;gap:10px;align-items:end">'
   +'<label style="display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:600;padding-bottom:6px"><input type="checkbox" id="pa-paid"'+(r&&r.paid?' checked':'')+' onchange="document.querySelectorAll(\'.pa-pw\').forEach(function(w){w.style.visibility=this.checked?\'visible\':\'hidden\'},this)"> '+(inc?'Received':'Paid')+'</label>'
   +'<div class="pa-pw" style="visibility:'+(r&&r.paid?'visible':'hidden')+'">'+row('Date '+(inc?'received':'paid'),'<input id="pa-pdate" type="date" class="inp" value="'+esc((r&&r.paid_date)||_plToday())+'">')+'</div>'
   +'<div class="pa-pw" style="visibility:'+(r&&r.paid?'visible':'hidden')+'">'+row('Amount','<input id="pa-pamt" class="inp inp-num" inputmode="decimal" value="'+esc(r&&r.paid_amount!=null?r.paid_amount:(P.amount||''))+'">')+'</div></div>';})():'')
 +'</div>'
 +'<div id="pa-err" style="color:var(--error);font-size:10px;min-height:14px;margin-top:6px"></div>'
 +'<div style="display:flex;justify-content:space-between;gap:8px;margin-top:4px"><button class="btn btn-ghost" onclick="plAddClose()">Cancel</button><button class="btn btn-primary" onclick="plAddSave()"><i class="fa-solid fa-check"></i> Save</button></div>'
 +'<div style="font-size:9px;color:var(--text3);margin-top:6px">Enter = Save \u00b7 Esc = Cancel</div>'
 +'</div>';
ov.style.display='flex';
setTimeout(function(){if(prefillISO&&/^\d{4}-\d{2}-\d{2}$/.test(prefillISO)){var pd=document.getElementById('pa-date');if(pd)pd.value=prefillISO;}var e=document.getElementById('pa-name');if(e)e.focus();},30);
}
function plAddClose(){var _k=window._cmFromCal;window._cmFromCal=false;var ov=document.getElementById('pl-add-ov');if(ov){ov.style.display='none';ov.innerHTML='';}}
function plAddSave(){
var g=function(id){var e=document.getElementById(id);return e?String(e.value).trim():'';};
var err=function(m,f){var e=document.getElementById('pa-err');if(e)e.textContent=m;var fe=document.getElementById(f);if(fe&&typeof cmMarkReq==='function')cmMarkReq(fe,m);if(fe&&fe.focus)fe.focus();};
var name=g('pa-name'); if(!name){err('Please enter a name','pa-name');return;}
var amt=parseFloat(g('pa-amt').replace(/,/g,'')); if(!(amt>0)){err('Enter an amount greater than 0','pa-amt');return;}
var date=g('pa-date'); if(!date){err('Pick a date (items without a date are skipped by the Timeline)','pa-date');return;}
var ae=document.getElementById('pa-auto');
var _rec={name:name,type:g('pa-type')||D.types[0]||'Other',amount:amt,date:date,card:g('pa-card')||'Cash/Direct',account:g('pa-acct'),
 direction:g('pa-dir')||'expense',own_by:g('pa-own')||'me',notes:g('pa-notes'),remarks:g('pa-rem'),auto_pay:!!(ae&&ae.checked)};
var _ei=(typeof window._plFormIdx==='number')?window._plFormIdx:-1;window._plFormIdx=-1;
if(_ei>=0&&D.planned[_ei]){Object.keys(_rec).forEach(function(k){D.planned[_ei][k]=_rec[k];});_plNewIdx=_ei;}   // edit in place (keeps id, paid, other fields)
else{D.planned.push(_rec);_plNewIdx=D.planned.length-1;}
var _wasEdit=_ei>=0;
// Nov 13 2026: save paid/received from the form (same ledger key as Mark paid: P|name|date::YYYY-MM). Old record (pre-rename) is moved.
try{var _pe=document.getElementById('pa-paid');if(_wasEdit&&_pe&&!D.planned[_ei]._fromCard){var _p=D.planned[_ei],_nk='P|'+_p.name+'|'+_p.date+'::'+String(_p.date).slice(0,7);D.bill_payments=D.bill_payments||{};
 var _old=null;Object.keys(D.bill_payments).forEach(function(k){if((window._plOldKey&&k.indexOf('P|'+window._plOldKey+'::')===0)||k.indexOf('P|'+_p.name+'|'+_p.date+'::')===0){if(!_old)_old=D.bill_payments[k];delete D.bill_payments[k];}});
 if(_pe.checked){var _pd=g('pa-pdate')||_plToday(),_pa=parseFloat(g('pa-pamt').replace(/,/g,''));
  var _r=Object.assign({},_old||{},{paid:true,paid_date:_pd,paid_amount:isNaN(_pa)?_p.amount:_pa,due:_p.date,type:_p.type,card:_p.card||'Cash/Direct',auto_pay:!!_p.auto_pay,orig_due:_p.date});D.bill_payments[_nk]=_r;}
}}catch(_x){console.warn('planned paid save',_x);}
window._plOldKey='';
var _fc=!!window._cmFromCal;
saveD();plAddClose();
simulate();renderAllTabs();
if(_fc&&typeof window._dashCalAfterSave==='function'){window._dashCalAfterSave();if(typeof toast==='function')toast('\u2705 Planned item added');return;}
try{filterPlanned();}catch(e){}
var r=document.querySelector('#planned-body tr.pl-main[data-plrow="'+_plNewIdx+'"]');
if(r){r.style.boxShadow='inset 3px 0 0 var(--primary)';r.style.background='var(--primary-bg,rgba(59,130,246,0.06))';if(r.scrollIntoView){try{r.scrollIntoView({behavior:'smooth',block:'center'});}catch(e){}}}
try{if(typeof renderBillReminder==='function')renderBillReminder();}catch(e){}
if(typeof toast==='function')toast(_wasEdit?'\u2705 Saved':'\u2705 Planned item added');
}
// ✏️ Edit on Planned rows → same form as Add (prefilled)
function plEditOpen(i){if(!D.planned[i])return;window._plEditIdx=i;addPlanned();}
window.plEditOpen=plEditOpen;

function toggleAllPlanned(c){document.querySelectorAll('.pl-chk').forEach(function(cb){var tr=cb.closest('tr');if(tr&&tr.style.display!=='none')cb.checked=c});updatePlannedBulk()}
function updatePlannedBulk(){var n=document.querySelectorAll('.pl-chk:checked').length;var el=document.getElementById('planned-bulk');if(el)el.style.display=n>0?'':'none';var c=document.getElementById('pl-sel-count');if(c)c.textContent=n}
function deleteSelectedPlanned(){var idxs=[];document.querySelectorAll('.pl-chk:checked').forEach(function(cb){idxs.push(parseInt(cb.dataset.idx))});if(!idxs.length)return;if(!confirm('Delete '+idxs.length+' planned item(s)?'))return;readAll();idxs.sort(function(a,b){return b-a});idxs.forEach(function(i){D.planned.splice(i,1)});saveD();renderPlanned();filterPlanned();toast('\ud83d\uddd1\ufe0f Deleted '+idxs.length+' item(s)')}


function sortPlanned(col){
var st=plannedSortState;if(st.col===col)st.asc=!st.asc;else{st.col=col;st.asc=true}
D.planned.sort(function(a,b){
var va=a[col],vb=b[col];
// card column: sort by DISPLAY name (resolve id->name) so cards group by their label, not raw id.
if(col==='account'){va=_acctLbl(va);vb=_acctLbl(vb);}
if(col==='card'){ va=(typeof window.cardDisplayName==='function'?window.cardDisplayName(va):va)||va||''; vb=(typeof window.cardDisplayName==='function'?window.cardDisplayName(vb):vb)||vb||''; }
if(typeof va==='number'&&typeof vb==='number')return st.asc?va-vb:vb-va;
va=String(va||'').toLowerCase();vb=String(vb||'').toLowerCase();
return st.asc?va.localeCompare(vb):vb.localeCompare(va)});
renderPlanned();filterPlanned()}


function populatePlannedFilters(){
var types={},cards={};
D.planned.forEach(function(p){types[p.type]=1;if(p.card)cards[p.card]=1});
var ft=document.getElementById('flt-p-type'),fc=document.getElementById('flt-p-card');
if(ft){var cv=ft.value;ft.innerHTML='<option value="">All Types</option>'+(typeof tOpts==='function'?tOpts(cv):'');ft.value=cv}
if(fc){var cv2=fc.value;var _cn=function(c){try{if(typeof window.cardDisplayName==='function'&&/^c\d+$/.test(c)){var n=window.cardDisplayName(c);if(n)return n;}}catch(e){}return c;};
fc.innerHTML='<option value="">All Cards</option>'+Object.keys(cards).sort(function(a,b){return _cn(a).localeCompare(_cn(b));}).map(function(c){return '<option value="'+esc(c)+'"'+(cv2===c?' selected':'')+'>'+esc(_cn(c))+'</option>'}).join('')}
var fsx=document.getElementById('flt-p-status');if(fsx&&!fsx.querySelector('option[value="active"]')){var o=document.createElement('option');o.value='active';o.textContent='\u23f3 Active (upcoming + overdue)';fsx.insertBefore(o,fsx.options[1]||null);}}

(function(){if(document.getElementById('pl-done-css'))return;var s=document.createElement('style');s.id='pl-done-css';s.textContent='#planned-body tr.pl-done{opacity:.55}#planned-body tr.pl-done td,#planned-body tr.pl-done .inp-inline,#planned-body tr.pl-done .sel{color:var(--text3)!important}#planned-body tr.pl-done:hover{opacity:.85}';document.head.appendChild(s);})();

function filterPlanned(){var ft=document.getElementById('flt-p-type').value,fc=document.getElementById('flt-p-card').value;var fsEl=document.getElementById('flt-p-status');var fs=fsEl?fsEl.value:'';
var spEl=document.getElementById('flt-p-showpaid');_planShowPaid=spEl?spEl.checked:false;
var _paidN=0;
document.querySelectorAll('#planned-body tr').forEach(function(tr){
var pi=tr.getAttribute('data-plrow');if(pi===null){tr.style.display='';return}
pi=+pi;if(!D.planned[pi]){tr.style.display='';return}
var show=true;if(ft&&D.planned[pi].type!==ft)show=false;if(fc&&D.planned[pi].card!==fc)show=false;var _st=_planStatus(D.planned[pi]);if(fs==='active'){if(_st==='paid')show=false;}else if(fs&&_st!==fs)show=false;
var _paid=_planIsPaid(D.planned[pi]);
var _isD=tr.classList.contains('pl-detail');
tr.classList.toggle('pl-done',_planStatus(D.planned[pi])==='paid');
if(_paid){if(!_isD)_paidN++;if(!_planShowPaid&&fs!=='paid')show=false;}
var isDetail=tr.classList.contains('pl-detail');
tr.style.display=(show&&(!isDetail||_plExpanded[pi]))?'':'none';})
;var _pc=document.getElementById('planned-paid-count');if(_pc)_pc.textContent=_paidN>0?('\u00b7 '+_paidN+' paid '+(_planShowPaid?'shown':'hidden')):'';
}


function populateInstDropdown(){
var sel=document.getElementById('inst-from-recurring');if(!sel)return;
var items=[];
D.yearly.forEach(function(y,yi){
if(y.pay_mode==='installment'){
items.push({idx:yi,name:y.name,type:y.type||'',amount:y.amount,month:y.month||1,day:y.billing_day||1,periods:y.inst_periods||1,card:y.card||'',done:(D.installments||[]).some(function(it){return String(it.name||'').trim().toLowerCase()===String(y.name||'').trim().toLowerCase();})})}});
items.sort(function(a,b){
var tc=a.type.localeCompare(b.type);if(tc!==0)return tc;
if(a.month!==b.month)return a.month-b.month;
if(a.day!==b.day)return a.day-b.day;
return a.name.localeCompare(b.name)});
var h='<option value="">\u2014 Select from Recurring (installment only) \u2014</option>';
var lastType='';
items.forEach(function(it){
var pp=it.periods>0?Math.round(it.amount/it.periods*100)/100:it.amount;
if(it.type!==lastType){if(lastType)h+='</optgroup>';h+='<optgroup label="'+esc(typeName(it.type))+'">';lastType=it.type}
// Nov 23 2026: show day + mark items that already have a manual installment (disabled)
h+='<option value="'+it.idx+'"'+(it.done?' disabled':'')+'>'+(it.done?'\u2713 ':'')+esc(it.name)+' ('+it.day+' '+MO[it.month-1]+', '+it.periods+'x \u0e3f'+fmt(pp)+'/mo, total \u0e3f'+fmt(it.amount)+')'+(it.done?' \u2014 \u0e40\u0e1e\u0e34\u0e48\u0e21\u0e41\u0e25\u0e49\u0e27':'')+'</option>'});
if(lastType)h+='</optgroup>';
sel.innerHTML=h}


function addInstFromRecurring(){
readAll();
var sel=document.getElementById('inst-from-recurring');
var yi=sel?parseInt(sel.value):NaN;
if(isNaN(yi)){toast('\u26a0\ufe0f Select a recurring item first');return}
var y=D.yearly[yi];if(!y){toast('\u26a0\ufe0f Item not found');return}
D.installments.push({
name:y.name,
type:y.type||'',
card:y.card||'',
own_by:y.own_by||'me',
total:y.amount,
per_period:y.inst_periods>0?Math.round(y.amount/y.inst_periods*100)/100:y.amount,
periods:y.inst_periods||1,
// Nov 23 2026: keep the yearly's day + start year (from 'Starts' date, else this/next occurrence of its month)
start_year:(y.start_from&&/^\d{4}/.test(y.start_from))?parseInt(y.start_from.slice(0,4)):((y.month||1)>=(new Date().getMonth()+1)?new Date().getFullYear():new Date().getFullYear()+1),
start_month:y.month||1,
start_day:parseInt(y.billing_day,10)||1,billing_day:parseInt(y.billing_day,10)||1,
status:'Active'});
instSortState.col=null;
saveAll();
toast('\u2705 Added '+y.name)}

// v328 (user Oct 18 2026): materialize ONE yearly row into a real record on demand (button in the row).
//  - installment mode  -> push to D.installments (per_period/periods/billing_day/card), soft-linked.
//  - full (pay once)   -> push to D.planned on the yearly's month/day, soft-linked.
// Soft link = _fromYearly:<name> so the generator's dedup guard (unified.js v323) suppresses the yearly
// forecast while the real record exists. The new record is fully editable/deletable (month, amount, etc.).
function yMaterialize(i){
  readAll();
  var y=D.yearly[i]; if(!y){toast('\u26a0\ufe0f Item not found');return;}
  var nm=String(y.name||'').trim();
  var yr=(y.start_from&&/^\d{4}/.test(y.start_from))?parseInt(y.start_from.slice(0,4)):(parseInt(y.year,10)|| (new Date()).getFullYear());
  var mo=parseInt(y.month,10)||1;
  if(y.pay_mode==='installment'){
    if((D.installments||[]).some(function(it){return String(it.name||'').trim().toLowerCase()===nm.toLowerCase();})){ toast('\u26a0\ufe0f มี installment ชื่อนี้แล้ว'); return; }
    var pn=parseInt(y.inst_periods,10)||1;
    if(!D.installments)D.installments=[];
    D.installments.push({ name:nm, type:y.type||'', card:y.card||'', own_by:y.own_by||'me',
      // Nov 23 2026 FIX: yearly amount = TOTAL → per period = total / periods (was total × periods)
      total:parseFloat(y.amount)||0, per_period:Math.round((parseFloat(y.amount)||0)/pn*100)/100, periods:pn,
      billing_day:parseInt(y.billing_day,10)||1, start_year:yr, start_month:mo,
      status:'Active', _fromYearly:nm });
    saveAll(); if(typeof renderInstallments==='function')try{renderInstallments()}catch(e){}
    toast('\u2705 สร้าง installment จาก '+nm+' (แก้/ลบได้)');
  } else {
    // pay once -> planned
    if(!D.planned)D.planned=[];
    var day=parseInt(y.billing_day,10)||1;
    var iso=yr+'-'+(mo<10?'0':'')+mo+'-'+(day<10?'0':'')+day;
    if((D.planned||[]).some(function(p){return String(p.name||'').trim().toLowerCase()===nm.toLowerCase() && (p.date||'').slice(0,7)===iso.slice(0,7);})){ toast('\u26a0\ufe0f มี planned ชื่อนี้ในเดือนนั้นแล้ว'); return; }
    D.planned.push({ name:nm, type:y.type||'', card:y.card||'', amount:parseFloat(y.amount)||0,
      date:iso, direction:y.direction||'expense', _fromYearly:nm });
    saveAll(); if(typeof renderPlanned==='function')try{renderPlanned()}catch(e){}
    toast('\u2705 สร้าง planned จาก '+nm+' (แก้/ลบได้)');
  }
  renderYearly();
}


// Set hide_before on the yearly source of an auto (yearly-derived) installment.
// autoIdx is the N-th yearly item with pay_mode==='installment'.
function setAutoInstHideBefore(autoIdx,val){
readAll();
var autoItems=[];D.yearly.forEach(function(y,yi){if(y.pay_mode==='installment')autoItems.push(yi)});
var _mn1={};(D.installments||[]).forEach(function(it){if(it&&it.name)_mn1[String(it.name).trim().toLowerCase()]=1;});autoItems=autoItems.filter(function(yi){return !_mn1[String(D.yearly[yi].name||'').trim().toLowerCase()];}); // Nov 23 2026: same filter as the Installments list
if(autoIdx<0||autoIdx>=autoItems.length)return;
D.yearly[autoItems[autoIdx]].inst_hide_before=val;
saveD();simulate();renderInst();if(typeof renderBillReminder==='function')try{renderBillReminder()}catch(e){}
}
function convertAutoInst(yearlyIdx){
readAll();
var autoItems=[];
D.yearly.forEach(function(y,yi){if(y.pay_mode==='installment'){autoItems.push({yi:yi,y:y})}});
var _mn2={};(D.installments||[]).forEach(function(it){if(it&&it.name)_mn2[String(it.name).trim().toLowerCase()]=1;});autoItems=autoItems.filter(function(o){return !_mn2[String(o.y.name||'').trim().toLowerCase()];}); // Nov 23 2026: same filter as the Installments list
if(yearlyIdx<0||yearlyIdx>=autoItems.length)return;
var item=autoItems[yearlyIdx];
var y=item.y;
var pp=y.inst_periods>0?Math.round(y.amount/y.inst_periods*100)/100:y.amount;
D.installments.push({
name:y.name,type:y.type||'',card:y.card||'',own_by:y.own_by||'me',
total:y.amount,per_period:pp,periods:y.inst_periods||1,
start_year:y.month>=new Date().getMonth()+1?parseInt(D.profile.start_date.slice(0,4)):parseInt(D.profile.start_date.slice(0,4))+1,
start_month:y.month||1,status:'Planned'});
D.yearly[item.yi].pay_mode='full';
D.yearly[item.yi].inst_periods=1;
saveD();simulate();renderAllTabs();
toast('\u2705 Converted to editable installment')}


/* Add Manual opens a popup form (same pattern as the other pages); added only on Save, then the
   page scrolls to the new row and outlines it. Per-period is auto-calculated from total / periods. */
function addInst(){
readAll();
var ov=document.getElementById('inst-add-ov');
if(!ov){ov=document.createElement('div');ov.id='inst-add-ov';
 ov.style.cssText='position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px';
 ov.addEventListener('mousedown',function(e){if(e.target===ov)instAddClose();});
 document.body.appendChild(ov);}
var row=function(lbl,html){return '<div style="display:flex;flex-direction:column;gap:3px"><label style="font-size:10px;color:var(--text3)">'+lbl+'</label>'+html+'</div>';};
var now=new Date(), iso=now.getFullYear()+'-'+('0'+(now.getMonth()+1)).slice(-2)+'-01';
ov.innerHTML='<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(480px,96vw);box-shadow:0 10px 40px rgba(0,0,0,.3)" onkeydown="if(event.key===\'Escape\')instAddClose();if(event.key===\'Enter\'){event.preventDefault();instAddSave();}">'
 +'<h3 style="margin:0 0 12px;font-size:14px"><i class="fa-solid fa-plus"></i> New installment</h3>'
 +'<div style="display:grid;gap:10px">'
 +row('Name *','<input id="ia-name" class="inp" placeholder="e.g. iPhone 0% 10 months" style="width:100%">')
 +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'
 +row('Type','<select id="ia-type" class="sel">'+tOpts((D.types[0]&&D.types[0].id)||'')+'</select>')
 +row('Card *','<select id="ia-card" class="sel">'+cOnlyOpts(D.cards[0]?D.cards[0].name:'')+'</select>')
 +'</div>'
 +'<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px">'
 +row('Total *','<input id="ia-total" class="inp inp-num" inputmode="decimal" placeholder="0.00" oninput="instAddPP()">')
 +row('Periods *','<input id="ia-per" type="number" min="1" max="60" class="inp inp-num" value="10" oninput="instAddPP()">')
 +row('Per period','<div id="ia-pp" style="font-family:var(--mono);font-size:12px;padding:5px 0">\u2014</div>')
 +'</div>'
 +'<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px">'
 +row('First payment *','<input id="ia-start" type="date" class="inp" value="'+iso+'">')
 +row('Own By','<select id="ia-own" class="sel">'+oOpts('Me')+'</select>')
 +row('Status','<select id="ia-st" class="sel">'+STATUSES.map(function(s){return '<option'+(s==='Active'?' selected':'')+'>'+s+'</option>';}).join('')+'</select>')
 +'</div>'
 +'</div>'
 +'<div id="ia-err" style="color:var(--error);font-size:10px;min-height:14px;margin-top:6px"></div>'
 +'<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px"><button class="btn btn-ghost" onclick="instAddClose()">Cancel</button><button class="btn btn-primary" onclick="instAddSave()"><i class="fa-solid fa-floppy-disk"></i> Save</button></div>'
 +'<div style="font-size:9px;color:var(--text3);margin-top:6px">Enter = Save \u00b7 Esc = Cancel \u00b7 Hide-before date can be set in the row after saving</div>'
 +'</div>';
ov.style.display='flex';
setTimeout(function(){var e=document.getElementById('ia-name');if(e)e.focus();},30);
}
function instAddPP(){
var t=parseFloat(String((document.getElementById('ia-total')||{}).value||'').replace(/,/g,''))||0;
var n=parseInt((document.getElementById('ia-per')||{}).value,10)||0;
var el=document.getElementById('ia-pp'); if(el) el.textContent=(t>0&&n>0)?'\u0e3f'+fmt(Math.round(t/n*100)/100):'\u2014';
}
function instAddClose(){var ov=document.getElementById('inst-add-ov');if(ov){ov.style.display='none';ov.innerHTML='';}}
function instAddSave(){
var g=function(id){var e=document.getElementById(id);return e?String(e.value).trim():'';};
var err=function(m,f){var e=document.getElementById('ia-err');if(e)e.textContent=m;var fe=document.getElementById(f);if(fe&&fe.focus)fe.focus();};
var name=g('ia-name'); if(!name){err('Please enter a name','ia-name');return;}
var card=g('ia-card'); if(!card){err('Add a credit card first (installments are charged to a card)','ia-card');return;}
var total=parseFloat(g('ia-total').replace(/,/g,'')); if(!(total>0)){err('Enter a total greater than 0','ia-total');return;}
var per=parseInt(g('ia-per'),10); if(!(per>=1&&per<=60)){err('Periods must be 1-60','ia-per');return;}
var sd=g('ia-start'); var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(sd); if(!m){err('Pick the first payment date','ia-start');return;}
var day=parseInt(m[3],10);
D.installments.push({name:name,type:g('ia-type')||(D.types[0]&&D.types[0].id)||'',card:card,own_by:g('ia-own')||'me',
 total:total,per_period:Math.round(total/per*100)/100,periods:per,
 start_year:parseInt(m[1],10),start_month:parseInt(m[2],10),start_day:day,billing_day:day,hide_before:'',status:g('ia-st')||'Active'});
var idx=D.installments.length-1;
instSortState.col=null;
saveD();instAddClose();
simulate();renderAllTabs();
try{filterInst();}catch(e){}
var r=document.querySelector('#inst-body tr[data-idx="'+idx+'"]');
if(r){r.style.boxShadow='inset 3px 0 0 var(--primary)';r.style.background='var(--primary-bg,rgba(59,130,246,0.06))';if(r.scrollIntoView){try{r.scrollIntoView({behavior:'smooth',block:'center'});}catch(e){}}}
if(typeof toast==='function')toast('\u2705 Installment added');
}


// === SIMULATION ===

function renderCardDetail(){
var el=document.getElementById('card-detail');
if(!el||!D||!D.cards||!D.monthly||!D.installments||!D.yearly)return;
var instItems=[];
D.installments.forEach(function(inst){if(inst&&(inst.status==='Active'||inst.status==='Planned'))instItems.push(inst)});
D.yearly.forEach(function(y){if(y&&y.pay_mode==='installment'){
var pp=(y.inst_periods&&y.inst_periods>0)?Math.round(y.amount/y.inst_periods*100)/100:(y.amount||0);
instItems.push({name:y.name||'',card:y.card||'',per_period:pp,source:'Yearly'})}});
var h='<h3 style="font-size:12px;font-weight:600;margin:8px 0 6px;color:var(--text2)">Card Load Breakdown</h3>';
D.cards.forEach(function(c){
var mItems=D.monthly.filter(function(m){return m.card===c.id||m.card===c.name});
var iItems=instItems.filter(function(x){return x.card===c.id||x.card===c.name});
var mLoad=mItems.reduce(function(s,x){return s+(x.amount||0)},0);
var iLoad=iItems.reduce(function(s,x){return s+(x.per_period||0)},0);
var total=mLoad+iLoad;
if(total===0)return;
h+='<div class="acc-header" onclick="this.querySelector(\'.arr\').classList.toggle(\'open\');this.nextElementSibling.classList.toggle(\'open\')">'+
'<span class="arr">\u25b6</span><span style="flex:1;font-weight:600;font-size:11px">'+esc(c.name)+'</span>'+
'<span style="font-size:9px;color:var(--text3)">Pay: '+ord(c.payment_day||1)+' | Due: '+ord(c.deadline||1)+'</span>'+
'<span style="font-family:var(--mono);font-size:11px;font-weight:600;min-width:80px;text-align:right">\u0e3f'+fmt(total)+'/mo</span></div>'+
'<div class="acc-body">';
mItems.forEach(function(m){h+='<div class="day-row" style="padding-left:28px"><span class="day-icon">\ud83d\udccb</span><span class="day-name" style="font-size:10px">'+esc(m.name)+'</span><span style="font-size:9px;color:var(--text3)">Monthly</span><span class="day-amt" style="font-size:10px">\u0e3f'+fmt(m.amount)+'</span></div>'});
iItems.forEach(function(x){h+='<div class="day-row" style="padding-left:28px"><span class="day-icon">\ud83d\udcb3</span><span class="day-name" style="font-size:10px">'+esc(x.name)+'</span><span style="font-size:9px;color:var(--text3)">'+(x.source||'')+'</span><span class="day-amt" style="font-size:10px">\u0e3f'+fmt(x.per_period)+'</span></div>'});
h+='</div>'});
el.innerHTML=h}


function renderRecurringSummary(){
if(!D||!D.monthly||!D.yearly)return;
var mExp=D.monthly.filter(function(m){return m.direction!=='income'}).reduce(function(s,m){return s+m.amount},0);
var mInc=D.monthly.filter(function(m){return m.direction==='income'}).reduce(function(s,m){return s+m.amount},0);
var yExp=D.yearly.filter(function(y){return y.direction!=='income'}).reduce(function(s,y){return s+y.amount},0);
var yInc=D.yearly.filter(function(y){return y.direction==='income'}).reduce(function(s,y){return s+y.amount},0);
var mTotal=mExp+mInc;var yTotal=yExp+yInc;
var normalPay=computePayroll(1);var annualIncome=normalPay.net*12;
var bonusPay=computePayroll(12);annualIncome+=(bonusPay.net-normalPay.net);
var annExp=mExp*12+yExp;var annInc=mInc*12+yInc;
document.getElementById('recurring-kpis').innerHTML=
'<div class="kpi"><div class="kpi-label">Monthly Items</div><div class="kpi-val">'+D.monthly.length+'</div><div class="kpi-note">\u0e3f'+fmt(mTotal)+'/mo</div></div>'+
'<div class="kpi"><div class="kpi-label">Yearly Items</div><div class="kpi-val">'+D.yearly.length+'</div><div class="kpi-note">\u0e3f'+fmt(yTotal)+'/yr</div></div>'+
'<div class="kpi"><div class="kpi-label">Annual Expenses</div><div class="kpi-val text-error">\u0e3f'+fmt(annExp)+'</div><div class="kpi-note">'+(annualIncome>0?((annExp)/annualIncome*100).toFixed(1)+'% of income':'')+'</div></div>'+
(annInc>0?'<div class="kpi"><div class="kpi-label">Annual Recurring Income</div><div class="kpi-val text-success">\u0e3f'+fmt(annInc)+'</div></div>':'')+
'<div class="kpi"><div class="kpi-label">Net Eff. Monthly</div><div class="kpi-val text-primary">\u0e3f'+fmt(mExp-mInc+(yExp-yInc)/12)+'</div><div class="kpi-note">'+(normalPay.net>0?((mExp-mInc+(yExp-yInc)/12)/normalPay.net*100).toFixed(1)+'% of net pay':'')+'</div></div>';

var groupBy=(document.getElementById('summary-group')||{}).value||'type';

// ===== Group by Month view (v2 Nov 28 2026): one filter bar (frequency + category pills) + compact table
//   rows = months (bar = share of the highest month) · click a month → category rows (bar) · click a category → items
if(groupBy==='month'){
var _fq=window._rsFreq||'both',_cat=window._rsCat||'';
window._rsOpen=window._rsOpen||{};var OP=window._rsOpen;
var _okF=function(f){return _fq==='both'||(_fq==='monthly'&&f==='Monthly')||(_fq==='yearly'&&f==='Yearly');};
var _pill=function(on,txt,js){return '<button onclick="'+js+'" style="font-size:11px;padding:3px 11px;border-radius:999px;cursor:pointer;white-space:nowrap;border:1px solid '+(on?'var(--primary)':'var(--border)')+';background:'+(on?'color-mix(in srgb,var(--primary) 14%,transparent)':'transparent')+';color:'+(on?'var(--primary)':'var(--text)')+';font-weight:'+(on?700:500)+'">'+txt+'</button>';};
// all items (for category list), then filtered
var ALL=[];D.monthly.forEach(function(m){if(m.status&&m.status!=='Active')return;ALL.push({name:m.name,type:m.type,amount:m.amount,freq:'Monthly',month:0,direction:m.direction||'expense'})});
D.yearly.forEach(function(y){if(y.status&&y.status!=='Active')return;ALL.push({name:y.name,type:y.type,amount:y.amount,freq:'Yearly',month:y.month,direction:y.direction||'expense'})});
var cats={};ALL.forEach(function(it){if(_okF(it.freq))cats[it.type||'']=1;});
if(_cat&&!cats[_cat]){_cat='';window._rsCat='';}
var catKeys=Object.keys(cats).sort(function(a,b){return (typeName(a)||'').localeCompare(typeName(b)||'');});
var mh='<div style="border:1px solid var(--border);border-radius:10px;padding:8px 10px;margin:4px 0 10px;display:flex;flex-direction:column;gap:6px">'+
 '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span style="font-size:10px;color:var(--text3);min-width:46px">ความถี่</span>'+
 [['both','ทั้งสอง'],['monthly','Monthly'],['yearly','Yearly']].map(function(x){return _pill(_fq===x[0],x[1],"window._rsFreq='"+x[0]+"';renderRecurringSummary()");}).join('')+'</div>'+
 '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span style="font-size:10px;color:var(--text3);min-width:46px">หมวด</span>'+
 _pill(!_cat,'ทั้งหมด',"window._rsCat='';renderRecurringSummary()")+
 catKeys.map(function(k){return _pill(_cat===k,(typeof typeIcon==='function'?typeIcon(k)+' ':'')+esc(typeName(k)||'(ไม่มีหมวด)'),"window._rsCat='"+String(k).replace(/'/g,"\\'")+"';renderRecurringSummary()");}).join('')+'</div></div>';
var ok=function(it){return _okF(it.freq)&&(!_cat||(it.type||'')===_cat);};
var _months=[],_sumExp=0,_sumInc=0;
for(var _mo=0;_mo<12;_mo++){var its=ALL.filter(function(it){return ok(it)&&(it.freq==='Monthly'||(it.month-1)===_mo);});
 var e=its.filter(function(i){return i.direction!=='income'}).reduce(function(t,i){return t+i.amount},0),n=its.filter(function(i){return i.direction==='income'}).reduce(function(t,i){return t+i.amount},0);
 _sumExp+=e;_sumInc+=n;_months.push({mo:_mo,items:its,exp:e,inc:n});}
var _mx=Math.max.apply(null,_months.map(function(m){return m.exp;})),_mn=Math.min.apply(null,_months.map(function(m){return m.exp;}));
var _lbl=(_fq==='both'?'Monthly + Yearly':_fq==='monthly'?'Monthly':'Yearly')+(_cat?' · '+esc(typeName(_cat)||''):'');
// Nov 28 2026: separate cards for income / expense / net (only the ones that have data)
var _k=function(l,v,cls,note){return '<div class="kpi" style="min-width:170px"><div class="kpi-label">'+l+'</div><div class="kpi-val '+cls+'">'+v+'</div>'+(note?'<div class="kpi-note">'+note+'</div>':'')+'</div>';};
mh+='<div style="font-size:10px;color:var(--text3);margin-bottom:4px">'+_lbl+'</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">'+
 (_sumInc>0?_k('รายรับเฉลี่ย/เดือน','+฿'+fmt(_sumInc/12),'text-success','รวมทั้งปี ฿'+fmt(_sumInc)):'')+
 (_sumExp>0||!_sumInc?_k('รายจ่ายเฉลี่ย/เดือน','฿'+fmt(_sumExp/12),'text-error','รวมทั้งปี ฿'+fmt(_sumExp)):'')+
 (_sumInc>0&&_sumExp>0?_k('สุทธิ/เดือน','฿'+fmt((_sumExp-_sumInc)/12),'text-primary','จ่าย − รับ'):'')+
 (_mx>_mn?'<div class="kpi" style="min-width:160px"><div class="kpi-label">เดือนสูงสุด</div><div class="kpi-val text-error">฿'+fmt(_mx)+'</div><div class="kpi-note">'+_months.filter(function(m){return m.exp===_mx}).map(function(m){return MO[m.mo]}).join(', ')+'</div></div>':'')+'</div>';
var BAR=function(v,max,col){var w=max>0?Math.round(v/max*100):0;return '<div style="height:6px;border-radius:3px;background:var(--bg3);overflow:hidden;min-width:80px"><div style="width:'+w+'%;height:100%;background:'+col+'"></div></div>';};
var TD='padding:6px 10px;border-bottom:1px solid var(--border);font-size:11px';
mh+='<table style="width:100%;border-collapse:collapse"><thead><tr style="font-size:10px;color:var(--text3);text-align:left">'+
 '<th style="'+TD+'">เดือน</th><th style="'+TD+';text-align:right">รายการ</th><th style="'+TD+';text-align:right">รับ</th><th style="'+TD+';text-align:right">จ่าย</th><th style="'+TD+';width:28%"></th></tr></thead><tbody>';
var nowM=new Date().getMonth();
_months.forEach(function(M){var k='m'+M.mo,open=OP[k]!==undefined?OP[k]:(M.mo===nowM),hi=_mx>_mn&&M.exp===_mx;
 mh+='<tr style="cursor:pointer;'+(M.mo===nowM?'background:color-mix(in srgb,var(--primary) 6%,transparent);':'')+'" onclick="window._rsOpen[\''+k+'\']='+(!open)+';renderRecurringSummary()">'+
  '<td style="'+TD+';font-weight:600"><span style="display:inline-block;width:12px;color:var(--text3);font-size:9px">'+(open?'▼':'▶')+'</span>'+MO[M.mo]+(M.mo===nowM?' <span style="font-size:8px;padding:1px 6px;border-radius:999px;background:var(--primary);color:#fff">เดือนนี้</span>':'')+'</td>'+
  '<td style="'+TD+';text-align:right;color:var(--text3)">'+M.items.length+'</td>'+
  '<td style="'+TD+';text-align:right;font-family:var(--mono);color:var(--success)">'+(M.inc?'+฿'+fmt(M.inc):'–')+'</td>'+
  '<td style="'+TD+';text-align:right;font-family:var(--mono);font-weight:700;color:'+(hi?'var(--error)':'inherit')+'">฿'+fmt(M.exp)+'</td>'+
  '<td style="'+TD+'">'+BAR(M.exp,_mx,hi?'var(--error)':'var(--primary)')+'</td></tr>';
 if(!open)return;
 var cg={};M.items.forEach(function(it){var t=it.type||'';(cg[t]=cg[t]||{items:[],exp:0,inc:0}).items.push(it);if(it.direction==='income')cg[t].inc+=it.amount;else cg[t].exp+=it.amount;});
 var cmax=Math.max.apply(null,Object.keys(cg).map(function(t){return cg[t].exp;}).concat([0]));
 Object.keys(cg).sort(function(a,b){return cg[b].exp-cg[a].exp||cg[b].inc-cg[a].inc;}).forEach(function(t){var g=cg[t],ck=k+'|'+t,co=!!OP[ck];
  mh+='<tr style="cursor:pointer;background:var(--bg3,rgba(0,0,0,.02))" onclick="window._rsOpen[\''+ck.replace(/'/g,"\\'")+'\']='+(!co)+';renderRecurringSummary()">'+
   '<td style="'+TD+';padding-left:28px"><span style="display:inline-block;width:12px;color:var(--text3);font-size:9px">'+(co?'▼':'▶')+'</span>'+(typeof typeIcon==='function'?typeIcon(t)+' ':'')+esc(typeName(t)||'(ไม่มีหมวด)')+'</td>'+
   '<td style="'+TD+';text-align:right;color:var(--text3)">'+g.items.length+'</td>'+
   '<td style="'+TD+';text-align:right;font-family:var(--mono);color:var(--success)">'+(g.inc?'+฿'+fmt(g.inc):'–')+'</td>'+
   '<td style="'+TD+';text-align:right;font-family:var(--mono)">'+(g.exp?'฿'+fmt(g.exp):'–')+'</td>'+
   '<td style="'+TD+'">'+BAR(g.exp,cmax,'var(--text3)')+'</td></tr>';
  if(!co)return;
  g.items.sort(function(a,b){return b.amount-a.amount}).forEach(function(it){var inc=it.direction==='income';
   mh+='<tr><td style="'+TD+';padding-left:52px;color:var(--text2)">'+esc(it.name)+' <span style="font-size:9px;color:var(--text3)">'+esc(it.freq)+'</span></td><td style="'+TD+'"></td>'+
    '<td style="'+TD+';text-align:right;font-family:var(--mono);color:var(--success)">'+(inc?'+฿'+fmt(it.amount):'')+'</td>'+
    '<td style="'+TD+';text-align:right;font-family:var(--mono);color:var(--text2)">'+(inc?'':'฿'+fmt(it.amount))+'</td><td style="'+TD+'"></td></tr>';});
 });
 if(!M.items.length)mh+='<tr><td colspan="5" style="'+TD+';padding-left:28px;color:var(--text3)">ไม่มีรายการ</td></tr>';
});
// Nov 28 2026: TOTAL row (whole year) at the bottom of the month table
mh+='<tr style="font-weight:700;background:var(--bg3)"><td style="'+TD+'">TOTAL</td>'+
 '<td style="'+TD+';text-align:right;color:var(--text3)">'+_months.reduce(function(t,M){return t+M.items.length;},0)+'</td>'+
 '<td style="'+TD+';text-align:right;font-family:var(--mono);color:var(--success)">'+(_sumInc?'+฿'+fmt(_sumInc):'–')+'</td>'+
 '<td style="'+TD+';text-align:right;font-family:var(--mono)">฿'+fmt(_sumExp)+'</td><td style="'+TD+'"></td></tr>';
mh+='</tbody></table>';
document.getElementById('recurring-groups').innerHTML=mh;
return}

var allItems=[];
D.monthly.forEach(function(m){allItems.push({name:m.name,type:m.type,card:m.card,amount:m.amount,freq:'Monthly',annual:m.amount*12,direction:m.direction||'expense'})});
D.yearly.forEach(function(y){allItems.push({name:y.name,type:y.type,card:y.card,amount:y.amount,freq:'Yearly',annual:y.amount,direction:y.direction||'expense'})});

var groups={};
allItems.forEach(function(it){
var key=groupBy==='type'?it.type:groupBy==='card'?it.card:it.freq;
if(!groups[key])groups[key]={items:[],total:0};
groups[key].items.push(it);groups[key].total+=it.annual});

var gKeys=Object.keys(groups).sort();
var h='';
gKeys.forEach(function(gk,gi){var g=groups[gk];
var _gkLabel=(groupBy==='type'&&typeof typeName==='function')?typeName(gk):((groupBy==='card'&&typeof cardDisplayName==='function')?cardDisplayName(gk):gk);
h+='<div class="acc-header" onclick="this.querySelector(\'.arr\').classList.toggle(\'open\');this.nextElementSibling.classList.toggle(\'open\')">'+
'<span class="arr">\u25b6</span><span style="flex:1;font-weight:600;font-size:12px">'+esc(_gkLabel)+'</span>'+
'<span style="font-size:10px;color:var(--text3)">'+g.items.length+' items</span>'+
'<span style="font-size:9px;color:var(--text3);margin-right:8px">'+(annualIncome>0?(g.total/annualIncome*100).toFixed(1)+'%':'')+'</span>'+
'<span style="font-family:var(--mono);font-size:10px;color:var(--text3);min-width:90px;text-align:right;margin-right:8px">\u0e3f'+fmt(g.total/12)+'/mo</span>'+
'<span style="font-family:var(--mono);font-size:11px;font-weight:600;min-width:90px;text-align:right">\u0e3f'+fmt(g.total)+'/yr</span></div>'+
'<div class="acc-body">';
g.items.sort(function(a,b){return b.annual-a.annual}).forEach(function(it){
var dirBadge=it.direction==='income'?'<span style="font-size:8px;padding:1px 4px;border-radius:6px;background:var(--success);color:#fff;margin-right:4px">Income</span>':'';
h+='<div class="day-row" style="padding-left:32px">'+dirBadge+'<span class="day-name" style="font-size:11px">'+esc(it.name)+'</span>'+
'<span style="font-size:9px;color:var(--text3);margin:0 6px">'+esc(it.freq)+'</span>'+
'<span class="day-amt" style="font-size:10px">\u0e3f'+fmt(it.amount)+(it.freq==='Monthly'?'/mo':'/yr')+'</span>'+
'<span style="font-size:9px;color:var(--text3);min-width:35px;text-align:right;margin-right:4px">'+(annualIncome>0?(it.annual/annualIncome*100).toFixed(1)+'%':'')+'</span>'+
'<span class="day-bal" style="font-size:10px;min-width:80px">\u0e3f'+fmt(it.annual)+'/yr</span></div>'});
h+='</div>'});
document.getElementById('recurring-groups').innerHTML=h}


var sortState={monthly:{col:null,asc:true},yearly:{col:null,asc:true},payroll:{col:null,asc:true}};

function sortTable(table,col){
var st=sortState[table];
if(st.col===col)st.asc=!st.asc;else{st.col=col;st.asc=true}
var arr=table==='monthly'?D.monthly:table==='yearly'?D.yearly:D.payroll;
arr.sort(function(a,b){var va,vb;
if(table==='yearly'&&(col==='billing_day'||col==='month')){va=(a.month||0)*100+(a.billing_day||0);vb=(b.month||0)*100+(b.billing_day||0);return st.asc?va-vb:vb-va}
var _sv=function(r){var v=r[col];if(col==='type')return (typeof typeName==='function'?typeName(v):v)||'';if(col==='card')return (v==='Cash/Direct'||!v)?'Cash/Direct':((typeof cardDisplayName==='function'&&cardDisplayName(v))||v);if(col==='auto_pay')return v?1:0;if(col==='status')return v||'Active';if(col==='direction')return v||'expense';if(col==='account')return _acctLbl(v);return v;};
va=_sv(a);vb=_sv(b);
if(typeof va==='number'&&typeof vb==='number')return st.asc?va-vb:vb-va;
va=String(va||'').toLowerCase();vb=String(vb||'').toLowerCase();
return st.asc?va.localeCompare(vb):vb.localeCompare(va)});
if(table==='monthly'){renderMonthly();filterMonthly()}
else if(table==='yearly'){renderYearly();filterYearly()}
else renderPayroll()}


function sHdr(table,col,label){
var st=sortState[table];
var arrow=st.col===col?(st.asc?' \u25b2':' \u25bc'):'';
return '<th style="cursor:pointer" onclick="readAll();sortTable(\''+table+'\',\''+col+'\')" '+(col==='amount'||col==='billing_day'||col==='inst_periods'||col==='month'?'class="r"':'')+'>'+label+arrow+'</th>'}



function populateFilters(){
var tOpts=sTypes().map(function(t){var _id=(t&&typeof t==='object')?t.id:t,_nm=(t&&typeof t==='object')?t.name:t;return '<option value="'+esc(_id)+'">'+esc(_nm)+'</option>'}).join('');
var cOpts2=sCards().map(function(c){return '<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>'}).join('');
['flt-m-type','flt-y-type','flt-i-type'].forEach(function(id){var el=document.getElementById(id);if(el){var v=el.value;el.innerHTML='<option value="">All Types</option>'+tOpts;el.value=v;if(el.value!==v)el.value='';}});
['flt-m-card','flt-y-card','flt-i-card'].forEach(function(id){var el=document.getElementById(id);if(el){var v=el.value;el.innerHTML='<option value="">All Cards</option><option value="Cash/Direct">Cash/Direct</option>'+cOpts2;el.value=v;if(el.value!==v)el.value='';}});
['flt-m-status','flt-y-status'].forEach(function(id){var el=document.getElementById(id);if(el){var v=el.value;el.innerHTML='<option value="">All Status</option><option>Active</option><option>Hold</option><option>Cancelled</option>';el.value=v;}});
var sOpts=STATUSES.map(function(s){return '<option>'+s+'</option>'}).join('');
var el=document.getElementById('flt-i-status');if(el){var v=el.value;el.innerHTML='<option value="">All Status</option>'+sOpts;el.value=v}
var el2=document.getElementById('flt-i-source');if(el2){var v=el2.value;el2.innerHTML='<option value="">All Sources</option><option>Manual</option><option>Yearly</option>';el2.value=v}
var el3=document.getElementById('flt-i-owner');if(el3){var v=el3.value;el3.innerHTML='<option value="">All Owners</option>'+(D.owners||[]).slice().map(function(o){return '<option value="'+o.id+'">'+esc(o.name)+'</option>'}).join('');el3.value=v}}


function filterMonthly(){var ft=document.getElementById('flt-m-type').value,fc=document.getElementById('flt-m-card').value;
document.querySelectorAll('#monthly-body tr').forEach(function(tr){
var mi=tr.getAttribute('data-mrow');if(mi===null){tr.style.display='';return}
mi=+mi;if(!D.monthly[mi]){tr.style.display='';return}
var show=true;var _r=D.monthly[mi];var _tid=(typeof typeId==='function')?typeId(_r.type):_r.type;if(ft&&_tid!==ft&&_r.type!==ft)show=false;var _cid=(_r.card==='Cash/Direct'||!_r.card)?'Cash/Direct':((typeof window.cardResolve==='function'&&(window.cardResolve(_r.card)||{}).id)||_r.card);if(fc&&_cid!==fc&&_r.card!==fc)show=false;var _fs=(document.getElementById('flt-m-status')||{}).value||'';if(_fs&&(_r.status||'Active')!==_fs)show=false;
var isDetail=tr.classList.contains('m-detail');
// main row shows when filter passes; detail row shows only when filter passes AND it is expanded
tr.style.display=(show&&(!isDetail||_mExpanded[mi]))?'':'none';})}


function filterYearly(){var ft=document.getElementById('flt-y-type').value,fm=document.getElementById('flt-y-mode').value,fc=document.getElementById('flt-y-card').value;
document.querySelectorAll('#yearly-body tr').forEach(function(tr){
var yi=tr.getAttribute('data-yrow');if(yi===null){tr.style.display='';return}
yi=+yi;if(!D.yearly[yi]){tr.style.display='';return}
var show=true;var _r=D.yearly[yi];var _tid=(typeof typeId==='function')?typeId(_r.type):_r.type;if(ft&&_tid!==ft&&_r.type!==ft)show=false;if(fm&&D.yearly[yi].pay_mode!==fm)show=false;var _cid=(_r.card==='Cash/Direct'||!_r.card)?'Cash/Direct':((typeof window.cardResolve==='function'&&(window.cardResolve(_r.card)||{}).id)||_r.card);if(fc&&_cid!==fc&&_r.card!==fc)show=false;var _fs=(document.getElementById('flt-y-status')||{}).value||'';if(_fs&&(_r.status||'Active')!==_fs)show=false;
var isDetail=tr.classList.contains('y-detail');
tr.style.display=(show&&(!isDetail||_yExpanded[yi]))?'':'none';})}


function filterInst(){var ft=document.getElementById('flt-i-type').value,fc=document.getElementById('flt-i-card').value,
fs=document.getElementById('flt-i-status').value,fsr=document.getElementById('flt-i-source').value,fo=document.getElementById('flt-i-owner').value;
var all=allInstallments();
document.querySelectorAll('#inst-body tr').forEach(function(tr){
var idx=parseInt(tr.dataset.idx);if(isNaN(idx)||!all[idx]){tr.style.display='';return}var it=all[idx];var show=true;
if(ft&&it.type!==ft)show=false;if(fc&&it.card!==fc)show=false;
if(fs&&it.status!==fs)show=false;if(fsr&&it.source!==fsr)show=false;if(fo&&it.own_by!==fo)show=false;
tr.style.display=show?'':'none';
if(!show){var cb=tr.querySelector('.inst-chk');if(cb)cb.checked=false}});
var sa=document.getElementById('inst-select-all');if(sa)sa.checked=false;
updateInstBulkActions()}

var HELP_LANG='en';
var HELP_DATA={
en:{
title:'Help & Reference',
sso_title:'Thai Social Security (SSO) — Contribution Rules',
legal:'<strong>Legal Basis:</strong> Social Security Act B.E. 2533 (1990), Section 33<br><strong>Governing Body:</strong> Social Security Office (SSO), Ministry of Labour<br><strong>Applies to:</strong> All private-sector employees aged 15\u201360, including foreign workers with work permits',
rate_title:'Contribution Rate',
rate_tbl:'<tr><td>Employee</td><td class="r" style="font-family:var(--mono)">5%</td><td>Deducted from salary each month</td></tr><tr><td>Employer</td><td class="r" style="font-family:var(--mono)">5%</td><td>Matching contribution, paid separately</td></tr><tr><td>Government</td><td class="r" style="font-family:var(--mono)">2.75%</td><td>Paid by the state</td></tr>',
rate_hdr:'<tr><th>Party</th><th class="r">Rate</th><th>Notes</th></tr>',
ceil_title:'Wage Ceiling (Multi-Year Reform)',
ceil_hdr:'<tr><th>Phase</th><th>Period</th><th class="r">Wage Ceiling</th><th class="r">Max/party</th><th class="r">Total Max</th></tr>',
ceil_tbl:'<tr><td><span class="tag tag-finished">Old</span></td><td>Before 2026</td><td class="r" style="font-family:var(--mono)">\u0e3f15,000</td><td class="r" style="font-family:var(--mono)">\u0e3f750</td><td class="r" style="font-family:var(--mono)">\u0e3f1,500</td></tr><tr style="background:var(--success-bg)"><td><span class="tag tag-active">Phase 1</span></td><td>Jan 2026 \u2013 Dec 2028</td><td class="r" style="font-family:var(--mono)">\u0e3f17,500</td><td class="r" style="font-family:var(--mono)">\u0e3f875</td><td class="r" style="font-family:var(--mono)">\u0e3f1,750</td></tr><tr><td><span class="tag tag-planned">Phase 2</span></td><td>Jan 2029 \u2013 Dec 2031</td><td class="r" style="font-family:var(--mono)">\u0e3f20,000</td><td class="r" style="font-family:var(--mono)">\u0e3f1,000</td><td class="r" style="font-family:var(--mono)">\u0e3f2,000</td></tr><tr><td><span class="tag tag-planned">Phase 3</span></td><td>From Jan 2032</td><td class="r" style="font-family:var(--mono)">\u0e3f23,000</td><td class="r" style="font-family:var(--mono)">\u0e3f1,150</td><td class="r" style="font-family:var(--mono)">\u0e3f2,300</td></tr>',
ceil_note:'Minimum wage floor: \u0e3f1,650/month. Published in Royal Gazette: 12 Dec 2025.',
calc_title:'Calculation Formula',
calc_body:'<strong>Contribution Base</strong> = min(Monthly Salary, Wage Ceiling)<br><strong>Employee SSO</strong> = Contribution Base \u00d7 5%<br><strong>Cap Rule:</strong> If salary \u2265 \u0e3f17,500 \u2192 contribution = \u0e3f875 (max)<br><strong>Cap Rule:</strong> If salary &lt; \u0e3f1,650 \u2192 uses \u0e3f1,650 floor<br><br><strong>Examples (2026):</strong><br>Salary \u0e3f10,000 \u2192 10,000 \u00d7 5% = <strong>\u0e3f500</strong><br>Salary \u0e3f15,000 \u2192 15,000 \u00d7 5% = <strong>\u0e3f750</strong><br>Salary \u0e3f17,500 \u2192 17,500 \u00d7 5% = <strong>\u0e3f875</strong> (at ceiling)<br>Salary \u0e3f62,566 \u2192 17,500 \u00d7 5% = <strong>\u0e3f875</strong> (capped)',
setup_title:'How to Set Up in This App',
setup_body:'<ol style="padding-left:18px;margin-bottom:8px"><li>Go to <strong>Payroll</strong> tab</li><li>For <strong>Income items</strong>: check the <strong>SSO</strong> checkbox on items included in SSO wage base</li><li>For <strong>Social Security deduction</strong>: set Calc Mode to <strong>"% of SSO Base"</strong>, Rate = <strong>5%</strong>, Cap = <strong>\u0e3f875</strong></li><li>The app calculates: min(SSO Base \u00d7 5%, \u0e3f875) each month</li></ol><p style="font-size:10px;color:var(--text3)">Note: Bonus/OT may or may not be in SSO base. Consult HR.</p>',
benefit_title:'SSO Benefits (2026 rates)',
benefit_hdr:'<tr><th>Benefit</th><th class="r">Before 2026</th><th class="r">From Jan 2026</th></tr>',
benefit_tbl:'<tr><td>Sickness/Disability/Unemployment (mo.)</td><td class="r" style="font-family:var(--mono)">\u0e3f7,500</td><td class="r" style="font-family:var(--mono)">\u0e3f8,750</td></tr><tr><td>Maternity/Childbirth (per birth)</td><td class="r" style="font-family:var(--mono)">\u0e3f22,500</td><td class="r" style="font-family:var(--mono)">\u0e3f26,250</td></tr><tr><td>Death Lump-sum</td><td class="r" style="font-family:var(--mono)">\u0e3f90,000</td><td class="r" style="font-family:var(--mono)">\u0e3f105,000</td></tr><tr><td>Pension (15 yrs)</td><td class="r" style="font-family:var(--mono)">\u0e3f3,000/mo</td><td class="r" style="font-family:var(--mono)">\u0e3f3,500/mo</td></tr><tr><td>Pension (25+ yrs)</td><td class="r" style="font-family:var(--mono)">\u0e3f5,250/mo</td><td class="r" style="font-family:var(--mono)">\u0e3f6,125/mo</td></tr>',
compliance_title:'Key Compliance Points',
compliance:'<li>Contributions due by <strong>15th of the following month</strong></li><li>Late penalty: <strong>2% per month</strong> surcharge</li><li>Employee must be registered within <strong>30 days</strong> of start date</li><li>Coverage starts from <strong>first day of employment</strong></li><li>Foreign employees with work permits are <strong>not exempt</strong></li>',
tax_title:'Thai Personal Income Tax',
tax_rates:'<table class="tbl" style="margin-bottom:10px"><thead><tr><th>Net Taxable Income (THB)</th><th class="r">Rate</th><th class="r">Max Tax</th></tr></thead><tbody>'+
'<tr><td>0 - 150,000</td><td class="r">Exempt</td><td class="r">0</td></tr>'+
'<tr><td>150,001 - 300,000</td><td class="r">5%</td><td class="r">7,500</td></tr>'+
'<tr><td>300,001 - 500,000</td><td class="r">10%</td><td class="r">20,000</td></tr>'+
'<tr><td>500,001 - 750,000</td><td class="r">15%</td><td class="r">37,500</td></tr>'+
'<tr><td>750,001 - 1,000,000</td><td class="r">20%</td><td class="r">50,000</td></tr>'+
'<tr><td>1,000,001 - 2,000,000</td><td class="r">25%</td><td class="r">250,000</td></tr>'+
'<tr><td>2,000,001 - 5,000,000</td><td class="r">30%</td><td class="r">900,000</td></tr>'+
'<tr><td>5,000,001+</td><td class="r">35%</td><td class="r">-</td></tr></tbody></table>',
tax_formula:'<strong>Taxable Income</strong> = Assessable Income - Expenses (50%, max \u0e3f100K) - Exemptions<br><strong>Tax</strong> = Apply progressive rates to Taxable Income',
tax_exemptions_title:'Tax Exemptions & Deductions Reference',
tax_exemptions_detail:'<table class="tbl" style="margin-bottom:10px;font-size:10px"><thead><tr><th>Exemption</th><th class="r">Max (\u0e3f)</th><th>Details & Conditions</th></tr></thead><tbody>'+
'<tr><td><strong>Personal Allowance</strong></td><td class="r">60,000</td><td>Every taxpayer. No conditions.</td></tr>'+
'<tr><td><strong>Spouse Allowance</strong></td><td class="r">60,000</td><td>Spouse with no income or files jointly.</td></tr>'+
'<tr><td><strong>Child Allowance</strong></td><td class="r">30,000/child</td><td>Legitimate children. 2nd child born 2018+ gets \u0e3f60,000. Max unlimited children.</td></tr>'+
'<tr><td><strong>Parental Care</strong></td><td class="r">30,000/person</td><td>Parents aged 60+ with income under \u0e3f30,000/yr. Max 4 persons (yours + spouse\'s).</td></tr>'+
'<tr><td><strong>Disability Care</strong></td><td class="r">60,000</td><td>Caring for a disabled family member.</td></tr>'+
'<tr style="background:var(--bg3)"><td colspan="3"><strong>\u2014 Employment Deductions \u2014</strong></td></tr>'+
'<tr><td><strong>Expense Deduction</strong></td><td class="r">100,000</td><td>50% of employment income, max \u0e3f100,000. Auto-calculated.</td></tr>'+
'<tr style="background:var(--bg3)"><td colspan="3"><strong>\u2014 Insurance & Savings \u2014</strong></td></tr>'+
'<tr><td><strong>Life Insurance Premium</strong></td><td class="r">100,000</td><td>Premiums paid to Thai-licensed insurer. Policy must be 10+ years. Combined with health insurance max \u0e3f100,000.</td></tr>'+
'<tr><td><strong>Health Insurance</strong></td><td class="r">25,000</td><td>Self only. Combined with life insurance cannot exceed \u0e3f100,000 total.</td></tr>'+
'<tr><td><strong>Spouse Life Insurance</strong></td><td class="r">10,000</td><td>Premiums for spouse\'s life insurance if spouse has no income.</td></tr>'+
'<tr><td><strong>Parents\' Health Insurance</strong></td><td class="r">15,000</td><td>Per parent. Health insurance premiums for parents (yours or spouse\'s). Parent income under \u0e3f30,000/yr.</td></tr>'+
'<tr><td><strong>Social Security (SSO)</strong></td><td class="r">10,500</td><td>Section 33: 5% of wages, ceiling \u0e3f17,500 (2026\u20132028). Max \u0e3f875/month = \u0e3f10,500/year. Auto-calculated from payroll.</td></tr>'+
'<tr><td><strong>Provident Fund (PVD)</strong></td><td class="r">500,000</td><td>Employee contribution, max 15% of salary. Amount exceeding \u0e3f10,000 is deductible up to \u0e3f490,000.</td></tr>'+
'<tr style="background:var(--bg3)"><td colspan="3"><strong>\u2014 Investment Funds (combined max \u0e3f500,000) \u2014</strong></td></tr>'+
'<tr><td><strong>RMF (Retirement Mutual Fund)</strong></td><td class="r">500,000</td><td>Max 30% of assessable income. Must invest continuously until age 55. Combined with PVD, SSF, Thai ESG, PVD cannot exceed \u0e3f500,000.</td></tr>'+
'<tr><td><strong>SSF (Super Savings Fund)</strong></td><td class="r">200,000</td><td>Max 30% of assessable income, max \u0e3f200,000. Hold 10+ years. Combined with RMF, PVD, Thai ESG cannot exceed \u0e3f500,000.</td></tr>'+
'<tr><td><strong>Thai ESG Fund</strong></td><td class="r">300,000</td><td>Max 30% of assessable income, max \u0e3f300,000. Hold 8+ years (bought 2024\u20132026). Combined cap \u0e3f500,000 with RMF/SSF/PVD.</td></tr>'+
'<tr style="background:var(--bg3)"><td colspan="3"><strong>\u2014 Property & Donations \u2014</strong></td></tr>'+
'<tr><td><strong>Home Loan Interest</strong></td><td class="r">100,000</td><td>Interest on mortgage for self-occupied property. Lender must be Thai financial institution. <strong>Multiple borrowers:</strong> the \u0e3f100,000 cap is split equally among all co-borrowers — e.g., 2 co-borrowers = \u0e3f50,000 each; 3 co-borrowers = \u0e3f33,333 each. Multiple properties allowed but combined deduction still max \u0e3f100,000 per person.</td></tr>'+
'<tr><td><strong>First Home Buyer</strong></td><td class="r">200,000</td><td>House value up to \u0e3f5M. Deduct 20% over 5 years (\u0e3f200,000/yr). Specific scheme periods apply.</td></tr>'+
'<tr><td><strong>General Donation</strong></td><td class="r">10% of net</td><td>Donations to qualified charities, temples, hospitals. Max 10% of income after all other deductions.</td></tr>'+
'<tr><td><strong>Education Donation</strong></td><td class="r">2x amount</td><td>Donations to approved educational institutions. Deduct 2x actual amount, combined with general donation max 10%.</td></tr>'+
'<tr><td><strong>Political Party Donation</strong></td><td class="r">10,000</td><td>Donations to registered political parties.</td></tr>'+
'<tr style="background:var(--bg3)"><td colspan="3"><strong>\u2014 Stimulus Measures \u2014</strong></td></tr>'+
'<tr><td><strong>Shopping Stimulus (Easy E-Receipt)</strong></td><td class="r">50,000</td><td>Purchases with e-tax invoice/e-receipt during qualifying period. Varies by tax year.</td></tr>'+
'<tr><td><strong>Domestic Travel</strong></td><td class="r">15,000</td><td>Hotel accommodation in Thailand during qualifying period. Requires receipts.</td></tr>'+
'</tbody></table>'+
'<div style="font-size:9px;color:var(--text3);margin-top:4px"><strong>Note:</strong> Combined cap for RMF + SSF + Thai ESG + PVD = \u0e3f500,000. Life + Health insurance combined max \u0e3f100,000. Amounts and conditions based on Revenue Code and 2026 regulations. Always verify with the Revenue Department or a tax advisor.</div>',
sources_title:'Sources'
},
th:{
title:'\u0e04\u0e39\u0e48\u0e21\u0e37\u0e2d\u0e41\u0e25\u0e30\u0e02\u0e49\u0e2d\u0e21\u0e39\u0e25\u0e2d\u0e49\u0e32\u0e07\u0e2d\u0e34\u0e07',
sso_title:'\u0e1b\u0e23\u0e30\u0e01\u0e31\u0e19\u0e2a\u0e31\u0e07\u0e04\u0e21 (SSO) \u2014 \u0e2b\u0e25\u0e31\u0e01\u0e40\u0e01\u0e13\u0e11\u0e4c\u0e01\u0e32\u0e23\u0e04\u0e33\u0e19\u0e27\u0e13',
legal:'<strong>\u0e2b\u0e25\u0e31\u0e01\u0e01\u0e0e\u0e2b\u0e21\u0e32\u0e22:</strong> \u0e1e.\u0e23.\u0e1a.\u0e1b\u0e23\u0e30\u0e01\u0e31\u0e19\u0e2a\u0e31\u0e07\u0e04\u0e21 \u0e1e.\u0e28. 2533 \u0e21\u0e32\u0e15\u0e23\u0e32 33<br><strong>\u0e2b\u0e19\u0e48\u0e27\u0e22\u0e07\u0e32\u0e19:</strong> \u0e2a\u0e33\u0e19\u0e31\u0e01\u0e07\u0e32\u0e19\u0e1b\u0e23\u0e30\u0e01\u0e31\u0e19\u0e2a\u0e31\u0e07\u0e04\u0e21 (\u0e2a\u0e1b\u0e2a.) \u0e01\u0e23\u0e30\u0e17\u0e23\u0e27\u0e07\u0e41\u0e23\u0e07\u0e07\u0e32\u0e19<br><strong>\u0e1c\u0e39\u0e49\u0e1b\u0e23\u0e30\u0e01\u0e31\u0e19\u0e15\u0e19:</strong> \u0e25\u0e39\u0e01\u0e08\u0e49\u0e32\u0e07\u0e20\u0e32\u0e04\u0e40\u0e2d\u0e01\u0e0a\u0e19\u0e17\u0e38\u0e01\u0e04\u0e19 \u0e2d\u0e32\u0e22\u0e38 15\u201360 \u0e1b\u0e35 \u0e23\u0e27\u0e21\u0e16\u0e36\u0e07\u0e0a\u0e32\u0e27\u0e15\u0e48\u0e32\u0e07\u0e0a\u0e32\u0e15\u0e34\u0e17\u0e35\u0e48\u0e21\u0e35\u0e43\u0e1a\u0e2d\u0e19\u0e38\u0e0d\u0e32\u0e15\u0e17\u0e33\u0e07\u0e32\u0e19',
rate_title:'\u0e2d\u0e31\u0e15\u0e23\u0e32\u0e2a\u0e21\u0e17\u0e1a',
rate_hdr:'<tr><th>\u0e1d\u0e48\u0e32\u0e22</th><th class="r">\u0e2d\u0e31\u0e15\u0e23\u0e32</th><th>\u0e2b\u0e21\u0e32\u0e22\u0e40\u0e2b\u0e15\u0e38</th></tr>',
rate_tbl:'<tr><td>\u0e25\u0e39\u0e01\u0e08\u0e49\u0e32\u0e07</td><td class="r" style="font-family:var(--mono)">5%</td><td>\u0e2b\u0e31\u0e01\u0e08\u0e32\u0e01\u0e40\u0e07\u0e34\u0e19\u0e40\u0e14\u0e37\u0e2d\u0e19\u0e17\u0e38\u0e01\u0e40\u0e14\u0e37\u0e2d\u0e19</td></tr><tr><td>\u0e19\u0e32\u0e22\u0e08\u0e49\u0e32\u0e07</td><td class="r" style="font-family:var(--mono)">5%</td><td>\u0e2a\u0e21\u0e17\u0e1a\u0e2a\u0e21\u0e17\u0e1a \u0e08\u0e48\u0e32\u0e22\u0e41\u0e22\u0e01\u0e15\u0e48\u0e32\u0e07\u0e2b\u0e32\u0e01</td></tr><tr><td>\u0e23\u0e31\u0e10\u0e1a\u0e32\u0e25</td><td class="r" style="font-family:var(--mono)">2.75%</td><td>\u0e23\u0e31\u0e10\u0e1a\u0e32\u0e25\u0e08\u0e48\u0e32\u0e22</td></tr>',
ceil_title:'\u0e40\u0e1e\u0e14\u0e32\u0e19\u0e04\u0e48\u0e32\u0e08\u0e49\u0e32\u0e07 (\u0e1b\u0e23\u0e31\u0e1a\u0e2b\u0e25\u0e32\u0e22\u0e23\u0e30\u0e22\u0e30)',
ceil_hdr:'<tr><th>\u0e23\u0e30\u0e22\u0e30</th><th>\u0e0a\u0e48\u0e27\u0e07\u0e40\u0e27\u0e25\u0e32</th><th class="r">\u0e40\u0e1e\u0e14\u0e32\u0e19\u0e04\u0e48\u0e32\u0e08\u0e49\u0e32\u0e07</th><th class="r">\u0e2a\u0e39\u0e07\u0e2a\u0e38\u0e14/\u0e1d\u0e48\u0e32\u0e22</th><th class="r">\u0e23\u0e27\u0e21\u0e2a\u0e39\u0e07\u0e2a\u0e38\u0e14</th></tr>',
ceil_note:'\u0e04\u0e48\u0e32\u0e08\u0e49\u0e32\u0e07\u0e02\u0e31\u0e49\u0e19\u0e15\u0e48\u0e33: \u0e3f1,650/\u0e40\u0e14\u0e37\u0e2d\u0e19 \u0e1b\u0e23\u0e30\u0e01\u0e32\u0e28\u0e23\u0e32\u0e0a\u0e01\u0e34\u0e08\u0e08\u0e32\u0e19\u0e38\u0e40\u0e1a\u0e01\u0e29\u0e32: 12 \u0e18.\u0e04. 2568',
calc_title:'\u0e2a\u0e39\u0e15\u0e23\u0e04\u0e33\u0e19\u0e27\u0e13',
calc_body:'<strong>\u0e10\u0e32\u0e19\u0e2a\u0e21\u0e17\u0e1a</strong> = min(\u0e40\u0e07\u0e34\u0e19\u0e40\u0e14\u0e37\u0e2d\u0e19, \u0e40\u0e1e\u0e14\u0e32\u0e19\u0e04\u0e48\u0e32\u0e08\u0e49\u0e32\u0e07)<br><strong>\u0e40\u0e07\u0e34\u0e19\u0e2a\u0e21\u0e17\u0e1a\u0e25\u0e39\u0e01\u0e08\u0e49\u0e32\u0e07</strong> = \u0e10\u0e32\u0e19\u0e2a\u0e21\u0e17\u0e1a \u00d7 5%<br><br><strong>\u0e15\u0e31\u0e27\u0e2d\u0e22\u0e48\u0e32\u0e07 (2569):</strong><br>\u0e40\u0e07\u0e34\u0e19\u0e40\u0e14\u0e37\u0e2d\u0e19 \u0e3f10,000 \u2192 \u0e2a\u0e21\u0e17\u0e1a = <strong>\u0e3f500</strong><br>\u0e40\u0e07\u0e34\u0e19\u0e40\u0e14\u0e37\u0e2d\u0e19 \u0e3f17,500 \u2192 \u0e2a\u0e21\u0e17\u0e1a = <strong>\u0e3f875</strong> (\u0e40\u0e15\u0e47\u0e21\u0e40\u0e1e\u0e14\u0e32\u0e19)<br>\u0e40\u0e07\u0e34\u0e19\u0e40\u0e14\u0e37\u0e2d\u0e19 \u0e3f62,566 \u2192 \u0e2a\u0e21\u0e17\u0e1a = <strong>\u0e3f875</strong> (\u0e16\u0e39\u0e01\u0e08\u0e33\u0e01\u0e31\u0e14)',
setup_title:'\u0e27\u0e34\u0e18\u0e35\u0e15\u0e31\u0e49\u0e07\u0e04\u0e48\u0e32\u0e43\u0e19\u0e41\u0e2d\u0e1b',
setup_body:'<ol style="padding-left:18px"><li>\u0e44\u0e1b\u0e17\u0e35\u0e48\u0e41\u0e17\u0e47\u0e1a <strong>Payroll</strong></li><li>\u0e23\u0e32\u0e22\u0e01\u0e32\u0e23\u0e23\u0e32\u0e22\u0e44\u0e14\u0e49: \u0e15\u0e34\u0e01\u0e40\u0e04\u0e23\u0e37\u0e48\u0e2d\u0e07\u0e2b\u0e21\u0e32\u0e22 <strong>SSO</strong></li><li>\u0e23\u0e32\u0e22\u0e01\u0e32\u0e23\u0e2b\u0e31\u0e01: \u0e40\u0e25\u0e37\u0e2d\u0e01 <strong>"% of SSO Base"</strong>, \u0e2d\u0e31\u0e15\u0e23\u0e32 = <strong>5%</strong>, \u0e40\u0e1e\u0e14\u0e32\u0e19 = <strong>\u0e3f875</strong></li></ol>',
benefit_title:'\u0e2a\u0e34\u0e17\u0e18\u0e34\u0e1b\u0e23\u0e30\u0e42\u0e22\u0e0a\u0e19\u0e4c (\u0e2d\u0e31\u0e15\u0e23\u0e32\u0e1b\u0e35 2569)',
benefit_hdr:'<tr><th>\u0e2a\u0e34\u0e17\u0e18\u0e34\u0e1b\u0e23\u0e30\u0e42\u0e22\u0e0a\u0e19\u0e4c</th><th class="r">\u0e01\u0e48\u0e2d\u0e19 2569</th><th class="r">\u0e15\u0e31\u0e49\u0e07\u0e41\u0e15\u0e48 \u0e21.\u0e04. 2569</th></tr>',
compliance_title:'\u0e02\u0e49\u0e2d\u0e1b\u0e0f\u0e34\u0e1a\u0e31\u0e15\u0e34\u0e2a\u0e33\u0e04\u0e31\u0e0d',
compliance:'<li>\u0e19\u0e33\u0e2a\u0e48\u0e07\u0e20\u0e32\u0e22\u0e43\u0e19<strong>\u0e27\u0e31\u0e19\u0e17\u0e35\u0e48 15 \u0e02\u0e2d\u0e07\u0e40\u0e14\u0e37\u0e2d\u0e19\u0e16\u0e31\u0e14\u0e44\u0e1b</strong></li><li>\u0e04\u0e48\u0e32\u0e1b\u0e23\u0e31\u0e1a\u0e25\u0e48\u0e32\u0e0a\u0e49\u0e32: <strong>2% \u0e15\u0e48\u0e2d\u0e40\u0e14\u0e37\u0e2d\u0e19</strong></li><li>\u0e02\u0e36\u0e49\u0e19\u0e17\u0e30\u0e40\u0e1a\u0e35\u0e22\u0e19\u0e20\u0e32\u0e22\u0e43\u0e19 <strong>30 \u0e27\u0e31\u0e19</strong></li><li>\u0e04\u0e38\u0e49\u0e21\u0e04\u0e23\u0e2d\u0e07\u0e40\u0e23\u0e34\u0e48\u0e21<strong>\u0e15\u0e31\u0e49\u0e07\u0e41\u0e15\u0e48\u0e27\u0e31\u0e19\u0e41\u0e23\u0e01\u0e17\u0e35\u0e48\u0e17\u0e33\u0e07\u0e32\u0e19</strong></li>',
sources_title:'\u0e41\u0e2b\u0e25\u0e48\u0e07\u0e02\u0e49\u0e2d\u0e21\u0e39\u0e25',
tax_title:'\u0e20\u0e32\u0e29\u0e35\u0e40\u0e07\u0e34\u0e19\u0e44\u0e14\u0e49\u0e1a\u0e38\u0e04\u0e04\u0e25\u0e18\u0e23\u0e23\u0e21\u0e14\u0e32',
tax_rates:'<table class="tbl" style="margin-bottom:10px"><thead><tr><th>\u0e40\u0e07\u0e34\u0e19\u0e44\u0e14\u0e49\u0e2a\u0e38\u0e17\u0e18\u0e34 (\u0e1a\u0e32\u0e17)</th><th class="r">\u0e2d\u0e31\u0e15\u0e23\u0e32</th><th class="r">\u0e20\u0e32\u0e29\u0e35\u0e2a\u0e39\u0e07\u0e2a\u0e38\u0e14</th></tr></thead><tbody>'+
'<tr><td>0 - 150,000</td><td class="r">\u0e22\u0e01\u0e40\u0e27\u0e49\u0e19</td><td class="r">0</td></tr>'+
'<tr><td>150,001 - 300,000</td><td class="r">5%</td><td class="r">7,500</td></tr>'+
'<tr><td>300,001 - 500,000</td><td class="r">10%</td><td class="r">20,000</td></tr>'+
'<tr><td>500,001 - 750,000</td><td class="r">15%</td><td class="r">37,500</td></tr>'+
'<tr><td>750,001 - 1,000,000</td><td class="r">20%</td><td class="r">50,000</td></tr>'+
'<tr><td>1,000,001 - 2,000,000</td><td class="r">25%</td><td class="r">250,000</td></tr>'+
'<tr><td>2,000,001 - 5,000,000</td><td class="r">30%</td><td class="r">900,000</td></tr>'+
'<tr><td>5,000,001+</td><td class="r">35%</td><td class="r">-</td></tr></tbody></table>',
tax_formula:'<strong>\u0e40\u0e07\u0e34\u0e19\u0e44\u0e14\u0e49\u0e2a\u0e38\u0e17\u0e18\u0e34</strong> = \u0e40\u0e07\u0e34\u0e19\u0e44\u0e14\u0e49\u0e1e\u0e36\u0e07\u0e1b\u0e23\u0e30\u0e40\u0e21\u0e34\u0e19 - \u0e04\u0e48\u0e32\u0e43\u0e0a\u0e49\u0e08\u0e48\u0e32\u0e22 (50% \u0e2a\u0e39\u0e07\u0e2a\u0e38\u0e14 \u0e3f100,000) - \u0e04\u0e48\u0e32\u0e25\u0e14\u0e2b\u0e22\u0e48\u0e2d\u0e19<br><strong>\u0e20\u0e32\u0e29\u0e35</strong> = \u0e04\u0e33\u0e19\u0e27\u0e13\u0e15\u0e32\u0e21\u0e2d\u0e31\u0e15\u0e23\u0e32\u0e01\u0e49\u0e32\u0e27\u0e2b\u0e19\u0e49\u0e32',
tax_exemptions_title:'\u0e23\u0e32\u0e22\u0e01\u0e32\u0e23\u0e25\u0e14\u0e2b\u0e22\u0e48\u0e2d\u0e19\u0e41\u0e25\u0e30\u0e22\u0e01\u0e40\u0e27\u0e49\u0e19\u0e20\u0e32\u0e29\u0e35',
tax_exemptions_detail:'<table class="tbl" style="margin-bottom:10px;font-size:10px"><thead><tr><th>\u0e23\u0e32\u0e22\u0e01\u0e32\u0e23\u0e25\u0e14\u0e2b\u0e22\u0e48\u0e2d\u0e19</th><th class="r">\u0e2a\u0e39\u0e07\u0e2a\u0e38\u0e14 (\u0e3f)</th><th>\u0e23\u0e32\u0e22\u0e25\u0e30\u0e40\u0e2d\u0e35\u0e22\u0e14\u0e41\u0e25\u0e30\u0e40\u0e07\u0e37\u0e48\u0e2d\u0e19\u0e44\u0e02</th></tr></thead><tbody>'+
'<tr><td><strong>\u0e04\u0e48\u0e32\u0e25\u0e14\u0e2b\u0e22\u0e48\u0e2d\u0e19\u0e2a\u0e48\u0e27\u0e19\u0e15\u0e31\u0e27</strong></td><td class="r">60,000</td><td>\u0e1c\u0e39\u0e49\u0e40\u0e2a\u0e35\u0e22\u0e20\u0e32\u0e29\u0e35\u0e17\u0e38\u0e01\u0e04\u0e19 \u0e44\u0e21\u0e48\u0e21\u0e35\u0e40\u0e07\u0e37\u0e48\u0e2d\u0e19\u0e44\u0e02</td></tr>'+
'<tr><td><strong>\u0e04\u0e48\u0e32\u0e25\u0e14\u0e2b\u0e22\u0e48\u0e2d\u0e19\u0e04\u0e39\u0e48\u0e2a\u0e21\u0e23\u0e2a</strong></td><td class="r">60,000</td><td>\u0e04\u0e39\u0e48\u0e2a\u0e21\u0e23\u0e2a\u0e44\u0e21\u0e48\u0e21\u0e35\u0e40\u0e07\u0e34\u0e19\u0e44\u0e14\u0e49 \u0e2b\u0e23\u0e37\u0e2d\u0e22\u0e37\u0e48\u0e19\u0e20\u0e32\u0e29\u0e35\u0e23\u0e48\u0e27\u0e21\u0e01\u0e31\u0e19</td></tr>'+
'<tr><td><strong>\u0e04\u0e48\u0e32\u0e25\u0e14\u0e2b\u0e22\u0e48\u0e2d\u0e19\u0e1a\u0e38\u0e15\u0e23</strong></td><td class="r">30,000/\u0e04\u0e19</td><td>\u0e1a\u0e38\u0e15\u0e23\u0e0a\u0e2d\u0e1a\u0e14\u0e49\u0e27\u0e22\u0e01\u0e0e\u0e2b\u0e21\u0e32\u0e22 \u0e1a\u0e38\u0e15\u0e23\u0e04\u0e19\u0e17\u0e35\u0e48 2 \u0e40\u0e01\u0e34\u0e14\u0e1b\u0e35 2561+ \u0e44\u0e14\u0e49 \u0e3f60,000</td></tr>'+
'<tr><td><strong>\u0e40\u0e25\u0e35\u0e49\u0e22\u0e07\u0e14\u0e39\u0e1a\u0e34\u0e14\u0e32\u0e21\u0e32\u0e23\u0e14\u0e32</strong></td><td class="r">30,000/\u0e04\u0e19</td><td>\u0e1a\u0e34\u0e14\u0e32\u0e21\u0e32\u0e23\u0e14\u0e32\u0e2d\u0e32\u0e22\u0e38 60+ \u0e21\u0e35\u0e23\u0e32\u0e22\u0e44\u0e14\u0e49\u0e44\u0e21\u0e48\u0e40\u0e01\u0e34\u0e19 \u0e3f30,000/\u0e1b\u0e35 \u0e2a\u0e39\u0e07\u0e2a\u0e38\u0e14 4 \u0e04\u0e19</td></tr>'+
'<tr><td><strong>\u0e40\u0e25\u0e35\u0e49\u0e22\u0e07\u0e14\u0e39\u0e04\u0e19\u0e1e\u0e34\u0e01\u0e32\u0e23</strong></td><td class="r">60,000</td><td>\u0e14\u0e39\u0e41\u0e25\u0e2a\u0e21\u0e32\u0e0a\u0e34\u0e01\u0e04\u0e23\u0e2d\u0e1a\u0e04\u0e23\u0e31\u0e27\u0e1c\u0e39\u0e49\u0e1e\u0e34\u0e01\u0e32\u0e23</td></tr>'+
'<tr style="background:var(--bg3)"><td colspan="3"><strong>\u2014 \u0e04\u0e48\u0e32\u0e43\u0e0a\u0e49\u0e08\u0e48\u0e32\u0e22\u0e40\u0e1e\u0e37\u0e48\u0e2d\u0e01\u0e32\u0e23\u0e17\u0e33\u0e07\u0e32\u0e19 \u2014</strong></td></tr>'+
'<tr><td><strong>\u0e2b\u0e31\u0e01\u0e04\u0e48\u0e32\u0e43\u0e0a\u0e49\u0e08\u0e48\u0e32\u0e22</strong></td><td class="r">100,000</td><td>50% \u0e02\u0e2d\u0e07\u0e40\u0e07\u0e34\u0e19\u0e44\u0e14\u0e49\u0e08\u0e32\u0e01\u0e01\u0e32\u0e23\u0e08\u0e49\u0e32\u0e07\u0e07\u0e32\u0e19 \u0e2a\u0e39\u0e07\u0e2a\u0e38\u0e14 \u0e3f100,000 \u0e04\u0e33\u0e19\u0e27\u0e13\u0e2d\u0e31\u0e15\u0e42\u0e19\u0e21\u0e31\u0e15\u0e34</td></tr>'+
'<tr style="background:var(--bg3)"><td colspan="3"><strong>\u2014 \u0e1b\u0e23\u0e30\u0e01\u0e31\u0e19 & \u0e2d\u0e2d\u0e21\u0e17\u0e23\u0e31\u0e1e\u0e22\u0e4c \u2014</strong></td></tr>'+
'<tr><td><strong>\u0e40\u0e1a\u0e35\u0e49\u0e22\u0e1b\u0e23\u0e30\u0e01\u0e31\u0e19\u0e0a\u0e35\u0e27\u0e34\u0e15</strong></td><td class="r">100,000</td><td>\u0e01\u0e23\u0e21\u0e18\u0e23\u0e23\u0e21\u0e4c 10 \u0e1b\u0e35\u0e02\u0e36\u0e49\u0e19\u0e44\u0e1b \u0e01\u0e31\u0e1a\u0e1a\u0e23\u0e34\u0e29\u0e31\u0e17\u0e1b\u0e23\u0e30\u0e01\u0e31\u0e19\u0e43\u0e19\u0e44\u0e17\u0e22 \u0e23\u0e27\u0e21\u0e1b\u0e23\u0e30\u0e01\u0e31\u0e19\u0e2a\u0e38\u0e02\u0e20\u0e32\u0e1e\u0e44\u0e21\u0e48\u0e40\u0e01\u0e34\u0e19 \u0e3f100,000</td></tr>'+
'<tr><td><strong>\u0e1b\u0e23\u0e30\u0e01\u0e31\u0e19\u0e2a\u0e38\u0e02\u0e20\u0e32\u0e1e</strong></td><td class="r">25,000</td><td>\u0e02\u0e2d\u0e07\u0e15\u0e19\u0e40\u0e2d\u0e07 \u0e23\u0e27\u0e21\u0e01\u0e31\u0e1a\u0e1b\u0e23\u0e30\u0e01\u0e31\u0e19\u0e0a\u0e35\u0e27\u0e34\u0e15\u0e44\u0e21\u0e48\u0e40\u0e01\u0e34\u0e19 \u0e3f100,000</td></tr>'+
'<tr><td><strong>\u0e1b\u0e23\u0e30\u0e01\u0e31\u0e19\u0e2a\u0e31\u0e07\u0e04\u0e21 (\u0e2a\u0e1b\u0e2a.)</strong></td><td class="r">10,500</td><td>\u0e21.33: 5% \u0e02\u0e2d\u0e07\u0e04\u0e48\u0e32\u0e08\u0e49\u0e32\u0e07 \u0e40\u0e1e\u0e14\u0e32\u0e19 \u0e3f17,500 (2569-2571) \u0e2a\u0e39\u0e07\u0e2a\u0e38\u0e14 \u0e3f875/\u0e40\u0e14\u0e37\u0e2d\u0e19</td></tr>'+
'<tr><td><strong>\u0e01\u0e2d\u0e07\u0e17\u0e38\u0e19\u0e2a\u0e33\u0e23\u0e2d\u0e07\u0e40\u0e25\u0e35\u0e49\u0e22\u0e07\u0e0a\u0e35\u0e1e (PVD)</strong></td><td class="r">500,000</td><td>\u0e2a\u0e48\u0e27\u0e19\u0e17\u0e35\u0e48\u0e40\u0e01\u0e34\u0e19 \u0e3f10,000 \u0e25\u0e14\u0e2b\u0e22\u0e48\u0e2d\u0e19\u0e44\u0e14\u0e49\u0e16\u0e36\u0e07 \u0e3f490,000 \u0e2a\u0e39\u0e07\u0e2a\u0e38\u0e14 15% \u0e02\u0e2d\u0e07\u0e40\u0e07\u0e34\u0e19\u0e40\u0e14\u0e37\u0e2d\u0e19</td></tr>'+
'<tr style="background:var(--bg3)"><td colspan="3"><strong>\u2014 \u0e01\u0e2d\u0e07\u0e17\u0e38\u0e19\u0e23\u0e27\u0e21 (\u0e23\u0e27\u0e21\u0e01\u0e31\u0e19\u0e44\u0e21\u0e48\u0e40\u0e01\u0e34\u0e19 \u0e3f500,000) \u2014</strong></td></tr>'+
'<tr><td><strong>RMF (\u0e01\u0e2d\u0e07\u0e17\u0e38\u0e19\u0e23\u0e27\u0e21\u0e40\u0e1e\u0e37\u0e48\u0e2d\u0e01\u0e32\u0e23\u0e40\u0e25\u0e35\u0e49\u0e22\u0e07\u0e0a\u0e35\u0e1e)</strong></td><td class="r">500,000</td><td>\u0e2a\u0e39\u0e07\u0e2a\u0e38\u0e14 30% \u0e02\u0e2d\u0e07\u0e40\u0e07\u0e34\u0e19\u0e44\u0e14\u0e49 \u0e15\u0e49\u0e2d\u0e07\u0e25\u0e07\u0e17\u0e38\u0e19\u0e15\u0e48\u0e2d\u0e40\u0e19\u0e37\u0e48\u0e2d\u0e07\u0e16\u0e36\u0e07\u0e2d\u0e32\u0e22\u0e38 55</td></tr>'+
'<tr><td><strong>SSF (\u0e01\u0e2d\u0e07\u0e17\u0e38\u0e19\u0e23\u0e27\u0e21\u0e40\u0e1e\u0e37\u0e48\u0e2d\u0e01\u0e32\u0e23\u0e2d\u0e2d\u0e21)</strong></td><td class="r">200,000</td><td>\u0e2a\u0e39\u0e07\u0e2a\u0e38\u0e14 30% \u0e02\u0e2d\u0e07\u0e40\u0e07\u0e34\u0e19\u0e44\u0e14\u0e49 \u0e16\u0e37\u0e2d\u0e04\u0e23\u0e2d\u0e07\u0e02\u0e31\u0e49\u0e19\u0e15\u0e48\u0e33 10 \u0e1b\u0e35</td></tr>'+
'<tr><td><strong>Thai ESG</strong></td><td class="r">300,000</td><td>\u0e2a\u0e39\u0e07\u0e2a\u0e38\u0e14 30% \u0e02\u0e2d\u0e07\u0e40\u0e07\u0e34\u0e19\u0e44\u0e14\u0e49 \u0e16\u0e37\u0e2d\u0e04\u0e23\u0e2d\u0e07\u0e02\u0e31\u0e49\u0e19\u0e15\u0e48\u0e33 8 \u0e1b\u0e35 (2567-2569)</td></tr>'+
'<tr style="background:var(--bg3)"><td colspan="3"><strong>\u2014 \u0e17\u0e23\u0e31\u0e1e\u0e22\u0e4c\u0e2a\u0e34\u0e19 & \u0e40\u0e07\u0e34\u0e19\u0e1a\u0e23\u0e34\u0e08\u0e32\u0e04 \u2014</strong></td></tr>'+
'<tr><td><strong>\u0e14\u0e2d\u0e01\u0e40\u0e1a\u0e35\u0e49\u0e22\u0e40\u0e07\u0e34\u0e19\u0e01\u0e39\u0e49\u0e17\u0e35\u0e48\u0e2d\u0e22\u0e39\u0e48\u0e2d\u0e32\u0e28\u0e31\u0e22</strong></td><td class="r">100,000</td><td>\u0e14\u0e2d\u0e01\u0e40\u0e1a\u0e35\u0e49\u0e22\u0e08\u0e32\u0e01\u0e2a\u0e34\u0e19\u0e40\u0e0a\u0e37\u0e48\u0e2d\u0e17\u0e35\u0e48\u0e2d\u0e22\u0e39\u0e48\u0e2d\u0e32\u0e28\u0e31\u0e22\u0e17\u0e35\u0e48\u0e43\u0e0a\u0e49\u0e2d\u0e22\u0e39\u0e48\u0e08\u0e23\u0e34\u0e07 \u0e1c\u0e39\u0e49\u0e43\u0e2b\u0e49\u0e01\u0e39\u0e49\u0e15\u0e49\u0e2d\u0e07\u0e40\u0e1b\u0e47\u0e19\u0e2a\u0e16\u0e32\u0e1a\u0e31\u0e19\u0e01\u0e32\u0e23\u0e40\u0e07\u0e34\u0e19\u0e43\u0e19\u0e44\u0e17\u0e22 <strong>\u0e01\u0e23\u0e13\u0e35\u0e01\u0e39\u0e49\u0e23\u0e48\u0e27\u0e21:</strong> \u0e27\u0e07\u0e40\u0e07\u0e34\u0e19 \u0e3f100,000 \u0e2b\u0e32\u0e23\u0e40\u0e17\u0e48\u0e32\u0e46 \u0e01\u0e31\u0e19\u0e15\u0e32\u0e21\u0e08\u0e33\u0e19\u0e27\u0e19\u0e1c\u0e39\u0e49\u0e01\u0e39\u0e49 \u0e40\u0e0a\u0e48\u0e19 \u0e01\u0e39\u0e49\u0e23\u0e48\u0e27\u0e21 2 \u0e04\u0e19 = \u0e04\u0e19\u0e25\u0e30 \u0e3f50,000, \u0e01\u0e39\u0e49\u0e23\u0e48\u0e27\u0e21 3 \u0e04\u0e19 = \u0e04\u0e19\u0e25\u0e30 \u0e3f33,333 \u0e01\u0e39\u0e49\u0e2b\u0e25\u0e32\u0e22\u0e2b\u0e25\u0e31\u0e07\u0e44\u0e14\u0e49\u0e41\u0e15\u0e48\u0e23\u0e27\u0e21\u0e01\u0e31\u0e19\u0e44\u0e21\u0e48\u0e40\u0e01\u0e34\u0e19 \u0e3f100,000 \u0e15\u0e48\u0e2d\u0e04\u0e19</td></tr>'+
'<tr><td><strong>\u0e40\u0e07\u0e34\u0e19\u0e1a\u0e23\u0e34\u0e08\u0e32\u0e04\u0e17\u0e31\u0e48\u0e27\u0e44\u0e1b</strong></td><td class="r">10% \u0e02\u0e2d\u0e07\u0e40\u0e07\u0e34\u0e19\u0e44\u0e14\u0e49\u0e2a\u0e38\u0e17\u0e18\u0e34</td><td>\u0e1a\u0e23\u0e34\u0e08\u0e32\u0e04\u0e41\u0e01\u0e48\u0e2d\u0e07\u0e04\u0e4c\u0e01\u0e23\u0e2a\u0e32\u0e18\u0e32\u0e23\u0e13\u0e01\u0e38\u0e28\u0e25\u0e17\u0e35\u0e48\u0e44\u0e14\u0e49\u0e23\u0e31\u0e1a\u0e2d\u0e19\u0e38\u0e21\u0e31\u0e15\u0e34</td></tr>'+
'<tr><td><strong>\u0e1a\u0e23\u0e34\u0e08\u0e32\u0e04\u0e01\u0e32\u0e23\u0e28\u0e36\u0e01\u0e29\u0e32/\u0e01\u0e35\u0e2c\u0e32</strong></td><td class="r">2x \u0e2a\u0e39\u0e07\u0e2a\u0e38\u0e14 10%</td><td>\u0e2b\u0e31\u0e01\u0e44\u0e14\u0e49 2 \u0e40\u0e17\u0e48\u0e32 \u0e2a\u0e39\u0e07\u0e2a\u0e38\u0e14 10% \u0e02\u0e2d\u0e07\u0e40\u0e07\u0e34\u0e19\u0e44\u0e14\u0e49\u0e2a\u0e38\u0e17\u0e18\u0e34</td></tr>'+
'</tbody></table>'+
'<div style="font-size:9px;color:var(--text3);margin-top:6px">\u0e2b\u0e21\u0e32\u0e22\u0e40\u0e2b\u0e15\u0e38: RMF + SSF + Thai ESG + PVD \u0e23\u0e27\u0e21\u0e01\u0e31\u0e19\u0e44\u0e21\u0e48\u0e40\u0e01\u0e34\u0e19 \u0e3f500,000 \u0e1b\u0e23\u0e30\u0e01\u0e31\u0e19\u0e0a\u0e35\u0e27\u0e34\u0e15 + \u0e1b\u0e23\u0e30\u0e01\u0e31\u0e19\u0e2a\u0e38\u0e02\u0e20\u0e32\u0e1e \u0e23\u0e27\u0e21\u0e01\u0e31\u0e19\u0e44\u0e21\u0e48\u0e40\u0e01\u0e34\u0e19 \u0e3f100,000 \u0e08\u0e33\u0e19\u0e27\u0e19\u0e41\u0e25\u0e30\u0e40\u0e07\u0e37\u0e48\u0e2d\u0e19\u0e44\u0e02\u0e2d\u0e49\u0e32\u0e07\u0e2d\u0e34\u0e07\u0e1b\u0e23\u0e30\u0e21\u0e27\u0e25\u0e23\u0e31\u0e29\u0e0e\u0e32\u0e01\u0e23\u0e41\u0e25\u0e30\u0e23\u0e30\u0e40\u0e1a\u0e35\u0e22\u0e1a\u0e1b\u0e35 2569 \u0e04\u0e27\u0e23\u0e15\u0e23\u0e27\u0e08\u0e2a\u0e2d\u0e1a\u0e01\u0e31\u0e1a\u0e01\u0e23\u0e21\u0e2a\u0e23\u0e23\u0e1e\u0e32\u0e01\u0e23\u0e2b\u0e23\u0e37\u0e2d\u0e17\u0e35\u0e48\u0e1b\u0e23\u0e36\u0e01\u0e29\u0e32\u0e20\u0e32\u0e29\u0e35</div>'
},
ja:{
title:'\u30d8\u30eb\u30d7\u30fb\u30ea\u30d5\u30a1\u30ec\u30f3\u30b9',
sso_title:'\u30bf\u30a4\u793e\u4f1a\u4fdd\u969c (SSO) \u2014 \u62e0\u51fa\u91d1\u30eb\u30fc\u30eb',
legal:'<strong>\u6cd5\u7684\u6839\u62e0:</strong> \u793e\u4f1a\u4fdd\u969c\u6cd5 B.E.2533 (1990\u5e74) \u7b2c33\u6761<br><strong>\u7ba1\u8f44\u6a5f\u95a2:</strong> \u793e\u4f1a\u4fdd\u969c\u4e8b\u52d9\u5c40 (SSO)\u3001\u52b4\u50cd\u7701<br><strong>\u5bfe\u8c61\u8005:</strong> 15\u301c60\u6b73\u306e\u5168\u6c11\u9593\u90e8\u9580\u5f93\u696d\u54e1\uff08\u5916\u56fd\u4eba\u52b4\u50cd\u8a31\u53ef\u4fdd\u6709\u8005\u3092\u542b\u3080\uff09',
rate_title:'\u62e0\u51fa\u7387',
rate_hdr:'<tr><th>\u5f53\u4e8b\u8005</th><th class="r">\u7387</th><th>\u5099\u8003</th></tr>',
rate_tbl:'<tr><td>\u5f93\u696d\u54e1</td><td class="r" style="font-family:var(--mono)">5%</td><td>\u6bce\u6708\u7d66\u4e0e\u304b\u3089\u63a7\u9664</td></tr><tr><td>\u96c7\u7528\u4e3b</td><td class="r" style="font-family:var(--mono)">5%</td><td>\u30de\u30c3\u30c1\u30f3\u30b0\u62e0\u51fa\u3001\u5225\u9014\u652f\u6255\u3044</td></tr><tr><td>\u653f\u5e9c</td><td class="r" style="font-family:var(--mono)">2.75%</td><td>\u56fd\u304c\u8ca0\u62c5</td></tr>',
ceil_title:'\u8cc3\u91d1\u4e0a\u9650\u984d\uff08\u6bb5\u968e\u7684\u6539\u9769\uff09',
ceil_hdr:'<tr><th>\u30d5\u30a7\u30fc\u30ba</th><th>\u671f\u9593</th><th class="r">\u8cc3\u91d1\u4e0a\u9650</th><th class="r">\u6700\u5927/\u5f53\u4e8b\u8005</th><th class="r">\u5408\u8a08\u6700\u5927</th></tr>',
ceil_note:'\u6700\u4f4e\u8cc3\u91d1: \u0e3f1,650/\u6708\u3002\u5b98\u5831\u516c\u5e03: 2025\u5e7412\u670812\u65e5\u3002',
calc_title:'\u8a08\u7b97\u5f0f',
calc_body:'<strong>\u62e0\u51fa\u30d9\u30fc\u30b9</strong> = min(\u6708\u7d66, \u8cc3\u91d1\u4e0a\u9650)<br><strong>\u5f93\u696d\u54e1SSO</strong> = \u62e0\u51fa\u30d9\u30fc\u30b9 \u00d7 5%<br><br><strong>\u4f8b (2026\u5e74):</strong><br>\u6708\u7d66 \u0e3f10,000 \u2192 <strong>\u0e3f500</strong><br>\u6708\u7d66 \u0e3f17,500 \u2192 <strong>\u0e3f875</strong> (\u4e0a\u9650)<br>\u6708\u7d66 \u0e3f62,566 \u2192 <strong>\u0e3f875</strong> (\u4e0a\u9650\u9069\u7528)',
setup_title:'\u30a2\u30d7\u30ea\u3067\u306e\u8a2d\u5b9a\u65b9\u6cd5',
setup_body:'<ol style="padding-left:18px"><li><strong>Payroll</strong>\u30bf\u30d6\u3078</li><li>\u53ce\u5165\u9805\u76ee: <strong>SSO</strong>\u30c1\u30a7\u30c3\u30af\u30dc\u30c3\u30af\u30b9\u3092\u30aa\u30f3</li><li>\u63a7\u9664\u9805\u76ee: <strong>"% of SSO Base"</strong>\u3001\u7387 = <strong>5%</strong>\u3001\u4e0a\u9650 = <strong>\u0e3f875</strong></li></ol>',
benefit_title:'SSO\u7d66\u4ed8\u91d1 (2026\u5e74\u7387)',
benefit_hdr:'<tr><th>\u7d66\u4ed8</th><th class="r">2026\u5e74\u524d</th><th class="r">2026\u5e741\u6708\u304b\u3089</th></tr>',
compliance_title:'\u4e3b\u306a\u30b3\u30f3\u30d7\u30e9\u30a4\u30a2\u30f3\u30b9\u4e8b\u9805',
compliance:'<li>\u7d0d\u4ed8\u671f\u9650: <strong>\u7fcc\u670815\u65e5</strong></li><li>\u5ef6\u6ede\u7f70\u5247: <strong>\u6708\u30012%</strong></li><li>\u767b\u9332\u671f\u9650: <strong>\u5165\u793e\u304b\u308930\u65e5\u4ee5\u5185</strong></li><li>\u88dc\u511f\u958b\u59cb: <strong>\u521d\u65e5\u304b\u3089</strong></li>',
sources_title:'\u51fa\u5178',
tax_title:'\u30bf\u30a4\u500b\u4eba\u6240\u5f97\u7a0e',
tax_rates:'<table class="tbl" style="margin-bottom:10px"><thead><tr><th>\u8ab2\u7a0e\u6240\u5f97\uff08\u30d0\u30fc\u30c4\uff09</th><th class="r">\u7a0e\u7387</th><th class="r">\u6700\u5927\u7a0e\u984d</th></tr></thead><tbody>'+
'<tr><td>0 - 150,000</td><td class="r">\u514d\u7a0e</td><td class="r">0</td></tr>'+
'<tr><td>150,001 - 300,000</td><td class="r">5%</td><td class="r">7,500</td></tr>'+
'<tr><td>300,001 - 500,000</td><td class="r">10%</td><td class="r">20,000</td></tr>'+
'<tr><td>500,001 - 750,000</td><td class="r">15%</td><td class="r">37,500</td></tr>'+
'<tr><td>750,001 - 1,000,000</td><td class="r">20%</td><td class="r">50,000</td></tr>'+
'<tr><td>1,000,001 - 2,000,000</td><td class="r">25%</td><td class="r">250,000</td></tr>'+
'<tr><td>2,000,001 - 5,000,000</td><td class="r">30%</td><td class="r">900,000</td></tr>'+
'<tr><td>5,000,001+</td><td class="r">35%</td><td class="r">-</td></tr></tbody></table>',
tax_formula:'<strong>\u8ab2\u7a0e\u6240\u5f97</strong> = \u8a55\u4fa1\u6240\u5f97 - \u7d4c\u8cbb\u63a7\u9664\uff0850%\u3001\u4e0a\u9650 \u0e3f100,000\uff09 - \u6240\u5f97\u63a7\u9664<br><strong>\u7a0e\u984d</strong> = \u7d2f\u9032\u7a0e\u7387\u3092\u8ab2\u7a0e\u6240\u5f97\u306b\u9069\u7528',
tax_exemptions_title:'\u6240\u5f97\u63a7\u9664\u30fb\u7a0e\u984d\u63a7\u9664\u4e00\u89a7',
tax_exemptions_detail:'<table class="tbl" style="margin-bottom:10px;font-size:10px"><thead><tr><th>\u63a7\u9664\u9805\u76ee</th><th class="r">\u4e0a\u9650\u984d\uff08\u0e3f\uff09</th><th>\u8a73\u7d30\u30fb\u6761\u4ef6</th></tr></thead><tbody>'+
'<tr><td><strong>\u57fa\u790e\u63a7\u9664</strong></td><td class="r">60,000</td><td>\u5168\u7d0d\u7a0e\u8005\u3002\u6761\u4ef6\u306a\u3057\u3002</td></tr>'+
'<tr><td><strong>\u914d\u5076\u8005\u63a7\u9664</strong></td><td class="r">60,000</td><td>\u914d\u5076\u8005\u306b\u6240\u5f97\u304c\u306a\u3044\u5834\u5408\u3001\u307e\u305f\u306f\u5408\u7b97\u7533\u544a\u306e\u5834\u5408\u3002</td></tr>'+
'<tr><td><strong>\u5b50\u5973\u63a7\u9664</strong></td><td class="r">30,000/\u4eba</td><td>\u5ae1\u51fa\u5b50\u30022018\u5e74\u4ee5\u964d\u306e\u7b2c2\u5b50\u306f\u0e3f60,000\u3002</td></tr>'+
'<tr><td><strong>\u89aa\u6276\u990a\u63a7\u9664</strong></td><td class="r">30,000/\u4eba</td><td>60\u6b73\u4ee5\u4e0a\u3067\u6240\u5f97\u0e3f30,000/\u5e74\u4ee5\u4e0b\u3002\u6700\u59274\u540d\u3002</td></tr>'+
'<tr><td><strong>\u969c\u5bb3\u8005\u6276\u990a\u63a7\u9664</strong></td><td class="r">60,000</td><td>\u969c\u5bb3\u306e\u3042\u308b\u5bb6\u65cf\u306e\u4ecb\u8b77\u3002</td></tr>'+
'<tr style="background:var(--bg3)"><td colspan="3"><strong>\u2014 \u5c31\u696d\u7d4c\u8cbb\u63a7\u9664 \u2014</strong></td></tr>'+
'<tr><td><strong>\u7d4c\u8cbb\u63a7\u9664</strong></td><td class="r">100,000</td><td>\u7d66\u4e0e\u6240\u5f97\u306e50%\u3001\u4e0a\u9650\u0e3f100,000\u3002\u81ea\u52d5\u8a08\u7b97\u3002</td></tr>'+
'<tr style="background:var(--bg3)"><td colspan="3"><strong>\u2014 \u4fdd\u967a\u30fb\u8caf\u84c4 \u2014</strong></td></tr>'+
'<tr><td><strong>\u751f\u547d\u4fdd\u967a\u6599</strong></td><td class="r">100,000</td><td>\u30bf\u30a4\u8a8d\u53ef\u4fdd\u967a\u4f1a\u793e\u3002\u5951\u7d0410\u5e74\u4ee5\u4e0a\u3002\u5065\u5eb7\u4fdd\u967a\u3068\u5408\u8a08\u0e3f100,000\u307e\u3067\u3002</td></tr>'+
'<tr><td><strong>\u5065\u5eb7\u4fdd\u967a\u6599</strong></td><td class="r">25,000</td><td>\u672c\u4eba\u306e\u307f\u3002\u751f\u547d\u4fdd\u967a\u3068\u5408\u8a08\u0e3f100,000\u3092\u8d85\u3048\u306a\u3044\u3002</td></tr>'+
'<tr><td><strong>\u793e\u4f1a\u4fdd\u967a\uff08SSO\uff09</strong></td><td class="r">10,500</td><td>\u7b2c33\u6761\uff1a\u8cc3\u91d1\u306e5%\u3001\u4e0a\u9650\u0e3f17,500\uff082026-2028\u5e74\uff09\u3002\u6708\u984d\u4e0a\u9650\u0e3f875\u3002</td></tr>'+
'<tr><td><strong>\u9000\u8077\u7a4d\u7acb\u57fa\u91d1\uff08PVD\uff09</strong></td><td class="r">500,000</td><td>\u0e3f10,000\u8d85\u904e\u5206\u304c\u6700\u5927\u0e3f490,000\u307e\u3067\u63a7\u9664\u53ef\u3002\u7d66\u4e0e\u306e15%\u307e\u3067\u3002</td></tr>'+
'<tr style="background:var(--bg3)"><td colspan="3"><strong>\u2014 \u6295\u8cc7\u30d5\u30a1\u30f3\u30c9\uff08\u5408\u8a08\u4e0a\u9650\u0e3f500,000\uff09 \u2014</strong></td></tr>'+
'<tr><td><strong>RMF\uff08\u9000\u8077\u6295\u8cc7\u4fe1\u8a17\uff09</strong></td><td class="r">500,000</td><td>\u6240\u5f97\u306e30%\u307e\u3067\u300255\u6b73\u307e\u3067\u7d99\u7d9a\u6295\u8cc7\u5fc5\u9808\u3002</td></tr>'+
'<tr><td><strong>SSF\uff08\u8caf\u84c4\u6295\u8cc7\u4fe1\u8a17\uff09</strong></td><td class="r">200,000</td><td>\u6240\u5f97\u306e30%\u307e\u3067\u3002\u6700\u4f4e\u4fdd\u6709\u671f\u959310\u5e74\u3002</td></tr>'+
'<tr><td><strong>Thai ESG</strong></td><td class="r">300,000</td><td>\u6240\u5f97\u306e30%\u307e\u3067\u3002\u6700\u4f4e\u4fdd\u6709\u671f\u95938\u5e74\uff082024-2026\u5e74\uff09\u3002</td></tr>'+
'<tr style="background:var(--bg3)"><td colspan="3"><strong>\u2014 \u4e0d\u52d5\u7523\u30fb\u5bc4\u4ed8\u91d1 \u2014</strong></td></tr>'+
'<tr><td><strong>\u4f4f\u5b85\u30ed\u30fc\u30f3\u5229\u606f</strong></td><td class="r">100,000</td><td>\u81ea\u5df1\u5c45\u4f4f\u7528\u4f4f\u5b85\u306e\u4f4f\u5b85\u30ed\u30fc\u30f3\u5229\u606f\u3002\u30bf\u30a4\u306e\u91d1\u878d\u6a5f\u95a2\u304b\u3089\u306e\u501f\u5165\u304c\u5bfe\u8c61\u3002<strong>\u5171\u540c\u501f\u5165\u306e\u5834\u5408\uff1a</strong>\u0e3f100,000\u306e\u4e0a\u9650\u3092\u501f\u5165\u4eba\u6570\u3067\u5747\u7b49\u5206\u5272 \u2014 \u4f8b\uff1a2\u540d\u3067\u5171\u540c\u501f\u5165=\u5404\u0e3f50,000\u30013\u540d=\u5404\u0e3f33,333\u3002\u8907\u6570\u7269\u4ef6\u306e\u5408\u7b97\u30821\u4eba\u3042\u305f\u308a\u4e0a\u9650\u0e3f100,000\u3002</td></tr>'+
'<tr><td><strong>\u4e00\u822c\u5bc4\u4ed8\u91d1</strong></td><td class="r">\u8ab2\u7a0e\u6240\u5f97\u306e10%</td><td>\u627f\u8a8d\u3055\u308c\u305f\u6148\u5584\u56e3\u4f53\u3078\u306e\u5bc4\u4ed8\u3002</td></tr>'+
'<tr><td><strong>\u6559\u80b2\u30fb\u30b9\u30dd\u30fc\u30c4\u5bc4\u4ed8</strong></td><td class="r">2\u500d \u4e0a\u965010%</td><td>2\u500d\u63a7\u9664\u3002\u8ab2\u7a0e\u6240\u5f97\u306e10%\u307e\u3067\u3002</td></tr>'+
'</tbody></table>'+
'<div style="font-size:9px;color:var(--text3);margin-top:6px">\u6ce8\uff1aRMF + SSF + Thai ESG + PVD \u5408\u8a08\u4e0a\u9650\u0e3f500,000\u3002\u751f\u547d\u4fdd\u967a+\u5065\u5eb7\u4fdd\u967a \u5408\u8a08\u4e0a\u9650\u0e3f100,000\u3002\u91d1\u984d\u30fb\u6761\u4ef6\u306f\u6b73\u5165\u6cd5\u5178\u304a\u3088\u30732026\u5e74\u898f\u5247\u306b\u57fa\u3065\u304f\u3002\u7a0e\u52d9\u7f72\u307e\u305f\u306f\u7a0e\u7406\u58eb\u306b\u78ba\u8a8d\u3057\u3066\u304f\u3060\u3055\u3044\u3002</div>'
}
};


function getCardBreakdown(){
var breakdown={'Cash/Direct':{monthly:[],yearly:[],installments:[]}};
var nMo=0;if(SIM&&SIM.mAgg){nMo=Object.keys(SIM.mAgg).length}
if(!nMo)nMo=1;
D.cards.forEach(function(c){breakdown[c.name]={monthly:[],yearly:[],installments:[]}});
D.monthly.forEach(function(m){
var cn=m.card||'Cash/Direct';if(!breakdown[cn])breakdown[cn]={monthly:[],yearly:[],installments:[]};
breakdown[cn].monthly.push({name:m.name,amount:m.amount,annual:m.amount*nMo,direction:m.direction||'expense'})});
D.yearly.forEach(function(y){
var cn=y.card||'Cash/Direct';if(!breakdown[cn])breakdown[cn]={monthly:[],yearly:[],installments:[]};
breakdown[cn].yearly.push({name:y.name,amount:y.amount,pay_mode:y.pay_mode||'full',direction:y.direction||'expense'})});
allInstallments().filter(function(x){return x.status==='Active'||x.status==='Planned'}).forEach(function(inst){
var cn=inst.card||'Cash/Direct';if(!breakdown[cn])breakdown[cn]={monthly:[],yearly:[],installments:[]};
breakdown[cn].installments.push({name:inst.name,per_period:inst.per_period,periods:inst.periods,total:inst.total})});
return breakdown}

window.addPlanned=addPlanned;
