var _ganttSort='start';
function setGanttSort(v){_ganttSort=v;if(typeof renderDash==='function')renderDash();}
// ui-dashboard.js — Dashboard & Analysis charts

function renderPeriodBanner(targetId,title){
var el=document.getElementById(targetId);if(!el||!D)return;
var sd=new Date(D.profile.start_date+'T00:00:00'),ed=new Date(D.profile.end_date+'T00:00:00');
var sStr=sd.getDate()+' '+MO[sd.getMonth()]+' '+sd.getFullYear();
var eStr=ed.getDate()+' '+MO[ed.getMonth()]+' '+ed.getFullYear();
var diffMs=ed-sd,diffDays=Math.round(diffMs/86400000);
var diffMo=Math.round(diffDays/30.44);
var spanTxt=diffDays+' days';
if(diffMo>=2)spanTxt=diffMo+' months ('+diffDays+' days)';
el.innerHTML='<div style="display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--primary-bg);border:1px solid var(--primary);border-radius:var(--radius);border-left:4px solid var(--primary)">'+
'<i class="fa-solid fa-calendar-days" style="font-size:16px;color:var(--primary)"></i>'+
'<div style="flex:1">'+
'<div style="font-size:13px;font-weight:700;color:var(--text)">'+(title||'Cash Flow Overview')+'</div>'+
'<div style="font-size:11px;color:var(--text2);margin-top:1px">'+
'<span style="font-weight:600">'+sStr+'</span>'+
' <i class="fa-solid fa-arrow-right" style="font-size:8px;color:var(--text3);margin:0 4px"></i> '+
'<span style="font-weight:600">'+eStr+'</span>'+
'<span style="color:var(--text3);margin-left:8px;font-size:10px">('+spanTxt+')</span></div></div></div>'}

function renderDash(){if(!SIM){var _ka=document.getElementById('kpi-area');if(_ka){var _diag='No simulation yet. ';try{_diag+='D='+(typeof D!=='undefined'&&D?'ok':'MISSING')+', start='+((typeof D!=='undefined'&&D&&D.profile)?D.profile.start_date:'?')+', end='+((typeof D!=='undefined'&&D&&D.profile)?D.profile.end_date:'?');if(window.__SIMERR)_diag+=' | simulate error: '+window.__SIMERR;}catch(_){}_ka.innerHTML='<div class="kpi" style="grid-column:1/-1"><div class="kpi-note" style="color:var(--error);white-space:normal">'+_diag+'</div></div>';}return;}var R=SIM;
try{applyDashLayout()}catch(e){console.warn('applyDashLayout:',e);}
try{renderPeriodBanner('dash-period','Dashboard');}catch(e){console.warn('period banner:',e);}
if(typeof Highcharts==='undefined'){var _cb=document.getElementById('chart-balance'),_cm=document.getElementById('chart-monthly');if(_cb)_cb.innerHTML='<div style="padding:20px;text-align:center;color:var(--text3);font-size:11px">Charts need an internet connection (Highcharts) — reconnect and refresh.</div>';if(_cm)_cm.innerHTML='';}
document.getElementById('kpi-area').innerHTML=
'<div class="kpi"><div class="kpi-label">Starting'+((typeof cmActualCash==='function'&&cmActualCash()!==null)?' <span style="font-size:9px;font-weight:400">(actual)</span>':'')+'</div><div class="kpi-val">฿'+fmt(typeof cmStartCash==='function'?cmStartCash():D.profile.starting_cash)+'</div></div>'+
'<div class="kpi"><div class="kpi-label">Ending</div><div class="kpi-val text-success">฿'+fmt(R.finalB)+'</div></div>'+
'<div class="kpi"><div class="kpi-label">Income</div><div class="kpi-val text-success">฿'+fmt(R.totI)+'</div></div>'+
'<div class="kpi"><div class="kpi-label">Expenses</div><div class="kpi-val text-error">฿'+fmt(R.totE)+'</div></div>'+
'<div class="kpi"><div class="kpi-label">Lowest</div><div class="kpi-val text-warning">฿'+fmt(R.minB)+'</div><div class="kpi-note">'+MO[R.minDt.getMonth()]+' '+R.minDt.getDate()+'</div></div>'+
'<div class="kpi"><div class="kpi-label">Deficit Mo.</div><div class="kpi-val '+(R.def>0?'text-error':'text-success')+'">'+R.def+'</div></div>';
if(typeof Highcharts!=='undefined'){try{
var dk=document.documentElement.classList.contains('dark'),tc=dk?'#e8eaed':'#1a1d27',tc2=dk?'#6b7185':'#7a8098',gc=dk?'#353849':'#d4d7e0',bg2=dk?'#1a1d27':'#fff',sc=dk?'#5b8def':'#4a7aed',ec=dk?'#f87171':'#dc2626',gc2=dk?'#4ade80':'#16a34a',wc=dk?'#fbbf24':'#d97706';
Highcharts.chart('chart-balance',{chart:{type:'areaspline',backgroundColor:'transparent',zooming:{type:'x'}},title:{text:'Daily Cash Balance',style:{color:tc,fontWeight:'600',fontSize:'13px'}},
xAxis:{type:'datetime',labels:{style:{color:tc2,fontSize:'9px'}},lineColor:gc},
yAxis:{title:{text:null},labels:{style:{color:tc2,fontSize:'9px'},formatter:function(){return Highcharts.numberFormat(this.value/1000,0)+'K'}},gridLineColor:gc,plotLines:[{color:wc,width:1,value:15000,dashStyle:'ShortDot'}]},
tooltip:{backgroundColor:bg2,borderColor:gc,style:{color:tc,fontSize:'10px'},xDateFormat:'%A, %b %e, %Y',pointFormat:'฿{point.y:,.2f}'},
series:[{name:'Balance',data:R.cData,color:sc,fillColor:{linearGradient:{x1:0,y1:0,x2:0,y2:1},stops:[[0,sc+'40'],[1,sc+'05']]},lineWidth:2,marker:{enabled:false,states:{hover:{enabled:true,radius:3}}}}],legend:{enabled:false},credits:{enabled:false}});
var mK=Object.keys(R.mAgg).sort(),mL=mK.map(function(k){var a=R.mAgg[k];return MO[a.m]+' '+String(a.y).slice(2)});
Highcharts.chart('chart-monthly',{chart:{type:'column',backgroundColor:'transparent'},title:{text:'Monthly Income vs Expenses',style:{color:tc,fontWeight:'600',fontSize:'13px'}},
xAxis:{categories:mL,labels:{style:{color:tc2,fontSize:'9px'}},lineColor:gc},
yAxis:{title:{text:null},labels:{style:{color:tc2,fontSize:'9px'},formatter:function(){return Highcharts.numberFormat(this.value/1000,0)+'K'}},gridLineColor:gc},
tooltip:{shared:true,backgroundColor:bg2,borderColor:gc,style:{color:tc,fontSize:'10px'},valuePrefix:'฿',valueDecimals:2},
plotOptions:{column:{borderRadius:3,borderWidth:0,groupPadding:.15}},
series:[{name:'Income',data:mK.map(function(k){return Math.round(R.mAgg[k].income*100)/100}),color:gc2},{name:'Expenses',data:mK.map(function(k){return Math.round(R.mAgg[k].expense*100)/100}),color:ec}],
legend:{itemStyle:{color:tc2,fontSize:'10px'}},credits:{enabled:false}});
// Gantt chart
var ganttData=[],cats=[];
// Include Active/Planned, PLUS recently-finished plans whose last period ended within ~40 days
// (so a plan you just finished last period still shows). Recently-finished are drawn muted.
var _now=new Date();var _todayMs=Date.UTC(_now.getFullYear(),_now.getMonth(),_now.getDate());
var _recentMs=_todayMs-40*86400000;
var _ginst=R.allInst.map(function(inst){
var sm=inst.start_month-1,sy=inst.start_year;var em=sm+inst.periods-1,ey=sy;while(em>11){em-=12;ey++}
var dl=cPD(inst.card)||15;
return {inst:inst,start:Date.UTC(sy,sm,1),end:Date.UTC(ey,em,Math.min(dl,dim(ey,em))),amount:inst.total||0};
}).filter(function(g){
var st=g.inst.status||'Active';
if(st==='Active'||st==='Planned')return true;
if(st==='Cancelled')return false;
// Finished (auto or manual): keep only if it ended within the recent window.
return g.end>=_recentMs&&g.end<=_todayMs;
}).map(function(g){g._recent=(g.end<=_todayMs);return g;});
// Sort per user choice
_ginst.sort(function(a,b){
if(_ganttSort==='end')return a.end-b.end||a.start-b.start;
if(_ganttSort==='name')return (a.inst.name||'').localeCompare(b.inst.name||'');
if(_ganttSort==='amount')return b.amount-a.amount;
return a.start-b.start||a.end-b.end;
});
_ginst.forEach(function(g,idx){
var _fin=(g.inst.status==='Finished')||(g.end<=_todayMs&&g.inst.status!=='Active'&&g.inst.status!=='Planned');
cats.push(g.inst.name+(_fin?' ✓':''));
ganttData.push({x:g.start,x2:g.end,y:idx,color:_fin?'#9ca3af':COLORS[idx%COLORS.length],_finished:_fin});
});
var gh=Math.max(200,cats.length*28+60);
document.getElementById('chart-gantt').style.height=gh+'px';
Highcharts.chart('chart-gantt',{chart:{type:'xrange',backgroundColor:'transparent'},title:{text:null},
xAxis:{type:'datetime',labels:{style:{color:tc2,fontSize:'9px'}},lineColor:gc,gridLineWidth:1,gridLineColor:gc,
plotLines:[{color:ec,width:2,value:(function(){var _t=new Date();return Date.UTC(_t.getFullYear(),_t.getMonth(),_t.getDate());})(),dashStyle:'Dash',label:{text:'Today',style:{color:ec,fontSize:'9px'}}}]},
yAxis:{categories:cats,reversed:true,labels:{style:{color:tc2,fontSize:'9px'}},gridLineColor:gc,title:{text:null}},
tooltip:{backgroundColor:bg2,borderColor:gc,style:{color:tc,fontSize:'10px'},
pointFormatter:function(){return '<b>'+this.yCategory+'</b><br/>'+Highcharts.dateFormat('%b %Y',this.x)+' \u2192 '+Highcharts.dateFormat('%b %Y',this.x2)}},
series:[{name:'Installments',data:ganttData,borderRadius:3,pointWidth:16,borderWidth:0,dataLabels:{enabled:false}}],legend:{enabled:false},credits:{enabled:false}});var _gs=document.getElementById('gantt-sort');if(_gs)_gs.value=_ganttSort;}catch(e){console.warn('dash charts:',e);}}}

// === ANALYSIS ===

