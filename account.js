/* Signed-in account: header avatar menu + notification panel on every page, username modal, and profile settings.
   Works with Supabase (config.js must have the url and key). */
(function(){
  var C=window.SK_CFG||{};if(!(C.url&&C.anon))return;
  var url=C.url.replace(/\/+$/,''),KEY='sk_sess',UKEY='sk_user',PKEY='sk_prefs',MKEY='sk_ntf_mutes';
  var web=/^https?:$/.test(location.protocol);
  function go(n){location.href=n==='index'?(web?'./':'index.html'):(web?n:n+'.html')}
  function goReplace(n){location.replace(n==='index'?(web?'./':'index.html'):(web?n:n+'.html'))}
  function $(s,r){return (r||document).querySelector(s)}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function fade(d){if(!d||!d.parentNode)return;d.classList.add('out');setTimeout(function(){if(d.parentNode)d.remove()},220)}
  function rd(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}}
  function wr(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
  function api(path,o){
    o=o||{};var h={apikey:C.anon,'Content-Type':'application/json'};if(o.token)h.Authorization='Bearer '+o.token;if(o.prefer)h.Prefer=o.prefer;
    return fetch(url+path,{method:o.method||'GET',headers:h,body:o.body?JSON.stringify(o.body):undefined}).then(function(r){
      return r.text().then(function(t){var j=null;try{j=t?JSON.parse(t):null}catch(e){}
        if(!r.ok){var em=(j&&(j.msg||j.error_description||j.message))||'Request failed';if(/banned|blocked/i.test(em)&&!/login|password/i.test(path))setTimeout(function(){terminated(rd(UKEY))},0);throw Object.assign(new Error(em),{status:r.status,code:j&&j.code})}return j})});
  }
  /* coming back from Google / Microsoft on any page. A LOGIN return is held as "pending" and sent to the log in page,
     where the person must type their SK password (or finish creating the account). Only a profile "link" return keeps the session. */
  if(/access_token=/.test(location.hash)){
    var hp=new URLSearchParams(location.hash.slice(1));
    if(hp.get('access_token')){
      var goK=null,oldS=rd(KEY);try{goK=sessionStorage.getItem('sk_oauth_go');sessionStorage.removeItem('sk_oauth_go')}catch(e){}
      var nS={access:hp.get('access_token'),refresh:hp.get('refresh_token'),exp:Date.now()+(+hp.get('expires_in')||3600)*1000,provider:goK&&goK!=='link'?goK:((oldS&&oldS.provider)||'email')};
      if(hp.get('type')==='recovery'){wr(KEY,nS);try{sessionStorage.setItem('sk_recovery','1')}catch(e){}}
      else if(goK&&goK!=='link'){try{sessionStorage.setItem('sk_pend',JSON.stringify(nS))}catch(e){}try{history.replaceState(null,'',location.pathname)}catch(e){}location.replace(/^https?:$/.test(location.protocol)?'login':'login.html')}
      else{wr(KEY,nS);if(goK==='link'){try{sessionStorage.setItem('sk_linked','1')}catch(e){}}}
    }
    try{history.replaceState(null,'',location.pathname)}catch(e){}
  }
  /* ---- session ---- */
  function sess(){return rd(KEY)}
  function checkBlocked(id){
    if(!id)return Promise.resolve(false);
    return api('/rest/v1/rpc/account_status',{method:'POST',body:{identifier:id}}).then(function(b){return b===true},function(){return false});
  }
  function clear(){try{localStorage.removeItem(KEY);localStorage.removeItem(UKEY)}catch(e){}}
  function token(){
    var s=sess();if(!s)return Promise.resolve(null);
    if(Date.now()<s.exp-30000)return Promise.resolve(s.access);
    if(!s.refresh){clear();return Promise.resolve(null)}
    return api('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:s.refresh}}).then(function(j){
      s.access=j.access_token;s.refresh=j.refresh_token||s.refresh;s.exp=Date.now()+(j.expires_in||3600)*1000;wr(KEY,s);return s.access},
      function(e){var c=rd(UKEY)||{};return (/banned|blocked/i.test(e&&e.message||'')?Promise.resolve(true):checkBlocked(c.email||c.username)).then(function(b){if(b){banned=true;return null}clear();return null})});
  }
  var banned=false,ready=true;
  function shape(u,pr){
    var m=u.user_metadata||{};pr=pr||{};
    return {id:u.id,email:u.email||'',username:pr.username||'',
      name:pr.display_name||m.display_name||m.full_name||m.name||(u.email||'').split('@')[0]||'Member',
      photo:m.custom_avatar||'',bio:pr.bio||'',phone:pr.phone||'',phoneOk:!!pr.phone_verified,phoneAsked:pr.phone_verify_asked||'',
      unchanged:pr.username_changed_at||'',waived:!!pr.username_cooldown_waived,
      role:pr.role||'member',blocked:!!pr.blocked&&(!pr.blocked_until||new Date(pr.blocked_until).getTime()>Date.now()),reason:pr.block_reason||'',code:pr.block_code||'',website:pr.website||'',location:pr.location||'',
      provider:(u.app_metadata&&u.app_metadata.provider)||'google',emailOk:!!pr.email_verified,emailSrc:pr.email_source||'password',ids:(u.identities||[]).map(function(i){return {id:i.identity_id||i.id,provider:i.provider}}),pwAt:m.pw_changed_at||'',hasPw:!!m.pw_changed_at||!!pr.pw_set||((u.app_metadata&&u.app_metadata.provider)||'google')==='email',created:u.created_at,unlockAt:pr.points_unlock_at||(u.created_at?new Date(new Date(u.created_at).getTime()+3600000).toISOString():''),until:pr.blocked_until||'',last:u.last_sign_in_at,prefs:m.prefs||{},ready:ready};
  }
  function getProfile(t,id){
    return api('/rest/v1/profiles?id=eq.'+encodeURIComponent(id)+'&select=*',{token:t}).then(function(r){
      if(r&&r[0])return r[0];
      return api('/rest/v1/profiles',{method:'POST',token:t,prefer:'resolution=ignore-duplicates,return=representation',body:{id:id}}).then(function(x){return (x&&x[0])||{}},function(){return {}});
    },function(e){if(e.status===404||e.status===400||/relation|schema cache|profiles/i.test(e.message)){ready=false;return {}}throw e});
  }
  function loadUser(){
    return token().then(function(t){
      if(!t)return null;
      return api('/auth/v1/user',{token:t}).then(function(u){
        return getProfile(t,u.id).then(function(pr){var x=shape(u,pr);wr(UKEY,x);return x},function(){var x=shape(u,{});wr(UKEY,x);return x});
      },function(e){var c=rd(UKEY)||{};if(/banned|blocked/i.test(e.message||'')){banned=true;return null}if(e.status===401||e.status===403){return checkBlocked(c.email||c.username).then(function(b){if(b){banned=true;return null}clear();return null})}return rd(UKEY)});
    });
  }
  function saveMeta(patch){
    return token().then(function(t){if(!t)throw new Error('Please log in again.');return api('/auth/v1/user',{method:'PUT',token:t,body:{data:patch}})}).then(function(){return loadUser()});
  }
  var RESERVED=['admin','administrator','root','support','owner','moderator','system','api','login','account','sk','skillsknowledge'];
  function evalUsername(raw){
    var s=String(raw||''),lo=s.toLowerCase();
    return {
      empty:!s.length,
      len:s.length>=6&&s.length<=20,
      noDigitStart:s.length>0&&!/^[0-9]/.test(lo),
      chars:s.length>0&&/^[a-z0-9_.]+$/.test(lo),
      notReserved:s.length>0&&RESERVED.indexOf(lo)===-1,
      norm:lo
    };
  }
  function checkName(n){
    var r=evalUsername(n);
    if(r.empty)return 'Enter a username.';
    if(!r.chars)return 'Use only letters, numbers, periods (.) and underscores (_) — no spaces, emojis or symbols.';
    if(!r.noDigitStart)return 'Username cannot start with a number.';
    if(!r.len)return 'Username must be 6 to 20 characters long.';
    if(!r.notReserved)return 'That username is reserved.';
    return '';
  }
  function nameFree(n){return token().then(function(t){return api('/rest/v1/rpc/username_free',{method:'POST',token:t,body:{name:n}})})}
  function saveProfile(patch){
    patch.updated_at=new Date().toISOString();
    return token().then(function(t){if(!t)throw new Error('Please log in again.');
      return api('/rest/v1/profiles?id=eq.'+encodeURIComponent((rd(UKEY)||{}).id),{method:'PATCH',token:t,prefer:'return=representation',body:patch})})
      .then(function(){return loadUser()},function(e){if(e.status===409||e.code==='23505')throw new Error(/phone/i.test(e.message)?'That phone number is already used.':'That username is already taken.');throw e});
  }
  function changeUsername(nextName){
    return token().then(function(t){
      if(!t)throw new Error('Please log in again.');
      return api('/rest/v1/rpc/change_username',{method:'POST',token:t,body:{p_username:nextName}}).then(function(){return loadUser()},function(e){
        if(e.status===404||/change_username/i.test(e.message||'')){return saveProfile({username:nextName})}
        throw e;
      });
    });
  }
  function signOut(global){
    return token().then(function(t){if(t)return api('/auth/v1/logout'+(global?'?scope=global':''),{method:'POST',token:t}).catch(function(){})}).then(function(){clear();go('index')});
  }
  window.skTerminated=function(u){terminated(u||null)};
  window.skUser={get:loadUser,signOut:signOut,token:token,api:api};

  /* ---- preferences, applied on every page ---- */
  function applyPrefs(p){var c=document.documentElement.classList;c.toggle('reduce-motion',!!(p&&p.reduceMotion));c.toggle('big-text',!!(p&&p.bigText));if(window.skTheme)window.skTheme(p&&p.theme)}
  applyPrefs(rd(PKEY));

  var cached=rd(UKEY),has=!!sess();
  var css=document.createElement('style');
  css.textContent='.reduce-motion .snow{display:none!important}.reduce-motion *,.reduce-motion *::before,.reduce-motion *::after{animation-duration:.001ms!important;animation-iteration-count:1!important;transition-duration:.001ms!important}html.big-text{font-size:17px}'+
  '.acct{position:relative;display:flex;align-items:center;gap:10px}.acct-btn{position:relative;display:block;width:38px;height:38px;border-radius:50%;border:0;background:linear-gradient(135deg,#2f6bff,#7a5cf5);color:#fff;padding:0;cursor:pointer;overflow:hidden;font:700 .9rem var(--f-body)}'+
  '.acct-btn .ini{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}.acct-btn img,.av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.acct-btn:hover{filter:brightness(1.15)}'+
  '.ntf{position:relative}.ntf-btn{position:relative;display:grid;place-items:center;width:36px;height:36px;border-radius:50%;border:0;background:rgba(var(--tint),.16);color:var(--fg,#fff);padding:0;cursor:pointer;transition:background .15s}.ntf-btn:hover{background:rgba(var(--tint),.26)}'+
  '.top .bar:has(>nav) .ntf-btn{width:34px;height:34px}'+
  '.ntf-btn svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}'+
  '.ntf-dot{position:absolute;top:-3px;right:-3px;min-width:18px;height:18px;padding:0 5px;border-radius:99px;background:#0369a1;color:#fff;font:800 .68rem/18px var(--f-body);text-align:center;box-shadow:0 0 0 2px #fff}.ntf-dot[hidden]{display:none}'+
  '.ntf-dot.imp{background:#dc2626}'+
  '.ntf-pop{position:absolute;right:0;top:calc(100% + 10px);z-index:62;display:flex;align-items:center;gap:.5rem;width:max-content;max-width:min(310px,calc(100vw - 24px));padding:.55rem .65rem .55rem .9rem;border-radius:999px;background:#0f172a;color:#fff;box-shadow:0 12px 32px rgba(15,23,42,.28);font:700 .8rem var(--f-body);animation:ntfpop .25s ease both}'+
  '.ntf-pop.imp{background:#b91c1c;color:#fff}'+
  '.ntf-pop::before{content:"";position:absolute;right:14px;top:-6px;width:12px;height:12px;background:inherit;transform:rotate(45deg);border-radius:2px}'+
  '.ntf-pop[hidden]{display:none}.ntf-pop-go{border:0;background:none;color:inherit;font:inherit;padding:0;cursor:pointer;text-align:left}.ntf-pop-x{border:0;background:rgba(255,255,255,.18);color:#fff;width:22px;height:22px;border-radius:50%;font:700 .95rem/1 var(--f-body);display:grid;place-items:center;cursor:pointer;flex:none}.ntf-pop-x:hover{background:rgba(255,255,255,.32)}'+
  '@keyframes ntfpop{from{opacity:0;transform:translateY(-6px) scale(.96)}to{opacity:1;transform:none}}'+
  '.ntf-panel{position:absolute;right:-34px;top:calc(100% + 12px);width:min(460px,calc(100vw - 24px));max-height:min(78vh,600px);display:flex;flex-direction:column;border-radius:26px;background:var(--s-surface,#fff);color:var(--s-ink,#0f172a);box-shadow:0 24px 64px rgba(15,23,42,.26);border:1px solid rgba(15,23,42,.08);z-index:60;overflow:hidden}.ntf-panel[hidden]{display:none}'+
  ':root[data-theme=dark] .ntf-panel{background:#171e33;color:#f1f5f9;border-color:rgba(148,163,184,.16)}'+
  '.ntf-h{display:flex;align-items:center;justify-content:space-between;gap:.6rem;padding:.95rem 1.15rem .7rem}.ntf-h b{font:800 1.06rem var(--f-display)}.ntf-acts{display:flex;align-items:center;gap:.35rem}'+
  '.ntf-all{border:0;background:none;color:#0369a1;font:700 .79rem var(--f-body);cursor:pointer;padding:.28rem .55rem;border-radius:99px}.ntf-all:hover:not(:disabled){background:rgba(2,132,199,.1)}.ntf-all:disabled{opacity:.4;cursor:default}'+
  '.ntf-cfg{width:32px;height:32px;border:0;border-radius:50%;background:rgba(15,23,42,.06);color:inherit;display:grid;place-items:center;cursor:pointer;transition:background .15s,color .15s}.ntf-cfg:hover{background:rgba(15,23,42,.12)}.ntf-cfg.on{background:#0369a1;color:#fff}.ntf-cfg svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}'+
  ':root[data-theme=dark] .ntf-cfg{background:rgba(148,163,184,.15)}'+
  '.ntf-tabs{display:flex;flex-wrap:wrap;align-items:center;gap:.34rem;padding:0 1.1rem .75rem;border-bottom:1px solid var(--line,rgba(127,127,127,.16));overflow:visible}.ntf-tabs[hidden]{display:none}'+
  '.ntf-tab{border:0;background:rgba(15,23,42,.06);color:inherit;font:700 .77rem var(--f-body);padding:.38rem .72rem;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;gap:.3rem;white-space:nowrap;transition:background .15s,color .15s}'+
  ':root[data-theme=dark] .ntf-tab{background:rgba(148,163,184,.14)}'+
  '.ntf-tab.on{background:#0369a1;color:#fff}'+
  '.ntf-tb{display:inline-grid;place-items:center;min-width:17px;height:17px;padding:0 5px;border-radius:999px;background:rgba(15,23,42,.12);font-size:.68rem;font-weight:800}.ntf-tab.on .ntf-tb{background:rgba(255,255,255,.24);color:#fff}'+
  '.ntf-subrow{flex-basis:100%}.ntf-sub{display:flex;gap:.2rem;width:max-content;max-width:100%;margin-top:.15rem;padding:.2rem;border-radius:999px;background:rgba(15,23,42,.07)}'+
  ':root[data-theme=dark] .ntf-sub{background:rgba(148,163,184,.14)}'+
  '.ntf-subtab{border:0;background:none;color:inherit;font:700 .76rem var(--f-body);padding:.3rem .95rem;border-radius:999px;cursor:pointer;opacity:.68;transition:background .2s,opacity .2s,box-shadow .2s}.ntf-subtab:hover{opacity:1}'+
  '.ntf-subtab.on{background:#fff;color:#0f172a;opacity:1;box-shadow:0 1px 4px rgba(15,23,42,.16)}:root[data-theme=dark] .ntf-subtab.on{background:#2b3558;color:#f1f5f9}'+
  '.ntf-list{overflow-y:auto;padding:.5rem .65rem .75rem;display:grid;gap:.35rem}.ntf-list[hidden]{display:none}'+
  '.ntf-row{position:relative;display:flex;align-items:stretch;gap:.25rem;border-radius:16px;transition:background .15s}.ntf-row:hover{background:rgba(15,23,42,.05)}:root[data-theme=dark] .ntf-row:hover{background:rgba(148,163,184,.1)}'+
  '.ntf-it{flex:1;min-width:0;display:grid;grid-template-columns:40px 1fr;gap:.75rem;padding:.72rem .75rem;border:0;background:none;text-align:left;text-decoration:none;color:inherit;position:relative;cursor:pointer;border-radius:16px;font:inherit}'+
  '.ntf-ic{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:rgba(2,132,199,.12);color:#0369a1}.ntf-ic svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}'+
  '.ntf-it b{display:block;font:800 .91rem/1.3 var(--f-body);padding-right:1rem}.ntf-it p{margin:.2rem 0 0;font:500 .83rem/1.45 var(--f-body);opacity:.82}.ntf-it time{display:block;margin-top:.3rem;font:600 .72rem var(--f-body);opacity:.55}'+
  '.ntf-row.new .ntf-it::after{content:"";position:absolute;right:.65rem;top:.95rem;width:8px;height:8px;border-radius:50%;background:#0284c7}'+
  '.ntf-row.imp .ntf-ic,.ntf-it.warn .ntf-ic{background:rgba(220,38,38,.12);color:#dc2626}.ntf-row.imp .ntf-it b,.ntf-it.warn b{color:#b91c1c}:root[data-theme=dark] .ntf-row.imp .ntf-it b{color:#fca5a5}'+
  '.ntf-row.apl .ntf-ic{background:rgba(217,119,6,.14);color:#b45309}'+
  '.ntf-row.muted{opacity:.52}'+
  '.ntf-empty{padding:2.2rem 1rem;text-align:center;opacity:.65;font:600 .9rem var(--f-body)}'+
  '.ntf-set{padding:.75rem 1.15rem 1.15rem;display:grid;gap:.75rem;overflow-y:auto}.ntf-set[hidden]{display:none}'+
  '.ntf-set-h{display:flex;align-items:center;justify-content:space-between;gap:.5rem}.ntf-set-h span{font:800 .92rem var(--f-display)}.ntf-set-back{border:0;background:rgba(15,23,42,.08);color:inherit;font:700 .78rem var(--f-body);padding:.34rem .8rem;border-radius:999px;cursor:pointer}.ntf-set-back:hover{background:rgba(15,23,42,.15)}'+
  ':root[data-theme=dark] .ntf-set-back{background:rgba(148,163,184,.16)}'+
  '.ntf-set-row{display:flex;align-items:center;justify-content:space-between;gap:.8rem;padding:.75rem .9rem;border-radius:16px;background:rgba(15,23,42,.04);cursor:pointer}'+
  ':root[data-theme=dark] .ntf-set-row{background:rgba(148,163,184,.1)}'+
  '.ntf-set-row div b{display:block;font:700 .88rem var(--f-body)}.ntf-set-row div small{display:block;font:500 .78rem var(--f-body);opacity:.72;margin-top:.12rem}'+
  '.ntf-sw{position:relative;flex:none;width:42px;height:24px}.ntf-sw input{position:absolute;opacity:0;pointer-events:none}.ntf-sw i{position:absolute;inset:0;border-radius:999px;background:rgba(15,23,42,.22);transition:background .18s}.ntf-sw i::after{content:"";position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .18s}.ntf-sw input:checked+i{background:#0369a1}.ntf-sw input:checked+i::after{transform:translateX(18px)}'+
  '@media (max-width:520px){.ntf-panel{position:fixed;left:12px;right:12px;top:64px;width:auto}}'+
  '.acct-menu{position:absolute;right:0;top:calc(100% + 8px);min-width:250px;padding:.5rem;border-radius:14px;background:var(--s-surface,rgba(10,14,14,.97));box-shadow:0 14px 40px rgba(30,50,120,.2);display:none;z-index:60}'+
  '.acct.open .acct-menu{display:block}.acct-who{display:flex;gap:.7rem;align-items:center;padding:.6rem .6rem .8rem;border-bottom:1px solid var(--line,rgba(255,255,255,.1));margin-bottom:.3rem}'+
  '.acct-who div span{display:block;font-size:.78rem;color:var(--muted);overflow-wrap:anywhere}.acct-who b{display:block;font-size:.92rem;color:var(--s-ink,#fff)}'+
  '.acct-menu a,.acct-menu button{display:block;width:100%;text-align:left;padding:.6rem .7rem;border-radius:8px;border:0;background:none;color:var(--s-ink,#fff);font:600 .88rem var(--f-body);text-decoration:none;cursor:pointer}'+
  '.acct-menu a:hover,.acct-menu button:hover{background:var(--s-soft,rgba(255,255,255,.08))}'+
  '.acct-menu .acct-go{display:flex;align-items:center;justify-content:space-between;gap:.6rem}.acct-go small{margin-left:auto;font:600 .78rem var(--f-body);color:var(--muted)}.acct-go svg{width:15px;height:15px;flex:none;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;opacity:.55}'+
  '.acct-subp{animation:acct-in .22s cubic-bezier(.22,1,.36,1) both}.acct-subp[hidden],.acct-main[hidden]{display:none}.acct-main{animation:acct-in .22s cubic-bezier(.22,1,.36,1) both}@keyframes acct-in{from{opacity:0;transform:translateX(8px)}to{opacity:1;transform:none}}'+
  '.acct-subh{display:flex;align-items:center;gap:.5rem;padding:.2rem .1rem .55rem;border-bottom:1px solid var(--line,rgba(255,255,255,.1));margin-bottom:.3rem}.acct-subh b{font:800 .92rem var(--f-display);color:var(--s-ink,#fff)}'+
  '.acct-menu .acct-back{width:30px;height:30px;padding:0;display:grid;place-items:center;border-radius:50%}.acct-back svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}'+
  '.acct-menu .acct-opt{display:flex;align-items:center;justify-content:space-between}.acct-opt svg{width:17px;height:17px;fill:none;stroke:var(--s-ink,#000);stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;opacity:0;transition:opacity .15s}.acct-opt[aria-checked=true] svg{opacity:1}'+
  '.av{position:relative;display:flex;align-items:center;justify-content:center;width:44px;height:44px;flex:none;border-radius:50%;overflow:hidden;background:linear-gradient(135deg,#2f6bff,#7a5cf5);font:700 1rem var(--f-body);color:#fff}'+
  '.un-back{position:fixed;inset:0;z-index:200;display:grid;place-items:center;padding:16px;background:rgba(15,23,42,.55);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}'+
  '.un-box{width:min(420px,100%);padding:1.8rem 1.6rem;border-radius:26px;background:#fff;color:#0f172a;display:grid;gap:.85rem;position:relative;box-shadow:0 24px 64px rgba(15,23,42,.28)}'+
  ':root[data-theme=dark] .un-box{background:#171e33;color:#f1f5f9}'+
  '.un-box h2{margin:0;font-size:1.35rem}.un-box p{margin:0;color:var(--muted);font-size:.9rem}'+
  '.un-in{display:flex;align-items:center;gap:.3rem;padding:.2rem .9rem;border-radius:14px;background:#f1f5f9}.un-in span{color:var(--muted)}'+
  ':root[data-theme=dark] .un-in{background:rgba(148,163,184,.14)}'+
  '.un-in textarea{flex:1;min-width:0;border:0;background:none;color:inherit;font:500 .95rem var(--f-body);padding:.65rem 0;outline:0;resize:none}.un-in input{flex:1;min-width:0;border:0;background:none;color:inherit;font:500 1rem var(--f-body);padding:.65rem 0;outline:0}'+
  '.un-box.rf-box{width:min(560px,100%);padding:2.6rem 2rem;text-align:center;border-radius:26px}.rf-view{justify-items:center;gap:1rem}.rf-view h2{font-size:1.7rem;margin:0}.rf-view p{margin:0;max-width:40ch;line-height:1.6}'+
  '.rf-ic{width:72px;height:72px;fill:none;stroke:#0369a1;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}'+
  '.rf-go{margin-top:.6rem;width:min(360px,100%);padding:1.15rem 1.5rem;border:0;border-radius:16px;background:#0369a1;color:#fff;font:800 1.3rem var(--f-body);cursor:pointer;box-shadow:0 12px 30px rgba(0,0,0,.25);transition:transform .15s}.rf-go:hover{transform:translateY(-2px)}.rf-go:disabled{opacity:.6;cursor:wait;transform:none}'+
  '.ntf-modal{width:min(520px,100%);text-align:center;display:grid;justify-items:center;gap:.8rem;padding:2.3rem 1.9rem;border-radius:28px;animation:ph-pop .28s cubic-bezier(.2,.9,.3,1.15) both}.ntf-modal h2{margin:0;font-size:1.45rem}.ntf-modal p{margin:0;line-height:1.65;opacity:.88}.ntf-modal time{font:600 .78rem var(--f-body);opacity:.6}.ntf-modal .ntf-ic{width:58px;height:58px}.ntf-modal .ntf-ic svg{width:28px;height:28px}.ntf-modal.warn h2{color:#dc2626}.ntf-modal.warn .ntf-ic{background:rgba(220,38,38,.12);color:#dc2626}'+
  '.ntf-mb{display:flex;gap:.65rem;flex-wrap:wrap;justify-content:center;margin-top:.6rem}.ntf-go,.ntf-x{padding:.72rem 1.55rem;border-radius:999px;font:700 .94rem var(--f-body);cursor:pointer;text-decoration:none;border:0}.ntf-go{background:#0369a1;color:#fff}.ntf-go:hover{background:#075985}.ntf-x{background:rgba(15,23,42,.1);color:inherit}:root[data-theme=dark] .ntf-x{background:rgba(148,163,184,.18)}'+
  '.un-box.wide{width:min(640px,100%);padding:2rem 1.8rem}.un-view{display:grid;gap:.8rem}.un-view[hidden]{display:none}.un-big textarea{min-height:220px;resize:none}.un-end{justify-content:flex-end}'+
  '.un-x{position:absolute;top:.7rem;right:.85rem;width:2rem;height:2rem;border:0;background:none;color:inherit;font:400 1.8rem/1 var(--f-body);cursor:pointer}'+
  '.un-done{justify-items:center;text-align:center;padding:1.4rem 0}.un-tick{width:84px;height:84px}.un-tick circle{fill:none;stroke:#16a34a;stroke-width:3;stroke-dasharray:151;stroke-dashoffset:151;animation:untk .6s ease forwards}.un-tick path{fill:none;stroke:#16a34a;stroke-width:4;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:40;stroke-dashoffset:40;animation:untk .4s .5s ease forwards}@keyframes untk{to{stroke-dashoffset:0}}.un-done h2{color:#16a34a}'+
  '.acct-menu .pts-off{opacity:.5;cursor:not-allowed;display:flex;justify-content:space-between;align-items:center}.acct-menu .pts-off small{font-size:.72rem}.un-st{min-height:1.2em;font-size:.84rem;color:var(--muted)}.un-st.ok{color:#15803d}.un-st.bad{color:#dc2626}'+
  '.un-row{display:flex;gap:.6rem;align-items:center;justify-content:space-between}.un-link{background:none;border:0;color:var(--muted);cursor:pointer;font:600 .86rem var(--f-body);padding:0}';
  document.head.appendChild(css);

  function avatar(u){return u&&u.photo?'<img src="'+esc(u.photo)+'" alt="">':'<span class="ini">'+esc((u&&u.name||'?').charAt(0).toUpperCase())+'</span>'}
  function avInner(u){return u&&u.photo?'<img src="'+esc(u.photo)+'" alt="">':esc((u&&u.name||'?').charAt(0).toUpperCase())}

  /* points are locked for the first hour after sign-up (the server checks this too) */
  function ptsLink(u){
    var at=u&&u.unlockAt?new Date(u.unlockAt).getTime():0;
    return at>Date.now()?'<a class="pts-off" aria-disabled="true" role="menuitem" title="Points are not open yet">Points<small>opens in '+Math.max(1,Math.ceil((at-Date.now())/60000))+' min</small></a>':'<a href="points" role="menuitem">Points</a>';
  }

  /* ---- notification bell: All / Comments / Appeals / Important, settings view for muting headings, click-inside fix ---- */
  var ICONS={bell:'<path d="M4 5.5h16v10H12l-4.5 3.5V15.5H4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    pencil:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    welcome:'<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M18.5 16l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    update:'<path d="M4 10v4l3 .5L13 19V5L7 9.5z"/><path d="M16.5 9a4 4 0 0 1 0 6"/>',
    comment:'<path d="M4 5.5h16v10H12l-4.5 3.5V15.5H4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    appeal:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9.5 12l1.8 1.8 3.5-3.8"/>',
    important:'<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16v.5"/>',
    warn:'<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>'};
  function ago(d){var s=Math.max(0,(Date.now()-new Date(d).getTime())/1000);if(s<60)return 'Just now';if(s<3600)return Math.floor(s/60)+' min ago';if(s<86400)return Math.floor(s/3600)+' h ago';if(s<604800)return Math.floor(s/86400)+' d ago';return fmt(d)}
  function ntfCat(i){
    if(i.category)return i.category;
    if(i.kind==='appeal')return 'appeal';
    if(i.kind==='comment')return 'comment';
    if(i.kind==='important'||i.kind==='warn'||i.direct)return 'important';
    return 'general';
  }
  function isUnmutable(i){var c=ntfCat(i);return c==='important'||c==='appeal'}
  function samePageLink(link){
    if(!link)return true;
    var clean=String(link).trim().toLowerCase().replace(/^\/+/,'').replace(/\.html$/,'');
    var cur=String(location.pathname.split('/').pop()||'index').toLowerCase().replace(/\.html$/,'')||'index';
    return clean===cur;
  }
  function linkAllowed(link){
    if(!link)return false;
    var ok=/^(https:\/\/[^\s"<>]+|[a-z0-9._\/#?=&-]+)$/i.test(link);
    if(!ok)return false;
    return /^https:/i.test(link)?true:!samePageLink(link);
  }
  function localMutes(){return rd(MKEY)||{kinds:{},ids:{}}}
  function setLocalMute(kind,id,on){
    var m=localMutes();
    if(id!=null){if(on)m.ids[id]=1;else delete m.ids[id]}
    if(kind){if(on)m.kinds[kind]=1;else delete m.kinds[kind]}
    wr(MKEY,m);
  }
  function bell(w){
    var n=document.createElement('div');n.className='ntf';
    n.innerHTML='<button class="ntf-btn" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Notifications"><svg viewBox="0 0 24 24" aria-hidden="true">'+ICONS.bell+'</svg><b class="ntf-dot" hidden></b></button>'+
      '<div class="ntf-pop" id="ntf-pop" hidden><button type="button" class="ntf-pop-go" id="ntf-pop-go"></button><button type="button" class="ntf-pop-x" id="ntf-pop-x" aria-label="Dismiss">&times;</button></div>'+
      '<div class="ntf-panel" role="dialog" aria-label="Notifications" hidden>'+
        '<div class="ntf-h"><b>Notifications</b><div class="ntf-acts"><button class="ntf-all" type="button" disabled>Mark all as read</button><button class="ntf-cfg" id="ntf-cfg-btn" type="button" aria-label="Notification settings" aria-pressed="false" title="Notification settings"><svg viewBox="0 0 24 24" aria-hidden="true">'+ICONS.gear+'</svg></button></div></div>'+
        '<div class="ntf-tabs" role="tablist" aria-label="Notification categories"></div>'+
        '<div class="ntf-list"><p class="ntf-empty">Loading…</p></div>'+
        '<div class="ntf-set" id="ntf-set" hidden></div>'+
      '</div>';
    w.insertBefore(n,w.firstChild);
    var btn=$('.ntf-btn',n),dot=$('.ntf-dot',n),pop=$('#ntf-pop',n),popGo=$('#ntf-pop-go',n),popX=$('#ntf-pop-x',n),
      panel=$('.ntf-panel',n),tabsEl=$('.ntf-tabs',n),list=$('.ntf-list',n),setEl=$('#ntf-set',n),all=$('.ntf-all',n),cfgBtn=$('#ntf-cfg-btn',n),
      data=null,activeTab='all',subTab='important',settingsOpen=false;

    function isKindMuted(kind){
      var mk=(data&&data.muted_kinds)||[],lm=localMutes();
      return mk.indexOf(kind)>-1||!!lm.kinds[kind];
    }
    function itemMuted(i){
      if(isUnmutable(i))return false;
      var lm=localMutes();
      if(i.muted)return true;
      return !!(lm.ids[i.id]||isKindMuted(i.kind));
    }
    function recalc(){
      if(!data||!data.items)return;
      var total=0,imp=0,apl=0,cmt=0,norm=0;
      data.items.forEach(function(i){
        var c=ntfCat(i),m=itemMuted(i);
        if(!i.read&&!m){
          total++;
          if(c==='important')imp++;
          else if(c==='appeal')apl++;
          else if(c==='comment')cmt++;
          else norm++;
        }
      });
      data.unread=total;data.unread_important=imp+apl;data.unread_appeal=apl;data.unread_comment=cmt;data.unread_normal=norm;
    }
    function paintPop(){
      if(!data||!panel.hidden){pop.hidden=true;return}
      var imp=data.unread_important||0,norm=(data.unread_comment||0)+(data.unread_normal||0);
      if(!imp&&!norm){pop.hidden=true;return}
      var topId=data.items.length?String(data.items[0].id):'0';
      var sig=topId+':'+imp+':'+norm;
      try{if(sessionStorage.getItem('sk_ntf_seen_pop')===sig){pop.hidden=true;return}}catch(e){}
      if(imp>0){
        pop.className='ntf-pop imp';
        popGo.textContent=imp+' Important notification'+(imp>1?'s':'');
        popGo.dataset.tab=(data.unread_appeal&&!(data.items.some(function(x){return !x.read&&ntfCat(x)==='important'})))?'appeal':'important';
      }else{
        pop.className='ntf-pop';
        popGo.textContent='New '+norm+' message'+(norm>1?'s':'');
        popGo.dataset.tab='all';
      }
      pop.dataset.sig=sig;
      pop.hidden=false;
    }
    function paintSettings(){
      var cmtOn=!isKindMuted('comment'),updOn=!(isKindMuted('update')||isKindMuted('info'));
      setEl.innerHTML='<div class="ntf-set-h"><span>Message settings</span><button type="button" class="ntf-set-back" id="ntf-set-back">Back</button></div>'+
        '<label class="ntf-set-row"><div><b>Comments</b><small>Replies and comment alerts</small></div><span class="ntf-sw"><input type="checkbox" data-mkind="comment"'+(cmtOn?' checked':'')+'><i></i></span></label>'+
        '<label class="ntf-set-row"><div><b>Updates &amp; news</b><small>General website updates and notices</small></div><span class="ntf-sw"><input type="checkbox" data-mkind="update"'+(updOn?' checked':'')+'><i></i></span></label>';
    }
    function paint(){
      if(!data)return;
      recalc();
      dot.hidden=!data.unread;dot.textContent=data.unread>9?'9+':data.unread;
      dot.classList.toggle('imp',(data.unread_important||0)>0);
      all.disabled=!data.unread;
      cfgBtn.classList.toggle('on',settingsOpen);
      cfgBtn.setAttribute('aria-pressed',settingsOpen?'true':'false');
      btn.setAttribute('aria-label','Notifications'+(data.unread?' ('+data.unread+' new)':''));

      if(settingsOpen){
        tabsEl.hidden=true;list.hidden=true;setEl.hidden=false;
        paintSettings();paintPop();return;
      }
      tabsEl.hidden=false;list.hidden=false;setEl.hidden=true;

      var tabDefs=[
        {id:'all',label:'All',cnt:data.unread},
        {id:'website',label:'Website',cnt:data.items.filter(function(i){return !i.read&&(ntfCat(i)==='important'||ntfCat(i)==='general')}).length},
        {id:'comment',label:'Comments',cnt:data.unread_comment},
        {id:'appeal',label:'Appeals',cnt:data.unread_appeal}
      ];
      tabsEl.innerHTML=tabDefs.map(function(t){
        return '<button type="button" role="tab" class="ntf-tab'+(activeTab===t.id?' on':'')+'" aria-selected="'+(activeTab===t.id?'true':'false')+'" data-tab="'+t.id+'">'+esc(t.label)+(t.cnt>0?' <span class="ntf-tb">'+t.cnt+'</span>':'')+'</button>';
      }).join('')+(activeTab==='website'?'<div class="ntf-subrow"><div class="ntf-sub"><button type="button" class="ntf-subtab'+(subTab==='important'?' on':'')+'" data-sub="important">Important</button><button type="button" class="ntf-subtab'+(subTab==='announces'?' on':'')+'" data-sub="announces">Announces</button></div></div>':'');

      var filtered=data.items.filter(function(i){
        if(activeTab==='all')return true;
        if(activeTab==='website')return ntfCat(i)===(subTab==='important'?'important':'general');
        return ntfCat(i)===activeTab;
      });
      list.innerHTML=filtered.length?filtered.map(function(i){
        var cat=ntfCat(i),ic=ICONS[i.kind]||ICONS[cat]||ICONS.bell,muted=itemMuted(i);
        var cls='ntf-row'+(i.read?'':' new')+(cat==='important'||i.kind==='warn'?' imp':cat==='appeal'?' apl':'')+(muted?' muted':'');
        return '<div class="'+cls+'">'+
          '<button type="button" class="ntf-it'+(i.kind==='warn'||cat==='important'?' warn':'')+'" data-i="'+i.id+'">'+
            '<span class="ntf-ic"><svg viewBox="0 0 24 24" aria-hidden="true">'+ic+'</svg></span>'+
            '<span><b>'+esc(i.title)+'</b>'+(i.body?'<p>'+esc(i.body)+'</p>':'')+'<time>'+esc(ago(i.created_at))+'</time></span>'+
          '</button>'+
        '</div>';
      }).join(''):'<p class="ntf-empty">'+(activeTab==='all'?'You are all caught up.':'No '+esc(activeTab)+' notifications yet.')+'</p>';
      paintPop();
    }
    function markSingleRead(item){
      if(!item||item.read)return;
      item.read=true;
      paint();
      token().then(function(t){
        if(!t)return;
        return api('/rest/v1/rpc/notifications_mark_read',{method:'POST',token:t,body:{p_id:item.id}}).catch(function(){});
      });
    }
    function openItem(id){
      var i=(data&&data.items||[]).filter(function(x){return String(x.id)===String(id)})[0];if(!i)return;
      markSingleRead(i);
      var ok=linkAllowed(i.link),ext=/^https:/i.test(i.link||''),cat=ntfCat(i);
      close();
      var d=overlay('<div class="un-box ntf-modal'+(i.kind==='warn'||cat==='important'?' warn':'')+'" role="dialog" aria-modal="true" aria-labelledby="nm-h"><span class="ntf-ic"><svg viewBox="0 0 24 24" aria-hidden="true">'+(ICONS[i.kind]||ICONS[cat]||ICONS.bell)+'</svg></span><h2 id="nm-h">'+esc(i.title)+'</h2>'+(i.body?'<p>'+esc(i.body)+'</p>':'')+'<time>'+esc(fmt(i.created_at))+'</time>'+
        '<div class="ntf-mb">'+(ok?'<a class="ntf-go" href="'+esc(i.link)+'"'+(ext?' target="_blank" rel="noopener"':'')+'>See</a>':'')+'<button type="button" class="ntf-x">Close</button></div></div>');
      var x=d.querySelector('.ntf-x');x.focus();
      function shut(){fade(d);document.removeEventListener('keydown',esc2)}
      function esc2(e){if(e.key==='Escape')shut()}
      x.addEventListener('click',shut);d.addEventListener('click',function(e){if(e.target===d)shut()});document.addEventListener('keydown',esc2);
    }
    function toggleCategoryMute(kind,muted){
      var kinds=kind==='update'?['update','info','welcome']:['comment'];
      if(data){
        data.muted_kinds=(data.muted_kinds||[]).filter(function(k){return kinds.indexOf(k)===-1});
        if(muted)kinds.forEach(function(k){data.muted_kinds.push(k)});
        data.items.forEach(function(i){if(kinds.indexOf(i.kind)>-1&&!isUnmutable(i))i.muted=muted});
      }
      kinds.forEach(function(k){setLocalMute(k,null,muted)});
      paint();
      token().then(function(t){
        if(!t)return;
        return Promise.all(kinds.map(function(k){
          return api('/rest/v1/rpc/notifications_set_mute',{method:'POST',token:t,body:{p_kind:k,p_muted:muted}}).catch(function(){});
        }));
      });
    }
    panel.addEventListener('click',function(e){e.stopPropagation()});
    tabsEl.addEventListener('click',function(e){e.stopPropagation();var sb=e.target.closest('[data-sub]');if(sb){subTab=sb.dataset.sub;paint();return}var tb=e.target.closest('[data-tab]');if(!tb)return;activeTab=tb.dataset.tab;paint()});
    cfgBtn.addEventListener('click',function(e){e.stopPropagation();settingsOpen=!settingsOpen;paint()});
    setEl.addEventListener('click',function(e){e.stopPropagation();if(e.target.closest('#ntf-set-back')){settingsOpen=false;paint()}});
    setEl.addEventListener('change',function(e){
      var inp=e.target;if(!inp||!inp.dataset||!inp.dataset.mkind)return;
      toggleCategoryMute(inp.dataset.mkind,!inp.checked);
    });
    list.addEventListener('click',function(e){
      e.stopPropagation();
      var b=e.target.closest('.ntf-it');if(b)openItem(b.dataset.i);
    });
    function load(){
      token().then(function(t){return t&&api('/rest/v1/rpc/notifications_list',{method:'POST',token:t,body:{}})}).then(function(r){
        if(r&&r.items){data=r;paint()}else if(!data){list.innerHTML='<p class="ntf-empty">Nothing here yet.</p>'}
      }).catch(function(){if(!data)list.innerHTML='<p class="ntf-empty">Notifications could not load. Try again later.</p>'})
    }
    function markAllRead(){
      if(!data||!data.unread)return;
      data.items.forEach(function(i){i.read=true});
      data.unread=0;paint();
      token().then(function(t){return t&&api('/rest/v1/rpc/notifications_mark_read',{method:'POST',token:t,body:{}})}).catch(function(){});
    }
    function close(){settingsOpen=false;panel.hidden=true;btn.setAttribute('aria-expanded','false')}
    btn.addEventListener('click',function(e){e.stopPropagation();w.classList.remove('open');pop.hidden=true;
      if(!panel.hidden){close();return}
      settingsOpen=false;panel.hidden=false;btn.setAttribute('aria-expanded','true');load()});
    popGo.addEventListener('click',function(e){e.stopPropagation();settingsOpen=false;activeTab=popGo.dataset.tab||'all';if(activeTab==='important'){activeTab='website';subTab='important'}pop.hidden=true;panel.hidden=false;btn.setAttribute('aria-expanded','true');paint()});
    popX.addEventListener('click',function(e){e.stopPropagation();try{if(pop.dataset.sig)sessionStorage.setItem('sk_ntf_seen_pop',pop.dataset.sig)}catch(ex){}pop.hidden=true});
    all.addEventListener('click',function(e){e.stopPropagation();markAllRead()});
    document.addEventListener('click',function(e){if(!panel.hidden&&!n.contains(e.target))close()});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!panel.hidden){close();btn.focus()}});
    $('.acct-btn',w).addEventListener('click',function(){if(!panel.hidden)close()});
    load();clearInterval(window.__skNtf);window.__skNtf=setInterval(function(){if(!document.hidden)load()},90000);
  }

  /* ---- header: the Login button becomes the avatar menu ---- */
  function header(u){
    var b=$('#login-btn');if(!b||!has)return;
    var w=$('.acct');if(!w){w=document.createElement('div');w.className='acct';b.parentNode.insertBefore(w,b);b.style.display='none'}
    w.innerHTML='<button class="acct-btn" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Your account">'+avatar(u)+'</button>'+
      '<div class="acct-menu" role="menu"></div>';
    var TH=[['light','Light'],['dark','Dark'],['system','System']],CHK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    w.querySelector('.acct-menu').innerHTML='<div class="acct-main"><div class="acct-who"><span class="av">'+avInner(u)+'</span><div><b>'+esc(u.name)+'</b><span>'+(u.username?'@'+esc(u.username):esc(u.email))+'</span></div></div>'+
      '<a href="account" role="menuitem">Profile and settings</a>'+ptsLink(u)+
      '<button type="button" class="acct-go" id="acct-th-go" role="menuitem" aria-haspopup="true"><span>Themes</span><small id="acct-th-cur">'+esc(prefLabel())+'</small><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>'+
      '<button type="button" id="acct-out" role="menuitem">Log out</button></div>'+
      '<div class="acct-subp" id="acct-th" hidden><div class="acct-subh"><button type="button" class="acct-back" id="acct-th-back" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button><b>Themes</b></div>'+
      '<div role="menu" aria-label="Theme">'+TH.map(function(o){return '<button type="button" class="acct-opt" role="menuitemradio" data-th="'+o[0]+'" aria-checked="'+(prefTheme()===o[0])+'"><span>'+o[1]+'</span>'+CHK+'</button>'}).join('')+'</div></div>';
    bell(w);
    var btn=$('.acct-btn',w);
    btn.addEventListener('click',function(e){e.stopPropagation();var o=w.classList.toggle('open');btn.setAttribute('aria-expanded',o)});
    document.addEventListener('click',function(e){if(!w.contains(e.target)){w.classList.remove('open');btn.setAttribute('aria-expanded','false')}});
    document.addEventListener('keydown',function(e){if(e.key==='Escape')w.classList.remove('open')});
    $('#acct-out',w).addEventListener('click',function(){signOut(false)});
    var mainV=$('.acct-main',w),subV=$('#acct-th',w);
    function showSub(on){mainV.hidden=on;subV.hidden=!on}
    $('#acct-th-go',w).addEventListener('click',function(e){e.stopPropagation();showSub(true)});
    $('#acct-th-back',w).addEventListener('click',function(e){e.stopPropagation();showSub(false)});
    btn.addEventListener('click',function(){showSub(false)});
    [].forEach.call(w.querySelectorAll('[data-th]'),function(b){b.addEventListener('click',function(e){
      e.stopPropagation();
      var v=Object.assign({},rd(PKEY)||{},{theme:b.dataset.th});wr(PKEY,v);applyPrefs(v);
      [].forEach.call(w.querySelectorAll('[data-th]'),function(o){o.setAttribute('aria-checked',o===b)});
      $('#acct-th-cur',w).textContent=prefLabel();
      saveMeta({prefs:v}).catch(function(){})})});
  }
  function prefTheme(){var p=rd(PKEY),t=p&&p.theme;return t==='dark'||t==='system'?t:'light'}
  function prefLabel(){var t=prefTheme();return t==='dark'?'Dark':t==='system'?'System':'Light'}
  function curTheme(){return document.documentElement.getAttribute('data-theme')==='dark'?'dark':'light'}

  /* ---- required steps & modals ---- */
  function refStep(u){
    return token().then(function(t){if(!t)return;
      return api('/rest/v1/rpc/my_pending_reference',{method:'POST',token:t,body:{}}).then(function(r){
        if(!r||$('.un-back.ref'))return;
        var d=overlay('<div class="un-box rf-box" role="alertdialog" aria-modal="true" aria-labelledby="rf-h"><div class="un-view rf-view"><svg class="rf-ic" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M14 27l8 8 16-17"/></svg><h2 id="rf-h">Approve your reference</h2>'+
          '<p>Welcome, '+esc(u.name)+'. You joined using a reference code from <b>'+esc(r.who)+'</b>.</p>'+
          '<p>Please press the big button to approve this reference. This message stays until you approve it.</p>'+
          '<button class="rf-go" type="button" id="rf-go">Approve</button>'+
          '<div class="un-st" id="rf-s" role="status"></div></div></div>');
        d.classList.add('ref');
        var b=$('#rf-go',d),st=$('#rf-s',d);
        b.addEventListener('click',function(){b.disabled=true;b.textContent='Please wait…';
          token().then(function(t2){return api('/rest/v1/rpc/approve_reference',{method:'POST',token:t2,body:{}})}).then(function(){
            d.innerHTML='<div class="un-box"><div class="un-view un-done"><svg class="un-tick" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M14 27l8 8 16-17"/></svg><h2>Reference approved</h2></div></div>';
            setTimeout(function(){d.remove()},1400)},function(){b.disabled=false;b.textContent='Approve';st.textContent='Could not approve. Please try again.';st.className='un-st bad'})});
        document.addEventListener('keydown',function(e){if(e.key==='Escape'&&$('.un-back.ref'))e.preventDefault()},true);
      })}).catch(function(){});
  }

  /* Smooth Username "Set" modal with Red -> Green live rule checks (also used when username is missing) */
  function openUsernameModal(u,optional,onSaved){
    if($('.un-back'))return;
    var lockDate=lockedUntil(u);
    var d=overlay('<form class="un-box un-modal" novalidate role="dialog" aria-modal="true" aria-labelledby="un-h">'+
      (optional?'<button class="un-x" type="button" id="un-close" aria-label="Close">&times;</button>':'')+
      '<h2 id="un-h">'+(optional?'Set your username':'Choose your username')+'</h2>'+
      '<p>'+(lockDate?'Your username is currently locked until <b>'+esc(fmt(lockDate))+'</b>.':'Follow every rule below — all checks turn green when your username is ready.')+'</p>'+
      '<div class="un-in"><span>@</span><input id="un-i" type="text" maxlength="20" value="'+esc(u.username||'')+'" autocomplete="off" autocapitalize="off" spellcheck="false"'+(lockDate?' disabled':'')+'></div>'+
      '<ul class="un-rules" id="un-rules">'+
        '<li class="un-rule bad" data-r="len"><i>&times;</i><span>At least 6 characters (6–20 characters long)</span></li>'+
        '<li class="un-rule bad" data-r="start"><i>&times;</i><span>Does not start with a number (0–9)</span></li>'+
        '<li class="un-rule bad" data-r="chars"><i>&times;</i><span>Only letters, numbers, periods (.) &amp; underscores (_) — no spaces, emojis or symbols</span></li>'+
        '<li class="un-rule wait" data-r="free"><i>&bull;</i><span>Available &amp; not reserved</span></li>'+
      '</ul>'+
      '<p class="un-all-st bad" id="un-all-st" role="status">'+(lockDate?'Wait until '+esc(fmt(lockDate))+' to change again.':'Complete all rules above to continue.')+'</p>'+
      '<div class="un-row">'+(optional?'<button class="un-link" type="button" id="un-cancel">Cancel</button>':'<button class="un-link" type="button" id="un-out">Log out</button>')+
      '<button class="btn btn-solid btn-sm" type="submit" id="un-go" disabled>Set username</button></div></form>');
    d.classList.add('ph-back');
    var inp=$('#un-i',d),go_=$('#un-go',d),allSt=$('#un-all-st',d),timer=0,okName='',freeState='wait';
    function setRule(key,state,txt){
      var li=d.querySelector('[data-r="'+key+'"]');if(!li)return;
      li.className='un-rule '+state;
      li.firstChild.innerHTML=state==='ok'?'&#10003;':state==='wait'?'&bull;':'&times;';
      if(txt)li.lastChild.textContent=txt;
    }
    function shut(){
      if(!optional)return;
      d.classList.add('out');setTimeout(function(){d.remove()},220);document.removeEventListener('keydown',onKey);
    }
    function onKey(e){if(e.key==='Escape')shut()}
    if(optional){
      document.addEventListener('keydown',onKey);
      d.addEventListener('click',function(e){if(e.target===d)shut()});
      $('#un-close',d).addEventListener('click',shut);
      $('#un-cancel',d).addEventListener('click',shut);
    }else{
      $('#un-out',d).addEventListener('click',function(){signOut(false)});
    }
    function evaluate(){
      if(lockDate)return;
      var raw=String(inp.value||'');
      if(!/\s/.test(raw)&&/^[a-z0-9_.]+$/i.test(raw)&&raw!==raw.toLowerCase()){inp.value=raw.toLowerCase();raw=inp.value}
      var res=evalUsername(raw);
      okName='';go_.disabled=true;clearTimeout(timer);
      setRule('len',res.len?'ok':'bad');
      setRule('start',res.noDigitStart?'ok':'bad');
      setRule('chars',res.chars?'ok':'bad');
      if(res.empty){
        freeState='wait';setRule('free','wait','Available & not reserved');
        allSt.textContent='Enter a username.';allSt.className='un-all-st bad';
        return;
      }
      if(!res.notReserved){
        freeState='bad';setRule('free','bad','That username is reserved');
        allSt.textContent='Choose another username.';allSt.className='un-all-st bad';
        return;
      }
      if(u.username&&res.norm===u.username.toLowerCase()){
        freeState='bad';setRule('free','wait','Enter a different username from your current one');
        allSt.textContent='Type a new username.';allSt.className='un-all-st wait';
        return;
      }
      if(!(res.len&&res.noDigitStart&&res.chars)){
        freeState='wait';setRule('free','wait','Available & not reserved');
        allSt.textContent='Fix the red rules above.';allSt.className='un-all-st bad';
        return;
      }
      freeState='wait';setRule('free','wait','Checking availability…');
      allSt.textContent='Checking availability…';allSt.className='un-all-st wait';
      timer=setTimeout(function(){
        nameFree(res.norm).then(function(f){
          if(String(inp.value||'').toLowerCase()!==res.norm)return;
          if(f){
            okName=res.norm;freeState='ok';
            setRule('free','ok','@'+res.norm+' is available');
            allSt.textContent='All set — @'+res.norm+' is ready!';allSt.className='un-all-st ok';
            go_.disabled=false;
          }else{
            freeState='bad';setRule('free','bad','@'+res.norm+' is already taken');
            allSt.textContent='That username is already taken.';allSt.className='un-all-st bad';
          }
        },function(){
          setRule('free','bad','Could not check availability right now');
          allSt.textContent='Try again.';allSt.className='un-all-st bad';
        });
      },320);
    }
    inp.addEventListener('input',evaluate);
    d.firstChild.addEventListener('submit',function(e){
      e.preventDefault();if(!okName||lockDate)return;
      go_.disabled=true;go_.textContent='Saving…';
      changeUsername(okName).then(function(x){
        if(optional){shut()}else{fade(d)}
        if(onSaved)onSaved(x);else{var y1=window.scrollY;header(x);if($('#acct')){page(x);window.scrollTo(0,y1)}}
      },function(er){go_.disabled=false;go_.textContent='Set username';allSt.textContent=er.message;allSt.className='un-all-st bad'});
    });
    if(!lockDate)evaluate();
    setTimeout(function(){if(!lockDate)inp.focus()},50);
  }

  /* Sleek Change Email window -> submits change, logs out & opens Login verification screen */
  function openEmailModal(u){
    if($('.un-back'))return;
    var d=overlay('<div class="un-box un-modal em-modal" role="dialog" aria-modal="true" aria-labelledby="em-h">'+
      '<button class="un-x" type="button" id="em-close" aria-label="Close">&times;</button>'+
      '<form class="un-view" id="em-s1" novalidate>'+
        '<div class="em-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 8l9 6 9-6"/></svg></div>'+
        '<h2 id="em-h">Change Email</h2>'+
        '<p class="em-sub">Update the email address linked to your account. For your security, you will verify the 6-digit code and sign in again.</p>'+
        '<div class="em-curr"><span>Current email</span><b>'+esc(u.email)+'</b></div>'+
        '<div class="un-in em-input"><input id="em-new" type="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="Enter your new email address"></div>'+
        '<div class="un-st" id="em-st1" role="alert"></div>'+
        '<div class="un-row"><button class="un-link" type="button" id="em-cancel">Cancel</button><button class="btn btn-solid btn-sm" type="submit" id="em-next">Change Email</button></div>'+
      '</form>'+
    '</div>');
    d.classList.add('ph-back');
    var s1=$('#em-s1',d),emIn=$('#em-new',d),st1=$('#em-st1',d),nextBtn=$('#em-next',d);
    function say(el,t,c){el.textContent=t||'';el.className='un-st'+(c?' '+c:'')}
    function niceEm(m){
      if(/rate limit|too many|security purposes|seconds/i.test(m))return 'Too many tries. Please wait a minute and try again.';
      if(/already|registered|exists|used/i.test(m))return 'That email is already linked to another account.';
      if(/valid email|invalid format/i.test(m))return 'Enter a real email address.';
      return m||'Something went wrong. Please try again.';
    }
    function shut(){
      d.classList.add('out');setTimeout(function(){d.remove()},220);document.removeEventListener('keydown',onKey);
    }
    function onKey(e){if(e.key==='Escape')shut()}
    document.addEventListener('keydown',onKey);
    d.addEventListener('click',function(e){if(e.target===d)shut()});
    $('#em-close',d).addEventListener('click',shut);
    $('#em-cancel',d).addEventListener('click',shut);
    s1.addEventListener('submit',function(e){
      e.preventDefault();
      var v=emIn.value.trim().toLowerCase();
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)){say(st1,'Enter a real email address, like name@example.com.','bad');return}
      if(v===(u.email||'').toLowerCase()){say(st1,'Enter a different email address from your current one.','bad');return}
      nextBtn.disabled=true;nextBtn.textContent='Updating…';say(st1,'');
      token().then(function(t){
        if(!t)throw new Error('Please log in again.');
        return api('/auth/v1/user',{method:'PUT',token:t,body:{email:v}}).then(function(){return t});
      }).then(function(t){
        return api('/auth/v1/logout',{method:'POST',token:t}).catch(function(){}).then(function(){
          clear();
          location.replace((web?'login':'login.html')+'?email_change=1&email='+encodeURIComponent(v));
        });
      },function(er){
        nextBtn.disabled=false;nextBtn.textContent='Change Email';say(st1,niceEm(er.message),'bad');
      });
    });
    setTimeout(function(){emIn.focus()},50);
  }

  function overlay(inner){var d=document.createElement('div');d.className='un-back';d.innerHTML=inner;document.body.appendChild(d);return d}
  function terminated(u){
    if($('.un-back.term'))return;
    var old=$('.un-back');if(old)old.remove();
    var acc=$('.acct');if(acc)acc.remove();var main=$('#acct');if(main)main.innerHTML='';
    var who=(u&&(u.username?'@'+u.username:u.email))||'',known=(u&&(u.email||u.username))||'';
    var d=overlay('<form class="un-box" novalidate role="alertdialog" aria-modal="true" aria-labelledby="tm-h">'+
      '<div id="tm-main" class="un-view"><h2 id="tm-h">Your account has been terminated</h2>'+
      '<p>'+(who?esc(who)+' has':'This account has')+' been blocked by the site owner, so you can no longer use your profile or settings.</p>'+
      (u&&u.reason?'<p><b>Reason:</b> '+esc(u.reason)+'</p>':'')+(u&&u.code?'<p class="un-code">Code: '+esc(u.code)+'</p>':'')+
      (u&&u.until?'<p>You can use the website again on <b>'+esc(fmt(u.until))+'</b>.</p>':'<p>If you think this is a mistake, you can send an appeal. Otherwise log out.</p>')+
      '<div class="un-row"><button class="un-link" type="button" id="tm-out">Log out</button><button class="btn btn-solid btn-sm" type="button" id="tm-ap">Appeal</button></div></div>'+
      '<div id="tm-form" class="un-view" hidden><button class="un-x" type="button" id="tm-x" aria-label="Close">&times;</button><h2>Appeal your termination</h2><p>Tell us why you think this was a mistake.</p>'+(known?'':'<div class="un-in"><input id="tm-id" type="text" placeholder="Your email or username" autocomplete="username" autocapitalize="off"></div>')+
      '<div class="un-in un-big"><textarea id="tm-msg" rows="9" maxlength="1000" placeholder="Write your appeal here (at least 5 characters)"></textarea></div>'+
      '<div class="un-st" id="tm-st" role="status"></div>'+
      '<div class="un-row un-end"><button class="btn btn-solid btn-sm" type="submit" id="tm-send">Submit</button></div></div>'+
      '<div id="tm-done" class="un-view un-done" hidden><button class="un-x" type="button" id="tm-x2" aria-label="Close">&times;</button>'+
      '<svg class="un-tick" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M14 27l8 8 16-17"/></svg>'+
      '<h2>Appeal submitted</h2><p>Action will be taken on your appeal within 2&ndash;3 days.</p></div></form>');
    d.classList.add('term');
    var box=d.firstChild;
    function show(id){['tm-main','tm-form','tm-done'].forEach(function(k){$('#'+k,d).hidden=k!==id});box.classList.toggle('wide',id!=='tm-main')}
    var st=$('#tm-st',d);function say(t,c){st.textContent=t;st.className='un-st'+(c?' '+c:'')}
    $('#tm-out',d).addEventListener('click',function(){clear();try{localStorage.removeItem(PKEY)}catch(e){}go('index')});
    $('#tm-ap',d).addEventListener('click',function(){show('tm-form');($('#tm-id',d)||$('#tm-msg',d)).focus()});
    function closeX(){show('tm-main');say('')}
    $('#tm-x',d).addEventListener('click',closeX);$('#tm-x2',d).addEventListener('click',closeX);
    box.addEventListener('submit',function(e){e.preventDefault();
      var idEl=$('#tm-id',d),id=known||(idEl&&idEl.value.trim()),m=$('#tm-msg',d).value.trim();
      if(!id){say('Enter your email or username.','bad');return}
      if(m.length<5){say('Please write a few words about why this is a mistake.','bad');return}
      $('#tm-send',d).disabled=true;say('Sending…');
      api('/rest/v1/rpc/submit_appeal2',{method:'POST',body:{p_kind:'account',p_identifier:id,p_message:m}}).then(function(r){
        if(r==='ok'){$('#tm-msg',d).value='';say('');$('#tm-send',d).disabled=false;show('tm-done')}
        else{$('#tm-send',d).disabled=false;say(r==='short'?'Please write a little more.':'Could not send. Please try again.','bad')}
      },function(){$('#tm-send',d).disabled=false;say('Could not send. Please try again.','bad')})});
  }
  function passDialog(){
    if($('.un-back'))return;
    var d=overlay('<form class="un-box" novalidate role="dialog" aria-modal="true" aria-labelledby="pw-h"><h2 id="pw-h">Set a new password</h2><p>Choose a password with at least 8 characters.</p>'+
      '<div class="un-in"><input id="pw-1" type="password" placeholder="New password" autocomplete="new-password"></div>'+
      '<div class="un-in"><input id="pw-2" type="password" placeholder="Repeat new password" autocomplete="new-password"></div>'+
      '<div class="un-st" id="pw-s" role="status"></div><div class="un-row"><button class="un-link" type="button" id="pw-x">Not now</button><button class="btn btn-solid btn-sm" type="submit">Save password</button></div></form>');
    var st=$('#pw-s',d);function say(t,c){st.textContent=t;st.className='un-st'+(c?' '+c:'')}
    $('#pw-x',d).addEventListener('click',function(){fade(d)});
    d.firstChild.addEventListener('submit',function(e){e.preventDefault();var a=$('#pw-1',d).value,b=$('#pw-2',d).value;
      if(a.length<8){say('Use at least 8 characters.','bad');return}if(a!==b){say('The two passwords do not match.','bad');return}
      setPassword(a).then(function(){say('Password saved.','ok');setTimeout(function(){fade(d)},900)},function(er){say(er.message,'bad')})});
    setTimeout(function(){$('#pw-1',d).focus()},50);
  }
  function setPassword(pw){return token().then(function(t){if(!t)throw new Error('Please log in again.');return api('/auth/v1/user',{method:'PUT',token:t,body:{password:pw,data:{pw_changed_at:new Date().toISOString()}}})})}
  var beating=0;
  function beat(u){
    if(!u||!u.ready||!u.id)return;
    function ping(){if(document.hidden)return;token().then(function(t){if(t)api('/rest/v1/profiles?id=eq.'+encodeURIComponent(u.id),{method:'PATCH',token:t,body:{last_seen:new Date().toISOString()}}).catch(function(){})})}
    ping();if(!beating){beating=setInterval(ping,60000);document.addEventListener('visibilitychange',function(){if(!document.hidden)ping()})}
  }
  var oerr='',ocode='';
  (function(){var h=new URLSearchParams(location.hash.slice(1)),q=new URLSearchParams(location.search);
    oerr=h.get('error_description')||q.get('error_description')||'';ocode=h.get('error_code')||q.get('error_code')||'';
    if(oerr||ocode){try{history.replaceState(null,'',location.pathname)}catch(e){}}})();
  function boot(){
    if(oerr||ocode){
      if(/banned|blocked/i.test(oerr+' '+ocode)){terminated(null);return}
      if(!/\/login(\.html)?$/i.test(location.pathname)){location.replace((web?'login':'login.html')+'?error_description='+encodeURIComponent(oerr||'Sign-in failed. Please try again.'));return}
    }
    var onLogin=/\/login(\.html)?$/i.test(location.pathname),onAcct=!!$('#acct');
    if(!has){if(onAcct)goReplace('login');return}
    var back=null;try{back=JSON.parse(localStorage.getItem('sk_after')||'null');localStorage.removeItem('sk_after')}catch(e){}
    if(back&&/^[a-z0-9-]+\.html$/.test(back.p||'')&&Date.now()-back.t<600000){location.replace(back.p);return}
    if(onLogin&&!/signup|error/.test(location.hash+location.search)){goReplace('account');return}
    var lkd=false;try{lkd=sessionStorage.getItem('sk_linked')==='1';if(lkd)sessionStorage.removeItem('sk_linked')}catch(e){}
    if(lkd&&!onAcct){goReplace('account');try{sessionStorage.setItem('sk_linked','1')}catch(e){}return}
    if(cached){header(cached);if(onAcct)page(cached)}
    token().then(function(t){return t&&api('/rest/v1/rpc/release_block_if_due',{method:'POST',token:t,body:{}})}).catch(function(){}).then(function(){return loadUser()}).then(function(u){
      if((u&&u.blocked)||banned){terminated(u||cached);return}
      if(!u){if(onAcct)goReplace('login');var w=$('.acct');if(w)w.remove();var b=$('#login-btn');if(b)b.style.display='';return}
      applyPrefs(u.prefs&&Object.keys(u.prefs).length?u.prefs:rd(PKEY));header(u);beat(u);
      var rec=false;try{rec=sessionStorage.getItem('sk_recovery')==='1';sessionStorage.removeItem('sk_recovery')}catch(e){}
      refStep(u);
      if(rec)passDialog();
      if(onAcct){page(u);var lk2=false;try{lk2=sessionStorage.getItem('sk_linked')==='1';sessionStorage.removeItem('sk_linked')}catch(e){}if(lk2){var mm=$('#ac-msg');if(mm){mm.textContent='Account connected.';mm.className='ac-msg';mm.hidden=false}}}
    });
  }

  /* ---- profile and settings page ---- */
  function lockedUntil(u){if(u.owner||u.waived||!u.unchanged)return null;var t=new Date(u.unchanged).getTime()+10*86400000;return t>Date.now()?new Date(t):null}
  function fmt(d){try{var t=new Date(d);if(!d||isNaN(t.getTime()))return '—';return t.toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'})}catch(e){return '—'}}

  /* ---- per-country national phone digit lengths: [minDigits, maxDigits, stripSingleLeadingZero(1|0)] ---- */
  var PH_LEN={
    PK:[10,10,1],IN:[10,10,1],BD:[10,10,1],SA:[9,9,1],AE:[9,9,1],US:[10,10,0],CA:[10,10,0],GB:[10,10,1],
    AU:[9,9,1],DE:[10,11,1],FR:[9,9,1],TR:[10,10,1],QA:[8,8,0],KW:[8,8,0],OM:[8,8,0],BH:[8,8,0],
    JO:[9,9,1],LB:[7,8,1],IQ:[10,10,1],IR:[10,10,1],AF:[9,9,1],NP:[10,10,1],LK:[9,9,1],
    EG:[10,10,1],NG:[10,10,1],ZA:[9,9,1],KE:[9,9,1],MA:[9,9,1],GH:[9,9,1],ET:[9,9,1],DZ:[9,9,1],TN:[8,8,0],
    ID:[9,12,1],MY:[9,10,1],SG:[8,8,0],PH:[10,10,1],TH:[9,9,1],VN:[9,10,1],CN:[11,11,0],JP:[10,10,1],KR:[9,10,1],TW:[9,9,1],HK:[8,8,0],
    IT:[9,11,0],ES:[9,9,0],PT:[9,9,0],NL:[9,9,1],BE:[8,9,1],CH:[9,9,1],AT:[7,13,1],IE:[9,9,1],
    SE:[7,10,1],NO:[8,8,0],DK:[8,8,0],FI:[6,10,1],PL:[9,9,0],GR:[10,10,0],RO:[9,9,1],CZ:[9,9,0],HU:[9,9,1],UA:[9,9,1],
    RU:[10,10,0],KZ:[10,10,0],UZ:[9,9,1],AZ:[9,9,1],GE:[9,9,1],
    BR:[10,11,1],MX:[10,10,0],AR:[10,10,1],CO:[10,10,0],CL:[9,9,0],PE:[9,9,0],NZ:[8,10,1],PS:[9,9,1],IL:[9,9,1]
  };
  function phoneRule(iso){return PH_LEN[String(iso||'').toUpperCase()]||[7,12,1]}
  function validateNationalDigits(iso,rawInput){
    var digits=String(rawInput||'').replace(/[^0-9]/g,'');
    if(!digits)return {ok:true,empty:true,e164:'',msg:''};
    if(!iso)return {ok:false,empty:false,e164:'',msg:'Select your country code first.'};
    var L=window.SKM?SKM.countries():[],obj=L.filter(function(c){return c.iso===iso})[0]||null;
    var cName=obj?obj.name:iso,dial=obj?obj.dial:dialOf(iso);
    var rule=phoneRule(iso),minL=rule[0],maxL=rule[1],trunk0=rule[2];
    var nat=digits;
    if(trunk0&&nat.charAt(0)==='0'){
      if(nat.length>1&&nat.charAt(1)==='0'){
        return {ok:false,empty:false,e164:'',msg:cName+' (+'+dial+') cannot start with 00.'};
      }
      nat=nat.slice(1);
    }
    if(nat.length<minL||nat.length>maxL){
      var exp=minL===maxL?minL+' digits':minL+'–'+maxL+' digits';
      var hint=trunk0?' (or '+(minL===maxL?(minL+1)+' starting with 0':(minL+1)+'–'+(maxL+1)+' starting with 0')+')':'';
      return {ok:false,empty:false,e164:'',msg:cName+' (+'+dial+') requires '+exp+hint+'. Entered: '+digits.length+'.'};
    }
    return {ok:true,empty:false,e164:'+'+dial+nat,msg:'Valid '+cName+' number (+'+dial+' '+nat+').'};
  }

  function phoneSplit(v){
    var L=window.SKM?SKM.countries():[],d0=window.SKM?SKM.country():'';v=(v||'').replace(/[^0-9+]/g,'');
    if(v.charAt(0)==='+'){var d=v.slice(1),best=null;
      L.forEach(function(c){if(d.indexOf(c.dial)===0&&(!best||c.dial.length>best.dial.length))best=c});
      if(best){var iso=best.iso;L.forEach(function(c){if(c.iso===d0&&c.dial===best.dial)iso=c.iso});return {iso:iso,num:d.slice(best.dial.length)}}
      return {iso:'',num:d}}
    return {iso:d0,num:v.replace(/^0+/,'')}}
  function dialOf(iso){var r='';(window.SKM?SKM.countries():[]).forEach(function(c){if(c.iso===iso)r=c.dial});return r}
  function flagHtml(iso,name){
    var lo=(iso||'').toLowerCase(),safe=esc(iso||'');
    if(!lo)return '<span class="ph-f-emp" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8M12 3a13 13 0 0 0 0 18M12 3a13 13 0 0 1 0 18"/></svg></span>';
    return '<img class="ph-f-img" src="https://flagcdn.com/w40/'+lo+'.png" srcset="https://flagcdn.com/w80/'+lo+'.png 2x" alt="'+esc(name||iso)+'" loading="lazy" onerror="this.style.display=\'none\';if(this.nextElementSibling)this.nextElementSibling.hidden=false"><span class="ph-f-txt" hidden>'+safe+'</span>';
  }
  function phoneField(u){
    var L=window.SKM?SKM.countries():[],sp=phoneSplit(u.phone),dis=u.ready?'':' disabled';
    var curObj=L.filter(function(c){return c.iso===sp.iso})[0]||null;
    var st=!u.phone?'':u.phoneOk?'<small class="ph-st ok">Verified</small>':'<small class="ph-st">Unverified</small>';
    var info='';
    if(u.phone&&!u.phoneOk)info='<span class="ph-ib"><button type="button" class="ph-i" id="ph-i" aria-label="About phone verification" aria-expanded="false">i</button><span class="ph-tip" id="ph-tip" role="tooltip">'+(u.phoneAsked?'<b>Verification requested</b><span>We check numbers by hand. You will get a notification here when yours is verified.</span>':'<b>Verify your number</b><span>To use Points.</span><button type="button" class="ph-black ph-sm" id="ph-open">Verify</button>')+'</span></span>';
    if(!L.length)return '<label>Phone<input id="p-tel" type="tel" maxlength="20" placeholder="+92 300 0000000" value="'+esc(u.phone)+'" autocomplete="tel"'+dis+'></label>';
    var dialTxt=curObj?'+'+curObj.dial:'+Code';
    return '<div class="ph-field"><div class="ph-top"><span class="ph-lbl">Phone</span>'+st+'</div><div class="ph-row">'+
      '<div class="ph-combo" id="ph-combo">'+
      '<input type="hidden" id="p-cc" value="'+esc(sp.iso)+'">'+
      '<button type="button" class="ph-cc-btn" id="p-cc-btn" aria-haspopup="listbox" aria-expanded="false" aria-label="Select country code"'+dis+'>'+
        '<span class="ph-flag" id="p-flag">'+flagHtml(sp.iso,curObj&&curObj.name)+'</span>'+
        '<b class="ph-dial" id="p-dial">'+esc(dialTxt)+'</b>'+
        '<svg class="ph-chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>'+
      '</button>'+
      '<span class="ph-sep" aria-hidden="true"></span>'+
      '<input id="p-tel" type="tel" inputmode="tel" maxlength="20" placeholder="300 0000000" value="'+esc(sp.num)+'" autocomplete="tel-national"'+dis+'>'+
      '<div class="ph-drop" id="ph-drop" role="dialog" aria-label="Choose country" hidden>'+
        '<div class="ph-search-w"><input type="search" id="ph-search" placeholder="Search country or +code…" autocomplete="off" spellcheck="false"></div>'+
        '<div class="ph-list" id="ph-list" role="listbox" aria-label="Countries">'+
          L.map(function(c){return '<button type="button" class="ph-opt'+(c.iso===sp.iso?' on':'')+'" role="option" aria-selected="'+(c.iso===sp.iso?'true':'false')+'" data-iso="'+esc(c.iso)+'" data-dial="'+esc(c.dial)+'" data-name="'+esc(c.name)+'">'+
            '<span class="ph-flag">'+flagHtml(c.iso,c.name)+'</span>'+
            '<span class="ph-oname">'+esc(c.name)+'</span>'+
            '<span class="ph-odial">+'+esc(c.dial)+'</span>'+
          '</button>'}).join('')+
        '</div>'+
      '</div>'+
      '</div>'+info+'</div><small id="p-ph-hint">Add Your Ph no. for advance</small></div>'}
  function phoneValue(){
    var cc=$('#p-cc'),t=$('#p-tel');if(!t)return {ok:false,val:false,msg:'Invalid phone field.'};
    if(!cc){
      var v=t.value.replace(/[^0-9+]/g,'');
      if(!v)return {ok:true,val:''};
      return /^\+?[0-9]{7,15}$/.test(v)?{ok:true,val:v}:{ok:false,val:false,msg:'Enter a valid international number.'};
    }
    var raw=t.value.replace(/[^0-9+]/g,'');
    var res=validateNationalDigits(cc.value,t.value);
    if(!res.ok)return {ok:false,val:false,msg:res.msg};
    return {ok:true,val:res.e164};
  }
  function phoneUi(u,onChange){
    var cc=$('#p-cc'),btn=$('#p-cc-btn'),drop=$('#ph-drop'),search=$('#ph-search'),list=$('#ph-list'),tel=$('#p-tel'),combo=$('#ph-combo'),hint=$('#p-ph-hint');
    if(!cc)return;
    function refreshHint(){
      if(!hint||!tel)return;
      var raw=tel.value.trim();
      if(!raw){hint.textContent='Add Your Ph no. for advance';hint.className='';return}
      var res=validateNationalDigits(cc.value,raw);
      hint.textContent=res.msg;
      hint.className=res.ok?'ok':'bad';
    }
    function setCountry(iso){
      var L=window.SKM?SKM.countries():[],obj=L.filter(function(c){return c.iso===iso})[0]||null;
      cc.value=obj?obj.iso:'';
      var fl=$('#p-flag'),dl=$('#p-dial');
      if(fl)fl.innerHTML=flagHtml(cc.value,obj&&obj.name);
      if(dl)dl.textContent=obj?'+'+obj.dial:'+Code';
      if(list)[].forEach.call(list.querySelectorAll('.ph-opt'),function(o){
        var on=o.dataset.iso===cc.value;o.classList.toggle('on',on);o.setAttribute('aria-selected',on?'true':'false');
      });
      refreshHint();
      if(onChange)onChange();
    }
    if(btn&&drop&&list){
      function openDrop(){
        if(btn.disabled)return;
        drop.hidden=false;btn.setAttribute('aria-expanded','true');
        if(search){search.value='';filterList('');setTimeout(function(){search.focus()},20)}
        var sel=list.querySelector('.ph-opt.on');if(sel)sel.scrollIntoView({block:'nearest'});
      }
      function closeDrop(refocus){
        if(drop.hidden)return;
        drop.hidden=true;btn.setAttribute('aria-expanded','false');
        if(refocus)btn.focus();
      }
      function filterList(q){
        q=(q||'').trim().toLowerCase().replace(/^\+/,'');
        var shown=0;
        [].forEach.call(list.querySelectorAll('.ph-opt'),function(o){
          var ok=!q||o.dataset.name.toLowerCase().indexOf(q)>-1||o.dataset.iso.toLowerCase().indexOf(q)>-1||o.dataset.dial.indexOf(q)===0;
          o.hidden=!ok;if(ok)shown++;
        });
        var em=list.querySelector('.ph-empty');
        if(!shown&&!em){em=document.createElement('p');em.className='ph-empty';em.textContent='No matching country';list.appendChild(em)}
        else if(em)em.hidden=shown>0;
      }
      btn.addEventListener('click',function(e){e.stopPropagation();if(drop.hidden)openDrop();else closeDrop(false)});
      if(search){
        search.addEventListener('input',function(){filterList(this.value)});
        search.addEventListener('keydown',function(e){
          if(e.key==='Escape'){e.preventDefault();closeDrop(true)}
          else if(e.key==='Enter'){e.preventDefault();var first=list.querySelector('.ph-opt:not([hidden])');if(first){setCountry(first.dataset.iso);closeDrop(false);if(tel)tel.focus()}}
        });
      }
      list.addEventListener('click',function(e){
        var opt=e.target.closest('.ph-opt');if(!opt)return;
        setCountry(opt.dataset.iso);closeDrop(false);if(tel)tel.focus();
      });
      document.addEventListener('click',function(e){if(combo&&!combo.contains(e.target))closeDrop(false)});
      document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!drop.hidden)closeDrop(true)});
    }
    if(tel){
      tel.addEventListener('input',function(){
        var v=tel.value.replace(/[^0-9+]/g,'');
        if(v.charAt(0)==='+'&&v.length>1){
          var L=window.SKM?SKM.countries():[],d=v.slice(1),best=null;
          L.forEach(function(c){if(d.indexOf(c.dial)===0&&(!best||c.dial.length>best.dial.length))best=c});
          if(best){setCountry(best.iso);tel.value=d.slice(best.dial.length)}
        }
        refreshHint();
        if(onChange)onChange();
      });
    }
    var i=$('#ph-i'),tip=$('#ph-tip');
    if(i)i.addEventListener('click',function(e){e.stopPropagation();var o=!tip.classList.contains('open');tip.classList.toggle('open',o);i.setAttribute('aria-expanded',o?'true':'false')});
    document.addEventListener('click',function(e){if(tip&&!tip.contains(e.target)&&e.target!==i){tip.classList.remove('open');if(i)i.setAttribute('aria-expanded','false')}});
    var go=$('#ph-open');if(!go)return;
    go.addEventListener('click',function(){
      var d=overlay('<div class="un-box ph-modal" role="dialog" aria-modal="true" aria-labelledby="ph-h"><span class="ph-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 2.5h10a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 20V4A1.5 1.5 0 0 1 7 2.5z"/><path d="M10.5 18.5h3"/></svg></span><h2 id="ph-h">Verify your phone number</h2><p class="ph-num">'+esc(u.phone)+'</p>'+
        '<p class="ph-lead">Verified numbers can use the Points feature. Our team checks each number by hand, so we only check the numbers of people who ask.</p>'+
        '<ul class="ph-ul"><li>Share your reference code and earn points.</li><li>Use your points as a discount at checkout.</li><li>Your number is only used to check your account. Other people never see it.</li></ul>'+
        '<p class="ph-res" id="ph-res" hidden></p><button type="button" class="ph-black ph-big" id="ph-send">Send verification request</button><button type="button" class="ph-x" id="ph-no">Not now</button></div>');
      d.classList.add('ph-back');
      function shut(){d.classList.add('out');setTimeout(function(){d.remove()},220);document.removeEventListener('keydown',k)}
      function k(e){if(e.key==='Escape')shut()}
      document.addEventListener('keydown',k);d.addEventListener('click',function(e){if(e.target===d)shut()});$('#ph-no').addEventListener('click',shut);
      var send=$('#ph-send');send.focus();
      send.addEventListener('click',function(){
        if(send.textContent==='Close'){shut();return}
        send.disabled=true;var r=$('#ph-res');
        token().then(function(t){return t&&api('/rest/v1/rpc/request_phone_verify',{method:'POST',token:t,body:{}})}).then(function(){
          u.phoneAsked=new Date().toISOString();r.hidden=false;r.className='ph-res ok';r.textContent='Request sent. We will check your number and send you a notification when it is verified.';
          send.textContent='Close';send.disabled=false;$('#ph-no').hidden=true;
          var tp=$('#ph-tip');if(tp)tp.innerHTML='<b>Verification requested</b><span>We check numbers by hand. You will get a notification here when yours is verified.</span>'},
          function(){r.hidden=false;r.className='ph-res bad';r.textContent='Could not send the request. Please try again.';send.disabled=false})})})}

  /* ---- sign-in method icons, email verification, Google / Microsoft linking ---- */
  var PI={google:'<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 010-9.4l-7.9-6.1a24 24 0 000 21.6l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 12-2.1 16-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>',
    azure:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#F25022" d="M2 2h9.5v9.5H2z"/><path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z"/><path fill="#00A4EF" d="M2 12.5h9.5V22H2z"/><path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z"/></svg>',
    email:'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 8l9 6 9-6"/></svg>'};
  var PN={google:'Google',azure:'Microsoft',email:'Email and password'};
  function provList(u){var l=[],seen={};(u.ids||[]).forEach(function(i){if(PI[i.provider]&&!seen[i.provider]){seen[i.provider]=1;l.push(i.provider)}});if(!l.length)l.push(PI[u.provider]?u.provider:'email');return l}
  function methodIcons(u){return '<span class="mi-row">'+provList(u).map(function(p){return '<span class="mi" title="'+esc(PN[p])+'">'+PI[p]+'<b>'+esc(PN[p])+'</b></span>'}).join('')+'</span>'}
  function emailState(u){
    var src=PI[u.emailSrc]?u.emailSrc:'email';
    return '<div class="em-state"><span class="em-src" title="'+(src==='email'?'Typed in by you':'Came from '+PN[src])+'">'+PI[src]+'</span>'+
      (u.emailOk?'<span class="em-ok">Verified</span>':'<span class="em-un">Unverified</span><button type="button" class="em-send" id="em-send">Send code</button>')+'</div>';
  }
  function linkBox(u){
    var has={};(u.ids||[]).forEach(function(i){has[i.provider]=i.id});
    return '<div class="lk-box"><b>Connected sign-ins</b>'+['google','azure'].map(function(p){
      return '<div class="lk-row"><span class="mi">'+PI[p]+'<b>'+PN[p]+'</b></span>'+(has[p]?'<button type="button" class="btn btn-ghost btn-sm" data-unlink="'+p+'">Unbind</button>':'<button type="button" class="btn btn-ghost btn-sm" data-link="'+p+'">Bind</button>')+'</div>'}).join('')+
      '<p class="ac-note" id="lk-n">Unbinding needs a code we email to you.</p></div>';
  }
  /* asks for the 6-digit emailed code, then calls ok(freshToken) */
  function codeBox(u,title,note,ok){
    var d=overlay('<form class="un-box un-modal em-modal" novalidate role="dialog" aria-modal="true"><button class="un-x" type="button" id="cb-x" aria-label="Close">&times;</button>'+
      '<div class="em-ico" aria-hidden="true">'+PI.email+'</div><h2>'+esc(title)+'</h2><p class="em-sub" id="cb-s">Sending a 6-digit code to <b>'+esc(u.email)+'</b>…</p>'+
      '<div class="un-in em-input"><input id="cb-c" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="6-digit code" disabled></div><div class="un-st" id="cb-e" role="alert"></div>'+
      '<div class="un-row"><button class="un-link" type="button" id="cb-re">Send a new code</button><button class="btn btn-solid btn-sm" type="submit" id="cb-go" disabled>Done</button></div></form>');
    d.classList.add('ph-back');
    var inp=$('#cb-c',d),er=$('#cb-e',d),go=$('#cb-go',d),sub=$('#cb-s',d);
    function close(){d.remove()}
    $('#cb-x',d).addEventListener('click',close);
    function send(){
      api('/auth/v1/otp',{method:'POST',body:{email:u.email,create_user:false}}).then(function(){sub.innerHTML=esc(note)+' We sent a code to <b>'+esc(u.email)+'</b>.';inp.disabled=false;go.disabled=false;inp.focus()},
        function(x){sub.textContent='';er.textContent=/rate|many|seconds/i.test(x.message||'')?'Too many tries. Wait a minute and try again.':(x.message||'The code could not be sent.');er.className='un-st bad'});
    }
    send();$('#cb-re',d).addEventListener('click',function(){er.textContent='';send()});
    inp.addEventListener('input',function(){inp.value=inp.value.replace(/\D/g,'')});
    d.querySelector('form').addEventListener('submit',function(e){
      e.preventDefault();var c=inp.value;if(c.length<6){er.textContent='Type the code from your email.';er.className='un-st bad';return}
      go.disabled=true;er.textContent='';
      api('/auth/v1/verify',{method:'POST',body:{type:'email',email:u.email,token:c}}).then(function(j){
        if(!j||!j.access_token)throw new Error('That code is not correct.');
        return ok(j.access_token,close);
      }).catch(function(x){go.disabled=false;er.textContent=/expired|invalid|incorrect/i.test(x.message||'')?'That code is not correct or has expired.':(x.message||'Something went wrong.');er.className='un-st bad'});
    });
  }
  function wireLinks(u,done){
    var em=$('#em-send');
    if(em)em.addEventListener('click',function(){
      codeBox(u,'Verify your email','Type the code to confirm this email is yours.',function(tok,close){
        return api('/rest/v1/rpc/mark_email_verified',{method:'POST',token:tok,body:{}}).then(function(){close();done(Object.assign({},u,{emailOk:true}),'Your email is verified.');loadUser().then(function(x){if(x)done(x,'Your email is verified.')})});
      });
    });
    [].forEach.call(document.querySelectorAll('[data-link]'),function(b){b.addEventListener('click',function(){
      var p=b.dataset.link;b.disabled=true;
      token().then(function(t){return fetch(url+'/auth/v1/user/identities/authorize?provider='+p+(p==='azure'?'&scopes=email':'')+'&skip_http_redirect=true&redirect_to='+encodeURIComponent(location.origin+location.pathname.replace(/[^\/]*$/,'')),{headers:{apikey:C.anon,Authorization:'Bearer '+t}})}).then(function(r){return r.json()}).then(function(j){
        if(!j||!j.url)throw new Error(j&&(j.msg||j.message)||'Linking is not switched on in Supabase.');
        try{sessionStorage.setItem('sk_oauth_go','link')}catch(e){}location.href=j.url;
      }).catch(function(x){b.disabled=false;var n=$('#lk-n');if(n){n.textContent=x.message;n.classList.add('ac-bad')}});
    })});
    [].forEach.call(document.querySelectorAll('[data-unlink]'),function(b){b.addEventListener('click',function(){
      var p=b.dataset.unlink,id=(u.ids.filter(function(i){return i.provider===p})[0]||{}).id,n=$('#lk-n');
      if(u.ids.length<2){n.textContent='Your account needs another sign-in method before you can unbind '+PN[p]+'.';n.classList.add('ac-bad');return}
      codeBox(u,'Unbind '+PN[p],'Type the code to unbind '+PN[p]+'.',function(tok,close){
        return fetch(url+'/auth/v1/user/identities/'+encodeURIComponent(id),{method:'DELETE',headers:{apikey:C.anon,Authorization:'Bearer '+tok}}).then(function(r){
          if(!r.ok)throw new Error('Could not unbind. Try again.');close();return loadUser()}).then(function(x){done(x||u,PN[p]+' was unbound.')});
      });
    })});
  }
  function page(u){
    var root=$('#acct');if(!root)return;
    if(u.owner===undefined&&u.ready){u.owner=false;token().then(function(t){return t&&api('/rest/v1/rpc/admin_whoami',{method:'POST',token:t,body:{}})}).then(function(me){if(me&&me.is_owner){u.owner=true;page(u)}}).catch(function(){})}
    var p=Object.assign({},rd(PKEY)||{},u.prefs||{}),msgText=$('#ac-msg')&&!$('#ac-msg').hidden?$('#ac-msg').textContent:'';
    root.innerHTML=
    '<div class="ac-head"><div class="av-wrap"><button type="button" class="av big av-edit" id="av-btn" aria-haspopup="true" aria-expanded="false" aria-label="Change profile photo">'+avInner(u)+'<i class="av-cam" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.2"/></svg></i></button>'+
      '<div class="av-menu" id="av-menu" role="menu" hidden><label class="av-it" role="menuitem">'+(u.photo?'Change photo':'Add photo')+'<input id="p-file" type="file" accept="image/*" hidden></label>'+(u.photo?'<button class="av-it" type="button" role="menuitem" id="p-reset">Remove photo</button>':'')+'</div></div><div><h1>'+esc(u.name)+'</h1><p>'+(u.username?'@'+esc(u.username)+' · ':'')+esc(u.email)+'</p></div></div>'+
    '<p class="ac-msg" id="ac-msg" role="status" hidden></p>'+
    (u.ready?'':'<p class="ac-msg ac-static bad">The profile database is not set up yet, so username, bio and the other profile fields are switched off. Run <b>supabase-profiles.sql</b> in Supabase.</p>')+
    '<div class="ac-grid">'+
    '<section class="card ac-wide"><h2>Profile</h2><form id="f-prof" novalidate><div class="ac-two">'+
      '<label>Display name<input id="p-name" type="text" maxlength="60" value="'+esc(u.name)+'" autocomplete="name"></label>'+
      '<div class="ph-field"><span class="ph-lbl">Username</span><div class="un-row-fld"><div class="un-disp-in"><span>@</span><input id="p-user" type="text" readonly value="'+esc(u.username)+'" aria-label="Username"></div><button type="button" class="un-set-btn" id="un-set-btn"'+(u.ready?'':' disabled')+'>Set</button></div></div></div>'+
      '<label>Bio<textarea id="p-bio" maxlength="160" rows="1"'+(u.ready?'':' disabled')+'>'+esc(u.bio)+'</textarea><small>Up to 160 characters.</small></label>'+
      '<div class="ac-two"><label>Website<input id="p-web" type="text" maxlength="120" placeholder="https://" value="'+esc(u.website)+'" autocomplete="url"'+(u.ready?'':' disabled')+'></label>'+
      '<label>Location<input id="p-loc" type="text" maxlength="60" value="'+esc(u.location)+'" autocomplete="address-level2"'+(u.ready?'':' disabled')+'></label></div>'+
      '<div class="ac-two"><div class="ph-field"><span class="ph-lbl">Email</span><div class="em-disp-in"><input id="p-email" type="email" readonly value="'+esc(u.email)+'" aria-label="Email"><button type="button" class="em-edit-btn" id="em-edit-btn" aria-label="Change email" title="Change email"><svg viewBox="0 0 24 24" aria-hidden="true">'+ICONS.pencil+'</svg></button></div>'+emailState(u)+'</div>'+
      phoneField(u)+'</div>'+
      '<div class="ac-row" id="p-save-row" hidden><button class="btn btn-solid btn-sm" id="p-save-btn" type="submit">Save</button></div></form></section>'+
    '<section class="card"><h2>Preferences</h2>'+
      '<div class="ac-theme" role="radiogroup" aria-label="Colour theme"><b>Appearance</b><div>'+[['light','Light'],['dark','Dark'],['system','System']].map(function(o){return '<label><input type="radio" name="s-theme" value="'+o[0]+'"'+((p.theme||'light')===o[0]?' checked':'')+'><span>'+o[1]+'</span></label>'}).join('')+'</div><small>Dark and light mode. System follows your device.</small></div>'+
      '<label class="ac-sw"><input type="checkbox" id="s-motion"'+(p.reduceMotion?' checked':'')+'><i></i><span><b>Reduce motion</b><small>Turns off snow and page animations on this site.</small></span></label>'+
      '<label class="ac-sw"><input type="checkbox" id="s-big"'+(p.bigText?' checked':'')+'><i></i><span><b>Larger text</b><small>Makes the writing on every page bigger.</small></span></label>'+
      '<label class="ac-sw"><input type="checkbox" id="s-news"'+(p.updates?' checked':'')+'><i></i><span><b>Email updates</b><small>Occasional news about new work. Off by default. Security emails (codes, password reset) are always sent and cannot be turned off.</small></span></label></section>'+
    '<section class="card"><h2>Account</h2><dl class="ac-dl"><dt>Signed in with</dt><dd>'+methodIcons(u)+'</dd><dt>Member since</dt><dd>'+esc(fmt(u.created))+'</dd><dt>Last sign-in</dt><dd>'+esc(fmt(u.last))+'</dd></dl>'+
      '<div class="ac-row"><button class="btn btn-solid btn-sm" type="button" id="a-out">Log out</button><button class="btn btn-ghost btn-sm" type="button" id="a-all">Log out everywhere</button></div>'+linkBox(u)+'</section>'+
    '<section class="card" id="pts-card"><h2>Points</h2><p class="ac-note" id="pts-n">Earn points by sharing your reference code. Every point takes '+(window.SKM?SKM.usd(0.1):'a little')+' off your next order.</p>'+
      '<div class="ac-row">'+(ptsLink(u).indexOf('pts-off')>-1?'<span class="ac-note">Points are not open yet.</span>':'<a class="btn btn-solid btn-sm" href="points">Open points</a>')+'</div></section>'+
    '<section class="card"><h2>Password</h2>'+
      (u.hasPw?
      '<div class="ac-pw-last"><p class="ac-note">Last changed: <b>'+esc(u.pwAt?fmt(u.pwAt):'not recorded')+'</b></p><button class="btn btn-solid btn-sm" type="button" id="pw-open">Change password</button></div>'+
      '<form id="f-pw" novalidate hidden><label>New password<input id="n-pw1" type="password" autocomplete="new-password" placeholder="At least 8 characters"></label>'+
      '<label>Repeat new password<input id="n-pw2" type="password" autocomplete="new-password"></label>'+
      '<div class="ac-row"><button class="btn btn-solid btn-sm" type="submit">Save new password</button><button class="btn btn-ghost btn-sm" type="button" id="pw-cancel">Cancel</button></div></form>'
      :
      '<p class="ac-note">'+(u.provider==='google'?'You sign in with Google. Set a password to also log in with your email'+(u.username?', @'+esc(u.username):'')+' and password.':'Set a password to log in with your email.')+'</p>'+
      '<form id="f-pw" novalidate><label>Password<input id="n-pw1" type="password" autocomplete="new-password" placeholder="At least 8 characters"></label>'+
      '<label>Repeat password<input id="n-pw2" type="password" autocomplete="new-password"></label>'+
      '<div class="ac-row"><button class="btn btn-solid btn-sm" type="submit">Set password</button></div></form>')+'</section>'+
    '<section class="card"><h2>Your data</h2><p class="ac-note">Download everything stored about you, or delete your account for good.</p>'+
      '<div class="ac-row"><button class="btn btn-ghost btn-sm" type="button" id="a-dl">Download my data</button><button class="btn btn-ghost btn-sm ac-danger" type="button" id="a-del">Delete account</button></div>'+
      '<div class="ac-del" id="ac-dl" hidden></div>'+
      '<div class="ac-del" id="ac-del" hidden><p class="ac-note">This cannot be undone. Type <b>DELETE</b> to confirm.</p><div class="ac-row"><input id="d-in" type="text" autocomplete="off" aria-label="Type DELETE"><button class="btn btn-solid btn-sm ac-danger" type="button" id="d-go" disabled>Delete forever</button></div></div></section>'+
    '</div>';
    function msg(t,bad){var m=$('#ac-msg');m.hidden=true;m.textContent=t;m.className='ac-msg'+(bad?' bad':'');void m.offsetWidth;m.hidden=false}
    function done(x,t){var y=window.scrollY;header(x);page(x);var m=$('#ac-msg');m.hidden=true;m.textContent=t;m.className='ac-msg';void m.offsetWidth;m.hidden=false;window.scrollTo(0,y)}

    /* fixed-max-height scrollable Bio: stays normal single-input height for short text, caps at 98px with scrollbar */
    var bioEl=$('#p-bio');
    function fitBio(){
      if(!bioEl)return;
      bioEl.style.height='44px';
      var next=Math.min(98,Math.max(44,bioEl.scrollHeight));
      bioEl.style.height=next+'px';
    }
    fitBio();

    /* dirty tracking for Save button visibility */
    function snap(){
      return JSON.stringify({
        name:($('#p-name')?$('#p-name').value:''),
        bio:(bioEl?bioEl.value:''),
        web:($('#p-web')?$('#p-web').value:''),
        loc:($('#p-loc')?$('#p-loc').value:''),
        cc:($('#p-cc')?$('#p-cc').value:''),
        tel:($('#p-tel')?$('#p-tel').value:'')
      });
    }
    var initSnap=snap(),saveRow=$('#p-save-row');
    function checkDirty(){if(saveRow)saveRow.hidden=(snap()===initSnap)}
    ['#p-name','#p-bio','#p-web','#p-loc'].forEach(function(sel){
      var el=$(sel);if(!el)return;
      el.addEventListener('input',function(){if(el===bioEl)fitBio();checkDirty()});
    });

    var unBtn=$('#un-set-btn');
    if(unBtn){
      unBtn.addEventListener('click',function(){
        openUsernameModal(u,true,function(x){done(x,'Username updated to @'+x.username+'.')});
      });
    }
    wireLinks(u,done);
    var emBtn=$('#em-edit-btn');
    if(emBtn){
      emBtn.addEventListener('click',function(){
        openEmailModal(u,function(x){done(x,'Email updated to '+x.email+'.')});
      });
    }

    $('#f-prof').addEventListener('submit',function(e){e.preventDefault();
      var n=$('#p-name').value.trim();if(!n){msg('Please enter a display name.',true);return}
      var patch={display_name:n},phoneChanged=false;
      if(u.ready){
        var w=$('#p-web').value.trim();if(w&&!/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(w)){msg('Website must start with http:// or https://',true);return}
        var pv=phoneValue();
        if(!pv.ok){msg(pv.msg||'Choose your country and enter a valid phone number.',true);return}
        phoneChanged=(pv.val||'')!==(u.phone||'');
        patch.phone=pv.val;patch.bio=bioEl.value.trim();patch.website=w;patch.location=$('#p-loc').value.trim();
      }
      saveProfile(patch).then(function(x){
        if(phoneChanged&&x){x.phoneOk=false;x.phoneAsked='';wr(UKEY,x)}
        done(x,'Profile saved.');
      },function(er){msg(er.message,true)})});
    phoneUi(u,checkDirty);

    var avb=$('#av-btn'),avm=$('#av-menu');
    avb.addEventListener('click',function(e){e.stopPropagation();var o=avm.hidden;avm.hidden=!o;avb.setAttribute('aria-expanded',o?'true':'false')});
    document.addEventListener('click',function(e){if(!avm.hidden&&!avm.contains(e.target)){avm.hidden=true;avb.setAttribute('aria-expanded','false')}});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!avm.hidden){avm.hidden=true;avb.focus()}});
    $('#p-file').addEventListener('change',function(){var f=this.files[0];if(!f)return;
      if(!/^image\//.test(f.type)){msg('Please choose an image file.',true);return}
      var r=new FileReader();r.onload=function(){var im=new Image();im.onload=function(){
        var c=document.createElement('canvas'),s=Math.min(im.width,im.height),S=256;c.width=c.height=S;
        c.getContext('2d').drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,S,S);
        saveMeta({custom_avatar:c.toDataURL('image/jpeg',.85)}).then(function(x){done(x,'Photo updated.')},function(er){msg(er.message,true)})};
        im.onerror=function(){msg('That image could not be read.',true)};im.src=r.result};r.readAsDataURL(f)});
    var rs=$('#p-reset');if(rs)rs.addEventListener('click',function(){saveMeta({custom_avatar:''}).then(function(x){done(x,'Photo removed.')},function(er){msg(er.message,true)})});
    function prefs(){var th=document.querySelector('input[name=s-theme]:checked');var v={theme:th?th.value:'light',reduceMotion:$('#s-motion').checked,bigText:$('#s-big').checked,updates:$('#s-news').checked};wr(PKEY,v);applyPrefs(v);
      saveMeta({prefs:v}).then(function(){msg('Preferences saved.')},function(er){msg(er.message,true)})}
    ['#s-motion','#s-big','#s-news'].forEach(function(s){$(s).addEventListener('change',prefs)});[].forEach.call(document.querySelectorAll('input[name=s-theme]'),function(r){r.addEventListener('change',prefs)});
    var po=$('#pw-open');if(po){po.addEventListener('click',function(){$('#f-pw').hidden=false;po.hidden=true;$('#n-pw1').focus()});$('#pw-cancel').addEventListener('click',function(){$('#f-pw').hidden=true;po.hidden=false})}
    $('#f-pw').addEventListener('submit',function(e){e.preventDefault();var a=$('#n-pw1').value,b=$('#n-pw2').value;
      if(a.length<8){msg('Use at least 8 characters.','bad');return}if(a!==b){msg('The two passwords do not match.','bad');return}
      setPassword(a).then(function(){u.pwAt=new Date().toISOString();u.hasPw=true;page(u);msg('Password saved.')},function(er){msg(er.message,true)})});
    if($('#pts-card')&&ptsLink(u).indexOf('pts-off')<0)token().then(function(t){return t&&api('/rest/v1/rpc/points_status',{method:'POST',token:t,body:{}})}).then(function(r){if(r&&$('#pts-n'))$('#pts-n').innerHTML='You have <b>'+r.balance+'</b> usable point'+(r.balance===1?'':'s')+'. Every point takes '+(window.SKM?SKM.usd(0.1):'a little')+' off your next order.'}).catch(function(){});
    $('#a-out').addEventListener('click',function(){signOut(false)});
    $('#a-all').addEventListener('click',function(){signOut(true)});
    $('#a-dl').addEventListener('click',function(){
      var box=$('#ac-dl');box.hidden=false;
      box.innerHTML='<p class="ac-note">Sending a 6-digit code to <b>'+esc(u.email)+'</b>…</p>';
      function note(t){box.innerHTML='<p class="ac-note">'+esc(t)+'</p>'}
      function save(extra){
        var d={account:{id:u.id,email:u.email,provider:u.provider,created:u.created,last_sign_in:u.last},profile:{username:u.username,phone:u.phone,role:u.role,display_name:u.name,bio:u.bio,website:u.website,location:u.location},preferences:p};
        if(extra)d.admin_code=extra;
        var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:'application/json'}));a.download='my-data.json';document.body.appendChild(a);a.click();a.remove();
        note(extra?'Downloaded. Your new admin code is inside the file. Your old code no longer works.':'Downloaded.');
      }
      function owner(tok){
        box.innerHTML='<p class="ac-note">Verified. You are the site owner.</p><label class="ac-chk"><input type="checkbox" id="dl-new"> Also put a NEW admin code in the file (my old code stops working)</label><div class="ac-row"><button class="btn btn-solid btn-sm" type="button" id="dl-ok">Download</button></div>';
        $('#dl-ok').addEventListener('click',function(){
          if(!$('#dl-new').checked)return save();
          api('/rest/v1/rpc/admin_owner_code_recover',{method:'POST',token:tok,body:{}}).then(save,function(er){note(er.message||'The code could not be made.')})});
      }
      function ask(){
        box.innerHTML='<p class="ac-note">We sent a 6-digit code to <b>'+esc(u.email)+'</b>. Enter it to download your data.</p><div class="ac-row"><input id="dl-c" type="text" inputmode="numeric" maxlength="8" autocomplete="one-time-code" aria-label="Code from your email"><button class="btn btn-solid btn-sm" type="button" id="dl-go">Verify</button></div><p class="ac-note ac-bad" id="dl-e" hidden></p>';
        $('#dl-c').focus();
        function go(){
          var c=$('#dl-c').value.replace(/\D/g,''),er=$('#dl-e');er.hidden=true;
          if(c.length<6){er.textContent='Enter the code from your email.';er.hidden=false;return}
          $('#dl-go').disabled=true;
          api('/auth/v1/verify',{method:'POST',body:{type:'email',email:u.email,token:c}}).then(function(j){
            if(!j||!j.access_token)throw new Error('That code is not correct.');
            return api('/rest/v1/rpc/is_owner',{method:'POST',token:j.access_token,body:{}}).then(function(o){return o===true},function(){return false}).then(function(o){if(o)owner(j.access_token);else save()});
          }).catch(function(e){$('#dl-go').disabled=false;er.textContent=/expired|invalid|incorrect/i.test(e.message||'')?'That code is not correct or has expired.':(e.message||'That code is not correct.');er.hidden=false});
        }
        $('#dl-go').addEventListener('click',go);$('#dl-c').addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();go()}});
      }
      api('/auth/v1/otp',{method:'POST',body:{email:u.email,create_user:false}}).then(ask,function(er){note(er.message||'The code could not be sent. Try again in a minute.')});
    });
    $('#a-del').addEventListener('click',function(){var b=$('#ac-del');b.hidden=!b.hidden;if(!b.hidden)$('#d-in').focus()});
    $('#d-in').addEventListener('input',function(){$('#d-go').disabled=this.value.trim()!=='DELETE'});
    $('#d-go').addEventListener('click',function(){
      token().then(function(t){return api('/rest/v1/rpc/delete_my_account',{method:'POST',token:t,body:{}})}).then(function(){clear();try{localStorage.removeItem(PKEY)}catch(e){}go('index')},
        function(){msg('Account deletion is not switched on yet. Run supabase-profiles.sql in Supabase, then try again.',true)})});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
