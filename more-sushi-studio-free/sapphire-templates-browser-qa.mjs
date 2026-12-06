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
const extra=process.env.MSS_SAPPHIRE_FIXTURES?JSON.parse(await readFile(process.env.MSS_SAPPHIRE_FIXTURES,'utf8')):[];
const standard={
 id:'example-dish',theme:'ruby',docType30:'dish',allergens:['Рыба','Молоко'],autoYield27:false,nutritionPreliminary86:true,
 fields:{title:'Филадельфия с мандарином',date:'2026-12-06',code:'ТТК-0065',category:'Холодные роллы',qty:'8',yield:'290',kcal:'207',p:'7.1',f:'8.9',c:'25.2',
 life:'12 часов с момента приготовления при +2…+6 °C.',temp:'+2…+6 °C.',quality:'Обязательный контроль.\nИсточник КБЖУ: спецификация.',step0:'Отвесить 40 г мандарина.',step1:'130 г риса разложить на нори.',step2:'Покрыть форелью.',step3:'Оформить 8 одинаковых частей.',organ0:'Ровный срез.',traces:'Не подтверждены.',author:'Бободжонов Фаррухджон, шеф-повар',approver:'Эльнура Борисовна'},
 rows:[['Рис','130'],['Нори','1.5'],['Сыр сливочный','65'],['Мандарин','40'],['Форель','60']].map(([name,net])=>({name,net,gross:net}))
};
const oldPf={...standard,id:'example-pf',docType30:'pf',theme:'navy',rubyLacquerPf:{enabled:false},fields:{...standard.fields,title:'Сущидза',code:'ТТК-0003',category:'Полуфабрикаты',yield:'296.5',qty:'',temp:'+2…+6 °C',life:'24 часа с момента приготовления.'}};
let browser;
try{
 browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args,headless:true});
 for(const viewport of [{width:360,height:800},{width:844,height:390},{width:1180,height:895}]){
  const px=await browser.newContext({viewport,isMobile:viewport.width<1000,hasTouch:viewport.width<1000,reducedMotion:'reduce'});
  await px.addInitScript(seed=>{if(window===window.top)localStorage.setItem('mss-demo-v2',JSON.stringify(seed))},[standard,oldPf]);
  await px.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  const p=await px.newPage(),errors=[],legacy=[];p.setDefaultTimeout(7500);p.on('pageerror',err=>errors.push(err.message));p.on('request',r=>{if(r.url().includes('template-previews.mjs'))legacy.push(r.url())});
  await p.goto(url);await p.locator('#mssCinema78').waitFor({state:'detached',timeout:15000});
  await p.getByRole('button',{name:'Создать ТТК',exact:true}).click();
  const picking=p.locator('.template-picker48[open]');
  assert.equal(await picking.locator('.tile').count(),2);
  assert.deepEqual(await picking.locator('.tile h3').allTextContents(),['Сапфировый паспорт блюда','Сапфировый паспорт ПФ']);
  await picking.getByRole('button',{name:/Сапфировый паспорт ПФ/}).click();
  assert.equal(await p.locator('#docType30').inputValue(),'pf');
  assert.equal(await p.locator('#theme').isVisible(),false);
  assert.equal(await p.locator('.ruby-pf-toggle').isVisible(),false);
  const raw=await p.evaluate(()=>localStorage.getItem('mss-demo-v2'));
  await p.evaluate(()=>openDoc(docs.find(d=>d.id==='example-pf')));
  await p.locator('details.pro-fold32 > summary').filter({hasText:'Настройки документа'}).click();
  await p.getByRole('button',{name:'Бренд',exact:true}).click();
  await p.getByLabel('Название бренда',{exact:true}).fill('Суши Бери');
  await p.getByRole('checkbox',{name:'Два цвета',exact:true}).check();
  assert.equal(await p.getByLabel('Первая часть',{exact:true}).inputValue(),'Суши');
  assert.equal(await p.getByLabel('Вторая часть',{exact:true}).inputValue(),'Бери');
  const sample=p.locator('.sapp-brand-preview .a4-brand-duo');
  const redBorder=await sample.evaluate(e=>getComputedStyle(e).borderTopColor);
  assert.equal(await sample.locator('.a4-brand-invert').count(),1);
  await p.getByLabel('Цвет первой части',{exact:true}).fill('#15304f');
  await p.getByLabel('Цвет второй части',{exact:true}).fill('#205ca3');
  assert.equal(await sample.locator('.a4-brand-invert').count(),0);
  assert.notEqual(await sample.evaluate(e=>getComputedStyle(e).borderTopColor),redBorder);
  await p.getByRole('button',{name:'Сбросить цвет бренда',exact:true}).click();

  await p.locator('#sappBrandDialog').getByRole('button',{name:'Готово',exact:true}).click();
  await p.locator('#preview28').click();const pf=p.locator('#rubyPfPreview');
  await pf.locator('[role=status]').getByText(/1 лист А4/).waitFor();
  const pfFrame=pf.frameLocator('iframe');
  assert.equal(await pfFrame.locator('.rl-measure-line').count(),1);
  assert.match(await pfFrame.locator('.rl-measured').innerText(),/Взвесить без тары/);
  assert.doesNotMatch(await pfFrame.locator('.rl-storage').innerText(),/24 часа/);

  for(const sel of ['.rl-brand','.rl-footer-brand']){
   const mark=pfFrame.locator(sel+' .a4-brand-duo');
   assert.equal(await mark.evaluate(e=>getComputedStyle(e).borderTopStyle),'double');
   assert.equal(await mark.locator('.a4-brand-invert').count(),1);
   assert.equal(await mark.locator('.a4-brand-invert').innerText(),'Суши');
   assert.notEqual(await mark.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(23, 32, 50)');
   assert.deepEqual(await mark.locator('span').allTextContents(),['Суши','Бери']);
   assert.deepEqual(await mark.locator('span').evaluateAll(es=>es.map(e=>getComputedStyle(e).color)),['rgb(255, 255, 255)','rgb(255, 89, 107)']);
  }
  await pf.getByRole('button',{name:'Вернуться к редактированию'}).click();
  await p.evaluate(()=>openDoc(docs.find(d=>d.id==='example-dish')));
  await p.locator('#preview28').click();
  const modal=p.locator('#sapphireDishPreview'),frame=modal.frameLocator('iframe');
  await modal.getByRole('status').getByText(/1 лист А4/).waitFor();
  assert.match(await frame.locator('h1').innerText(),/Филадельфия/);
  assert.deepEqual(await frame.locator('.metric b').allTextContents(),['290 г','8 шт.','296,5 г']);
  assert.deepEqual(await frame.locator('.basis-100 td').allTextContents(),['На 100 г','207','7,1','8,9','25,2']);
  assert.deepEqual(await frame.locator('.basis-portion td').allTextContents(),['На порцию (290 г)','600,3','20,59','25,81','73,08']);
  assert.equal(await frame.getByText('Следы',{exact:true}).count(),0);
  assert.deepEqual(await frame.locator('.storage-badges b').allTextContents(),['12 часов','+2…+6 °C']);
  assert.deepEqual(await frame.locator('.allergen-pills li').allTextContents(),['Рыба','Молоко']);
  assert.doesNotMatch(await frame.locator('.facts').innerText(),/источник/i);
  assert.deepEqual(await frame.locator('.nutrient-grid thead small').allTextContents(),['ккал','г','г','г']);
  const snug=await frame.locator('.nutrient-grid').evaluate(table=>[...table.querySelectorAll('th,td')].every(cell=>{
   const range=document.createRange();range.selectNodeContents(cell);
   const r=cell.getBoundingClientRect();return [...range.getClientRects()].every(x=>x.left>=r.left-.5&&x.right<=r.right+.5);
  }));
  assert.ok(snug,'Nutrient headers and figures must remain inside their own cells');
  assert.doesNotMatch(await frame.locator('body').innerText(),/не подтверждены|могут быть неполными/i);

  assert.equal(await frame.locator('.box h2').first().evaluate(e=>getComputedStyle(e).textAlign),'center');
  assert.equal(await frame.locator('.brand').innerText(),'Море Суши');
  assert.equal(await frame.locator('.brand span').count(),1);

  assert.ok(!(await frame.locator('body').innerText()).match(/черновик/i));
  assert.equal(await p.evaluate(()=>localStorage.getItem('mss-demo-v2')),raw,'Viewing old documents must not mutate storage');
  await modal.getByText('Даты документа и подписей',{exact:true}).click();
  assert.equal(await modal.getByLabel('Дата ТТК',{exact:true}).inputValue(),'2026-12-06');
  assert.equal(await modal.getByLabel('Дата утверждения',{exact:true}).inputValue(),'');
  await modal.getByLabel('Дата утверждения',{exact:true}).fill('2026-12-07');
  await frame.getByText('07.12.2026',{exact:true}).waitFor();
  await modal.getByRole('button',{name:'Вернуться к редактированию'}).click();
  const fold=p.locator('details.pro-fold32').filter({hasText:'Настройки документа'});
  if(await fold.getAttribute('open')===null)await fold.locator('summary').click();
  await p.getByRole('button',{name:'Бренд',exact:true}).click();
  await p.getByLabel('Название бренда',{exact:true}).fill('Фаррух <Шеф>');
  await p.getByLabel('Цвет бренда',{exact:true}).fill('#18675c');
  await p.locator('#sappBrandDialog').getByRole('button',{name:'Готово',exact:true}).click();
  await p.evaluate(()=>save());
  assert.equal(await p.evaluate(()=>docs.find(d=>d.id==='example-dish').fields.brandColor),'#18675c');
  assert.equal(await p.evaluate(()=>docs.find(d=>d.id==='example-dish').fields.brand),'Фаррух <Шеф>');
  assert.equal(await p.evaluate(()=>docs.find(d=>d.id==='example-dish').sapphireDishDates.approved),'2026-12-07');
  await p.evaluate(()=>openDoc(docs.find(d=>d.id==='example-dish')));
  await p.locator('#preview28').click();await frame.getByText('07.12.2026',{exact:true}).waitFor();
  for(const sel of ['.brand','.footer-brand']){
   assert.equal(await frame.locator(sel).innerText(),'Фаррух <Шеф>');
   assert.equal(await frame.locator(sel).evaluate(e=>getComputedStyle(e).color),'rgb(24, 103, 92)');
  }

  await modal.getByRole('button',{name:'Вернуться к редактированию'}).click();
  if(await fold.getAttribute('open')===null)await fold.locator('summary').click();
  await p.getByRole('button',{name:'Бренд',exact:true}).click();
  await p.getByRole('checkbox',{name:'Два цвета',exact:true}).check();
  await p.getByLabel('Первая часть',{exact:true}).fill('Суши');
  await p.getByLabel('Вторая часть',{exact:true}).fill('Бери');
  await p.getByLabel('Цвет первой части',{exact:true}).fill('#ffffff');
  await p.getByLabel('Цвет второй части',{exact:true}).fill('#ff4156');
  await p.locator('#sappBrandDialog').getByRole('button',{name:'Готово',exact:true}).click();
  await p.evaluate(()=>save());
  await p.evaluate(()=>openDoc(docs.find(d=>d.id==='example-dish')));
  await p.locator('#preview28').click();
  await modal.getByRole('status').getByText(/1 лист А4/).waitFor();
  for(const sel of ['.brand','.footer-brand']){
   const mark=frame.locator(sel+' .a4-brand-duo');
   assert.equal(await mark.evaluate(e=>getComputedStyle(e).borderTopStyle),'double');
   assert.equal(await mark.locator('.a4-brand-invert').count(),1);
   assert.equal(await mark.locator('.a4-brand-invert').innerText(),'Суши');
   assert.notEqual(await mark.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(23, 32, 50)');
   assert.deepEqual(await mark.locator('span').allTextContents(),['Суши','Бери']);
   assert.deepEqual(await mark.locator('span').evaluateAll(es=>es.map(e=>getComputedStyle(e).color)),['rgb(255, 255, 255)','rgb(255, 65, 86)']);
  }
  if(process.env.MSS_SAPPHIRE_SCREEN&&viewport.width===1180){
   const contextId=await p.evaluate(()=>document.querySelector('#sapphireDishPreview iframe').contentDocument.body.dataset.sappVersion);
   assert.ok(contextId);
   await frame.locator('.sheet').screenshot({path:process.env.MSS_SAPPHIRE_SCREEN+'/sapphire-live-style.png'});
   const target=await px.newPage();
   const printHtml=await p.evaluate(()=>document.querySelector('#sapphireDishPreview iframe').srcdoc);
   await target.setContent(printHtml);
   const ab=await target.pdf({path:process.env.MSS_SAPPHIRE_SCREEN+'/sapphire-production-test.pdf',preferCSSPageSize:true,printBackground:true});
   assert.ok(ab.length>5000);await target.close();
  }
  await modal.getByRole('button',{name:'Вернуться к редактированию'}).click();
  if(await fold.getAttribute('open')===null)await fold.locator('summary').click();
  await p.getByRole('button',{name:'Бренд',exact:true}).click();
  await p.getByRole('checkbox',{name:'Два цвета',exact:true}).uncheck();
  assert.equal(await p.getByLabel('Цвет бренда',{exact:true}).inputValue(),'#18675c');
  await p.getByRole('button',{name:'Сбросить цвет бренда',exact:true}).click();
  await p.locator('#sappBrandDialog').getByRole('button',{name:'Готово',exact:true}).click();
  assert.equal(await p.locator('[data-f=brandColor]').evaluate(e=>e.value),'');
  assert.equal(await p.locator('#brandname').inputValue(),'Суши Бери');
  assert.deepEqual(legacy,[]);assert.deepEqual(errors,[]);
  console.log(viewport,'OK');
  if(extra.length&&viewport.width===1180){
   const tall=[],modeCounts={};
   for(const d of extra){
    if(d.docType30==='pf')continue;
    await p.evaluate(d=>openDoc(d),d);
    await p.locator('#preview28').click();
    await modal.getByRole('status').getByText(/1 лист А4|не помещается/).waitFor();
    const status=await modal.getByRole('status').textContent();
    const fit=status.includes('1 лист А4');if(!fit)tall.push([d.fields.title,await frame.locator('.sheet').evaluate(e=>e.getBoundingClientRect().height)]);
    modeCounts[status]=(modeCounts[status]||0)+1;
    await modal.getByRole('button',{name:'Вернуться к редактированию'}).click();
   }
   console.log(JSON.stringify({tall,modeCounts}));
   assert.deepEqual(tall,[]);
   assert.deepEqual(errors,[]);
  }
  await px.close();
 }
}finally{await browser?.close();server.close()}