function renderAnalysis(){if(!SIM)return;var R=SIM;
renderPeriodBanner('analysis-period','Expense Analysis');
var dk=document.documentElement.classList.contains('dark'),tc=dk?'#e8eaed':'#1a1d27',tc2=dk?'#6b7185':'#7a8098',gc=dk?'#353849':'#d4d7e0',bg2=dk?'#1a1d27':'#fff';
// Pie
var pieData=Object.keys(R.typeExp).sort().map(function(t,i){return{name:(typeof typeName==='function'?typeName(t):t),_id:t,y:Math.round(R.typeExp[t]*100)/100,color:COLORS[i%COLORS.length]}}).filter(function(d){return d.y>0});
Highcharts.chart('chart-pie',{chart:{type:'pie',backgroundColor:'transparent'},title:{text:null},
tooltip:{backgroundColor:bg2,borderColor:gc,style:{color:tc,fontSize:'10px'},pointFormat:'<b>฿{point.y:,.2f}</b> ({point.percentage:.1f}%)'},
plotOptions:{pie:{allowPointSelect:true,cursor:'pointer',borderWidth:0,innerSize:'45%',
dataLabels:{enabled:true,format:'{point.name}: {point.percentage:.1f}%',style:{color:tc2,fontSize:'10px',textOutline:'none'}}}},
series:[{name:'Expenses',data:pieData}],credits:{enabled:false}});
// Stacked bar by type per month
var mK=Object.keys(R.mAgg).sort(),mL=mK.map(function(k){var a=R.mAgg[k];return MO[a.m]+' '+String(a.y).slice(2)});
var allTypes=Object.keys(R.typeExp).sort();
var series=allTypes.map(function(t,ti){return{name:(typeof typeName==='function'?typeName(t):t),data:mK.map(function(k){return Math.round((R.mAgg[k].byType[t]||0)*100)/100}),color:COLORS[ti%COLORS.length]}});
Highcharts.chart('chart-type-bar',{chart:{type:'column',backgroundColor:'transparent'},title:{text:null},
xAxis:{categories:mL,labels:{style:{color:tc2,fontSize:'9px'}},lineColor:gc},
yAxis:{title:{text:null},labels:{style:{color:tc2,fontSize:'9px'},formatter:function(){return Highcharts.numberFormat(this.value/1000,0)+'K'}},gridLineColor:gc,stackLabels:{enabled:false}},
tooltip:{shared:true,backgroundColor:bg2,borderColor:gc,style:{color:tc,fontSize:'10px'},valuePrefix:'฿',valueDecimals:2},
plotOptions:{column:{stacking:'normal',borderRadius:2,borderWidth:0}},series:series,
legend:{itemStyle:{color:tc2,fontSize:'10px'}},credits:{enabled:false}});
// Summary table
var nMo=mK.length||1;
document.getElementById('type-summary-body').innerHTML=(function(){
var typeItems={};
D.monthly.forEach(function(m){var t=m.type||'Other';if(!typeItems[t])typeItems[t]=[];
typeItems[t].push({name:m.name,freq:'Monthly',amount:m.amount,annual:m.amount*12,card:m.card||'',direction:m.direction||'expense'})});
D.yearly.forEach(function(y){var t=y.type||'Other';if(!typeItems[t])typeItems[t]=[];
typeItems[t].push({name:y.name,freq:'Yearly',amount:y.amount,annual:y.amount,card:y.card||'',direction:y.direction||'expense'})});
allInstallments().filter(function(x){return x.status==='Active'||x.status==='Planned'}).forEach(function(x){
var t=x.type||'Other';if(!typeItems[t])typeItems[t]=[];
typeItems[t].push({name:x.name,freq:'Installment',amount:x.per_period,annual:x.per_period*12,card:x.card||'',direction:'expense'})});
return pieData.sort(function(a,b){return b.y-a.y}).map(function(d,di){
var pct=(d.y/R.totE*100).toFixed(1);
var items=(typeItems[d._id]||typeItems[d.name]||[]).sort(function(a,b){return b.annual-a.annual});
var detail='';
if(items.length>0){
detail='<tr id="type-detail-'+di+'" style="display:none"><td colspan="4" style="padding:0;background:var(--bg2)"><div style="padding:6px 12px">';
items.forEach(function(it){
var dirBadge=it.direction==='income'?'<span style="font-size:8px;padding:1px 4px;border-radius:6px;background:var(--success);color:#fff;margin-right:4px">Income</span>':'';
detail+='<div style="display:flex;align-items:center;gap:6px;padding:2px 0;font-size:10px">'+dirBadge+
'<span style="flex:1">'+esc(it.name)+'</span>'+
'<span style="font-size:9px;color:var(--text3);min-width:55px">'+it.freq+'</span>'+
(it.card?'<span style="font-size:9px;color:var(--text3);min-width:65px">'+esc(it.card)+'</span>':'')+
'<span style="font-family:var(--mono);font-size:10px;min-width:70px;text-align:right">\u0e3f'+fmt(it.amount)+(it.freq==='Monthly'?'/mo':it.freq==='Yearly'?'/yr':'/mo')+'</span></div>'});
detail+='</div></td></tr>'}
return '<tr style="cursor:pointer" onclick="var d=document.getElementById(\'type-detail-'+di+'\');if(d)d.style.display=d.style.display===\'none\'?\'\':\'none\'"><td>\u25b6 '+esc(d.name)+' <span style="font-size:9px;color:var(--text3)">('+items.length+')</span></td><td class="r" style="font-family:var(--mono);font-size:10px">\u0e3f'+fmt(d.y)+'</td><td class="r" style="font-family:var(--mono);font-size:10px">'+pct+'%</td><td class="r" style="font-family:var(--mono);font-size:10px">\u0e3f'+fmt(d.y/nMo)+'</td></tr>'+detail}).join('')+
'<tr style="font-weight:700;background:var(--bg3)"><td>TOTAL</td><td class="r" style="font-family:var(--mono);font-size:10px">\u0e3f'+fmt(R.totE)+'</td><td class="r">100%</td><td class="r" style="font-family:var(--mono);font-size:10px">\u0e3f'+fmt(R.totE/nMo)+'</td></tr>'})()
renderCardAn()}


function swAn(el,tab){
el.parentElement.querySelectorAll('.sub-tab').forEach(function(t){t.classList.remove('active')});el.classList.add('active');
document.querySelectorAll('#tab-analysis .sub-panel').forEach(function(p){p.classList.remove('active')});
document.getElementById('an-'+tab).classList.add('active');
if(tab==='card'){renderCardAn()}else{renderAnalysis()}}



function renderCardAn(){if(!SIM)return;var R=SIM;
var dk=document.documentElement.classList.contains('dark'),tc=dk?'#e8eaed':'#1a1d27',tc2=dk?'#6b7185':'#7a8098',gc=dk?'#353849':'#d4d7e0',bg2=dk?'#1a1d27':'#fff';
var cD=Object.keys(R.cardExp).sort().map(function(c,i){return{name:c,y:Math.round(R.cardExp[c]*100)/100,color:COLORS[i%COLORS.length]}}).filter(function(d){return d.y>0});
Highcharts.chart('chart-card-pie',{chart:{type:'pie',backgroundColor:'transparent'},title:{text:null},
tooltip:{backgroundColor:bg2,borderColor:gc,style:{color:tc,fontSize:'10px'},pointFormat:'<b>{point.y:,.2f}</b> ({point.percentage:.1f}%)'},
plotOptions:{pie:{allowPointSelect:true,cursor:'pointer',borderWidth:0,innerSize:'45%',
dataLabels:{enabled:true,format:'{point.name}: {point.percentage:.1f}%',style:{color:tc2,fontSize:'9px',textOutline:'none'}}}},
series:[{name:'By Card',data:cD}],credits:{enabled:false}});
var mK=Object.keys(R.mAgg).sort(),mL=mK.map(function(k){var a=R.mAgg[k];return MO[a.m]+' '+String(a.y).slice(2)});
var allC=Object.keys(R.cardExp).sort();
var cS=allC.map(function(c,ci){return{name:c,data:mK.map(function(k){return Math.round((R.mAgg[k].byCard[c]||0)*100)/100}),color:COLORS[ci%COLORS.length]}});
Highcharts.chart('chart-card-bar',{chart:{type:'column',backgroundColor:'transparent'},title:{text:null},
xAxis:{categories:mL,labels:{style:{color:tc2,fontSize:'9px'}},lineColor:gc},
yAxis:{title:{text:null},labels:{style:{color:tc2,fontSize:'9px'},formatter:function(){return Highcharts.numberFormat(this.value/1000,0)+'K'}},gridLineColor:gc},
tooltip:{shared:true,backgroundColor:bg2,borderColor:gc,style:{color:tc,fontSize:'10px'},valuePrefix:'฿',valueDecimals:2},
plotOptions:{column:{stacking:'normal',borderRadius:2,borderWidth:0}},series:cS,
legend:{itemStyle:{color:tc2,fontSize:'9px'}},credits:{enabled:false}});
var nMo=mK.length||1;var bd=getCardBreakdown();
var el3=document.getElementById('card-summary-body');if(el3){var rows='';
cD.sort(function(a,b){return b.y-a.y}).forEach(function(d){
var pct=(d.y/R.totE*100).toFixed(1);
rows+='<tr style="cursor:pointer" onclick="togInstMonth(this)">';
rows+='<td><span class="arr" style="font-size:8px;color:var(--text3)">\u25b6</span> '+esc(d.name)+'</td>';
rows+='<td class="r" style="font-family:var(--mono);font-size:10px">\u0e3f'+fmt(d.y)+'</td>';
rows+='<td class="r" style="font-family:var(--mono);font-size:10px">'+pct+'%</td>';
rows+='<td class="r" style="font-family:var(--mono);font-size:10px">\u0e3f'+fmt(d.y/nMo)+'</td></tr>';
rows+='<tr class="acc-body"><td colspan="4" style="padding:0"><div style="padding:4px 8px 4px 28px;background:var(--bg3)">';
var cb=bd[d.name]||{monthly:[],yearly:[],installments:[]};
if(cb.monthly.length){rows+='<div style="font-size:9px;font-weight:600;color:var(--text3);padding:4px 0 2px">MONTHLY RECURRING</div>';
cb.monthly.forEach(function(it){var cls=it.direction==='income'?'color:var(--success)':'';
rows+='<div style="display:flex;gap:6px;padding:1px 0;font-size:10px;'+cls+'"><span style="flex:1">'+esc(it.name)+'</span><span style="font-family:var(--mono);min-width:70px;text-align:right">\u0e3f'+fmt(it.amount)+'/mo</span></div>'})}
if(cb.yearly.length){rows+='<div style="font-size:9px;font-weight:600;color:var(--text3);padding:4px 0 2px">YEARLY RECURRING</div>';
cb.yearly.forEach(function(it){var cls=it.direction==='income'?'color:var(--success)':'';var badge=it.pay_mode==='installment'?'<span class="tag tag-auto" style="font-size:7px;margin-left:4px">Installment</span>':'';
rows+='<div style="display:flex;gap:6px;padding:1px 0;font-size:10px;'+cls+'"><span style="flex:1">'+esc(it.name)+badge+'</span><span style="font-family:var(--mono);min-width:70px;text-align:right">\u0e3f'+fmt(it.amount)+'</span></div>'})}
if(cb.installments.length){rows+='<div style="font-size:9px;font-weight:600;color:var(--text3);padding:4px 0 2px">INSTALLMENTS</div>';
cb.installments.forEach(function(it){
rows+='<div style="display:flex;gap:6px;padding:1px 0;font-size:10px"><span style="flex:1">'+esc(it.name)+'</span><span style="font-size:8px;padding:0 4px;border-radius:4px;background:var(--bg);color:var(--text3);font-family:var(--mono)">'+it.periods+' periods</span><span style="font-family:var(--mono);min-width:70px;text-align:right">\u0e3f'+fmt(it.per_period)+'/mo</span><span style="font-family:var(--mono);min-width:80px;text-align:right;color:var(--text2)">\u0e3f'+fmt(it.total)+' total</span></div>'})}
if(!cb.monthly.length&&!cb.yearly.length&&!cb.installments.length){rows+='<div style="font-size:10px;color:var(--text3);padding:4px">No items found</div>'}
rows+='</div></td></tr>'});
rows+='<tr style="font-weight:700;background:var(--bg3)"><td>TOTAL</td><td class="r" style="font-family:var(--mono);font-size:10px">\u0e3f'+fmt(R.totE)+'</td><td class="r">100%</td><td class="r" style="font-family:var(--mono);font-size:10px">\u0e3f'+fmt(R.totE/nMo)+'</td></tr>';
el3.innerHTML=rows}}

// === TIMELINE ===

