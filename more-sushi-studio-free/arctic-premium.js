(()=>{'use strict';
const home=document.getElementById('home'),oldCloud=home?.querySelector('.iceCloud29'),oldStatus=home?.querySelector('.iceStatus29'),footer=home?.querySelector('.iceFooter32');
if(!home||!oldCloud||!oldStatus||!footer||home.querySelector('.arctic124'))return;
const style=document.createElement('style');
style.textContent=String.raw`
#home .arctic124{position:relative;isolation:isolate;display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.1fr) minmax(0,1.25fr) minmax(0,2fr);align-items:center;gap:8px;padding:8px;min-width:0;flex:0 0 auto;order:2;overflow:hidden;border:1px solid #a5e6ff;border-top:0;border-radius:0 0 18px 18px;background:radial-gradient(ellipse at 25% 0%,#3b91c4 0%,transparent 50%),linear-gradient(155deg,#0b294b,#071b35 58%,#185783);color:#eefaff;box-shadow:inset 1px -1px 0 1px #3a87b3,inset 0 -6px 15px #70d7ff60,0 3px 8px #123d5d55;font:600 12px/1.2 system-ui,sans-serif}
#home.arctic124-ready .iceFooter32,#home.arctic124-ready .iceStatus29{display:none!important}
.arctic124:before{content:'';position:absolute;inset:0;pointer-events:none;z-index:-1;background:linear-gradient(160deg,#e3faff45,transparent 22%,transparent 76%,#83dfff30),radial-gradient(ellipse at 0% 100%,#d9faff80,transparent 23%)}
.arctic124[data-day="true"]{background:radial-gradient(ellipse at 46% 0%,#6899c4,transparent 65%),linear-gradient(155deg,#174d76,#12304f 65%,#22668e)}
.arctic124>.ap-brand,.arctic124>.ap-clock,.arctic124>.ap-weather{min-width:0;text-align:center}
.ap-brand{border-right:1px solid #7ce3ff75;padding-right:8px}.ap-brand svg{width:65px;height:34px;display:block;margin:auto;filter:drop-shadow(0 2px 3px #51b6fc)}.ap-brand b{display:block;font-size:clamp(13px,1.8vw,22px);white-space:nowrap}.ap-brand small{font-size:8px;letter-spacing:2px}
.ap-clock time{display:block;font-size:clamp(28px,4.4vw,59px);font-weight:900;line-height:1.12;font-variant-numeric:tabular-nums;letter-spacing:-1.6px;color:#eafaff;text-shadow:0 -1px #fff,0 1px #b9edff,0 2px #83cde8,0 3px #387da4,0 4px #17557e,0 5px #10395b,0 7px 8px #031b36,0 0 12px #81e0ff80;white-space:nowrap}
.ap-clock time.ap-flip{animation:ap-flip .5s ease-out}.ap-date,.ap-condition{display:inline-block;margin-top:5px;padding:3px 8px;border:1px solid #a6eaff8c;border-radius:14px;background:linear-gradient(160deg,#3678a4,#0a2c50);font-size:10px;color:#f0fbff;white-space:nowrap}
.ap-weather{position:relative;isolation:isolate;display:grid;grid-template-columns:1fr 1fr;align-items:center;gap:4px;border-right:1px solid #7ce3ff75;padding-right:8px;min-height:78px}
.ap-scene{position:relative;height:76px;min-width:44px;overflow:hidden}.ap-cloud{position:absolute;inset:5px 0 0;filter:drop-shadow(0 5px 4px #051c3980);animation:ap-drift 7s ease-in-out infinite}
.ap-cloud svg{width:100%;height:100%;overflow:visible}
.ap-sun{position:absolute;left:30%;top:3%;width:46%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 35% 26%,#fff8c7,#ffd36b 45%,#eea52f 85%);box-shadow:0 0 17px #ffce76;display:none}.arctic124[data-day="false"] .ap-sun{background:radial-gradient(circle at 35% 26%,#fff,#b8d5eb 56%,#7f9bc4);box-shadow:0 0 13px #a0d6ff}
.ap-weather[data-kind="clear"] .ap-cloud{display:none}.ap-weather[data-kind="clear"] .ap-sun,.ap-weather[data-kind="part"] .ap-sun{display:block}.ap-weather[data-kind="rain"] .ap-cloud{filter:brightness(.78)}.ap-weather[data-kind="unknown"] .ap-scene{opacity:.35}
.ap-particles{position:absolute;inset:29px 0 0;overflow:hidden;pointer-events:none}.ap-particles i{position:absolute;top:-10px;left:var(--x);width:3px;height:3px;background:white;border-radius:50%;box-shadow:0 0 3px #a8dfff;animation:ap-fall var(--d) linear var(--delay) infinite;display:none}
.ap-weather[data-kind="snow"] .ap-particles i,.ap-weather[data-kind="sleet"] .ap-particles i,.ap-weather[data-kind="rain"] .ap-particles i{display:block}.ap-weather[data-kind="rain"] .ap-particles i,.ap-weather[data-kind="sleet"] .ap-particles i:nth-child(even){width:1px;height:12px;border-radius:0;background:linear-gradient(transparent,#bcecff);animation-duration:.8s}
.ap-temp{font-size:clamp(21px,2.8vw,38px);font-weight:850;white-space:nowrap;text-shadow:0 2px 3px #062044}.ap-city{font-size:11px;white-space:nowrap}.ap-source{display:block;font-size:8px;color:#c3e5f7;text-decoration:underline;margin-top:3px}
.ap-controls{display:grid;gap:4px;min-width:0}.ap-controls button{font:inherit;color:#f0fbff;display:flex;align-items:center;gap:5px;min-width:0;min-height:29px;text-align:left;padding:4px 8px;border:1px solid #8addff;border-radius:13px;background:linear-gradient(165deg,#4082ae,#155079 35%,#082b4b 90%);box-shadow:inset 0 1px 3px #c7f7ff99,inset 0 -2px 4px #37a8da55;cursor:pointer}
.ap-controls button:focus-visible{outline:2px solid white;outline-offset:2px}.ap-controls button>span:first-child{min-width:0;flex:1}.ap-pair{display:grid;grid-template-columns:1fr 1fr;gap:4px;min-width:0}
.ap-ind{flex:0 0 15px;width:15px;height:15px;display:grid;place-items:center;border-radius:50%;font-size:10px;font-weight:900;border:1px solid #e1f5ff;background:#536b81;box-shadow:inset 0 1px 2px #fff6;color:white}
.ap-ind[data-tone="ok"]{background:radial-gradient(circle at 35% 25%,#d7ffdc,#34c85b 30%,#08752f 74%);border-color:#b7ffbc;box-shadow:inset 0 1px 1px #fff,0 0 6px #36f36b}.ap-ind[data-tone="warn"]{background:radial-gradient(circle at 35% 25%,#fff5ba,#e6b32a 30%,#915900 75%);border-color:#fff1ac;box-shadow:inset 0 1px 1px #fff,0 0 6px #ffc138}.ap-ind[data-tone="error"]{background:radial-gradient(circle at 35% 25%,#ffdce0,#ed445c 30%,#8d172c 75%);border-color:#ffc2c2;box-shadow:inset 0 1px 1px #fff,0 0 6px #ff4560}.ap-ind[data-tone="busy"]{background:radial-gradient(circle at 35% 25%,#d7f4ff,#3c9be4 30%,#13518d 75%);border-color:#b8ebff;box-shadow:inset 0 1px 1px #fff,0 0 6px #52c9ff}
.ap-sub{display:block;font-size:9px;font-weight:500;color:#c9e7f8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ap-ring{--angle:0deg;--ring-color:#819bae;position:relative;flex:0 0 42px;width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(var(--ring-color) var(--angle),#284c68 0);box-shadow:inset 0 0 0 1px #d3f4ff80,0 2px 5px #031a35b0}
.ap-ring::before{content:'';position:absolute;inset:4px;background:radial-gradient(circle at 30% 15%,#326d95,#0b2946 75%);border-radius:50%;box-shadow:inset 0 1px 2px #d3f4ff50}
.ap-ring[data-tone="ok"]{--ring-color:#55e79b}.ap-ring[data-tone="warn"]{--ring-color:#ffd069}.ap-ring[data-tone="error"]{--ring-color:#ff6078}
.ap-percent{position:relative;font-size:12px;font-weight:850;font-variant-numeric:tabular-nums}
.ap-controls button[data-ap="ready"]{min-height:46px;padding:2px 7px;align-items:center}
@keyframes ap-fall{to{transform:translate(8px,65px)}}@keyframes ap-drift{50%{transform:translateX(5px)}}@keyframes ap-flip{from{opacity:.5;transform:translateY(-3px)}to{opacity:1;transform:none}}
#home:not(.active) .arctic124 *, .arctic124[data-paused="true"] *{animation-play-state:paused!important}
@media(max-width:720px){#home .arctic124{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4px;padding:5px 7px 7px;border-radius:0 0 15px 15px}.ap-brand{display:none}.ap-clock time{font-size:clamp(30px,10vw,48px)}.ap-weather{border-right:0;padding:0;min-height:65px}.ap-scene{height:65px}.ap-controls{grid-column:1/-1;grid-template-columns:1fr 1fr;gap:3px}.ap-controls>button:last-child{grid-column:1/-1}.ap-controls button{min-height:27px;padding:3px 5px;font-size:10px}.ap-controls button[data-ap="ready"]{min-height:37px}.ap-ring{flex-basis:32px;width:32px;height:32px}.ap-ring::before{inset:3px}.ap-percent{font-size:10px}.ap-pair{gap:3px}.ap-pair button{padding:3px 4px}.ap-temp{font-size:25px}}
@media(orientation:landscape) and (max-height:550px){#home .arctic124{grid-template-columns:minmax(0,1fr) minmax(0,1.2fr) minmax(0,2.3fr);gap:5px;padding:5px}.ap-brand{display:none}.ap-controls{grid-column:auto;grid-template-columns:1fr 1fr}.ap-controls>button:last-child{grid-column:1/-1}.ap-clock time{font-size:30px}.ap-weather{min-height:58px}.ap-scene{height:58px}.ap-controls button{min-height:24px;padding:2px 5px}.ap-controls button[data-ap="ready"]{min-height:32px}.ap-ring{flex-basis:28px;width:28px;height:28px}.ap-ring::before{inset:3px}.ap-percent{font-size:9px}}
/* One responsive home layout: reserve dashboard space, let the panorama fill the remainder. */
body[data-skin=arctic]:has(#home.arctic124-ready.active):not(.focus28) #home>.iceWater29{order:2!important;border-radius:14px 14px 0 0!important;background:linear-gradient(to bottom,#a9daef,#174a70 100%)!important;margin:0!important;overflow:hidden}
body[data-skin=arctic]:has(#home.arctic124-ready.active):not(.focus28) #home .arcticPhoto37{mask-image:linear-gradient(to bottom,transparent 0%,#000 12%,#000 56%,transparent 100%)!important;-webkit-mask-image:linear-gradient(to bottom,transparent 0%,#000 12%,#000 56%,transparent 100%)!important}
body[data-skin=arctic]:has(#home.arctic124-ready.active):not(.focus28) #home>.arctic124{order:3!important;margin-top:calc(-1 * var(--ap-gap,4px))!important;background:linear-gradient(180deg,#174a70,#103858 42%,#0a2b49 100%);flex-shrink:0!important}
body[data-skin=arctic]:has(#home.arctic124-ready.active):not(.focus28) #home>.arctic124[data-day="true"]{background:linear-gradient(180deg,#174a70,#215779 42%,#123d5d 100%)}
@media screen and (orientation:portrait){
body[data-skin=arctic]:has(#home.arctic124-ready.active):not(.focus28)>main{container-type:size!important;padding:4px 5px 3px!important;overflow-y:auto!important;scrollbar-width:none}
body[data-skin=arctic] #home.arctic124-ready.active{--ap-gap:clamp(3px,.55cqh,5px);display:grid!important;grid-template-columns:minmax(0,1fr);grid-template-rows:clamp(75px,20cqh,calc((100vw - 12px)/3)) clamp(36px,8cqh,54px) clamp(100px,27cqh,195px) clamp(65px,14cqh,110px) minmax(25px,1fr) 118px;align-content:stretch;align-items:stretch;height:100%!important;min-height:540px!important;max-height:none!important;gap:var(--ap-gap)!important;overflow:visible!important}
body[data-skin=arctic] #home.arctic124-ready.active>:is(.chef-banner363,.iceActions29,.iceMetrics29,.icePanel32,.iceWater29,.arctic124){min-height:0!important;max-height:none!important;height:auto!important;margin:0!important;min-width:0;align-self:stretch;box-sizing:border-box}
body[data-skin=arctic] #home.arctic124-ready.active>.chef-banner363{grid-row:1}
body[data-skin=arctic] #home.arctic124-ready.active>.iceActions29{grid-row:2}
body[data-skin=arctic] #home.arctic124-ready.active>.iceMetrics29{grid-row:3;display:grid!important;grid-template-rows:20px minmax(0,1fr);padding:3px!important;gap:2px}
body[data-skin=arctic] #home.arctic124-ready.active>.icePanel32:has(.iceCategories32){grid-row:4;display:grid!important;grid-template-rows:20px minmax(0,1fr);gap:2px;padding:3px!important}
body[data-skin=arctic] #home.arctic124-ready.active>.iceWater29{grid-row:5}
body[data-skin=arctic] #home.arctic124-ready.active>.arctic124{grid-row:6}
body[data-skin=arctic] #home.arctic124-ready :is(.iceMetricsHead39,.icePanelHead32){margin:0!important;min-height:0!important;align-items:center}
body[data-skin=arctic] #home.arctic124-ready #metrics32{height:100%!important;min-height:0!important;grid-template-rows:minmax(0,1fr);align-items:stretch}
body[data-skin=arctic] #home.arctic124-ready .iceCategories32{min-height:0!important;height:100%!important;grid-template-rows:minmax(0,1fr);align-items:stretch}
body[data-skin=arctic] #home.arctic124-ready.active>.chef-banner363{position:relative!important;display:block!important;flex:0 0 auto!important;min-height:0!important;height:auto!important;padding:0!important;overflow:hidden!important;isolation:isolate}
body[data-skin=arctic] #home.arctic124-ready .chef-banner363 .chef-image363{display:block!important;position:absolute!important;inset:0!important;width:100%!important;height:100%!important;min-height:0!important;max-height:none!important;object-fit:cover!important;object-position:center top!important;mask-image:linear-gradient(to bottom,#000 0%,#000 62%,#000b 82%,transparent 100%)!important;-webkit-mask-image:linear-gradient(to bottom,#000 0%,#000 62%,#000b 82%,transparent 100%)!important}
body[data-skin=arctic] #home.arctic124-ready .chef-banner363 .chef-actions363{position:absolute!important;z-index:3!important;inset:auto 0 0!important;display:block!important;padding:3px 7px!important;min-height:0!important;background:linear-gradient(90deg,#d9f4fff2 0%,#d9f4ffd9 45%,#a0d8f238 82%,transparent)!important}
body[data-skin=arctic] #home.arctic124-ready .chef-banner363 .chef-actions363 h1{font-size:clamp(11px,3.1vw,16px)!important;margin:0!important;line-height:1.12!important}
body[data-skin=arctic] #home.arctic124-ready .chef-banner363 .chef-actions363 p{font-size:clamp(8px,2.15vw,11px)!important;line-height:1.1!important;margin:1px 0 0!important;max-width:75%}
body[data-skin=arctic] #home.arctic124-ready .iceActions29 button{min-height:0!important;height:100%!important;padding:2px!important;gap:1px!important}
body[data-skin=arctic] #home.arctic124-ready .iceActions29 :is(.realArt46,.mssIcon106,svg){max-height:clamp(22px,4.6cqh,36px)!important;object-fit:contain}
body[data-skin=arctic] #home.arctic124-ready #metrics32 .metric32.metricPhoto121>.metric-icon33{height:100%!important;min-height:0!important}
body[data-skin=arctic] #home.arctic124-ready #metrics32 .metric32.metricPhoto121{gap:2px!important;padding:3px!important}
body[data-skin=arctic] #home.arctic124-ready #metrics32 .metric32.metricPhoto121>.metricSummary121{min-height:22px!important;padding:2px 3px!important}
body[data-skin=arctic] #home.arctic124-ready #metrics32 .metric32.metricPhoto121>.metricDetail40{min-height:16px!important;padding:2px!important}
body[data-skin=arctic] #home.arctic124-ready .iceCatArt32{height:auto!important;min-height:0!important;flex:1 1 0!important;max-height:none!important}
body[data-skin=arctic] #home.arctic124-ready .iceCategories32 button{min-height:0!important;padding:2px 1px!important;gap:1px!important}
body[data-skin=arctic]:has(#home.arctic124-ready.active):not(.focus28) #home>.iceWater29{min-height:25px!important}
#home.arctic124-ready .arctic124{padding:3px 5px 5px;gap:3px;grid-template-rows:51px minmax(0,1fr);align-items:stretch}
#home.arctic124-ready .ap-clock time{font-size:clamp(27px,9.2vw,46px)}
#home.arctic124-ready .ap-date,#home.arctic124-ready .ap-condition{margin-top:2px;padding:2px 5px}
#home.arctic124-ready .ap-weather{min-height:51px}
#home.arctic124-ready .ap-scene{height:51px}
#home.arctic124-ready .ap-controls{min-height:0;grid-template-rows:minmax(0,1fr);grid-template-columns:minmax(0,1.25fr) minmax(0,1.3fr) minmax(0,1fr);gap:3px;align-items:stretch}
#home.arctic124-ready .ap-pair{grid-template-columns:1fr;grid-template-rows:repeat(2,minmax(0,1fr));min-height:0;gap:2px}
#home.arctic124-ready .ap-controls button{min-height:0!important;height:100%!important;padding:2px 4px!important;font-size:9px!important;line-height:1.15!important;gap:3px;border-radius:8px}
#home.arctic124-ready .ap-controls>button:last-child{grid-column:auto;flex-direction:row;justify-content:center;text-align:left}
#home.arctic124-ready .ap-controls>button:last-child>span:first-child{flex:0 0 auto;max-width:100%}
#home.arctic124-ready .ap-controls>button:last-child .ap-sub{font-size:8px}
#home.arctic124-ready .ap-ring{flex:0 0 28px;width:28px;height:28px}
#home.arctic124-ready .ap-ind{flex:0 0 13px;width:13px;height:13px}
#home.arctic124-ready .ap-sub{font-size:8px}
}
/* Very short viewports may scroll rather than conceal controls behind navigation. */
@media(prefers-reduced-motion:reduce){.arctic124 *{animation:none!important;transition:none!important}}
`;
document.head.append(style);
const panel=document.createElement('section');panel.className='arctic124';panel.setAttribute('aria-label','Arctic Glass Premium: время, погода и состояние производства');
panel.innerHTML='<div class="ap-brand"><svg viewBox="0 0 100 48" aria-hidden="true"><path d="M3 31Q25 3 47 14T97 26Q74 24 54 13T3 31M3 40Q29 20 48 29T97 35Q73 43 49 35T3 40" fill="#dcf7ff"/></svg><b>Море Суши</b><small>SUSHI STUDIO</small></div><div class="ap-clock"><time>--:--</time><span class="ap-date"></span></div><div class="ap-weather" data-kind="unknown"><div class="ap-scene" aria-hidden="true"><div class="ap-sun"></div><div class="ap-cloud"><svg viewBox="0 0 120 78" aria-hidden="true"><defs><radialGradient id="ap125-cloudlight" cx="32%" cy="22%" r="80%"><stop stop-color="#fff"/><stop offset=".42" stop-color="#edf8ff"/><stop offset=".73" stop-color="#a6c7df"/><stop offset="1" stop-color="#56799c"/></radialGradient><radialGradient id="ap125-cloudshade" cx="35%" cy="15%" r="85%"><stop stop-color="#f9fdff"/><stop offset=".55" stop-color="#c7dfef"/><stop offset="1" stop-color="#6386a7"/></radialGradient></defs><g fill="url(#ap125-cloudshade)"><ellipse cx="35" cy="48" rx="30" ry="19"/><ellipse cx="88" cy="49" rx="28" ry="18"/><ellipse cx="71" cy="53" rx="39" ry="17"/></g><g fill="url(#ap125-cloudlight)"><ellipse cx="50" cy="35" rx="27" ry="27"/><ellipse cx="79" cy="39" rx="25" ry="23"/><ellipse cx="24" cy="49" rx="20" ry="17"/><ellipse cx="53" cy="51" rx="30" ry="19"/><ellipse cx="88" cy="51" rx="24" ry="17"/></g></svg></div><div class="ap-particles"></div></div><div><div class="ap-city">Мурманск</div><div class="ap-temp">— °C</div><span class="ap-condition">Нет данных</span><a class="ap-source" href="https://api.met.no/doc/TermsOfService" target="_blank" rel="noopener noreferrer">Прогноз MET Norway</a></div></div><div class="ap-controls"><button type="button" data-ap="cloud"><span>Облачная синхронизация<small class="ap-sub">Проверка</small></span><i class="ap-ind" aria-hidden="true">—</i></button><div class="ap-pair"><button type="button" data-ap="base"><span>База<small class="ap-sub"></small></span><i class="ap-ind" aria-hidden="true">—</i></button><button type="button" data-ap="photo"><span>Фото<small class="ap-sub"></small></span><i class="ap-ind" aria-hidden="true">—</i></button></div><button type="button" data-ap="ready"><span>Готовность ТТК<small class="ap-sub"></small></span><span class="ap-ring" data-tone="neutral"><b class="ap-percent">—</b></span></button></div>';
footer.before(panel);home.classList.add('arctic124-ready');
const $=s=>panel.querySelector(s), clock=$('time'),date=$('.ap-date'),weather=$('.ap-weather');
for(let i=0;i<12;i++){const p=document.createElement('i');p.style.setProperty('--x',(i*29%93)+'%');p.style.setProperty('--d',(1.7+i%4*.45)+'s');p.style.setProperty('--delay',(-i*.31)+'s');$('.ap-particles').append(p)}
const tf=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Europe/Moscow'}),df=new Intl.DateTimeFormat('ru-RU',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'Europe/Moscow'});
function tick(){const now=new Date(),value=tf.format(now);if(clock.textContent!==value){clock.textContent=value;clock.dateTime=now.toISOString();clock.classList.remove('ap-flip');requestAnimationFrame(()=>clock.classList.add('ap-flip'))}date.textContent=df.format(now);panel.dataset.paused=String(document.hidden)}
tick();setInterval(()=>{if(!document.hidden&&home.classList.contains('active'))tick()},1000);document.addEventListener('visibilitychange',tick);
function indicator(key,tone,label){const b=$('[data-ap="'+key+'"]'),ind=b.querySelector('.ap-ind');b.querySelector('.ap-sub').textContent=label;ind.dataset.tone=tone;ind.textContent=({ok:'✓',warn:'!',error:'×',busy:'↻',neutral:'—'})[tone]||'—';b.title=label}
function update(){const lines=[...oldCloud.querySelectorAll('.mssSyncLine83')],entries=['base','photo'].map((key,i)=>{const n=lines[i],label=n?.textContent.split(':').slice(1).join(':').trim()||'Нет данных';let tone=n?.dataset.sync||'neutral';if(/Ошибка/i.test(label))tone='error';else if(/Конфликт/i.test(label))tone='warn';indicator(key,tone,label);return tone});const tone=['error','busy','warn','neutral','ok'].find(x=>entries.includes(x))||'neutral';indicator('cloud',tone,({error:'Требуется внимание',busy:'В процессе',warn:'Ожидание',neutral:'Не полностью подключено',ok:'Синхронизировано'})[tone]);const states=window.homeState29?.()||[],ready=states.filter(x=>x==='ok').length,total=states.length,pct=total?Math.round(ready*100/total):0;$('.ap-percent').textContent=total?pct+'%':'—';const ring=$('.ap-ring');ring.style.setProperty('--angle',(pct*3.6)+'deg');ring.dataset.tone=!total?'neutral':states.includes('error')?'error':pct===100?'ok':'warn';ring.setAttribute('aria-label',total?'Готово '+pct+' процентов':'Нет сохранённых ТТК');$('[data-ap="ready"] .ap-sub').textContent=total?ready+' / '+total+' · контрольные поля':'Нет сохранённых ТТК'}
for(const key of ['cloud','base','photo'])$('[data-ap="'+key+'"]').onclick=()=>oldCloud.querySelector('button')?.click();
$('[data-ap="ready"]').onclick=()=>oldStatus.click();
const obs=new MutationObserver(update);for(const target of [oldCloud,oldStatus])obs.observe(target,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['data-sync','data-state']});update();
const cacheKey='mss-arctic-weather-v1',hour=3600000;let last=null,busy=false,next=0;
function readCache(){try{return JSON.parse(localStorage.getItem(cacheKey)||'null')}catch{return null}}
function paint(w){if(!w||!Number.isFinite(w.temp)||typeof w.code!=='string'||!Number.isFinite(w.fetched)||Date.now()-w.fetched>6*hour){weather.dataset.kind='unknown';$('.ap-temp').textContent='— °C';$('.ap-condition').textContent='Нет данных';return}const c=w.code;const kind=c.includes('sleet')?'sleet':c.includes('snow')?'snow':c.includes('rain')?'rain':c.includes('clearsky')?'clear':c.includes('fair')||c.includes('partlycloudy')?'part':c.includes('cloudy')||c.includes('fog')?'cloud':'unknown';weather.dataset.kind=kind;panel.dataset.day=String(!c.endsWith('_night')&&!c.endsWith('_polartwilight'));$('.ap-temp').textContent=Math.round(w.temp)+' °C';$('.ap-condition').textContent=({snow:'Снег',rain:'Дождь',sleet:'Мокрый снег',clear:'Ясно',part:'Переменная',cloud:c.includes('fog')?'Туман':'Облачно',unknown:'Нет данных'})[kind];weather.title='Прогноз MET Norway · '+new Date(w.fetched).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})}
async function getWeather(){if(document.hidden||busy||!navigator.onLine||Date.now()<next||!home.classList.contains('active'))return;if(!location.hostname.endsWith('.onrender.com'))return;busy=true;next=Date.now()+3*hour;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);try{const response=await fetch('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=68.9707&lon=33.0749',{signal:controller.signal,credentials:'omit'});if(!response.ok)throw Error('weather');const data=await response.json(),series=data?.properties?.timeseries||[],now=Date.now(),entry=series.find(e=>Date.parse(e.time)>=now)||series[0],d=entry?.data,code=d?.next_1_hours?.summary?.symbol_code||d?.next_6_hours?.summary?.symbol_code;if(!Number.isFinite(d?.instant?.details?.air_temperature)||typeof code!=='string')throw Error('weather format');last={temp:d.instant.details.air_temperature,code,fetched:Date.now()};try{localStorage.setItem(cacheKey,JSON.stringify(last))}catch{}paint(last)}catch{paint(last);next=Date.now()+3*hour}finally{clearTimeout(timer);busy=false}}
last=readCache();paint(last);if(last?.fetched)next=last.fetched+3*hour;setTimeout(getWeather,1800);setInterval(()=>{if(home.classList.contains('active')&&!document.hidden){paint(last);getWeather()}},60000);window.addEventListener('online',getWeather);

