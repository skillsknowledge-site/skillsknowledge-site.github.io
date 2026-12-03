/* SK Apps store page: reads the published apps from Supabase and lets people search, open details and download. */
(function(){
  var C=window.SK_CFG||{},LIST=[],cat='All',q='';
  var $=function(s,r){return (r||document).querySelector(s)};
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function api(fn,body){
    if(!C.url)return Promise.reject(new Error('config'));
    return fetch(C.url.replace(/\/+$/,'')+'/rest/v1/rpc/'+fn,{method:'POST',headers:{apikey:C.anon,Authorization:'Bearer '+C.anon,'Content-Type':'application/json'},body:JSON.stringify(body||{})})
      .then(function(r){return r.text().then(function(t){var j=null;try{j=t?JSON.parse(t):null}catch(e){}if(!r.ok)throw new Error((j&&j.message)||'failed');return j})});
  }
  function icon(a){return '<span class="st-ic">'+(a.icon?'<img src="'+esc(a.icon)+'" alt="" loading="lazy">':esc((a.name||'?').charAt(0).toUpperCase()))+'</span>'}
  function matches(a){
    if(cat!=='All'&&a.category!==cat)return false;
    if(!q)return true;
    return (a.name+' '+a.tagline+' '+a.category+' '+a.description).toLowerCase().indexOf(q)>-1;
  }
  function drawCats(){
    var cs=['All'];LIST.forEach(function(a){if(a.category&&cs.indexOf(a.category)<0)cs.push(a.category)});
    $('#st-cats').innerHTML=cs.length>2?cs.map(function(c){return '<button type="button" class="st-cat'+(c===cat?' on':'')+'" data-c="'+esc(c)+'">'+esc(c)+'</button>'}).join(''):'';
  }
  function draw(){
    var shown=LIST.filter(matches);
    var feat=LIST.filter(function(a){return a.featured}).slice(0,3),fe=$('#st-feat');
    var showFeat=!q&&cat==='All'&&feat.length>0;
    fe.hidden=!showFeat;
    fe.innerHTML=showFeat?feat.map(function(a){return '<button type="button" class="st-fcard" data-id="'+esc(a.id)+'">'+((a.shots&&a.shots[0])?'<img class="bg" alt="" src="'+esc(a.shots[0])+'">':'')+'<small>Featured</small><b>'+esc(a.name)+'</b><span>'+esc(a.tagline)+'</span></button>'}).join(''):'';
    $('#st-title').textContent=q?'Results':(cat==='All'?'All apps':cat);
    $('#st-count').textContent=shown.length+(shown.length===1?' app':' apps');
    $('#st-grid').innerHTML=shown.length?shown.map(function(a){
      return '<button type="button" class="st-card" data-id="'+esc(a.id)+'">'+icon(a)+'<span class="st-info"><b>'+esc(a.name)+'</b><span>'+esc(a.tagline||a.category)+'</span><em>'+esc([a.category,a.version?'v'+a.version:'',a.size_text].filter(Boolean).join(' · '))+'</em></span><span class="st-get">Get</span></button>'}).join('')
      :'<p class="st-empty">'+(LIST.length?'No apps match your search.':'No apps are listed yet. Please check back soon.')+'</p>';
  }
  function open(id){
    var a=LIST.filter(function(x){return String(x.id)===String(id)})[0];if(!a)return;
    var d=$('#st-dlg');
    d.innerHTML='<div class="sd-top">'+icon(a)+'<div><h2 id="st-dn">'+esc(a.name)+'</h2><p>'+esc(a.tagline)+'</p></div><button type="button" class="sd-x" data-x aria-label="Close">&times;</button></div>'+
      '<div class="sd-meta"><div><b>'+esc(a.version?'v'+a.version:'—')+'</b><small>Version</small></div><div><b>'+esc(a.size_text||'—')+'</b><small>Size</small></div><div><b>'+esc(a.category||'Apps')+'</b><small>Category</small></div><div><b>'+(a.downloads||0)+'</b><small>Downloads</small></div></div>'+
      '<div class="sd-act"><button type="button" class="sd-dl" data-dl="'+esc(a.id)+'"'+(a.apk_url?'':' disabled')+'>'+(a.apk_url?'Download for Android':'Coming soon')+'</button>'+(a.apk_url?'<p class="sd-note">If your phone asks, allow installs from this browser once.</p>':'')+'</div>'+
      (a.description?'<div class="sd-desc">'+esc(a.description)+'</div>':'')+
      ((a.shots&&a.shots.length)?'<div class="sd-shots">'+a.shots.map(function(s){return '<img src="'+esc(s)+'" alt="Screenshot of '+esc(a.name)+'" loading="lazy">'}).join('')+'</div>':'<div style="height:1.6rem"></div>');
    d.showModal();
  }
  function download(id,btn){
    btn.disabled=true;var t=btn.textContent;btn.textContent='Starting…';
    api('store_download',{p_id:id}).then(function(url){
      if(url){var a=document.createElement('a');a.href=url;a.rel='noopener';a.download='';document.body.appendChild(a);a.click();a.remove();btn.textContent='Download started'}
      else btn.textContent='Not available';
      setTimeout(function(){btn.textContent=t;btn.disabled=false},2500);
    }).catch(function(){btn.textContent='Try again';setTimeout(function(){btn.textContent=t;btn.disabled=false},2000)});
  }
  var dlg=$('#st-dlg');
  dlg.addEventListener('click',function(e){
    if(e.target===dlg||e.target.closest('[data-x]')){dlg.close();return}
    var b=e.target.closest('[data-dl]');if(b)download(b.dataset.dl,b);
  });
  document.addEventListener('click',function(e){
    var c=e.target.closest('.st-card,.st-fcard');if(c){open(c.dataset.id);return}
    var k=e.target.closest('.st-cat');if(k){cat=k.dataset.c;drawCats();draw()}
  });
  $('#st-q').addEventListener('input',function(){q=this.value.trim().toLowerCase();draw()});
  api('store_list').then(function(r){LIST=Array.isArray(r)?r:[];drawCats();draw()}).catch(function(){
    $('#st-grid').innerHTML='<p class="st-empty">The app list could not load. Please try again later.</p>'});
})();