// ===== DASHBOARD CALENDAR (monthly view: bills + to-do tasks per date) =====
var _dashCalMonth=''; // 'YYYY-MM'; '' = current month
var _dashCalCache=[],_dashCalDays=[]; // per-render cache of occurrences/tasks for click-to-expand
var _dashCalShowDone=(function(){try{var v=localStorage.getItem('cm_cal_show_done');if(v!==null)return v==='1';return false;}catch(e){return false;}})(); // calendar: show done/cancelled tasks
var _dashCalShowPaid=(function(){try{var v=localStorage.getItem('cm_cal_show_paid');if(v!==null)return v==='1';return false;}catch(e){return false;}})(); // calendar: show paid bills
function dashCalToggleDone(cb){_dashCalShowDone=!!cb.checked;try{localStorage.setItem('cm_cal_show_done',_dashCalShowDone?'1':'0');}catch(e){}renderDashCalendar();}
function dashCalTogglePaid(cb){_dashCalShowPaid=!!cb.checked;try{localStorage.setItem('cm_cal_show_paid',_dashCalShowPaid?'1':'0');}catch(e){}renderDashCalendar();}
var _dashCalShowAuto=(function(){try{return localStorage.getItem('cm_cal_show_auto')==='1';}catch(e){return false;}})(); // calendar: whether to show auto-pay bills
var _dashCalShowBills=true; // calendar: whether to show bills at all
var _dashCalShowTasks=true; // calendar: whether to show to-do tasks
function dashCalNav(delta){
var base=_dashCalMonth||(function(){var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2);})();
var y=parseInt(base.slice(0,4),10),m=parseInt(base.slice(5,7),10)-1;
m+=delta;while(m<0){m+=12;y--;}while(m>11){m-=12;y++;}
_dashCalMonth=y+'-'+('0'+(m+1)).slice(-2);
renderDashCalendar();
}
function dashCalToday(){_dashCalMonth='';renderDashCalendar();}
/* Refresh: re-read the latest saved data (edits made in other tabs/pages), re-sync utility bills,
   re-run the forecast, then redraw. Keeps the month you are viewing. */
function dashCalRefresh(){
  var keep=_dashCalMonth;
  var go=function(){
    try{ if(typeof loadD==='function') loadD(); }catch(e){ console.error('dashCalRefresh loadD:',e); }
    try{ if(typeof utilAutoSyncPlanned==='function') utilAutoSyncPlanned(); }catch(e){ console.error('dashCalRefresh util:',e); }
    try{ if(typeof simulate==='function') simulate(); }catch(e){ console.error('dashCalRefresh simulate:',e); }
    _dashCalMonth=keep;
    try{ if(typeof renderDashBills==='function') renderDashBills(); }catch(e){}
    try{ if(typeof renderDashTodos==='function') renderDashTodos(); }catch(e){}
    renderDashCalendar();
    if(typeof toast==='function') toast('Calendar refreshed');
  };
  // also pick up new bills written by run_utility.bat since the page was opened
  if(typeof utilReloadLog==='function'){ utilReloadLog().then(go, go); } else { go(); }
}
var _dashCalShowHol=(function(){try{return localStorage.getItem('cm_cal_show_hol')!=='0';}catch(e){return true;}})();
var _dashCalShowBDL=(function(){try{return localStorage.getItem('cm_cal_show_bdl')==='1';}catch(e){return false;}})();
var _dashCalShowTDL=(function(){try{return localStorage.getItem('cm_cal_show_tdl')==='1';}catch(e){return false;}})();
function _calfPill(txt,on,fn,tip,dis){
return '<button type="button" onclick="'+fn+'" title="'+tip+'" style="font-size:10px;line-height:1;padding:4px 9px;border-radius:999px;cursor:pointer;white-space:nowrap;border:1px solid '+(on?'var(--primary)':'var(--border)')+';background:'+(on?'var(--primary)':'transparent')+';color:'+(on?'#fff':'var(--text3)')+(dis?';opacity:.4':'')+'">'+txt+'</button>';}
function dashCalPill(k){
function st(n,v){try{localStorage.setItem(n,v?'1':'0');}catch(e){}}
if(k==='bills')_dashCalShowBills=!_dashCalShowBills;
else if(k==='tasks')_dashCalShowTasks=!_dashCalShowTasks;
else if(k==='auto'){_dashCalShowAuto=!_dashCalShowAuto;try{localStorage.setItem('cm_cal_show_auto',_dashCalShowAuto?'1':'0');}catch(e){}}
else if(k==='paid'){_dashCalShowPaid=!_dashCalShowPaid;st('cm_cal_show_paid',_dashCalShowPaid);}
else if(k==='done'){_dashCalShowDone=!_dashCalShowDone;st('cm_cal_show_done',_dashCalShowDone);}
else if(k==='bdl'){_dashCalShowBDL=!_dashCalShowBDL;st('cm_cal_show_bdl',_dashCalShowBDL);}
else if(k==='hol'){_dashCalShowHol=!_dashCalShowHol;st('cm_cal_show_hol',_dashCalShowHol);}
else if(k==='tdl'){_dashCalShowTDL=!_dashCalShowTDL;st('cm_cal_show_tdl',_dashCalShowTDL);}
renderDashCalendar();}
function dashCalToggleAuto(cb){_dashCalShowAuto=!!cb.checked;renderDashCalendar();}
function dashCalToggleBills(cb){_dashCalShowBills=!!cb.checked;renderDashCalendar();}
function dashCalToggleTasks(cb){_dashCalShowTasks=!!cb.checked;renderDashCalendar();}

// Nov 1 2026: Calendar item style — Setup option. A=plain text (default), B=full pill, C=soft chip.
function calStyle(){try{return localStorage.getItem('cm_cal_style')||'A';}catch(e){return 'A';}}
function setCalStyle(v){try{localStorage.setItem('cm_cal_style',v);}catch(e){}_calApplyStyle();try{renderDashCalendar();}catch(e){}}
function _calApplyStyle(){window._calMaxLines=(calStyle()==='A')?6:5;var s=document.getElementById('cm-calstyle-css');if(!s){s=document.createElement('style');s.id='cm-calstyle-css';document.head.appendChild(s);}
 var v=calStyle(),b='#dash-calendar .cl-it';
 if(v==='B')s.textContent=b+'{display:block;border-radius:999px;padding:1px 7px!important;margin:0 0 2px;line-height:1.5!important;background:var(--bg3);border:1px solid transparent}'+
  b+'.cl-task{background:rgba(59,130,246,.12)}'+b+'.cl-inc{background:rgba(16,185,129,.14)}'+b+'.cl-stm{background:rgba(147,51,234,.12)}'+b+'.cl-ovd{background:rgba(239,68,68,.12)}'+b+'.cl-auto{background:var(--bg3)}'+b+'.cl-dl{background:rgba(217,119,6,.13)}'+b+'.cl-done{background:transparent;border-color:var(--border)}';
 else if(v==='C')s.textContent=b+'{display:block;border-radius:4px;padding:1px 5px!important;margin:0 0 2px;line-height:1.5!important;background:var(--bg3);border-left:3px solid var(--border)}'+
  b+'.cl-task{border-left-color:#3b82f6}'+b+'.cl-inc{border-left-color:#10b981}'+b+'.cl-stm{border-left-color:#9333ea}'+b+'.cl-ovd{border-left-color:#ef4444}'+b+'.cl-auto{border-left-color:#9ca3af}'+b+'.cl-dl{border-left-color:#d97706}'+b+'.cl-done{border-left-color:var(--border);background:transparent}';
 else s.textContent='';}

window.calStyle=calStyle;window.setCalStyle=setCalStyle;

