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
const src=process.env.MSS_READY_QA_ROOT;
if(!src)throw Error('Provide MSS_READY_QA_ROOT with snapshots and notes');
const original=JSON.parse(await readFile(resolve(src,'saved-ttk.json'),'utf8'));
let browser;
try{
 browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args,headless:true});
 const px=await browser.newContext({viewport:{width:395,height:850},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await px.addInitScript(seed=>{if(window===window.top&&!localStorage.getItem('mss-demo-v2'))localStorage.setItem('mss-demo-v2',JSON.stringify(seed))},original);
 await px.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 const p=await px.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 await p.goto(url);await p.locator('#mssCinema78').waitFor({state:'detached',timeout:15000});
 await p.locator('#uiSettings32').click();
 const b=p.getByRole('button',{name:'Импорт правок готовых ТТК'});
 const choose=p.waitForEvent('filechooser');await b.click();await (await choose).setFiles(resolve(src,'ready-card-notes.json'));
 await p.getByText('✓ Обновлено готовых ТТК: 50',{exact:true}).waitFor();
 const state=await p.evaluate(()=>JSON.parse(localStorage.getItem('mss-demo-v2')));
 assert.equal(state.length,original.length);
 assert.equal(state.filter(x=>x.readyProcedureRevision===1&&x.docType30!=='pf').length,50);
 for(const d of state){const old=original.find(x=>x.id===d.id);if(d.docType30==='pf')assert.deepEqual(d,old);else{
  assert.deepEqual(d.rows,old.rows);assert.deepEqual(d.allergens,old.allergens);for(const k of ['kcal','p','f','c','author','approver','yield','qty'])assert.deepEqual(d.fields[k],old.fields[k]);}}
 await p.locator('#closeSettings32').click();
 await p.evaluate(()=>openDoc(docs.find(d=>d.fields.code==='ТТК-0044')));
 await p.locator('#preview28').click();
 const v=p.locator('#sapphireDishPreview[open]');
 await v.getByText(/1 лист А4/).waitFor();
 const body=await p.frameLocator('#sapphireDishPreview iframe').locator('body').innerText();
 assert.match(body,/250 °C/);assert.match(body,/74 °C/);assert.match(body,/12 часов/);assert.match(body,/\+2…\+6 °C/);
 assert.doesNotMatch(body,/отпуск после утверждения|сверить по этикетк/i);
 assert.deepEqual(errors,[]);
 console.log('50 ready dishes updated with conflict guard; unchanged PF, quantities and allergens; A4 verified.');
}finally{await browser?.close();server.close()}
