// ui-payroll.js — Payroll Setup, Monthly Earnings, Tax Calculator, Tax Exemptions
function sortPayroll(col){
var st=sortState.payroll;if(st.col===col)st.asc=!st.asc;else{st.col=col;st.asc=true}
D.payroll.sort(function(a,b){if(a.type!==b.type)return a.type==='income'?-1:1;
var va=a[col],vb=b[col];if(typeof va==='number')return st.asc?va-vb:vb-va;
return st.asc?String(va||'').localeCompare(String(vb||'')):String(vb||'').localeCompare(String(va||''))});
renderPayroll()}

function renderPayroll(){
var incItems=[],dedItems=[];
D.payroll.forEach(function(p,i){p._gi=i;if(p.type==='income')incItems.push(p);else dedItems.push(p)});
var normalPay=computePayroll(1);var decPay=computePayroll(12);

function calcAmt(p,base){
if(p.calc_mode==='percent_epf'){return Math.round((base.epfBase)*(p.epf_pct||0)/100*100)/100}
if(p.calc_mode==='percent_sso'){var a=Math.round((base.ssoBase)*(p.sso_pct||5)/100*100)/100;if(p.sso_cap&&a>p.sso_cap)a=p.sso_cap;return a}
return p.amount}

function payRow(p){
var gi=p._gi;
var freqSel='<select class="sel" data-pi="'+gi+'" data-f="freq" onchange="readAll();renderPayroll()"><option value="every_month"'+(p.freq==='every_month'?' selected':'')+'>Every Month</option><option value="specific_month"'+(p.freq==='specific_month'?' selected':'')+'>Specific Month</option></select>';
var monthSel=p.freq==='specific_month'?'<select class="sel" data-pi="'+gi+'" data-f="month">'+MO.map(function(mn,mi){return '<option value="'+(mi+1)+'"'+(p.month===mi+1?' selected':'')+'>'+mn+'</option>'}).join('')+'</select>':'<span class="orig">All</span>';

var amtField;
if(p.calc_mode==='percent_epf'){var ca=calcAmt(p,normalPay);amtField='<span style="font-family:var(--mono);font-size:10px;color:var(--primary);font-weight:600">= ฿'+fmt(ca)+'</span>'}
else if(p.calc_mode==='percent_sso'){var ca2=calcAmt(p,normalPay);amtField='<span style="font-family:var(--mono);font-size:10px;color:var(--primary);font-weight:600">= ฿'+fmt(ca2)+'</span>'}
else{amtField='<input class="inp inp-num" type="text" value="'+fmt(p.amount)+'" style="width:75px;padding:2px 4px;font-size:10px" data-pi="'+gi+'" data-f="amount" onfocus="var v=parseFloat(this.value.replace(/,/g,\'\'));this.value=v||\'\';" onblur="this.value=(parseFloat(this.value.replace(/,/g,\'\'))||0).toLocaleString(\'en-US\',{minimumFractionDigits:2,maximumFractionDigits:2})">'}

var calcSel='<select class="sel" data-pi="'+gi+'" data-f="calc_mode" onchange="readAll();renderPayroll()"><option value="fixed"'+(p.calc_mode==='fixed'?' selected':'')+'>Fixed ฿</option>'+(p.type==='deduction'?'<option value="percent_epf"'+(p.calc_mode==='percent_epf'?' selected':'')+'>% of EPF Base</option><option value="percent_sso"'+(p.calc_mode==='percent_sso'?' selected':'')+'>% of SSO Base</option>':'')+'</select>';

var pctField='';
if(p.calc_mode==='percent_epf'){pctField='<input type="number" class="inp inp-num" value="'+(p.epf_pct||0)+'" min="0" max="100" step="0.5" style="width:45px;padding:2px 4px;font-size:10px" data-pi="'+gi+'" data-f="epf_pct">%'}
else if(p.calc_mode==='percent_sso'){pctField='<input type="number" class="inp inp-num" value="'+(p.sso_pct||5)+'" min="0" max="100" step="0.5" style="width:35px;padding:2px 4px;font-size:10px" data-pi="'+gi+'" data-f="sso_pct">% cap <input type="text" class="inp inp-num" value="'+fmt(p.sso_cap||750)+'" style="width:55px;padding:2px 4px;font-size:10px" data-pi="'+gi+'" data-f="sso_cap" onfocus="var v=parseFloat(this.value.replace(/,/g,\'\'));this.value=v||\'\';" onblur="this.value=(parseFloat(this.value.replace(/,/g,\'\'))||0).toLocaleString(\'en-US\',{minimumFractionDigits:2,maximumFractionDigits:2})">'}

var chkE='<input type="checkbox" data-pi="'+gi+'" data-f="affects_epf" '+(p.affects_epf?'checked':'')+' onchange="D.payroll['+gi+'].affects_epf=this.checked" style="margin:0">';
var chkS='<input type="checkbox" data-pi="'+gi+'" data-f="affects_sso" '+(p.affects_sso?'checked':'')+' onchange="D.payroll['+gi+'].affects_sso=this.checked" style="margin:0">';
var chkT='<input type="checkbox" data-pi="'+gi+'" data-f="affects_tax" '+(p.affects_tax?'checked':'')+' onchange="D.payroll['+gi+'].affects_tax=this.checked" style="margin:0">';

return '<tr data-pgi="'+gi+'"><td><input class="inp-inline" value="'+esc(p.name)+'" data-pi="'+gi+'" data-f="name"></td>'+
'<td class="r">'+amtField+'</td>'+
'<td>'+calcSel+(pctField?' '+pctField:'')+'</td>'+
'<td>'+freqSel+'</td><td>'+monthSel+'</td>'+
'<td style="text-align:center">'+chkE+'</td><td style="text-align:center">'+chkS+'</td><td style="text-align:center">'+chkT+'</td>'+
'<td style="white-space:nowrap"><button class="btn btn-ghost" style="font-size:10px;padding:2px 7px;margin-right:4px" title="Edit" onclick="payEditOpen('+gi+')"><i class="fa-solid fa-pen"></i></button><button class="del-btn" onclick="if(!confirm(\'Delete this item?\'))return;readAll();D.payroll.splice('+gi+',1);renderPayroll()"><i class="fa-solid fa-trash"></i></button></td></tr>'}

document.getElementById('pay-income-body').innerHTML=incItems.map(payRow).join('');
document.getElementById('pay-deduct-body').innerHTML=dedItems.map(payRow).join('');
window._payRowFn=payRow;_payRO();

var normal=computePayroll(1);var bonus=computePayroll(12);
document.getElementById('payroll-kpis').innerHTML=
'<div class="kpi"><div class="kpi-label">Monthly Gross</div><div class="kpi-val text-success">฿'+fmt(normal.gross)+'</div></div>'+
'<div class="kpi"><div class="kpi-label">Monthly Deductions</div><div class="kpi-val text-error">฿'+fmt(normal.deduct)+'</div></div>'+
'<div class="kpi"><div class="kpi-label">Monthly Net Pay</div><div class="kpi-val text-primary">฿'+fmt(normal.net)+'</div></div>'+
'<div class="kpi"><div class="kpi-label">EPF Base</div><div class="kpi-val">฿'+fmt(normal.epfBase)+'</div></div>'+
'<div class="kpi"><div class="kpi-label">Dec Gross (+Bonus)</div><div class="kpi-val text-success">฿'+fmt(bonus.gross)+'</div></div>'+
'<div class="kpi"><div class="kpi-label">Dec Net Pay</div><div class="kpi-val text-primary">฿'+fmt(bonus.net)+'</div></div>';
var psTbl='<table class="tbl"><thead><tr><th>Component</th><th>Type</th><th>Freq</th><th class="r">Monthly</th><th class="r">Annual</th></tr></thead><tbody>';
D.payroll.forEach(function(p){
var isInc=p.type==='income';var mAmt=0,aAmt=0;
if(p.calc_mode==='percent_epf'){mAmt=Math.round(normalPay.epfBase*(p.epf_pct||0)/100*100)/100}
else if(p.calc_mode==='percent_sso'){mAmt=Math.round(normalPay.ssoBase*(p.sso_pct||5)/100*100)/100;if(p.sso_cap&&mAmt>p.sso_cap)mAmt=p.sso_cap}
else{mAmt=p.amount}
if(p.freq==='every_month'){aAmt=mAmt*12}else{aAmt=mAmt;mAmt=Math.round(mAmt/12*100)/100}
var sign=isInc?'+':'-';var col=isInc?'var(--success)':'var(--error)';
psTbl+='<tr><td>'+esc(p.name)+'</td><td style="font-size:9px;color:var(--text3)">'+(isInc?'Income':'Deduction')+'</td><td style="font-size:9px;color:var(--text3)">'+(p.freq==='every_month'?'Monthly':MO[(p.month||1)-1])+'</td><td class="r" style="font-family:var(--mono);font-size:10px;color:'+col+'">'+sign+'฿'+fmt(mAmt)+'</td><td class="r" style="font-family:var(--mono);font-size:10px;color:'+col+'">'+sign+'฿'+fmt(aAmt)+'</td></tr>'});
var annualNet=normal.net*12+(bonus.net-normal.net);
psTbl+='<tr style="font-weight:700;background:var(--bg3)"><td colspan="3">NET PAY</td><td class="r" style="font-family:var(--mono);font-size:10px;color:var(--primary)">฿'+fmt(normal.net)+'</td><td class="r" style="font-family:var(--mono);font-size:10px;color:var(--primary)">฿'+fmt(annualNet)+'</td></tr></tbody></table>';
document.getElementById('payroll-summary-tbl').innerHTML=psTbl}


