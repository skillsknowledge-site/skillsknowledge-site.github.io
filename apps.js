/* SK Apps store page: reads the published apps from Supabase and lets people search, open details and download. */
(function(){
  var C=window.SK_CFG||{},LIST=[],cat='All',q='';
  var $=function(s,r){return (r||document).querySelector(s)};
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function api(fn,body,tok){
    if(!C.url)return Promise.reject(new Error('config'));
    return fetch(C.url.replace(/\/+$/,'')+'/rest/v1/rpc/'+fn,{method:'POST',headers:{apikey:C.anon,Authorization:'Bearer '+(tok||C.anon),'Content-Type':'application/json'},body:JSON.stringify(body||{})})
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
      return '<button type="button" class="st-card" data-id="'+esc(a.id)+'">'+icon(a)+'<span class="st-info"><b>'+esc(a.name)+'</b><span>'+esc(a.tagline||a.category)+'</span><em>'+esc([a.category,a.version?'v'+a.version:'',a.size_text,(a.downloads||0)+(a.downloads===1?' download':' downloads')].filter(Boolean).join(' · '))+'</em></span><span class="st-get">Get</span></button>'}).join('')
      :'<p class="st-empty">'+(LIST.length?'No apps match your search.':'No apps are listed yet. Please check back soon.')+'</p>';
  }
  var TOK=null;
  function getTok(){return (window.skUser&&window.skUser.token?window.skUser.token():Promise.resolve(null)).then(function(t){TOK=t||null;return TOK},function(){TOK=null;return null})}
  function fdate(d){try{return d?new Date(d).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):''}catch(e){return ''}}
  function open(id){
    var a=LIST.filter(function(x){return String(x.id)===String(id)})[0];if(!a)return;
    var d=$('#st-dlg');
    d.innerHTML='<div class="sd-top">'+icon(a)+'<div><h2 id="st-dn">'+esc(a.name)+'</h2><p>'+esc(a.tagline)+'</p></div><button type="button" class="sd-x" data-x aria-label="Close">&times;</button></div>'+
      '<div class="sd-meta"><div><b>'+esc(a.version?'v'+a.version:'—')+'</b><small>Version</small></div><div><b>'+esc(a.size_text||'—')+'</b><small>Size</small></div><div><b>'+esc(a.category||'Apps')+'</b><small>Category</small></div><div><b data-n>'+(a.downloads||0)+'</b><small>Downloads</small></div></div>'+
      '<div class="sd-act" id="sd-act"></div>'+
      (a.description?'<div class="sd-desc">'+esc(a.description)+'</div>':'')+
      '<div class="sd-info"><h3>App information</h3><dl>'+
        '<div><dt>Name</dt><dd>'+esc(a.name)+'</dd></div><div><dt>Version</dt><dd>'+esc(a.version||'—')+'</dd></div><div><dt>File type</dt><dd>Android app (APK)</dd></div><div><dt>File size</dt><dd>'+esc(a.size_text||'—')+'</dd></div><div><dt>Category</dt><dd>'+esc(a.category||'Apps')+'</dd></div><div><dt>Price</dt><dd>Free</dd></div>'+
        (a.created_at?'<div><dt>Added</dt><dd>'+esc(fdate(a.created_at))+'</dd></div>':'')+(a.updated_at?'<div><dt>Last updated</dt><dd>'+esc(fdate(a.updated_at))+'</dd></div>':'')+
        '<div><dt>Downloads</dt><dd data-n>'+(a.downloads||0)+'</dd></div></dl></div>'+
      '<div class="sd-info"><h3>How to install</h3><ol><li>Press Download and wait for it to reach 100%.</li><li>Open the file when your phone offers it.</li><li>If your phone asks, allow installs from this browser once, then press Install.</li></ol></div>'+
      ((a.shots&&a.shots.length)?'<div class="sd-shots">'+a.shots.map(function(s){return '<img src="'+esc(s)+'" alt="Screenshot of '+esc(a.name)+'" loading="lazy">'}).join('')+'</div>':'<div style="height:1.6rem"></div>');
    drawAct(a);d.showModal();
    getTok().then(function(){drawAct(a)});
  }
  function drawAct(a){
    var box=$('#sd-act');if(!box)return;
    if(!a.apk_url){box.innerHTML='<button type="button" class="sd-dl" disabled>Coming soon</button>';return}
    box.innerHTML=TOK?'<button type="button" class="sd-dl" data-dl="'+esc(a.id)+'">Download for Android</button>':'<a class="sd-dl" href="login.html">Log in to download</a><p class="sd-note">A free account is needed to download. It takes a minute to make one.</p>';
  }
  function setBar(box,p,txt){box.innerHTML='<div class="sd-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+p+'"><i style="width:'+p+'%"></i></div><p class="sd-pt">'+txt+'</p>'}
  function fileUrl(u){var m=String(u||'').match(/\/storage\/v1\/object\/(?:public|authenticated)\/sk-apps\/([^?#]+)/);return m?C.url.replace(/\/+$/,'')+'/storage/v1/object/authenticated/sk-apps/'+m[1]:''}
  function save(blob,name){var a=document.createElement('a'),o=URL.createObjectURL(blob);a.href=o;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(o)},60000)}
  function download(id){
    var app=LIST.filter(function(x){return String(x.id)===String(id)})[0]||{},box=$('#sd-act');if(!box)return;
    var fname=(app.name||'app').replace(/[^\w.\- ]+/g,'').trim().replace(/\s+/g,'-')+(app.version?'-v'+app.version:'')+'.apk';
    function fail(msg){box.innerHTML='<p class="sd-err">'+esc(msg)+'</p><button type="button" class="sd-dl" data-dl="'+esc(id)+'">Try again</button>'}
    setBar(box,0,'Starting…');
    getTok().then(function(t){
      if(!t){drawAct(app);return}
      return api('store_download',{p_id:id},t).then(function(url){
        url=url||app.apk_url;var own=fileUrl(url);
        if(!own){/* an outside link: the browser cannot show progress for it */ setBar(box,100,'Opening the download…');window.location.href=url;setTimeout(function(){drawAct(app)},3000);return}
        return fetch(own,{headers:{apikey:C.anon,Authorization:'Bearer '+t}}).then(function(r){
          if(!r.ok)throw new Error('file');
          var total=+r.headers.get('content-length')||0;
          if(!r.body||!r.body.getReader){return r.blob()}
          var rd=r.body.getReader(),parts=[],got=0;
          return (function pump(){return rd.read().then(function(x){
            if(x.done)return new Blob(parts,{type:'application/vnd.android.package-archive'});
            parts.push(x.value);got+=x.value.length;
            var p=total?Math.min(99,Math.floor(got/total*100)):0;setBar(box,p,total?p+'%':(Math.round(got/1048576*10)/10)+' MB');return pump()})})();
        }).then(function(blob){
          setBar(box,100,'100% · saving to your phone…');save(blob,fname);
          app.downloads=(app.downloads||0)+1;document.querySelectorAll('#st-dlg [data-n]').forEach(function(n){n.textContent=app.downloads});draw();
          setTimeout(function(){box.innerHTML='<p class="sd-ok">Downloaded. Open the file from your downloads to install.</p><button type="button" class="sd-dl" data-dl="'+esc(id)+'">Download again</button>'},1200);
        });
      });
    }).catch(function(e){fail(/login|42501|JWT/i.test(e&&e.message)?'Please log in to download.':'The download could not finish. Please try again.')});
  }
  var dlg=$('#st-dlg');
  dlg.addEventListener('click',function(e){
    if(e.target===dlg||e.target.closest('[data-x]')){dlg.close();return}
    var b=e.target.closest('[data-dl]');if(b)download(b.dataset.dl);
  });
  document.addEventListener('click',function(e){
    var c=e.target.closest('.st-card,.st-fcard');if(c){open(c.dataset.id);return}
    var k=e.target.closest('.st-cat');if(k){cat=k.dataset.c;drawCats();draw()}
  });
  $('#st-q').addEventListener('input',function(){q=this.value.trim().toLowerCase();draw()});
  api('store_list').then(function(r){LIST=Array.isArray(r)?r:[];drawCats();draw()}).catch(function(){
    $('#st-grid').innerHTML='<p class="st-empty">The app list could not load. Please try again later.</p>'});
})();
