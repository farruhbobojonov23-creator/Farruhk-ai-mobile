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
 for(const width of [320,393,520,1180]){
  const ctx=await browser.newContext({viewport:{width,height:835},isMobile:width<600,hasTouch:width<600,reducedMotion:'reduce'});
  await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await ctx.addInitScript(s=>{if(window.top===window.self)for(const [k,v] of Object.entries(s))localStorage.setItem(k,v)},seed);
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(7000);
  await p.goto(url,{waitUntil:'domcontentloaded'});await p.locator('#mssCinema78').waitFor({state:'detached'});
  await p.evaluate(()=>go('library'));
  const cards=p.locator('#saved .ttkCard19');
  if(width>600){assert.ok(await cards.first().locator('.mss-pro-actions').isVisible());assert.ok(await cards.first().getByRole('button',{name:/Печать А4:/}).isVisible());await p.getByRole('button',{name:'Список',exact:true}).click();assert.equal(await cards.first().locator('.mss-pro-actions').isVisible(),false);assert.ok(await cards.first().getByRole('button',{name:/А4:/}).isVisible());await ctx.close();continue}
  const dish=cards.filter({hasText:'Филадельфия с мандарином'}).first(),summary=dish.locator('.mss-pro-summary');
  assert.match(await summary.innerText(),/290 г/);assert.match(await summary.innerText(),/Рыба/);
  assert.ok(await dish.getByRole('button',{name:/Открыть ТТК:/}).isVisible());
  const cardMenu=p.locator('.mss-pro-dialog[open]');
  await dish.getByRole('button',{name:/Действия:/}).click();await cardMenu.getByRole('button',{name:'Фото',exact:true}).waitFor();
  assert.ok(await cardMenu.getByRole('button',{name:/Копир/}).isVisible());await cardMenu.getByRole('button',{name:'Закрыть',exact:true}).click();
  await dish.getByRole('button',{name:/Печать А4:/}).click();
  const dishPrint=p.locator('#sapphireDishPreview[open]');await dishPrint.getByText(/1 лист А4/).waitFor();await dishPrint.getByRole('button',{name:'Вернуться к редактированию'}).click();
  await p.evaluate(()=>{go('ingredients');setBasePane30('pf')});
  const pf=p.locator('#pfList30 .mss-pro-card').filter({hasText:'отварная бабочка'}).first();
  assert.match(await pf.locator('.mss-pro-summary').innerText(),/1.600 г/);assert.match(await pf.locator('.mss-pro-summary').innerText(),/Срок не подтверждён/);
  await pf.getByRole('button',{name:/Печать А4:/}).click();
  const pfPrint=p.locator('#rubyPfPreview[open]');await pfPrint.getByText(/1 лист А4/).waitFor();
  await p.evaluate(()=>{document.querySelector('#rubyPfPreview').close();go('ingredients');setBasePane30('raw')});
  const water=p.locator('#catalogList29 .mss-pro-card').filter({has:p.getByRole('button',{name:'Открыть сырьё: Вода',exact:true})});
  assert.match(await water.locator('.mss-pro-summary').innerText(),/0 ккал/);
  await water.getByRole('button',{name:'Открыть сырьё: Вода',exact:true}).click();await water.locator('details[open]').getByText(/КБЖУ на 100 г/).waitFor();
  await water.getByRole('button',{name:'Действия: Вода',exact:true}).click();await cardMenu.getByRole('button',{name:'Фото',exact:true}).waitFor();
  assert.ok(await cardMenu.getByRole('button',{name:'Изменить',exact:true}).isVisible());await cardMenu.getByRole('button',{name:'Закрыть',exact:true}).click();
  assert.equal(await p.evaluate(()=>localStorage.getItem('mss-demo-v2')),seed['mss-demo-v2']);assert.deepEqual(errors,[]);
  console.log(width,'live fields, actions and both A4 templates');
  await ctx.close();
 }
}finally{await browser?.close();server.close()}
