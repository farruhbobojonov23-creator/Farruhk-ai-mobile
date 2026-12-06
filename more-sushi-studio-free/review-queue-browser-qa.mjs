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
const fields={title:'Проверенный ПФ',category:'Полуфабрикаты',code:'ТТК-4000',yield:'100',kcal:'0',p:'0',f:'0',c:'0',temp:'режим',life:'заданный срок',storage:'тара',sale:'подача',transport:'перевозка',step0:'а',step1:'б',step2:'в',step3:'г',organ0:'а',organ1:'б',organ2:'в',organ3:'г',author:'Шеф',approver:'Директор',date:'2026-12-01'};
const base={theme:'gold',rows:[{name:'Вода',gross:'100',net:'100'}],docType30:'pf',allergens:[],storageConfirmed:true,allergyReviewed28:true,autoYield27:false,rubyLacquerPf:{enabled:true,nutritionSource:'Проверенная этикетка, пример стенда'}};
const make=(id,change={},rest={})=>({...base,...rest,id,fields:{...fields,...change}});
const ready=make('ready');
const docs=[ready,make('demo',{title:'ДЕМО · учебная'},{storageConfirmed:false}),make('shrimp',{title:'Креветка 16/20'},{storageConfirmed:false}),make('sushi',{title:'Сушидза'},{nutritionPreliminary86:true}),make('maki',{title:'Маки с огурцом',category:'Маки',temp:''},{docType30:'dish',storageConfirmed:false}),make('source',{title:'ПФ с источником к проверке'},{rubyLacquerPf:{nutritionSource:'Не подтверждено'}})];
let browser;
try{
 browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args,headless:true});
 for(const viewport of [{width:360,height:800},{width:400,height:960},{width:844,height:390},{width:1180,height:895}]){
  const px=await browser.newContext({viewport,isMobile:viewport.width<1100,hasTouch:viewport.width<1100,reducedMotion:'reduce'});
  await px.addInitScript(seed=>{if(window===window.top)localStorage.setItem('mss-demo-v2',JSON.stringify(seed))},docs);
  await px.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  const p=await px.newPage(),errors=[];p.on('pageerror',err=>errors.push(err.message));
  await p.goto(url);await p.locator('#mssCinema78').waitFor({state:'detached',timeout:15000});
  const queue=p.locator('#mssReviewQueue');
  await queue.waitFor({state:'visible'});
  assert.equal(await queue.locator('.mss-review-count').textContent(),'4 задачи');
  assert.equal(await queue.locator('button[data-issue]').count(),3);
  assert.deepEqual(await queue.locator('button strong').allTextContents(),['Креветка 16/20','Сушидза','ПФ с источником к проверке']);
  assert.equal(await p.locator('.iceLatest32').isVisible(),false);
  assert.equal(await p.locator('.iceStatus29').isVisible(),false);
  const position=await queue.evaluate(e=>{
   const r=e.getBoundingClientRect(),a=e.previousElementSibling.getBoundingClientRect(),hero=document.querySelector('#home .chef-banner363').getBoundingClientRect(),nav=document.querySelector('.bottom').getBoundingClientRect();
   return [r.left,r.right,r.top,r.bottom,a.bottom,hero.height,nav.top,nav.left,nav.right,nav.bottom];
  });
  assert.ok(position[0]>=0&&position[1]<=viewport.width&&position[2]>=position[4]&&position[5]>0,JSON.stringify(position));
  assert.ok((position[3]<=position[6]||position[0]>=position[8]||position[1]<=position[7])&&position[3]<=viewport.height,JSON.stringify(position));
  // Capture the active panel before interacting with the saved fixture documents.
  if(process.env.MSS_QUEUE_SCREEN&&viewport.width!==844)await p.screenshot({path:process.env.MSS_QUEUE_SCREEN+'/queue-'+viewport.width+'.png'});
  const dataBefore=await p.evaluate(()=>localStorage.getItem('mss-demo-v2'));
  await queue.getByRole('button',{name:/Креветка/}).click();
  await p.locator('[data-f=life].mss-review-target').waitFor({state:'visible'});
  assert.equal(await p.evaluate(()=>active),'shrimp');
  assert.equal(await p.locator('#paper').getAttribute('data-tab34'),'control');
  assert.equal(await p.evaluate(()=>storageConfirmed),false);
  const goHome=()=>p.getByRole('navigation').getByRole('button',{name:'Главная',exact:true}).filter({visible:true}).click();
  await goHome();
  await queue.getByRole('button',{name:/Сушидза/}).click();
  await p.locator('#ingredientData.mss-review-target').waitFor({state:'visible'});
  assert.equal(await p.locator('#paper').getAttribute('data-tab34'),'nutrition');
  await goHome();
  const dialog=p.locator('#mssReviewDialog');
  await queue.getByRole('button',{name:'Все задачи'}).click();
  assert.equal(await dialog.locator('button.mss-review-card').count(),4);
  assert.ok(!(await dialog.innerText()).includes('ДЕМО'));
  await dialog.getByRole('button',{name:/ПФ с источником/}).click();
  await p.locator('#rubyPfPanel input.mss-review-target').waitFor({state:'visible'});
  await goHome();
  await queue.getByRole('button',{name:'Все задачи'}).click();
  await dialog.getByRole('button',{name:/Маки с огурцом/}).click();
  await p.locator('[data-f=temp].mss-review-target').waitFor({state:'visible'});
  assert.equal(await dialog.isVisible(),false);
  assert.equal(await p.evaluate(()=>localStorage.getItem('mss-demo-v2')),dataBefore);
  await goHome();
  await p.evaluate(doc=>{docs=[doc];render()},ready);
  await queue.getByText('По сохранённым ТТК нет открытых задач.').waitFor({state:'visible'});
  await p.evaluate(()=>{docs=[];render()});
  await queue.getByText('Задачи появятся после сохранения рабочей ТТК.').waitFor({state:'visible'});
  assert.deepEqual(errors,[]);
  console.log(viewport,position,'OK');
  await px.close();
 }
}finally{await browser?.close();server.close()}
