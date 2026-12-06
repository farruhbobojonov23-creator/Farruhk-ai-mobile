import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve,dirname,extname,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const root=dirname(fileURLToPath(import.meta.url));
const require=createRequire(process.env.MSS_QA_DEPS?pathToFileURL(resolve(process.env.MSS_QA_DEPS,'package.json')):import.meta.url);
const {chromium}=require('playwright-core');
const {default:binary}=await import(pathToFileURL(require.resolve('@sparticuz/chromium')));
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.mjs':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
const server=createServer(async(req,res)=>{try{
 const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 const file=resolve(root,'.'+(path==='/'?'/index.html':path));
 if(!file.startsWith(root+sep))throw Error('path');
 const contents=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(contents)
}catch{res.writeHead(404);res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
let browser;
const dir=process.env.MSS_LINK_FIXTURES;
if(!dir){server.close();process.exit(0)}
const {local,photos}=JSON.parse(await readFile(resolve(dir,'after-nutrition.json'),'utf8'));
const seed=Object.fromEntries(Object.entries(local).filter(([k])=>['mss-demo-v2','mss-ingredients-v28','mss-ingredients-hidden-v29'].includes(k)));
const main='body>main';
try{
 browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args,headless:true});
 for(const [width,height,reduced,cols] of [[393,840,false,2],[820,1040,false,3],[960,660,false,4],[393,840,true,2],[1180,820,false,4],[1180,850,false,4],[1440,900,false,4]]){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:width<1180||height===820,hasTouch:width<1180||height===820,reducedMotion:reduced?'reduce':'no-preference'});
  await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await ctx.addInitScript(s=>{if(window.top===window.self)for(const [k,v] of Object.entries(s))localStorage.setItem(k,v)},seed);
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(7000);
  await p.goto(url,{waitUntil:'domcontentloaded'});await p.locator('#mssCinema78').waitFor({state:'detached'});
  await p.evaluate(async set=>{await loadPhotos40();for(const v of set)photoCache40.set(v.id,{mode:v.mode,data:v.data});go('library')},photos);
  if(!cols){assert.equal(await p.locator('.mss-tile-name:visible').count(),0);await ctx.close();continue}
  const colors={raw:'rgb(165, 222, 255)',pf:'rgb(255, 224, 161)',dish:'rgb(174, 248, 210)'};
  const check=async(root,kind)=>{
   const list=p.locator(root),tile=list.locator('.mss-pro-card[data-mss-catalog-kind='+kind+']').first();
   const columns=await list.evaluate(e=>getComputedStyle(e).gridTemplateColumns.trim().split(/\s+/).length);
   assert.equal(columns,cols);
   const visible=await tile.locator('.mss-pro-primary').isVisible();assert.equal(visible,true);
   assert.equal(await tile.locator('.mss-tile-name').evaluate(e=>getComputedStyle(e).color),colors[kind]);
  };
  await check('#saved','dish');await check('#saved','pf');
  if(width===1180&&height===850){
   await p.locator('.bottom [data-pane36=pf]').waitFor({state:'visible'});
   const overflow=await p.locator('#saved .mss-pro-card').evaluateAll(a=>a.filter(e=>e.scrollWidth>e.clientWidth+2).length);
   assert.equal(overflow,0);
  }
  const target=p.locator('#saved .mss-pro-card').nth(28),label=target.locator('.mss-tile-name'),name=await label.textContent();
  // Scroll until only part of the card is visible. No click on this card at any stage.
  await target.evaluate(e=>{const r=e.getBoundingClientRect(),m=document.querySelector('body>main');m.scrollTop+=r.top-m.getBoundingClientRect().bottom+r.height/2});
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  assert.equal(await label.getAttribute('data-mss-typing'),null);
  // Now scroll far enough to show the complete card.
  await target.evaluate(e=>{const r=e.getBoundingClientRect(),m=document.querySelector('body>main');m.scrollTop+=r.top-m.getBoundingClientRect().top-12});
  if(!reduced){
   await target.locator('.mss-tile-name[data-mss-typing]').waitFor({state:'attached'});
   assert.equal(await label.textContent(),name);assert.ok(await label.locator('.mss-title-letter[data-pending]').count()>0);
   await target.locator('.mss-tile-name[data-mss-typing]').waitFor({state:'detached'});
   assert.equal(await label.innerText(),name);
  }else{
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   assert.equal(await label.getAttribute('data-mss-typing'),null);
   assert.equal(await label.innerText(),name);
  }
  await p.locator(main).evaluate(e=>e.scrollTop=0);
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await target.evaluate(e=>{const r=e.getBoundingClientRect(),m=document.querySelector('body>main');m.scrollTop+=r.top-m.getBoundingClientRect().top-12});
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  assert.equal(await label.getAttribute('data-mss-typing'),null);
  await p.evaluate(()=>{go('ingredients');setBasePane30('pf')});await check('#pfList30','pf');
  const actions=p.locator('#pfList30 .mss-pro-actions').first();
  await actions.getByRole('button',{name:/Действия:/}).click();
  const menu=p.locator('.mss-pro-dialog[open]');
  assert.equal(await menu.locator('.mss-pro-menu button').first().innerText(),'Фото');
  assert.equal(await menu.locator('.mss-pro-menu button').last().innerText(),'Удалить');
  await menu.getByRole('button',{name:'Закрыть',exact:true}).click();
  await p.locator('#rawTab30').click();await check('#catalogList29','raw');
  assert.equal(await p.evaluate(()=>localStorage.getItem('mss-demo-v2')),seed['mss-demo-v2']);
  assert.deepEqual(errors,[]);
  console.log(width,height,reduced?'reduced':'animated',cols+' columns, enters once without clicks, colors and menu verified');
  await ctx.close();
 }
}finally{await browser?.close();server.close()}
