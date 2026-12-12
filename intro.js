/* To change the video: upload a file called  intro  (for example intro.mkv) and delete the old one.
   Intro video: plays full screen when the page is reloaded, and once right after you log in or sign up.
   The page dims slowly to black (about 3.5 s), the video plays with no controls, then the black lifts again in about 1.2 s.
   Press X to skip it. On a phone, tap the screen 3 times quickly. */
(function(){
  if(window.top!==window)return;                       /* not inside the admin preview */
  var EXT=['mkv','webm','mp4','mov','m4v','ogv'];   /* file types tried, in this order */
  var KEY='sk_had',reload=false,had='0',prev=null;
  try{var n=performance.getEntriesByType('navigation')[0];reload=!!n&&n.type==='reload'}catch(e){}
  try{had=localStorage.getItem('sk_sess')?'1':'0';prev=sessionStorage.getItem(KEY);sessionStorage.setItem(KEY,had)}catch(e){}
  var after=had==='1'&&prev==='0';                      /* was logged out in this tab, now logged in */
  var kind=after?(localStorage.getItem('sk_welcome')?'signup':'signin'):(reload?'reload':'');   /* what just happened */
  if(!kind)return;

  var css=document.createElement('style');
  css.textContent='.sk-intro{position:fixed;left:0;top:0;right:0;bottom:0;width:100vw;height:100vh;height:100dvh;z-index:2147483647;background:#000;opacity:0;pointer-events:none;display:grid;place-items:center;touch-action:manipulation;-webkit-user-select:none;user-select:none;cursor:none;transition:opacity 3.6s cubic-bezier(.4,0,.2,1)}'+
    '.sk-intro.on{opacity:1;pointer-events:auto}.sk-intro.out{transition-duration:1.2s;pointer-events:none}'+
    '.sk-hint{position:absolute;left:0;right:0;bottom:max(18px,env(safe-area-inset-bottom));text-align:center;color:rgba(255,255,255,.6);font:500 13px/1.3 system-ui,sans-serif;opacity:0;transition:opacity .8s;pointer-events:none}.sk-hint.show{opacity:1}'+
    '.sk-intro video{width:100%;height:100%;object-fit:contain;background:#000;opacity:0;transition:opacity .8s ease;pointer-events:none}'+
    '.sk-intro video.show{opacity:1}.sk-intro.out video{transition-duration:.4s;opacity:0}'+
    'html.sk-introing,html.sk-introing body{overflow:hidden!important}';
  document.head.appendChild(css);

  function run(S){
    var ov=document.createElement('div'),v=document.createElement('video'),done=false,started=false,taps=0,tapT=0;
    ov.className='sk-intro';ov.setAttribute('role','presentation');ov.setAttribute('aria-hidden','true');
    /* Put ONE video named  intro  in the site folder (intro.mkv, intro.webm, intro.mp4 ...). The first name that exists is played. */
    var stamp='?v='+Math.floor(Date.now()/3600000),last=null;
    /* a video uploaded in the admin page (Live control > Intro video) wins; otherwise the file named intro in the site folder */
    (S.url?[S.url]:EXT.map(function(x){return 'intro.'+x+stamp})).forEach(function(u){var s=document.createElement('source');s.src=u;v.appendChild(s);last=s});
    v.preload='auto';v.playsInline=true;v.setAttribute('playsinline','');v.controls=false;v.disablePictureInPicture=true;
    v.setAttribute('controlslist','nodownload noplaybackrate noremoteplayback');
    var hint=document.createElement('div');hint.className='sk-hint';var touch=window.matchMedia&&matchMedia('(pointer:coarse)').matches;/* People who have already watched the intro also see how to skip it; new people do not. */
    var seen=false;try{seen=localStorage.getItem('sk_intro_seen')==='1'}catch(e){}
    hint.textContent=touch?('Tap for sound and full screen'+(seen?' · tap 3 times to skip':'')):('Click for sound and full screen'+(seen?' · press X to skip':''));
    ov.appendChild(v);ov.appendChild(hint);document.documentElement.appendChild(ov);   /* on <html>, so nothing on the page can crop it */document.documentElement.classList.add('sk-introing');
    function end(){
      if(done)return;done=true;
      ov.classList.add('out');ov.classList.remove('on');
      try{if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen();else if(document.webkitFullscreenElement&&document.webkitExitFullscreen)document.webkitExitFullscreen()}catch(e){}
      document.removeEventListener('keydown',key,true);
      setTimeout(function(){try{v.pause()}catch(e){}ov.remove();document.documentElement.classList.remove('sk-introing')},1400);
    }
    function key(e){
      if(e.key==='x'||e.key==='X'){e.preventDefault();end();return}
      engage(e);
      /* nothing else works while the video plays (space, arrows, tab...) */
      if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key!=='F5'&&e.key!=='F11'&&e.key!=='F12'&&e.key!=='r'&&e.key!=='R')e.preventDefault();
    }
    document.addEventListener('keydown',key,true);
    /* Browsers only allow sound and real full screen after a click, tap or key press, so the first one does both. */
    var gest=false;
    function engage(e){
      if(!gest){gest=true;hint.classList.remove('show');v.muted=false;
        if(e&&e.key==='F11')return;   /* the browser makes the full screen itself */
        var fs=ov.requestFullscreen||ov.webkitRequestFullscreen;if(fs)try{var r=fs.call(ov);if(r&&r.catch)r.catch(function(){})}catch(e){}}
    }
    ov.addEventListener('pointerdown',function(e){
      e.preventDefault();engage();var t=Date.now();taps=(t-tapT<1300)?taps+1:1;tapT=t;if(taps>=3)end();
    });
    ov.addEventListener('contextmenu',function(e){e.preventDefault()});
    ov.addEventListener('dblclick',function(e){e.preventDefault()});
    v.addEventListener('pause',function(){if(!done&&!v.ended&&started)v.play().catch(function(){})});
    v.addEventListener('ended',end);v.addEventListener('error',function(e){if(e.target===v||e.target===last)end()},true);
    function play(){
      if(done||started)return;started=true;v.classList.add('show');try{localStorage.setItem('sk_intro_seen','1')}catch(e){}
      v.muted=false;var p=v.play();
      if(p&&p.catch)p.catch(function(){v.muted=true;v.play().catch(end)});
    }
    setTimeout(function(){if(done)return;ov.classList.add('on')},1500);          /* 1.5 s after the page shows, the black starts to come in */
    var covered=false;function cover(){if(covered)return;covered=true;if(!done){if(!gest){hint.classList.add('show');setTimeout(function(){hint.classList.remove('show')},9000)}play()}}
    ov.addEventListener('transitionend',function(e){if(e.target===ov&&ov.classList.contains('on'))cover()});
    setTimeout(cover,1500+3800);                                                 /* safety: start even if the transition event is missed */
  }
  /* settings from the admin page (Live control > Intro video). Without them: play on reload, sign-in and sign-up. */
  function settings(){
    var base={on:true,reload:true,signin:true,signup:true,url:''},L=window.SK_LIVE_READY;
    if(!L||!L.then)return Promise.resolve(base);
    return Promise.race([L,new Promise(function(r){setTimeout(function(){r(null)},2000)})]).then(function(d){return Object.assign(base,(d&&d.intro)||{})},function(){return base});
  }
  function go(){settings().then(function(S){if(S.on===false||S[kind]===false)return;run(S)})}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
})();
