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
const menu=[['Холодные','Холодные роллы'],['Запечённые','Запечённые роллы'],['Темпура','Темпура'],['Гунканы','Гунканы'],['Суши','Суши'],['Воки','Воки'],['Маки','Маки'],['Онигири','Онигири'],['Соусы','Соусы'],['Закуски','Закуски'],['Десерты','Десерты'],['Другие','Другие блюда']];
let browser;
try{
 browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args,headless:true});
 for(const viewport of [{width:360,height:800},{width:844,height:390},{width:1024,height:768},{width:1180,height:820}]){
  const px=await browser.newContext({viewport,hasTouch:viewport.width<=1024,isMobile:viewport.width<=1024,reducedMotion:'reduce'});
  await px.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  const p=await px.newPage(),errors=[];p.on('pageerror',err=>errors.push(err.message));
  await p.goto(url);await p.locator('#rubyPfPanel').waitFor({state:'attached'});await p.locator('#mssCinema78').waitFor({state:'detached',timeout:15000});
  const visible=(id)=>p.locator(id).waitFor({state:'visible',timeout:5000});
  const nav=n=>p.getByRole('navigation').getByRole('button',{name:n,exact:true}).filter({visible:true}).click();
  const color=(s)=>p.locator(s).first().evaluate(e=>{const x=getComputedStyle(e);return [x.color,x.backgroundColor,x.backgroundImage]});
  await p.evaluate(()=>{
   fresh('gold');go('editor');field('title').value='QA Маки';category.value='Маки';category.dispatchEvent(new Event('change'));
   const fields=$('rows').rows[0].querySelectorAll('input');fields[0].value='Кунжут';fields[1].value='10';fields[2].value='10';calc();save();
   fresh('gold');type30.value='pf';type30.onchange();go('editor');field('title').value='QA ПФ';
   const raw=$('rows').rows[0].querySelectorAll('input');raw[0].value='Кунжут';raw[1].value='10';raw[2].value='10';calc();save();
  });
  const fixture=await p.evaluate(async()=>{
   await loadPhotos40();
   const c=document.createElement('canvas');c.width=c.height=64;
   const ctx=c.getContext('2d');ctx.fillStyle='#ff995d';ctx.fillRect(16,16,32,32);
   const data=c.toDataURL('image/png');
   const dish=docs.find(d=>d.fields.title==='QA Маки'),pf=docs.find(d=>d.fields.title==='QA ПФ'),raw=catalogEntries28()[0].name;
   for(const [kind,title,ref] of [['dish',dish.fields.title,'doc:'+dish.id],['pf',pf.fields.title,pf.id+'/single'],['raw',raw,null]])photoCache40.set(photoId40(kind,title,ref),{mode:'custom',data});
   render();renderCatalog29();renderPf30();return {data,raw};
  });
  const seamless=async(s,label)=>{
   const node=p.locator(s).first();await node.waitFor({state:'visible'});
   const info=await node.evaluate(async el=>{
    const i=el.querySelector('img');await i.decode();
    const st=getComputedStyle(el),fs=getComputedStyle(i);
    const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.drawImage(i,0,0,64,64);
    return {bg:st.backgroundColor,picture:st.backgroundImage,alpha:g.getImageData(0,0,1,1).data[3],src:i.getAttribute('src'),blend:fs.mixBlendMode};
   });
   assert.deepEqual(info,{bg:'rgba(0, 0, 0, 0)',picture:'none',alpha:0,src:fixture.data,blend:'normal'},label+' keeps original transparent image with no white tile');
  };
  const fingerprint=await p.evaluate(()=>JSON.stringify(docs));
  for (const [label,title] of menu){
   await nav('Главная');
   await p.locator('.iceCategories32').getByRole('button',{name:label,exact:true}).click();
   await visible('#library.active .library-hero33 h1');assert.equal(await p.locator('#library .library-hero33 h1').innerText(),title);
   assert.ok(await p.locator('#categoryStrip37 button').count()>=13,'Always list all dish categories, including empty ones');
   const chosen=p.locator('#categoryStrip37 button[aria-pressed=true]');assert.ok((await chosen.innerText()).startsWith(title+' ·'));
   const bounds=await p.locator('#categoryStrip37').evaluate(e=>{
    const a=e.getBoundingClientRect(),b=e.querySelector('[aria-pressed=true]').getBoundingClientRect();
    return {selectedVisible:b.left>=a.left-1&&b.right<=a.right+1,width:a.width};
   });
   assert.ok(bounds.selectedVisible&&bounds.width<=viewport.width,'Selected category remains visible without expanding the viewport: '+title);
   if(label!=='Маки'){
    assert.equal((await color('#saved .table-empty35'))[0],'rgb(237, 248, 255)');
    assert.match((await color('#saved .table-empty35'))[2],/linear-gradient/);
   }
   await p.locator('#libraryNew33').click();await visible('.template-picker48[open]');
   assert.equal((await color('.picker-head48 h2'))[0],'rgb(237, 248, 255)');
   await p.locator('.template-picker48 .picker-head48 button').click();
  }
  await nav('Главная');await p.locator('.iceCategories32').getByRole('button',{name:'Маки',exact:true}).click();
  await seamless('#saved .ttkCard19>.table-icon35:has(>img)','Ready dish');
  await p.getByRole('button',{name:'Фото: QA Маки',exact:true}).click();await visible('.photo-dialog40[open]');
  await seamless('.photo-dialog40 .photo-preview40','Photo editor');
  assert.match((await color('.photo-dialog40 .photo-panel40'))[2],/rgb\(28, 61, 89\)/);
  await p.locator('.photo-dialog40').getByRole('button',{name:'Отмена',exact:true}).click();
  await p.getByRole('button',{name:'А4: QA Маки',exact:true}).click();await visible('.preview-dialog28[open]');
  assert.equal((await color('.preview-dialog28'))[1],'rgb(16, 45, 69)');
  assert.equal(await p.locator('.preview-dialog28 iframe').count(),1);
  await p.locator('#previewClose28').click();
  await p.evaluate(()=>openDoc(docs.find(d=>d.fields.title==='QA ПФ')));
  await visible('#rubyPfPanel');await visible('#allergyAssistant85');
  await seamless('#editor .editor-hero35 .editor-symbol35:has(>img)','PF editor');
  assert.match((await color('#rubyPfPanel .ruby-pf-top'))[2],/rgb\(28, 61, 89\)/);
  assert.equal((await color('#allergyAssistant85 label'))[0],'rgb(237, 248, 255)');
  for (const label of ['Технология','КБЖУ','Контроль','Всё','Рецептура']){
   const b=p.locator('.editor-tabs34').getByRole('button',{name:label,exact:true});
   await b.click();assert.equal(await b.getAttribute('aria-pressed'),'true');
   if(label==='Рецептура'){
    assert.equal((await color('#editor .production-tools30 label'))[1],'rgb(11, 36, 59)');
    assert.equal((await color('#editor .mass-settings .yield-tools'))[1],'rgb(11, 36, 59)');
   }
   if(label==='Технология')assert.equal((await color('#editor .pf-mode115'))[1],'rgb(11, 36, 59)');
   if(label==='КБЖУ')assert.match((await color('#ingredientData'))[2],/rgb\(36, 68, 95\)/);
  }
  await p.locator('#ttkDesignQuick50').click();await visible('#ttkDesigner50[open]');
  assert.equal((await color('#d50Theme'))[1],'rgb(11, 36, 59)');
  assert.match((await color('#ttkDesigner50 .d50-number button'))[2],/rgb\(36, 68, 95\)/);
  await p.locator('#d50Close').click();
  await p.getByText('Документ и партия',{exact:true}).click();await p.locator('#rubyPfPanel').getByLabel('Дата ТТК',{exact:true}).waitFor({state:'visible'});
  await p.locator('#preview28').click();await visible('#rubyPfPreview[open]');
  assert.equal((await color('#rubyPfPreview'))[1],'rgb(16, 45, 69)');
  const pf=p.frameLocator('#rubyPfView iframe').locator('.rl-sheet');await pf.waitFor();
  assert.equal(await pf.evaluate(e=>getComputedStyle(e).color),'rgb(17, 17, 17)','A4 remains untouched');
  await p.locator('#rubyPfPreview').getByRole('button',{name:'Вернуться к редактированию',exact:true}).click();
  if(viewport.width>=1050)await nav('Сырьё');else await nav('База');
  await p.locator('#pfTab30').click();
  await seamless('#pfList30 .table-icon35:has(>img)','PF card');
  await p.locator('#rawTab30').click();
  const rawPhoto=p.getByRole('button',{name:'Изменить фото: '+fixture.raw,exact:true});
  await rawPhoto.waitFor({state:'visible'});const rawLabel=await rawPhoto.getAttribute('aria-label');
  await seamless('#catalogList29 [aria-label="'+rawLabel+'"]','Raw material');
  await p.getByRole('button',{name:'Фильтры сырья',exact:true}).click();await visible('#rawFilters31');
  for(const name of ['Проработка','Без обработки','Уточнить','Все']){
   const b=p.locator('#rawFilters31').getByRole('button',{name,exact:true});await b.click();assert.equal(await b.getAttribute('aria-pressed'),'true');
  }
  await p.locator('#catalogAdd29').click();await visible('.catalog-editor29[open]');
  await p.locator('.catalog-editor29').getByRole('button',{name:'Отмена',exact:true}).click();
  assert.equal(await p.evaluate(()=>JSON.stringify(docs)),fingerprint,'Navigating and viewing styles must not alter saved TTK data');
  const phone=await p.evaluate(()=>matchMedia('(max-width:600px), (orientation:landscape) and (max-height:430px) and (pointer:coarse)').matches);
  if(phone){
   const unset=await p.locator('#ingredients>.workspaceSettings135').evaluate(e=>{
    const a=e.getBoundingClientRect(),b=document.querySelector('#ingredients>.agxTitle').getBoundingClientRect(),c=document.querySelector('#ingredients #templates32').getBoundingClientRect();
    return a.top>=b.top&&a.bottom<=b.bottom&&c.top>=a.bottom;
   });
   assert.equal(unset,true,'Settings gear must not cover templates on phones');
   await p.locator('#catalogList29 .table-details35 summary').first().click();
   assert.equal((await color('#catalogList29 .table-details35 p'))[0],'rgb(191, 216, 233)');
   await nav('Главная');await p.locator('.iceCloud29 .iceConnect29').click();await visible('#arcticCloud133[open]');
   assert.match((await color('#arcticCloud133 .mssSyncDetail83'))[2],/rgb\(28, 61, 89\)/);
   await p.locator('#cloudClose66').click();
   await p.evaluate(()=>openDoc(docs.find(d=>d.fields.title==='QA Маки')));
   await p.locator('#rows tr:first-child input[aria-haspopup=dialog]').click();
   await p.locator('#ingredientDialog42[open] .pick-row42').first().waitFor({state:'visible'});
   assert.match((await color('#ingredientDialog42 .pick-row42'))[2],/rgb\(36, 68, 95\)/);
   await p.locator('#ingredientClose28').click();
   await p.evaluate(()=>{fresh('gold');type30.value='pf';type30.onchange();go('editor');field('title').value='QA черновик';dirtyMark28();flushDraft28();go('library');});
   await visible('#library .ttkDrafts19');
   assert.match((await color('#library .ttkDrafts19'))[2],/rgb\(28, 61, 89\)/);
  }
  assert.deepEqual(errors,[]);
  console.log(viewport.width+' px: 12 category paths, selected rail, template picker, preview shells, photo, filters, editor tabs and read-only data checks passed');
  await px.close();
 }
}finally{await browser?.close();server.close()}