function renderDashCalendar(){_calApplyStyle();
var el=document.getElementById('dash-calendar');if(!el)return;
if(!D){el.innerHTML='';return;}
var now=new Date();now.setHours(0,0,0,0);
var base=_dashCalMonth||(now.getFullYear()+'-'+('0'+(now.getMonth()+1)).slice(-2));
var y=parseInt(base.slice(0,4),10),m=parseInt(base.slice(5,7),10)-1;
var first=new Date(y,m,1),last=new Date(y,m+1,0);
var daysIn=last.getDate();
// Bills for the month (by orig_due — the real bill day, un-shifted)
var occ=[];
// Fetch a WIDER window (prev month 1st .. next month last day). billOccurrences windows by the
// PAYMENT date, but a card-charged bill's payment can shift into an adjacent month while its real
// bill day (orig_due) stays in THIS month. Fetching neighbors ensures we still catch it; the cell
// filter below places each occurrence by orig_due within the visible month.
try{if(typeof billOccurrences==='function')occ=billOccurrences(new Date(y,m-1,1),new Date(y,m+2,0,23,59,59));}catch(e){occ=[];}
var billByDay={},prevByDay={},nextByDay={};
_dashCalCache=[];_dashCalDays=[]; // cache occurrences for click-to-expand popups (index = _calIdx)
// dayStatus[day] tracks the most urgent ACTION needed that day (for cell highlight):
// 2=overdue unpaid manual, 1=due-today unpaid manual. Auto/paid charges need no action.
var dayStatus={};
var _calToday=new Date();_calToday.setHours(0,0,0,0);
var _prevY=(m===0?y-1:y),_prevM=(m===0?11:m-1);
var _nextY=(m===11?y+1:y),_nextM=(m===11?0:m+1);
// v303: a charge that is PAID gets folded into its card statement and drops out of the top-level list,
// so it vanished from the calendar. Re-surface every statement child on its own date (display-only,
// excluded from totals like other _surfaced rows), marked paid when folded/paid. Hide-done controls it.
(function(){var seen={};occ.forEach(function(o){if(o._surfaced){var dd=o.orig_due||o.due;if(dd)seen[(o.key||o.name)+'|'+dd.toDateString()]=1;}});
var extra=[];occ.forEach(function(s){if(s.kind!=='Card Statement'||!Array.isArray(s.children))return;
s.children.forEach(function(ch){var dd=ch.orig_due||ch.due;if(!(dd instanceof Date))return;var k=(ch.key||ch.name)+'|'+dd.toDateString();if(seen[k])return;seen[k]=1;
var c=Object.assign({},ch,{_surfaced:true,_inStmtCard:s.card,_calFromStmt:true});
var _t0=new Date();_t0.setHours(0,0,0,0);var _isIA=(ch.kind==='Installment'||String(ch.key||'').indexOf('I|')===0||ch.auto_pay);
// v306: installments/auto charges are 'paid' only once their cut date has actually arrived.
if(_isIA?(dd<=_t0&&(ch._paidFold||ch.paid||s.paid)):(ch._paidFold||ch.paid||s.paid))c.paid=true;else{c.paid=false;c._paidFold=false;}
extra.push(c);});});
Array.prototype.push.apply(occ,extra);})();
occ.forEach(function(o){
var d=o.orig_due||o.due;if(!d)return;
// Optional filter: hide ALL bills when the user unchecks "Bills".
if(!_dashCalShowBills)return;
// Optional filter: hide auto-pay bills when the user unchecks "Show auto".
if(!_dashCalShowAuto&&o.auto_pay&&!(typeof window.instNotStarted==='function'&&window.instNotStarted(o)))return; // Nov 28 2026: not-started installment is never hidden as "auto"
var oy=d.getFullYear(),om=d.getMonth(),day=d.getDate();
// Bucket into current / previous / next month (adjacent-month bills fill the faded edge cells).
var bucket=null;
if(oy===y&&om===m)bucket=billByDay;
else if(oy===_prevY&&om===_prevM)bucket=prevByDay;
else if(oy===_nextY&&om===_nextM)bucket=nextByDay;
else return;
// A consolidated statement's individual charges are surfaced as _surfaced rows; we DO show them
// (so manual bills like AIS appear on their own due date), but exclude them from the month total.
var idx=_dashCalCache.push(o)-1;o._calIdx=idx;
(bucket[day]=bucket[day]||[]).push(o);
// Action highlight: only for CURRENT-month charges that need a manual tap (not auto, not paid, not statements).
if(bucket===billByDay&&typeof billStatus==='function'&&o.kind!=='Card Statement'&&!o.auto_pay){
var st=billStatus(o,_calToday);
if(st==='overdue')dayStatus[day]=Math.max(dayStatus[day]||0,2);
else if(st==='due'){var diff=Math.round((d-_calToday)/86400000);if(diff===0)dayStatus[day]=Math.max(dayStatus[day]||0,1);}
}
});
// Bill-line HTML (shared by current-month cells and faded adjacent cells). `muted` dims adjacent-month bills.
// v299: inside each calendar cell, pending (unpaid / not done) items on top, paid / done / cancelled at the bottom.
function _calIsPaid(o){if(!o)return false;var _d=o.orig_due||o.due;if((o.kind==='Installment'||String(o.key||'').indexOf('I|')===0)&&_d instanceof Date&&_d>_calToday)return false;return !!(o.paid||(typeof billStatus==='function'&&(function(){var s=billStatus(o,_calToday);return s==='paid'||s==='auto_paid';})()));}
// v307: Due -> Deadline range bars. A bill/task with a deadline later than its due date is drawn as
// a bar spanning every day from due to deadline (start cell shows the name, end cell shows ⏰).
function _calISO(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function _calBillDL(o){
 try{if(o.deadline instanceof Date&&!isNaN(o.deadline))return o.deadline;
 if(o.kind==='Card Statement'||!o.key||typeof _billDeadline!=='function')return null;
 var nm=String(o.key).split('|')[1]||o.name;var pool=o.kind==='Yearly'?D.yearly:(o.kind==='Planned'?D.planned:D.monthly);
 var def=(pool||[]).find(function(x){return x.name===nm;});if(!def)return null;
 var d=o.orig_due||o.due;return d?_billDeadline(def,d):null;}catch(e){return null;}}
function _calTaskDL(t){return (t.deadline_date&&/^\d{4}-\d{2}-\d{2}$/.test(t.deadline_date))?t.deadline_date:'';}
function _calBar(seg,muted){
 var it=seg.it,isT=seg.task;var done=isT?it.done:_calIsPaid(it);
 if(isT?(!_dashCalShowTDL||!_dashCalShowTasks):(!_dashCalShowBDL||!_dashCalShowBills))return '';   // Nov 18 2026: parent pill off hides its deadlines too
 if(isT&&!_dashCalShowDone&&done)return '';if(!isT&&!_dashCalShowPaid&&done)return '';
 var col=done?'var(--text3)':(seg.late?'var(--error)':'#d97706');
 var idx=isT?_dashCalCache.push({_isTask:true,task:it})-1:it._calIdx;
 return '<div class="cl-it cl-dl'+(seg.late&&!done?' cl-ovd':'')+(done?' cl-done':'')+'" onclick="event.stopPropagation();dashCalShow('+idx+')" title="\u23f0 Deadline: '+esc((isT?it.title:it.name)||'')+' (due '+seg.due+')" style="cursor:pointer;font-size:9px;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:'+col+(seg.late&&!done?';font-weight:700':'')+(done?';opacity:.45;text-decoration:line-through':'')+(muted?';opacity:.6':'')+'">\u23f0 '+esc((isT?it.title:it.name)||'')+'</div>';}
var CAL_MAX=6;   // Nov 2 2026: fixed cell height, show up to 6 lines then "+N more" (Google-Calendar style)
function _calCell(bills,tasks,muted,iso,dk){
var B=(bills||[]).filter(function(o){return !o._calRange;}),T=_calTaskSort((tasks||[]).filter(function(t){return !t._calRange;})),L=[];
var bars=(iso&&window._calRanges&&window._calRanges[iso])||[];bars=bars.slice().sort(function(a,b){return a.order-b.order;});
var push=function(s){if(s)L.push(s);};
B.forEach(function(o){if(!_calIsPaid(o)&&!o.auto_pay)push(_calBillLine(o,muted));});
B.forEach(function(o){if(!_calIsPaid(o)&&o.auto_pay)push(_calBillLine(o,muted));});
T.forEach(function(t){if(!t.done)push(_calTaskLine(t,muted));});
bars.forEach(function(s){var dn=s.task?s.it.done:_calIsPaid(s.it);if(!dn)push(_calBar(s,muted));});
bars.forEach(function(s){var dn=s.task?s.it.done:_calIsPaid(s.it);if(dn)push(_calBar(s,muted));});
B.forEach(function(o){if(_calIsPaid(o))push(_calBillLine(o,muted));});
T.forEach(function(t){if(t.done)push(_calTaskLine(t,muted));});
var max=(window._calMaxLines||CAL_MAX);if(L.length<=max)return L.join('');
var shown=L.slice(0,max-1).join(''),rest=L.length-(max-1);
return shown+'<div class="cl-more" onclick="event.stopPropagation();'+(dk!=null?'dashCalDay('+dk+',event)':'')+'" style="cursor:pointer;font-size:9px;font-weight:700;color:var(--text2);padding:1px 6px;border-radius:6px" onmouseover="this.style.background=\'var(--bg3)\'" onmouseout="this.style.background=\'\'">+'+rest+' more</div>';
}
function _calBillLine(o,muted){
var auto=o.auto_pay?' <span style="color:var(--text3)" title="auto-pay">\ud83e\udd16</span>':'';
var _isPaid=_calIsPaid(o);
// Income receivables render green (received or not); expenses red unless auto/paid (grey).
var col=o._income?'#10b981':((o.auto_pay||_isPaid)?'var(--text3)':'var(--error)');
var paidMark=_isPaid?' <span style="color:var(--text3)" title="paid">\u2713</span>':'';
if(!_dashCalShowPaid&&_isPaid)return '';
var _paidFade=_isPaid?';opacity:.45;text-decoration:line-through':'';  // v291: paid bills fade + strike so they drop focus
var isStmt=(o.kind==='Card Statement'&&o.children&&o.children.length);
var caret=isStmt?'<span style="color:var(--text3);font-size:8px">\u25b8</span> ':'';
var bic=(typeof _billIcon==='function')?_billIcon(o):'';
var perLbl=(o.kind==='Installment'&&o.info)?' <span style="color:var(--text3);font-size:8px">'+esc(o.info)+'</span>':'';
var _scn=(function(r){r=r||'';try{return (typeof cardDisplayName==='function'?cardDisplayName(r):'')||r;}catch(e){return r;}})(o._inStmtCard||o.card);
var stmtNote=o._surfaced?' <span style="color:var(--text3);font-size:8px" title="also included in the '+esc(_scn)+' statement">\u21b3'+esc(_scn)+'</span>':'';
return '<div onclick="event.stopPropagation();dashCalShow('+o._calIdx+')" title="'+esc(o.name)+(o.kind==='Installment'&&o.info?' '+esc(o.info):'')+' \u00b7 '+(o._income?'+':'')+'\u0e3f'+fmt(o.amount||0)+(o._income?' (receivable)':(o.auto_pay?' (auto)':''))+(isStmt?' \u00b7 click for breakdown':' \u00b7 click for details')+'" class="cl-it cl-bill'+(o._income?' cl-inc':'')+(_calIsPaidG&&_calIsPaidG(o)?' cl-done':'')+(isStmt?' cl-stm':'')+'" style="cursor:pointer;font-size:9px;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:'+col+(muted?';opacity:.7':'')+_paidFade+'">'+caret+bic+' '+esc(o.name)+perLbl+stmtNote+auto+paidMark+' <span style="color:'+(o._income?'#10b981':'var(--text3)')+'">'+(o._income?'+':'')+'\u0e3f'+fmt(o.amount||0)+'</span></div>';
}
// Tasks for the month (by due_date) — plus adjacent months for the faded edge cells.
var taskByDay={},prevTaskByDay={},nextTaskByDay={};
// Is the calendar currently showing the real current month? (ASAP tasks pin to today's cell only then.)
var _viewingThisMonth=(y===now.getFullYear()&&m===now.getMonth());
var _todayDom=now.getDate();
(D.todos||[]).forEach(function(t){
if(t.done)return;// done+cancelled handled by the cancelled-occ pass below
if(!_dashCalShowTasks)return;// hide tasks when the user unchecks "Tasks"
// ASAP tasks (no specific date) surface in today's cell when viewing the current month.
if(t.deadline_mode==='asap'){if(_viewingThisMonth)(taskByDay[_todayDom]=taskByDay[_todayDom]||[]).push(t);return;}
if(t.deadline_mode!=='date'||!t.due_date)return;
// Expand recurring tasks across the visible window (current month + prev/next overflow),
// Google-Calendar style; non-recurring tasks yield a single occurrence. Each occurrence is
// placed on its own day; a clone carries _occDate so the row shows that occurrence's date.
var _winFrom=_billISO(new Date(_prevY,_prevM,1));
var _winTo=_billISO(new Date(_nextY,_nextM,dim(_nextY,_nextM)));
var _occs=(typeof _todoOccInRange==='function')?_todoOccInRange(t,_winFrom,_winTo):[t.due_date];
_occs.forEach(function(iso){
var parts=iso.split('-');if(parts.length!==3)return;
var ty=parseInt(parts[0],10),tm=parseInt(parts[1],10)-1,day=parseInt(parts[2],10);
// clone so each occurrence displays its own date (keeps original t.due_date intact)
var _inst=(iso===t.due_date)?t:Object.assign({},t,{_occDate:iso});
if(ty===y&&tm===m){(taskByDay[day]=taskByDay[day]||[]).push(_inst);
var _td=new Date(iso+'T00:00:00');if(!isNaN(_td.getTime())&&_td<_calToday)dayStatus[day]=Math.max(dayStatus[day]||0,2);}
else if(ty===_prevY&&tm===_prevM)(prevTaskByDay[day]=prevTaskByDay[day]||[]).push(_inst);
else if(ty===_nextY&&tm===_nextM)(nextTaskByDay[day]=nextTaskByDay[day]||[]).push(_inst);
});
});
// Cancelled-occurrence pass: place each cancelled date (t.cancelled_occ[]) as a struck marker on the
// calendar, even for recurring tasks whose live due_date has rolled forward. Keeps the cancelled round
// visible instead of vanishing. Rendered via _calTaskLine with done styling (grey + strikethrough).
// Completed-occurrence pass: every done (non-cancelled) entry in todo_log is shown struck on its
// WAS-DUE date (fallback done date). Recurring tasks roll forward on completion and one-time done
// tasks are skipped by the main loop, so without this, finished tasks vanished from the calendar.
if(_dashCalShowTasks)(D.todo_log||[]).forEach(function(L){
if(L.cancelled)return;
var iso=String(L.due_date||L.done_date||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))return;
var parts=iso.split('-');var ty=parseInt(parts[0],10),tm=parseInt(parts[1],10)-1,day=parseInt(parts[2],10);
var t0=(D.todos||[]).find(function(x){return x.id===L.todo_id;})||{id:L.todo_id,title:L.title,category:L.category,priority:L.priority};
var _c=Object.assign({},t0,{_occDate:iso,done:true,cancelled:false,done_date:L.done_date,title:t0.title||L.title});
if(ty===y&&tm===m)(taskByDay[day]=taskByDay[day]||[]).push(_c);
else if(ty===_prevY&&tm===_prevM)(prevTaskByDay[day]=prevTaskByDay[day]||[]).push(_c);
else if(ty===_nextY&&tm===_nextM)(nextTaskByDay[day]=nextTaskByDay[day]||[]).push(_c);
});
if(_dashCalShowTasks)(D.todos||[]).forEach(function(t){
if(!Array.isArray(t.cancelled_occ)||!t.cancelled_occ.length)return;
t.cancelled_occ.forEach(function(iso){
if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))return;
var parts=iso.split('-');var ty=parseInt(parts[0],10),tm=parseInt(parts[1],10)-1,day=parseInt(parts[2],10);
var _c=Object.assign({},t,{_occDate:iso,done:true,cancelled:true});
if(ty===y&&tm===m)(taskByDay[day]=taskByDay[day]||[]).push(_c);
else if(ty===_prevY&&tm===_prevM)(prevTaskByDay[day]=prevTaskByDay[day]||[]).push(_c);
else if(ty===_nextY&&tm===_nextM)(nextTaskByDay[day]=nextTaskByDay[day]||[]).push(_c);
});
});
// Task-line HTML (shared by current-month cells and faded adjacent cells). `muted` dims adjacent tasks.
// Sort a day's tasks by time (Oct 8 2026): timed tasks first, earliest first; untimed tasks after, A-Z.
function _calTaskSort(arr){
return (arr||[]).slice().sort(function(a,b){
var ta=(a&&a.due_time)?String(a.due_time):'',tb=(b&&b.due_time)?String(b.due_time):'';
if(ta&&!tb)return -1;if(!ta&&tb)return 1;if(ta!==tb)return ta<tb?-1:1;
return String((a&&a.title)||'').localeCompare(String((b&&b.title)||''));});
}
function _calTaskLine(t,muted){
if(!_dashCalShowDone&&t.done)return '';
var tidx=_dashCalCache.push({_isTask:true,task:t})-1;
// Overdue = date-mode task whose due date is before today and not done. Carried-over pending tasks
// must STAND OUT (red + bold + \u26a0), never fade — even in a faded adjacent-month cell.
var _effDue=t._occDate||t.due_date;
var _ovd=false;
if(!t.done&&t.deadline_mode==='date'&&_effDue){var _dd=new Date(((!t._occDate&&t.deadline_date)||_effDue)+'T00:00:00');if(!isNaN(_dd.getTime())&&_dd<_calToday)_ovd=true;}
var _col=_ovd?'var(--error)':(t.done?'var(--text3)':'var(--accent)');
var _fade=(muted&&!_ovd)?';opacity:.7':'';// overdue ignores the mute so it stays prominent
if(t.done)_fade=';opacity:.45;text-decoration:line-through';  // v291: completed tasks fade + strike so they drop focus
var _wt=_ovd?';font-weight:700':'';
var _mark=_ovd?'\u26a0\ufe0f ':(t.cancelled?'<i class="fa-solid fa-xmark" style="width:14px;text-align:center;color:var(--text3)"></i> ':(t.done?'<i class="fa-solid fa-check" style="width:14px;text-align:center;color:var(--text3)"></i> ':'<i class="fa-solid fa-list-check" style="width:14px;text-align:center"></i> '));
return '<div onclick="event.stopPropagation();dashCalShow('+tidx+')" title="'+esc(t.title||'')+(t.category?' \u00b7 '+esc(t.category):'')+(_ovd?' \u00b7 OVERDUE':'')+(t.cancelled?' \u00b7 CANCELLED':'')+' \u00b7 click for details" class="cl-it cl-task'+(t.done?' cl-done':'')+(_ovd?' cl-ovd':'')+'" style="cursor:pointer;font-size:9px;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:'+_col+_fade+_wt+'">'+_mark+(t.due_time?'<b>['+esc(String(t.due_time).slice(0,5))+']</b> ':'')+(t.category&&String(t.title||'').indexOf('['+t.category+']')!==0?'['+esc(t.category)+'] ':'')+esc(t.title||'')+'</div>';
}
// v307: collect due->deadline ranges (only when deadline > due) and split per day / per week.
window._calRanges={};(function(){var ord=0;
var _seenT={};function add(it,isT,dueISO,dlISO){if(!dueISO||!dlISO||(dlISO<dueISO)||(dlISO===dueISO&&!(isT&&!it.due_date)))return;if(isT){var _k=it.id+'|'+dlISO;if(_seenT[_k])return;_seenT[_k]=1;}ord++;
 (window._calRanges[dlISO]=window._calRanges[dlISO]||[]).push({it:it,task:isT,due:fmtDate(dueISO),dl:fmtDate(dlISO),nodue:isT&&!it.due_date,late:new Date(dlISO+'T00:00:00')<_calToday,order:ord});}
[billByDay,prevByDay,nextByDay].forEach(function(bk){Object.keys(bk).forEach(function(k){bk[k].forEach(function(o){
 if(o._income)return;var dl=_calBillDL(o);var du=o.orig_due||o.due;if(dl&&du)add(o,false,_calISO(du),_calISO(dl));});});});
[taskByDay,prevTaskByDay,nextTaskByDay].forEach(function(bk){Object.keys(bk).forEach(function(k){bk[k].forEach(function(t){
 var dl=_calTaskDL(t);var du=t._occDate||t.due_date;if(dl&&du&&t._occDate&&t.due_date){var off=Math.round((new Date(dl+'T00:00:00')-new Date(t.due_date+'T00:00:00'))/86400000);var x=new Date(du+'T00:00:00');x.setDate(x.getDate()+off);dl=_calISO(x);}if(dl&&du)add(t,true,du,dl);});});});
// v310: deadline can fall in a later month than Due (Due bucket not visible) -> add from D.todos directly.
(D.todos||[]).forEach(function(t){if(t.done||(t.recur&&t.recur!=='none'))return;var dl=_calTaskDL(t);if(dl)add(t,true,t.due_date||dl,dl);});
})();
// Build calendar grid (weeks start Sunday)
var startDow=first.getDay();
var h='<div class="card">';
h+='<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">';
h+='<h2 style="margin:0"><i class="fa-solid fa-calendar-days"></i> Calendar</h2>';
h+='<span style="flex:1"></span>';
h+='<button class="btn btn-ghost" style="font-size:12px;padding:4px 10px" onclick="dashCalNav(-1)" title="Previous month"><i class="fa-solid fa-chevron-left"></i></button>';
h+=(function(){var ty=new Date().getFullYear(),ys=[];for(var q=ty-3;q<=ty+5;q++)ys.push(q);if(ys.indexOf(y)<0){ys.push(y);ys.sort();}var S='font-size:inherit;font-weight:700;border:1px solid transparent;border-radius:6px;background:transparent;color:inherit;cursor:pointer;padding:1px 2px;font-family:inherit';
 return '<div id="calnav-pick" style="font-weight:600;min-width:110px;text-align:center;white-space:nowrap"><select style="'+S+'" title="เลือกเดือน" onchange="calJump(+this.nextElementSibling.value,+this.value)">'+MO.map(function(n,i){return '<option value="'+i+'"'+(i===m?' selected':'')+'>'+n+'</option>';}).join('')+'</select><select style="'+S+'" title="เลือกปี" onchange="calJump(+this.value,+this.previousElementSibling.value)">'+ys.map(function(q){return '<option value="'+q+'"'+(q===y?' selected':'')+'>'+q+'</option>';}).join('')+'</select></div>';})();
