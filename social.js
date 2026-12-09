/* After Google / Microsoft: full-screen "Connecting... Verifying..." screen, then
   - a brand-new person -> create-account flow at the password step (no code)
   - a returning person -> must type their SK password (not the Google password)
   Needs supabase-auth.js (holds the pending sign-in in sessionStorage 'sk_pend') and signup.js. */
(function(){
  'use strict';
  var C=window.SK_CFG||{},url=(C.url||'').replace(/\/+$/,''),web=/^https?:$/.test(location.protocol);
  var pend=null;try{pend=JSON.parse(sessionStorage.getItem('sk_pend')||'null')}catch(e){}
  if(!pend||!pend.access||!url)return;
  var prov=pend.provider==='azure'?'azure':'google';
  var G='<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 010-9.4l-7.9-6.1a24 24 0 000 21.6l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 12-2.1 16-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
  var M='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#F25022" d="M2 2h9.5v9.5H2z"/><path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z"/><path fill="#00A4EF" d="M2 12.5h9.5V22H2z"/><path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z"/></svg>';
  var ICON=prov==='azure'?M:G,NAME=prov==='azure'?'Microsoft':'Google';
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function api(path,body,tok,method){
    var h={apikey:C.anon,'Content-Type':'application/json'};h.Authorization='Bearer '+(tok||pend.access);
    return fetch(url+path,{method:method||'POST',headers:h,body:body?JSON.stringify(body):undefined}).then(function(r){
      return r.text().then(function(t){var j=null;try{j=t?JSON.parse(t):null}catch(e){}
        if(!r.ok){var e=new Error((j&&(j.msg||j.error_description||j.message||j.error))||'Something went wrong.');e.status=r.status;throw e}return j})},
      function(){throw new Error('Cannot reach the server. Check your connection.')});
  }
  function home(){location.replace(web?'./':'index.html')}
  function drop(){ /* end the held Google/Microsoft session only on this device */
    try{sessionStorage.removeItem('sk_pend')}catch(e){}
    fetch(url+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:C.anon,Authorization:'Bearer '+pend.access}}).catch(function(){});
  }
  var ov=document.createElement('div');ov.className='so';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label','Signing in with '+NAME);
  ov.innerHTML='<div class="so-box"><div class="so-logo"><i class="so-ring"></i><i class="so-ring r2"></i><span class="so-ic">'+ICON+'</span></div><h2 id="so-t">Connecting…</h2><p id="so-s">Talking to '+NAME+'.</p><div class="so-bar"><i></i></div></div>';
  document.body.appendChild(ov);document.body.style.overflow='hidden';
  function status(t,s){var a=ov.querySelector('#so-t'),b=ov.querySelector('#so-s');if(a)a.textContent=t;if(b)b.textContent=s||''}
  function wait(ms){return new Promise(function(r){setTimeout(r,ms)})}
  function fail(m){status('Could not sign in',m||'Please try again.');var b=ov.querySelector('.so-bar');if(b)b.remove();
    var x=document.createElement('button');x.type='button';x.className='btn btn-solid';x.textContent='Back to log in';x.onclick=function(){drop();ov.remove();document.body.style.overflow=''};ov.querySelector('.so-box').appendChild(x)}

  wait(900).then(function(){status('Verifying…','Checking your SK account.');return Promise.all([api('/rest/v1/rpc/my_account_state',{}),api('/auth/v1/user',null,null,'GET'),wait(1100)])}).then(function(r){
    var st=r[0]||{},u=r[1]||{},m=u.user_metadata||{};
    st.id=u.id;st.name=m.full_name||m.name||'';
    var idp=((u.app_metadata&&u.app_metadata.providers)||[]);
    if(st.email_source!=='manual')st.email_source=prov;
    if(!st.pw_set){ov.classList.add('out');setTimeout(function(){ov.remove()},260);window.skSignupSocial(st,pend);return}
    gate(st);
  },function(e){fail(/banned|blocked/i.test(e.message)?'This account has been terminated.':e.message)});

  /* returning person: the SK password is required, the Google / Microsoft password is never used */
  function gate(st){
    var src=st.email_source==='google'?G:st.email_source==='azure'?M:'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 8l9 6 9-6"/></svg>';
    ov.classList.add('gate');
    ov.innerHTML='<div class="so-box so-gate"><div class="so-mini"><span class="so-ic">'+ICON+'</span></div><h2>Enter your SK password</h2>'+
      '<div class="su-chip"><span class="su-chip-ic">'+src+'</span><span class="su-chip-em">'+esc(st.email)+'</span></div>'+
      '<p>This is the password you made on SkillsKnowledge, not your '+NAME+' password.</p>'+
      '<form id="so-f" novalidate><div class="af"><label for="so-pw">SK password</label><div class="pwrap"><input id="so-pw" type="password" placeholder=" " autocomplete="current-password"></div></div>'+
      '<p class="su-msg" id="so-m" role="alert"></p><button class="btn btn-solid so-go" type="submit">Log in</button></form>'+
      '<div class="so-more"><a href="#" id="so-forgot">Forgot password?</a> · <a href="#" id="so-cancel">Use another account</a></div><div id="so-rec"></div></div>';
    var pw=ov.querySelector('#so-pw');pw.focus();
    function m(t,c){var e=ov.querySelector('#so-m');e.textContent=t||'';e.className='su-msg'+(c?' '+c:'')}
    ov.querySelector('#so-cancel').onclick=function(e){e.preventDefault();drop();ov.remove();document.body.style.overflow=''};
    ov.querySelector('#so-f').onsubmit=function(e){
      e.preventDefault();var p=pw.value,b=ov.querySelector('.so-go');
      if(!p){m('Type your SK password.','bad');return}
      b.disabled=true;b.textContent='Checking…';m('');
      fetch(url+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:C.anon,'Content-Type':'application/json'},body:JSON.stringify({email:st.email,password:p})}).then(function(r){return r.json().catch(function(){return {}}).then(function(j){return {ok:r.ok,j:j}})}).then(function(x){
        if(!x.ok||!x.j.access_token){b.disabled=false;b.textContent='Log in';m(/banned|blocked/i.test(JSON.stringify(x.j))?'This account has been terminated.':'That is not your SK password.','bad');return}
        try{localStorage.setItem('sk_sess',JSON.stringify({access:x.j.access_token,refresh:x.j.refresh_token,exp:Date.now()+(x.j.expires_in||3600)*1000,provider:prov}))}catch(e){}
        drop();home();
      },function(){b.disabled=false;b.textContent='Log in';m('Cannot reach the server. Check your connection.','bad')});
    };
    ov.querySelector('#so-forgot').onclick=function(e){
      e.preventDefault();var rec=ov.querySelector('#so-rec');
      if(st.email_verified){
        rec.innerHTML='<p class="so-note">Sending a reset link to <b>'+esc(st.email)+'</b>…</p>';
        api('/auth/v1/recover',{email:st.email},C.anon).then(function(){rec.innerHTML='<p class="so-note ok">A reset link is on its way to <b>'+esc(st.email)+'</b>. Open it, choose a new password, then log in here again.</p>'},function(er){rec.innerHTML='<p class="so-note bad">'+esc(er.message)+'</p>'});
      }else{
        rec.innerHTML='<div class="so-warn"><b>Your email is not verified, so this password cannot be recovered.</b><p>You can only download your account data or delete the account. If you delete it, your points are lost for good.</p><div class="so-acts"><button type="button" class="btn btn-ghost btn-sm" id="so-dl">Download my data</button><button type="button" class="btn btn-ghost btn-sm so-danger" id="so-del">Delete my account</button></div><p class="so-note" id="so-rm"></p></div>';
        var rm=rec.querySelector('#so-rm');
        rec.querySelector('#so-dl').onclick=function(){
          Promise.all([api('/auth/v1/user',null,null,'GET'),api('/rest/v1/profiles?id=eq.'+encodeURIComponent(st.id)+'&select=username,display_name,bio,website,location,created_at',null,null,'GET')]).then(function(r){
            var d={account:{id:st.id,email:st.email,provider:prov,created:r[0].created_at},profile:(r[1]&&r[1][0])||{}};
            var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:'application/json'}));a.download='my-data.json';document.body.appendChild(a);a.click();a.remove();rm.textContent='Downloaded.';
          },function(er){rm.textContent=er.message});
        };
        rec.querySelector('#so-del').onclick=function(){
          rm.innerHTML='Type <b>DELETE</b> to confirm. Your points will be lost. <input id="so-di" type="text" autocomplete="off" aria-label="Type DELETE"> <button type="button" class="btn btn-solid btn-sm so-danger" id="so-dg" disabled>Delete forever</button>';
          var i=rm.querySelector('#so-di'),g=rm.querySelector('#so-dg');i.focus();
          i.oninput=function(){g.disabled=i.value.trim()!=='DELETE'};
          g.onclick=function(){g.disabled=true;api('/rest/v1/rpc/delete_my_account',{}).then(function(){drop();rm.textContent='Your account was deleted.';setTimeout(function(){ov.remove();document.body.style.overflow=''},1200)},function(er){rm.textContent=er.message;g.disabled=false})};
        };
      }
    };
  }
})();
