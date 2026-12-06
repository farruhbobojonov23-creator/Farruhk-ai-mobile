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
try{
 browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args,headless:true});
 for(const width of [360,430,844]){
  const ctx=await browser.newContext({viewport:{width,height:width>600?440:815},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(7000);
  await p.goto(url,{waitUntil:"domcontentloaded"});await p.locator('#mssCinema78').waitFor({state:'detached'});
  await p.evaluate(()=>fresh('gold'));
  const tab=n=>p.locator('#editorTabs34 [data-tab='+n+']');
  const box=async selector=>p.locator(selector).first().boundingBox();
  const draft=p.locator('#editor #paper');
  if(width>600){assert.equal(await tab('all').innerText(),'Всё');assert.equal(await p.locator('#printQuick37').isVisible(),true);await ctx.close();continue}
  await p.locator('#editor.phone-ttk').waitFor();
  assert.equal(await p.locator('#rows tr:visible').count(),0);
  const title=await box('#paper [data-f=title]'), category=await box('#paper [data-f=category]');
  assert.ok(category.y>title.y&&Math.abs(category.width-title.width)<10,JSON.stringify({title,category}));
  assert.equal(await p.locator('#printQuick37').isVisible(),false);
  await p.getByRole('button',{name:/Добавить ингредиент/}).click();
  const chooser=p.locator('#ingredientDialog28');const dialog=await chooser.count()?chooser:p.locator('dialog:has(#addPicked42)');
  await dialog.waitFor({state:'visible'});await dialog.locator('.pick-check42:not([disabled])').first().check();
  await dialog.locator('#addPicked42').click();
  assert.equal(await p.locator('#rows tr:visible').count(),1);
  const row=p.locator('#rows tr:visible'); await row.getByRole('spinbutton',{name:'Брутто, г'}).fill('100');await row.getByRole('spinbutton',{name:'Нетто, г'}).fill('95');
  const loss=row.getByRole('button',{name:'Потери',exact:true});await loss.click();assert.equal(await loss.getAttribute('aria-expanded'),'true');assert.ok(await row.locator('.loss21').isVisible());await loss.click();
  await tab('technology').click();
  const step=p.locator('#steps .phone-step');assert.equal(await step.count(),4);
  assert.ok(await p.locator('[data-f=step0]').isVisible());assert.equal(await p.locator('[data-f=step1]').isVisible(),false);
  await p.locator('[data-f=step0]').fill('Заполненный этап');await step.nth(1).click();assert.ok(await p.locator('[data-f=step1]').isVisible());assert.equal(await p.locator('[data-f=step0]').isVisible(),false);
  assert.match(await step.first().innerText(),/Заполненный этап/);
  await tab('nutrition').click();
  assert.ok((await box('#paper .nutrition')).y<(await box('#allergySummary')).y,'Nutrition should precede allergens');
  assert.equal(await p.locator('#allergyEditor').isVisible(),false);
  await p.locator('#phoneAllergens').click();assert.ok(await p.locator('#allergyEditor').isVisible());
  await tab('control').click();
  const temp=await box('[data-f=temp]'), life=await box('[data-f=life]');
  assert.ok(Math.abs(temp.y-life.y)<25&&life.x>temp.x,JSON.stringify({temp,life}));
  assert.ok((await box('.storage-table')).y<(await box('.quality-table')).y);
  await tab('all').click();assert.equal(await tab('all').innerText(),'Проверка');
  const review=p.locator('.phone-review');
  assert.equal(await review.locator('.phone-review-item:visible').count(),8);
  await review.getByRole('button',{name:/Название и категория/}).click();await p.locator('[data-f=title].phone-target').waitFor();await p.locator('[data-f=title]').fill('Проверка телефона');
  await tab('all').click();await review.getByRole('button',{name:/Открыть все поля/}).click();assert.ok(await p.locator('#paper [data-f=title]').isVisible());
  await p.evaluate(()=>openDoc({id:'phone-demo',theme:'gold',docType30:'dish',fields:{title:'Филадельфия с мандарином',category:'Холодные роллы',date:'2026-12-06',code:'ТТК-1234',qty:'8',yield:'290',kcal:'207',p:'7',f:'9',c:'25'},rows:[{name:'Форель',gross:'60',net:'60'}],allergens:['Рыба','Молоко']}));
  await tab('nutrition').click();assert.match(await p.locator('#allergySummary').innerText(),/Рыба/);
  await tab('all').click();await p.locator('#preview28').click();const preview=p.locator('#sapphireDishPreview[open]');await preview.getByText(/1 лист А4/).waitFor();
  assert.match(await p.frameLocator('#sapphireDishPreview iframe').locator('.sheet').innerText(),/Филадельфия с мандарином/);
  await preview.getByRole('button',{name:'Вернуться к редактированию'}).click();
  await p.evaluate(()=>openDoc({id:'phone-pf',theme:'ruby',docType30:'pf',fields:{title:'ПФ Кунжут',category:'Полуфабрикаты',date:'2026-12-06',code:'ТТК-1235',yield:'900'},rows:[{name:'Кунжут',gross:'1000',net:'1000'}],allergens:['Кунжут']}));
  assert.equal(await p.locator('#rows tr:visible').count(),1);
  await p.locator('#preview28').click();await p.locator('#rubyPfPreview[open]').getByText(/1 лист А4/).waitFor();
  assert.match(await p.frameLocator('#rubyPfPreview iframe').locator('.rl-sheet').innerText(),/ПФ Кунжут/);
  assert.deepEqual(errors,[]);console.log(width,'phone editor, ingredients, jumps and both A4 previews OK');
  await ctx.close();
 }
}finally{await browser?.close();server.close()}