h+='<button class="btn btn-ghost" style="font-size:12px;padding:4px 10px" onclick="dashCalNav(1)" title="Next month"><i class="fa-solid fa-chevron-right"></i></button>';h+='<button class="btn btn-ghost" style="font-size:10px;padding:4px 10px" onclick="dashCalToday()" title="Jump to current month">Today</button>';

h+='<button class="btn btn-ghost" style="font-size:10px;padding:4px 10px" onclick="dashCalRefresh()" title="Reload latest bills, tasks and payments"><i class="fa-solid fa-rotate-right"></i> Refresh</button>';
// v305: grouped pill toggles (on = coloured, off = grey). Bills: all / auto / paid · Tasks: all / done.
h+='<style>.calf-grp{display:inline-flex;align-items:center;gap:4px;padding:2px 6px 2px 4px;border:1px solid var(--border);border-radius:999px;background:var(--bg3,rgba(0,0,0,.02))}.calf-lbl{font-size:11px;color:var(--text3);padding:0 2px}</style><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-left:4px">'+
 '<div class="calf-grp"><span class="calf-lbl"><i class="fa-solid fa-file-invoice"></i></span>'+
  _calfPill('Bills',_dashCalShowBills,'dashCalPill(\'bills\')','Show or hide bills')+
  _calfPill('\ud83e\udd16 Auto',_dashCalShowAuto,'dashCalPill(\'auto\')','Show auto-pay bills',!_dashCalShowBills)+
  _calfPill('\u2713 Paid',_dashCalShowPaid,'dashCalPill(\'paid\')','Show paid bills',!_dashCalShowBills)+
  _calfPill('Deadline',_dashCalShowBDL,'dashCalPill(\'bdl\')','Show bill deadlines',!_dashCalShowBills)+
 '</div>'+
 '<div class="calf-grp"><span class="calf-lbl"><i class="fa-solid fa-list-check"></i></span>'+
  _calfPill('Tasks',_dashCalShowTasks,'dashCalPill(\'tasks\')','Show or hide tasks')+
  _calfPill('\u2713 Done',_dashCalShowDone,'dashCalPill(\'done\')','Show done / cancelled tasks',!_dashCalShowTasks)+
  _calfPill('Deadline',_dashCalShowTDL,'dashCalPill(\'tdl\')','Show task deadlines',!_dashCalShowTasks)+
 '</div>'+
 '<div class="calf-grp"><span class="calf-lbl">\ud83c\udf8c</span>'+_calfPill('Holiday',_dashCalShowHol,'dashCalPill(\'hol\')','Show holidays')+'</div></div>';
