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
const dir=process.env.MSS_NUTRI_FIXTURES;
if(!dir){server.close();process.exit(0)}
const base=JSON.parse(await readFile(resolve(dir,'latest.json'),'utf8'));
const file=await readFile(resolve(dir,'nutrition-patch.json'));
try{
 browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args,headless:true});
 const ctx=await browser.newContext({viewport:{width:393,height:840},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await ctx.addInitScript(local=>{if(window.top===window.self&&!sessionStorage.getItem('nutrition-test-loaded')){for(const [k,v] of Object.entries(local))localStorage.setItem(k,v);sessionStorage.setItem('nutrition-test-loaded','1')}},Object.fromEntries(Object.entries(base.local).filter(([k])=>['mss-demo-v2','mss-ingredients-v28','mss-ingredients-hidden-v29'].includes(k))));
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url,{waitUntil:'domcontentloaded'});await p.locator('#mssCinema78').waitFor({state:'detached'});
 const settings=p.locator('#uiSettings32');await settings.click({timeout:5000});
 const pick=p.locator('#nutritionAuditPick'),apply=p.locator('#nutritionAuditApply'),status=p.locator('#nutritionAuditStatus');
 const stage=async b=>{const [chooser]=await Promise.all([p.waitForEvent('filechooser'),pick.click()]);await chooser.setFiles({name:'review.json',mimeType:'application/json',buffer:b})};
 let bad=JSON.parse(file);bad.raw[0].before.kcal='-99';
 await stage(Buffer.from(JSON.stringify(bad)));
 await p.waitForFunction(()=>document.querySelector('#nutritionAuditStatus').textContent.includes('Не применено'),null,{timeout:5000});assert.equal(await apply.isVisible(),false);
 await stage(file);
 await p.waitForFunction(()=>document.querySelector('#nutritionAuditStatus').textContent.includes('К применению'),null,{timeout:8000}).catch(async e=>{console.log(await status.textContent());throw e});
 console.log(await status.textContent());await apply.click();
 await p.waitForFunction(()=>document.querySelector('#nutritionAuditStatus').textContent.includes('устаревших связей: 0'),null,{timeout:8000}).catch(async e=>{console.log(await status.textContent());throw e});
 const data=await p.evaluate(()=>({count:docs.length,raw:catalogEntries28().length,sesame:catalog28['кунжут белый'].data.kcal,issues:docs.flatMap(d=>linkIssues31(d,docs)),oil:docs.filter(d=>d.rows.some(r=>r.name==='Масло рафинированное для фритюра')).length,pf:docs.filter(d=>d.docType30==='pf').map(d=>[d.fields.code,d.fields.kcal,d.allergens]),keep:docs.map(d=>[d.id,d.fields.yield,d.fields.life,d.fields.temp])}));
 assert.equal(data.count,64);assert.equal(data.raw,47);assert.equal(data.sesame,'573');assert.deepEqual(data.issues,[]);assert.equal(data.oil,4);assert.equal(data.pf.filter(d=>d[1]).length,13);assert.ok(data.pf.find(d=>d[0]==='ТТК-0007')[2].includes('Кунжут'));assert.deepEqual(errors,[]);
 assert.deepEqual(data.keep,JSON.parse(base.local['mss-demo-v2']).map(d=>[d.id,d.fields.yield,d.fields.life,d.fields.temp]));
 console.log(data.pf);await p.reload({waitUntil:'domcontentloaded'});assert.equal(await p.evaluate(()=>docs.flatMap(d=>linkIssues31(d,docs)).length),0);console.log('Guarded import, 64 retained TTKs, 47 raw items, 14 PF, unchanged yields and storage.');
}finally{await browser?.close();server.close()}
