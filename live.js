/* Live control. Reads the settings saved in the admin page (Supabase) and applies them to this page.
   - Cached for 1 minute, so a change reaches visitors within about a minute.
   - It is read once when a page opens. Nobody already on a page sees a change until they reload.
   - Holds only show/hide choices, colours and the extra CSS / JS / HTML the owner wrote. No secrets. */
(function(){
  var PAGE=(location.pathname.split('/').pop()||'index.html').replace(/\.html$/,'')||'index';if(PAGE==='')PAGE='index';
  var KEY='sk_live_v1',TTL=60000,done=false,res;
  window.SK_LIVE_READY=new Promise(function(r){res=r});
  function ours(list){return (list||[]).filter(function(x){return !x.page||x.page==='*'||x.page===PAGE})}
  function hexA(h,a){var m=/^#?([0-9a-f]{6})$/i.exec(h||'');if(!m)return 'rgba(155,92,255,'+a+')';var n=parseInt(m[1],16);return 'rgba('+(n>>16)+','+((n>>8)&255)+','+(n&255)+','+a+')'}
  function css(d){
    var o='';
    ours(d.hide).forEach(function(h){if(h&&h.sel&&!h.show)o+=h.sel+'{display:none!important}\n'});
    var b=d.blobs;
    if(b&&b.list&&b.list.length&&document.querySelector('.bgfx')){
      o+='.bgfx .a{background:'+b.list.map(function(x){var s=+x.s||380;return 'radial-gradient('+s+'px '+Math.round(s*.86)+'px at '+(+x.x||50)+'% '+(+x.y||200)+'px,'+hexA(x.c,Math.max(0,Math.min(1,(+x.b||0)/100)))+',transparent 70%)'}).join(',')+'!important}\n.bgfx .b{background:none!important}\n';
    }
    var c=d.css||{};if(c.all)o+=c.all+'\n';if(c.pages&&c.pages[PAGE])o+=c.pages[PAGE]+'\n';
    return o;
  }
  function patch(d){
    ours(d.patch).forEach(function(p){
      if(!p||!p.sel)return;var els;try{els=document.querySelectorAll(p.sel)}catch(e){return}
      [].forEach.call(els,function(el){
        if(p.mode==='remove')el.remove();else if(p.mode==='text')el.textContent=p.value||'';else if(p.mode==='html')el.innerHTML=p.value||'';else if(p.mode==='before')el.insertAdjacentHTML('beforebegin',p.value||'');else if(p.mode==='after')el.insertAdjacentHTML('afterend',p.value||'');
      });
    });
  }
  function runjs(d){
    var j=d.js||{},code=(j.all||'')+'\n'+((j.pages&&j.pages[PAGE])||'');
    if(code.trim()){try{var s=document.createElement('script');s.textContent=code;document.body.appendChild(s)}catch(e){}}
  }
  function apply(d){
    if(done||!d)return;done=true;window.SK_LIVE=d;
    var st=document.getElementById('sk-live')||document.createElement('style');st.id='sk-live';st.textContent=css(d);document.head.appendChild(st);
    var go=function(){patch(d);runjs(d);setTimeout(function(){patch(d)},1200)};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
    res(d);
  }
  var cached=null;try{cached=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
  var fresh=cached&&cached.t&&Date.now()-cached.t<TTL;
  if(fresh){apply(cached.d);return}
  var C=window.SK_CFG;
  if(!C||!C.url||!C.anon){if(cached)apply(cached.d);else res(null);return}
  /* until the new copy arrives, an older copy (if any) is used so the page does not jump */
  var timer=setTimeout(function(){if(cached)apply(cached.d);else res(null)},1500);
  fetch(C.url.replace(/\/+$/,'')+'/rest/v1/rpc/site_live_get',{method:'POST',headers:{apikey:C.anon,Authorization:'Bearer '+C.anon,'Content-Type':'application/json'},body:'{}'})
    .then(function(r){return r.ok?r.json():null})
    .then(function(d){clearTimeout(timer);if(d&&typeof d==='object'){try{localStorage.setItem(KEY,JSON.stringify({t:Date.now(),d:d}))}catch(e){}if(done){/* an older copy was already used: the new one applies on the next page */}else apply(d)}else if(!done){if(cached)apply(cached.d);else res(null)}})
    .catch(function(){clearTimeout(timer);if(!done){if(cached)apply(cached.d);else res(null)}});
})();
