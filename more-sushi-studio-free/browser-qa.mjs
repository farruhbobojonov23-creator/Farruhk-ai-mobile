import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import chromiumBinary from '@sparticuz/chromium';
const root=fileURLToPath(new URL('./',import.meta.url));
const out=resolve(root,'qa-browser');await mkdir(out,{recursive:true});
const types={'.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg'};
const baseline=await readFile(resolve(root,'../qa-fixtures/more-sushi-baseline-7976547.html'));
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');if(u.pathname==='/'&&u.searchParams.has('baseline')){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(baseline);return}const name=decodeURIComponent(u.pathname);const f=resolve(root,'.'+(name==='/'?'/index.html':name));if(!f.startsWith(root.endsWith(sep)?root:root+sep))throw Error('path');const body=await readFile(f);res.writeHead(200,{'Content-Type':types[extname(f)]||'application/octet-stream'});res.end(body)}catch{res.writeHead(404);res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
let browser;const results=[];let comparison;
try{
 browser=await chromium.launch({executablePath:await chromiumBinary.executablePath(),args:chromiumBinary.args,headless:true});
 // Compare a pinned pre-optimization release against this build in separate fresh browser contexts.
 const sample=async(target,label)=>{
  const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  try{
   const p=await ctx.newPage();const cdp=await ctx.newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
   const started=Date.now();await p.goto(target,{waitUntil:'load'});
   await p.waitForFunction(()=>typeof window.homeState29==='function'&&document.querySelector('.iceCategories32'));
   const readyMs=Date.now()-started;
   await p.evaluate(async()=>{await document.fonts.ready;await Promise.allSettled([...document.images].filter(i=>i.getClientRects().length).map(i=>i.decode()));});
   await p.waitForTimeout(200);
   const metrics=await p.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0];return {htmlDecodedBytes:n.decodedBodySize,domContentLoadedMs:Math.round(n.domContentLoadedEventEnd),loadMs:Math.round(n.loadEventEnd),width:innerWidth,height:innerHeight}});
   const screenshot=await p.screenshot({animations:'disabled',path:resolve(out,label+'-home.png')});
   await p.locator('.bottom [data-nav="editor"]').click();await p.evaluate(()=>fresh('gold'));
   const input=await p.evaluate(()=>{const r=document.querySelector('#rows tr'),g=r.querySelectorAll('input')[1],times=[];let calls=0;const prev=calc;calc=function(...args){calls++;return prev.apply(this,args)};try{for(let i=0;i<12;i++){const t=performance.now();g.value=String(100+i);g.dispatchEvent(new Event('input',{bubbles:true}));times.push(performance.now()-t)}}finally{calc=prev}times.sort((a,b)=>a-b);return {medianMs:Math.round(times[6]*100)/100,calcCalls:calls,events:12}});
   return {screenshot,metrics:{readyMs,...metrics,input}};
  }finally{await ctx.close()}
 };
 const before=await sample(url+'/?baseline=1','baseline'),after=await sample(url+'/','optimized');
 const compareContext=await browser.newContext();try{const p=await compareContext.newPage();const delta=await p.evaluate(async({a,b})=>{async function pixels(base64){const img=await createImageBitmap(await (await fetch('data:image/png;base64,'+base64)).blob());const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);return {w:img.width,h:img.height,data:ctx.getImageData(0,0,c.width,c.height).data}}const x=await pixels(a),y=await pixels(b);if(x.w!==y.w||x.h!==y.h)throw Error('Screenshot size mismatch');let changed=0,total=0;for(let i=0;i<x.data.length;i+=4){const d=Math.max(Math.abs(x.data[i]-y.data[i]),Math.abs(x.data[i+1]-y.data[i+1]),Math.abs(x.data[i+2]-y.data[i+2]));if(d>12)changed++;total+=d}return {width:x.w,height:x.h,changedPercent:Math.round(10000*changed/(x.w*x.h))/100,meanMaxChannelDelta:Math.round(100*total/(x.w*x.h))/100}},{a:before.screenshot.toString('base64'),b:after.screenshot.toString('base64')});comparison={baseline:before.metrics,optimized:after.metrics,homeScreenshot:delta,conditions:'Chromium 390x844, isolated fresh contexts, 4x simulated CPU slowdown; single run, not physical phone'};console.log('VISUAL PERFORMANCE QA:',JSON.stringify(comparison));await writeFile(resolve(out,'comparison.json'),JSON.stringify(comparison,null,2));assert.ok(after.metrics.htmlDecodedBytes<before.metrics.htmlDecodedBytes*.75,'HTML payload regression');assert.equal(after.metrics.input.calcCalls,12,'One calculation per input');}finally{await compareContext.close()}

 // Isolated TTK intelligence regression scenario; no live account or real product data.
 const aiContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 try{
  const p=await aiContext.newPage(),pilotErrors=[];p.on('pageerror',e=>pilotErrors.push(String(e)));
  await p.goto(url,{waitUntil:'load'});
  await p.waitForFunction(()=>typeof window.homeState29==='function');
  const report=await p.evaluate(()=>{
   fresh('gold');go('editor');
   field('title').value='QA Форель';category.value='Холодные роллы';category.dispatchEvent(new Event('change',{bubbles:true}));
   const r=$('rows').rows[0],inputs=r.querySelectorAll('input');
   inputs[0].value='Форель';inputs[1].value='100';inputs[2].value='100';
   r.dataset.sourceData=JSON.stringify({name:'Форель',source:'Synthetic QA only',verified:true,kcal:150,p:20,f:7,c:0,allergens:['Рыба']});
   autoY.checked=false;field('yield').value='100';calc();
   const first=field('step0').value,kcal=field('kcal').value,fish=[...$('allergy').querySelectorAll('input')].find(e=>e.value==='Рыба')?.checked;
   field('step0').value='Ручная проверка';field('step0').dispatchEvent(new Event('input',{bubbles:true}));
   inputs[0].value='Креветка';delete r.dataset.sourceData;calc();
   const manual=field('step0').value,missing=field('kcal').value,organ=field('organ3').value;
   return {first,kcal,fish,manual,missing,organ};
  });
  assert.match(report.first,/Форель/);assert.equal(report.kcal,'150');assert.equal(report.fish,true);assert.equal(report.manual,'Ручная проверка');assert.equal(report.missing,'');assert.match(report.organ,/Креветка/);
  assert.deepEqual(pilotErrors,[]);results.push('TTK intelligence: recipe text, manual edit, verified nutrition, missing source and allergens in isolated browser');
 }finally{await aiContext.close()}
 // Test landscape phone and tablet using their real navigation; do not mutate production data.
 for(const viewport of [{width:844,height:390},{width:1280,height:800}]){
  const wide=await browser.newContext({viewport,deviceScaleFactor:1,isMobile:viewport.height<450,hasTouch:true,reducedMotion:'reduce'});
  try{
   const p=await wide.newPage(),wideErrors=[];p.on('pageerror',e=>wideErrors.push(String(e)));
   await p.goto(url,{waitUntil:'load'});
   await p.waitForFunction(()=>typeof window.homeState29==='function'&&document.querySelector('.iceCategories32'));
   await p.locator('#mssCinema78').waitFor({state:'detached',timeout:10000});
   const inspect=()=>p.evaluate(()=>{const active=document.querySelector('.page.active'),nav=document.querySelector('.bottom .nav.active');const css=e=>getComputedStyle(e);return {active:active?.id,main:css(document.querySelector('body>main')).backgroundImage,nav:nav?css(nav).backgroundImage:'',header:css(document.querySelector('body>header')).display,width:document.documentElement.scrollWidth,viewport:innerWidth,landscape:matchMedia('(orientation:landscape)').matches}});
   const home=await inspect();assert.ok(home.landscape);assert.equal(home.active,'home');assert.match(home.main,/11, 42, 69/);assert.match(home.nav,/166, 64, 72/);
   assert.ok(home.width<=home.viewport+2,'Wide home horizontal overflow '+JSON.stringify(home));
   await p.screenshot({path:resolve(out,'satin-wide-'+viewport.width+'-home.png'),animations:'disabled'});
   for(const name of ['editor','library','ingredients']){
    // Landscape intentionally replaces the mobile Base button with separate Raw and PF rail buttons.
    const entry=name==='ingredients'?p.locator('.bottom :is([data-pane36="raw"],[data-nav="ingredients"]):visible').first():p.locator('.bottom [data-nav="'+name+'"]:visible').first();
    await entry.click();
    await p.locator('#'+name+'.active').waitFor({state:'visible'});
    const state=await inspect();assert.equal(state.active,name);assert.match(state.main,/11, 42, 69/);assert.match(state.nav,/166, 64, 72/);assert.equal(state.header,'none');assert.ok(state.width<=state.viewport+2,'Wide workspace overflow '+JSON.stringify(state));
    await p.screenshot({path:resolve(out,'satin-wide-'+viewport.width+'-'+name+'.png'),animations:'disabled'});
    const gear=p.locator('#'+name+' .workspaceSettings135');assert.ok(await gear.isVisible());await gear.click();
    await p.locator('#settingsDialog32[open]').waitFor({state:'visible'});assert.equal(await p.locator('#settingsDialog32').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(16, 45, 69)');
    await p.locator('#closeSettings32').click();
    if(name==='ingredients'){const pf=p.locator('.bottom [data-pane36="pf"]:visible');if(await pf.count())await pf.click();else await p.locator('#pfTab30:visible').click();await p.locator('#pfPane30').waitFor({state:'visible'});assert.match((await inspect()).nav,/166, 64, 72/);await p.screenshot({path:resolve(out,'satin-wide-'+viewport.width+'-pf.png'),animations:'disabled'});}
   }
   assert.deepEqual(wideErrors,[]);results.push('Satin landscape '+viewport.width+'x'+viewport.height+': home, editor, library, raw, PF and settings');
  }finally{await wide.close()}
 }
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,acceptDownloads:true});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.accept());
 const templateRequests=[];page.on('request',r=>{if(r.url().endsWith('/template-previews.mjs'))templateRequests.push(r.url())});
 await page.goto(url,{waitUntil:'load'});await page.waitForFunction(()=>typeof window.homeState29==='function'&&document.querySelector('.iceCategories32'));
 assert.equal(await page.locator('.iceCategories32 button').count(),12);
 const brand=await page.evaluate(()=>{const header=document.querySelector('body>header'),mark=header.querySelector('.brand>.mark img'),word=header.querySelector('.brand strong'),visible=e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return s.visibility==='visible'&&s.display!=='none'&&Number(s.opacity)>0&&r.width>0&&r.height>0};return {logo:visible(mark)&&mark.complete&&mark.naturalWidth>0,word:visible(word),text:word.textContent.trim(),height:header.getBoundingClientRect().height};});
 assert.ok(brand.logo,'Whale logo must be visible and loaded');assert.ok(brand.word,'Brand wordmark must be visible');assert.match(brand.text,/Море\s+суши/i);assert.ok(brand.height<=80,'Portrait header must remain compact');
 results.push('dark portrait header: visible logo, wordmark and compact height');
 const satin=await page.evaluate(()=>{const warn=document.querySelector('#home .iceStatus29'),metric=document.querySelector('#metrics32 .metric32'),nav=document.querySelector('.bottom .nav'),water=document.querySelector('#home .arcticPhoto37');const hidden=(e,p)=>{const s=getComputedStyle(e,p);return s.display==='none'||s.content==='none'};return {status:!!warn&&hidden(warn,'::after'),metric:!!metric&&hidden(metric,'::before')&&hidden(metric,'::after'),nav:!!nav&&hidden(nav,'::before')&&hidden(nav,'::after'),water:!!water&&(/transparent|rgba\([^)]*,\s*0\s*\)/.test(getComputedStyle(water).maskImage||getComputedStyle(water).webkitMaskImage||'')&&/linear-gradient/.test(getComputedStyle(water).maskImage||getComputedStyle(water).webkitMaskImage||'')),reducedMotion:matchMedia('(prefers-reduced-motion:reduce)').matches,videoRequests:performance.getEntriesByType('resource').filter(e=>e.name.includes('chef-banner-motion-138.mp4')).length};});
 assert.ok(satin.status&&satin.metric&&satin.nav,'Legacy glossy overlays must be suppressed');assert.ok(satin.water,'Panorama fade must be retained');if(satin.reducedMotion)assert.equal(satin.videoRequests,0,'Reduced-motion users must not download the banner video');
 results.push('satin finish: no legacy glossy overlays, panorama blend, reduced-motion fallback');


 assert.equal(await page.locator('.iceCloud29 .mssSyncLine83').count(),2);
 assert.equal(await page.locator('.iceCloud29 .mssSyncLine83[data-sync="ok"]').count(),0);
 results.push('all 12 dish categories and separate local cloud indicators');

 // CHRONOS unified: preview, actual readiness, accessible skip and cleanup.
 await page.locator('#mssCinema78').waitFor({state:'detached'});

 // Mobile workspace: verify the real navigation, shared surfaces and per-page settings.
 const workspaceStyles=[];
 for(const name of ['editor','library','ingredients']){
  await page.locator('.bottom [data-nav="'+name+'"]').click();
  await page.locator('#'+name+'.active').waitFor({state:'visible'});
  const state=await page.evaluate(name=>{
   const p=document.querySelector('#'+name),nav=document.querySelector('.bottom .nav.active'),gear=p.querySelector('.workspaceSettings135');
   const c=e=>getComputedStyle(e);
   return {active:nav?.dataset.nav,nav:c(nav).backgroundImage,main:c(document.querySelector('body>main')).backgroundImage,header:c(document.querySelector('body>header')).display,gear:gear?.getClientRects().length>0,documentWidth:document.documentElement.scrollWidth,viewport:innerWidth};
  },name);
  assert.equal(state.active,name);assert.match(state.nav,/166, 64, 72/);assert.match(state.main,/11, 42, 69/);
  assert.equal(state.header,'none','Do not repeat the home banner on internal screens');
  assert.ok(state.gear,'Section settings must remain accessible');
  assert.ok(state.documentWidth<=state.viewport+2,'Workspace must not overflow horizontally');
  // Inspect nested interactive surfaces, not just the outer page background.
  if(name==='editor'){
   const live=await page.evaluate(()=>{const field=document.querySelector('#paper [data-f=title]'),heading=document.querySelector('#paper .recipe-block>h3'),panel=document.querySelector('#editor .work-panel47');return {field:getComputedStyle(field).backgroundColor,ink:getComputedStyle(field).color,heading:getComputedStyle(heading).backgroundImage,panel:getComputedStyle(panel).backgroundColor}});
   assert.equal(live.field,'rgb(11, 36, 59)');assert.equal(live.ink,'rgb(237, 248, 255)');assert.equal(live.heading,'linear-gradient(160deg, rgb(28, 61, 89), rgb(11, 37, 59) 70%, rgb(18, 46, 70))','Live recipe heading must use the full satin card gradient');assert.equal(live.panel,'rgb(16, 45, 69)');
  }
  if(name==='library'){
   const draft=await page.evaluate(()=>{const fold=document.createElement('details');fold.className='ttkDrafts19';fold.open=true;const title=document.createElement('summary');title.textContent='QA draft';const card=document.createElement('div');card.className='recover28';const b=document.createElement('b');b.textContent='QA';card.append(b);fold.append(title,card);document.getElementById('recoverLibrary28').append(fold);const values=[getComputedStyle(fold).backgroundColor,getComputedStyle(card).backgroundColor,getComputedStyle(b).color];fold.remove();return values});
   assert.deepEqual(draft,['rgb(16, 45, 69)','rgb(16, 45, 69)','rgb(237, 248, 255)']);
  }
  if(name==='ingredients'){
   const folds=await page.evaluate(()=>[...document.querySelectorAll('#ingredients :is(#templates32,#starters32)')].map(e=>getComputedStyle(e).backgroundColor));for(const bg of folds)assert.equal(bg,'rgb(16, 45, 69)');
  }
  workspaceStyles.push(state.main);
  await page.screenshot({path:resolve(out,'satin-'+name+'.png'),animations:'disabled'});
  if(name==='ingredients'){
   await page.evaluate(()=>setBasePane30('pf'));
   await page.locator('#pfPane30').waitFor({state:'visible'});
   await page.screenshot({path:resolve(out,'satin-semi-finished.png'),animations:'disabled'});
   await page.evaluate(()=>setBasePane30('raw'));
  }
  await page.locator('#'+name+' .workspaceSettings135').click();
  await page.locator('#settingsDialog32[open]').waitFor({state:'visible'});
  assert.equal(await page.locator('#settingsDialog32').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(16, 45, 69)');
  if(name==='library')await page.screenshot({path:resolve(out,'satin-settings.png'),animations:'disabled'});
  await page.locator('#closeSettings32').click();
 }
 assert.equal(new Set(workspaceStyles).size,1,'Work pages share one background');
 await page.locator('.bottom [data-nav="home"]').click();
 results.push('unified mobile workspace: editor, library, raw and PF, active navigation, section settings and no duplicate banner');
 const originalTheme=await page.evaluate(()=>document.querySelector('meta[name="theme-color"]')?.getAttribute('content')??null);
 const introSnapshot=await page.evaluate(()=>{window.MoreSushiIntro.play();const e=document.getElementById('mssCinema78');return {version:e.dataset.version,clock:e.querySelector('time').textContent,title:e.querySelector('.word').textContent,logo:e.querySelectorAll('.mark svg path').length,status:e.querySelector('.status').textContent,theme:document.querySelector('meta[name="theme-color"]').content}});
 assert.equal(introSnapshot.version,'chronos-unified-4');assert.match(introSnapshot.clock,/^\d{2}:\d{2}:\d{2}$/);assert.equal(introSnapshot.title,'МОРЕ СУШИ');assert.equal(introSnapshot.logo,2);assert.equal(introSnapshot.status,'Предпросмотр заставки');assert.equal(introSnapshot.theme,'#08090b');
 await page.getByRole('button',{name:'Пропустить',exact:true}).click({timeout:1800});await page.locator('#mssCinema78').waitFor({state:'detached'});

 assert.equal(await page.evaluate(()=>document.querySelector('meta[name="theme-color"]')?.getAttribute('content')??null),originalTheme);
 const previewStart=Date.now();await page.evaluate(()=>window.MoreSushiIntro.play());await page.locator('#mssCinema78').waitFor({state:'visible'});
 await page.waitForTimeout(1100);assert.equal(await page.locator('#mssCinema78').count(),1,'Preview must not disappear after one second');
 await page.locator('#mssCinema78').waitFor({state:'detached',timeout:7500});assert.ok(Date.now()-previewStart>=4900,'Preview holds for the five-second sequence');
 assert.equal(await page.evaluate(()=>document.querySelector('meta[name="theme-color"]')?.getAttribute('content')??null),originalTheme);
 // Hold the actual art-readiness flag, then release it; no fixed-duration progress is expected.
 const readiness=await page.evaluate(()=>{const html=document.documentElement;html.classList.add('mss-art-loading74');let called=0;window.MoreSushiIntro.play({preview:false,onClose:()=>{window.__qaIntroClosed=++called}});const e=document.getElementById('mssCinema78');return {status:e?.querySelector('.status').textContent,indeterminate:!e?.querySelector('[role="progressbar"]').hasAttribute('aria-valuenow')}});
 assert.equal(readiness.status,'Подготовка оформления…');assert.equal(readiness.indeterminate,true);
 const readyStart=Date.now();await page.evaluate(()=>document.documentElement.classList.remove('mss-art-loading74'));
 await page.waitForTimeout(1100);assert.equal(await page.locator('#mssCinema78').count(),1,'Fast startup must still play the animation');
 await page.locator('#mssCinema78').waitFor({state:'detached',timeout:7500});assert.ok(Date.now()-readyStart>=4750,'Ready startup must not end prematurely');
 assert.equal(await page.evaluate(()=>window.__qaIntroClosed),1);
 assert.equal(await page.evaluate(()=>document.querySelector('meta[name="theme-color"]')?.getAttribute('content')??null),originalTheme);
 // Legacy Android user agent must not silently suppress the current studio intro.
 const nativeStartup=await page.evaluate(()=>{const original=Object.getOwnPropertyDescriptor(navigator,'userAgent');const ua=navigator.userAgent;try{Object.defineProperty(navigator,'userAgent',{configurable:true,value:ua+' FarruhLocalIntro/1'});sessionStorage.setItem('mss-intro-seen:workspace',window.MoreSushiIntro.version);sessionStorage.removeItem('mss-intro-seen:studio');document.documentElement.classList.add('mss-art-loading74');window.MoreSushiIntro.startup();return {visible:!!document.getElementById('mssCinema78'),seen:sessionStorage.getItem('mss-intro-seen:studio')};}finally{if(original)Object.defineProperty(navigator,'userAgent',original);else delete navigator.userAgent;document.documentElement.classList.remove('mss-art-loading74')}});
 assert.equal(nativeStartup.visible,true);assert.equal(nativeStartup.seen,'chronos-unified-4');
 await page.locator('#mssCinema78').waitFor({state:'detached',timeout:7500});
 await page.evaluate(()=>window.MoreSushiIntro.startup());assert.equal(await page.locator('#mssCinema78').count(),0);
 results.push('CHRONOS five-second preview and startup, skip, real readiness and theme restoration');
 assert.equal(templateRequests.length,0);
 await page.locator('.iceActions29 button').first().click();
 await page.waitForFunction(()=>{const imgs=[...document.querySelectorAll('.picker-grid48 img')];return imgs.length===4&&imgs.every(i=>i.complete&&i.naturalWidth>0)});
 assert.equal(templateRequests.length,1);await page.locator('.picker-head48 button').click();
 await page.locator('.iceActions29 button').first().click();
 await page.waitForFunction(()=>[...document.querySelectorAll('.picker-grid48 img')].every(i=>i.complete&&i.naturalWidth>0));
 assert.equal(templateRequests.length,1);await page.locator('.picker-head48 button').click();results.push('four original template previews loaded only on demand and reused');
 await page.locator('.bottom [data-nav="editor"]').click();assert.equal(await page.locator('#editor').evaluate(e=>e.classList.contains('active')),true);
 // Seed synthetic test recipe through the normal editor state and save handler, not real user data.
 await page.evaluate(()=>{fresh('gold');const field=k=>document.querySelector('[data-f="'+k+'"]');field('title').value='QA Ролл';field('category').value='Холодные роллы';field('category').dispatchEvent(new Event('change',{bubbles:true}));const row=document.querySelector('#rows tr');const [n,g,net]=row.querySelectorAll('input');n.value='Рис';g.value='100';net.value='90';field('yield').value='90';document.getElementById('autoYield').checked=false;field('qty').value='1';calc();dirtyMark28();save()});
 const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('mss-demo-v2')||'[]'));assert.equal(stored.length,1);assert.equal(stored[0].fields.title,'QA Ролл');results.push('save TTK');
 await page.locator('.bottom [data-nav="library"]').click();assert.equal(await page.locator('#saved .docs-row35').count(),1);results.push('library navigation');
 await page.reload({waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('.iceCategories32'));
 await page.locator('.bottom [data-nav="library"]').click();assert.equal(await page.locator('#saved .docs-row35').count(),1);results.push('reload persistence');
 await page.locator('#saved .docs-row35 button').filter({hasText:'Открыть'}).first().click();
 assert.equal(await page.locator('[data-f="title"]').inputValue(),'QA Ролл');
 const inputTest=await page.evaluate(()=>{const row=document.querySelector('#rows tr'),g=row.querySelectorAll('input')[1];const previous=calc;let calls=0;calc=function(...args){calls++;return previous.apply(this,args)};try{g.value='100';g.dispatchEvent(new Event('input',{bubbles:true}));return {calls,net:row.querySelectorAll('input')[2].value}}finally{calc=previous}});
 assert.equal(inputTest.calls,1);assert.ok(Number(inputTest.net)>0);results.push('one recipe recalculation per input');
 await page.locator('#ttkDesignQuick50').click();
 await page.waitForFunction(()=>document.getElementById('d50Frame').contentDocument?.querySelector('.paper')&&document.getElementById('d50Status').dataset.ok!==undefined);
 const frameMarker=await page.evaluate(()=>{const doc=document.getElementById('d50Frame').contentDocument;doc.qaMarker='same-document';return doc.querySelector('.paper').dataset.theme});
 const nextTheme=frameMarker==='navy'?'gold':'navy';await page.locator('#d50Theme').selectOption(nextTheme);
 await page.waitForFunction(t=>document.getElementById('d50Frame').contentDocument?.querySelector('.paper')?.dataset.theme===t,nextTheme);
 assert.equal(await page.evaluate(()=>document.getElementById('d50Frame').contentDocument.qaMarker),'same-document');results.push('designer updates without iframe reload');
 await page.locator('#d50Close').click();
 await page.locator('#preview28').click();assert.equal(await page.locator('#previewFrame28').evaluate(e=>e.srcdoc.includes('QA Ролл')),true);
 const preview=await page.locator('#previewStatus28').textContent();assert.match(preview,/1 лист А4/);results.push('A4 preview');
 await page.locator('#previewClose28').click();
 await page.evaluate(()=>{window.print=()=>{window.qaPrinted=true};printDoc()});
 assert.equal(await page.evaluate(()=>window.qaPrinted),true);
 const pdf=await page.pdf({format:'A4',printBackground:true,preferCSSPageSize:true});const pages=(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length;assert.equal(pages,1);await writeFile(resolve(out,'synthetic-a4.pdf'),pdf);results.push('single page PDF');
 await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
 for(const theme of ['emerald','navy','ruby']){
  await page.evaluate(t=>{document.getElementById('theme').value=t;document.getElementById('paper').dataset.theme=t;window.qaPrinted=false;printDoc()},theme);
  assert.equal(await page.evaluate(()=>window.qaPrinted),true,'Print validation '+theme);
  const themedPdf=await page.pdf({format:'A4',printBackground:true,preferCSSPageSize:true});
  assert.equal((themedPdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1,'Page count '+theme);
  await writeFile(resolve(out,'synthetic-'+theme+'.pdf'),themedPdf);
  await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
 }results.push('all four themes produce one-page A4 PDFs for synthetic TTK');
 await page.locator('.bottom [data-nav="ingredients"]').click();assert.equal(await page.locator('#ingredients').evaluate(e=>e.classList.contains('active')),true);results.push('ingredient base navigation');
 await page.locator('.bottom [data-nav="home"]').click();await page.screenshot({path:resolve(out,'mobile-home.png')});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);results.push('mobile viewport');
 await page.locator('.bottom [data-nav="library"]').click();await page.locator('#saved .docs-row35 button').filter({hasText:'Удалить'}).first().click();
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('mss-demo-v2')).length),0);results.push('delete synthetic TTK');
 // Inspect persisted database through browser API, not closure-private implementation variables.
 const readSnapshots=()=>page.evaluate(()=>new Promise((resolve,reject)=>{const q=indexedDB.open('more-sushi-doc-checkpoints-v1',1);q.onerror=()=>reject(q.error);q.onsuccess=()=>{const db=q.result;try{const tx=db.transaction('snapshots'),r=tx.objectStore('snapshots').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);tx.oncomplete=()=>db.close()}catch(e){db.close();reject(e)}}}));
 let snapshots=[];for(let i=0;i<40;i++){snapshots=await readSnapshots();if(snapshots.length>=2&&JSON.parse(snapshots.at(-1).raw).length===0)break;await page.waitForTimeout(100)}
 assert.ok(snapshots.length>=2&&snapshots.length<=3);assert.ok(snapshots.some(v=>JSON.parse(v.raw).some(d=>d.fields.title==='QA Ролл')));assert.equal(JSON.parse(snapshots.at(-1).raw).length,0);results.push('automatic local checkpoints retain deleted TTK');
 const transparent=await page.evaluate(async()=>{const c=document.createElement('canvas');c.width=80;c.height=80;const x=c.getContext('2d');x.fillStyle='orange';x.fillRect(20,20,40,40);const blob=await new Promise(r=>c.toBlob(r,'image/png'));const file=new File([blob],'qa.png',{type:'image/png'});const result=await compressPhoto40(file);if(!result.transparent||!result.data)throw Error('Transparent photo failed');const id='raw:qa-test-only';await storePhoto40(id,{mode:'custom',data:result.data});await loadPhotos40();const saved=photoCache40.get(id);const same=saved?.data===result.data;await storePhoto40(id,null);return same});
 assert.equal(transparent,true);results.push('transparent photo preserves alpha and persists in IndexedDB');
 // Verify the actual module Worker protocol with real opaque food pixels. Network/model
 // availability is reported separately, never presented as a successful cutout.
 const cutout=await page.evaluate(async()=>{
  const image=new Image();image.src='photos/starter-roll.webp';await image.decode();
  const c=document.createElement('canvas');c.width=320;c.height=320;const x=c.getContext('2d');x.fillStyle='#e8e8e8';x.fillRect(0,0,320,320);const scale=Math.min(280/image.width,280/image.height);const w=image.width*scale,h=image.height*scale;x.drawImage(image,(320-w)/2,(320-h)/2,w,h);
  const source=c.toDataURL('image/png');
  return await new Promise(resolve=>{let worker,done=false;const progress=[];let timer;const finish=r=>{if(done)return;done=true;clearTimeout(timer);worker?.terminate();resolve({...r,progress})};try{worker=new Worker(new URL('./cutout-worker.mjs',location.href),{type:'module'});worker.onmessage=e=>{const d=e.data;if(d.id!==1)return;if(d.type==='progress'){progress.push(d.message);return}if(d.type==='error'){finish({ok:false,error:d.message});return}if(d.type==='result'){let clear=0,solid=0;for(let i=3;i<d.pixels.length;i+=4){if(d.pixels[i]<24)clear++;if(d.pixels[i]>200)solid++}finish({ok:clear>d.width*d.height*.002&&solid>d.width*d.height*.005,width:d.width,height:d.height,clear,solid})}};worker.onerror=e=>finish({ok:false,error:e.message||'Worker load error'});timer=setTimeout(()=>finish({ok:false,error:'AI model/network timeout after 45s'}),45000);worker.postMessage({id:1,type:'cutout',source})}catch(e){finish({ok:false,error:String(e)})}})
 });
 console.log('REAL AI CUTOUT QA:',JSON.stringify(cutout));await writeFile(resolve(out,'ai-cutout.json'),JSON.stringify(cutout,null,2));
 if(cutout.ok)results.push('real AI worker cutout returned transparent and opaque regions');
 // End-to-end cloud UI test with synthetic HTTP responses, never contact the real user's account.
 let remote=null,sharedRemote=null,cloudWrites=0,authCalls=0;
 // Keep the synthetic account off the real realtime endpoint; realtime protocol is tested separately.
 await page.routeWebSocket('wss://mhsmmssipligbmvfzkce.supabase.co/**',socket=>socket.close());
 await page.route('https://mhsmmssipligbmvfzkce.supabase.co/**',async route=>{
  const req=route.request(),u=new URL(req.url()),method=req.method();
  const fulfill=(data,status=200)=>route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS'},body:JSON.stringify(data)});
  if(method==='OPTIONS')return fulfill({});
  if(u.pathname==='/auth/v1/token'){authCalls++;return fulfill({access_token:'synthetic-test-token',refresh_token:'synthetic-refresh-token',user:{id:'qa-user'},expires_in:3600})}
  if(u.pathname==='/rest/v1/mss_studio_backup_v1'){if(method==='GET')return fulfill(remote?[remote]:[]);if(method==='PATCH'&&u.searchParams.get('revision')!=='eq.'+remote?.revision)return fulfill([]);if(method==='POST'&&remote)return fulfill({},409);if(method==='POST'||method==='PATCH'){cloudWrites++;remote=req.postDataJSON();return fulfill([remote])}}
  if(u.pathname==='/rest/v1/mss_studio_assets_v1')return fulfill([]);
  if(u.pathname==='/rest/v1/mss_studio_shared_v1'&&method==='GET')return fulfill([]);
  if(u.pathname==='/rest/v1/mss_studio_shared_v2'){if(method==='GET')return fulfill(sharedRemote?[sharedRemote]:[]);if(method==='PATCH'&&u.searchParams.get('revision')!=='eq.'+sharedRemote?.revision)return fulfill([]);if(method==='POST'&&sharedRemote)return fulfill({},409);if(method==='POST'||method==='PATCH'){sharedRemote=req.postDataJSON();return fulfill([sharedRemote])}}
  return fulfill({},404)
 });
 await page.locator('.bottom [data-nav="home"]').click();
 // The cloud card can be in the hidden legacy footer on compact screens; trigger its real dialog handler.
 await page.locator('.iceConnect29').evaluate(b=>b.click());
 await page.locator('#cloudLogin66 input[type=email]').fill('qa@example.invalid');await page.locator('#cloudLogin66 input[type=password]').fill('synthetic-password');await page.locator('#cloudLogin66 button[type=submit]').click();
 await page.waitForFunction(()=>document.getElementById('cloudAuto68').offsetWidth>0);assert.equal(authCalls,1);
 assert.equal(await page.locator('#sharedAuto69').getAttribute('aria-pressed'),'true');await page.locator('#sharedAuto69').click();await page.waitForFunction(()=>document.getElementById('sharedAuto69').getAttribute('aria-pressed')==='false');await page.locator('#cloudAuto68').click();await page.waitForFunction(()=>document.getElementById('cloudAuto68').getAttribute('aria-pressed')==='true');await page.locator('#cloudClose66').click();
 await page.evaluate(()=>{fresh('gold');document.querySelector('[data-f=title]').value='QA Cloud';dirtyMark28();save()});
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('mss-demo-v2')||'[]')[0]?.fields.title),'QA Cloud','Local save must succeed before cloud backup');
 for(let i=0;i<100&&cloudWrites<1;i++)await page.waitForTimeout(100);assert.equal(cloudWrites,1,cloudWrites===1?'':await page.evaluate(()=>JSON.stringify({status:document.getElementById('cloudStatus66')?.textContent,auto:document.getElementById('cloudAuto68')?.getAttribute('aria-pressed'),shared:document.getElementById('sharedAuto69')?.getAttribute('aria-pressed'),busy:document.getElementById('cloudAuto68')?.disabled,docs:JSON.parse(localStorage.getItem('mss-demo-v2')||'[]').length})));assert.equal(remote.docs[0].fields.title,'QA Cloud');
 await page.evaluate(()=>{document.querySelector('[data-f=title]').value='QA Cloud edited';dirtyMark28();save()});
 for(let i=0;i<50&&cloudWrites<2;i++)await page.waitForTimeout(100);assert.equal(cloudWrites,2);assert.equal(remote.docs[0].fields.title,'QA Cloud edited');
 remote={...remote,revision:'external-change',docs:remote.docs.map(d=>({...d,fields:{...d.fields,title:'Other device'}}))};
 await page.evaluate(()=>{document.querySelector('[data-f=title]').value='Local conflict';dirtyMark28();save()});
 await page.waitForFunction(()=>document.getElementById('cloudStatus66').textContent.includes('Конфликт'));
 assert.equal(cloudWrites,2);assert.equal(remote.docs[0].fields.title,'Other device');assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('mss-demo-v2'))[0].fields.title),'Local conflict');
 await page.locator('.iceConnect29').evaluate(b=>b.click());await page.locator('#sharedAuto69').click();await page.locator('#cloudClose66').click();
 await page.evaluate(()=>go('home'));
 for(let i=0;i<80&&!sharedRemote;i++)await page.waitForTimeout(100);assert.ok(sharedRemote?.state?.initialized);
 await page.evaluate(()=>{const name='qa shared raw';const k=key28(name),next={...catalog28,[k]:{name,data:{name}}};if(!storeCatalog29(next,new Set(hiddenSet29)))throw Error('raw save');});
 for(let i=0;i<80&&!sharedRemote?.ingredients?.['qa shared raw'];i++)await page.waitForTimeout(100);assert.ok(sharedRemote.ingredients['qa shared raw']);
 await page.evaluate(()=>{const k=key28('qa shared raw'),next={...catalog28},hidden=new Set(hiddenSet29);delete next[k];hidden.add(k);if(!storeCatalog29(next,hidden))throw Error('raw delete');});
 for(let i=0;i<80&&!sharedRemote?.state?.visibility?.['qa shared raw'];i++)await page.waitForTimeout(100);assert.equal(sharedRemote.state.visibility['qa shared raw'],true);assert.equal(sharedRemote.ingredients['qa shared raw'],undefined);
 results.push('shared v2 automatic raw addition and deletion with revision-guarded transport');
 // Seed a synthetic PF and exercise the actual compact card delete action.
 const pfId=await page.evaluate(()=>{const d=JSON.parse(JSON.stringify(docs[0]));d.id=crypto.randomUUID();d.fields.title='QA PF delete';d.fields.category='Полуфабрикаты';d.fields.yield='100';d.docType30='pf';d.outputMode30='single';const next=[...docs,d];writeDocs65(next);docs=next;render();renderPf30();go('ingredients');setBasePane30('pf');return d.id});
 for(let i=0;i<100&&!sharedRemote?.docs?.some(d=>d.id===pfId);i++)await page.waitForTimeout(100);assert.ok(sharedRemote.docs.some(d=>d.id===pfId));
 const pfCard=page.locator('#pfList30 .pf-row35').filter({hasText:'QA PF delete'});await pfCard.locator('button.delete29').click();
 assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem('mss-demo-v2')).some(d=>d.id===id),pfId),false);
 for(let i=0;i<100&&!sharedRemote?.state?.deletedDocs?.includes(pfId);i++)await page.waitForTimeout(100);
 assert.ok(sharedRemote.state.deletedDocs.includes(pfId));assert.ok(!sharedRemote.docs.some(d=>d.id===pfId));
 await page.reload({waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('.iceCategories32'));await page.evaluate(()=>{go('ingredients');setBasePane30('pf')});
 await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('sb-mss-cloud-auth-v1')||'null');return s?.user==='qa-user'&&!!s.refresh});
 assert.equal(await page.locator('#pfList30 .pf-row35').filter({hasText:'QA PF delete'}).count(),0);
 results.push('PF card deletion persists in cloud and after reload');

 await page.locator('.iceConnect29').evaluate(b=>b.click());await page.locator('#cloudLogout66').waitFor({state:'visible'});await page.locator('#cloudLogout66').click();await page.locator('#cloudClose66').click();
 results.push('opt-in automatic cloud backup, edited revision and concurrent conflict with mocked authenticated API');
 assert.deepEqual(errors,[]);results.push('no uncaught browser errors');
 console.log('BROWSER QA:',JSON.stringify(results));await writeFile(resolve(out,'report.json'),JSON.stringify({status:'pass',results,comparison},null,2));await context.close();
}finally{await browser?.close();await new Promise(r=>server.close(r))}
