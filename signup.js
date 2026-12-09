/* Create account: one full-screen card, one question at a time.
   name -> email -> password -> code from the email -> username + terms -> back to log in -> welcome message on the home page.
   Needs config.js (Supabase). In Supabase > Authentication > Email Templates > "Confirm signup", put {{ .Token }}
   in the message so the email carries the 6-digit code. */
(function(){
  'use strict';
  var C=window.SK_CFG||{},openers=[].slice.call(document.querySelectorAll('[data-signup]'));
  if(!openers.length)return;
  var url=(C.url||'').replace(/\/+$/,''),ready=!!(C.url&&C.anon),web=/^https?:$/.test(location.protocol);
  var RESERVED=['admin','administrator','root','support','owner','moderator','system','api','login','account','sk','skillsknowledge'];
  var EYE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var LOGO='<svg viewBox="1.1 1.5 131.8 97.0" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="6.5" stroke-linejoin="round" stroke-linecap="round"><polyline points="60.4,8 24.4,8 16.6,47 52.6,47 43.6,92 7.6,92"/><polyline points="84.4,8 67.6,92"/><polyline points="126.4,8 87.8,41"/><polyline points="76.8,51 107.6,92"/></g></svg>';
  var social=null,el=null,step=0,data={first:'',last:'',email:'',uid:'',token:''},cool=0,coolT=0,nameT=0,freeName='';

  function $(s){return el.querySelector(s)}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function nice(m){
    if(/already registered|already been registered/i.test(m))return 'exists';
    if(/rate limit|too many|security purposes|seconds/i.test(m))return 'Too many tries. Please wait a minute and try again.';
    if(/password should|weak|least/i.test(m))return 'Please choose a stronger password.';
    if(/expired|invalid|otp|token/i.test(m))return 'That code is wrong or has expired.';
    if(/valid email|invalid format/i.test(m))return 'Enter a real email address.';
    return m||'Something went wrong. Please try again.';
  }
  function api(path,body,token,method){
    var h={apikey:C.anon,'Content-Type':'application/json'};if(token)h.Authorization='Bearer '+token;
    return fetch(url+path,{method:method||'POST',headers:h,body:body?JSON.stringify(body):undefined}).then(function(r){
      return r.text().then(function(t){var j=null;try{j=t?JSON.parse(t):null}catch(e){}
        if(!r.ok){var e=new Error(nice((j&&(j.msg||j.error_description||j.message||j.error))||''));e.status=r.status;e.code=j&&j.code;throw e}return j})},
      function(){throw new Error('Cannot reach the server. Check your connection.')});
  }
  function saveSession(j){try{localStorage.setItem('sk_sess',JSON.stringify({access:j.access_token,refresh:j.refresh_token,exp:Date.now()+(j.expires_in||3600)*1000,provider:'email'}))}catch(e){}}
  function home(){location.replace(web?'./':'index.html')}
  function say(id,t,c){var m=$('#'+id);if(m){m.textContent=t||'';m.className='su-msg'+(c?' '+c:'')}}
  function sayDup(id,prefillEm){
    var m=$('#'+id);if(!m)return;
    m.className='su-msg bad';
    m.innerHTML='<span class="su-dup-err">This email already has an account.</span> <button type="button" class="su-dup-login">Log in instead</button><br><span class="su-dup-hint">If you joined with Google or Microsoft, use that button on the log in page.</span>';
    var btn=m.querySelector('.su-dup-login');
    if(btn)btn.addEventListener('click',function(){goLoginPrefill(prefillEm||data.email||'')});
  }
  function goLoginPrefill(em){
    close();
    var f=document.getElementById('f-login');
    if(f){
      var i=document.getElementById('li-email');if(i&&em){i.value=em;var w=i.closest('.af');if(w)w.classList.remove('bad')}
      var p=document.getElementById('li-pw');if(p)p.focus();
      return;
    }
    location.href=(web?'login':'login.html')+(em?'?prefill='+encodeURIComponent(em):'');
  }
  function busy(b,on,label){b.disabled=on;if(label)b.textContent=label}

  function field(id,label,type,extra){return '<div class="af"><label for="'+id+'">'+label+'</label><input id="'+id+'" type="'+type+'" placeholder=" " '+(extra||'')+'></div>'}
  function build(){
    el=document.createElement('div');el.className='su';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby','su-h');
    el.innerHTML='<div class="su-load" aria-hidden="true"><i id="su-bar"></i></div><div class="su-card">'+
      '<div class="su-top"><span class="su-logo">'+LOGO+'</span></div><div class="su-chipw" id="su-chipw" hidden></div>'+
      
      '<form class="su-step" data-s="0" novalidate><h2 id="su-h">What is your name?</h2><p class="su-sub">Create your SkillsKnowledge account. It takes less than a minute.</p>'+
        '<div class="su-two">'+field('su-fn','First name','text','autocomplete="given-name" maxlength="40"')+field('su-ln','Last name','text','autocomplete="family-name" maxlength="40"')+'</div><p class="su-msg" id="su-m0" role="alert"></p>'+
        '<div class="su-row"><button class="su-link" type="button" id="su-back0">Back to log in</button><button class="btn btn-solid" type="submit">Next</button></div></form>'+
      '<form class="su-step" data-s="1" hidden novalidate><h2>What is your email?</h2><p class="su-sub">We will send a 6-digit code to this email to check that it is yours. Please use an email you can open right now.</p>'+
        field('su-em','Email','email','autocomplete="email" autocapitalize="off" spellcheck="false"')+'<p class="su-msg" id="su-m1" role="alert"></p>'+
        '<div class="su-row"><button class="su-link" type="button" data-to="0">Back</button><button class="btn btn-solid" type="submit">Next</button></div></form>'+
      '<form class="su-step" data-s="2" hidden novalidate><h2>Create a password</h2><p class="su-sub">At least 8 characters, with a letter and a number.</p>'+
        '<div class="af"><label for="su-pw">Password</label><div class="pwrap"><input id="su-pw" type="password" placeholder=" " autocomplete="new-password"><button class="eye" type="button" aria-label="Show password" data-eye>'+EYE+'</button></div></div>'+
        '<div class="af"><label for="su-pw2">Confirm password</label><div class="pwrap"><input id="su-pw2" type="password" placeholder=" " autocomplete="new-password"></div></div><p class="su-msg" id="su-m2" role="alert"></p>'+
        '<div class="su-row"><button class="su-link" type="button" data-to="1">Back</button><button class="btn btn-solid" type="submit">Next</button></div></form>'+
      '<form class="su-step" data-s="3" hidden novalidate><h2>Check your email</h2><p class="su-sub" id="su-sent"></p>'+
        '<div class="af su-code"><label for="su-code">Code</label><input id="su-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder=" "></div><p class="su-msg" id="su-m3" role="alert"></p>'+
        '<div class="su-row"><button class="su-link" type="button" id="su-resend">Send a new code</button><button class="btn btn-solid" type="submit">Verify</button></div></form>'+
      '<form class="su-step" data-s="4" hidden novalidate><h2>Choose a username</h2><p class="su-sub">Use 6 to 20 letters, numbers, dots or underscores. Cannot start with a number.</p>'+
        '<div class="af su-at"><label for="su-un">Username</label><b>@</b><input id="su-un" type="text" maxlength="20" placeholder=" " autocomplete="off" autocapitalize="off" spellcheck="false"></div><p class="su-msg" id="su-m4" role="status"></p>'+
        '<label class="chk su-terms"><input type="checkbox" id="su-terms"><span>I agree to the <a href="terms.html#terms" target="_blank" rel="noopener">Terms</a> and <a href="terms.html#privacy" target="_blank" rel="noopener">Privacy Policy</a></span></label>'+
        '<div class="su-row"><span></span><button class="btn btn-solid" type="submit" id="su-go4" disabled>Finish</button></div></form>'+
      '<div class="su-step su-done" data-s="5" hidden><svg class="su-tick" viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="46"/><path d="M28 50l14 14 27-30"/></svg><h2>Account created</h2><p class="su-sub">Now log in with your details.</p></div>'+
    '</div>';
    document.body.appendChild(el);document.body.style.overflow='hidden';
    $('#su-back0').addEventListener('click',close);
    [].forEach.call(el.querySelectorAll('[data-to]'),function(b){b.addEventListener('click',function(){show(+b.dataset.to)})});
    $('[data-eye]').addEventListener('click',function(){var i=$('#su-pw'),s=i.type==='password';i.type=s?'text':'password';$('#su-pw2').type=i.type;this.setAttribute('aria-label',s?'Hide password':'Show password')});
    el.addEventListener('submit',function(e){e.preventDefault();var n=+e.target.dataset.s;[stepName,stepEmail,stepPassword,verify,finish][n]()});
    $('#su-resend').addEventListener('click',resend);
    $('#su-code').addEventListener('input',function(){this.value=this.value.replace(/\D/g,'')});
    $('#su-un').addEventListener('input',nameInput);
    $('#su-terms').addEventListener('change',gate);
  }
  function gate(){var go=$('#su-go4');if(go)go.disabled=!(freeName&&$('#su-terms').checked)}
  function show(n){
    step=n;[].forEach.call(el.querySelectorAll('.su-step'),function(s){s.hidden=+s.dataset.s!==n});
    var bar=$('#su-bar');if(bar)bar.style.width=social?(n===2?'50%':'90%'):Math.min(100,Math.round((n+1)/6*100))+'%';
    var f=el.querySelector('.su-step:not([hidden]) input');if(f)setTimeout(function(){f.focus()},40);
  }
  function close(){if(!el)return;clearInterval(coolT);var gone=el;gone.classList.add('out');setTimeout(function(){gone.remove()},220);el=null;social=null;document.body.style.overflow='';
    if(location.hash==='#signup')history.replaceState(null,'',location.pathname+location.search)}

  function stepName(){
    var f=$('#su-fn').value.trim().replace(/\s+/g,' '),l=$('#su-ln').value.trim().replace(/\s+/g,' ');
    if(f.length<2){say('su-m0','Enter your first name.','bad');return}
    if(l.length<1){say('su-m0','Enter your last name.','bad');return}
    data.first=f;data.last=l;say('su-m0','');show(1);
  }
  function checkReg(opts){
    if(!ready)return Promise.resolve({registered:false});
    return api('/rest/v1/rpc/check_signup_registered',opts).then(function(r){return r||{registered:false}},function(){return {registered:false}});
  }
  function stepEmail(){
    var v=$('#su-em').value.trim().toLowerCase(),b=$('#su-em').closest('form').querySelector('.btn');
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)){say('su-m1','Enter a real email address, like name@example.com.','bad');return}
    busy(b,true,'Checking…');say('su-m1','');
    checkReg({p_email:v}).then(function(r){
      busy(b,false,'Next');
      if(r&&r.registered){sayDup('su-m1',v);return}
      data.email=v;say('su-m1','');show(2);
    },function(){busy(b,false,'Next');data.email=v;say('su-m1','');show(2)});
  }
  function stepPassword(){
    var p=$('#su-pw').value,b=$('#su-pw').closest('form').querySelector('.btn');
    if(p.length<8||!/[a-z]/i.test(p)||!/[0-9]/.test(p)){say('su-m2','Use at least 8 characters with a letter and a number.','bad');return}
    if(p!==$('#su-pw2').value){say('su-m2','The two passwords are not the same.','bad');return}
    if(social){
      busy(b,true,'Saving…');say('su-m2','');
      api('/auth/v1/user',{password:p,data:{pw_changed_at:new Date().toISOString()}},social.tok,'PUT').then(function(){
        return api('/rest/v1/rpc/onboard_pw_done',{},social.tok)}).then(function(){
        busy(b,false,'Next');if(social.st.has_username){socialFinish()}else show(4)},function(er){busy(b,false,'Next');say('su-m2',er.message,'bad')});
      return;
    }
    if(!ready){say('su-m2','The database is not connected yet, so accounts cannot be created.','bad');return}
    busy(b,true,'Sending code…');say('su-m2','');
    checkReg({p_email:data.email}).then(function(r){
      if(r&&r.registered){busy(b,false,'Next');sayDup('su-m2',data.email);return null}
      return api('/auth/v1/signup',{email:data.email,password:p,data:{full_name:data.first+' '+data.last,ref:refFromUrl()}});
    }).then(function(j){
      if(j===null)return;
      busy(b,false,'Next');
      if(j&&j.user&&Array.isArray(j.user.identities)&&j.user.identities.length===0){sayDup('su-m2',data.email);return}
      if(j&&j.access_token){saveSession(j);data.uid=j.user&&j.user.id;data.token=j.access_token;show(4);return}
      toCode();
    },function(er){busy(b,false,'Next');
      if(er.message==='exists'){sayDup('su-m2',data.email);return}
      say('su-m2',er.message,'bad')});
  }
  function toCode(){
    $('#su-sent').textContent='We sent a 6-digit code to '+data.email+'. Open your email, copy the code and type it here. It may take a minute. Check Spam if you do not see it.';
    say('su-m3','');startCool();show(3);
  }
  function startCool(){
    cool=60;clearInterval(coolT);var b=$('#su-resend');b.disabled=true;
    coolT=setInterval(function(){cool--;if(!el){clearInterval(coolT);return}
      if(cool<=0){clearInterval(coolT);b.disabled=false;b.textContent='Send a new code'}else b.textContent='Send a new code ('+cool+')'},1000);
    b.textContent='Send a new code (60)';
  }
  function resend(){
    api('/auth/v1/resend',{type:'signup',email:data.email}).then(function(){say('su-m3','A new code is on its way.','ok');startCool()},function(er){say('su-m3',er.message,'bad')});
  }
  function verify(){
    var c=$('#su-code').value.trim(),b=$('#su-code').closest('form').querySelector('.btn');
    if(c.length<6){say('su-m3','Type the code from your email.','bad');return}
    busy(b,true,'Checking…');
    api('/auth/v1/verify',{type:'signup',email:data.email,token:c}).then(function(j){
      busy(b,false,'Verify');
      if(!j||!j.access_token){say('su-m3','Could not verify. Try again.','bad');return}
      saveSession(j);data.uid=j.user&&j.user.id;data.token=j.access_token;show(4);
    },function(er){busy(b,false,'Verify');say('su-m3',er.message,'bad')});
  }
  function nameInput(){
    var i=$('#su-un'),raw=String(i.value||''),n=raw.toLowerCase();if(n!==i.value&&!/\s/.test(raw)&&/^[a-z0-9_.]+$/i.test(raw))i.value=n;
    freeName='';gate();clearTimeout(nameT);
    if(!n){say('su-m4','');return}
    if(/[^a-z0-9_.]/.test(n)){say('su-m4','Only letters, numbers, periods (.) and underscores (_) are allowed — no emojis, spaces or symbols.','bad');return}
    if(/^[0-9]/.test(n)){say('su-m4','Username cannot start with a number.','bad');return}
    if(n.length<6||n.length>20){say('su-m4','Username must be 6 to 20 characters long.','bad');return}
    if(RESERVED.indexOf(n)>-1){say('su-m4','That username is reserved.','bad');return}
    say('su-m4','Checking…');
    nameT=setTimeout(function(){checkReg({p_username:n}).then(function(r){
      if(i.value.toLowerCase()!==n)return;
      if(r&&r.registered){freeName='';gate();say('su-m4','That username is already taken.','bad');return}
      return api('/rest/v1/rpc/username_free',{name:n},data.token).then(function(f){
        if(i.value.toLowerCase()!==n)return;
        if(f){freeName=n;gate();say('su-m4','@'+n+' is available.','ok')}else say('su-m4','That username is already taken.','bad');
      });
    },function(){say('su-m4','Could not check right now. Try again.','bad')})},350);
  }
  /* back to the log in screen: the new member signs in once, then the home page greets them */
  function toLogin(){
    var em=data.email;close();
    var f=document.getElementById('f-login');if(!f)return;
    var a=f.querySelector('.aalert');if(a){a.textContent='Account created. Log in with your email or username to continue.';a.className='aalert ok';a.hidden=false}
    var i=document.getElementById('li-email');if(i){i.value=em;var w=i.closest('.af');if(w)w.classList.remove('bad')}
    var p=document.getElementById('li-pw');if(p)p.focus();
  }
  function finish(){
    if(social){socialFinish();return}
    if(!freeName||!$('#su-terms').checked){say('su-m4','Pick an available username and accept the Terms and Privacy Policy.','bad');return}
    var go=$('#su-go4');busy(go,true,'Saving…');
    api('/rest/v1/profiles?id=eq.'+encodeURIComponent(data.uid),{username:freeName,display_name:(data.first+' '+data.last).slice(0,60),updated_at:new Date().toISOString()},data.token,'PATCH').then(function(){
      var rc=refFromUrl();
      return rc?api('/rest/v1/rpc/claim_reference',{p_code:rc},data.token).then(function(){},function(){}):null;
    }).then(function(){return api('/rest/v1/rpc/onboard_pw_done',{},data.token).then(function(){return api('/rest/v1/rpc/mark_email_verified',{},data.token)}).then(function(){},function(){})}).then(function(){
      try{localStorage.removeItem('sk_ref');localStorage.removeItem('sk_sess');localStorage.setItem('sk_welcome',JSON.stringify({name:data.first,t:Date.now()}))}catch(e){}
      api('/auth/v1/logout',null,data.token).catch(function(){});
      show(5);setTimeout(toLogin,1300)},function(er){busy(go,false,'Finish');
      say('su-m4',er.status===409||er.code==='23505'?'That username is already taken.':er.message,'bad')});
  }

  /* ---- Google / Microsoft first sign-in: starts at the password step, no code ---- */
  var GI='<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 010-9.4l-7.9-6.1a24 24 0 000 21.6l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 12-2.1 16-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
  var MI='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#F25022" d="M2 2h9.5v9.5H2z"/><path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z"/><path fill="#00A4EF" d="M2 12.5h9.5V22H2z"/><path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z"/></svg>';
  var EI='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 8l9 6 9-6"/></svg>';
  window.SK_ICONS={google:GI,azure:MI,email:EI};
  function chip(){
    var w=$('#su-chipw');if(!w||!social)return;
    var src=social.st.email_source,ic=src==='google'?GI:src==='azure'?MI:EI;
    w.hidden=false;
    w.innerHTML='<div class="su-chip"><span class="su-chip-ic">'+ic+'</span><span class="su-chip-em">'+esc(social.st.email)+'</span><button type="button" class="su-chip-ch" id="su-chip-ch">change</button></div>';
    $('#su-chip-ch').addEventListener('click',chipEdit);
  }
  function chipEdit(){
    var w=$('#su-chipw');
    w.innerHTML='<form class="su-chip su-chip-ed" novalidate><input id="su-chip-in" type="email" autocomplete="email" autocapitalize="off" spellcheck="false" value="'+esc(social.st.email)+'" aria-label="Email"><button type="submit" class="su-chip-ch" id="su-chip-ok">save</button><button type="button" class="su-chip-ch su-chip-x" id="su-chip-no">cancel</button></form><p class="su-msg" id="su-mc" role="alert"></p>';
    var i=$('#su-chip-in');i.focus();i.select();
    $('#su-chip-no').addEventListener('click',chip);
    w.querySelector('form').addEventListener('submit',function(e){
      e.preventDefault();e.stopPropagation();
      var v=i.value.trim().toLowerCase(),b=$('#su-chip-ok');
      if(v===social.st.email.toLowerCase()){chip();return}
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)){say('su-mc','Enter a real email address.','bad');return}
      b.disabled=true;say('su-mc','Checking…');
      api('/rest/v1/rpc/onboard_change_email',{p_email:v},social.tok).then(function(){
        social.st.email=v;social.st.email_source='manual';chip();
      },function(er){b.disabled=false;say('su-mc',/already/i.test(er.message)?'That email already has an account.':er.message,'bad')});
    });
  }
  function socialFinish(){
    var go=$('#su-go4'),nm=(social.st.name||'').slice(0,60);
    if(!social.st.has_username&&(!freeName||!$('#su-terms').checked)){say('su-m4','Pick an available username and accept the Terms and Privacy Policy.','bad');return}
    if(go)busy(go,true,'Saving…');
    var body={updated_at:new Date().toISOString()};if(freeName)body.username=freeName;if(nm&&!social.st.has_username)body.display_name=nm;
    api('/rest/v1/profiles?id=eq.'+encodeURIComponent(social.st.id),body,social.tok,'PATCH').then(function(){
      var rc=refFromUrl();return rc?api('/rest/v1/rpc/claim_reference',{p_code:rc},social.tok).then(function(){},function(){}):null;
    }).then(function(){return api('/rest/v1/rpc/onboard_finish',{},social.tok).then(function(){},function(){})}).then(function(){
      try{
        localStorage.removeItem('sk_ref');sessionStorage.removeItem('sk_pend');
        localStorage.setItem('sk_sess',JSON.stringify(social.sess));
        localStorage.setItem('sk_welcome',JSON.stringify({name:(nm||'').split(' ')[0],t:Date.now(),social:true}));
      }catch(e){}
      home();
    },function(er){if(go)busy(go,false,'Finish');say('su-m4',er.status===409||er.code==='23505'?'That username is already taken.':er.message,'bad')});
  }
  window.skSignupSocial=function(st,sess){
    if(el)return;
    social={st:st,sess:sess,tok:sess.access};
    if(!st.name)st.name='';
    build();
    var back=el.querySelector('.su-step[data-s="2"] [data-to]');if(back)back.remove();
    var h=el.querySelector('.su-step[data-s="2"] .su-sub');if(h)h.textContent='You joined with '+(st.email_source==='google'?'Google':st.email_source==='azure'?'Microsoft':'your email')+'. Now make an SK password. You will type it each time you log in with Google or Microsoft. No code is needed.';
    var t=el.querySelector('.su-step[data-s="4"] .su-sub');
    chip();show(2);
    if(st.has_username){var un=el.querySelector('.su-step[data-s="4"]');if(un)un.remove()}
  };
  function refFromUrl(){var m=location.search.match(/[?&]ref=([A-Za-z0-9-]{3,14})/),v=m?m[1].toUpperCase():'';try{if(v)localStorage.setItem('sk_ref',v);else v=localStorage.getItem('sk_ref')||''}catch(e){}return v}
  function start(e){
    if(e)e.preventDefault();
    if(el)return;
    build();
    if(!ready){$('.su-card form[data-s="0"] .su-sub').textContent='The database is not connected yet, so accounts cannot be created.'}
    show(0);refFromUrl();
  }
  openers.forEach(function(a){a.addEventListener('click',start)});
  if(/[?&]ref=/.test(location.search))start();
  if(location.hash==='#signup')start();
})();
