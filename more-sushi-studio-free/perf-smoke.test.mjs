import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const js=html.match(/<script\b[^>]*>([\s\S]*?)<\/script>/i)[1];
test('application parses',()=>assert.doesNotThrow(()=>new Script(js)));
test('legacy storage keys retained and backup includes photographs and panorama',()=>{
 for(const key of ['mss-demo-v2','mss-demo-brand','mss-drive-client-id','mss-ingredients-v28','mss-drafts-v28','mss-ingredients-hidden-v29','mss-ttk-designer-v1'])assert.ok(js.includes(key));
 const backup=js.slice(js.indexOf('backupButton64.onclick='),js.indexOf('choose45.onclick='));
 assert.match(backup,/flushDraft28\(\)/);assert.match(backup,/getAll\(\)/);assert.match(backup,/horizonKey45/);assert.match(backup,/more-sushi-backup-v1/);
});
test('loss calculation exact and rejects invalid values',()=>{
 const code=js.slice(js.indexOf('function lossMath21('),js.indexOf(' const table=',js.indexOf('function lossMath21(')));
 const f=new Function(code+';return lossMath21;')();
 assert.equal(f('1000','','20','gross').net,'800');
 assert.equal(f('','800','20','net').gross,'1000');
 assert.equal(f('900','810','','pair').loss,10);
 assert.equal(f('100','120','','pair'),null);
 assert.equal(f('','80','100','net'),null);
});
test('photo load coalesces overlapping reads',async()=>{
 let count=0,resolve;
 const source=js.slice(js.indexOf('let photoLoadPending64='),js.indexOf('async function readPhotos64()'));
 const read=()=>{count++;return new Promise(r=>{resolve=r})};
 const load=new Function('readPhotos64',source+';return loadPhotos40;')(read);
 const a=load(),b=load();assert.equal(a,b);assert.equal(count,1);resolve();await a;
 const c=load();assert.equal(count,2);resolve();await c;
});
test('worker source parses',()=>assert.doesNotThrow(()=>new Script(readFileSync(new URL('./cutout-worker.mjs',import.meta.url),'utf8'))));

test('quick categories navigate and render once without stale filter',()=>{
 const src=js.slice(js.indexOf('function showDishes32('),js.indexOf('function panel32('));
 const factory=new Function('docs','typeOf30',`
  let deferLibraryRender64=false,libraryFilter30='all',selectedCategory37='old',renders=0,nav='';
  const search={value:'stale'},buttons=['all','dish','pf'].map(filter=>({dataset:{filter},setAttribute(k,v){this[k]=v}}));
  const $=id=>id==='search'?search:{querySelectorAll:()=>buttons};
  const render=()=>renders++;
  const go=id=>{nav=id;if(!deferLibraryRender64)render()};
  ${src}
  return {showDishes32,state:()=>({renders,nav,filter:libraryFilter30,category:selectedCategory37,search:search.value,pressed:buttons.map(x=>x['aria-pressed'])})};
 `);
 const a=factory([{docType30:'dish',fields:{category:'Суши'}}],d=>d.docType30);
 a.showDishes32('Суши');assert.deepEqual(a.state(),{renders:1,nav:'library',filter:'dish',category:'Суши',search:'',pressed:['false','true','false']});
 a.showDishes32('Воки');assert.equal(a.state().renders,2);assert.equal(a.state().category,'');assert.equal(a.state().search,'Воки');
 a.showDishes32();assert.equal(a.state().renders,3);assert.equal(a.state().search,'');
});

const doc65=(id,title=id)=>({id,fields:{title},rows:[],allergens:[]});
test('A4 layout uses one shared routine and stops at first successful fit',()=>{
 const source=js.slice(js.indexOf('function fitsA4('),js.indexOf('printDoc=function()',js.indexOf('function fitsA4(')));
 const fit=new Function(source+';return fitA4Modes65;')();
 const make=(needed)=>{const cls=new Set(),calls={n:0};return {calls,p:{classList:{add:k=>cls.add(k),remove:(...ks)=>ks.forEach(k=>cls.delete(k))},clientHeight:1123,get scrollHeight(){calls.n++;return (needed===0||needed===1&&cls.has('tight')||needed===2&&cls.has('dense28'))?1123:1200},querySelector:()=>({getBoundingClientRect:()=>({bottom:1100})}),getBoundingClientRect:()=>({bottom:1123})}}};
 for(const [n,ok,mode,count] of [[0,true,'Стандартный',1],[1,true,'Компактный',2],[2,true,'Плотный',3],[3,false,'Плотный',3]]){const {p,calls}=make(n);assert.deepEqual(fit(p),{ok,mode});assert.equal(calls.n,count)}
 assert.match(js,/function fitClone36\(p\)\{return fitA4Modes65\(p\)\}/);
});
test('TTK restore never overwrites different existing IDs',()=>{
 const src=js.slice(js.indexOf('function validDocs65('),js.indexOf('const fields='));
 const values=new Map();
 const factory=new Function('localStorage',`let docs=[],docsRaw65=null,docsReadError65='',checkpoint65=()=>{};${src};return {validDocs65,mergeDocs65,writeDocs65}`);
 const f=factory({getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)});
 const a=doc65('a'),b=doc65('b');
 assert.deepEqual(f.mergeDocs65([a],[a,b]),{added:1,docs:[a,b]});
 assert.throws(()=>f.mergeDocs65([a],[doc65('a','different')]),/ID/);
 assert.throws(()=>f.mergeDocs65([],[a,a]),/формат/);
 assert.throws(()=>f.mergeDocs65([],[{id:'broken'}]),/формат/);
});
test('TTK storage rejects stale tabs and malformed input without changing the raw value',()=>{
 const src=js.slice(js.indexOf('function validDocs65('),js.indexOf('const fields='));
 const key='mss-demo-v2',values=new Map([[key,JSON.stringify([doc65('a')])]]);
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const factory=new Function('localStorage',`let docs=[],docsRaw65=null,docsReadError65='',checkpoint65=()=>{};${src};return {writeDocs65}`);
 const f=factory(storage),other=factory(storage);
 f.writeDocs65([doc65('a'),doc65('b')]);const saved=values.get(key);
 assert.throws(()=>other.writeDocs65([doc65('a')]),/другой вкладке/);assert.equal(values.get(key),saved);
 values.set(key,'{broken');const broken=factory(storage);
 assert.throws(()=>broken.writeDocs65([]),/восстановления/);assert.equal(values.get(key),'{broken');
});

test('Chromium mobile workflow and actual PDF page count',{timeout:240000},async()=>{
 const {execFile}=await import('node:child_process');
 const {promisify}=await import('node:util');
 const run=promisify(execFile);
 const opts={timeout:180000,maxBuffer:8*1024*1024};
 try{
   const install=await run('npm',['install','--no-save','--package-lock=false','--no-audit','--no-fund','playwright-core','@sparticuz/chromium'],opts);
   console.log(install.stdout);
   const result=await run(process.execPath,['more-sushi-studio-free/browser-qa.mjs'],opts);console.log(result.stdout);
 }catch(e){console.error(e.stdout||'',e.stderr||'');throw e}
});
