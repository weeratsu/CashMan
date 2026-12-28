/* sheet-sync.js - CashMan <-> Google Sheet (LOCAL-FIRST, background sync). Oct 2026.
   CashMan keeps working exactly as before on localStorage (SKEY). This file only adds:
     - after every saveD(): push the whole D to the Sheet in the background (debounced 1.5s)
     - on page open: show localStorage instantly, then pull the Sheet in the background; if the
       Sheet is NEWER (last_modified) and there are no unsent local edits, adopt it and redraw.
   No config (js/config-sheet.js missing or endpoint empty, e.g. on GitHub Pages) = does nothing. */
(function(){
  var cfg=window.CM_SHEET_CFG;
  // GitHub Pages / phone: no config-sheet.js -> use the connection saved in THIS browser by connect.html
  if(!cfg||!cfg.endpoint){ try{ cfg=JSON.parse(localStorage.getItem('cm_sheet_cfg')||'null'); }catch(e){ cfg=null; } if(cfg) window.CM_SHEET_CFG=cfg; }

  // Not logged in on the web (GitHub Pages / phone): show a small Login link. Local PC (file://) is unaffected.
  try{ if((!window.CM_SHEET_CFG||!window.CM_SHEET_CFG.endpoint) && /^https?:$/.test(location.protocol)){
    var _addLogin=function(){ if(document.getElementById('vm-login-bar')) return; var a=document.createElement('a'); a.id='vm-login-bar'; a.href='login.html';
      a.textContent='🔐 Login เพื่อดึงข้อมูลจริงจาก Google Sheet'; a.style.cssText='position:fixed;left:0;right:0;top:0;z-index:99999;background:#2563eb;color:#fff;text-align:center;padding:10px;font:14px system-ui,sans-serif;text-decoration:none';
      (document.body||document.documentElement).appendChild(a); };
    if(document.body) _addLogin(); else window.addEventListener('DOMContentLoaded',_addLogin);
  } }catch(e){}
  if(!cfg||!cfg.endpoint||String(cfg.endpoint).indexOf('http')!==0){ window.CM_SHEET_ON=false; return; }
  window.CM_SHEET_ON=true;
  // v2 (user Oct 17 2026): manual SYNC PAUSE. While paused, the app saves to localStorage ONLY — no
  // pull-on-load (so a stale Sheet can't overwrite local fixes mid-debugging), no background push, no
  // unload warning. Toggle from the Console: cmSyncOff() to pause, cmSyncOn() to resume (resuming pushes
  // any pending local edits up to the Sheet). State persists in localStorage so a refresh stays paused.
  function _syncPaused(){ try{ return localStorage.getItem('cm_sync_disabled')==='1'; }catch(e){ return false; } }
  window.cmSyncOff=function(){ try{ localStorage.setItem('cm_sync_disabled','1'); }catch(e){} badge('⏸ sync paused (local only)','var(--text2)'); if(window._cmUpdSyncCtl)window._cmUpdSyncCtl(); console.log('CashMan sync PAUSED — saving to localStorage only. Run cmSyncOn() to resume + push.'); };
  // v10: resuming sync pushes pending local edits (auto-sync is the normal mode). Pass false to skip push.
  window.cmSyncOn=function(doPush){ try{ localStorage.removeItem('cm_sync_disabled'); }catch(e){} console.log('CashMan sync RESUMED (auto).'); if(window._cmUpdSyncCtl)window._cmUpdSyncCtl(); if(doPush!==false){ window.cmSyncPush(); } else { badge('▶ sync resumed','var(--success,#2a7)'); } };
  window.cmSyncStatus=function(){ return _syncPaused()?'paused':'on'; };
  // v7: explicit, user-triggered upload of the whole local D to the Sheet (bypasses the dirty gate).
  // Works whether sync is paused or on. Shows a result badge.
  window.cmSyncPush=function(){
    if(typeof D==='undefined'||!D||!D.profile){ badge('⚠ no data to push','var(--error,#c33)'); return; }
    if(!isReal(D)){ badge('⚠ local data empty - not pushed','var(--error,#c33)'); console.warn('CashMan: data looks empty - not pushed'); return; }
    badge('↑ pushing to Sheet…');
    var _out=null; __call(cfg.endpoint+'?action=all&token='+encodeURIComponent(cfg.readToken||cfg.writeToken)+'&t='+Date.now(),undefined,3).then(function(rs){ var rm=(rs&&rs.ok&&rs.data)||null, lc=JSON.parse(JSON.stringify(D)); if(rm&&rm.profile&&!getBase()) throw new Error('เครื่องนี้ยังไม่เคย sync กับ Sheet - ไม่ส่งทับ (กดโหลดจาก Sheet ก่อน)'); _out=(rm&&rm.profile)?merged(lc,rm):lc; return post(_out); }).then(function(res){
      if(!res||!res.ok) throw new Error((res&&res.error)||'push failed');
      setBase(_out); dirty(false); badge('✓ pushed to Sheet','var(--success,#2a7)'); console.log('CashMan: pushed to Sheet OK');
    }).catch(function(e){ if(/bad token/.test(String((e&&e.message)||e))) __badToken('cm_sheet_cfg'); badge('⚠ push failed: '+String((e&&e.message)||e).slice(0,70),'var(--error,#c33)'); console.warn('CashMan push failed:',e); });
  };
  // Dec 25 2026: explicit FULL overwrite of the Sheet with THIS browser's data (use only on the device that has the correct data)
  window.cmReloadFromSheet=function(){ var go=function(){ location.href=location.pathname+'?fromsheet=1'+location.hash; };
    var msg='ล้างข้อมูลในเครื่องนี้ แล้วโหลดจาก Google Sheet ใหม่?'+(dirty()?' \u26a0 เครื่องนี้มีข้อมูลที่ยังไม่ได้ส่งขึ้น Sheet จะหายไป':'');
    if(typeof cmConfirm==='function') cmConfirm(msg,go,{title:'โหลดจาก Sheet ใหม่'}); else go(); };
  window.cmSyncForcePush=function(){ if(typeof D==='undefined'||!D||!isReal(D)){ badge('\u26a0 local data empty - not pushed','var(--error,#c33)'); return; }
    var go=function(){ badge('\u2191 overwriting Sheet\u2026'); post(JSON.parse(JSON.stringify(D))).then(function(r){ if(!r||!r.ok) throw new Error((r&&r.error)||'push failed'); setBase(JSON.parse(JSON.stringify(D))); dirty(false); badge('\u2713 Sheet = ข้อมูลเครื่องนี้แล้ว','var(--success,#2a7)'); }).catch(function(e){ badge('\u26a0 '+String((e&&e.message)||e).slice(0,80),'var(--error,#c33)'); }); };
    var msg='เขียนทับ Google Sheet ทั้งหมดด้วยข้อมูลในเครื่องนี้? (Last modified '+String(D.last_modified||'').replace('T',' ').slice(0,16)+')';
    if(typeof cmConfirm==='function') cmConfirm(msg,go,{title:'Force Push'}); else go(); };
  var _adopting=0;   // Dec 28: saves fired while redrawing adopted Sheet data are NOT new edits (stopped endless 'saving to Sheet…' loop)
  function noLM(x){ try{ var c=JSON.parse(typeof x==='string'?x:JSON.stringify(x)); delete c.last_modified; return JSON.stringify(c); }catch(e){ return ''; } }
  var DIRTY='cashflow_sheet_dirty', timer=null, pushing=false, gen=0;
  // Dec 25 2026: SAFE RESET for a stale phone/iPad — open index.html?fromsheet=1 : throw away THIS browser's copy
  // (nothing is pushed), then the first pull adopts the Google Sheet as a brand-new browser would.
  try{ if(/[?&]fromsheet=1/.test(location.search)){ localStorage.removeItem((typeof SKEY!=='undefined'&&SKEY)||'cashflow_v5'); localStorage.removeItem('cashflow_sheet_base'); localStorage.removeItem(DIRTY);
    try{ history.replaceState(null,'',location.pathname+location.hash); }catch(e){} window.__cmFromSheet=1; } }catch(e){}
  // NEW-BROWSER GUARD: if this browser had NO CashMan data before the app started, the local D is
  // just defaults (+ auto-synced utility bills). Never let that overwrite the real Sheet:
  // pushes are blocked until the first pull has finished, and a fresh browser always ADOPTS the Sheet.
  var hadLocal=false; try{ hadLocal=!!localStorage.getItem((typeof SKEY!=='undefined'&&SKEY)||'cashflow_v5'); }catch(e){}
  var pulledOnce=false;
  // REAL-DATA GUARD (Oct 7 incident): empty/default data must never reach the Sheet, and must never win
  // over real data, whatever the timestamps say.
  function realScore(x){
    if(!x||typeof x!=='object'||!x.profile) return 0;
    var n=0; ['todos','wishlist','planned','monthly','yearly','installments','cards'].forEach(function(k){ if(Array.isArray(x[k])) n+=x[k].length; });
    if(x.bill_payments&&typeof x.bill_payments==='object') n+=Object.keys(x.bill_payments).length;
    return n;
  }
  function isReal(x){ return !!(x&&x.profile&&String(x.profile.name||'').trim()) && realScore(x)>=5; }
  window.__cmIsReal=isReal;
  function dirty(v){ try{ if(v===undefined) return localStorage.getItem(DIRTY)==='1'; v?localStorage.setItem(DIRTY,'1'):localStorage.removeItem(DIRTY);}catch(e){} return false; }
  function badge(txt,color){
    try{ var el=document.getElementById('cm-sync-badge');
      if(!el){ el=document.createElement('div'); el.id='cm-sync-badge';
        el.style.cssText='position:fixed;right:10px;bottom:10px;z-index:9999;font-size:10px;padding:3px 8px;border-radius:10px;background:var(--bg3,#eee);color:var(--text2,#555);border:1px solid var(--border,#ddd);pointer-events:none';
        (document.body||document.documentElement).appendChild(el); }
      el.textContent=txt; el.style.color=color||''; el.style.display='';
      clearTimeout(el._t); if(/synced/.test(txt)) el._t=setTimeout(function(){el.style.display='none';},2500);
    }catch(e){}
  }

  // Robust call (Oct 8 2026): retry Google cold-start / HTML error pages up to 3x before giving up.
  function __call(url,opt,tries,onWait){
    tries=tries||3;
    return fetch(url,opt).then(function(r){ return r.text(); }).then(function(t){
      try{ return JSON.parse(t); }catch(e){ throw new Error('Google ยังไม่ตอบ (หน้า error)'); }
    }).catch(function(e){
      if(tries<=1) throw e;
      if(onWait) onWait();
      return new Promise(function(res){ setTimeout(res, tries===3?2500:6000); }).then(function(){ return __call(url,opt,tries-1,onWait); });
    });
  }

  // Bad session (Oct 8 2026): iPhone Home-Screen apps keep their OWN storage (separate from Safari), so an old
  // session survives a password change -> 'bad token'. Clear the stale web session and show a Login bar.
  function __badToken(key){
    try{ var c=JSON.parse(localStorage.getItem(key)||'null'); if(!c||String(c.writeToken||'').indexOf('ses_')!==0) return; localStorage.removeItem(key); }catch(e){ return; }
    try{ if(document.getElementById('relogin-bar')) return; var a=document.createElement('a'); a.id='relogin-bar'; a.href='login.html';
      a.textContent='🔐 Session หมดอายุ — แตะเพื่อ Login ใหม่'; a.style.cssText='position:fixed;left:0;right:0;top:0;z-index:100001;background:#dc2626;color:#fff;text-align:center;padding:12px;padding-top:calc(12px + env(safe-area-inset-top));font:600 14px system-ui,sans-serif;text-decoration:none';
      document.body.appendChild(a); }catch(e){}
  }
  function post(data){
    return __call(cfg.endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({token:cfg.writeToken,action:'replaceAll',data:data})},3,function(){ badge('\u21bb กำลังปลุก Google\u2026'); });
  }
  // ===== v12 (Dec 4 2026): 3-WAY PER-RECORD MERGE before every push =====
  // BASE = the copy this browser last agreed with the Sheet (after a pull or a successful push).
  // On push: fetch Sheet (REMOTE), merge(BASE, LOCAL, REMOTE), push the merge, adopt it locally.
  //  • arrays of {id}: per id — changed locally → local; else remote. Added on either side kept.
  //    Deleted locally (in base, not local, unchanged remote) → removed; deleted remotely → removed unless edited locally.
  //  • plain objects (bill_payments, retirement, profile…): merged per key, recursively.
  //  • scalars / arrays without ids: local if changed since base, else remote.
  // So a stale tab/device only writes what IT changed — it can no longer wipe edits made elsewhere.
  var BASEK='cashflow_sheet_base', _memBase=null;
  function getBase(){ if(_memBase) return _memBase; try{ return JSON.parse(localStorage.getItem(BASEK)||'null'); }catch(e){ return null; } }
  function setBase(x){ _memBase=null; try{ localStorage.setItem(BASEK,JSON.stringify(x)); }catch(e){ try{ localStorage.removeItem(BASEK); }catch(_){} _memBase=x; } }
  // Dec 25 2026: iPhone/iPad Safari localStorage quota (~5MB) is smaller than PC Chrome. setItem of the Sheet data failed
  // SILENTLY -> loadD() read the old/empty copy -> phone showed stale/0 accounts while the badge said '✓ synced'.
  // saveMain(): free space (drop base copy + caches) and retry; if it still doesn't fit, keep the data in memory and serve it to loadD.
  var _memMain=null;
  function saveMain(str){ var K=(typeof SKEY!=='undefined'&&SKEY)||'cashflow_v5';
    try{ localStorage.setItem(K,str); _memMain=null; return true; }catch(e){}
    ['cashflow_sheet_base','cm_inspay_cache','cashflow_v4'].forEach(function(k){ try{ localStorage.removeItem(k); }catch(_){} });
    try{ localStorage.removeItem(K); localStorage.setItem(K,str); _memMain=null; return true; }catch(e){}
    _memMain=str; badge('\u26a0 เครื่องนี้พื้นที่เก็บไม่พอ \u2014 ใช้ข้อมูลจาก Sheet (ไม่บันทึกในเครื่อง)','var(--warning,#d97706)'); return false; }
  try{ var _sG0=window.sG; if(typeof _sG0==='function'){ window.sG=function(k){ if(_memMain&&k===((typeof SKEY!=='undefined'&&SKEY)||'cashflow_v5')) return _memMain; return _sG0.apply(this,arguments); }; } }catch(e){}
  window.__cmStoreInfo=function(){ var n=0; try{ for(var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); n+=k.length+(localStorage.getItem(k)||'').length; } }catch(e){} return {chars:n, mem:!!_memMain, memBase:!!_memBase}; };
  function J(x){ return JSON.stringify(x===undefined?null:x); }
  function isObj(x){ return x&&typeof x==='object'&&!Array.isArray(x); }
  function idArr(a){ return Array.isArray(a)&&a.length>0&&a.every(function(r){ return r&&typeof r==='object'&&r.id!=null; }); }
  function m3(b,l,r){
    if(J(l)===J(r)) return l;
    if(J(l)===J(b)) return r;          // only remote changed
    if(J(r)===J(b)) return l;          // only local changed
    if(isObj(l)&&isObj(r)&&('balance' in l||'balance' in r)&&J(l.balance)!==J(r.balance)&&J(l.balance)!==J(b&&b.balance)&&J(r.balance)!==J(b&&b.balance)){   // v13: both sides changed a balance → newest date wins
      var lk=String(l.balance_date||'')+String(l.balance_ts||''), rk=String(r.balance_date||'')+String(r.balance_ts||''); if(rk>lk){ var t2=l; l=r; r=t2; } }
    if(isObj(l)&&isObj(r)){ var o={}, ks={}; [b||{},l,r].forEach(function(x){ Object.keys(x).forEach(function(k){ ks[k]=1; }); });
      Object.keys(ks).forEach(function(k){ var bb=isObj(b)?b[k]:undefined, lv=l[k], rv=r[k];
        if(lv===undefined&&rv===undefined) return;
        if(lv===undefined){ if(J(rv)===J(bb)) return; o[k]=rv; return; }      // deleted locally, unchanged remotely → stay deleted
        if(rv===undefined){ if(J(lv)===J(bb)) return; o[k]=lv; return; }      // deleted remotely, unchanged locally → stay deleted
        o[k]=m3(bb,lv,rv); }); return o; }
    if((idArr(l)||!l||!l.length)&&(idArr(r)||!r||!r.length)&&(Array.isArray(l)||Array.isArray(r))){
      var B={}, L={}, R={}, order=[];
      (Array.isArray(b)?b:[]).forEach(function(x){ if(x&&x.id!=null) B[x.id]=x; });
      (l||[]).forEach(function(x){ L[x.id]=x; order.push(x.id); });
      (r||[]).forEach(function(x){ R[x.id]=x; if(!(x.id in L)) order.push(x.id); });
      var out=[]; order.forEach(function(id){ var bb=B[id], lv=L[id], rv=R[id];
        if(lv&&rv){ out.push(m3(bb,lv,rv)); return; }
        if(lv&&!rv){ if(bb&&J(lv)===J(bb)) return; out.push(lv); return; }   // remote deleted it (keep if I edited)
        if(rv&&!lv){ if(bb&&J(rv)===J(bb)) return; out.push(rv); return; }   // I deleted it (keep if they edited)
      }); return out; }
    return l;                          // both changed a scalar/plain array → local (latest action on this device)
  }
  function merged(local,remote){
    var base=getBase();
    if(!base||!isReal(remote)) return local;   // no base yet (first run after update) → previous behaviour
    var m=m3(base,local,remote);
    m.last_modified=new Date().toISOString();
    return m;
  }
  window.__cmMerge3=m3;
  // v13: rebuild balances from the newest Balance Log / Pocket Log entry (logs survive merges) — preview, then apply
  window.cmRestoreBalances=function(){
    if(typeof D==='undefined'||!D) return; var key=function(e){ return String(e.date||'')+'|'+String(e.ts||''); }, ch=[];
    var lastA={}; (D.balance_log||[]).forEach(function(e){ if(e&&e.acct&&(!lastA[e.acct]||key(e)>key(lastA[e.acct]))) lastA[e.acct]=e; });
    var lastP={}; (D.pocket_log||[]).forEach(function(e){ if(e&&e.pocket_id&&(!lastP[e.pocket_id]||key(e)>key(lastP[e.pocket_id]))) lastP[e.pocket_id]=e; });
    (D.accounts||[]).forEach(function(a){ var P=Array.isArray(a.pockets)?a.pockets:[];
      P.forEach(function(p){ var e=lastP[p.id]; if(e&&String(e.date||'')>=String(p.balance_date||'')&&Math.abs((+e.balance||0)-(+p.balance||0))>0.004) ch.push({k:'p',a:a,p:p,e:e}); });
      if(!P.length){ var e=lastA[a.id]; if(e&&String(e.date||'')>=String(a.balance_date||'')&&Math.abs((+e.balance||0)-(+a.balance||0))>0.004) ch.push({k:'a',a:a,e:e}); } });
    var F=function(n){ return (+n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}); };
    var o=document.createElement('div'); o.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:10070;display:flex;align-items:center;justify-content:center;padding:12px';
    o.innerHTML='<div style="background:var(--bg2,#fff);color:var(--text);border-radius:10px;padding:16px 18px;width:min(640px,96vw);max-height:90vh;overflow:auto;box-sizing:border-box"><h3 style="margin:0 0 8px;font-size:14px">♻️ กู้ยอดจาก Log ล่าสุด</h3>'+
      (ch.length?'<table class="tbl" style="width:100%;font-size:11px"><thead><tr><th>บัญชี / Pocket</th><th class="r">ตอนนี้</th><th class="r">จาก Log</th><th>วันที่ Log</th></tr></thead><tbody>'+ch.map(function(c){ return '<tr><td>'+(c.a.name||c.a.id)+(c.p?' › '+(c.p.name||c.p.id):'')+'</td><td class="r" style="color:var(--text3)">'+F(c.p?c.p.balance:c.a.balance)+'</td><td class="r" style="font-weight:700">'+F(c.e.balance)+'</td><td style="font-size:10px">'+(c.e.date||'')+(c.e.ts?' '+String(c.e.ts).slice(11,16):'')+'</td></tr>'; }).join('')+'</tbody></table>'
        :'<div style="color:var(--success);font-size:12px">✓ ยอดตรงกับ Log ล่าสุดแล้ว ไม่มีอะไรต้องกู้</div>')+
      '<div style="display:flex;justify-content:space-between;margin-top:12px"><button class="btn btn-ghost" id="rb-no">Cancel</button>'+(ch.length?'<button class="btn btn-primary" id="rb-ok">✓ กู้ '+ch.length+' รายการ</button>':'')+'</div></div>';
    document.body.appendChild(o); var close=function(){ o.remove(); };
    var ok=function(){ ch.forEach(function(c){ var t=c.p||c.a; t.balance=+c.e.balance; t.balance_date=c.e.date||t.balance_date; t.balance_ts=c.e.ts||''; });
      (D.accounts||[]).forEach(function(a){ if(Array.isArray(a.pockets)&&a.pockets.length&&ch.some(function(c){ return c.a===a&&c.p; })){ a.balance=Math.round(a.pockets.reduce(function(s,p){ return s+(+p.balance||0); },0)*100)/100;
        a.balance_date=a.pockets.reduce(function(m,p){ return String(p.balance_date||'')>m?String(p.balance_date):m; },''); } });
      close(); try{ saveD(); }catch(e){} try{ renderAllTabs(); }catch(e){} if(typeof toast==='function') toast('♻️ กู้ยอดแล้ว '+ch.length+' รายการ'); };
    o.querySelector('#rb-no').onclick=close; var b=o.querySelector('#rb-ok'); if(b) b.onclick=ok;
    o.addEventListener('keydown',function(e){ if(e.key==='Escape') close(); if(e.key==='Enter'&&b){ e.preventDefault(); ok(); } }); (b||o.querySelector('#rb-no')).focus();
  };
  function push(){
    if(_syncPaused()){ return; }           // sync paused -> local-only, never push
    if(!pulledOnce){ return; }            // wait for the first Sheet read (pull will push afterwards if needed)
    if(pushing){ schedule(1500); return; }
    if(typeof D==='undefined'||!D||!D.profile) return;
    if(!isReal(D)){ console.warn('CashMan: local data looks empty/default - NOT sent to Sheet'); badge('\u26a0 local data empty - not sent','var(--error,#c33)'); return; }
    pushing=true; badge('\u2191 saving to Sheet\u2026');
    var snap=JSON.stringify(D), g=gen, out=null;
    // fetch Sheet first → merge → push merged
    __call(cfg.endpoint+'?action=all&token='+encodeURIComponent(cfg.readToken||cfg.writeToken)+'&t='+Date.now(),undefined,3)
    .then(function(res){
      var remote=(res&&res.ok&&res.data)||null, local=JSON.parse(snap);
      out=(remote&&remote.profile)?merged(local,remote):local;
      if(!isReal(out)) throw new Error('merge result empty - not sent');
      return post(out);
    }).then(function(res){
      if(!res||!res.ok) throw new Error((res&&res.error)||'save failed');
      setBase(out);
      // adopt what came from other devices (only if nothing new was typed meanwhile)
      if(g===gen && noLM(out)!==noLM(snap)){
        saveMain(JSON.stringify(out));
        _adopting=1; try{ loadD(); DATA_READY=true; try{ simulate(); }catch(e){} try{ renderAllTabs(); }catch(e){} }catch(e){} _adopting=0;
        if(typeof toast==='function') toast('\u2601 รวมข้อมูลจากเครื่องอื่นแล้ว');
      }
      if(g===gen) dirty(false); else schedule(1500);   // newer edits arrived meanwhile -> push again
      badge('\u2713 synced','var(--success,#2a7)');
    }).catch(function(e){
      console.warn('CashMan Sheet push failed (kept locally, retry in 30s):',e);
      if(/bad token/.test(String((e&&e.message)||e))) __badToken('cm_sheet_cfg'); badge('\u26a0 not saved: '+String((e&&e.message)||e).slice(0,80),'var(--error,#c33)'); schedule(30000);
    }).then(function(){ pushing=false; });
  }
  function schedule(ms){ clearTimeout(timer); timer=setTimeout(push,ms); }
  // hook saveD (defined in data.js, which loads before this file)
  var _saveD=window.saveD;
  if(typeof _saveD==='function'){
    window.saveD=function(){ var r=_saveD.apply(this,arguments); if(_adopting) return r; gen++; dirty(true); schedule(1500); return r; };
  }
  // v11: local last_modified as stored BEFORE this session's load-time auto-saves (migrations,
  // card/utility auto-sync). Those stamp last_modified=now, which made a stale device look newer than
  // the Sheet -> it kept old data and pushed it over the other device. First pull compares against this.
  var _llBoot=(typeof window.__cmBootLM==='string')?window.__cmBootLM:(function(){try{return (JSON.parse(localStorage.getItem(SKEY)||'null')||{}).last_modified||'';}catch(e){return '';}})();
  function pull(){
    if(_syncPaused()){ badge('⏸ sync paused (local only)','var(--text2)'); return; }   // paused -> don't pull Sheet over local
    if(pulledOnce && dirty()){ schedule(0); return; }   // unsent local edits win: push them first
    var g=gen; badge('\u21bb syncing\u2026');
    __call(cfg.endpoint+'?action=all&token='+encodeURIComponent(cfg.readToken||cfg.writeToken)+'&t='+Date.now(),undefined,3,function(){ badge('\u21bb กำลังปลุก Google\u2026'); })
      .then(function(res){
        if(!res||!res.ok) throw new Error((res&&res.error)||'load failed');
        var remote=res.data||{};
        var first=!pulledOnce; pulledOnce=true;
        if(!first && (dirty()||g!==gen)){ badge('\u2713 synced','var(--success,#2a7)'); return; }   // edited while fetching
        if(!remote.profile){                       // empty Sheet (first run) -> upload local data
          if(typeof D!=='undefined'&&D&&D.profile){ gen++; dirty(true); schedule(0); }
          return;
        }
        var rl=remote.last_modified||'', ll=(typeof D!=='undefined'&&D&&D.last_modified)||'';
        if(first && _llBoot) ll=_llBoot;   // v11: ignore load-time auto-save timestamps on first pull
        var lReal=(typeof D!=='undefined')&&isReal(D), rReal=isReal(remote);
        var takeRemote = rReal && ( !lReal || rl>ll || (first && !hadLocal) || (first && !getBase() && !dirty()) );   // v13: no agreed base + nothing unsent → trust Sheet (stale phone can't overwrite)   // real Sheet beats empty local, always
        if(!rReal && lReal){ gen++; dirty(true); schedule(0); badge('\u2191 restoring Sheet from local\u2026'); return; } // Sheet empty/broken -> repair from local
        if(takeRemote){
          setBase(remote);                         // v12: this is now the agreed copy
          saveMain(JSON.stringify(remote));
          _adopting=1; loadD(); DATA_READY=true;               // re-run CashMan's own migrations on the Sheet data
          try{ loadForm(); }catch(e){}
          try{ if(typeof utilAutoSyncPlanned==='function') utilAutoSyncPlanned(); }catch(e){}
          try{ simulate(); }catch(e){}
          try{ renderAllTabs(); }catch(e){} _adopting=0;
          if(typeof toast==='function') toast('\u2601 Loaded newer data from Google Sheet');
          dirty(false);
        } else if((ll && ll>rl) || dirty()){ if(!getBase()) setBase(remote); gen++; dirty(true); schedule(0); }   // v12: no base yet → Sheet is base, so only local diffs win
        else { setBase(remote); }
        badge('\u2713 synced','var(--success,#2a7)');
      }).catch(function(e){ console.warn('CashMan Sheet pull failed (using local data):',e); if(/bad token/.test(String((e&&e.message)||e))) __badToken('cm_sheet_cfg'); badge('\u26a0 offline: '+String((e&&e.message)||e).slice(0,80),'var(--error,#c33)'); });
  }
  window.cmSheetSyncNow=function(){ (pulledOnce&&dirty())?schedule(0):pull(); };
  window.__cmSheetState=function(){ return {pulledOnce:pulledOnce,hadLocal:hadLocal,dirty:dirty(),gen:gen}; };
  window.addEventListener('beforeunload',function(e){ if(!_syncPaused()&&dirty()){ e.preventDefault(); e.returnValue=''; } });
  // v10: NO floating buttons. Sync is AUTO by default. The pause switch + manual Push live in
  // Setup page > "Google Sheet Sync" card (checkbox #set-sync-pause, button calls cmSyncPush).
  // This updater keeps that card's checkbox + status label in sync with the current state.
  window._cmUpdSyncCtl=function(){
    try{
      var cb=document.getElementById('set-sync-pause');
      if(cb) cb.checked=_syncPaused();
      var st=document.getElementById('set-sync-status');
      if(st) st.textContent=_syncPaused()?'⏸ หยุด sync อยู่ (เซฟแค่ในเครื่อง)':'✓ sync อัตโนมัติเปิดอยู่';
    }catch(e){}
  };
  // Checkbox handler (called from the Setup card). Checked = pause; unchecked = resume + push.
  window.cmSyncTogglePause=function(paused){ if(paused){ window.cmSyncOff(); } else { window.cmSyncOn(true); } };
  if(document.body) window._cmUpdSyncCtl(); else window.addEventListener('DOMContentLoaded',function(){ window._cmUpdSyncCtl(); });

  // Dec 25 2026: phone / iPad keep the page alive in the background -> pull again when the app comes back to the front
  // (and every 2 min while visible). Unsent local edits are pushed first (3-way merge), never blindly overwritten.
  var _lastPull=Date.now();
  function _resume(){ if(document.visibilityState!=='visible'||!pulledOnce||pushing) return; if(Date.now()-_lastPull<15000) return; _lastPull=Date.now(); (dirty())?schedule(0):pull(); }
  document.addEventListener('visibilitychange',_resume); window.addEventListener('focus',_resume); window.addEventListener('pageshow',function(e){ if(e.persisted) _resume(); });
  setInterval(function(){ if(document.visibilityState==='visible'&&Date.now()-_lastPull>120000) _resume(); },30000);
  // run after app.js finished its init (load + first render)
  if(document.readyState==='complete') setTimeout(pull,300); else window.addEventListener('load',function(){ setTimeout(pull,300); });
})();