function addPayItem(type){readAll();payEditOpen(-1,{name:'',type:type,amount:0,freq:'every_month',month:null,notes:'',affects_epf:(type==='income'),affects_sso:(type==='income'),affects_tax:(type==='income'),calc_mode:'fixed'});}


// TAX_BRACKETS defined in simulation.js


function swPayTax(el,tab){document.querySelectorAll('#tab-paytax .sub-panel').forEach(function(p){p.classList.remove('active')});document.querySelectorAll('#tab-paytax .sub-tab').forEach(function(t){t.classList.remove('active')});el.classList.add('active');document.getElementById('pt-'+tab).classList.add('active');
if(tab==='tax-calc')try{renderTax()}catch(e){};if(tab==='tax-exempt')try{renderExemptions()}catch(e){};if(tab==='other-income')try{renderOtherIncome()}catch(e){};if(tab==='monthly-earn')try{renderMonthlyEarnings()}catch(e){};if(tab==='monthly-plan')try{renderMonthlyPlan()}catch(e){}}


function swTax(el,tab){
el.parentElement.querySelectorAll('.sub-tab').forEach(function(t){t.classList.remove('active')});el.classList.add('active');
document.querySelectorAll('#tab-paytax .sub-panel').forEach(function(p){p.classList.remove('active')});
document.getElementById('tax-'+tab).classList.add('active');renderTax()}



function applyTaxOverride(){
var el=document.getElementById('tax-override-input');
if(!el)return;
var v=el.value;
D.tax_actual_override=v?pn(v):null;
saveD();
location.hash='tax';location.reload()}

function resetTaxOverride(){
D.tax_actual_override=null;
saveD();
location.hash='tax';location.reload()}

function renderTax(){
var tyd=document.getElementById('tax-year-display');
if(tyd)tyd.textContent=D.tax_year||new Date().getFullYear();
// Check if tax year is after separation — no payroll income
var _retOn=D.retirement&&D.retirement.enabled&&D.retirement.separation_date;
if(_retOn){
var _sepYr=parseInt(D.retirement.separation_date.slice(0,4));
var _ty=D.tax_year||new Date().getFullYear();
if(_ty>_sepYr){
document.getElementById('tax-kpis').innerHTML='<div style="padding:20px;text-align:center;color:var(--text3)"><i class="fa-solid fa-calendar-xmark" style="font-size:24px;margin-bottom:8px;display:block"></i><div style="font-size:12px;font-weight:600">No payroll income in '+_ty+'</div><div style="font-size:10px;margin-top:4px">Separation date: '+fmtDate(D.retirement.separation_date)+'</div><div style="font-size:9px;margin-top:2px">Select '+_sepYr+' or earlier to see tax calculations.</div></div>';
var brkEl=document.getElementById('tax-bracket-body');if(brkEl)brkEl.innerHTML='';
try{var tyEl=document.getElementById('tax-year-selector-area');
if(tyEl){var yrSel2='<select class="sel" id="tax-year-sel" onchange="D.tax_year=parseInt(this.value);saveD();simulate();renderTax();renderDash();toast(this.value)">';
var _curYr2=new Date().getFullYear();for(var yi2=_curYr2-2;yi2<=_curYr2+15;yi2++){yrSel2+='<option value="'+yi2+'"'+(D.tax_year===yi2?' selected':'')+'>'+yi2+'</option>'}
yrSel2+='</select>';tyEl.innerHTML='<div style="display:flex;align-items:center;gap:8px;padding:6px 12px;background:var(--bg3);border-radius:var(--radius-sm);font-size:10px">'+'<span style="color:var(--text3)">Tax Year:</span>'+yrSel2+'</div>'}}catch(e){}
return}}
try{
var info=getAnnualTaxableIncome();var result=calcTax(info.taxable);
document.getElementById('tax-kpis').innerHTML=
'<div class="kpi"><div class="kpi-label">Annual Gross</div><div class="kpi-val">\u0e3f'+fmt(info.gross)+'</div>'+(info.payMonths&&info.payMonths<12?'<div class="kpi-note">'+info.payMonths+' months (to separation)</div>':'')+'</div>'+
'<div class="kpi"><div class="kpi-label">Taxable Gross</div><div class="kpi-val">\u0e3f'+fmt(info.taxableGross)+'</div><div class="kpi-note">Income flagged as taxable</div></div>'+
'<div class="kpi"><div class="kpi-label">Total Exemptions</div><div class="kpi-val text-success">-\u0e3f'+fmt(info.exemptions)+'</div></div>'+
'<div class="kpi"><div class="kpi-label">Net Taxable</div><div class="kpi-val text-warning">\u0e3f'+fmt(info.taxable)+'</div></div>'+
'<div class="kpi"><div class="kpi-label">Annual Tax</div><div class="kpi-val text-error">\u0e3f'+fmt(result.total)+'</div></div>'+
'<div class="kpi"><div class="kpi-label">Monthly Tax</div><div class="kpi-val text-error">\u0e3f'+fmt(result.total/12)+'</div><div class="kpi-note">Effective '+result.effective.toFixed(2)+'%</div></div>';
}catch(e){var info={gross:0,taxableGross:0,exemptions:0,taxable:0};var result={total:0,details:[],effective:0}}
// Show pro-rating info if retirement active
if(_retOn&&info.payMonths&&info.payMonths<12){
document.getElementById('tax-kpis').innerHTML+='<div style="grid-column:1/-1;padding:6px 10px;background:var(--warning-bg);border:1px solid var(--warning);border-radius:var(--radius-sm);font-size:10px;color:var(--warning)"><i class="fa-solid fa-info-circle" style="margin-right:4px"></i> Calculating for <b>'+info.payMonths+' months</b> of payroll (separation: '+fmtDate(D.retirement.separation_date)+'). To calculate full year, disable Retirement simulation in the <b>Retirement</b> tab.</div>'}
var withheld=0;try{withheld=getAnnualTaxWithheld()}catch(e){}var diff=withheld-result.total;var isRefund=diff>0;
document.getElementById('tax-kpis').innerHTML+=
'<div class="kpi" style="border-left:3px solid var(--border2)"><div class="kpi-label">Actual Withheld</div><div class="kpi-val">\u0e3f'+fmt(withheld)+'</div><div class="kpi-note">'+(withheld>0?(D.tax_actual_override!=null&&D.tax_actual_override!==''?'Manual override':'From payroll tax items'):'\u2757 Enter below or set in Payroll')+'</div></div>'+
'<div class="kpi" style="border-left:3px solid '+(withheld===0?'var(--border2)':(isRefund?'var(--success)':'var(--error)'))+'"><div class="kpi-label">'+(withheld===0?'\ud83d\udcdd Enter Withheld Tax':(isRefund?'\u2705 Tax Refund':'\u26a0\ufe0f Tax Owed'))+'</div><div class="kpi-val '+(withheld===0?'text-muted':(isRefund?'text-success':'text-error'))+'">\u0e3f'+fmt(Math.abs(diff))+'</div><div class="kpi-note">'+(withheld===0?'Use override below to calculate refund':(isRefund?'Overpaid \u2014 you get this back':'Underpaid \u2014 you owe this'))+'</div></div>';


try{var ohEl=document.getElementById('tax-override-area');
if(ohEl)ohEl.innerHTML='<div style="display:flex;align-items:center;gap:8px;margin:8px 0;padding:8px 12px;background:var(--bg3);border-radius:var(--radius-sm);font-size:10px">'+
'<span style="color:var(--text3)">\u270f\ufe0f Override actual tax withheld:</span>'+
'<input class="inp inp-num" type="text" id="tax-override-input" value="'+(D.tax_actual_override!=null&&D.tax_actual_override!==''?fmt(D.tax_actual_override):'')+'" placeholder="Auto from payroll" style="width:130px;padding:3px 6px;font-size:10px">'+
'<button class="btn btn-ghost" style="font-size:9px;padding:3px 8px" onclick="applyTaxOverride()">Apply</button>'+
'<button class="btn btn-ghost" style="font-size:9px;padding:3px 8px" onclick="resetTaxOverride()">Reset</button>'+
'</div>';}catch(e){}

var tyEl=document.getElementById('tax-year-selector-area');
if(tyEl){var yrSel='<select class="sel" id="tax-year-sel" onchange="D.tax_year=parseInt(this.value);saveD();simulate();renderTax();renderDash();toast(this.value)">';
var _curYr=new Date().getFullYear();for(var yi=_curYr-2;yi<=_curYr+15;yi++){yrSel+='<option value="'+yi+'"'+(D.tax_year===yi?' selected':'')+'>'+yi+'</option>'}
yrSel+='</select>';
tyEl.innerHTML='<div style="display:flex;align-items:center;gap:8px;padding:6px 12px;background:var(--bg3);border-radius:var(--radius-sm);font-size:10px;margin-bottom:4px">'+
'<span style="color:var(--text3)">\ud83d\udcc5 Tax Year:</span>'+yrSel+
'</div>'}
var rmEl=document.getElementById('tax-refund-month-area');
if(rmEl){var moSel='<select class="sel" id="tax-refund-month-sel" onchange="D.tax_refund_month=parseInt(this.value);saveD();simulate();renderAllTabs()">';
for(var mi=1;mi<=12;mi++){moSel+='<option value="'+mi+'"'+(D.tax_refund_month===mi?' selected':'')+'>'+MO[mi-1]+'</option>'}
moSel+='</select>';
var _rfDay=(D.tax_refund_day==null?15:D.tax_refund_day);
var daySel='<select class="sel" id="tax-refund-day-sel" onchange="D.tax_refund_day=(this.value===\'last\'?\'last\':parseInt(this.value));saveD();simulate();renderAllTabs()">';
for(var _dd=1;_dd<=31;_dd++){daySel+='<option value="'+_dd+'"'+(_rfDay===_dd?' selected':'')+'>'+_dd+'</option>'}
daySel+='<option value="last"'+(_rfDay==='last'?' selected':'')+'>Last day</option></select>';
rmEl.innerHTML='<div style="display:flex;align-items:center;gap:8px;padding:6px 12px;background:var(--bg3);border-radius:var(--radius-sm);font-size:10px;margin-bottom:8px">'+
'<span style="color:var(--text3)">\ud83d\udcc5 Tax refund/filing month:</span>'+moSel+
'<span style="color:var(--text3)">Day:</span>'+daySel+
'<span style="color:var(--text3);font-size:9px">(refund or payment appears in the timeline on this day of the chosen month, in the following year)</span>'+
'</div>'}
try{_renderTaxBreakdown(info,result,withheld)}catch(e){console.warn('tax breakdown',e)}
try{document.getElementById('tax-brackets-body').innerHTML=result.details.map(function(d){
return '<tr'+(d.amount>0?' style="font-weight:500"':' style="opacity:.4"')+'><td>'+d.label+'</td><td class="r" style="font-family:var(--mono);font-size:10px">\u0e3f'+fmt(d.amount)+'</td><td class="r" style="font-family:var(--mono);font-size:10px">'+(d.rate*100)+'%</td><td class="r" style="font-family:var(--mono);font-size:10px;'+(d.tax>0?'color:var(--error)':'')+'">\u0e3f'+fmt(d.tax)+'</td></tr>'}).join('')+
'<tr style="font-weight:700;background:var(--bg3)"><td>TOTAL TAX</td><td></td><td class="r" style="font-family:var(--mono);font-size:10px">'+result.effective.toFixed(2)+'%</td><td class="r" style="font-family:var(--mono);font-size:10px;color:var(--error)">\u0e3f'+fmt(result.total)+'</td></tr>';

}catch(e){}
try{var recEl=document.getElementById('tax-recommendation');
if(recEl){
var ti=info.taxable,recH='';
var curBracketIdx=-1;
for(var bi=TAX_BRACKETS.length-1;bi>=0;bi--){if(ti>TAX_BRACKETS[bi].min){curBracketIdx=bi;break}}
if(curBracketIdx>0){
var curB=TAX_BRACKETS[curBracketIdx];
var prevB=TAX_BRACKETS[curBracketIdx-1];
var extraNeeded=ti-curB.min;
var curTax=calcTax(ti).total;
var newTax=calcTax(curB.min).total;
var savings=curTax-newTax;
var targetLabel=prevB.label;
var curRate=curB.rate*100;
var prevRate=prevB.rate*100;
recH='<div style="background:linear-gradient(135deg,rgba(59,130,246,0.08),rgba(16,185,129,0.08));border:1px solid var(--primary);border-radius:var(--radius);padding:12px;margin-top:10px">'+
'<div style="font-size:11px;font-weight:700;color:var(--primary);margin-bottom:6px">\ud83d\udca1 Tax Optimization Tip</div>'+
'<div style="font-size:10px;line-height:1.6;color:var(--text2)">'+
'You are currently in the <strong>'+curRate+'% bracket</strong> ('+curB.label+').<br>'+
'Add <strong style="color:var(--primary)">\u0e3f'+fmt(extraNeeded)+'</strong> more in exemptions/deductions to drop to the <strong>'+prevRate+'% bracket</strong>.<br><br>'+
'<div style="display:flex;gap:16px;flex-wrap:wrap">'+
'<div style="text-align:center"><div style="font-size:9px;color:var(--text3)">Extra Exemption Needed</div><div style="font-family:var(--mono);font-size:14px;font-weight:700;color:var(--primary)">\u0e3f'+fmt(extraNeeded)+'</div></div>'+
'<div style="text-align:center"><div style="font-size:9px;color:var(--text3)">Annual Tax Savings</div><div style="font-family:var(--mono);font-size:14px;font-weight:700;color:var(--success)">\u0e3f'+fmt(savings)+'</div></div>'+
'<div style="text-align:center"><div style="font-size:9px;color:var(--text3)">New Annual Tax</div><div style="font-family:var(--mono);font-size:14px;font-weight:700">\u0e3f'+fmt(newTax)+'</div></div>'+
'<div style="text-align:center"><div style="font-size:9px;color:var(--text3)">New Monthly Tax</div><div style="font-family:var(--mono);font-size:14px;font-weight:700">\u0e3f'+fmt(newTax/12)+'</div></div>'+
'</div><br>'+
'<div style="font-size:9px;color:var(--text3)">Consider: RMF, SSF, Thai ESG, Life Insurance, Provident Fund, or Donations to reach this target.</div>'+
'</div></div>'}
else if(curBracketIdx===0){
recH='<div style="background:rgba(16,185,129,0.08);border:1px solid var(--success);border-radius:var(--radius);padding:12px;margin-top:10px">'+
'<div style="font-size:11px;font-weight:700;color:var(--success)">\u2705 You are in the tax-exempt bracket!</div>'+
'<div style="font-size:10px;color:var(--text3)">Net taxable income is under \u0e3f150,000 \u2014 no income tax due.</div></div>'}
recEl.innerHTML=recH}}catch(e){}

renderExemptions();renderMonthlyEarnings()}


