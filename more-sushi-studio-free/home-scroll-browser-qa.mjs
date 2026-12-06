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
const seed=process.env.MSS_LINK_FIXTURES?JSON.parse(await readFile(resolve(process.env.MSS_LINK_FIXTURES,'after-nutrition.json'),'utf8')).local['mss-demo-v2']:null;
const baseline=process.env.MSS_HOME_BASELINE?await readFile(process.env.MSS_HOME_BASELINE,'utf8'):null;
async function geometry(p){return p.evaluate(()=>{
 const main=document.querySelector('body>main'),home=document.querySelector('#home'),nav=document.querySelector('body>.bottom'),footer=home.querySelector('.iceWater29'), sync=document.querySelector('.iceFooter32');
 const m=main.getBoundingClientRect(),n=nav.getBoundingClientRect(),f=footer.getBoundingClientRect(),s=sync.getBoundingClientRect();
 return {scroll:main.scrollTop,range:main.scrollHeight-main.clientHeight,overflow:getComputedStyle(main).overflowY,clip:getComputedStyle(home).overflowY,main:{top:m.top,bottom:m.bottom},nav:n.top,last:f.bottom,sync:s.bottom};
})}
async function swipe(p,cdp){
 const {main}=await geometry(p),x=145,y=Math.round(main.top+Math.min(390,(main.bottom-main.top)*.85));
 const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 await touch('touchStart',[{x,y}]);
 for(const d of [40,90,175,240]) await touch('touchMove',[{x,y:y-d}]);
 await touch('touchEnd',[]);
}
try{
 browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args,headless:true});
 for(const [width,height] of [[393,650],[430,780],[360,700],[430,1100],[844,790]]){
  let before;
  for(const old of (baseline?[true,false]:[false])){
   const ctx=await browser.newContext({viewport:{width,height},isMobile:width<=600,hasTouch:width<=600,reducedMotion:'reduce'});
   await ctx.route('**/*',r=>{
    if(!r.request().url().startsWith(url))return r.abort();
    if(old&&(r.request().url()===url+'/'||r.request().url()===url+'/index.html'))return r.fulfill({contentType:'text/html',body:baseline});
    return r.continue()
   });
   if(seed)await ctx.addInitScript(s=>{if(window.top===window.self)localStorage.setItem('mss-demo-v2',s)},seed);
   const p=await ctx.newPage();p.setDefaultTimeout(6000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(url,{waitUntil:'domcontentloaded'});await p.locator('#mssCinema78').waitFor({state:'detached'});
   const atTop=await geometry(p);
   if(old){before=atTop;console.log('before',width,height,atTop);await ctx.close();continue}
   if(width<=600){
    assert.equal(atTop.overflow,'auto');assert.equal(atTop.clip,'visible');
    if(atTop.range>5){
     const cdp=await ctx.newCDPSession(p);await swipe(p,cdp);
     await p.waitForFunction(()=>document.querySelector('body>main').scrollTop>5);
     const after=await geometry(p);assert.equal(after.nav,atTop.nav);assert.ok(after.main.bottom<=after.nav+1);
     await p.evaluate(()=>{const n=document.querySelector('body>main');n.scrollTop=n.scrollHeight});
     const end=await geometry(p);assert.ok(end.last<=end.nav+2,JSON.stringify(end));assert.ok(end.sync<=end.nav+2,JSON.stringify(end));
    }else assert.ok(atTop.last<=atTop.nav+2);
    await p.locator('.bottom [data-nav=library]').click();
    assert.ok(await p.locator('#library.active').isVisible());
    assert.notEqual(await p.locator('main').evaluate(e=>getComputedStyle(e).overflowY),'hidden');
   }else if(before)assert.deepEqual(atTop,before,'Tablet layout must remain unchanged');
   assert.deepEqual(errors,[]);console.log('after',width,height,atTop);await ctx.close();
  }
 }
}finally{await browser?.close();server.close()}