h+='</div>';
// Legend
h+='<div style="display:flex;gap:12px;flex-wrap:wrap;font-size:10px;color:var(--text3);margin-bottom:8px">';
h+='<span><i class="fa-solid fa-credit-card" style="color:#7c3aed"></i> Card statement</span>';
h+='<span><i class="fa-solid fa-file-invoice"></i> Bill (icon by type)</span>';
h+='<span><span style="color:var(--text3)">\ud83e\udd16</span> Auto-pay</span>';
h+='<span><i class="fa-solid fa-list-check" style="color:var(--accent)"></i> Task</span>';
h+='<span style="color:#b45309">\ud83c\udf8c Holiday</span>';
h+='</div>';
h+='<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">';
['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].forEach(function(dn,di){
var _we=(di===0||di===6);
h+='<div style="font-size:10px;font-weight:600;color:'+(_we?'var(--warning)':'var(--text3)')+';text-align:center;padding:2px">'+dn+'</div>';});
// Leading days: show the tail of the previous month, faded (not empty), so the first row starts Sunday.
var _prevLast=new Date(y,m,0).getDate();// last day of previous month
for(var b=0;b<startDow;b++){var _pd=_prevLast-startDow+1+b;
h+='<div onclick="dashCalDay('+_calDayReg(new Date(_prevY,_prevM,_pd),prevByDay[_pd],prevTaskByDay[_pd])+',event)" style="cursor:pointer;min-height:74px;background:var(--bg3);border:1px solid var(--border);border-radius:6px;padding:3px 4px;overflow:hidden;opacity:.6;height:var(--cal-cell-h,132px);box-sizing:border-box"><div style="font-size:10px;font-weight:600;color:var(--text3)">'+_pd+'</div>';
h+=_calCell(prevByDay[_pd],prevTaskByDay[_pd],true,_calISO(new Date(_prevY,_prevM,_pd)));
h+='</div>';}
for(var day=1;day<=daysIn;day++){
var isToday=(y===now.getFullYear()&&m===now.getMonth()&&day===now.getDate());
var _dow=new Date(y,m,day).getDay();var _isWe=(_dow===0||_dow===6);
var _act=dayStatus[day]||0;// 2=overdue,1=due today (manual, unpaid)
// Background priority: overdue (red) > due-today (amber) > today (blue) > weekend (soft amber) > normal.
var _hol=(typeof holidayOn==='function')?holidayOn(y+'-'+String(m+1).padStart(2,'0')+'-'+String(day).padStart(2,'0')):null;
var cellBg=(_hol&&!_act&&!isToday)?'rgba(245,158,11,0.10)':_act===2?'rgba(220,38,38,0.10)':(_act===1?'rgba(245,158,11,0.12)':(isToday?'rgba(59,130,246,0.06)':(_isWe?'rgba(245,158,11,0.06)':'var(--bg2)')));
// Border priority: keep today's blue ring; else overdue red / due-today amber; else weekend/normal.
var cellBd=isToday?'border:3px solid #2563eb;box-shadow:0 0 0 1px #2563eb inset':(_act===2?'border:1px solid var(--error)':(_act===1?'border:1px solid var(--warning)':(_isWe?'border:1px solid rgba(245,158,11,0.25)':'border:1px solid var(--border)')));
// Left accent bar for action days (doesn't shift layout).
var cellBar=_act===2?'box-shadow:inset 3px 0 0 var(--error);':(_act===1?'box-shadow:inset 3px 0 0 var(--warning);':'');
// v289 (user Oct 15 2026): make TODAY unmistakable — outer blue ring/glow around the whole cell
// (box-shadow doesn't shift layout) on top of the 2px blue border.
if(isToday){ cellBar += 'box-shadow:0 0 0 2px rgba(59,130,246,0.45);'; }
var _dk=_calDayReg(new Date(y,m,day),billByDay[day],taskByDay[day]);
h+='<div'+(isToday?' class="cl-today"':'')+' onclick="dashCalDay('+_dk+',event)" title="Tap for the full list of this day" style="cursor:pointer;height:var(--cal-cell-h,132px);box-sizing:border-box;background:'+cellBg+';'+cellBd+';'+cellBar+'border-radius:6px;padding:3px 4px;overflow:hidden">';
// v290 (user Oct 15 2026): lighter tone + no "วันนี้" tag. Today = soft blue pill (light bg,
// blue number), subtle ring/border. Just the number in a light pill, nothing else.
if(isToday){
  h+='<div style="margin-bottom:2px"><span style="display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:rgba(59,130,246,0.16);color:var(--accent);font-size:10px;font-weight:700">'+day+'</span></div>';
}else{
  h+='<div style="font-size:10px;font-weight:600;color:'+(_hol?'var(--warning)':'var(--text3)')+';margin-bottom:2px">'+day+'</div>';
}
if(_hol&&_dashCalShowHol)h+='<div title="'+esc(_hol.map(function(x){return x.name;}).join(', '))+'" style="display:block;font-size:9px;line-height:1.4;color:#b45309;background:rgba(245,158,11,0.18);border-radius:8px;padding:0 6px;margin-bottom:2px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'+((new Date(y,m,day)<_calToday)?';opacity:.45;font-weight:400':'')+'">\ud83c\udf8c '+esc(_hol.map(function(x){return x.name||'Holiday';}).join(', '))+'</div>';
var bills=billByDay[day]||[],tasks=taskByDay[day]||[];
h+=_calCell(bills,tasks,false,_calISO(new Date(y,m,day)),_dk);
h+='</div>';
}
// Trailing days: fill the last row with the start of next month, faded, so the row ends on Saturday.
var _usedCells=startDow+daysIn;var _trail=(7-(_usedCells%7))%7;
for(var tzi=1;tzi<=_trail;tzi++){
h+='<div onclick="dashCalDay('+_calDayReg(new Date(_nextY,_nextM,tzi),nextByDay[tzi],nextTaskByDay[tzi])+',event)" style="cursor:pointer;min-height:74px;background:var(--bg3);border:1px solid var(--border);border-radius:6px;padding:3px 4px;overflow:hidden;opacity:.6;height:var(--cal-cell-h,132px);box-sizing:border-box"><div style="font-size:10px;font-weight:600;color:var(--text3)">'+tzi+'</div>';
h+=_calCell(nextByDay[tzi],nextTaskByDay[tzi],true,_calISO(new Date(_nextY,_nextM,tzi)));
h+='</div>';}
h+='</div>';
// Monthly totals note
var totExp=0,nBills=0,totInc=0,nInc=0;Object.keys(billByDay).forEach(function(k){billByDay[k].forEach(function(o){if(o._surfaced)return;if(o._income){totInc+=(o.amount||0);nInc++;}else{totExp+=(o.amount||0);nBills++;}});});
var nTasks=0;Object.keys(taskByDay).forEach(function(k){nTasks+=taskByDay[k].length;});
window._calMonthData={y:y,m:m,bills:billByDay,tasks:taskByDay};
h+='<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:10px;font-size:11px;color:var(--text3)">';
h+='<span style="cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px" title="Click for list" onclick="dashCalMonthList(\'bills\')">'+nBills+' bill'+(nBills===1?'':'s')+' \u00b7 \u0e3f'+fmt(totExp)+'</span>';
if(nInc>0)h+='<span style="cursor:pointer;color:#10b981;text-decoration:underline dotted;text-underline-offset:3px" title="Click for list" onclick="dashCalMonthList(\'income\')">'+nInc+' to receive \u00b7 +\u0e3f'+fmt(totInc)+'</span>';
h+='<span style="cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px" title="Click for list" onclick="dashCalMonthList(\'tasks\')">'+nTasks+' task'+(nTasks===1?'':'s')+'</span>';
h+='</div>';
h+='</div>';
el.innerHTML=h;
}


// Month footer popup: click "N bills / to receive / N tasks" under the calendar -> list them by date.
function dashCalMonthList(kind){
var M=window._calMonthData;if(!M)return;dashCalClosePop();
var MO2=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],DW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
var _t0=new Date();_t0.setHours(0,0,0,0);
var src=(kind==='tasks')?M.tasks:M.bills,days=Object.keys(src||{}).map(Number).sort(function(a,b){return a-b;});
var body='<div style="font-size:15px;font-weight:700;margin-bottom:10px">'+(kind==='tasks'?'<i class="fa-solid fa-list-check" style="color:var(--accent)"></i> Tasks':kind==='income'?'<i class="fa-solid fa-arrow-down" style="color:#10b981"></i> To receive':'<i class="fa-solid fa-file-invoice" style="color:var(--primary)"></i> Bills')+' \u00b7 '+MO2[M.m]+' '+M.y+'</div>';
var n=0,tot=0;
days.forEach(function(d){
 var items=(src[d]||[]).filter(function(o){if(kind==='tasks')return true;if(o._surfaced)return false;return kind==='income'?!!o._income:!o._income;});
 if(!items.length)return;
 var dt=new Date(M.y,M.m,d);
 body+='<div style="font-size:10px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin:8px 0 2px">'+DW[dt.getDay()]+' '+d+' '+MO2[M.m]+'</div>';
 items.forEach(function(o){
  n++;
  if(kind==='tasks'){
   var t=o,tidx=_dashCalCache.push({_isTask:true,task:t})-1;
   var ovd=!t.done&&t.deadline_mode==='date'&&t.due_date&&new Date(t.due_date+'T00:00:00')<_t0;
   var p=t.cancelled?_calPill('\u2715 Cancelled','#64748b','rgba(100,116,139,.15)'):(t.done?_calPill('\u2713 Done','#15803d','rgba(22,163,74,.14)'):(ovd?_calPill('\u26a0 Overdue','#b91c1c','rgba(220,38,38,.12)'):_calPill('\u23f3 Pending','#b45309','rgba(245,158,11,.18)')));
   body+='<div onclick="dashCalShow('+tidx+')" style="cursor:pointer;display:flex;align-items:center;gap:8px;padding:6px;border-bottom:1px solid var(--border);font-size:12px'+(t.done?';opacity:.6':'')+'"><span style="flex:none;width:40px;font-family:var(--mono);color:var(--text3)">'+(t.due_time?esc(String(t.due_time).slice(0,5)):'')+'</span><span style="flex:1;min-width:0'+(t.done?';text-decoration:line-through':'')+'">'+(t.category&&String(t.title||'').indexOf('['+t.category+']')!==0?'['+esc(t.category)+'] ':'')+esc(t.title||'')+'</span>'+p+'</div>';
  }else{
   tot+=(o.amount||0);
   var isPaid=(o.paid||(typeof billStatus==='function'&&(function(){var st=billStatus(o,_t0);return st==='paid'||st==='auto_paid';})()));
   var p2=o._income?(isPaid?_calPill('\u2713 Received','#047857','rgba(16,185,129,.15)'):_calPill('To receive','#047857','rgba(16,185,129,.10)')):(isPaid?_calPill('\u2713 Paid','#15803d','rgba(22,163,74,.14)'):(o.auto_pay?_calPill('\ud83e\udd16 Auto','#6d28d9','rgba(124,58,237,.12)'):_calPill('\u23f3 Pending','#b45309','rgba(245,158,11,.18)')));
   var bic=(typeof _billIcon==='function')?_billIcon(o):'';
   body+='<div onclick="dashCalShow('+o._calIdx+')" style="cursor:pointer;display:flex;align-items:center;gap:8px;padding:6px;border-bottom:1px solid var(--border);font-size:12px'+(isPaid?';opacity:.6':'')+'"><span style="flex:none;width:18px;text-align:center">'+bic+'</span><span style="flex:1;min-width:0'+(isPaid?';text-decoration:line-through':'')+'">'+esc(o.name||'')+'</span><span style="flex:none;font-family:var(--mono)">'+(o._income?'+':'')+'\u0e3f'+fmt(o.amount||0)+'</span>'+p2+'</div>';
  }
 });
});
if(!n)body+='<div style="color:var(--text3);font-size:12px;padding:8px 0">Nothing this month.</div>';
else if(kind!=='tasks')body+='<div style="font-size:12px;font-weight:700;text-align:right;margin-top:8px">Total '+(kind==='income'?'+':'')+'\u0e3f'+fmt(tot)+'</div>';
var _dk=document.documentElement.classList.contains('dark');
var ov=document.createElement('div');ov.id='dashcal-pop';
ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px';
ov.onclick=function(e){if(e.target===ov)dashCalClosePop();};
ov.innerHTML='<div style="background:'+(_dk?'#1f2230':'#fff')+';color:'+(_dk?'#e8eaed':'#1a1d27')+';border:1px solid '+(_dk?'#3a3f52':'#d4d7e0')+';border-radius:12px;max-width:520px;width:100%;max-height:82vh;overflow:auto;padding:16px 16px 12px;box-shadow:0 16px 48px rgba(0,0,0,0.5)">'+body+'<div style="margin-top:12px;text-align:right"><button class="btn btn-ghost" style="font-size:12px" onclick="dashCalClosePop()">Close</button></div></div>';
document.body.appendChild(ov);
}
// ===== Calendar item popup (click a calendar entry to see its breakdown/details) =====