function toggleInsSelection(exemptId,policyName,checked){
var selKey=exemptId+'::'+policyName;
D.tax_ins_selections[selKey]=checked;
// Recalculate total from selections for this exemption
var selTotal=0;D.yearly.forEach(function(y){if(y.type==='Insurance'&&D.tax_ins_selections[exemptId+'::'+y.name]===true)selTotal+=y.amount});
var ex=D.tax_exemptions.find(function(e){return e.id===exemptId});
if(ex){var cat=getCatalogItem(exemptId);ex.amount=Math.min(selTotal,cat?cat.max:Infinity)}
saveD();renderExemptions()}

function toggleOverride(i){
readAll();var e=D.tax_exemptions[i];
if(e.override==null){e.override=e._autoVal||e.amount}
else{e.override=null}
saveAll();renderTax()}


function renderExemptions(){
calcAutoExemptions();
var annualGross=getAnnualGross();
// Cross-validation: compute group totals
var crossTotals={};
TAX_CROSS_RULES.forEach(function(r){crossTotals[r.group]=0});
D.tax_exemptions.forEach(function(e){
var cat=e.id?getCatalogItem(e.id):null;
if(cat&&cat.validation&&cat.validation.cross_group){
var mx=cat.max>0?cat.max:Infinity;var effA=e.override!=null?Math.min(e.override,mx):Math.min(e.amount,mx);
crossTotals[cat.validation.cross_group]=(crossTotals[cat.validation.cross_group]||0)+effA}});

var h='';
D.tax_exemptions.forEach(function(e,i){
var cat=e.id?getCatalogItem(e.id):null;
var isAuto=(e.source&&e.source.indexOf('auto')===0)||e.source==='fixed';
var isFixed=e.source==='fixed';
var hasOverride=e.override!=null&&e.override!==0;
var effMax=cat?cat.max:(e.max||0);
var displayName=cat?cat.name:(e.name||'Custom');
var displayNotes=cat?cat.notes:(e.notes||'');
var vld=cat&&cat.validation?cat.validation:{type:'manual'};

// Compute effective max for percent_cap types
var pctCapAmt=Infinity;
if(vld.type==='percent_cap'){pctCapAmt=Math.round(annualGross*vld.pct/100);if(effMax>0)pctCapAmt=Math.min(pctCapAmt,effMax)}
var actualMax=vld.type==='percent_cap'?pctCapAmt:(effMax>0?effMax:Infinity);

// For per_unit: compute from units
if(vld.type==='per_unit'){var uAmt=vld.unit_amt||0;e.amount=(e.units||0)*uAmt;actualMax=vld.max_units?(vld.max_units*uAmt):Infinity}

// Effective amount
var effAmt=hasOverride?Math.min(e.override,actualMax):Math.min(e.amount,actualMax);
if(isFixed)effAmt=effMax;

// Donation max
if(vld.type==='percent_net'||vld.type==='percent_net_x2'){
var nonDonExempt=D.tax_exemptions.reduce(function(s,ex){
var c2=ex.id?getCatalogItem(ex.id):null;var v2=c2&&c2.validation?c2.validation:{};
if(v2.type==='percent_net'||v2.type==='percent_net_x2')return s;
return s+(ex.override!=null?ex.override:ex.amount)},0);
var netAfter=Math.max(0,annualGross-nonDonExempt);actualMax=Math.round(netAfter*vld.pct/100)}

// Validation
var valIcon='\u2705',valMsg='',valCls='';
if(!isFixed&&!isAuto&&e.amount>actualMax&&actualMax!==Infinity){
valIcon='\u26a0\ufe0f';valMsg='Over max \u0e3f'+fmt(actualMax);valCls='color:var(--warning)'}
if(vld.cross_group){var rule=TAX_CROSS_RULES.find(function(r){return r.group===vld.cross_group});
if(rule&&crossTotals[vld.cross_group]>rule.max){valIcon='\u26a0\ufe0f';valMsg=rule.label;valCls='color:var(--warning)'}}
if(e.amount===0&&!isAuto&&!isFixed){valIcon='';valMsg=''}

// Badge
var badge='';
if(isFixed)badge='<span style="font-size:8px;padding:1px 5px;border-radius:8px;background:var(--bg3);color:var(--text3);margin-left:4px">Fixed</span>';
else if(isAuto&&!hasOverride)badge='<span style="font-size:8px;padding:1px 5px;border-radius:8px;background:var(--primary);color:#fff;margin-left:4px">Auto</span>';
else if(isAuto&&hasOverride)badge='<span style="font-size:8px;padding:1px 5px;border-radius:8px;background:var(--warning);color:#fff;margin-left:4px">Override</span>';

// Amount cell
var amtCell='';
if(isFixed){
amtCell='<span style="font-family:var(--mono);font-size:10px;font-weight:600">\u0e3f'+fmt(effMax)+'</span>'
}else if(vld.type==='select_ins'){
// Show editable input pre-filled from selections, user can override
var selTotal=0;var _eid=e.id||'';D.yearly.forEach(function(y){if(y.type==='Insurance'&&D.tax_ins_selections[_eid+'::'+y.name]===true)selTotal+=y.amount});
var insAmt=e.amount||0;
amtCell='<input class="inp inp-num" type="text" value="'+fmt(insAmt)+'" style="width:80px;padding:2px 4px;font-size:10px" data-ti="'+i+'" data-f="amount" onfocus="var v=parseFloat(this.value.replace(/,/g,\x27\x27));this.value=v||\x27\x27;" onblur="this.value=(parseFloat(this.value.replace(/,/g,\x27\x27))||0).toLocaleString(\x27en-US\x27,{minimumFractionDigits:2,maximumFractionDigits:2})">'+
(selTotal>0?' <span style="font-size:8px;color:var(--text3)">selected: \u0e3f'+fmt(selTotal)+'</span>':'')
}else if(vld.type==='per_unit'){
var units=e.units||0;var uA=vld.unit_amt||0;
amtCell='<input type="number" class="inp inp-num" value="'+units+'" min="0"'+(vld.max_units?' max="'+vld.max_units+'"':'')+' style="width:40px;padding:2px 4px;font-size:10px" data-ti="'+i+'" data-f="units" onchange="readAll();renderExemptions()"> '+esc(vld.label||'')+' \u00d7 \u0e3f'+fmt(uA)+' = <span style="font-family:var(--mono);font-weight:600">\u0e3f'+fmt(units*uA)+'</span>'
}else if(isAuto&&!hasOverride){
amtCell='<span style="font-family:var(--mono);font-size:10px;font-weight:600;color:var(--primary)">\u0e3f'+fmt(effAmt)+'</span>'
}else if(isAuto&&hasOverride){
amtCell='<input class="inp inp-num" type="text" value="'+fmt(e.override)+'" style="width:80px;padding:2px 4px;font-size:10px;border-color:var(--warning)" data-ti="'+i+'" data-f="override" onfocus="var v=parseFloat(this.value.replace(/,/g,\x27\x27));this.value=v||\x27\x27;" onblur="this.value=(parseFloat(this.value.replace(/,/g,\x27\x27))||0).toLocaleString(\x27en-US\x27,{minimumFractionDigits:2,maximumFractionDigits:2})"> <span style="font-size:8px;color:var(--text3)">auto: \u0e3f'+fmt(e._autoVal||0)+'</span>'
}else{
amtCell='<input class="inp inp-num" type="text" value="'+fmt(e.amount)+'" style="width:80px;padding:2px 4px;font-size:10px" data-ti="'+i+'" data-f="amount" onfocus="var v=parseFloat(this.value.replace(/,/g,\x27\x27));this.value=v||\x27\x27;" onblur="this.value=(parseFloat(this.value.replace(/,/g,\x27\x27))||0).toLocaleString(\x27en-US\x27,{minimumFractionDigits:2,maximumFractionDigits:2})">'
}

// Max display
var maxDisp=actualMax===Infinity?'\u221e':'\u0e3f'+fmt(actualMax);
if(vld.type==='percent_cap'){maxDisp='\u0e3f'+fmt(pctCapAmt)+' <span style="font-size:8px;color:var(--text3)">('+vld.pct+'%)</span>'}
if(vld.type==='percent_net'||vld.type==='percent_net_x2'){maxDisp='\u0e3f'+fmt(actualMax)+' <span style="font-size:8px;color:var(--text3)">('+vld.pct+'% net)</span>'}

// Actions
var actCell='';
if(isAuto&&e.source!=='fixed'){
if(hasOverride)actCell='<button class="del-btn" title="Reset to auto" onclick="toggleOverride('+i+')" style="font-size:9px;padding:1px 4px">\ud83d\udd04</button>';
else actCell='<button class="del-btn" title="Override" onclick="toggleOverride('+i+')" style="font-size:9px;padding:1px 4px">\u270f\ufe0f</button>'}
if(!isAuto&&!isFixed){actCell='<button class="del-btn" title="Remove" onclick="removeExemption('+i+')"><i class="fa-solid fa-trash"></i></button>'}
if(!isFixed&&/<input/.test(amtCell)&&!(isAuto&&!hasOverride))actCell='<button class="btn btn-ghost" style="font-size:10px;padding:2px 7px;margin-right:4px" title="Edit" onclick="exEditOpen('+i+')"><i class="fa-solid fa-pen"></i></button>'+actCell;

h+='<tr data-exi="'+i+'"'+(hasOverride?' style="background:rgba(245,158,11,0.05)"':'')+'>'+
'<td>'+esc(displayName)+badge+'</td>'+
'<td class="r" style="white-space:nowrap">'+amtCell+'</td>'+
'<td class="r" style="font-family:var(--mono);font-size:10px;color:var(--text3)">'+maxDisp+'</td>'+
'<td style="font-size:9px;'+valCls+'">'+valIcon+(valMsg?' <span style="font-size:8px">'+esc(valMsg)+'</span>':'')+'</td>'+
'<td style="font-size:9px;color:var(--text3)">'+esc(displayNotes)+'</td>'+
'<td style="white-space:nowrap">'+actCell+'</td></tr>';

// For select_ins: show expandable insurance policy selector
if(vld.type==='select_ins'){
var insFilter=vld.ins_filter||'';
var exId=e.id||'';
var allIns=D.yearly.filter(function(y){return y.type==='Insurance'});
if(allIns.length>0){
h+='<tr id="ins-select-row-'+i+'"><td colspan="6" style="padding:0;background:var(--bg2)">';
h+='<div style="padding:8px 12px 8px 24px;border-left:3px solid var(--primary)">';
h+='<div style="font-size:10px;font-weight:600;color:var(--text2);margin-bottom:6px"><i class="fa-solid fa-list-check" style="margin-right:4px"></i>Select policies for '+esc(displayName)+' (from Yearly Recurring \u2192 Insurance):</div>';
allIns.forEach(function(y,yi){
var selKey=exId+'::'+y.name;var checked=D.tax_ins_selections[selKey]===true;
var _ownNm=(typeof ownerName==='function'?ownerName(y.own_by):y.own_by);var ownBadge=(y.own_by&&y.own_by!=='me'&&_ownNm!=='Me')?' <span style="font-size:8px;padding:0 4px;border-radius:6px;background:var(--purple-bg);color:var(--purple)">'+esc(_ownNm)+'</span>':'';
h+='<label style="display:flex;align-items:center;gap:8px;padding:3px 0;font-size:10px;cursor:pointer">'+
'<input type="checkbox" '+(checked?'checked':'')+' onchange="toggleInsSelection(\''+esc(exId)+'\',\''+esc(y.name)+'\',this.checked)" style="margin:0;flex-shrink:0">'+
'<span style="flex:1">'+esc(y.name)+ownBadge+'</span>'+
'<span style="font-size:9px;color:var(--text3)">'+esc(y.pay_mode==='installment'?y.inst_periods+' periods':'Full')+'</span>'+
'<span style="font-family:var(--mono);font-size:10px;min-width:80px;text-align:right;font-weight:'+(checked?'600':'400')+';color:'+(checked?'var(--primary)':'var(--text3)')+'">\u0e3f'+fmt(y.amount)+'</span>'+
'</label>'});
var selTotal2=allIns.reduce(function(s,y){return s+(D.tax_ins_selections[exId+'::'+y.name]===true?y.amount:0)},0);
h+='<div style="display:flex;justify-content:space-between;margin-top:6px;padding-top:6px;border-top:1px solid var(--border);font-size:10px;font-weight:600">'+
'<span>Selected Total</span>'+
'<span style="font-family:var(--mono);color:'+(selTotal2>actualMax?'var(--error)':'var(--primary)')+'">\u0e3f'+fmt(selTotal2)+(selTotal2>actualMax?' <span style="font-size:8px;font-weight:400">(capped at \u0e3f'+fmt(actualMax)+')</span>':'')+'</span></div>';
h+='</div></td></tr>'}
else{
h+='<tr><td colspan="6" style="padding:6px 12px 6px 24px;font-size:10px;color:var(--text3);background:var(--bg2);border-left:3px solid var(--border)"><i class="fa-solid fa-info-circle" style="margin-right:4px"></i>No insurance policies found. Add insurance items in <strong>Bills &amp; Plans \u2192 Yearly Recurring</strong> with type "Insurance".</td></tr>'}}

});

// Cross-validation warnings
TAX_CROSS_RULES.forEach(function(r){
if(crossTotals[r.group]>r.max){
h+='<tr style="background:rgba(217,119,6,0.08)"><td colspan="6" style="font-size:10px;color:var(--warning);padding:6px 8px">\u26a0\ufe0f <strong>'+r.label+'</strong> \u2014 Current total: \u0e3f'+fmt(crossTotals[r.group])+', exceeds by \u0e3f'+fmt(crossTotals[r.group]-r.max)+'</td></tr>'}});

h+='<tr style="font-weight:700;background:var(--bg3)"><td>TOTAL EXEMPTIONS</td><td class="r" style="font-family:var(--mono);font-size:10px;color:var(--primary)">\u0e3f'+fmt(D.tax_exemptions.reduce(function(s,e){var cat2=e.id?getCatalogItem(e.id):null;var mx=(cat2?cat2.max:(e.max||0));var v=e.override!=null?Math.min(e.override,mx>0?mx:Infinity):Math.min(e.amount,mx>0?mx:Infinity);if(e.source==='fixed'&&mx>0)v=mx;return s+v},0))+'</td><td></td><td></td><td></td><td></td></tr>';
document.getElementById('tax-exempt-body').innerHTML=h;_exRO();

// Update header
var thdr=document.querySelector('#pt-tax-exempt .tbl thead tr');
if(thdr)thdr.innerHTML='<th>Deduction</th><th class="r">Amount (\u0e3f)</th><th class="r">Max</th><th>Status</th><th>Notes</th><th></th>';

// Add dropdown for adding new exemptions
var addArea=document.getElementById('tax-exempt-add-area');
if(addArea){var usedIds={};D.tax_exemptions.forEach(function(e){if(e.id)usedIds[e.id]=1});
var opts='<option value="">-- Select exemption to add --</option>';
TAX_EXEMPTION_CATALOG.slice().sort(function(a,b){return a.name.localeCompare(b.name)}).forEach(function(c){if(!usedIds[c.id]&&c.source!=='fixed'&&c.source.indexOf('auto')!==0){
opts+='<option value="'+c.id+'">'+esc(c.name)+(c.max>0?' (max \u0e3f'+fmt(c.max)+')':'')+'</option>'}});
window._exAddOpts=opts;addArea.innerHTML='';}

// Life insurance selection is now inline in the select_ins row above
}


