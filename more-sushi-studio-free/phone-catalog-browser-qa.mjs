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
try{
 browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args,headless:true});
 for(const [width,file,needed] of [[320,'after-nutrition.json',0],[360,'latest.json',3],[393,'after-nutrition.json',0],[1180,'after-nutrition.json',0]]){
  const raw=JSON.parse(await readFile(resolve(dir,file),'utf8')).local['mss-demo-v2'];
  const ctx=await browser.newContext({viewport:{width,height:830},isMobile:width<600,hasTouch:width<600,reducedMotion:'reduce'});
  await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await ctx.addInitScript(s=>{if(window.top===window.self)localStorage.setItem('mss-demo-v2',s)},raw);
  const p=await ctx.newPage();p.setDefaultTimeout(5500);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url,{waitUntil:'domcontentloaded'});await p.locator('#mssCinema78').waitFor({state:'detached'});
  const columns=async s=>await p.locator(s).evaluate(n=>getComputedStyle(n).gridTemplateColumns);
  const two=async s=>assert.match(await columns(s),/^\d+(?:\.\d+)?px \d+(?:\.\d+)?px$/);
  const noOverflow=async sel=>assert.deepEqual(await p.locator(sel).evaluateAll(els=>els.filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>[e.textContent.slice(0,60),e.scrollWidth,e.clientWidth])),[]);
  const metric=p.getByRole('button',{name:/Связи ПФ/});await metric.click();
  assert.equal(await p.getByRole('button',{name:'Связи ('+needed+')',exact:true}).getAttribute('aria-pressed'),'true');
  if(width>600){assert.equal(await p.locator('.mss-phone-chain').isVisible(),false);assert.equal(await p.locator('.mss-layout-switch').isVisible(),false);assert.deepEqual(errors,[]);await ctx.close();continue}
  const chain=p.locator('.mss-phone-chain');
  assert.equal(await chain.locator('.mss-chain-entry').count(),needed);
  await chain.getByRole('button',{name:/Все связи/}).click();
  assert.equal(await chain.locator('.mss-chain-entry').count(),JSON.parse(raw).filter(d=>d.rows.some(r=>r.pfRef30)).length);
  const first=chain.locator('.mss-chain-entry').first();await first.locator(':scope > summary').click();
  const pfNode=first.locator('.mss-chain-nest').first();await pfNode.locator('summary').click();await pfNode.getByText('Сырьё',{exact:true}).first().waitFor();
  await p.locator('#search').fill('Сущидза');await p.waitForFunction(()=>document.querySelector('.mss-chain-count').textContent.startsWith('Найдено'));
  assert.ok(await chain.locator('.mss-chain-entry').count()>0);
  await p.locator('#search').fill('несуществующая-цепь-123');
  await chain.getByText('По запросу ничего не найдено.').waitFor();
  await p.locator('#clearSearch37').click();
  await chain.getByRole('button',{name:/Только на проверку/}).click();assert.equal(await chain.locator('.mss-chain-entry').count(),needed);
  if(needed){await chain.locator('.mss-chain-entry summary').first().click();await chain.getByRole('button',{name:'Открыть ТТК и проверить'}).click();await p.locator('#linkList31').waitFor();await p.locator('#linkClose31').click();await p.evaluate(()=>go('library'))}
  await p.locator('#libraryTabs30 [data-filter=dish]').click();await two('#saved');
  await noOverflow('#saved .ttkCard19:visible');
  const card=p.locator('#saved .ttkCard19').first(),ttk=card.locator('.mss-tile-name');assert.ok(await ttk.isVisible());
  await p.getByRole('button',{name:'Список',exact:true}).click();assert.equal(await ttk.isVisible(),false);assert.ok(await card.getByRole('button',{name:/А4:/}).isVisible());
  await p.getByRole('button',{name:'Сетка',exact:true}).click();await ttk.click();await p.locator('#editor.active').waitFor();
  await p.evaluate(()=>{go('ingredients');setBasePane30('raw')});await two('#catalogList29');
  const rawCard=p.locator('#catalogList29 .agxCompact17').first(),title=rawCard.locator('.mss-tile-name');
  await noOverflow('#catalogList29 .agxCompact17:visible');
  assert.equal(await rawCard.locator('.table-actions35').isVisible(),false);
  await title.click();assert.equal(await title.getAttribute('aria-expanded'),'true');
  await rawCard.getByText(/КБЖУ на 100 г/).waitFor();await rawCard.locator('.table-details35').getByText(/Аллергены/).waitFor();await rawCard.getByRole('button',{name:/Действия:/}).click();const rawMenu=p.locator('.mss-pro-dialog[open]');assert.ok(await rawMenu.getByRole('button',{name:'Изменить',exact:true}).isVisible());await rawMenu.getByRole('button',{name:'Закрыть',exact:true}).click();
  await p.locator('#catalogSearch29').fill('огурец');await p.waitForFunction(()=>{const n=[...document.querySelectorAll('#catalogList29 .mss-tile-name')];return n.length>0&&n.every(e=>e.textContent.toLowerCase().includes('огурец'))});
  await p.locator('#catalogSearch29').fill('');await p.locator('#pfTab30').click();await two('#pfList30');
  const pfCard=p.locator('#pfList30 .agxCompact17').first();await pfCard.locator('.mss-tile-name').click();await pfCard.getByRole('button',{name:/Открыть ТТК:/}).click();await p.locator('#editor.active').waitFor();
  assert.equal(await p.evaluate(()=>localStorage.getItem('mss-demo-v2')),raw);
  assert.deepEqual(errors,[]);console.log(width,'two columns, source chain, deep search, review, actions and unchanged saved data');
  await ctx.close();
 }
}finally{await browser?.close();server.close()}
