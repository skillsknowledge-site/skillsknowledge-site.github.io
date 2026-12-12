/* Background colour patches: fixed on the screen. While you scroll they slowly change place, size, shape and colour.
   --p (0..1) follows the scroll position with a very slow ease, so nothing jumps. */
(function(){
  var root=document.documentElement,cur=0,goal=0,run=false;
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  function target(){var h=Math.max(1,document.documentElement.scrollHeight-innerHeight);goal=Math.min(1,Math.max(0,(window.pageYOffset||0)/h))}
  function tick(){
    var d=goal-cur;
    if(Math.abs(d)<.0005){cur=goal;root.style.setProperty('--p',cur.toFixed(4));run=false;return}
    cur+=d*.025;root.style.setProperty('--p',cur.toFixed(4));requestAnimationFrame(tick)
  }
  function go(){target();if(!run){run=true;requestAnimationFrame(tick)}}
  addEventListener('scroll',go,{passive:true});addEventListener('resize',go);addEventListener('load',go);go();
})();
