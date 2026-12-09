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
  field('step0').value='Подготовить сырьё и весы. Взвесить без тары: 480 г. Не кипятить.';
  field('step1').value='Смешать компоненты в ёмкости. Перемешать до однородности.';
  field('step2').value='Проверить смесь, фасовать и взвесить каждую ёмкость.';
  field('step3').value='Маркировать ёмкости и передать на хранение.';
  field('traces').value='Сведения о следах: тестовая этикетка';
  field('temp').value='Тест хранения не подтверждён';
  const a=$('rows').rows[0].querySelectorAll('input');
  a[0].value='Кунжут';a[1].value='500';a[2].value='480';calc();
  const sesame=[...document.querySelectorAll('#allergy label')].find(x=>x.textContent.trim()==='Кунжут')?.querySelector('input');
  if(sesame&&!sesame.checked)sesame.click();
  return {dishId};
 });
 const panel=p.locator('#rubyPfPanel');
 assert.equal(await panel.isVisible(),true);
 assert.equal(await panel.evaluate(el=>el.open),false);
 const first=await p.locator('#editor .editor-scroll41').evaluate(el=>el.firstElementChild.className);
 assert.match(first,/sheetwrap/);
 const editable=p.locator('#editor .editor-scroll41');
 const viewTop=()=>editable.evaluate(el=>el.firstElementChild.className);
 for(const key of ['technology','nutrition','control','all','recipe']){
  await p.locator('#editorTabs34 button[data-tab="'+key+'"]').click();
  assert.match(await viewTop(),/sheetwrap/);
  assert.equal(await panel.evaluate(el=>el.open),false);
  assert.equal(await p.locator('#allergyAssistant85').isVisible(),false);
  if(key==='technology'){
   for(const field of ['scope','raw'])
    assert.equal(await p.locator('#paper [data-f='+field+']').isVisible(),true);
   assert.match(await p.locator('.technology-block').textContent(),/Подготовка сырья/);
  }
 }
 await panel.locator(':scope > summary').click();
 assert.equal(await p.locator('#allergyAssistant85').isVisible(),false);
 await panel.locator('.ruby-pf-extra-helper > summary').click();
 assert.equal(await p.locator('#allergyAssistant85').isVisible(),true);
 await panel.locator('.ruby-pf-extra-helper > summary').click();
 for(const group of ['Документ и партия','Технология и фактические замеры','Выход и применение','Безопасность и источники','Подписи на А4']){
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
 const editDate=panel.getByLabel('Дата ТТК',{exact:true});
 assert.equal(await p.locator('[data-f=date]').evaluate(x=>x.readOnly),false);
 await editDate.fill('2026-11-28');
 assert.equal(await p.locator('[data-f=date]').inputValue(),'2026-11-28');
 const fields=[
  ['Предприятие, цех или филиал','QA Площадка'],
  ['Номер партии','P-31'],
  ['ФИО разработчика','Константинопольская Александра Владимировна'],
  ['Должность разработчика','Шеф-технолог'],
  ['ФИО утверждающего','Проверочный Утверждающий'],
  ['Фактический выход, г','471'],
  ['Назначение выхода','Тестовое назначение'],
  ['Источник аллергенов / следов','Маркировка поставщика']
 ];
 for(const [label,value] of fields)await panel.getByLabel(label,{exact:true}).fill(value);
 const st=panel.locator('.ruby-pf-stage').first();
 await st.getByLabel('Название этапа',{exact:true}).fill('Подготовка');
 await st.getByLabel('Оборудование',{exact:true}).fill('Весы');
 await st.getByLabel('Параметр / критерий',{exact:true}).fill('Контрольный параметр');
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
 for(const x of ['QA ПФ универсальный','QA Площадка','P-31','Шеф-технолог','Константинопольская Александра Владимировна','Запись после четвёртого шага','471 г','<проверочный текст>','Подпись'])assert.ok(printable.includes(x),'Missing from A4: '+x);
 assert.equal(await frame.locator('.rl-mast .rl-meta').count(),1);
 assert.match(await frame.locator('.rl-doc-date').innerText(),/Дата ТТК\s+28\.11\.2026/);
 assert.doesNotMatch(await frame.locator('.rl-mast').innerText(),/Партия/);
 assert.match(await frame.locator('footer').innerText(),/Партия: P-31/);
 const marked=await frame.locator('.rl-stage-action .rl-key').allTextContents();
 assert.deepEqual(marked,['Взвесить без тары','480 г','Не кипятить']);
 assert.equal(await frame.locator('.rl-stage-grid .rl-stage').count(),5);
 const band=frame.locator('.rl-stage-grid .rl-stage h3');
 assert.deepEqual(await band.evaluateAll(nodes=>nodes.map(n=>({badge:n.querySelector('span').textContent,title:[...n.childNodes].map(x=>x.nodeType===3?x.textContent:'').join('').trim(),align:Math.abs(n.querySelector('span').getBoundingClientRect().left-n.getBoundingClientRect().left)<2?'left':'other'}))),[
  {badge:'1',title:'Подготовка',align:'left'},{badge:'2',title:'Этап',align:'left'},
  {badge:'3',title:'Этап',align:'left'},{badge:'4',title:'Этап',align:'left'},
  {badge:'5',title:'Дополнительный этап',align:'left'}
 ]);
 assert.deepEqual(await frame.locator('.rl-nut thead th small').allTextContents(),['ккал','г','г','г']);
 assert.equal(await frame.locator('.rl-sign .rl-sign-cell span,.rl-sign .rl-date-cell span').count(),4);

 assert.match(printable,/Нетто[\s\S]*РАСЧЁТНЫЙ ВЫХОД[\s\S]*ФАКТИЧЕСКИЙ ВЫХОД/);
 assert.doesNotMatch(printable,/Черновик|Карта для подписания|Ruby Lacquer|ПФ\s*ТТК А4/i);
 // Critical text remains dark and table rules visible even without background graphics.
 const ink=await frame.locator('.rl-sheet').evaluate(el=>{
  const sample=s=>getComputedStyle(el.querySelector(s));
  return {body:getComputedStyle(el).color,title:sample('.rl-head h1').color,
   section:sample('.rl-box h2').color, rule:parseFloat(sample('.rl-box th').borderBottomWidth),
   stageRule:parseFloat(sample('.rl-stage').borderLeftWidth)};
 });
 assert.equal(ink.body,'rgb(17, 17, 17)');
 assert.equal(ink.title,'rgb(32, 59, 120)');
 const side=await frame.locator('.rl-passport').evaluate(el=>{
  const k=el.querySelector('.rl-kpis').getBoundingClientRect(),h=el.querySelector('.rl-head').getBoundingClientRect();
  return k.right<=h.left&&Math.abs(k.top-h.top)<3;
 });
 assert.equal(side,true,'PF passport quantities are pinned to the left of the title');

 const layout=await paper.evaluate(el=>{
  const q=(s)=>el.querySelector(s), b=(s)=>q(s).getBoundingClientRect();
  const colors=s=>[...el.querySelectorAll(s)].map(x=>getComputedStyle(x).color);
  const luminance=(rgb)=>rgb.match(/[0-9]+/g).map(Number).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((t,x,i)=>t+x*[.2126,.7152,.0722][i],0);
  const heads=[...el.querySelectorAll('.rl-box h2,.rl-process h2,.rl-stage h3 span')];
  const stacks=[...el.querySelectorAll('.rl-stage-stack')];
  return {route:b('.rl-recipe').right<b('.rl-outputs').left&&Math.abs(b('.rl-recipe').top-b('.rl-outputs').top)<1&&b('.rl-production').bottom<b('.rl-process').top,
   split:stacks.map(x=>[...x.querySelectorAll('h3 span')].map(y=>y.textContent).join('')).join('|'),
   stageColumns:stacks[0].getBoundingClientRect().right<stacks[1].getBoundingClientRect().left,
   nextRow:b('.rl-stage-extra').top>=Math.max(...stacks.map(x=>x.getBoundingClientRect().bottom)),
   facts:b('.rl-nut').right<b('.rl-all').left&&Math.abs(b('.rl-nut').top-b('.rl-all').top)<1,
   sign:[...el.querySelectorAll('.rl-sign')].every(x=>x.querySelector('table').rows[0].cells.length===3),
   embedded:[...el.ownerDocument.fonts].some(f=>f.family==='PF-Black'&&f.status==='loaded'),
   headingColors:new Set(colors('.rl-box h2,.rl-process h2')).size,
   badgeColors:new Set(colors('.rl-stage h3 span')).size,
   badgeSize:parseFloat(getComputedStyle(q('.rl-stage h3 span')).fontSize),
   weights:heads.map(x=>+getComputedStyle(x).fontWeight),
   minContrast:Math.min(...heads.map(x=>{const c=getComputedStyle(x);return (Math.min(1,luminance(c.backgroundColor))+.05)/(luminance(c.color)+.05)}))};
 });
 assert.ok(layout.route && layout.split==='12|34' && layout.stageColumns && layout.nextRow && layout.facts && layout.sign, JSON.stringify(layout));
 assert.ok(layout.headingColors>=5 && layout.badgeColors===4 && layout.badgeSize>=14, JSON.stringify(layout));
 const details=await paper.evaluate(el=>{
  const style=s=>[...el.querySelectorAll(s)].map(n=>getComputedStyle(n));
  const distinct=s=>new Set(style(s).map(c=>c.color)).size;
  const centered=s=>style(s).every(c=>c.textAlign==='center'&&c.verticalAlign==='middle');
  return {
   weights:distinct('.rl-kpis .rl-weight strong'), scope:distinct('.rl-passport .rl-info b'),
   stages:distinct('.rl-stage-notes b'), storage:distinct('.rl-storage .rl-kv b'),
   allergens:distinct('.rl-all-content>strong'), stageSize:parseFloat(style('.rl-stage h3')[0].fontSize),
   tables:centered('.rl-recipe th,.rl-recipe td,.rl-all th,.rl-outputs th,.rl-outputs tr:not(:last-child) td')
  };
 });
 assert.deepEqual(details,{weights:2,scope:4,stages:2,storage:4,allergens:1,stageSize:13,tables:true});
 assert.ok(layout.embedded, 'Embedded black weight is loaded before A4 measurement');
 assert.ok(layout.weights.every(w=>w>=850) && layout.minContrast>=6, JSON.stringify(layout));
 assert.match(printable,/Содержит/iu);
 assert.doesNotMatch(printable,/тестовая этикетка|Маркировка поставщика|Источник КБЖУ|Не подтверждено для этого ПФ/);
 assert.ok(ink.rule>=1.3 && ink.stageRule>=3);
 assert.equal(await frame.locator('script').count(),0);
 assert.ok(!printable.includes('12 часов с момента приготовления'),'Unconfirmed legacy default must not print as a PF shelf life');
 assert.match(printable,/Потери расчётные: 4 %/);
 assert.match(printable,/Потери по замеру: 5,8 %/);
 assert.ok(await paper.evaluate(el=>[...el.querySelectorAll('.rl-box>h2,.rl-process>h2')].every(x=>getComputedStyle(x).textAlign==='center')));
 assert.match(await frame.locator('.rl-storage').innerText(),/Срок годности:/);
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
 const cook=p.locator('#pfCookPreview');
 await p.locator('#pfCookOpen').click();
 await cook.getByRole('button',{name:'Скачать PNG'}).waitFor();
 const pngResult=p.waitForEvent('download');
 await cook.getByRole('button',{name:'Скачать PNG'}).click();
 const cookPng=await pngResult;
 assert.match(cookPng.suggestedFilename(),/Для поваров.*А4\.png$/);
 const pngBytes=await readFile(await cookPng.path());
 assert.deepEqual([pngBytes.readUInt32BE(16),pngBytes.readUInt32BE(20)],[2480,3508]);
 assert.equal(pngBytes.toString('ascii',37,41),'pHYs');
 assert.equal(pngBytes.readUInt32BE(41),11811);
 assert.ok(pngBytes.length>10000);
 await cook.getByRole('button',{name:'Закрыть',exact:true}).click();
 const reopen=async id=>p.evaluate(id=>openDoc(docs.find(d=>d.id===id)),id);
 await p.reload({waitUntil:'domcontentloaded'});
 await panel.waitFor({state:'attached'});
 await p.locator('#mssCinema78').waitFor({state:'detached',timeout:15000});
 await reopen(pfId);
 assert.equal(await panel.isVisible(),true);
 assert.equal(await p.locator('[data-f=date]').inputValue(),'2026-11-28');
 await panel.locator(':scope > summary').click();
 await panel.getByText('Подписи на А4',{exact:true}).click();
 assert.equal(await panel.getByLabel('ФИО разработчика',{exact:true}).inputValue(),'Константинопольская Александра Владимировна');
 const oldData=await p.evaluate(id=>docs.find(d=>d.id===id),seed.dishId);
 assert.equal(oldData.rubyLacquerPf,undefined,'Ordinary dishes must be unmodified');
 await reopen(seed.dishId);
 assert.equal(await panel.isVisible(),false);
 assert.equal(await p.locator('[data-f=date]').evaluate(x=>x.readOnly),true);
 await p.locator('#preview28').click();
 assert.equal(await overlay.isVisible(),false);
 await p.locator('#sapphireDishPreview[open]').waitFor({state:'visible'});
 await p.locator('#sapphireDishPreview').getByRole('button',{name:'Вернуться к редактированию'}).click();
 await reopen(pfId);
 assert.equal(await panel.locator('.ruby-pf-toggle').isVisible(),false);
 await p.locator('#preview28').click();
 await overlay.waitFor({state:'visible'});
 await overlay.getByRole('button',{name:'Вернуться к редактированию'}).click();
 await p.evaluate(()=>{mode30.value='multi';mode30.dispatchEvent(new Event('change')); const rs=$('pfRows30').rows;[['Выпуск А','200'],['Выпуск Б','120']].forEach(([name,g],i)=>{const a=rs[i].querySelectorAll('input');a[0].value=name;a[1].value=g;a[1].dispatchEvent(new Event('input',{bubbles:true}))});});
 if(!await panel.evaluate(el=>el.open))await panel.locator(':scope > summary').click();
 if(!await panel.locator('.ruby-pf-byoutput').isVisible())await panel.getByText('Выход и применение',{exact:true}).click();
 await panel.locator('.ruby-pf-byoutput').getByLabel('Фактический выход, г',{exact:true}).first().fill('199');
 await p.locator('#preview28').click();
 await paper.waitFor();
 assert.match(await paper.innerText(),/Выпуск А[\s\S]*199[\s\S]*Выпуск Б/);
 await overlay.getByRole('button',{name:'Вернуться к редактированию'}).click();
 // Dense data tests the actual production renderer, not a flattened design mockup.
 await p.evaluate(()=>{
  mode30.value='single';mode30.dispatchEvent(new Event('change'));
  const long='Проверить этикетку, целостность упаковки, наименование, фактическое количество и сроки. Показатели записывают в журнал производства и сверяют перед передачей следующей смене. ';
  const values={title:'Проверка длинной карты полуфабриката',scope:long,raw:long,storage:long,sale:long,transport:long,quality:long,safety:long,traces:long,step0:long.repeat(2),step1:long.repeat(2),step2:long.repeat(2),step3:long.repeat(2)};
  for(const [key,value] of Object.entries(values))field(key).value=value;
 });
 await p.locator('#preview28').click();
 await p.waitForFunction(()=>!document.querySelector('#rubyPfPreview [role=status]').textContent.includes('Проверяю'));
 const denseStatus=await overlay.getByRole('status').textContent();
 assert.match(denseStatus,/1 лист А4/,JSON.stringify(await paper.evaluate(el=>[el.getBoundingClientRect().height, ...[...el.children].map(c=>[c.className,c.getBoundingClientRect().height])])));
 assert.equal(await overlay.getByRole('button',{name:'PDF / печать'}).isEnabled(),true);
 const denseHtml=await overlay.locator('iframe').evaluate(e=>'<!doctype html>'+e.contentDocument.documentElement.outerHTML);
 const densePage=await browser.newPage({viewport:{width:794,height:1123}});
 await densePage.setContent(denseHtml);
 await densePage.evaluate(()=>document.fonts.ready);
 const dense=await densePage.pdf({preferCSSPageSize:true,printBackground:true,path:'/tmp/mss-route-dense.pdf'});
 assert.equal((dense.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1,'Dense route uses one A4');
 await densePage.close();
 await overlay.getByRole('button',{name:'Вернуться к редактированию'}).click();
 await p.evaluate(()=>{field('step0').value='Длинный текст '.repeat(1300)});
 await p.locator('#preview28').click();
 await p.waitForFunction(()=>document.querySelector('#rubyPfPreview [role=status]').textContent.includes('не помещается'));
 assert.equal(await overlay.getByRole('button',{name:'PDF / печать'}).isEnabled(),false,'Do not silently clip extra pages');
 assert.deepEqual(errs,[]);
 console.log('Ruby PF: mobile cards, editable fields, fifth stage, single-page Chromium PDF, save/reload, two sapphire templates and legacy cards, multi-output and overflow checks passed.');
}finally{await browser?.close();server.close()}
