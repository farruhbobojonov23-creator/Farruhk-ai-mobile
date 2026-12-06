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
const {local}=JSON.parse(await readFile(resolve(dir,'after-nutrition.json'),'utf8'));
const seed=Object.fromEntries(Object.entries(local).filter(([k])=>['mss-demo-v2','mss-ingredients-v28','mss-ingredients-hidden-v29'].includes(k)));
try{
 browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args,headless:true});
 for(const [width,reduce] of [[320,false],[393,false],[393,true],[844,false]]){
  const ctx=await browser.newContext({viewport:{width,height:840},isMobile:width<600,hasTouch:width<600,reducedMotion:reduce?'reduce':'no-preference'});
  await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await ctx.addInitScript(s=>{if(window.top===window.self)for(const [k,v] of Object.entries(s))localStorage.setItem(k,v)},seed);
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6500);
  await p.goto(url,{waitUntil:'domcontentloaded'});await p.locator('#mssCinema78').waitFor({state:'detached'});
  await p.evaluate(()=>go('library'));const saved=p.locator('#saved'),dish=saved.locator('[data-kind=dish]').first();
  if(width>600){assert.equal(await p.locator('.mss-pro-status:visible').count(),0);assert.ok(await dish.locator('.table-status35>.status35').isVisible());await ctx.close();continue}
  assert.match(await dish.locator('.mss-pro-tag').evaluate(e=>getComputedStyle(e).boxShadow),/0\.26|0\.25/);
  const dishBadge=dish.locator('.mss-pro-status');
  assert.notEqual(await dishBadge.getAttribute('data-tone'),'ok','A dish category is not a readiness check');
  const title=dish.locator('.mss-tile-name');
  await title.click();
  const stage=p.locator('#editor.active .mss-pro-entry-status:not([hidden])');
  await stage.waitFor();const s=stage.locator('.mss-type-label');assert.ok(await s.innerText());
  assert.equal(await s.evaluate(n=>getComputedStyle(n).animationName),reduce?'none':'mssStatusType156');
  const editorTitle=p.locator('#editorDish35');
  assert.ok(await editorTitle.innerText());
  assert.equal(await editorTitle.evaluate(n=>getComputedStyle(n).animationName),reduce?'none':'mssTitleSweep157');
  if(!reduce){assert.equal(await editorTitle.evaluate(n=>getComputedStyle(n).backgroundClip),'text');await p.waitForFunction(()=>!document.querySelector('#editorDish35.mss-title-sweep'))}
  await p.evaluate(()=>{go('ingredients');setBasePane30('raw')});
  const raw=p.locator('#catalogList29');
  assert.ok(await raw.getByRole('button',{name:/Данные проверены · повторить эффект/}).first().isVisible());
  assert.ok(await raw.getByRole('button',{name:/Не заполнено · повторить эффект/}).first().isVisible());
  assert.ok(await raw.getByRole('button',{name:/Требует внимания · повторить эффект/}).first().isVisible());
  const rawTitle=raw.locator('.mss-tile-name').first(),text=await rawTitle.innerText();
  await rawTitle.click();
  assert.equal(await rawTitle.innerText(),text);
  assert.equal(await rawTitle.evaluate(n=>getComputedStyle(n).animationName),reduce?'none':'mssTitleSweep157');
  const ok=raw.locator('.mss-pro-status[data-tone=ok]').first(),word=ok.locator('.mss-type-label');
  await ok.click();assert.equal(await word.evaluate(n=>getComputedStyle(n).animationName),reduce?'none':'mssStatusType156');
  if(!reduce){await p.waitForFunction(()=>!document.querySelector('#catalogList29 .mss-type-label.mss-type-on'));assert.equal(await word.innerText(),'Данные проверены')}
  await p.locator('#pfTab30').click();
  assert.ok(await p.locator('#pfList30 .mss-pro-status:visible').count()>0);
  assert.deepEqual(errors,[]);
  assert.equal(await p.evaluate(()=>localStorage.getItem('mss-demo-v2')),seed['mss-demo-v2']);
  console.log(width,reduce?'reduced motion':'animated','separate category, three state labels, responsive and intact data');
  await ctx.close();
 }
}finally{await browser?.close();server.close()}
