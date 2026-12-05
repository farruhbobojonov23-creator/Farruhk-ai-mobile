/* Shared CHRONOS start screen. UI only; never reads or modifies kitchen data. */
(function(){
'use strict';
const VERSION='chronos-unified-4', KEY='mss-intro-seen';
const HOLD_MS=4000, FADE_MS=1000, MAX_WAIT_MS=7000;
const CSS=`
#mssCinema78{position:fixed;inset:0;z-index:2147483000;isolation:isolate;overflow:hidden;display:grid;place-items:center;background:radial-gradient(ellipse at 50% 43%,#24282f 0%,#101216 50%,#08090b 100%);color:#f0f4f8;font-family:system-ui,sans-serif;transition:opacity .24s ease}
#mssCinema78 *{box-sizing:border-box}
#mssCinema78 .grid{position:absolute;inset:0;max-width:none;margin:0;padding:0;background-image:linear-gradient(#9ab6d50b 1px,transparent 1px),linear-gradient(90deg,#9ab6d50b 1px,transparent 1px);background-size:36px 36px;mask-image:radial-gradient(ellipse,#000,transparent 82%);pointer-events:none}
#mssCinema78 .top{position:absolute;top:max(16px,env(safe-area-inset-top));left:7%;right:7%;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #a8c8e42a;padding:0 0 12px;font:10px ui-monospace,monospace;letter-spacing:.14em;color:#a6b5c4}
#mssCinema78 .dot{display:inline-block;width:6px;height:6px;background:#f04450;border-radius:50%;margin-right:8px;box-shadow:0 0 12px #f04450}
#mssCinema78 .core{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;width:min(86vw,420px);gap:12px}
#mssCinema78 .dial{position:relative;display:grid;place-items:center;width:min(64vw,268px,45vh);aspect-ratio:1}
#mssCinema78 .dial>svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
#mssCinema78 .arc{transform-origin:150px 150px;animation:mssChronosSpin 1.4s linear 2s infinite}
#mssCinema78 .orbit{transform-origin:150px 150px;animation:mssChronosSpin 15s linear 2s infinite reverse}
#mssCinema78 .mark{position:relative;width:48%;height:auto;aspect-ratio:1;display:grid;place-items:center;background:transparent;border-radius:0;animation:mssChronosReveal 1s ease-out both}
#mssCinema78 .mark svg{width:100%;height:100%;filter:drop-shadow(0 0 15px #a6d9ed35)}
#mssCinema78 .word{font:650 clamp(24px,7vw,38px)/1.08 system-ui,sans-serif;letter-spacing:.1em;white-space:nowrap;margin:0;color:#f5f7fa;animation:mssChronosReveal 1s ease-out 1s both}
#mssCinema78 .word span{color:#f04650}
#mssCinema78 .sub{font:500 10px/1.5 system-ui;letter-spacing:.21em;color:#a6b5c4;margin:0;animation:mssChronosReveal .65s ease-out 1.35s both}
#mssCinema78 .status{font:12px/1.3 system-ui;color:#d4e2ec;margin:8px 0 0}
#mssCinema78 .track{height:2px;width:78%;background:#a8c8e424;overflow:hidden}
#mssCinema78 .track i{display:block;height:100%;width:42%;background:#d9f0ff;animation:mssChronosTravel 1.4s ease-in-out 2s infinite}
#mssCinema78 .elapsed{font:10px ui-monospace,monospace;letter-spacing:.12em;color:#91a3b4}
#mssCinema78 .footer{position:absolute;bottom:max(22px,env(safe-area-inset-bottom));left:7%;right:7%;display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:13px}
#mssCinema78 button{min-height:44px;border:1px solid #b2c9df45;border-radius:24px;background:#13191f;color:#e1e8ef;padding:8px 17px;font:12px system-ui;cursor:pointer}
#mssCinema78 button:focus-visible{outline:2px solid #d9f0ff}
#mssCinema78.is-ready .arc{animation:none;stroke-dasharray:747.7 0;transform:rotate(-90deg)}
#mssCinema78.is-ready .track i{animation:none;width:100%;transform:none}
@keyframes mssChronosSpin{to{transform:rotate(360deg)}}@keyframes mssChronosReveal{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:none}}@keyframes mssChronosTravel{0%{transform:translateX(-100%)}100%{transform:translateX(340%)}}
@media(max-height:500px) and (orientation:landscape){#mssCinema78 .core{display:grid;grid-template-columns:auto 1fr;column-gap:20px;width:min(80vw,650px)}#mssCinema78 .dial{grid-row:1/7;width:min(33vw,48vh)}#mssCinema78 .track{justify-self:center}#mssCinema78 .word{font-size:25px}#mssCinema78 .footer{bottom:8px}#mssCinema78 .top{top:8px}}
@media(prefers-reduced-motion:reduce){#mssCinema78,#mssCinema78 *{animation:none!important;transition:none!important}}@media print{#mssCinema78{display:none!important}}
`;
let closeCurrent=null;
function play(options={}){
 if(closeCurrent)return;
 const preview=options.preview!==false, reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(!preview&&(reduced||document.hidden)){options.onClose?.();return}
 const style=document.createElement('style');style.textContent=CSS;document.head.append(style);
 const root=document.createElement('div');root.id='mssCinema78';root.dataset.version=VERSION;root.setAttribute('role','region');root.setAttribute('aria-label','Заставка запуска');
 root.innerHTML='<div class="grid" aria-hidden="true"></div><div class="top"><span><i class="dot"></i>CHRONOS / '+(preview?'DEMO':'START')+'</span><time></time></div><div class="core"><div class="dial" role="progressbar" aria-label="Подготовка интерфейса"><svg viewBox="0 0 300 300" aria-hidden="true"><circle cx="150" cy="150" r="142" fill="none" stroke="#8aa6bf" stroke-opacity=".2"/><circle class="orbit" cx="150" cy="150" r="137" fill="none" stroke="#c4dcee" stroke-opacity=".65" stroke-width="1.6" stroke-dasharray="2 12"/><circle cx="150" cy="150" r="119" fill="none" stroke="#8baec7" stroke-opacity=".23" stroke-width="4"/><circle class="arc" cx="150" cy="150" r="119" fill="none" stroke="#d8efff" stroke-width="4" stroke-linecap="round" stroke-dasharray="182 565.7"/><circle cx="150" cy="150" r="103" fill="none" stroke="#99bed7" stroke-opacity=".25" stroke-width="1" stroke-dasharray="71 13 4 19"/></svg><div class="mark" aria-hidden="true"><svg viewBox="0 0 150 125"><path fill="#f1f7fa" d="M75 67C62 34 24 38 8 9 38 4 62 14 75 34 88 14 112 4 142 9 126 38 88 34 75 67Z"/><path fill="#63d0e9" d="M12 91C48 58 70 99 97 96 115 94 128 83 139 79 119 118 92 117 66 103 43 91 27 93 12 104Z"/></svg></div></div><div class="word">МОРЕ <span>СУШИ</span></div><p class="sub">PROFESSIONAL WORKSPACE</p><p class="status" role="status">'+(preview?'Предпросмотр заставки':'Подготовка интерфейса…')+'</p><div class="track" aria-hidden="true"><i></i></div><span class="elapsed" aria-hidden="true">00.00 S</span></div><div class="footer"><span>Добро пожаловать, шеф!</span><button type="button">Пропустить</button></div>';
 const theme=document.querySelector('meta[name="theme-color"]'),previous=theme?.getAttribute('content');let addedTheme=null;
 if(theme)theme.setAttribute('content','#08090b');else{addedTheme=document.createElement('meta');addedTheme.name='theme-color';addedTheme.content='#08090b';document.head.append(addedTheme)}
 document.body.append(root);
 root.querySelector('time').textContent=new Date().toLocaleTimeString('ru-RU',{hour12:false});
 const start=performance.now(),elapsed=root.querySelector('.elapsed'),status=root.querySelector('.status'),dial=root.querySelector('.dial');
 let frame=0,timer=0,holdTimer=0,observer=null,finished=false;
 function tick(now){if(finished)return;elapsed.textContent=((now-start)/1000).toFixed(2).padStart(5,'0')+' S';frame=requestAnimationFrame(tick)}
 function cleanup(){root.remove();style.remove();if(theme&&previous!==null)theme.setAttribute('content',previous);else if(theme)theme.removeAttribute('content');addedTheme?.remove();closeCurrent=null;options.onClose?.()}
 function finish(ready=false,cinematic=false){if(finished)return;finished=true;clearTimeout(timer);clearTimeout(holdTimer);cancelAnimationFrame(frame);observer?.disconnect();document.removeEventListener('DOMContentLoaded',check);document.removeEventListener('keydown',onKey);document.removeEventListener('visibilitychange',onVisibility);
 if(ready){root.classList.add('is-ready');dial.setAttribute('aria-valuenow','100');status.textContent='Интерфейс готов'}
 root.style.pointerEvents='none';
 // The planned four-second animation is followed by a one-second fade; skip remains immediate.
 const fadeMs=reduced?0:cinematic?FADE_MS:240;
 root.style.transitionDuration=fadeMs+'ms';
 root.style.opacity='0';
 setTimeout(cleanup,fadeMs);}
 function onKey(e){if(e.key==='Escape')finish()}
 function onVisibility(){if(document.hidden)finish()}
 function check(){
  if(finished||document.readyState==='loading')return;
  if(document.documentElement.classList.contains('mss-art-loading74')){status.textContent='Подготовка оформления…';return}
  if(performance.now()-start<HOLD_MS){status.textContent='Интерфейс готов';return}
  finish(true,true);
 }
 closeCurrent=finish;root.querySelector('button').addEventListener('click',()=>finish(),{once:true});document.addEventListener('keydown',onKey);document.addEventListener('visibilitychange',onVisibility);
 frame=requestAnimationFrame(tick);
 if(preview){timer=setTimeout(()=>finish(false,true),HOLD_MS);return}
 observer=new MutationObserver(check);observer.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
 document.addEventListener('DOMContentLoaded',check,{once:true});
 holdTimer=setTimeout(check,HOLD_MS+10);
 timer=setTimeout(()=>finish(false,true),MAX_WAIT_MS);
 check();
}
function startup(options={}){
 let q=new URLSearchParams(location.search);
 if(q.get('intro')==='1'||options.replay){play({...options,preview:true});return}
 if(q.has('view')||document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches){options.onClose?.();return}
 // A legacy FarruhLocalIntro/1 is not the same as CHRONOS. Only a native shell explicitly advertising this exact intro can replace it.
 if(navigator.userAgent.includes('FarruhChronosIntro/3')){options.onClose?.();return}
 const surface=/\/mobile\.html$/i.test(location.pathname)?'workspace':'studio';
 const key=KEY+':'+surface;
 let seen=false;try{seen=sessionStorage.getItem(key)===VERSION;sessionStorage.setItem(key,VERSION)}catch{}
 if(seen){options.onClose?.();return}
 play({...options,preview:false});
}
window.MoreSushiIntro={play,startup,version:VERSION};
if(!/\/mobile\.html$/i.test(location.pathname)){
 if(document.body)startup();else document.addEventListener('DOMContentLoaded',()=>startup(),{once:true});
}
})();
