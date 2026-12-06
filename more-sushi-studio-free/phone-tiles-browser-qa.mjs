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
const {photos,local}=JSON.parse(await readFile(resolve(dir,'after-nutrition.json'),'utf8'));
const seed=Object.fromEntries(Object.entries(local).filter(([k])=>['mss-demo-v2','mss-ingredients-v28','mss-ingredients-hidden-v29'].includes(k)));
async function stat(root){
 return root.locator(':scope > .table-row35').evaluateAll(rows=>rows.map(e=>{
  const photo=e.querySelector('.table-icon35'),i=photo.querySelector('img'),title=e.querySelector('.mss-tile-name'),status=e.querySelector('.table-status35');
  const b=e.getBoundingClientRect(),p=photo.getBoundingClientRect(),t=title?.getBoundingClientRect(),s=status.getBoundingClientRect(),css=getComputedStyle(e);
  return {x:b.x,y:b.y,h:b.height,mediaH:p.height,titleTop:t?.top,has:!!i,label:e.querySelector('.mss-tile-name')?.textContent,
   statusBottom:s.bottom,border:css.borderLeft,fill:css.backgroundImage,overflow:e.scrollWidth-e.clientWidth};
 }));
}
try{
 browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args,headless:true});
 for(const width of [320,393,520,1180]){
  const ctx=await browser.newContext({viewport:{width,height:875},isMobile:width<600,hasTouch:width<600,reducedMotion:'reduce'});
  await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await ctx.addInitScript(s=>{if(window.top===window.self)for(const [k,v] of Object.entries(s))localStorage.setItem(k,v)},seed);
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url,{waitUntil:'domcontentloaded'});await p.locator('#mssCinema78').waitFor({state:'detached'});
  await p.evaluate(async set=>{await loadPhotos40();for(const v of set)photoCache40.set(v.id,{mode:v.mode,data:v.data});go('library')},photos);
  const saved=p.locator('#saved'),rows=await stat(saved);
  if(width>600){
   await p.locator('#libraryTabs30 [data-filter=pf]').click();assert.equal((await stat(saved))[0].border,rows[0].border,'Desktop cards share the same frame');assert.equal(await saved.evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(/\s+/).length),4);
   assert.deepEqual(errors,[]);await ctx.close();continue;
  }
  assert.ok(rows.some(r=>r.has)&&rows.some(r=>!r.has));
  async function grid(root){
   const items=await stat(root);assert.ok(items.length>1);
   const eps=1.5,media=items[0].mediaH,border=items[0].border,fill=items[0].fill;
   for(let i=0;i<items.length;i++){
    const a=items[i],b=items[i+(i%2===0?1:-1)];
    assert.ok(Math.abs(a.mediaH-media)<eps&&a.mediaH>=148&&a.overflow<=2,JSON.stringify(a));
    assert.equal(a.border,border);assert.equal(a.fill,fill);
    if(b)for(const k of ['y','h','titleTop','statusBottom'])assert.ok(Math.abs(a[k]-b[k])<eps,JSON.stringify({width,k,a,b}));
   }
   return {media,border,fill};
  }
  const baseline=await grid(saved);
  if(width===520){
   const img=saved.locator('.product-photo38>img').first();await img.evaluate(async i=>{i.loading='eager';await i.decode()});
   const loc=p.locator('.ttkCard19').first();await loc.getByRole('button',{name:/Изменить фото/}).waitFor();
   if(process.env.MSS_TILE_SHOT)await p.screenshot({path:process.env.MSS_TILE_SHOT});
  }
  const switchList=p.getByRole('button',{name:'Список',exact:true});await switchList.click();
  assert.ok(await saved.getByRole('button',{name:/А4:/}).first().isVisible());
  assert.equal((await stat(saved))[0].border,(await stat(saved))[1].border);
  await p.getByRole('button',{name:'Сетка',exact:true}).click();
  for(const kind of ['pf','dish']){await p.locator('#libraryTabs30 [data-filter='+kind+']').click();assert.deepEqual(await grid(saved),baseline);}
  for(const [kind,id] of [['raw','#catalogList29'],['pf','#pfList30']]){
   await p.evaluate(k=>{go('ingredients');setBasePane30(k)},kind);
   const root=p.locator(id);assert.deepEqual(await grid(root),baseline);
   const item=root.locator('.agxCompact17').first();await item.locator('.mss-tile-name').click();
   assert.ok(await item.locator('.table-details35').getByText(/Аллергены/).isVisible());
  }
  assert.equal(await p.evaluate(()=>localStorage.getItem('mss-demo-v2')),seed['mss-demo-v2']);assert.deepEqual(errors,[]);
  console.log(width,'All/PF/Dishes/Raw: shared media, paired tile heights and aligned status; list actions intact');
  await ctx.close();
 }
}finally{await browser?.close();server.close()}