function addExemption(){
var sel=document.getElementById('exempt-add-sel');
if(!sel||!sel.value){toast('\u26a0\ufe0f Select an exemption type first');return}
var catId=sel.value;
if(D.tax_exemptions.find(function(e){return e.id===catId})){toast('\u26a0\ufe0f Already added');return}
var cat=getCatalogItem(catId);
if(!cat){toast('Unknown type');return}
readAll();
var newItem={id:catId,amount:0,source:cat.source};
if(cat.validation&&cat.validation.type==='per_unit')newItem.units=0;
D.tax_exemptions.push(newItem);
saveD();renderExemptions();sel.value=''}

function removeExemption(i){
var e=D.tax_exemptions[i];if(!e)return;
var cat=e.id?getCatalogItem(e.id):null;
if(cat&&(cat.source==='fixed'||cat.source.indexOf('auto')===0)){toast('Cannot remove auto/fixed items');return}
if(!confirm('Remove '+esc(cat?cat.name:e.name)+'?'))return;
readAll();D.tax_exemptions.splice(i,1);saveD();renderExemptions()}


function setPayrollOverride(month,pi,val){
if(!D.payroll_overrides[month])D.payroll_overrides[month]={};
D.payroll_overrides[month][pi]=val;saveAll()}


function clearPayrollOverride(month,pi){
if(D.payroll_overrides[month]){delete D.payroll_overrides[month][pi];
if(Object.keys(D.payroll_overrides[month]).length===0)delete D.payroll_overrides[month]}
saveAll()}


