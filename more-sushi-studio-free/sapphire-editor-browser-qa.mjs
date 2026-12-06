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
const neutral={
 id:'legacy-gold',theme:'gold',docType30:'dish',allergens:['Молоко'],
 fields:{title:'Контроль палитры',date:'2026-12-06',code:'ТТК-1234',category:'Холодные роллы',qty:'8',yield:'290',step0:'Подготовить рис',kcal:'100'},
 rows:[{name:'Рис',gross:'290',net:'290'}]
};
try{
 browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args,headless:true});
 for(const viewport of [{width:360,height:800},{width:400,height:870},{width:844,height:390},{width:1180,height:895}]){
  const px=await browser.newContext({viewport,isMobile:viewport.width<1000,hasTouch:viewport.width<1000,reducedMotion:'reduce'});
  await px.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  const p=await px.newPage(),errors=[];p.on('pageerror',err=>errors.push(err.message));
  await p.goto(url);await p.locator('#mssCinema78').waitFor({state:'detached',timeout:15000});
  const color=loc=>loc.evaluate(x=>[getComputedStyle(x).backgroundColor,getComputedStyle(x).color,getComputedStyle(x).backgroundImage]);
  for(const [theme,docType30] of [['gold','dish'],['emerald','dish'],['ruby','pf']]){
   await p.evaluate(d=>openDoc(d),{...neutral,theme,docType30,fields:{...neutral.fields,category:docType30==='pf'?'Полуфабрикаты':'Холодные роллы'}});
   for(const [tab,locator,bg] of [
    ['recipe','#paper .recipe-block>h3','rgb(220, 234, 255)'],
    ['technology','#paper .technology-block>h3','rgb(237, 224, 250)'],
    ['nutrition','#paper .block:has(.nutrition)>h3','rgb(217, 243, 231)'],
    ['nutrition','#paper .block:has(#allergy)>h3','rgb(251, 224, 234)'],
    ['control','#paper .block:has(.storage-table)>h3','rgb(217, 241, 248)'],
    ['all','#paper .signature-card:first-child>h3','rgb(237, 224, 250)'],
   ]){
    await p.locator('#editorTabs34 [data-tab="'+tab+'"]').click();
    if(tab==='all'&&viewport.width<=600)await p.getByRole('button',{name:'Открыть все поля',exact:true}).click();
    const node=p.locator(locator).first();await node.waitFor({state:'visible'});
    const paint=await color(node);assert.equal(paint[0],bg,JSON.stringify({viewport,theme,tab,locator,paint}));assert.equal(paint[2],'none');
   }
   await p.locator('#editorTabs34 [data-tab=recipe]').click();
   const form=await color(p.locator('#paper .fields input[data-f=title]').first());assert.equal(form[0],'rgb(248, 251, 255)');
   assert.equal(await p.locator('#paper').getAttribute('data-theme'),theme,'No changes to old saved theme IDs');
   if(process.env.MSS_EDITOR_SAPPHIRE_PNG&&viewport.width===400&&theme==='gold')await p.screenshot({path:process.env.MSS_EDITOR_SAPPHIRE_PNG});
   await p.locator('#preview28').click();
   const d=docType30==='pf'?'#rubyPfPreview':'#sapphireDishPreview';
   const preview=p.locator(d+'[open]');await preview.getByText(/1 лист А4/).waitFor();
   const pageSheet=p.frameLocator(d+' iframe').locator(docType30==='pf'?'.rl-sheet':'.sheet');
   assert.match(await pageSheet.innerText(),/Контроль палитры/);await preview.getByRole('button',{name:'Вернуться к редактированию'}).click();
  }
  assert.deepEqual(errors,[]);console.log(viewport,'all Sapphire editor tabs and both A4 variants OK');
  await px.close();
 }
}finally{await browser?.close();server.close()}
