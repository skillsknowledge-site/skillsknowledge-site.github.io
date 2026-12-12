/* Points page: shows the reference code, how many people joined, and the balance.
   Every number comes from the server (Supabase). Nothing here can add points. */
(function(){
  var C=window.SK_CFG||{},url=(C.url||'').replace(/\/+$/,''),root=document.getElementById('pts');
  if(!root)return;
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function sess(){try{return JSON.parse(localStorage.getItem('sk_sess')||'null')}catch(e){return null}}
  function call(path,body,tok){return fetch(url+path,{method:'POST',headers:{apikey:C.anon,Authorization:'Bearer '+tok,'Content-Type':'application/json'},body:JSON.stringify(body||{})}).then(function(r){return r.text().then(function(t){var j=null;try{j=t?JSON.parse(t):null}catch(e){}if(!r.ok)throw new Error((j&&(j.message||j.msg))||'failed');return j})})}
  function token(){var s=sess();if(!s)return Promise.resolve('');if(Date.now()<s.exp-30000)return Promise.resolve(s.access);
    return fetch(url+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:C.anon,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:s.refresh})}).then(function(r){return r.ok?r.json():null}).then(function(j){
      if(!j)return '';s.access=j.access_token;s.refresh=j.refresh_token||s.refresh;s.exp=Date.now()+(j.expires_in||3600)*1000;try{localStorage.setItem('sk_sess',JSON.stringify(s))}catch(e){}return s.access},function(){return ''})}
  function left(ms){var s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+'h ':'')+(h||m?m+'m ':'')+x+'s'}
  function day(d){try{return new Date(d).toLocaleDateString(undefined,{day:'numeric',month:'short'})}catch(e){return ''}}
  var S=null,tick=0,tok='';

  function shell(inner){root.innerHTML='<div class="pt"><a class="pt-back" href="account">&larr; Profile and settings</a><h1>Points</h1>'+inner+'</div>';var o=root.querySelector('.pb-orb');if(o&&window.SK_ORB)window.SK_ORB(o,S&&S.verify?{still:true,acc:[235,72,72],hi:[255,170,170]}:{speed:.2,hover:true,acc:[52,211,161],hi:[170,255,228]})}
  function say(t){var m=document.getElementById('pt-msg');if(m){m.textContent=t||'';m.hidden=!t}}

  var H=null;
  function histList(){
    var rows=Array.isArray(H)?H:null;
    if(!rows)rows=S.referrals.filter(function(r){return r.status==='approved'}).map(function(r){return {at:r.created_at,kind:'earn',points:1,note:'Reference approved: '+r.who}});
    return rows.length?'<ul class="pt-hl">'+rows.slice(0,40).map(function(h){var plus=h.kind==='earn';
      return '<li><i class="'+(plus?'up':'dn')+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(plus?'M12 18V6M7 11l5-5 5 5':'M12 6v12M7 13l5 5 5-5')+'"/></svg></i><span><b>'+esc(h.note||(plus?'Points added':'Points used'))+'</b><em>'+day(h.at)+'</em></span><strong class="'+(plus?'up':'dn')+'">'+(plus?'+':'&minus;')+h.points+'</strong></li>'}).join('')+'</ul>':'<p class="pt-none">No points activity yet. Points you earn or use will appear here.</p>';
  }
  function render(){
    clearInterval(tick);
    var worth=S.balance*S.usd_per_point*S.usd_to_pkr,one=S.usd_per_point*S.usd_to_pkr,M=function(n){return window.SKM?SKM.fmt(n):''};
    var ico=function(d){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>'};
    var lock=!!S.verify,eligible=(S.level||0)>=10,top='<div class="pt-bal card'+(lock?' lock':'')+'" id="pt-bal"'+(lock?' aria-disabled="true"':'')+'><a class="pb-why" href="terms.html#why-withdraw">Why we offer you to use points as withdraw money?</a><canvas class="pb-orb" aria-hidden="true"></canvas><div class="pb-pane pb-main"><div class="pb-h"><span class="pb-ic">'+ico('<rect x="3" y="6" width="18" height="13" rx="3.5"/><path d="M3 10h18M16.5 14.5h.01"/>')+'</span><div><b>Points wallet</b><small>Level '+(S.level||0)+'</small></div>'+
      '<button type="button" class="pb-hb" id="pb-hist" aria-controls="pb-hpane" aria-label="History" title="History">'+ico('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>')+'</button></div>'+
      '<span class="pb-l">Your points</span><b class="pb-n">'+S.balance+'</b>'+
      '<p class="pb-p">Worth <b>'+M(worth)+'</b> &middot; 1 point = '+M(one)+'</p>'+
      '<p class="pb-ex">'+(S.lots.length?S.lots.map(function(l){return l.left_pts+' point'+(l.left_pts>1?'s':'')+' &middot; use before '+day(l.expires_at)}).join(' &nbsp;|&nbsp; '):'No points to use yet')+'</p>'+
      '<div class="pb-act"><button type="button" class="pb-a" id="pb-wd"><i>'+ico('<path d="M12 5v10M7.5 10.5L12 15l4.5-4.5M5 19h14"/>')+'</i><span>Withdraw</span></button>'+
      '<a class="pb-a" href="checkout.html"><i>'+ico('<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M3 10h18"/>')+'</i><span>Use points</span></a>'+
      (S.code&&!S.blocked&&S.unlocked?'<button type="button" class="pb-a" id="pb-share"><i>'+ico('<path d="M7 17L17 7M9 7h8v8"/>')+'</i><span>Share</span></button>':'')+'</div>'+
      '</div>'+
      '<div class="pb-pane pb-hp" id="pb-hpane" aria-hidden="true"><div class="pb-h"><button type="button" class="pb-back" id="pb-back" aria-label="Back to points">'+ico('<path d="M15 6l-6 6 6 6"/>')+'</button><div><b>History</b><small>Points you earned and used</small></div></div>'+histList()+'</div>'+
      '<div class="pb-pane pb-wp" id="pb-wpane" aria-hidden="true"><div class="pb-h"><button type="button" class="pb-back" id="pb-wback" aria-label="Back to points">'+ico('<path d="M15 6l-6 6 6 6"/>')+'</button><div><b>Withdraw</b><small>Turn your points into money</small></div></div>'+
      '<ol class="pb-wl"><li>Yes, you can withdraw your points into your wallet or bank account and use them as money. If you are eligible, you can withdraw without tax, or invest them. It is completely free and safe, and it can\'t be demanded back from us.</li><li>Use or withdraw your points before they expire.</li></ol>'+
      '<p class="pb-werr" id="pb-werr" role="alert" aria-live="polite"></p><button type="button" class="pb-wbtn" id="pb-wgo">Withdraw</button><a class="pb-how" href="terms.html#eligible">How to Eligible?</a></div></div>';
    var L=S.limit,lv='';
    if(S.blocked){
      var bk=S.blocked,msg,dimmed=top+'<section class="card pt-way"><h2><span>1</span> Share your reference code</h2><p>Points are not available on this account right now.</p></section>';

      if(bk.kind==='temp')msg="You can't use Points features right now. Code:"+esc(bk.code);
      else if(bk.kind==='policy')msg=esc(bk.reason||"You can't use Points features right now.");
      else if(bk.kind==='ban')msg='Your Points access was removed for good and your account was terminated. Code:'+esc(bk.code)+(bk.reason?'<br><small>'+esc(bk.reason)+'</small>':'');
      else msg='You are blocked to use this feature Code:'+esc(bk.code)+(bk.until?'<br><small>The block was lifted. You can use Points again on '+day(bk.until)+'.</small>':'');
      shell('<section class="card pt-block" role="alert"><div class="pt-blk-row"><p class="pt-blk-msg">'+msg+'</p><button class="btn btn-solid btn-sm" type="button" id="pt-ap">Appeal</button></div>'+
        '<form class="pt-apf" id="pt-apf" hidden novalidate><label>Why should this be reviewed?<textarea id="pt-apm" rows="5" maxlength="1000" placeholder="Explain what happened (at least 5 characters)"></textarea></label><p class="pt-apst" id="pt-aps" role="status"></p><button class="btn btn-solid btn-sm" type="submit" id="pt-apg">Send appeal</button></form></section><div class="pt-dim" aria-hidden="true">'+dimmed+'</div>');
      var apb=document.getElementById('pt-ap'),apf=document.getElementById('pt-apf'),aps=document.getElementById('pt-aps');
      apb.onclick=function(){apf.hidden=!apf.hidden;if(!apf.hidden)document.getElementById('pt-apm').focus()};
      apf.onsubmit=function(e){e.preventDefault();var m=document.getElementById('pt-apm').value.trim(),g=document.getElementById('pt-apg');
        if(m.length<5){aps.textContent='Please write a few words.';aps.className='pt-apst bad';return}
        g.disabled=true;aps.textContent='Sending…';aps.className='pt-apst';
        call('/rest/v1/rpc/submit_appeal2',{p_kind:'points',p_identifier:'',p_message:m},tok).then(function(r){apf.innerHTML=r==='wait'?'<p class="pt-apst bad">You already sent an appeal. Please wait 24 hours before sending another one.</p>':'<p class="pt-apst ok">Appeal sent. We will reply within 2 to 3 days.</p>'},function(){g.disabled=false;aps.textContent='Could not send. Please try again.';aps.className='pt-apst bad'})};
      return}
    if(S.verify){
      var V=S.verify;
      shell(top+'<section class="card pt-lock"><h2>Verify your account</h2><p>To use Points, your account must have a confirmed email and a verified phone number.</p>'+
        '<ul class="pt-chk"><li class="'+(V.email?'ok':'')+'"><b>Email</b> '+(V.email?'confirmed':'not confirmed yet. Confirm it from the link or code we sent, or send an appeal for an unverified email.')+'</li>'+
        '<li class="'+(V.phone?'wait':'')+'"><b>Phone number</b> '+(V.phone?'saved. <a href="account">Ask us to verify it from your profile</a>. Points open as soon as it is verified.':'not added. <a href="account">Add your phone number in your profile</a>.')+'</li></ul></section>');return}
    if(!S.unlocked){
      shell(top+'<section class="card pt-lock"><h2>Points open soon</h2><p>To keep the system fair, points open a short time after you create your account. Please come back when the time below is over.</p><div class="pt-clock" id="pt-lock">'+left(S.secs_left*1000)+'</div></section>');
      var end=Date.now()+S.secs_left*1000;tick=setInterval(function(){var l=end-Date.now();if(l<=0){load();return}document.getElementById('pt-lock').textContent=left(l)},1000);return}
    var c=S.code,pct=0,people='';
    if(c){pct=c.max?Math.min(100,Math.round(c.used/c.max*100)):0;
      people=S.referrals.filter(function(r){return r.current_code}).map(function(r){return '<li><span>'+esc(r.who)+'</span><em class="'+r.status+'">'+(r.status==='approved'?'Approved, 1 point added':'Waiting for approval')+'</em></li>'}).join('')}
    var way1='<section class="card pt-way"><h2><span>1</span> Share your reference code</h2>'+
      '<h3>Step 1: Copy your link and share it</h3>'+
      '<p>Thank you for being part of SkillsKnowledge. Every member has a personal reference link, made with their own reference code. Please copy your link and share it kindly with someone you know and trust, such as a friend, a classmate or a family member, who may enjoy our work. We would be very glad to welcome them.</p>'+
      '<p>When that person opens your link and creates an account (your code is filled in for them automatically), you will be told, and after they approve it you receive <b>1 point</b>.</p>'+
      (c?'<div class="pt-code"><code id="pt-c">'+esc(c.code)+'</code><div><button class="btn btn-solid btn-sm" type="button" id="pt-link">Copy link</button></div></div>'+
        '<div class="pt-meter"><div class="pt-prog"><div class="pt-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'" aria-label="'+c.used+' of '+c.max+' people joined"><i style="width:'+pct+'%"></i></div><em class="pt-pct">'+pct+'%</em><b>'+c.used+' of '+c.max+' people joined</b></div><span>This code ends in <b id="pt-left"></b></span></div>'+
        (people?'<ul class="pt-list">'+people+'</ul>':'<p class="pt-none">Nobody has joined with this code yet.</p>'):
        '<div class="pt-code none"><p>'+(S.referrals.length?'Your last code has ended. You can make a fresh one.':'You have not made a code yet. Press the button to start earning points.')+'</p><button class="btn btn-solid btn-sm" type="button" id="pt-gen">'+(S.referrals.length?'Generate new code':'Activate my points')+'</button></div>')+
      (L?'<p class="pt-warn bad" role="alert">You reached your limit. You cannot make more codes until '+day(L.resets_at)+'. If you try to make a code before that day, your Points will be blocked.</p>':'')+
      '<h3>Step 2: How the code works</h3>'+
      '<ul class="pt-rules"><li>One code can be used by <b>3 people</b> only (1 code = 3 people = 3 points = '+(window.SKM?SKM.fmt(S.usd_per_point*S.usd_to_pkr*3):'')+').</li>'+
      '<li>A code lasts <b>24 hours</b>, counted from the moment you activate it. When the time is over you can generate a new code, and it follows the same rules.</li>'+
      '<li>Each point you earn can be used for <b>'+(S.life_days||7)+' days</b>. After that it expires, so please use your points before then.</li>'+
      '<li>Points are added only after the new member presses <b>Approve Reference</b>. Everything is counted and stored securely on our server, and nobody can change it by hand.</li></ul></section>';
    var K=function(n){return window.SKM?SKM.fmt(n):n},way2='<section class="card pt-way soon"><h2><span>2</span> Another way to earn</h2><p>Every paid order gives you points: <b>'+S.per_k+' points for each '+K(1000)+' you spend</b> (under '+K(1000)+' = '+S.per_k+' points, '+K(2000)+' = '+(S.per_k*2)+', '+K(3000)+' = '+(S.per_k*3)+', and so on). The points arrive after we confirm your payment. Higher levels, reached with more orders, keep your points alive for longer.</p></section>';
    shell(top+'<p class="ac-msg bad" id="pt-msg" role="alert" hidden></p>'+way1+way2);
    var bal=document.getElementById('pt-bal');
    function flip(w){bal.classList.toggle('show-hist',w==='h');bal.classList.toggle('show-wd',w==='w');document.getElementById('pb-hpane').setAttribute('aria-hidden',w==='h'?'false':'true');document.getElementById('pb-wpane').setAttribute('aria-hidden',w==='w'?'false':'true');(document.getElementById(w==='h'?'pb-back':w==='w'?'pb-wback':'pb-hist')||{focus:function(){}}).focus({preventScroll:true});bal.scrollLeft=0}
    document.getElementById('pb-hist').onclick=function(){flip('h')};document.getElementById('pb-back').onclick=function(){flip('')};document.getElementById('pb-wback').onclick=function(){flip('')};
    var wd=document.getElementById('pb-wd'),wer=document.getElementById('pb-werr');wd.onclick=function(){flip('w')};
    document.getElementById('pb-wgo').onclick=function(){wer.className='pb-werr on'+(eligible?' ok':'');wer.textContent=eligible?'Withdrawals are being set up. This button will open very soon.':'You are not eligible'};
    var sh=document.getElementById('pb-share'),lk=document.getElementById('pt-link');if(sh&&lk)sh.onclick=function(){lk.scrollIntoView({behavior:'smooth',block:'center'});lk.click()};
    var cp=document.getElementById('pt-link');
    if(cp){document.getElementById('pt-link').onclick=function(){var b=document.getElementById('pt-link');copy(new URL('login.html?ref='+encodeURIComponent(c.code),location.href).href,b,'Copy link')};
      var end2=new Date(c.expires_at).getTime();var el=document.getElementById('pt-left');
      var t=function(){var l=end2-Date.now();if(l<=0){load();return}el.textContent=left(l)};t();tick=setInterval(t,1000)}
    var g=document.getElementById('pt-gen');if(g)g.onclick=function(){g.disabled=true;g.textContent='Please wait…';
      call('/rest/v1/rpc/points_generate_code',{},tok).then(function(r){
        if(r&&r.error==='limit'){load();return}
        if(r&&r.error==='blocked'){load();return}
        S=r;render()},function(e){g.disabled=false;g.textContent='Try again';if(/blocked/.test(e.message)){load();return}say(/locked/.test(e.message)?'Points are not open yet.':'Could not make a code. Please try again.')})};
  }
  function copy(text,b,label){var ok=function(){b.textContent='Copied';setTimeout(function(){b.textContent=label},1500)};
    if(navigator.clipboard)navigator.clipboard.writeText(text).then(ok,function(){fallback(text);ok()});else{fallback(text);ok()}}
  function fallback(t){var a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();try{document.execCommand('copy')}catch(e){}a.remove()}
  function load(){token().then(function(t){tok=t;if(!t){location.replace('login.html');return}
    return call('/rest/v1/rpc/points_status',{},t).then(function(r){S=r;return call('/rest/v1/rpc/points_history_list',{},t).then(function(h){H=h},function(){H=null}).then(function(){render()})})}).catch(function(){shell('<p class="ac-msg bad">Points could not be loaded. Please refresh the page. If this keeps happening, the points database may not be set up yet.</p>')})}
  if(!(C.url&&C.anon)){shell('<p class="ac-msg bad">The database is not connected yet.</p>')}else if(!sess()){location.replace('login.html')}else load();
})();