function toggleEarningsMonth(mi){
var el=document.getElementById('earnings-detail-'+mi);
if(!el)return;
var isOpen=el.style.display!=='none';
document.querySelectorAll('[id^="earnings-detail-"]').forEach(function(d){d.style.display='none'});
document.querySelectorAll('.earnings-row').forEach(function(r){r.classList.remove('active')});
if(!isOpen){el.style.display='';document.getElementById('earnings-row-'+mi).classList.add('active')}}


function renderMonthlyEarnings(){
// Year selector
var _ey=D.tax_year||new Date().getFullYear();
var eyEl=document.getElementById('earnings-year-selector');
if(eyEl){
var eySel='<select class="sel" id="earn-year-sel" onchange="D.tax_year=parseInt(this.value);saveD();simulate();renderMonthlyEarnings();renderTax()">';
var _curYr=new Date().getFullYear();for(var eyi=_curYr-2;eyi<=_curYr+15;eyi++){eySel+='<option value="'+eyi+'"'+(_ey===eyi?' selected':'')+'>'+eyi+'</option>'}
eySel+='</select>';
eyEl.innerHTML='<div style="display:inline-flex;align-items:center;gap:8px;padding:6px 12px;background:var(--bg3);border-radius:var(--radius-sm)"><span style="font-size:9px;text-transform:uppercase;letter-spacing:.04em;color:var(--text3);font-weight:500">Year</span>'+eySel+'</div>'}

// Determine active payroll months
var _maxMo=typeof _payMonthsInTaxYear==='function'?_payMonthsInTaxYear():12;

var cumGross=0;var info=getAnnualTaxableIncome();
var totalGross=0,totalDeduct=0,totalNet=0;
for(var m=1;m<=_maxMo;m++){var p=computePayroll(m);totalGross+=p.gross;totalDeduct+=p.deduct;totalNet+=p.net}

var _annualTax=calcTax(info.taxable).total;
var _mo=_maxMo||12; // Nov 28 2026: monthly averages under each annual figure
var kpiHtml='<div class="kpi"><div class="kpi-label">Annual Gross</div><div class="kpi-val">\u0e3f'+fmt(totalGross)+'</div><div class="kpi-note">เฉลี่ย \u0e3f'+fmt(totalGross/_mo)+'/เดือน'+(_maxMo<12?' · '+_maxMo+' months (to separation)':'')+'</div></div>'+
'<div class="kpi"><div class="kpi-label">Deductions</div><div class="kpi-val text-error">\u0e3f'+fmt(totalDeduct)+'</div><div class="kpi-note">เฉลี่ย \u0e3f'+fmt(totalDeduct/_mo)+'/เดือน</div></div>'+
'<div class="kpi"><div class="kpi-label">Net Pay</div><div class="kpi-val text-primary">\u0e3f'+fmt(totalNet)+'</div><div class="kpi-note">เฉลี่ย \u0e3f'+fmt(totalNet/_mo)+'/เดือน</div></div>'+
'<div class="kpi"><div class="kpi-label">Tax Exemptions</div><div class="kpi-val text-success">-\u0e3f'+fmt(info.exemptions)+'</div><div class="kpi-note">From Tax Exemptions tab</div></div>'+
'<div class="kpi"><div class="kpi-label">Taxable Income</div><div class="kpi-val text-warning">\u0e3f'+fmt(info.taxable)+'</div><div class="kpi-note">Gross - Exemptions</div></div>'+
'<div class="kpi"><div class="kpi-label">Annual Tax</div><div class="kpi-val text-error">\u0e3f'+fmt(_annualTax)+'</div><div class="kpi-note">'+(_annualTax>0?((_annualTax/totalGross*100).toFixed(1))+'% effective':'No tax')+'</div></div>';
document.getElementById('earnings-kpis').innerHTML=kpiHtml;

cumGross=0;
var rows='';
MO.forEach(function(mn,mi){
var monthNum=mi+1;
var isActive=monthNum<=_maxMo;
var pd=computePayrollDetailed(monthNum);
if(isActive)cumGross+=pd.gross;
var estTax=isActive?calcTax(Math.max(0,cumGross-info.exemptions*(mi+1)/12)).total:0;
var hasOverrides=D.payroll_overrides[monthNum]&&Object.keys(D.payroll_overrides[monthNum]).length>0;
var rowStyle=isActive?'':(';opacity:0.3;background:var(--bg3)');
rows+='<tr id="earnings-row-'+mi+'" class="earnings-row" style="cursor:pointer;'+(hasOverrides?'background:rgba(245,158,11,0.05)':'')+rowStyle+(monthNum===12&&isActive?';font-weight:600':'')+'" onclick="toggleEarningsMonth('+mi+')">'+
'<td>'+mn+(hasOverrides?' <span style="font-size:8px;padding:1px 4px;border-radius:6px;background:var(--warning);color:#fff">Edited</span>':'')+(!isActive?' <span style="font-size:8px;color:var(--error)">No payroll</span>':'')+'</td>'+
'<td class="r" style="font-family:var(--mono);font-size:10px">'+(isActive?'\u0e3f'+fmt(pd.gross):'-')+'</td>'+
'<td class="r" style="font-family:var(--mono);font-size:10px;color:var(--error)">'+(isActive?'\u0e3f'+fmt(pd.deduct):'-')+'</td>'+
'<td class="r" style="font-family:var(--mono);font-size:10px;color:var(--primary)">'+(isActive?'\u0e3f'+fmt(pd.net):'-')+'</td>'+
'<td class="r" style="font-family:var(--mono);font-size:10px">'+(isActive?'\u0e3f'+fmt(cumGross):'-')+'</td>'+
'<td class="r" style="font-family:var(--mono);font-size:10px;color:var(--error)">'+(isActive?'\u0e3f'+fmt(estTax):'-')+'</td>'+
'<td style="font-size:10px;color:var(--text3)">'+(isActive?'\u25b6':'')+'</td></tr>';

if(isActive){
rows+='<tr id="earnings-detail-'+mi+'" style="display:none"><td colspan="7" style="padding:0;background:var(--bg2)">'+
'<div style="padding:8px 12px">';
pd.items.forEach(function(it){
var isInc=it.type==='income';
var color=isInc?'var(--success)':'var(--error)';
var sign=isInc?'+':'-';
rows+='<div style="display:flex;align-items:center;gap:6px;padding:3px 0;font-size:10px">'+
'<span style="width:14px;text-align:center;color:'+color+';font-weight:700">'+sign+'</span>'+
'<span style="flex:1">'+esc(it.name)+(it.calc_mode&&it.calc_mode!=='fixed'?' <span style="color:var(--text3);font-size:9px">('+it.calc_mode+')</span>':'')+'</span>';
if(it.overridden){
rows+='<span style="font-size:8px;color:var(--text3);text-decoration:line-through">\u0e3f'+fmt(it.base)+'</span>'+
'<input class="inp inp-num" type="text" value="'+fmt(it.amount)+'" style="width:75px;padding:2px 4px;font-size:10px;border-color:var(--warning);margin:0 4px" '+
'onblur="setPayrollOverride('+monthNum+','+it.idx+',parseFloat(this.value.replace(/,/g,\x27\x27))||0);renderTax()">'+
'<button class="del-btn" title="Reset" style="font-size:9px;padding:1px 4px" onclick="clearPayrollOverride('+monthNum+','+it.idx+');renderTax()">\ud83d\udd04</button>'}
else{
rows+='<span style="font-family:var(--mono);font-size:10px;color:'+color+'">\u0e3f'+fmt(it.amount)+'</span>'+
'<button class="del-btn" title="Override for '+mn+'" style="font-size:9px;padding:1px 4px;margin-left:4px" '+
'onclick="setPayrollOverride('+monthNum+','+it.idx+','+it.amount+');renderTax()">\u270f\ufe0f</button>'}
rows+='</div>'});
rows+='<div style="display:flex;padding:4px 0;margin-top:4px;border-top:1px solid var(--border);font-size:10px;font-weight:700">'+
'<span style="width:14px"></span><span style="flex:1">NET PAY</span>'+
'<span style="font-family:var(--mono);color:var(--primary)">\u0e3f'+fmt(pd.net)+'</span>'+
'<span style="width:28px"></span></div>';
rows+='</div></td></tr>'}});

rows+='<tr style="font-weight:700;background:var(--bg3)"><td>TOTAL'+(_maxMo<12?' ('+_maxMo+' mo)':'')+'</td>'+
'<td class="r" style="font-family:var(--mono);font-size:10px">\u0e3f'+fmt(totalGross)+'</td>'+
'<td class="r" style="font-family:var(--mono);font-size:10px;color:var(--error)">\u0e3f'+fmt(totalDeduct)+'</td>'+
'<td class="r" style="font-family:var(--mono);font-size:10px;color:var(--primary)">\u0e3f'+fmt(totalNet)+'</td>'+
'<td></td>'+
'<td class="r" style="font-family:var(--mono);font-size:10px;color:var(--error)">\u0e3f'+fmt(calcTax(info.taxable).total)+'</td>'+
'<td></td></tr>';
// Nov 28 2026: average per month row
rows+='<tr style="background:var(--bg3);color:var(--text2)"><td>เฉลี่ย/เดือน</td>'+
'<td class="r" style="font-family:var(--mono);font-size:10px">\u0e3f'+fmt(totalGross/_mo)+'</td>'+
'<td class="r" style="font-family:var(--mono);font-size:10px;color:var(--error)">\u0e3f'+fmt(totalDeduct/_mo)+'</td>'+
'<td class="r" style="font-family:var(--mono);font-size:10px;color:var(--primary)">\u0e3f'+fmt(totalNet/_mo)+'</td>'+
'<td></td>'+
'<td class="r" style="font-family:var(--mono);font-size:10px;color:var(--error)">\u0e3f'+fmt(calcTax(info.taxable).total/_mo)+'</td>'+
'<td></td></tr>';

// Tax summary rows
var _withheld=0;
for(var _wm=1;_wm<=_maxMo;_wm++){
try{var _wpr=computePayrollDetailed(_wm);
_wpr.items.forEach(function(p){
if(p.type==='deduction'&&(p.name.toLowerCase().indexOf('tax')>=0||p.name.toLowerCase().indexOf('wht')>=0)){
_withheld+=Math.abs(p.amount)}})}catch(e){}}
var _taxDue=calcTax(info.taxable).total;
var _diff=_withheld-_taxDue;
rows+='<tr style="background:var(--bg3);border-top:2px solid var(--border2)"><td colspan="5" style="font-size:10px;font-weight:600">Tax Withheld (Jan-'+MO[_maxMo-1]+', '+_maxMo+' mo)</td>'+
'<td class="r" style="font-family:var(--mono);font-size:10px;color:var(--error)">\u0e3f'+fmt(_withheld)+'</td><td></td></tr>';
rows+='<tr style="background:var(--bg3)"><td colspan="5" style="font-size:10px;font-weight:600">Tax Due (Jan-'+MO[_maxMo-1]+', after exemptions)</td>'+
'<td class="r" style="font-family:var(--mono);font-size:10px;color:var(--error)">\u0e3f'+fmt(_taxDue)+'</td><td></td></tr>';
if(_withheld>0||_taxDue>0){
var _refundStyle=_diff>0?'color:var(--success)':'color:var(--error)';
var _refundLabel=_diff>0?'Tax Refund':'Tax Owed';
var _refundIcon=_diff>0?'\ud83c\udf89':'\u26a0\ufe0f';
rows+='<tr style="background:'+(_diff>0?'var(--success-bg)':'var(--error-bg)')+';font-weight:700"><td colspan="5" style="font-size:11px">'+_refundIcon+' '+_refundLabel+'</td>'+
'<td class="r" style="font-family:var(--mono);font-size:12px;'+_refundStyle+'">'+(_diff>0?'+':'-')+'\u0e3f'+fmt(Math.abs(_diff))+'</td><td></td></tr>'}

document.getElementById('tax-monthly-body').innerHTML=rows}

