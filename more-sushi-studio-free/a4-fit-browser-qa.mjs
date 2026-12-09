import {createServer} from 'node:http';
import {readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve,dirname,extname,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const root=dirname(fileURLToPath(import.meta.url));
const require=createRequire(process.env.MSS_QA_DEPS?pathToFileURL(resolve(process.env.MSS_QA_DEPS,'package.json')):import.meta.url);
const {chromium}=require('playwright-core');
const {PNG}=require('pngjs');
const {default:binary}=await import(pathToFileURL(require.resolve('@sparticuz/chromium')));
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
const server=createServer(async(req,res)=>{try{
 const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 const file=resolve(root,'.'+(path==='/'?'/index.html':path));
 if(!file.startsWith(root+sep))throw Error('path');
 res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(await readFile(file));
}catch{res.writeHead(404);res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args,headless:true});
 const context=await browser.newContext({viewport:{width:393,height:873},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 const p=await context.newPage();p.setDefaultTimeout(15000);
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.locator('#mssCinema78').waitFor({state:'detached'});
 const exportPng=async dlg=>{
  const event=p.waitForEvent('download');await dlg.getByRole('button',{name:'Скачать PNG'}).click();
  const file=await event,bytes=await readFile(await file.path());const out=PNG.sync.read(bytes);
  assert.deepEqual([out.width,out.height],[2480,3508]);
  assert.equal(bytes.toString('ascii',37,41),'pHYs');assert.equal(bytes.readUInt32BE(41),11811);
  return {bytes,out};
 };
 const drawer=async(id,sheet,inflate=0,original)=>{ 
  const dlg=p.locator('#'+id), root=dlg.frameLocator('iframe').locator(sheet);await root.waitFor();
  if(original){const result=await exportPng(dlg);await writeFile(original,result.bytes);}
  await root.evaluate((el,inflate)=>{
   // A proper export must include the last row, not merely produce the expected image dimensions.
   if(inflate){
    const tall=document.createElement('div');tall.textContent='Длинный лист: сохраните нижние строки.';
    tall.style.cssText='display:block;flex:none;min-height:'+inflate+'px';el.append(tall);
   }
   const line=document.createElement('div');line.textContent='ПОСЛЕДНЯЯ СТРОКА А4';
   line.style.cssText='flex:none;width:150px;height:20px;margin-top:3px;background:rgb(18,158,198);color:black';
   el.append(line);
  },inflate);
  const {out}=await exportPng(dlg);
  let min=out.height,max=-1,marker=0,probe=0;
  for(let i=0;i<out.data.length;i+=4){
   const [r,g,b]=[out.data[i],out.data[i+1],out.data[i+2]];
   if(r===18&&g===158&&b===198){const y=Math.floor(i/4/out.width);min=Math.min(min,y);max=Math.max(max,y);marker++;}
   if((r===219&&g===3&&b===179)||(r===4&&g===193&&b===109))probe++;
  }
  assert.ok(marker>120&&max-min>=10&&max<out.height-9,id+' final row missing or cropped: '+[marker,min,max]);
  assert.equal(probe,0,'temporary probe marker was exported');
  await dlg.getByRole('button',{name:id==='pfCookPreview'?'Закрыть':id==='rawA4Image'?'Вернуться к сырью':'Вернуться к редактированию',exact:true}).click();
 };
 if(process.env.MSS_PNG_DOCS){
  const archive=JSON.parse(await readFile(process.env.MSS_PNG_DOCS,'utf8'));
  const d=JSON.parse(archive.local['mss-demo-v2']).find(d=>d.fields?.code==='ТТК-0065');
  assert.ok(d);await p.evaluate(d=>openDoc(d),d);
 }else{
  await p.evaluate(()=>{fresh('gold');go('editor');field('title').value='QA блюдо с длинными данными и подписями';field('step1').value='Проверить вкус, форму и выход. '.repeat(24);});
 }
 await p.locator('#preview28').click();
 await drawer('sapphireDishPreview','.rb-sheet',540,process.env.MSS_PNG_OUT);
 await p.locator('#pfCookOpen').click();await drawer('pfCookPreview','.sheet',180);
 await p.evaluate(()=>{fresh('gold');type30.value='pf';type30.onchange();go('editor');field('title').value='QA полуфабрикат';field('step0').value='Взвесить компоненты.';});
 await p.locator('#preview28').click();await drawer('rubyPfPreview','.rl-sheet',420);
 await p.evaluate(()=>{$('catalogName29').value='QA сырьё';$('rawA4Open').click();});
 await drawer('rawA4Image','.raw-a4-sheet',390);
 console.log('A4 PNG: 4 export types, final printed row pixels and lower margin verified, 300 dpi.');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
