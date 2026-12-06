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
const fixtureDir=process.env.MSS_PHOTO_FIXTURES;
const fixtures=fixtureDir?JSON.parse(await readFile(resolve(fixtureDir,'more-sushi-photo-import.json'),'utf8')).photos:null;
const seed=fixtureDir?JSON.parse(await readFile(resolve(fixtureDir,'before-photo-update.json'),'utf8')).local:null;
try{
 browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args,headless:true});
 for(const viewport of [{width:360,height:800},{width:393,height:840},{width:844,height:390},{width:1180,height:820}]){
  const ctx=await browser.newContext({viewport,isMobile:viewport.width<1000,hasTouch:viewport.width<1000,reducedMotion:'reduce'});
  await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  if(seed)await ctx.addInitScript(s=>{if(window.top===window.self)for(const [k,v] of Object.entries(s))localStorage.setItem(k,v)},Object.fromEntries(Object.entries(seed).filter(([k])=>['mss-demo-v2','mss-ingredients-v28','mss-ingredients-hidden-v29'].includes(k))));
  const p=await ctx.newPage();await p.goto(url,{waitUntil:'domcontentloaded'});await p.locator('#mssCinema78').waitFor({state:'detached'});
  await p.evaluate(async set=>{
    await loadPhotos40();
    if(set){
     const found=new Map(pfCatalog30().map(x=>[x.code,x.ref]));
     for(const v of set)photoCache40.set(photoId40(v.kind,v.name,found.get(v.code)),{mode:'custom',data:v.data});
    }else{
     const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const c=canvas.getContext('2d');c.fillStyle='red';c.fillRect(7,7,50,50);const data=canvas.toDataURL();
     const raw=catalogEntries28()[0].name;
     photoCache40.set(photoId40('raw',raw),{mode:'custom',data});
    }
    renderCatalog29();renderPf30();
  },fixtures);
  await p.getByRole('navigation').getByRole('button',{name:viewport.width>=1050?'Сырьё':'База',exact:true}).filter({visible:true}).click({timeout:6000});
  for(const [name,id] of [['Сырьё','catalogList29'],['Полуфабрикаты','pfList30']]){
   await p.locator(name==='Сырьё'?'#rawTab30':'#pfTab30').click({timeout:6000});
   const items=p.locator('#'+id+' .product-photo38>img');
   if(!fixtures&&await items.count()===0)continue;
   await items.first().waitFor({state:'visible'});
   const report=await items.evaluateAll(async nodes=>{
    await Promise.all(nodes.map(i=>{i.loading='eager';return i.decode()}));
    const sheet=document.getElementById('mss-catalog-photo-scale147').sheet;const canvas=document.createElement('canvas');canvas.width=canvas.height=96;const c=canvas.getContext('2d',{willReadFrequently:true});
    const values=i=>{const b=i.getBoundingClientRect(),row=i.closest('.agxCompact17'),t=row.querySelector('.agxInfo17').getBoundingClientRect(),r=row.getBoundingClientRect();return {w:b.width,h:b.height,x:b.x,y:b.y,t:t.left,r:r.right,l:r.left,top:r.top,lower:r.bottom}};
    sheet.disabled=true;const before=nodes.map(values);sheet.disabled=false;
    return nodes.map((i,n)=>{
     const b=values(i),a=before[n],info=i.closest('.agxCompact17').querySelector('.agxInfo17>b').textContent;
     const style=getComputedStyle(i);c.clearRect(0,0,96,96);c.drawImage(i,0,0,96,96);const px=c.getImageData(0,0,96,96).data;let x0=96,y0=96,x1=0,y1=0;
     for(let j=0;j<96*96;j++)if(px[j*4+3]>80){const x=j%96,y=Math.floor(j/96);x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)}
     const bounds=[b.x+b.w*x0/96,b.y+b.h*y0/96,b.x+b.w*(x1+1)/96,b.y+b.h*(y1+1)/96];
     return {info,scale:style.scale,keepTitle:Math.abs(b.t-a.t)<0.5,ratio:b.w/a.w,alpha:px[3],fits:bounds[0]>=b.l-1&&bounds[2]<=b.t+1&&bounds[1]>=b.top-1&&bounds[3]<=b.lower+1,bounds,anchor:b};
    });
   });
   for(const i of report){assert.equal(i.scale,'1.25',i.info);assert.ok(Math.abs(i.ratio-1.25)<.012&&i.keepTitle,i.info);if(fixtures){assert.ok(i.fits,JSON.stringify({viewport,name,...i}));assert.equal(i.alpha,0,i.info)}}
   console.log(viewport.width,name,report.length,'photos are +25%, titles unchanged; approved cutouts fit');
  }
  await ctx.close();
 }
}finally{await browser?.close();server.close()}
