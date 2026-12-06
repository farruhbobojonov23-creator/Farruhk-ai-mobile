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
 const ctx=await browser.newContext({viewport:{width:393,height:840},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await page.locator('#mssCinema78').waitFor({state:'detached',timeout:15000});
 const before=await page.evaluate(()=>localStorage.getItem('mss-demo-v2'));
 const image=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=200;const x=c.getContext('2d');x.fillStyle='#782ce6';x.fillRect(40,40,110,110);return c.toDataURL()});
 const list=await page.evaluate(()=>catalogEntries28().map(x=>x.name));
 assert.ok(list.length>0);
 await page.locator('#uiSettings32').click();
 const status=page.locator('#packPhotoStatus'),pick=page.locator('#packPhotoPick'),apply=page.locator('#packPhotoApply');
 const load=async photos=>{const [chooser]=await Promise.all([page.waitForEvent('filechooser'),pick.click()]);await chooser.setFiles({name:'photos.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'mss-product-cutouts-v1',photos}))})};
 await load([{kind:'raw',name:list[0],data:image},{kind:'raw',name:'Нет такой карточки',data:image}]);
 await page.waitForFunction(()=>document.querySelector('#packPhotoStatus').textContent.includes('Карточка отсутствует'),null,{timeout:8000});assert.equal(await apply.isVisible(),false);
 const n=list.slice(0,2);await load(n.map(name=>({kind:'raw',name,data:image})));
 await page.waitForFunction(()=>document.querySelector('#packPhotoStatus').textContent.includes('Готово к установке: 2 фото'),null,{timeout:8000});await apply.click();
 await page.waitForFunction(()=>document.querySelector('#packPhotoStatus').textContent.includes('Установлено фото: 2'),null,{timeout:8000});
 const data=await page.evaluate(names=>names.map(name=>resolvedPhoto40('raw',name)),n);
 assert.deepEqual(data,[image,image]);assert.equal(await page.evaluate(()=>localStorage.getItem('mss-demo-v2')),before);
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>photoReady40===true);
 assert.deepEqual(await page.evaluate(names=>names.map(name=>resolvedPhoto40('raw',name)),n),[image,image]);
 assert.deepEqual(errors,[]);console.log('Photo pack atomically validates, writes only images and survives reload');
}finally{await browser?.close();server.close()}
