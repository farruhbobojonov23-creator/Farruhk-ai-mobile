import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import chromiumBinary from '@sparticuz/chromium';
const root=fileURLToPath(new URL('./',import.meta.url));
const out=resolve(root,'qa-browser');await mkdir(out,{recursive:true});
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg'};
const baseline=execFileSync('git',['show','797654783be8badb0a57d2602488e45061481804:more-sushi-studio-free/index.html'],{maxBuffer:8*1024*1024});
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
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,acceptDownloads:true});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.accept());
 const templateRequests=[];page.on('request',r=>{if(r.url().endsWith('/template-previews.mjs'))templateRequests.push(r.url())});
 await page.goto(url,{waitUntil:'load'});await page.waitForFunction(()=>typeof window.homeState29==='function'&&document.querySelector('.iceCategories32'));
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
 assert.deepEqual(errors,[]);results.push('no uncaught browser errors');
 console.log('BROWSER QA:',JSON.stringify(results));await writeFile(resolve(out,'report.json'),JSON.stringify({status:'pass',results,comparison},null,2));await context.close();
}finally{await browser?.close();await new Promise(r=>server.close(r))}
