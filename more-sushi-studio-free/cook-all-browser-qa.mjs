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
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
const server=createServer(async(req,res)=>{try{
 const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 const file=resolve(root,'.'+(path==='/'?'/index.html':path));
 if(!file.startsWith(root+sep))throw Error('path');
 const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(data);
}catch{res.writeHead(404);res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args,headless:true});
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 const p=await context.newPage();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.locator('#mssCinema78').waitFor({state:'detached',timeout:15000});
 const launch=p.locator('#pfCookOpen'),cook=p.locator('#pfCookPreview'),view=cook.frameLocator('iframe'),card=view.locator('.sheet');
 const open=async()=>{await launch.click();await card.waitFor();await cook.locator('.row .primary').waitFor();};
 const close=()=>cook.getByRole('button',{name:'Закрыть',exact:true}).click();
 const form=async kind=>p.evaluate(kind=>{fresh('gold');type30.value=kind;type30.onchange();go('editor');},kind);
 const assertBlank=async(kind,heading)=>{
  await form(kind);
  await p.evaluate(()=>{for(let i=0;i<4;i++)field('step'+i).value='';});
  await open();
  assert.equal(await view.locator('h1').innerText(),heading);
  const x=await card.innerText();assert.ok(x.includes('Рецептура в ТТК не указана.')&&x.includes('Этапы приготовления в ТТК не указаны.'),x);
  await close();
 };
 await assertBlank('dish','Новое готовое блюдо');
 await assertBlank('pf','Новый полуфабрикат');
 await form('dish');
 await p.evaluate(()=>{
  field('title').value='QA Ролл с цитрусом';
  field('qty').value='8';
  field('step0').value='Отвесить компоненты.';
  field('sale').value='Отпускать сразу.';
  const i=$('rows').rows[0].querySelectorAll('input');i[0].value='Соус юдзу';i[1].value='20';i[2].value='20';
  field('temp').value='НЕ ПУБЛИКОВАТЬ НЕПОДТВЕРЖДЁННЫЙ РЕЖИМ';
  calc();storageConfirmed=false;
 });
 await open();let x=await card.innerText();
 for(const s of ['ГОТОВОЕ БЛЮДО / ОДНА ПОРЦИЯ','Закладка на порцию','Соус юдзу','8 шт.','Отвесить компоненты.','Отпускать сразу.','По действующей ТТК.'])assert.ok(x.includes(s),s);
 assert.ok(!x.includes('НЕ ПУБЛИКОВАТЬ')&&!x.includes('Фактический выход:'));
 const started=p.waitForEvent('download');await cook.getByRole('button',{name:'Скачать PNG'}).click();
 const d=await started, png=await readFile(await d.path());
 assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[2480,3508]);
 assert.match(d.suggestedFilename(),/Для поваров.*png$/);
 await close();
 await p.evaluate(()=>{field('step0').value='Новое действие видно без сохранения.';});
 await p.locator('#preview28').click();
 await p.locator('#pfCookFromDishA4').click();
 await card.waitFor();assert.ok((await card.innerText()).includes('Новое действие видно без сохранения.'));
 await close();
 await p.locator('#sapphireDishPreview').getByRole('button',{name:'Вернуться к редактированию'}).click();
 let verified=0;
 if(process.env.MSS_COOK_DOCS){
  const archive=JSON.parse(await readFile(process.env.MSS_COOK_DOCS,'utf8'));
  const all=archive.docs??JSON.parse(archive.local['mss-demo-v2']);
  for(const rec of all){
   const fields=rec.fields??{};
   if(!fields.title||!rec.rows?.length)continue;
   await p.evaluate(rec=>openDoc(rec),rec);
   await open();assert.equal(await view.locator('h1').innerText(),fields.title.trim());
   const prep=rec.docType30==='pf';
   assert.equal(await view.locator('.recipe h2').innerText(),prep?'Закладка на партию':'Закладка на порцию');
   await close();verified++;
  }
 }
 assert.deepEqual(errors,[]);
 console.log('Cook sheet: two new card types, no data invented, dish A4 shortcut, stage refresh, 300 dpi PNG; archived cards checked: '+verified);
}finally{await browser?.close();await new Promise(r=>server.close(r))}