// v256 (UI standard, user Oct 30 2026): payroll rows READ-ONLY; ✏️ -> popup -> Save. The popup holds a live
// copy of the row editor (rebuilt via the same payRow) so calc-mode/frequency changes reveal their fields.
function _payRO(){try{['pay-income-body','pay-deduct-body'].forEach(function(bid){var b=document.getElementById(bid);if(!b||!b.querySelectorAll)return;
 b.querySelectorAll('tr[data-pgi]').forEach(function(tr){tr.querySelectorAll('input,select').forEach(function(el){
  var txt;if(el.type==='checkbox'){var s=document.createElement('span');s.textContent=el.checked?'\u2713':'\u2014';s.style.color=el.checked?'var(--success)':'var(--text3)';el.parentNode.replaceChild(s,el);return;}
  txt=el.tagName==='SELECT'?((el.options[el.selectedIndex]||{}).text||''):(el.value||'');
  var d=document.createElement('span');d.textContent=txt||'\u2014';d.style.cssText='font-size:11px;'+(el.getAttribute('data-f')==='name'?'font-weight:600;':'')+(el.classList&&el.classList.contains('inp-num')?'font-family:var(--mono);':'');
  el.parentNode.replaceChild(d,el);});});});}catch(e){console.error('_payRO',e);}}
