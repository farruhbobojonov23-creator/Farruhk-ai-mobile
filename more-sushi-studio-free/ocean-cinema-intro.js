/* CHRONOS / cinematic system intro. Pure UI, no business-data access. */
(function(){
'use strict';
const VERSION='chronos-ai-premium-1',DURATION=3800;
const style=document.createElement('style');
style.textContent=
'#mssCinema78{position:fixed;inset:0;z-index:2147483000;overflow:hidden;isolation:isolate;background:radial-gradient(ellipse at 50% 44%,#292d32 0%,#101215 43%,#050607 90%);color:#eaf1f8;display:grid;place-items:center;font-family:system-ui,sans-serif;transition:opacity .32s ease;pointer-events:auto}'+
'#mssCinema78 *{box-sizing:border-box}'+
'#mssCinema78 .chrono-grid{position:absolute;inset:0;background-image:linear-gradient(#9ab6d50c 1px,transparent 1px),linear-gradient(90deg,#9ab6d50c 1px,transparent 1px);background-size:36px 36px;mask-image:radial-gradient(ellipse,#000,transparent 78%)}'+
'#mssCinema78 .chrono-light{position:absolute;inset:-40%;background:conic-gradient(from 20deg,transparent 0 38%,#bdeaff0d 43%,transparent 50% 86%,#bdeaff16 92%,transparent);animation:chronoSweep 5s linear infinite;pointer-events:none}'+
'#mssCinema78 .chrono-top{position:absolute;top:max(24px,env(safe-area-inset-top));left:7%;right:7%;display:flex;justify-content:space-between;align-items:center;font:10px ui-monospace,monospace;letter-spacing:.17em;color:#9bacbc;border-bottom:1px solid #a8c8e424;padding:0 0 13px}'+
'#mssCinema78 .chrono-dot{display:inline-block;width:6px;height:6px;border-radius:50%;background:#e65252;box-shadow:0 0 10px #e6525270;margin-right:8px}'+
'#mssCinema78 .chrono-core{width:min(84vw,400px);display:flex;flex-direction:column;align-items:center;position:relative;transform:translateY(-2vh)}'+
'#mssCinema78 .chrono-dial{width:min(68vw,280px);aspect-ratio:1;position:relative;display:grid;place-items:center}'+
'#mssCinema78 .chrono-dial svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}'+
'#mssCinema78 .chrono-orbit{transform-origin:150px 150px;animation:chronoSpin 8s linear infinite}'+
'#mssCinema78 .chrono-inner{transform-origin:150px 150px;animation:chronoSpin 12s linear infinite reverse}'+
'#mssCinema78 .chrono-num{position:relative;text-align:center;font:300 clamp(42px,13vw,64px)/1 ui-monospace,monospace;letter-spacing:-.07em;font-variant-numeric:tabular-nums;text-shadow:0 0 28px #a9e1ff42}'+
'#mssCinema78 .chrono-num small{font-size:19px;letter-spacing:0;color:#9cb3c6}'+
'#mssCinema78 .chrono-elapsed{position:absolute;top:64%;font:11px ui-monospace,monospace;color:#a4b8ca;letter-spacing:.15em}'+
'#mssCinema78 .chrono-title{margin-top:25px;font-size:clamp(20px,6.5vw,30px);font-weight:650;letter-spacing:.21em;white-space:nowrap;text-indent:.21em;animation:chronoReveal .8s .22s both}'+
'#mssCinema78 .chrono-sub{margin-top:10px;font-size:10px;letter-spacing:.28em;color:#93a5b5;animation:chronoReveal .8s .55s both}'+
'#mssCinema78 .chrono-data{width:100%;margin-top:25px;padding:13px 0;border-top:1px solid #a8c8e42a;border-bottom:1px solid #a8c8e42a;display:grid;grid-template-columns:1fr 1fr;gap:18px}'+
'#mssCinema78 .chrono-data small{display:block;font:9px ui-monospace,monospace;color:#a8b8c7;letter-spacing:.12em;margin-bottom:6px}'+
'#mssCinema78 .chrono-bars{height:38px;display:flex;align-items:end;gap:4px;overflow:hidden}'+
'#mssCinema78 .chrono-bars i{display:block;flex:1;background:linear-gradient(#d0e8fa,#496d89);height:var(--h);transform-origin:bottom;animation:chronoBar .8s var(--d) both}'+
'#mssCinema78 .chrono-trace{width:100%;height:38px;display:block}'+
'#mssCinema78 .chrono-trace path{stroke-dasharray:180;stroke-dashoffset:180;animation:chronoDraw 1.6s .15s forwards}'+
'#mssCinema78 .chrono-status{width:100%;display:flex;justify-content:space-between;gap:10px;margin-top:18px;font:10px ui-monospace,monospace;color:#a4b8ca;letter-spacing:.08em}'+
'#mssCinema78 .chrono-track{width:100%;height:2px;background:#a8c8e426;margin-top:9px}'+
'#mssCinema78 .chrono-track i{display:block;height:2px;background:#e1f4ff;transform-origin:left;transform:scaleX(0);box-shadow:0 0 12px #b9dfff}'+
'#mssCinema78 .mss-skip{position:absolute;bottom:max(22px,env(safe-area-inset-bottom));right:7%;border:1px solid #b2c9df37;border-radius:25px;background:#101820a0;color:#c5d4df;padding:10px 17px;min-height:42px;font:12px system-ui}'+
'#mssCinema78 .chrono-footer{position:absolute;bottom:max(35px,calc(env(safe-area-inset-bottom) + 12px));left:7%;max-width:56%;color:#e8ecf0;font:500 clamp(12px,3.6vw,16px)/1.35 system-ui,sans-serif;letter-spacing:.015em}'+
'#mssCinema78 .chrono-greeting{display:inline;position:relative}'+
'#mssCinema78 .chrono-cursor{display:inline-block;width:2px;height:1em;vertical-align:-.12em;margin-left:4px;background:#e65252;box-shadow:0 0 8px #e6525270;animation:chronoCursor .72s steps(1,end) infinite}'+
'#mssCinema78 .chrono-footer.is-complete .chrono-greeting{animation:chronoPolish .85s ease-out both}'+
'#mssCinema78 .chrono-footer.is-complete .chrono-cursor{animation:chronoCursorEnd .55s ease-out forwards}'+
'@keyframes chronoCursor{0%,50%{opacity:1}51%,100%{opacity:0}}@keyframes chronoCursorEnd{to{opacity:0}}@keyframes chronoPolish{0%,100%{text-shadow:none}45%{text-shadow:0 0 14px #e7edfcb0;color:#fff}}'+
'@keyframes chronoSpin{to{transform:rotate(360deg)}}@keyframes chronoSweep{to{transform:rotate(360deg)}}@keyframes chronoReveal{from{opacity:0;transform:translateY(7px);clip-path:inset(0 100% 0 0)}to{opacity:1;transform:none;clip-path:inset(0)}}@keyframes chronoBar{from{transform:scaleY(.06);opacity:.15}to{transform:scaleY(1);opacity:.85}}@keyframes chronoDraw{to{stroke-dashoffset:0}}'+
'@media(max-height:620px){#mssCinema78 .chrono-dial{width:min(44vw,190px)}#mssCinema78 .chrono-title{margin-top:8px}#mssCinema78 .chrono-data{margin-top:12px;padding:8px 0}#mssCinema78 .chrono-core{transform:none}}'+
'@media(prefers-reduced-motion:reduce){#mssCinema78 *,#mssCinema78 *:after{animation:none!important;transition:none!important}#mssCinema78 .chrono-trace path{stroke-dashoffset:0}}@media print{#mssCinema78{display:none!important}}';
let closeCurrent=null;
function play(){
 if(closeCurrent)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(!style.isConnected)document.head.append(style);
 const root=document.createElement('div');root.id='mssCinema78';root.dataset.version=VERSION;root.setAttribute('role','region');root.setAttribute('aria-label','Заставка запуска');
 root.innerHTML='<div class="chrono-grid" aria-hidden="true"></div><div class="chrono-light" aria-hidden="true"></div><div class="chrono-top"><span><i class="chrono-dot"></i>CHRONOS / START</span><time class="chrono-clock"></time></div><div class="chrono-core"><div class="chrono-dial"><svg viewBox="0 0 300 300" aria-hidden="true"><circle cx="150" cy="150" r="142" fill="none" stroke="#8aa6bf" stroke-opacity=".16"/><circle class="chrono-orbit" cx="150" cy="150" r="137" fill="none" stroke="#c4dcee" stroke-opacity=".65" stroke-width="1.6" stroke-dasharray="2 12"/><circle cx="150" cy="150" r="119" fill="none" stroke="#8baec7" stroke-opacity=".22" stroke-width="5"/><circle class="chrono-ring" cx="150" cy="150" r="119" fill="none" stroke="#d8efff" stroke-width="4" stroke-linecap="round" stroke-dasharray="747.699" stroke-dashoffset="747.699" transform="rotate(-90 150 150)"/><circle class="chrono-inner" cx="150" cy="150" r="105" fill="none" stroke="#99bed7" stroke-opacity=".48" stroke-width="1" stroke-dasharray="71 13 4 19"/><circle cx="150" cy="150" r="94" fill="none" stroke="#8aa6bf" stroke-opacity=".13"/><path d="M150 0v15M150 285v15M0 150h15M285 150h15" stroke="#bad9ee" stroke-width="1" opacity=".6"/></svg><div class="chrono-num"><span>00</span><small>%</small></div><div class="chrono-elapsed">00.00 S</div></div><div class="chrono-title">MORE SUSHI</div><div class="chrono-sub">PROFESSIONAL WORKSPACE</div><div class="chrono-data" aria-hidden="true"><div><small>SEQUENCE / 01</small><div class="chrono-bars"></div></div><div><small>SEQUENCE / 02</small><svg class="chrono-trace" viewBox="0 0 150 38" preserveAspectRatio="none"><path d="M0 31H12L20 22L32 26L44 10L55 19L68 17L80 29L91 7L104 14L115 12L130 20L150 3" fill="none" stroke="#b7dcf2" stroke-width="1.4"/></svg></div></div><div class="chrono-status"><span class="chrono-phase">ЗАПУСК</span><span>INTRO</span></div><div class="chrono-track"><i></i></div></div><div class="chrono-footer" aria-label="Добро пожаловать, Шеф"><span class="chrono-greeting" aria-hidden="true">Добро пожаловать, Шеф</span><span class="chrono-cursor" aria-hidden="true"></span></div><button class="mss-skip" type="button">Пропустить</button>';
 const bars=root.querySelector('.chrono-bars');[23,55,39,71,46,88,64,96,77,100,63,84,98,72,91].forEach((h,i)=>{const b=document.createElement('i');b.style.setProperty('--h',h+'%');b.style.setProperty('--d',(i*45)+'ms');bars.append(b)});
 const greeting=root.querySelector('.chrono-greeting'),footer=root.querySelector('.chrono-footer'),greetingText=greeting.textContent;
 if(!reduced)greeting.textContent='';else{footer.classList.add('is-complete');root.querySelector('.chrono-cursor').style.display='none'}
 document.body.append(root);
 const clock=root.querySelector('.chrono-clock'),num=root.querySelector('.chrono-num span'),elapsed=root.querySelector('.chrono-elapsed'),ring=root.querySelector('.chrono-ring'),track=root.querySelector('.chrono-track i'),phase=root.querySelector('.chrono-phase');
 clock.textContent=new Date().toLocaleTimeString('ru-RU',{hour12:false});
 let frame=0,timer=0,finished=false;const start=performance.now(),duration=reduced?550:DURATION;
 function draw(now){if(finished)return;const dt=Math.max(0,now-start),p=Math.min(1,dt/duration);num.textContent=String(Math.floor(p*100)).padStart(2,'0');elapsed.textContent=(dt/1000).toFixed(2).padStart(5,'0')+' S';ring.setAttribute('stroke-dashoffset',String(747.699*(1-p)));track.style.transform='scaleX('+p+')';phase.textContent=p<.35?'ЗАПУСК':p<.75?'ИНТЕРФЕЙС':'ОТКРЫТИЕ';if(!reduced){const count=Math.min(greetingText.length,Math.max(0,Math.floor((dt-600)/62)));if(greeting.textContent.length!==count)greeting.textContent=greetingText.slice(0,count);if(count===greetingText.length)footer.classList.add('is-complete')}if(p<1)frame=requestAnimationFrame(draw)}
 const key=e=>{if(e.key==='Escape')finish()};
 function finish(){if(finished)return;finished=true;cancelAnimationFrame(frame);clearTimeout(timer);root.style.pointerEvents='none';root.style.opacity='0';document.removeEventListener('keydown',key);setTimeout(()=>{root.remove();closeCurrent=null},reduced?0:340)}
 closeCurrent=finish;root.querySelector('button').addEventListener('click',finish,{once:true});document.addEventListener('keydown',key);frame=requestAnimationFrame(draw);timer=setTimeout(finish,duration);
}
window.MoreSushiIntro={play,version:VERSION};
function start(){
 const q=new URLSearchParams(location.search),native=/(;\s*wv\b|FarruhWorkspaceNative|FarruhWorkspaceUpdate)/i.test(navigator.userAgent);
 if(q.get('intro')==='1'){play();return}
 if(!native||q.has('view')||document.visibilityState==='hidden')return;
 let seen=false;try{seen=sessionStorage.getItem('mss-intro-seen')===VERSION;sessionStorage.setItem('mss-intro-seen',VERSION)}catch{}
 if(!seen||q.has('_mss_update'))play();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
