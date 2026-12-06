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
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 const p=await context.newPage(),errs=[];p.on('pageerror',err=>errs.push(err.message));
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.locator('#rubyPfPanel').waitFor({state:'attached'});
 await p.locator('#mssCinema78').waitFor({state:'detached',timeout:15000});
 const seed=await p.evaluate(()=>{
  fresh('gold');go('editor');
  field('title').value='QA блюдо — legacy'; category.value='Маки';
  category.dispatchEvent(new Event('change'));
  const r=$('rows').rows[0], ins=r.querySelectorAll('input');
  ins[0].value='Нори';ins[1].value='10';ins[2].value='10';calc();
  save(); const dishId=active;
  fresh('gold');type30.value='pf';type30.onchange();go('editor');
  field('title').value='QA ПФ универсальный';
  field('raw').value='Сверять маркировку';
  field('scope').value='Кухня: <проверочный текст>';
  field('step0').value='Подготовить сырьё и весы';
  field('temp').value='Тест хранения не подтверждён';
  const a=$('rows').rows[0].querySelectorAll('input');
  a[0].value='Кунжут';a[1].value='500';a[2].value='480';calc();
  return {dishId};
 });
 const panel=p.locator('#rubyPfPanel');
 assert.equal(await panel.isVisible(),true);
 for(const group of ['Документ и партия','Технология и фактические замеры','Выход и применение','Подписи на А4']){
  await panel.getByText(group,{exact:true}).click();
 }
 // Touch gestures, not locator auto-scroll: the open PF cards must use the editor scroll area.
 const scroll=p.locator('#editor .editor-scroll41');
 await scroll.evaluate(el=>{el.scrollTop=0;});
 const bounds=await scroll.boundingBox();
 const topBar=await p.locator('#editor .editor-bar32').boundingBox();
 assert.ok(bounds && bounds.height > 180,'Expanded PF cards must not squash the editor scroll viewport');
 const cdp=await context.newCDPSession(p);
 const x=Math.round(bounds.x+Math.min(bounds.width-18,24));
 const start=Math.round(bounds.y+Math.min(bounds.height-15,370));
 const end=Math.round(bounds.y+35);
 assert.ok(start-end>80,'Enough visible room for a phone swipe');
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:start}]});
 for(let i=1;i<=12;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:Math.round(start+(end-start)*i/12)}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await p.waitForFunction(()=>document.querySelector('#editor .editor-scroll41').scrollTop>65,null,{timeout:3500});
 const barAfter=await p.locator('#editor .editor-bar32').boundingBox();
 assert.ok(Math.abs(barAfter.y-topBar.y)<2,'Main action bar remains visible and stationary');
 assert.equal(await panel.evaluate(el=>el.parentElement.classList.contains('editor-scroll41')),true);
 await cdp.detach();
 const fields=[
  ['Предприятие, цех или филиал','QA Площадка'],
  ['Номер партии','P-31'],
  ['ФИО разработчика','Константинопольская Александра Владимировна'],
  ['Должность разработчика','Шеф-технолог'],
  ['ФИО утверждающего','Проверочный Утверждающий'],
  ['Фактический выход, г','471'],
  ['Назначение выхода','Тестовое назначение']
 ];
 for(const [label,value] of fields)await panel.getByLabel(label,{exact:true}).fill(value);
 const st=panel.locator('.ruby-pf-stage').first();
 await st.getByLabel('Название этапа',{exact:true}).fill('Подготовка');
 await st.getByLabel('Оборудование',{exact:true}).fill('Весы');
 await st.getByLabel('Факт / замер',{exact:true}).fill('471 г');
 await panel.getByRole('button',{name:'＋ Добавить этап',exact:true}).click();
 const st5=panel.locator('.ruby-pf-stages .ruby-pf-stage').last();
 await st5.getByLabel('Название этапа',{exact:true}).fill('Дополнительный этап');
 await st5.getByLabel('Что делаем',{exact:true}).fill('Запись после четвёртого шага');
 await p.getByRole('button',{name:'Сохранить',exact:true}).click();
 const pfId=await p.evaluate(()=>active);
 assert.notEqual(seed.dishId,pfId);
 await p.locator('#preview28').click();
 const overlay=p.locator('#rubyPfPreview'),frame=overlay.frameLocator('iframe'),paper=frame.locator('.rl-sheet');
 await paper.waitFor();
 await p.waitForFunction(()=>document.querySelector('#rubyPfPreview [role=status]').textContent.includes('1 лист А4'));
 const printable=await paper.innerText();
 for(const x of ['QA ПФ универсальный','QA Площадка','P-31','Шеф-технолог','Константинопольская Александра Владимировна','Запись после четвёртого шага','471 г','<проверочный текст>','Подпись','Не подтверждено для этого ПФ'])assert.ok(printable.includes(x),'Missing from A4: '+x);
 assert.equal(await frame.locator('.rl-mast .rl-meta').count(),1);
 assert.equal(await frame.locator('.rl-stage-grid .rl-stage').count(),5);
 assert.match(printable,/НЕТТО[\s\S]*РАСЧЁТНЫЙ ВЫХОД[\s\S]*ФАКТИЧЕСКИЙ ВЫХОД/);
 assert.doesNotMatch(printable,/Черновик|Карта для подписания|Ruby Lacquer|ПФ\s*ТТК А4/i);
 // Critical text remains dark and table rules visible even without background graphics.
 const ink=await frame.locator('.rl-sheet').evaluate(el=>{
  const sample=s=>getComputedStyle(el.querySelector(s));
  return {body:getComputedStyle(el).color,title:sample('.rl-head h1').color,
   section:sample('.rl-box h2').color, rule:parseFloat(sample('.rl-box th').borderBottomWidth),
   stageRule:parseFloat(sample('.rl-stage').borderLeftWidth)};
 });
 assert.equal(ink.body,'rgb(17, 17, 17)');
 assert.equal(ink.title,'rgb(23, 36, 71)');
 const side=await frame.locator('.rl-passport').evaluate(el=>{
  const k=el.querySelector('.rl-kpis').getBoundingClientRect(),h=el.querySelector('.rl-head').getBoundingClientRect();
  return k.right<=h.left&&Math.abs(k.top-h.top)<3;
 });
 assert.equal(side,true,'PF passport quantities are pinned to the left of the title');

 assert.equal(ink.section,'rgb(34, 49, 91)');
 assert.ok(ink.rule>=1 && ink.stageRule>=3);
 assert.equal(await frame.locator('script').count(),0);
 assert.ok(!printable.includes('12 часов с момента приготовления'),'Unconfirmed legacy default must not print as a PF shelf life');
 assert.match(printable,/Потери расчётные: 4 %/);
 await p.evaluate(()=>{const w=document.querySelector('#rubyPfView iframe').contentWindow; w.print=()=>window.__rubyPrintCalled=true;});
 await overlay.getByRole('button',{name:'PDF / печать'}).click();
 assert.equal(await p.evaluate(()=>window.__rubyPrintCalled),true,'Print control targets only the PF document');
 await p.screenshot({path:'/tmp/mss-ruby-pf-mobile.png'});
 const srcdoc=await overlay.locator('iframe').evaluate(e=>'<!doctype html>'+e.contentDocument.documentElement.outerHTML);
 const pdfNative=await browser.newPage({viewport:{width:794,height:1123}});
 await pdfNative.setContent(srcdoc);
 await pdfNative.evaluate(()=>document.fonts.ready);
 const pdf=await pdfNative.pdf({preferCSSPageSize:true,printBackground:true,path:'/tmp/mss-ruby-pf.pdf'});
 assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1,'Chromium export A4 page count');
 // Simulate a print driver/browser that suppresses background graphics.
 await pdfNative.addStyleTag({content:'*{-webkit-print-color-adjust:economy!important;print-color-adjust:economy!important}'});
 const plainPdf=await pdfNative.pdf({preferCSSPageSize:true,printBackground:false,path:'/tmp/mss-ruby-pf-plain.pdf'});
 assert.equal((plainPdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1,'One sheet without backgrounds');
 await pdfNative.close();
 await overlay.getByRole('button',{name:'Вернуться к редактированию'}).click();
 const reopen=async id=>p.evaluate(id=>openDoc(docs.find(d=>d.id===id)),id);
 await p.reload({waitUntil:'domcontentloaded'});
 await panel.waitFor({state:'attached'});
 await p.locator('#mssCinema78').waitFor({state:'detached',timeout:15000});
 await reopen(pfId);
 assert.equal(await panel.isVisible(),true);
 await panel.getByText('Подписи на А4',{exact:true}).click();
 assert.equal(await panel.getByLabel('ФИО разработчика',{exact:true}).inputValue(),'Константинопольская Александра Владимировна');
 const oldData=await p.evaluate(id=>docs.find(d=>d.id===id),seed.dishId);
 assert.equal(oldData.rubyLacquerPf,undefined,'Ordinary dishes must be unmodified');
 await reopen(seed.dishId);
 assert.equal(await panel.isVisible(),false);
 await p.locator('#preview28').click();
 assert.equal(await overlay.isVisible(),false);
 await p.locator('#previewDialog28, .preview-dialog28[open]').waitFor({state:'visible'});
 await p.locator('#previewClose28').click();
 await reopen(pfId);
 await panel.getByRole('button',{name:'Шаблон: Ruby Lacquer',exact:true}).click();
 await p.locator('#preview28').click();
 assert.equal(await overlay.isVisible(),false);
 await p.locator('#previewClose28').click();
 await panel.getByRole('button',{name:'Шаблон: стандартный А4',exact:true}).click();
 await p.locator('#preview28').click();
 await overlay.waitFor({state:'visible'});
 await overlay.getByRole('button',{name:'Вернуться к редактированию'}).click();
 await p.evaluate(()=>{mode30.value='multi';mode30.dispatchEvent(new Event('change')); const rs=$('pfRows30').rows;[['Выпуск А','200'],['Выпуск Б','120']].forEach(([name,g],i)=>{const a=rs[i].querySelectorAll('input');a[0].value=name;a[1].value=g;a[1].dispatchEvent(new Event('input',{bubbles:true}))});});
 if(!await panel.locator('.ruby-pf-byoutput').isVisible())await panel.getByText('Выход и применение',{exact:true}).click();
 await panel.locator('.ruby-pf-byoutput').getByLabel('Фактический выход, г',{exact:true}).first().fill('199');
 await p.locator('#preview28').click();
 await paper.waitFor();
 assert.match(await paper.innerText(),/Выпуск А[\s\S]*199[\s\S]*Выпуск Б/);
 await overlay.getByRole('button',{name:'Вернуться к редактированию'}).click();
 await p.evaluate(()=>{field('step0').value='Длинный текст '.repeat(1300)});
 await p.locator('#preview28').click();
 await p.waitForFunction(()=>document.querySelector('#rubyPfPreview [role=status]').textContent.includes('не помещается'));
 assert.equal(await overlay.getByRole('button',{name:'PDF / печать'}).isEnabled(),false,'Do not silently clip extra pages');
 assert.deepEqual(errs,[]);
 console.log('Ruby PF: mobile cards, editable fields, fifth stage, single-page Chromium PDF, save/reload, legacy dish + PF opt-out, multi-output and overflow checks passed.');
}finally{await browser?.close();server.close()}
