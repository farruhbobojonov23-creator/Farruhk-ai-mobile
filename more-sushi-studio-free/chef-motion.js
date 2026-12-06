/* HyperFrames prerender: original chef image stays as accessible static fallback.
   No video request during startup, on reduced motion, or in non-home views. */
(()=>{'use strict';
const home=document.querySelector('#home'),hero=home?.querySelector('.chef-banner363'),photo=hero?.querySelector('.chef-image363');
if(!hero||!photo||!('IntersectionObserver'in window)||!('ResizeObserver'in window))return;
const portrait=matchMedia('(orientation:portrait)'),reduce=matchMedia('(prefers-reduced-motion:reduce)');
const conn=navigator.connection;let video=null,intersects=false,failed=false,scheduled=false;
const allowed=()=>!failed&&portrait.matches&&!reduce.matches&&!conn?.saveData&&!/^(slow-2g|2g)$/.test(conn?.effectiveType||'')&&!document.hidden&&home.classList.contains('active')&&document.body.dataset.skin==='arctic'&&intersects&&!document.getElementById('mssCinema78');
function align(){if(!video)return;const r=photo.getBoundingClientRect(),h=hero.getBoundingClientRect(),s=getComputedStyle(photo);Object.assign(video.style,{left:(r.left-h.left-hero.clientLeft)+'px',top:(r.top-h.top-hero.clientTop)+'px',width:r.width+'px',height:r.height+'px',objectFit:s.objectFit,objectPosition:s.objectPosition,maskImage:s.maskImage,webkitMaskImage:s.webkitMaskImage});}
function stop(){if(video){video.pause();hero.classList.remove('mssChefMotionPlaying');}}
function update(){if(!allowed()){stop();return}if(!video){if(scheduled)return;scheduled=true;const run=()=>{scheduled=false;if(!allowed()||video)return;video=document.createElement('video');video.className='mssChefMotion138';video.muted=true;video.defaultMuted=true;video.loop=true;video.playsInline=true;video.preload='none';video.setAttribute('aria-hidden','true');video.tabIndex=-1;video.addEventListener('playing',()=>{if(allowed())hero.classList.add('mssChefMotionPlaying');else stop()});video.addEventListener('waiting',()=>hero.classList.remove('mssChefMotionPlaying'));video.addEventListener('error',()=>{failed=true;stop();video.remove();video=null});hero.append(video);align();video.src='./photos/chef-banner-motion-138.mp4';update()};if('requestIdleCallback'in window)requestIdleCallback(run,{timeout:1500});else setTimeout(run,350);return}
align();if(video.paused)video.play().catch(()=>{hero.classList.remove('mssChefMotionPlaying')});}
new IntersectionObserver(entries=>{intersects=entries[0]?.isIntersecting??false;update()},{threshold:.1}).observe(hero);
new ResizeObserver(align).observe(photo);
new MutationObserver(update).observe(home,{attributes:true,attributeFilter:['class']});
new MutationObserver(update).observe(document.body,{attributes:true,attributeFilter:['data-skin']});
new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.id==='mssCinema78')))update()}).observe(document.body,{childList:true});
document.addEventListener('visibilitychange',update);portrait.addEventListener('change',update);reduce.addEventListener('change',update);conn?.addEventListener?.('change',update);
})();
