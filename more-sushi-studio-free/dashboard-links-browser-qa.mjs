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
const dir=process.env.MSS_LINK_FIXTURES;
if(!dir){server.close();process.exit(0)}
try{
 browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args,headless:true});
 for(const [f,count,width] of [['after-nutrition.json',0,360],['latest.json',3,1180]]){
  const snapshot=JSON.parse(await readFile(resolve(dir,f),'utf8'));
  const raw=snapshot.local['mss-demo-v2'];
  const total=JSON.parse(raw).reduce((n,d)=>n+d.rows.filter(r=>r.pfRef30).length,0);
  assert.equal(total,133);
  const ctx=await browser.newContext({viewport:{width,height:830},isMobile:width<600,hasTouch:width<600,reducedMotion:'reduce'});
  await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await ctx.addInitScript(s=>{if(window.top===window.self)localStorage.setItem('mss-demo-v2',s)},raw);
  const p=await ctx.newPage();await p.goto(url,{waitUntil:'domcontentloaded'});await p.locator('#mssCinema78').waitFor({state:'detached'});
  const metric=p.getByRole('button',{name:/Связи ПФ/});await metric.waitFor({state:'visible'});
  const check=async n=>{
   assert.equal(await metric.locator('b').innerText(),String(total));
   assert.match(await metric.innerText(),new RegExp('На проверку: '+n));
   assert.equal(await metric.evaluate(e=>e.classList.contains('attention')),n>0);
  };
  await check(count);
  // The cloud refresh updates the existing dashboard nodes instead of rebuilding them.
  await p.evaluate(()=>dashboard32());
  await check(count);
  const next=JSON.parse(await readFile(resolve(dir,count?'after-nutrition.json':'latest.json'),'utf8')).local['mss-demo-v2'];
  await p.evaluate(s=>{docs=JSON.parse(s);dashboard32()},next);
  await check(count?0:3);
  await p.evaluate(s=>{docs=JSON.parse(s);dashboard32()},raw);
  await check(count);
  assert.match(await metric.innerText(),new RegExp('На проверку: '+count));
  assert.equal(await metric.evaluate(e=>e.classList.contains('attention')),count>0);
  await metric.click();assert.equal(await p.getByRole('button',{name:'Связи ('+count+')',exact:true}).getAttribute('aria-pressed'),'true');
  assert.equal(await p.locator('#saved .ttkCard19').count(),count);
  assert.equal(await p.evaluate(()=>localStorage.getItem('mss-demo-v2')),raw);
  console.log(width,total+' links, '+count+' TTKs to review, correct filtered list, data unchanged');
  await ctx.close();
 }
}finally{await browser?.close();server.close()}