var _payDraft=null,_payGi=null;
function _payPopupBody(){
 var p=_payDraft;var tmp=document.createElement('table');tmp.innerHTML='<tbody>'+window._payRowFn(Object.assign({},p,{_gi:'__draft'}))+'</tbody>';
 var tds=tmp.querySelectorAll('td');var L=['Name','Amount','Calc','Frequency','Month','EPF','SSO','Tax'];
 var BOX='background:var(--bg2,#fff);border:1px solid var(--border);border-radius:8px;padding:6px 8px;min-width:0',LBL='font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px';
 var h='';for(var k=0;k<tds.length-1;k++){h+='<div style="'+BOX+(k===0?';grid-column:1/-1':'')+'"><div style="'+LBL+'">'+L[k]+'</div>'+tds[k].innerHTML+'</div>';}
 return h.replace(/ onchange="[^"]*"/g,' onchange="payDraftChange(this)"').replace(/data-pi="__draft"/g,'data-pd="1"');}
function payEditOpen(gi,nw){
 var p=nw||D.payroll[gi];if(!p)return;_payGi=nw?-1:gi;_payDraft=JSON.parse(JSON.stringify(p));
 var ov=document.getElementById('pay-edit-ov');if(ov)ov.remove();
 ov=document.createElement('div');ov.id='pay-edit-ov';
 ov.style.cssText='position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px';
 ov.addEventListener('click',function(e){if(e.target===ov)payEditClose();});
 ov.innerHTML='<style>#pay-edit-ov .sel,#pay-edit-ov input:not([type=checkbox]){width:100%!important;box-sizing:border-box}</style><div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(600px,96vw);max-height:90vh;overflow:auto;box-shadow:0 10px 40px rgba(0,0,0,.3)">'+
  '<h3 style="margin:0 0 12px;font-size:14px"><i class="fa-solid fa-'+(nw?'plus':'pen')+'"></i> '+(nw?'New ':'Edit ')+(p.type==='income'?'income':'deduction')+(nw?'':' \u00b7 '+esc(p.name||''))+'</h3>'+
  '<div id="pay-edit-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;font-size:11px">'+_payPopupBody()+'</div>'+
  '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px"><button class="btn btn-ghost" onclick="payEditClose()">Cancel</button><button class="btn btn-primary" onclick="payEditSave()"><i class="fa-solid fa-check"></i> Save</button></div>'+
  '<div style="font-size:9px;color:var(--text3);margin-top:6px;text-align:right">Enter = Save \u00b7 Esc = Cancel</div></div>';
 document.body.appendChild(ov);
 ov.addEventListener('keydown',function(e){if(e.key==='Escape')payEditClose();else if(e.key==='Enter'){e.preventDefault();payEditSave();}});
 setTimeout(function(){var f=ov.querySelector('input');if(f)f.focus();},30);
}
function _payReadDraft(){var ov=document.getElementById('pay-edit-ov');if(!ov)return;var p=_payDraft;
 ov.querySelectorAll('[data-pd]').forEach(function(el){var f=el.getAttribute('data-f');if(!f)return;
  if(el.type==='checkbox'){p[f]=el.checked;return;}var v=el.value;
  if(f==='amount'||f==='sso_cap')p[f]=parseFloat(String(v).replace(/,/g,''))||0;
  else if(f==='epf_pct'||f==='sso_pct')p[f]=parseFloat(v)||0;
  else if(f==='month')p[f]=parseInt(v)||1;
  else p[f]=v;});}
function payDraftChange(el){_payReadDraft();var f=el.getAttribute('data-f');if(f==='calc_mode'||f==='freq'){var g=document.getElementById('pay-edit-grid');if(g)g.innerHTML=_payPopupBody();}}
function payEditClose(){var ov=document.getElementById('pay-edit-ov');if(ov)ov.remove();_payDraft=null;}
function payEditSave(){if(_payDraft==null)return;_payReadDraft();if(!String(_payDraft.name||'').trim()){alert('Please enter a name');return;}var gi=_payGi;if(gi<0){D.payroll.push({});gi=D.payroll.length-1;}var keep=D.payroll[gi];
 Object.keys(_payDraft).forEach(function(k){if(k!=='_gi')keep[k]=_payDraft[k];});
 payEditClose();saveD();renderPayroll();try{if(typeof simulate==='function')simulate();}catch(e){}
 var r=document.querySelector('tr[data-pgi="'+gi+'"]');if(r){r.style.boxShadow='inset 3px 0 0 var(--primary)';r.style.background='var(--primary-bg,rgba(59,130,246,0.06))';}
 if(typeof toast==='function')toast('\u2705 Saved');}
window.payEditOpen=payEditOpen;window.payEditClose=payEditClose;window.payEditSave=payEditSave;window.payDraftChange=payDraftChange;

// UI standard: Tax Exemptions amount inputs read-only in the table; ✏️ -> popup -> Save. Add = top-right button -> popup.
var _exRowHTML={};
function _exRO(){try{var b=document.getElementById('tax-exempt-body');if(!b||!b.querySelectorAll)return;_exRowHTML={};
 b.querySelectorAll('tr[data-exi]').forEach(function(tr){var i=tr.getAttribute('data-exi');_exRowHTML[i]=tr.innerHTML;
  tr.querySelectorAll('input[data-ti]').forEach(function(el){if(el.type==='checkbox')return;var d=document.createElement('span');d.textContent=(el.getAttribute('data-f')==='units'?(el.value||'0'):'\u0e3f'+(el.value||'0'));d.style.cssText='font-family:var(--mono);font-size:10px;font-weight:600';el.parentNode.replaceChild(d,el);});});}catch(e){console.error('_exRO',e);}}
function _exPop(title,inner,saveFn){
 var ov=document.getElementById('ex-edit-ov');if(ov)ov.remove();
 ov=document.createElement('div');ov.id='ex-edit-ov';
 ov.style.cssText='position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px';
 ov.addEventListener('click',function(ev){if(ev.target===ov)exEditClose();});
 ov.innerHTML='<style>#ex-edit-ov .sel,#ex-edit-ov input:not([type=checkbox]){width:100%!important;box-sizing:border-box}</style><div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(460px,96vw);box-shadow:0 10px 40px rgba(0,0,0,.3)">'+
  '<h3 style="margin:0 0 12px;font-size:14px">'+title+'</h3><div style="display:grid;gap:10px;font-size:11px">'+inner+'</div>'+
  '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px"><button class="btn btn-ghost" onclick="exEditClose()">Cancel</button><button class="btn btn-primary" onclick="'+saveFn+'"><i class="fa-solid fa-check"></i> Save</button></div>'+
  '<div style="font-size:9px;color:var(--text3);margin-top:6px;text-align:right">Enter = Save \u00b7 Esc = Cancel</div></div>';
 document.body.appendChild(ov);
 ov.addEventListener('keydown',function(ev){if(ev.key==='Escape')exEditClose();else if(ev.key==='Enter'){ev.preventDefault();var sb=ov.querySelector('button.btn-primary');if(sb)sb.click();}});
 setTimeout(function(){var f=ov.querySelector('input,select');if(f)f.focus();},30);}
function exEditOpen(i){var html=_exRowHTML[i];if(!html)return;var e=D.tax_exemptions[i];var cat=e&&e.id?getCatalogItem(e.id):null;
 var t=document.createElement('table');t.innerHTML='<tbody><tr>'+html.replace(/ onchange="[^"]*"/g,'')+'</tr></tbody>';var tds=t.querySelectorAll('td');
 var amt=tds[1]?tds[1].innerHTML:'';
 _exPop('<i class="fa-solid fa-pen"></i> Edit \u00b7 '+esc(cat?cat.name:(e.name||'')),'<div><div style="font-size:10px;color:var(--text3);margin-bottom:3px">Amount (max '+(tds[2]?tds[2].textContent:'')+')</div>'+amt+'</div>','exEditSave('+i+')');}
function exEditSave(i){var ov=document.getElementById('ex-edit-ov');if(!ov)return;var e=D.tax_exemptions[i];if(!e)return;
 ov.querySelectorAll('[data-ti]').forEach(function(el){var f=el.getAttribute('data-f'),v=pn(el.value);
  if(f==='override')e.override=v===0?null:v;else if(f==='amount'){if(e.source==='manual'||e.editable||true)e.amount=v;}
  else if(f==='units'){e.units=parseInt(el.value)||0;}});
 exEditClose();saveD();renderExemptions();try{if(typeof simulate==='function')simulate();}catch(x){}if(typeof toast==='function')toast('\u2705 Saved');}
function exAddOpen(){_exPop('<i class="fa-solid fa-plus"></i> Add exemption','<div><div style="font-size:10px;color:var(--text3);margin-bottom:3px">Exemption *</div><select class="sel" id="exempt-add-sel">'+(window._exAddOpts||'')+'</select></div>','exAddSave()');}
function exAddSave(){var s=document.getElementById('exempt-add-sel');if(!s||!s.value){alert('Select an exemption type first');return;}var v=s.value;exEditClose();
 var tmp=document.createElement('select');tmp.id='exempt-add-sel';tmp.style.display='none';tmp.innerHTML='<option value="'+v+'" selected></option>';document.body.appendChild(tmp);
 try{addExemption();}finally{tmp.remove();}
 var ni=D.tax_exemptions.length-1;setTimeout(function(){if(_exRowHTML[ni]&&/data-ti/.test(_exRowHTML[ni]))exEditOpen(ni);},60);}
function exEditClose(){var ov=document.getElementById('ex-edit-ov');if(ov)ov.remove();}
window.exEditOpen=exEditOpen;window.exEditSave=exEditSave;window.exAddOpen=exAddOpen;window.exAddSave=exAddSave;window.exEditClose=exEditClose;

// Tax Calculator — step-by-step breakdown (income -> deductions -> net taxable -> tax -> refund)
function _renderTaxBreakdown(info,result,withheld){
var host=document.getElementById('tax-breakdown-area');
if(!host){var anchor=document.getElementById('tax-refund-month-area');if(!anchor)return;
host=document.createElement('div');host.id='tax-breakdown-area';anchor.parentNode.insertBefore(host,anchor.nextSibling)}
var mo=_payMonthsInTaxYear();
var B='\u0e3f';function F(a){return (a<0?'\u2212':'')+B+fmt(Math.abs(a))}
var MN='font-family:var(--mono);font-size:11px;white-space:nowrap';
function line(lbl,amt,sub,col){return '<div style="display:flex;justify-content:space-between;gap:10px;padding:3px 0;font-size:11px"><span>'+lbl+(sub?' <span style="font-size:9px;color:var(--text3)">'+sub+'</span>':'')+'</span><span style="'+MN+(col?';color:'+col:'')+'">'+F(amt)+'</span></div>'}
function card(icon,title,total,col,body,clk){return '<div style="border:1px solid var(--border);border-radius:var(--radius);padding:8px 12px;background:var(--bg2)">'+
'<div'+(clk?' onclick="'+clk+'" title="Click for monthly breakdown"':'')+' style="display:flex;justify-content:space-between;font-weight:700;font-size:11px;padding-bottom:4px;border-bottom:1px solid var(--border);margin-bottom:4px'+(clk?';cursor:pointer':'')+'"><span>'+icon+' '+title+(clk?' <i class="fa-solid fa-magnifying-glass" style="font-size:9px;color:var(--primary)"></i>':'')+'</span><span style="'+MN+';color:'+col+'">'+F(total)+'</span></div>'+body+'</div>'}
// income card
var ib='';
D.payroll.filter(function(p){return p.type==='income'&&p.affects_tax}).forEach(function(p){
var a=0;for(var m=1;m<=mo;m++){if(p.freq==='every_month'||(p.freq==='specific_month'&&p.month===m))a+=p.amount}
if(a)ib+=line(esc(p.name),a,p.freq==='every_month'?'\u00d7 '+mo+' mo':MO[(p.month||1)-1])});
var nonTax=info.gross-info.taxableGross;
if(info.otherIncome&&info.otherIncome.rows)info.otherIncome.rows.forEach(function(r){ib+=line(esc(r.payer||'Other')+' '+esc(r.income_code||''),r.amount||0,fmtDate(r.date))});
if(info.otherIncome&&info.otherIncome.expense>0)ib+='<div style="font-size:9px;color:var(--text3);padding-top:3px">Other-income expense deduction \u2212'+B+fmt(info.otherIncome.expense)+' (included in deductions)</div>';
if(nonTax>0.005)ib+='<div style="font-size:9px;color:var(--text3);padding-top:3px">+ non-taxable income '+B+fmt(nonTax)+' (excluded)</div>';
var cards=card('\ud83d\udcb0','Taxable income',info.taxableGross,'var(--success)',ib,'_taxDetailPop(\'income\')');
var grp={income:['\ud83e\uddfe','Expense & SSO'],personal:['\ud83d\udc6a','Personal & family'],insurance:['\ud83d\udee1\ufe0f','Insurance'],savings:['\ud83d\udcc8','Savings & investment'],housing:['\ud83c\udfe0','Housing & stimulus'],donation:['\ud83e\udd1d','Donations']};
var byG={};D.tax_exemptions.forEach(function(e){var c=e.id?getCatalogItem(e.id):null;var mx=c?c.max:(e.max||0);
var v=e.override!=null?e.override:e.amount;var eff=Math.min(v||0,mx>0?mx:Infinity);if(!(eff>0))return;
var g=(c&&c.group)||'other';(byG[g]=byG[g]||[]).push({n:c?c.name:(e.name||e.id),a:eff,cap:mx,raw:v})});
Object.keys(grp).concat(Object.keys(byG).filter(function(k){return !grp[k]})).forEach(function(g){
var L=byG[g];if(!L)return;var s=0,b='';var gi=grp[g]||['\u2022',g];
L.forEach(function(x){s+=x.a;b+=line(esc(x.n),-x.a,(x.raw>x.a+0.005?'capped from '+B+fmt(x.raw)+' \u00b7 ':'')+(x.cap>0?'max '+B+fmt(x.cap):''),'var(--error)')});
cards+=card(gi[0],gi[1],-s,'var(--error)',b)});
// summary (waterfall)
var d=withheld-result.total;
function sr(lbl,amt,col,big,top,clk){return '<div'+(clk?' onclick="'+clk+'" title="Click for monthly breakdown"':'')+' style="display:flex;justify-content:space-between;padding:5px 0;'+(clk?'cursor:pointer;':'')+(top?'border-top:1px dashed var(--border2);':'')+'font-size:'+(big?'13px;font-weight:700':'11px')+'"><span>'+lbl+(clk?' <i class="fa-solid fa-magnifying-glass" style="font-size:9px;color:var(--primary)"></i>':'')+'</span><span style="'+MN+';font-size:'+(big?'14px':'11px')+(col?';color:'+col:'')+'">'+F(amt)+'</span></div>'}
var sum='<div style="border:1px solid var(--primary);border-radius:var(--radius);padding:10px 14px;background:var(--bg2);position:sticky;top:8px">'+
'<div style="font-weight:700;font-size:12px;margin-bottom:6px">\ud83e\uddee Summary</div>'+
sr('Taxable income',info.taxableGross,'var(--success)',0,0,'_taxDetailPop(\'income\')')+
sr('\u2212 Deductions & allowances',-info.exemptions,'var(--error)')+
sr('= Net taxable income',info.taxable,'var(--warning)',1,1)+
sr('Tax <span style="font-size:9px;color:var(--text3)">(eff. '+result.effective.toFixed(2)+'%)</span>',result.total,'var(--error)')+
sr('\u2212 Withheld (50 Tawi)',-withheld,null,0,0,'_taxDetailPop(\'wht\')')+
sr(d>=0?'\u2705 Refund':'\u26a0\ufe0f Tax owed',Math.abs(d),d>=0?'var(--success)':'var(--error)',1,1)+'</div>';
host.innerHTML='<div style="font-size:12px;font-weight:700;margin:10px 0 6px">\ud83e\uddfe Net Taxable Breakdown</div>'+
'<div style="display:grid;grid-template-columns:minmax(0,2fr) minmax(260px,1fr);gap:10px;align-items:start;margin-bottom:12px">'+
'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:8px">'+cards+'</div>'+sum+'</div>'}

// Click popup: month-by-month source of Taxable income / Tax withheld
function _taxDetailPop(kind){
var mo=_payMonthsInTaxYear(),B='\u0e3f',isInc=kind==='income';
var items=[],rows=[],colTot={},grand=0;
if(isInc){items=D.payroll.filter(function(p){return p.type==='income'&&p.affects_tax}).map(function(p){return p.name})}
for(var m=1;m<=mo;m++){var r={m:m,v:{}},s=0;
if(isInc){D.payroll.forEach(function(p){if(p.type!=='income'||!p.affects_tax)return;
if(p.freq==='every_month'||(p.freq==='specific_month'&&p.month===m)){r.v[p.name]=(r.v[p.name]||0)+p.amount;s+=p.amount}})}
else{try{computePayrollDetailed(m).items.forEach(function(p){var n=(p.name||'').toLowerCase();
if(p.type==='deduction'&&(n.indexOf('tax')>=0||n.indexOf('wht')>=0)){var a=Math.abs(p.amount);if(items.indexOf(p.name)<0)items.push(p.name);r.v[p.name]=(r.v[p.name]||0)+a;s+=a}})}catch(e){}}
r.s=s;grand+=s;rows.push(r)}
var ov=!isInc&&D.tax_actual_override!=null&&D.tax_actual_override!==''&&D.tax_actual_override!==0;
var td='style="font-family:var(--mono);font-size:10px;text-align:right;padding:4px 8px"';
var h='<table class="tbl"><thead><tr><th>Month</th>'+items.map(function(n){return '<th class="r">'+esc(n)+'</th>'}).join('')+'<th class="r">Total</th></tr></thead><tbody>';
rows.forEach(function(r){h+='<tr'+(r.s?'':' style="opacity:.45"')+'><td>'+MO[r.m-1]+' '+(D.tax_year||'')+'</td>'+items.map(function(n){var v=r.v[n]||0;colTot[n]=(colTot[n]||0)+v;return '<td '+td+'>'+(v?B+fmt(v):'\u2013')+'</td>'}).join('')+'<td '+td+'><b>'+B+fmt(r.s)+'</b></td></tr>'});
h+='<tr style="font-weight:700;background:var(--bg3)"><td>TOTAL</td>'+items.map(function(n){return '<td '+td+'>'+B+fmt(colTot[n]||0)+'</td>'}).join('')+'<td '+td+' style="color:var(--primary)">'+B+fmt(grand)+'</td></tr></tbody></table>';
var note=isInc?'Source: Payroll Setup \u2014 income items with \u201cTax\u201d checked, '+mo+' pay month(s) in tax year.':
'Source: Payroll deductions whose name contains \u201ctax\u201d or \u201cwht\u201d.';
if(ov)note+='<div style="margin-top:6px;padding:6px 8px;background:var(--warning-bg);border:1px solid var(--warning);border-radius:var(--radius-sm);color:var(--warning)">\u26a0\ufe0f Manual override active: <b>'+B+fmt(parseFloat(D.tax_actual_override)||0)+'</b> is used instead of the payroll total above.</div>';
var old=document.getElementById('tax-detail-ov');if(old)old.remove();
var o=document.createElement('div');o.id='tax-detail-ov';
o.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:center;justify-content:center';
o.onclick=function(e){if(e.target===o)o.remove()};
o.innerHTML='<div style="background:var(--bg2);border-radius:var(--radius);padding:14px 16px;max-width:90vw;max-height:85vh;overflow:auto;min-width:420px;box-shadow:0 10px 30px rgba(0,0,0,.3)">'+
'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b style="font-size:13px">'+(isInc?'\ud83d\udcb0 Taxable income':'\ud83e\uddfe Tax withheld')+' \u2014 '+(D.tax_year||'')+'</b>'+
'<button class="btn btn-ghost" style="font-size:11px;padding:2px 8px" onclick="document.getElementById(\'tax-detail-ov\').remove()">\u2715</button></div>'+h+
'<div style="font-size:10px;color:var(--text3);margin-top:8px">'+note+'</div></div>';
document.body.appendChild(o)}
window._taxDetailPop=_taxDetailPop;