/* Arctic Reference: one active home presentation, with the production dashboard available on demand. */
const refStyle=document.createElement('style');
refStyle.textContent=`
body[data-skin=arctic]:has(#home.arcticReference.active):not(.focus28){--nav35:0px!important}
body[data-skin=arctic]:has(#home.arcticReference.active):not(.focus28)>main{inset-inline:0!important;width:100%!important;max-width:none!important;margin:0!important;padding:0!important;overflow:auto!important;background:#071c35!important;scrollbar-width:none}
body[data-skin=arctic]:has(#home.arcticReference.active):not(.focus28)>.bottom{display:none!important}
body[data-skin=arctic] #home.arcticReference.active{display:block!important;position:relative!important;width:100%!important;max-width:none!important;height:auto!important;min-height:100%!important;max-height:none!important;padding:0!important;margin:0!important;overflow:visible!important;background:none!important}
body[data-skin=arctic]:has(#home.arcticReference.active):not(.focus28) #home.arcticReference.active>:not(.ref-shell){display:none!important}
#home .ref-shell{display:none}
 #home.arcticReference.active>.ref-shell{display:grid!important;position:relative;isolation:isolate;min-height:100%;width:100%;max-width:1000px;margin:auto;padding:clamp(10px,2.5vw,24px);gap:clamp(10px,1.7vh,20px);color:#ecf9ff;background:radial-gradient(ellipse at 75% 30%,#cf956744,transparent 30%),linear-gradient(165deg,#0b2345,#164a72 43%,#0a304f 55%,#17618c 100%);overflow:hidden}
.ref-landscape{position:absolute;inset:0;z-index:-1;pointer-events:none;overflow:hidden}
.ref-landscape img{position:absolute;left:0;top:20%;width:100%;height:48%;object-fit:cover;object-position:center;opacity:.9;mask-image:linear-gradient(transparent,#000 20%,#000 67%,transparent);filter:brightness(.84) saturate(1.15)}
.ref-landscape:after{content:'';position:absolute;inset:46% 0 0;background:repeating-linear-gradient(178deg,transparent 0 16px,#91d7f517 17px 18px,transparent 20px 37px),radial-gradient(ellipse at 64% 0%,#d4a77545,transparent 49%)}
#home.arcticReference .arctic124{display:grid!important;position:relative;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)!important;grid-template-rows:minmax(108px,1fr) auto!important;align-items:center;gap:12px!important;padding:0!important;margin:0!important;background:none!important;border:0!important;box-shadow:none!important;overflow:visible!important;border-radius:0!important}
#home.arcticReference .arctic124:before,#home.arcticReference .ap-brand{display:none!important}
#home.arcticReference .ap-clock{text-align:left;padding:4px}
#home.arcticReference .ap-clock time{font-size:clamp(45px,13vw,108px)!important;letter-spacing:-.075em;line-height:1.05;color:#d6f4ff;background:linear-gradient(180deg,#fff 0%,#c8e5f7 22%,#5681a7 44%,#f4fdff 51%,#a4dbf8 72%,#418cbd 100%);background-clip:text;-webkit-background-clip:text;-webkit-text-fill-color:transparent;-webkit-text-stroke:1px #d2eeff;text-shadow:none;filter:drop-shadow(0 2px 0 #457baf) drop-shadow(0 5px 0 #163959) drop-shadow(0 8px 8px #00192c) drop-shadow(0 0 9px #55d9ff70)}
#home.arcticReference .ap-date,#home.arcticReference .ap-condition{background:#092e4d88;border:1px solid #a8e1ff80;padding:3px 8px;font-size:clamp(10px,2.5vw,14px)}
#home.arcticReference .ap-weather{border:0!important;padding:0!important;display:flex!important;flex-direction:column;gap:0;text-align:center;min-height:0!important}
#home.arcticReference .ap-scene{width:min(100%,160px);height:clamp(64px,15vw,120px)!important;overflow:visible}
#home.arcticReference .ap-cloud{filter:drop-shadow(0 6px 5px #07152e99) drop-shadow(0 -2px 3px #deefff70)}
#home.arcticReference .ap-particles{inset:40% 0 -15px}
#home.arcticReference .ap-particles i{width:4px;height:4px}
#home.arcticReference .ap-weather[data-kind=rain] .ap-particles i{width:1px;height:14px}
#home.arcticReference .ap-temp{font-size:clamp(25px,7vw,56px)!important;line-height:1.05}
#home.arcticReference .ap-city{font-size:clamp(11px,2.4vw,16px)}
#home.arcticReference .ap-source{font-size:9px}
#home.arcticReference .ap-controls{grid-column:1/-1;display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:0!important;border:1px solid #b8e8ff;border-radius:22px;padding:10px 5px;background:linear-gradient(170deg,#c4edff55,#16486f9e 25%,#0b3054d9 76%,#55bdf47a);box-shadow:inset 0 2px 2px #f2fcff99,inset 0 -3px 4px #49bded8a,0 5px 15px #00172788}
#home.arcticReference .ap-pair{display:contents!important}
#home.arcticReference .ap-controls button{position:relative;display:grid!important;justify-items:center;text-align:center;align-content:center;gap:3px;background:none!important;border:0!important;border-right:1px solid #b7e7ff38!important;border-radius:0!important;box-shadow:none!important;min-height:68px!important;padding:3px!important;font-size:clamp(8px,2vw,12px)!important;line-height:1.15}
#home.arcticReference .ap-controls button:last-child{grid-column:auto!important;border-right:0!important}
#home.arcticReference .ap-controls button>span:not(.ap-ring){grid-row:2;min-width:0;width:100%;overflow-wrap:anywhere}
#home.arcticReference .ap-controls .ap-sub{display:none}
#home.arcticReference .ap-controls .ap-ind{position:absolute;right:8%;top:35%;width:16px;height:16px}
#home.arcticReference .ap-controls .ap-ring{position:absolute;right:1%;top:25%;width:26px;height:26px}
#home.arcticReference .ap-controls .ap-percent{font-size:9px}
#home:not(.arcticReference) .ref-status-icon{display:none}.ref-status-icon{grid-row:1;width:clamp(36px,11vw,68px);height:clamp(30px,9vw,55px);filter:drop-shadow(0 3px 3px #00152d) drop-shadow(0 0 4px #73cfff77)}
.ref-nav-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(10px,2.2vw,18px);min-width:0}
.ref-nav{position:relative;isolation:isolate;display:grid;grid-template-rows:minmax(0,1fr) auto;justify-items:center;gap:5px;padding:clamp(8px,2vw,14px);min-height:clamp(108px,21vh,200px);color:#eefaff;border:1px solid #bee9ff;border-radius:clamp(19px,4vw,32px);background:linear-gradient(150deg,#c8efff55,#397fae66 29%,#103d65b8 76%,#6cb8dc70);box-shadow:inset 0 2px 3px #eafaffbb,inset 0 -3px 5px #80d6ff90,0 5px 12px #001b38aa}
.ref-nav[aria-current=page]{border:2px solid #a4efff;box-shadow:inset 0 0 15px #43c6ff99,0 0 12px #27c8ff99}
.ref-nav:focus-visible,.ref-production:focus-visible{outline:3px solid #fff;outline-offset:2px}
.ref-nav-art{display:grid;place-items:center;width:100%;min-height:0;height:clamp(65px,13vh,128px)}
.ref-nav-art b{display:grid;place-items:center;width:100%;height:100%;background:none!important}
.ref-nav-art .realArt46{width:clamp(86px,25vw,155px)!important;height:auto!important;aspect-ratio:100/80;filter:drop-shadow(0 6px 6px #031c3b99)}
.ref-nav-art svg{width:65%;height:85%;max-height:105px;fill:#a7d9f4;stroke:#e7f8ff;stroke-width:1.2;filter:drop-shadow(0 3px 4px #042b50)}
.ref-nav-art .mssIcon106{width:100%;height:100%;object-fit:contain}
.ref-nav-art .mssCustom106>:not(.mssIcon106),.ref-nav-art .mssHidden106>*{display:none!important}
.ref-nav-label{display:block;width:100%;text-align:center;border:1px solid #b5e7ff70;border-radius:999px;padding:6px 2px;background:linear-gradient(#82bed846,#07355d99);font:750 clamp(13px,3.8vw,24px)/1.15 system-ui;text-shadow:0 2px 2px #08263d}
.ref-tools{display:flex;justify-content:center;gap:8px}
.ref-production,.ref-return{padding:9px 16px;border:1px solid #b4dcf8;border-radius:999px;background:#0d395de6;color:white;font:650 13px system-ui;cursor:pointer}
#home .ref-return{display:none}
#home.arctic124-ready.active>.ref-return{display:block!important;position:absolute;right:10px;top:5px;z-index:4}
@media(min-width:760px){#home.arcticReference.active>.ref-shell{grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;min-height:calc(100dvh - 95px)}#home.arcticReference .arctic124{grid-column:1} .ref-nav-grid{grid-column:2;grid-row:1}.ref-tools{grid-column:1/-1}.ref-landscape img{top:10%;height:80%}}
@media(max-height:800px) and (orientation:portrait){#home.arcticReference.active>.ref-shell{gap:8px;padding:8px} .ref-nav{min-height:100px;padding:7px}.ref-nav-art{height:62px}#home.arcticReference .ap-scene{height:60px!important}#home.arcticReference .arctic124{grid-template-rows:minmax(80px,1fr) auto!important;gap:8px!important}#home.arcticReference .ap-controls button{min-height:54px!important}.ref-nav-label{padding:4px 2px}}
@media(prefers-reduced-motion:reduce){.ref-shell *{animation:none!important;transition:none!important}}
`;
document.head.append(refStyle);
const shell=document.createElement('div');shell.className='ref-shell';
const land=document.createElement('div');land.className='ref-landscape';land.setAttribute('aria-hidden','true');const scenic=document.createElement('img');scenic.alt='';land.append(scenic);shell.append(land);
const grid=document.createElement('div');grid.className='ref-nav-grid';grid.setAttribute('aria-label','Разделы Море Суши');
const originalNav=document.querySelector('.bottom');
const labels={home:'Главная',editor:'Редактор',library:'Мои ТТК',ingredients:'База'};
const navButtons=[];
for(const [key,label] of Object.entries(labels)){
 const original=originalNav?.querySelector('[data-nav="'+key+'"]');if(!original)continue;
 const button=document.createElement('button');button.type='button';button.className='ref-nav';button.dataset.nav=key;button.setAttribute('aria-label',label);
 const art=document.createElement('span');art.className='ref-nav-art';art.setAttribute('aria-hidden','true');
 const title=document.createElement('span');title.className='ref-nav-label';title.textContent=label;button.append(art,title);grid.append(button);
 if(key==='home')button.setAttribute('aria-current','page');
 button.onclick=()=>original.click();navButtons.push({original,art});
}
function syncRefArt(){for(const {original,art} of navButtons){const icon=original.querySelector('b');if(icon)art.replaceChildren(icon.cloneNode(true))}}
syncRefArt();if(originalNav)new MutationObserver(syncRefArt).observe(originalNav,{subtree:true,childList:true,attributes:true,attributeFilter:['class','src','style']});
const panorama=home.querySelector('.arcticPhoto37');function syncRefLandscape(){if(panorama?.src&&scenic.src!==panorama.src)scenic.src=panorama.src}syncRefLandscape();if(panorama)new MutationObserver(syncRefLandscape).observe(panorama,{attributes:true,attributeFilter:['src']});
const statusShapes={cloud:'<path d="M15 49a14 14 0 0 1-2-28 21 21 0 0 1 38-4 16 16 0 0 1 10 32Z"/><path d="M25 31a12 12 0 0 1 20-3m-2-8 4 10-10-1M46 37a12 12 0 0 1-20 3m2 8-4-10 10 1" fill="none"/>',base:'<ellipse cx="36" cy="15" rx="24" ry="10"/><path d="M12 15v36c0 14 48 14 48 0V15M12 27c0 14 48 14 48 0M12 39c0 14 48 14 48 0"/>',photo:'<rect x="8" y="8" width="56" height="49" rx="6"/><circle cx="49" cy="20" r="5"/><path d="m11 49 18-20 12 12 8-9 12 17Z"/>',ready:'<rect x="13" y="5" width="46" height="56" rx="5"/><path d="m21 19 4 4 7-9m-11 19 4 4 7-9m-11 19 4 4 7-9M37 20h15M37 34h15M37 48h15" fill="none"/>'};
for(const [key,shape] of Object.entries(statusShapes)){const b=panel.querySelector('[data-ap="'+key+'"]');const id='ref-metal-'+key;b.insertAdjacentHTML('beforeend','<svg class="ref-status-icon" viewBox="0 0 72 66" aria-hidden="true"><defs><linearGradient id="'+id+'" x2=".35" y2="1"><stop stop-color="#fff"/><stop offset=".32" stop-color="#a8d6ed"/><stop offset=".56" stop-color="#3b7ba9"/><stop offset=".8" stop-color="#d9f4ff"/><stop offset="1" stop-color="#4788b9"/></linearGradient></defs><g fill="url(#'+id+')" stroke="#d8f5ff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">'+shape+'</g></svg>')}
const tools=document.createElement('div');tools.className='ref-tools';const production=document.createElement('button');production.type='button';production.className='ref-production';production.textContent='Производство · показатели и действия';tools.append(production);shell.append(grid,tools);home.append(shell);
const back=document.createElement('button');back.type='button';back.className='ref-return';back.textContent='Главный экран';home.append(back);
function setReference(on){
 home.classList.toggle('arcticReference',on);home.classList.toggle('arctic124-ready',!on);
 if(on){shell.insertBefore(panel,grid);syncRefArt();syncRefLandscape()}else footer.before(panel);
}
production.onclick=()=>setReference(false);back.onclick=()=>setReference(true);
setReference(true);

})();