// ===== Day list popup (Oct 8 2026): tap a calendar day -> popup with everything on that day =====
// Cells are too small on phones to read; this lists bills (with amounts) then tasks (time-sorted, [hh:mm]).
var _dashCalDays=[];
function _calDaySortTasks(arr){return (arr||[]).slice().sort(function(a,b){var ta=(a&&a.due_time)?String(a.due_time):'',tb=(b&&b.due_time)?String(b.due_time):'';if(ta&&!tb)return -1;if(!ta&&tb)return 1;if(ta!==tb)return ta<tb?-1:1;return String((a&&a.title)||'').localeCompare(String((b&&b.title)||''));});}
function _calDayReg(dt,bills,tasks){return _dashCalDays.push({date:dt,bills:(bills||[]).slice(),tasks:_calDaySortTasks(tasks)})-1;}
// v301: global paid check (the in-calendar _calIsPaid lives inside renderDashCalendar's scope, not visible here)
function _calIsPaidG(o){var t0=new Date();t0.setHours(0,0,0,0);return !!(o&&(o.paid||(typeof billStatus==='function'&&(function(){var s=billStatus(o,t0);return s==='paid'||s==='auto_paid';})())));}
function _calPill(txt,fg,bg){return '<span style="flex:none;font-size:10px;font-weight:700;padding:1px 7px;border-radius:999px;color:'+fg+';background:'+bg+';white-space:nowrap">'+txt+'</span>';}
function dashCalDay(k,ev){
var d=_dashCalDays[k];if(!d)return;
var _calToday=(function(){var t=new Date();t.setHours(0,0,0,0);return t;})(); // own copy: the calendar's _calToday is local to renderDashCalendar
dashCalClosePop();
var dt=d.date,DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
var title=DOW[dt.getDay()]+' '+dt.getDate()+' '+MO[dt.getMonth()]+' '+dt.getFullYear();
var body='<div style="font-size:15px;font-weight:700;margin-bottom:10px"><i class="fa-solid fa-calendar-day" style="color:var(--primary)"></i> '+title+'</div>';
var _diso=dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0');
var _dh=(_dashCalShowHol&&typeof holidayOn==='function')?holidayOn(_diso):null;if(_dh)body+='<div style="font-size:12px;color:#b45309;font-weight:600;margin:-4px 0 8px">\ud83c\udf8c '+esc(_dh.map(function(x){return x.name||'Holiday';}).join(', '))+'</div>';
if(!d.bills.length&&!d.tasks.length) body+='<div style="color:var(--text3);font-size:12px;padding:8px 0">Nothing on this day.</div>';
if(d.bills.length){
var tot=0,inc=0;
body+='<div style="font-size:10px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin:4px 0">Bills ('+d.bills.length+')</div>';
d.bills.slice().sort(function(a,b){return (_calIsPaidG(a)?1:0)-(_calIsPaidG(b)?1:0);}).forEach(function(o){
if(o._income)inc+=(o.amount||0);else tot+=(o.amount||0);
var isPaid=(o.paid||(typeof billStatus==='function'&&(function(){var st=billStatus(o,_calToday);return st==='paid'||st==='auto_paid';})()));
var col=o._income?'#10b981':((o.auto_pay||isPaid)?'var(--text3)':'var(--error)');
var bic=(typeof _billIcon==='function')?_billIcon(o):'';
var _bp=o._income?(isPaid?_calPill('\u2713 Received','#047857','rgba(16,185,129,.15)'):_calPill('To receive','#047857','rgba(16,185,129,.10)')):(isPaid?_calPill('\u2713 Paid','#15803d','rgba(22,163,74,.14)'):(o.auto_pay?_calPill('\ud83e\udd16 Auto','#6d28d9','rgba(124,58,237,.12)'):_calPill('\u23f3 Pending','#b45309','rgba(245,158,11,.18)')));
body+='<div onclick="dashCalShow('+o._calIdx+')" style="cursor:pointer;display:flex;align-items:center;gap:8px;padding:8px 6px;border-bottom:1px solid var(--border);font-size:13px'+(isPaid?';opacity:.6':'')+'">'
 +'<span style="flex:none;width:18px;text-align:center">'+bic+'</span>'
 +'<span style="flex:1;min-width:0;white-space:normal;word-break:break-word'+(isPaid?';text-decoration:line-through':'')+'">'+esc(o.name||'')+(o.kind==='Installment'&&o.info?' <span style="font-size:10px;color:var(--text3)">'+esc(o.info)+'</span>':'')
 +(o.auto_pay&&isPaid?' <span title="auto-pay">\ud83e\udd16</span>':'')+'</span>'+_bp
 +'<span style="flex:none;font-family:var(--mono);color:'+col+'">'+(o._income?'+':'')+'\u0e3f'+fmt(o.amount||0)+'</span>'
 +'<span style="flex:none;color:var(--text3)">\u203a</span></div>';
});
body+='<div style="font-size:11px;color:var(--text3);text-align:right;margin:4px 0 8px">'+(tot>0?'Pay \u0e3f'+fmt(tot):'')+(inc>0?(tot>0?' \u00b7 ':'')+'Receive +\u0e3f'+fmt(inc):'')+'</div>';
}
if(d.tasks.length){
body+='<div style="font-size:10px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.04em;margin:8px 0 4px">Tasks ('+d.tasks.length+')</div>';
// Nov 23 2026: day popup tasks sorted by urgency — Overdue > ASAP > dated (by time) ; then priority ; Done last
d.tasks.slice().sort(function(a,b){
 function r(t){if(t.done||t.status==='cancelled')return 9;var _t=new Date();_t.setHours(0,0,0,0);var dd=t.due_date?new Date(t.due_date+'T00:00:00'):null;
  if(dd&&dd<_t&&!t._occDate)return 0;if(t.deadline_mode==='asap')return 1;return 2;}
 var x=r(a)-r(b);if(x)return x;
 var p=(+a.priority||3)-(+b.priority||3);if(p)return p;
 return String(a.time||a.due_time||'99').localeCompare(String(b.time||b.due_time||'99'))||String(a.title||'').localeCompare(String(b.title||''));
}).forEach(function(t){
var tidx=_dashCalCache.push({_isTask:true,task:t})-1;
var ovd=false;if(!t.done&&t.deadline_mode==='date'&&t.due_date){var dd=new Date((t.deadline_date||t.due_date)+'T00:00:00');if(!isNaN(dd.getTime())&&dd<_calToday)ovd=true;}
var _tp=t.cancelled?_calPill('\u2715 Cancelled','#64748b','rgba(100,116,139,.15)'):(t.done?_calPill('\u2713 Done','#15803d','rgba(22,163,74,.14)'):(ovd?_calPill('\u26a0 Overdue','#b91c1c','rgba(220,38,38,.12)'):_calPill('\u23f3 Pending','#b45309','rgba(245,158,11,.18)')));
body+='<div onclick="dashCalShow('+tidx+')" style="cursor:pointer;display:flex;align-items:center;gap:8px;padding:8px 6px;border-bottom:1px solid var(--border);font-size:13px'+(ovd?';color:var(--error);font-weight:700':'')+(t.done?';opacity:.6':'')+'">'
 // Nov 23 2026: coloured "when" pill — Overdue red · ASAP orange · time blue · date grey
 +'<span style="flex:none;width:54px;text-align:center">'+(function(){var P=function(tx,c,bg){return '<span style="display:inline-block;font-size:9px;font-weight:700;padding:2px 7px;border-radius:999px;color:'+c+';background:'+bg+';white-space:nowrap">'+tx+'</span>';};
   if(t.done)return P(t.due_time?esc(String(t.due_time).slice(0,5)):(t.deadline_mode==='asap'?'ASAP':'\ud83d\udcc5'),'var(--text3)','var(--bg3,rgba(0,0,0,.05))');
   if(ovd)return P('Overdue','#b91c1c','rgba(220,38,38,.14)');if(t.deadline_mode==='asap')return P('ASAP','#c2410c','rgba(249,115,22,.16)');if(t.due_time)return P(esc(String(t.due_time).slice(0,5)),'#1d4ed8','rgba(59,130,246,.14)');return P('\ud83d\udcc5 \u0e27\u0e31\u0e19\u0e19\u0e35\u0e49','#475569','rgba(100,116,139,.13)');})()+'</span>'
 +'<span style="flex:1;min-width:0;white-space:normal;word-break:break-word'+(t.done?';text-decoration:line-through'+(t.cancelled?';font-style:italic':''):'')+'">'+(ovd?'\u26a0\ufe0f ':'')+(t.category&&String(t.title||'').indexOf('['+t.category+']')!==0?'['+esc(t.category)+'] ':'')+esc(t.title||'')+'</span>'+_tp
 +'<span style="flex:none;color:var(--text3)">\u203a</span></div>';
});
}
var ov=document.createElement('div');ov.id='dashcal-pop';
var _dk=document.documentElement.classList.contains('dark');
var _panelBg=_dk?'#1f2230':'#ffffff';var _panelFg=_dk?'#e8eaed':'#1a1d27';var _panelBd=_dk?'#3a3f52':'#d4d7e0';
ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px';
ov.onclick=function(e){if(e.target===ov)dashCalClosePop();};
ov.innerHTML='<div style="background:'+_panelBg+';color:'+_panelFg+';border:1px solid '+_panelBd+';border-radius:12px;max-width:460px;width:100%;max-height:82vh;overflow:auto;padding:16px 16px 12px;box-shadow:0 16px 48px rgba(0,0,0,0.5)">'+body+'<div style="margin-top:12px;display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap"><button class="btn btn-ghost" style="font-size:12px" onclick="dashCalAddTask(\''+_diso+'\')"><i class="fa-solid fa-plus"></i> Task</button><button class="btn btn-ghost" style="font-size:12px" onclick="dashCalAddBill(\''+_diso+'\')"><i class="fa-solid fa-plus"></i> Bill</button><button class="btn btn-ghost" style="font-size:12px" onclick="dashCalClosePop()">Close</button></div></div>';
document.body.appendChild(ov);
}
document.addEventListener('keydown',function(e){if(e.key==='Escape')dashCalClosePop();});
function dashCalClosePop(){var ov=document.getElementById('dashcal-pop');if(ov)ov.remove();}
// Add a task/bill for a specific calendar day (from the day popup). Switches to the right page,
// then opens that page's add-popup prefilled with the clicked date.
function _dashCalStay(){window._cmFromCal=true;}
function _dashCalAfterSave(){try{window._cmFromCal=false;if(typeof renderDashCalendar==='function')renderDashCalendar();if(typeof renderDashTodos==='function')renderDashTodos();if(typeof renderDashBills==='function')renderDashBills();}catch(e){console.error(e);}}
window._dashCalAfterSave=_dashCalAfterSave;
// Nov 1 2026: open the add popups IN PLACE (stay on the calendar), refresh calendar after save.
function dashCalAddTask(iso){dashCalClosePop();_dashCalStay();if(typeof addTodo==='function')addTodo(iso);}
function dashCalAddBill(iso){dashCalClosePop();_dashCalStay();if(typeof addPlanned==='function')addPlanned(iso);}
function dashCalShow(idx){
var o=_dashCalCache[idx];if(!o){return;}
dashCalClosePop();
var body='';
if(o._isTask){
var t=o.task;
var _occISO=t._occDate||t.due_date||'';
body+='<div style="font-size:13px;font-weight:600;margin-bottom:8px">'+(t.cancelled?'\u2715 ':(t.done?'\u2705 ':'<i class="fa-solid fa-list-check" style="color:var(--accent)"></i> '))+esc(t.title||'(untitled)')+'</div>';
body+='<table style="width:100%;font-size:12px;border-collapse:collapse">';
if(t.category)body+='<tr><td style="color:var(--text3);padding:3px 0">Category</td><td style="text-align:right">'+esc(t.category)+'</td></tr>';
if(t.due_date)body+='<tr><td style="color:var(--text3);padding:3px 0">Due</td><td style="text-align:right">'+fmtDate(t.due_date)+(t.due_time?' '+esc(t.due_time):'')+'</td></tr>';
if(t.deadline_date)body+='<tr><td style="color:var(--text3);padding:3px 0">\u23f0 Deadline</td><td style="text-align:right;color:var(--error)">'+fmtDate(t.deadline_date)+'</td></tr>';
var pr={1:'High',2:'Normal',3:'Low'}[t.priority||2]||'Normal';
body+='<tr><td style="color:var(--text3);padding:3px 0">Priority</td><td style="text-align:right">'+pr+'</td></tr>';
if(t.note)body+='<tr><td style="color:var(--text3);padding:3px 0;vertical-align:top">Note</td><td style="text-align:right;white-space:pre-wrap">'+(typeof todoLinkify==='function'?todoLinkify(t.note):esc(t.note))+'</td></tr>';
if(t.url)body+='<tr><td style="color:var(--text3);padding:3px 0;vertical-align:top">Link</td><td style="text-align:right">'+(typeof todoUrlA==='function'?todoUrlA(t.url):esc(t.url))+'</td></tr>';
body+='</table>';
var _tdDone=!!t.done;body+='<div style="margin-top:12px;display:flex;gap:8px;justify-content:flex-end">';if(_tdDone){body+=t.cancelled?'<span style="font-size:11px;color:var(--text3);font-style:italic;align-self:center">\u2715 \u0e22\u0e01\u0e40\u0e25\u0e34\u0e01</span>':'<span style="font-size:11px;color:var(--good,#16a34a);align-self:center">\u2713 \u0e40\u0e2a\u0e23\u0e47\u0e08\u0e41\u0e25\u0e49\u0e27</span>';body+='<button class="btn btn-ghost" style="font-size:11px" onclick="dashCalClosePop();todoReopen(\''+t.id+'\');if(typeof renderDashCalendar===&quot;function&quot;)renderDashCalendar();"><i class="fa-solid fa-rotate-left"></i> \u0e01\u0e39\u0e49\u0e04\u0e37\u0e19</button>';}else{body+='<button class="btn" style="font-size:11px;background:var(--good,#16a34a);color:#fff;border-color:var(--good,#16a34a)" onclick="dashCalClosePop();todoComplete(\''+t.id+'\');"><i class="fa-solid fa-check"></i> Done</button>';body+='<button class="btn btn-ghost" style="font-size:11px;color:var(--error,#dc2626)" onclick="dashCalClosePop();todoCancelOccurrence(\''+t.id+'\',\''+_occISO+'\');"><i class="fa-solid fa-xmark"></i> \u0e22\u0e01\u0e40\u0e25\u0e34\u0e01</button>';}body+='<button class="btn btn-ghost" style="font-size:11px" onclick="dashCalClosePop();if(typeof todoEditOpen===&quot;function&quot;){try{if(!_todoRowCache[\''+t.id+'\'])renderTodos();}catch(e){}todoEditOpen(\''+t.id+'\');}else todoJumpTo(\''+t.id+'\',true);"><i class="fa-solid fa-pen"></i> Edit</button>';body+='<button class="btn btn-ghost" style="font-size:11px" onclick="dashCalClosePop();todoJumpTo(\''+t.id+'\',false);">Open To-Do \u2192</button>';body+='</div>';
}else{
var isStmt=(o.kind==='Card Statement'&&o.children&&o.children.length);
var d=o.orig_due||o.due;
body+='<div style="font-size:13px;font-weight:600;margin-bottom:2px">'+(o.auto_pay?'\ud83e\udd16 ':'')+esc(o.name||'')+'</div>';
body+='<div style="font-size:11px;color:var(--text3);margin-bottom:8px">'+(o.kind||'Bill')+(d?' \u00b7 due '+fmtDate(d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)):'')+(o.auto_pay?' \u00b7 auto-pay':'')+'</div>';
if(isStmt){
body+='<table style="width:100%;font-size:12px;border-collapse:collapse">';
body+='<thead><tr style="border-bottom:1px solid var(--border)"><th style="text-align:left;padding:4px 0;color:var(--text3);font-weight:600">Charge</th><th style="text-align:left;color:var(--text3);font-weight:600">Type</th><th style="text-align:right;color:var(--text3);font-weight:600">Amount</th></tr></thead><tbody>';
var kidSum=0;
o.children.forEach(function(ch){kidSum+=(ch.amount||0);
var cd=ch.orig_due||ch.due;
var chLbl=(ch.kind==='Installment'&&ch.info)?' <span style=\"font-size:9px;color:var(--text3)\">'+esc(ch.info)+'</span>':'';
body+='<tr><td style="padding:3px 0">'+(ch.auto_pay?'\ud83e\udd16 ':'')+esc(ch.name||'')+chLbl+(cd?' <span style=\"font-size:9px;color:var(--text3)\">'+cd.getDate()+'</span>':'')+'</td><td style="font-size:10px;color:var(--text3)">'+esc((function(t){var x=(D.types||[]).find(function(y){return y&&(y.id===t||y.name===t);});return x?(x.name||x.label||t):(t||'');})(ch.type))+'</td><td style="text-align:right;font-family:var(--mono)">\u0e3f'+fmt(ch.amount||0)+'</td></tr>';
});
var extra=(o.amount||0)-kidSum;
if(extra>0.005)body+='<tr><td style="padding:3px 0;color:var(--primary)">+ extra spend</td><td></td><td style="text-align:right;font-family:var(--mono);color:var(--primary)">\u0e3f'+fmt(extra)+'</td></tr>';
body+='</tbody><tfoot><tr style="border-top:2px solid var(--border);font-weight:700"><td style="padding:5px 0">Total</td><td></td><td style="text-align:right;font-family:var(--mono)">\u0e3f'+fmt(o.amount||0)+'</td></tr></tfoot>';
body+='</table>';
body+='<div style="font-size:10px;color:var(--text3);margin-top:6px">'+o.children.length+' charge'+(o.children.length!==1?'s':'')+' on this '+esc((typeof cardDisplayName==='function'?cardDisplayName(o.card):'')||o.card||'')+' statement'+(extra>0.005?' (+ manually-added spend)':'')+'.</div>';
}else{
body+='<table style="width:100%;font-size:12px;border-collapse:collapse">';
body+='<tr><td style="color:var(--text3);padding:3px 0">Amount</td><td style="text-align:right;font-family:var(--mono);font-weight:600">\u0e3f'+fmt(o.amount||0)+'</td></tr>';
if(o.kind==='Installment'&&o.info)body+='<tr><td style="color:var(--text3);padding:3px 0">Period</td><td style="text-align:right">'+esc(o.info)+'</td></tr>';
if(o.type)body+='<tr><td style="color:var(--text3);padding:3px 0">Type</td><td style="text-align:right">'+esc(typeof typeName==='function'?typeName(o.type):o.type)+'</td></tr>';
if(o.card&&o.card!=='Cash/Direct')body+='<tr><td style="color:var(--text3);padding:3px 0">Card</td><td style="text-align:right">'+esc((typeof cardDisplayName==='function'?cardDisplayName(o.card):'')||o.card)+'</td></tr>';
body+='<tr><td style="color:var(--text3);padding:3px 0">Payment</td><td style="text-align:right">'+(o.auto_pay?'Auto-charged':'Manual')+'</td></tr>';
body+='</table>';
}
// Open the Bills Reminder page (mirrors the To-Do task button) so the user can act on this bill.
var _q=function(v){return String(v==null?'':v).replace(/\\/g,'\\\\').replace(/'/g,"\\'");};
var _fk=o.fullKey||'';var _bPaid=_calIsPaidG(o);
var _isStmt=(o.kind==='Card Statement');var _canPay=!_bPaid&&!(o.auto_pay&&!o._income)&&_fk;
var _per=(typeof _rowPer==='function')?_rowPer(o):'';
var _due=(typeof _billISO==='function')?_billISO(o.orig_due||o.due):'';
var _t=new Date();var _tISO=_t.getFullYear()+'-'+String(_t.getMonth()+1).padStart(2,'0')+'-'+String(_t.getDate()).padStart(2,'0');
body+='<div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;align-items:center">';
if(_bPaid){body+=_calPill('\u2713 '+(o._income?'Received':'Paid')+(o.paid_date?' '+fmtDate(o.paid_date):''),'#15803d','rgba(22,163,74,.14)');}
else if(_canPay){
 body+='<input type="date" id="calpd" class="inp" value="'+_tISO+'" style="font-size:11px;width:130px" title="'+(o._income?'Received date':'Payment date')+'">';
 body+='<button class="btn" style="font-size:11px;background:var(--good,#16a34a);color:#fff;border-color:var(--good,#16a34a)" onclick="billPayFromCal(\''+_q(_fk)+'\','+(o.amount||0)+',\''+_due+'\',\''+_q(o.type)+'\',\''+_q(o.card)+'\','+(o.auto_pay?'true':'false')+',\''+_q(o._utilUtility)+'\',\''+_q(o._utilPeriod)+'\',\''+_q(o.card_period)+'\')"><i class="fa-solid fa-'+(o._income?'hand-holding-dollar':'check')+'"></i> '+(o._income?'Received':'Pay')+'</button>';
}else if(o.auto_pay){body+=_calPill('\ud83e\udd16 Auto','#6d28d9','rgba(124,58,237,.12)');}
if(!_isStmt&&!o._income&&o.key&&/^\d{4}-\d{2}$/.test(_per)&&typeof occEditOverride==='function'){
 body+='<button class="btn btn-ghost" style="font-size:11px" onclick="dashCalClosePop();occEditOverride(\''+_q(o.key)+'\',\''+_per+'\',\''+_q(_fk)+'\',\''+_q(o.card)+'\','+(o.amount||0)+',\''+_due+'\')"><i class="fa-solid fa-pen"></i> Edit</button>';
}
body+='<button class="btn btn-ghost" style="font-size:11px" onclick="dashCalClosePop();billJumpTo(\''+_q(_fk)+'\')">Open Bills Reminder \u2192</button></div>';
}
var ov=document.createElement('div');
ov.id='dashcal-pop';
var _dk=document.documentElement.classList.contains('dark');
var _panelBg=_dk?'#1f2230':'#ffffff';var _panelFg=_dk?'#e8eaed':'#1a1d27';var _panelBd=_dk?'#3a3f52':'#d4d7e0';
ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px';
ov.onclick=function(e){if(e.target===ov)dashCalClosePop();};
ov.innerHTML='<div style="background:'+_panelBg+';color:'+_panelFg+';border:1px solid '+_panelBd+';border-radius:10px;max-width:420px;width:100%;max-height:80vh;overflow:auto;padding:16px 18px;box-shadow:0 16px 48px rgba(0,0,0,0.5)">'+body+'<div style="margin-top:14px;text-align:right"><button class="btn btn-ghost" style="font-size:11px" onclick="dashCalClosePop()">Close</button></div></div>';
document.body.appendChild(ov);
}

// ===== Apply dashboard layout (order + visibility) from D.dash_layout =====
// Maps each layout key to its DOM block, reorders them inside #tab-dashboard, and hides
// blocks the user turned off. Chart blocks are the .card wrapping the chart-box.
function applyDashLayout(){
var tab=document.getElementById('tab-dashboard');if(!tab||!D||!Array.isArray(D.dash_layout))return;
function blockEl(key){
if(key==='kpi')return document.getElementById('kpi-area');
if(key==='bills')return document.getElementById('dash-bills');
if(key==='todos')return document.getElementById('dash-todos');
if(key==='calendar')return document.getElementById('dash-calendar');
if(key==='cards')return document.getElementById('dash-cards');
var inner=null;
if(key==='chart_balance')inner=document.getElementById('chart-balance');
else if(key==='chart_monthly')inner=document.getElementById('chart-monthly');
else if(key==='gantt')inner=document.getElementById('chart-gantt');
if(inner){var p=inner;while(p&&p.parentElement!==tab)p=p.parentElement;return p;}
return null;
}
// The period banner (#dash-period) always stays first — it's not part of the configurable set.
var anchor=document.getElementById('dash-period');
D.dash_layout.forEach(function(x){
var el=blockEl(x.key);if(!el)return;
el.style.display=x.visible?'':'none';
tab.appendChild(el); // re-append in layout order (moves to end each time → final order = layout order)
});
// Keep the period banner at the very top.
if(anchor)tab.insertBefore(anchor,tab.firstChild);
}

// one-time: strip leading "[category] " typed into task titles (category now auto-prefixed in calendar)
(function(){var n=0,t=setInterval(function(){if(++n>100){clearInterval(t);return;}if(!window.D||!Array.isArray(D.todos))return;clearInterval(t);
try{if(localStorage.getItem('cm_mig_todo_catprefix')==='1')return;}catch(e){}
var c=0;D.todos.forEach(function(x){if(!x||!x.category)return;var p='['+x.category+']',s=String(x.title||'');if(s.indexOf(p)===0){x.title=s.slice(p.length).replace(/^\s+/,'');c++;}});
try{localStorage.setItem('cm_mig_todo_catprefix','1');}catch(e){}
if(c){try{saveD();}catch(e){}try{renderDashCalendar();}catch(e){}console.log('[CashMan] removed [category] prefix from '+c+' task(s)');}},300);})();

window.calJump=window.calJump||function(y,m){_dashCalMonth=y+'-'+('0'+(m+1)).slice(-2);renderDashCalendar();};
