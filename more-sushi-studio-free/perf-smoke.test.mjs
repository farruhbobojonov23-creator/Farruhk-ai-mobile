import './set-builder.test.cjs';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]);
const js=scripts.find(s=>s.includes('function lossMath21(')&&s.includes('function syncLabel83('));
assert.ok(js,'main application script exists');
test('application parses',()=>{for(const source of scripts)assert.doesNotThrow(()=>new Script(source))});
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
 a.showDishes32('Воки');assert.equal(a.state().renders,2);assert.equal(a.state().category,'Воки');assert.equal(a.state().search,'');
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

test('The only ready-dish A4 layout is Ruby; PF and legacy schema are preserved',()=>{
 const ruby=readFileSync(new URL('./ruby-lacquer-pf.js',import.meta.url),'utf8');
 const sapphire=readFileSync(new URL('./sapphire-templates.js',import.meta.url),'utf8');
 assert.doesNotThrow(()=>new Function(ruby));
 assert.doesNotThrow(()=>new Function(sapphire));
 assert.match(ruby,/d\.docType30==='pf'/);
 assert.match(ruby,/if\(isPf\(\)\)/);
 assert.match(html,/ruby-lacquer-pf\.js\?v=\d+/);
 assert.match(html,/sapphire-templates\.js\?v=\d+/);
 assert.match(sapphire,/Рубин на белом/);
 assert.doesNotMatch(sapphire,/Сапфировый паспорт блюда|existingDesign|sappDishDesign/);
 assert.match(sapphire,/return '<main class="sheet rb-sheet">'/);
 assert.match(sapphire,/Сапфировый паспорт ПФ/);
 assert.equal((js.match(/const themes=\[\['gold','White Gold'/g)||[]).length,1);
});

test('Chromium mobile workflow and actual PDF page count',{timeout:600000,skip:process.env.MSS_FULL_QA!=='1'?'Full browser/PDF regression runs separately in GitHub Actions':false},async()=>{
 const {execFile}=await import('node:child_process');
 const {promisify}=await import('node:util');
 const run=promisify(execFile);
 const opts={timeout:270000,maxBuffer:8*1024*1024};
 try{
   const install=await run('npm',['install','--no-save','--package-lock=false','--no-audit','--no-fund','playwright-core','@sparticuz/chromium'],opts);
   console.log(install.stdout);
   const result=await run(process.execPath,['more-sushi-studio-free/browser-qa.mjs'],opts);console.log(result.stdout);
   const ruby=await run(process.execPath,['more-sushi-studio-free/ruby-pf-browser-qa.mjs'],opts);console.log(ruby.stdout);
 }catch(e){console.error(e.stdout||'',e.stderr||'');throw e}
});

test('textarea resizing measures only edited field or batches full form',()=>{
 const src=js.slice(js.indexOf('function resizeText('),js.indexOf('function scopeText(',js.indexOf('function resizeText(')));
 const trace=[];const make=(id,rows,h)=>({tagName:'TEXTAREA',rows,style:{set height(v){trace.push([id,'write',v])}},get scrollHeight(){trace.push([id,'read']);return h}});
 const a=make('a',1,20),b=make('b',2,40);
 const resize=new Function('document',src+';return resizeText;')({querySelectorAll:()=>[a,b]});
 resize(a);assert.deepEqual(trace,[['a','write','auto'],['a','read'],['a','write','22px']]);
 trace.length=0;resize();assert.deepEqual(trace,[['a','write','auto'],['b','write','auto'],['a','read'],['b','read'],['a','write','22px'],['b','write','42px']]);
});
test('cloud backup transport uses login, revision guarded updates and no stored passwords',async()=>{
 const path=new URL('./cloud-backup.mjs',import.meta.url);
 const source=readFileSync(path,'utf8');
 assert.ok(!source.includes('service_role'));assert.ok(!/setItem\([^\n]*password/.test(source));
 const requests=[],responses=[{access_token:'test',user:{id:'user'},expires_in:3600},[{revision:'old',docs:[]}],[{revision:'new'}],[]];
 const oldFetch=globalThis.fetch;
 globalThis.fetch=async(url,opts)=>{requests.push({url,opts});return {ok:true,json:async()=>responses.shift()}};
 try{
 const m=await import(path.href+'?mock');
 assert.equal(m.signedIn(),false);await assert.rejects(()=>m.readBackup(),/Войдите/);
 await m.signIn('test@example.invalid','test-only');assert.equal(m.signedIn(),true);
 const prior=await m.readBackup();assert.equal(prior.revision,'old');
 await m.saveBackup([],prior.revision);assert.match(requests[2].url,/revision=eq.old/);assert.equal(requests[2].opts.method,'PATCH');assert.equal(requests[2].opts.headers.Authorization,'Bearer test');
 await assert.rejects(()=>m.saveBackup([],'old'),/другом устройстве/);m.signOut();assert.equal(m.signedIn(),false);
 }finally{globalThis.fetch=oldFetch}
});

test('report npm dependency audit and distinguish browser-served dependencies',async()=>{
 const {execFile}=await import('node:child_process');const {promisify}=await import('node:util');
 const run=promisify(execFile);let raw;
 try{raw=(await run('npm',['audit','--omit=dev','--json'],{timeout:45000,maxBuffer:8*1024*1024})).stdout}catch(e){raw=e.stdout}
 if(!raw){console.log('NPM SECURITY QA: audit unavailable');return}
 let audit;try{audit=JSON.parse(raw)}catch{console.log('NPM SECURITY QA: audit response not JSON');return}
 if(audit.error){console.log('NPM SECURITY QA:',JSON.stringify({error:audit.error.code||audit.error.summary}));return}
 const items=Object.entries(audit.vulnerabilities||{}).map(([name,v])=>({name,severity:v.severity,direct:v.isDirect,range:v.range,fixAvailable:v.fixAvailable,advisories:(v.via||[]).filter(x=>typeof x==='object').map(x=>({title:x.title,url:x.url,severity:x.severity}))}));
 const external=[...new Set([...html.matchAll(/https?:\/\/[^\s"'<>\x60]+/g)].map(m=>m[0]).filter(x=>/cdn\.jsdelivr|accounts\.google/.test(x)))];
 console.log('NPM SECURITY QA:',JSON.stringify({counts:audit.metadata?.vulnerabilities,items,externalBrowserDependencies:external,note:'Root repository dependencies are not automatically shipped with this static site. Review reachability and other apps separately; no forced package upgrades.'}));
});

test('cloud copy preserves deletions, updates only acknowledged revisions and compares JSONB safely',()=>{
 const src=js.slice(js.indexOf('function validDocs65('),js.indexOf('const fields='));
 const factory=new Function('localStorage',`let docs=[],docsRaw65=null,docsReadError65='',checkpoint65=()=>{};${src};return {planCloud68,mergeDocs65,sameDoc68}`);
 const f=factory({getItem:()=>null,setItem:()=>{}});
 const a=doc65('a'),b=doc65('b'),updated=doc65('a','new'),remoteEdit=doc65('a','remote');
 const reordered={allergens:[],rows:[],fields:{title:'a'},id:'a'};
 assert.equal(f.sameDoc68(a,reordered),true);
 assert.equal(f.mergeDocs65([a],[reordered]).added,0);
 assert.deepEqual(f.planCloud68([a,b],[updated],[a]),{docs:[updated,b],added:0,updated:1});
 assert.deepEqual(f.planCloud68([a,b],[a],[a,b]),{docs:[a,b],added:0,updated:0});
 assert.deepEqual(f.planCloud68([a],[a,b]),{docs:[a,b],added:1,updated:0});
 assert.throws(()=>f.planCloud68([remoteEdit],[updated],[a]),/Конфликт/);
 assert.throws(()=>f.planCloud68([a],[updated],[]),/Конфликт/);
});

test('shared database merges devices, pulls edits and protects concurrent changes',async()=>{
 const {reconcileShared}=await import('./shared-sync.mjs');
 const a=doc65('a','Browser'),b=doc65('b','Workspace'),rawA={rice:{name:'Рис'}},rawB={fish:{name:'Форель'}};
 const x=await reconcileShared({docs:[a],ingredients:rawA},{docs:[b],ingredients:rawB});
 assert.deepEqual(x.merged.docs,[a,b]);assert.deepEqual(x.merged.ingredients,{...rawA,...rawB});
 const edit={...a,fields:{title:'Browser edited'}};
 const y=await reconcileShared(x.merged,{docs:[edit,b],ingredients:x.merged.ingredients},x.baseline);
 assert.equal(y.merged.docs[0].fields.title,'Browser edited');
 const pull=await reconcileShared(y.merged,x.merged,x.baseline);
 assert.equal(pull.merged.docs[0].fields.title,'Browser edited');
 const conflict={...a,fields:{title:'Concurrent edit'}};
 await assert.rejects(()=>reconcileShared(y.merged,{docs:[conflict,b],ingredients:x.merged.ingredients},x.baseline),/Конфликт/);
 const deletion=await reconcileShared(y.merged,{docs:[b],ingredients:{}},y.baseline);
 assert.equal(deletion.merged.docs.length,2);assert.deepEqual(deletion.merged.ingredients,x.merged.ingredients);
});

test('cloud session survives reload, refreshes, excludes password and clears on logout',async()=>{
 const path=new URL('./cloud-backup.mjs',import.meta.url);
 const oldFetch=globalThis.fetch,oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),map=new Map(),calls=[];
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}});
 globalThis.fetch=async(url,opts)=>{calls.push({url,opts});return {ok:true,json:async()=>url.includes('grant_type=password')?{access_token:'access1',refresh_token:'refresh1',user:{id:'u'},expires_in:1}:url.includes('grant_type=refresh_token')?{access_token:'access2',refresh_token:'refresh2',user:{id:'u'},expires_in:3600}:[]}};
 try{
  const m=await import(path.href+'?persist1');await m.signIn('test@example.invalid','secret-only');assert.equal(m.sessionSaved(),true);assert.ok(!JSON.stringify([...map]).includes('secret-only'));
  const reopened=await import(path.href+'?persist2');assert.equal(await reopened.restoreSession(),true);assert.equal(reopened.sessionSaved(),true);assert.equal(reopened.accountId(),'u');
  assert.equal(calls.filter(x=>x.url.includes('grant_type=password')).length,1);assert.equal(calls.filter(x=>x.url.includes('grant_type=refresh_token')).length,1);
  await reopened.readBackup();assert.equal(calls.at(-1).opts.headers.Authorization,'Bearer access2');
  await reopened.signOut();assert.equal(map.size,0);const final=await import(path.href+'?persist3');assert.equal(await final.restoreSession(),false);
 }finally{globalThis.fetch=oldFetch;if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else delete globalThis.localStorage}
});

test('Workspace opens only canonical More Sushi',()=>{
 const hub=readFileSync(new URL('./workspace-hub.js',import.meta.url),'utf8');
 const mobile=readFileSync(new URL('./mobile.html',import.meta.url),'utf8');
 assert.doesNotThrow(()=>new Script(hub));
 assert.match(hub,/id:'more',name:'MORE SUSHI'[^\n]*https:\/\/moresushi\.onrender\.com/);
 assert.match(hub,/p\.id==='more'/);
 assert.match(mobile,/https:\/\/moresushi\.onrender\.com\/\?ocean=1&amp;view=editor/);
 assert.doesNotMatch(mobile,/more-sushi-studio\.onrender\.com/);
 assert.match(mobile,/workspace-hub\.js\?v=1\.10\.8/);
 assert.match(hub,/if\(p\.id==='more'\)merged\.url=p\.url/);
 assert.match(hub,/Number\(b\.id==='more'\)-Number\(a\.id==='more'\)/);
});
test('compact home reserves panorama and identifies sync scope',()=>{
 const styles=[...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m=>m[1]).join('\n');
 const compact=styles.match(/@media screen and \(min-width:361px\) and \(max-width:1049px\) and \(min-height:560px\)\s*\{([\s\S]*?)\n\}/g)||[];
 const css=compact.at(-1);
 assert.ok(css,'final compact home media rules must exist in the actual stylesheet');
 assert.match(css,/iceWater29\{flex:1 0 clamp\(48px,9cqh,70px\);min-height:48px;overflow:hidden\}/);
 assert.match(css,/chef-image363\{[^}]*width:100%;aspect-ratio:3\/1;object-fit:cover!important/);
 assert.match(css,/main\{padding-bottom:0;scroll-padding-bottom:0\}/);
 assert.match(html,/Облачная синхронизация/);
 assert.match(html,/Объединить и синхронизировать/);
});

test('WebView uses current auth module and does not claim an unsaved session is remembered',async()=>{
 assert.equal((html.match(/import\('\.\/cloud-backup\.mjs\?v=201'\)/g)||[]).length,2);
 assert.match(html,/cloudModule66\.sessionSaved\(\)/);
 const oldFetch=globalThis.fetch,oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>null,setItem:()=>{throw Error('storage denied')},removeItem:()=>{}}});
 globalThis.fetch=async()=>({ok:true,json:async()=>({access_token:'a',refresh_token:'r',user:{id:'u'},expires_in:3600})});
 try{const m=await import(new URL('./cloud-backup.mjs?denied',import.meta.url));await m.signIn('test@example.invalid','test-only');assert.equal(m.signedIn(),true);assert.equal(m.sessionSaved(),false)}finally{globalThis.fetch=oldFetch;if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else delete globalThis.localStorage}
});

test('automatic shared sync remembers opt-in per account and survives transient failure',async()=>{
 const code=js.slice(js.indexOf('function sharedPrefKey72()'),js.indexOf("$('cloudImport66').onclick",js.indexOf('function sharedPrefKey72()')));
 const store=new Map(),buttons={},listeners={},timers=[];
 const api=new Function('localStorage','window','document','setTimeout','clearTimeout','setInterval','$','confirm',`
 let account='a',sharedEnabled69=false,sharedError72='',sharedTimer72=0,cloudBusy66=false,attempts=0,fail=true;
 const cloudModule66={accountId:()=>account},cloudUi66=()=>{},stopLegacyAuto69=()=>{};
 const cloudRun66=async fn=>{try{await fn()}catch{}};
 const syncShared69=async()=>{attempts++;if(fail)throw Error('temporary');sharedError72=''};
 `+code+`
 return {enable:setShared72,restore:restoreShared72,tick:syncTick69,reset:()=>{sharedEnabled69=false},switchTo:v=>{account=v},recover:()=>{fail=false},state:()=>({sharedEnabled69,sharedError72,attempts})};`)(
 {getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},
 {addEventListener:(k,v)=>listeners[k]=v},{hidden:false,addEventListener:()=>{}},
 fn=>{timers.push(fn);return timers.length},()=>{},()=>{},
 id=>buttons[id]??=(id==='editor'?{classList:{contains:()=>false}}:{}),()=>true);
 api.enable(true);assert.equal(store.get('mss-shared-auto-v3:a'),'1');
 api.reset();api.restore();assert.equal(api.state().sharedEnabled69,true);
 api.tick();await Promise.resolve();await Promise.resolve();assert.equal(api.state().sharedEnabled69,true);assert.equal(api.state().sharedError72,'temporary');
 api.recover();api.tick();await Promise.resolve();await Promise.resolve();assert.equal(api.state().sharedError72,'');assert.equal(api.state().attempts,2);
 api.switchTo('b');api.reset();api.restore();assert.equal(api.state().sharedEnabled69,true);
 api.switchTo('a');api.restore();api.enable(false);api.reset();api.restore();assert.equal(api.state().sharedEnabled69,false);
 assert.match(js,/onDocsSaved68=\(\)=>\{if\(sharedEnabled69\)scheduleShared72/);
 assert.match(js,/catalog28=next;hiddenSet29=hidden;updateDatalist28\(\);try\{scheduleShared72/);
});

test('visual assets merge independently, verify payload hash and retain conflicting records',async()=>{
 const {assetDigest,assetAction,syncAssets}=await import('./asset-sync.mjs');
 const a={kind:'photo',record:{id:'category:1',mode:'custom',data:'a'}},b={kind:'photo',record:{id:'category:1',mode:'custom',data:'b'}},h={kind:'visibility',keys:['salt']};
 const ha=await assetDigest(a),hb=await assetDigest(b),hh=await assetDigest(h);
 assert.equal(assetAction(ha,hb,null),'conflict');assert.equal(assetAction(ha,hb,ha),'pull');assert.equal(assetAction(ha,hb,hb),'push');assert.equal(assetAction(null,hb,ha),'pull');
 const local=new Map([['photo/category:1',a],['raw-visibility',h]]),remote=new Map([['photo/category:1',{asset_id:'photo/category:1',revision:'1',digest:hb,payload:b}],['panorama',{asset_id:'panorama',revision:'1',digest:hh,payload:h}]]),base={};
 const transport={listAssets:async()=>[...remote.values()].map(({payload,...m})=>m),readAsset:async(id,rev)=>remote.get(id),saveAsset:async(id,digest,payload,rev)=>{remote.set(id,{asset_id:id,digest,payload,revision:'2'})}};
 const result=await syncAssets({transport,local,baseline:base,readLocal:async id=>local.get(id),applyLocal:async(id,p)=>local.set(id,p),ensureAccount:()=>{},onBaseline:(id,d)=>base[id]=d});
 assert.deepEqual(result,{pushed:1,pulled:1,conflicts:['photo/category:1']});assert.deepEqual(local.get('photo/category:1'),a);assert.deepEqual(remote.get('photo/category:1').payload,b);assert.equal(base['raw-visibility'],hh);
 const pull=await syncAssets({transport,local,baseline:{...base,'photo/category:1':ha},readLocal:async id=>local.get(id),applyLocal:async(id,p)=>local.set(id,p),ensureAccount:()=>{},onBaseline:()=>{}});
 assert.equal(pull.pulled,1);assert.deepEqual(local.get('photo/category:1'),b);
 assert.match(html,/Фото и оформление: подключить/);assert.match(html,/mss-ingredients-hidden-v29/);
});

test('home panorama has no duplicated decorative photo strips behind navigation',()=>{
 const css=html.slice(0,html.indexOf('</style></head>'));
 const nav='body[data-skin=arctic]:has(#home.active):not(.focus28) .bottom';
 const panorama='body[data-skin=arctic]:has(#home.active):not(.focus28) #home .iceWater29.landscapeLoaded37::after';
 assert.ok(css.includes(panorama+'{content:none;display:none;background:none}'));
 assert.ok(css.includes(nav+'::before{content:none;display:none;background:none}'));
 assert.ok(!css.includes('background:var(--aurora-foot53) center top'));
 assert.ok(css.includes(nav+'{isolation:isolate;border:1px solid #b9efff90;background:linear-gradient'));
});

test('home artwork retains existing image until the replacement decodes',async()=>{
 const code=js.slice(js.indexOf('function drawHomePhoto37('),js.indexOf('function refreshHomePhotos37('));
 let url='old',pending=[];
 class Img{decode(){return new Promise((ok,fail)=>pending.push({ok,fail}))}}
 const draw=new Function('Image','resolvedPhoto40','icon33',code+';return drawHomePhoto37;')(Img,()=>url,()=>'<svg/>');
 const art={firstChild:{src:'old'},_mssPhotoKey64:'old',replaceChildren(x){this.firstChild=x}};
 url='new';const a=draw(art,'metric','raw','raw','raw');assert.equal(art.firstChild.src,'old');
 const duplicate=draw(art,'metric','raw','raw','raw');assert.equal(a,duplicate);
 pending.shift().ok();await a;assert.equal(art.firstChild.src,'new');
 url='third';const b=draw(art,'metric','raw','raw','raw');url='new';await draw(art,'metric','raw','raw','raw');pending.shift().ok();await b;assert.equal(art.firstChild.src,'new');
 url='bad';const c=draw(art,'metric','raw','raw','raw');pending.shift().fail();await c;assert.equal(art.firstChild.src,'new');
});
test('initial art hydration is bounded and unchanged cloud poll skips DOM refresh',()=>{
 assert.match(html,/mss-art-loading74/);
 assert.match(js,/Promise\.allSettled\(\[initialPhotos74,atlasReady74,catsReady74,horizonReady74\]\)/);
 assert.match(js,/if\(result\.pulled\)\{await loadPhotos40\(\);refreshProductPhotos40\(\)/);
 assert.match(js,/if\(baseline\[k\]!==v\)/);
});

test('shared v2 converges raw add, edit and delete; stale clients never resurrect deletions',async()=>{
 const {reconcileV2}=await import('./shared-sync-v2.mjs');
 const raw=(name,n=1)=>({name,data:{n}}),doc=(id,rows=[])=>({id,fields:{title:id},rows,allergens:[]});
 const local=(ingredients={},hidden=[],docs=[],deletedDocs=[])=>({docs,ingredients,hidden,deletedDocs});
 const initial=await reconcileV2({docs:[],ingredients:{},state:{}},local({a:raw('a'),b:raw('b')},[],[doc('x')]));
 const other=await reconcileV2(initial.merged,local({c:raw('c')},['b']));
 assert.deepEqual(Object.keys(other.view.ingredients).sort(),['a','b','c']);assert.equal(other.conflicts,1);
 const removed=await reconcileV2(other.merged,{...other.view,ingredients:{a:raw('a'),c:raw('c')},hidden:['b']},other.baseline);
 assert.deepEqual(removed.view.hidden,['b']);assert.equal(removed.view.ingredients.b,undefined);
 const stale=await reconcileV2(removed.merged,other.view,other.baseline);
 assert.deepEqual(stale.view.hidden,['b']);assert.equal(stale.view.ingredients.b,undefined);
 const added=await reconcileV2(stale.merged,{...stale.view,ingredients:{...stale.view.ingredients,b:raw('b',2)},hidden:[]},stale.baseline);
 assert.equal(added.view.ingredients.b.data.n,2);assert.deepEqual(added.view.hidden,[]);
 const legacy=await reconcileV2(added.merged,local({},['b']));assert.equal(legacy.view.ingredients.b.data.n,2);
 const edited=await reconcileV2(added.merged,{...added.view,ingredients:{...added.view.ingredients,b:raw('b',3)}},added.baseline);
 const conflict=await reconcileV2(edited.merged,{...added.view,ingredients:{...added.view.ingredients,b:raw('b',4)}},added.baseline);
 assert.equal(conflict.view.ingredients.b.data.n,3);assert.ok(conflict.merged.state.conflicts.some(c=>c.record?.data?.n===4));
 const deleted=await reconcileV2(edited.merged,{...edited.view,docs:[],deletedDocs:['x']},edited.baseline);
 assert.deepEqual(deleted.view.docs,[]);assert.deepEqual((await reconcileV2(deleted.merged,edited.view,edited.baseline)).view.docs,[]);
 const dependent=await reconcileV2(edited.merged,{...edited.view,docs:[doc('y',[{pfRef30:'x/1'}])],deletedDocs:['x']},edited.baseline);
 assert.ok(dependent.view.docs.some(d=>d.id==='x'));assert.deepEqual(dependent.view.deletedDocs,[]);
 const migrated=await reconcileV2({docs:[],ingredients:{b:raw('b')},state:{legacyVisibility:true,visibility:{b:true}}},local({a:raw('a')}));
 assert.deepEqual(migrated.view.hidden,['b']);assert.equal(migrated.view.ingredients.b,undefined);
});

test('independent sync indicator never marks mere login or pending changes as saved',()=>{
 const source=js.slice(js.indexOf('function syncLabel83('),js.indexOf('let syncAccount83='));
 const label=new Function(source+';return syncLabel83;')();
 const pending={phase:'pending'},ok={phase:'ok',time:'20:22'},error={phase:'error'},busy={phase:'busy'},conflict={phase:'conflict',count:2};
 assert.equal(label(false,true,true,ok).mode,'warn');
 assert.equal(label(true,true,false,ok).mode,'warn');
 assert.equal(label(true,true,true,pending).text,'Ожидает');
 assert.equal(label(true,true,true,busy).mode,'busy');
 assert.equal(label(true,true,true,error).mode,'error');
 assert.equal(label(true,true,true,conflict).mode,'warn');
 assert.equal(label(true,false,true,ok).mode,'warn');
 assert.equal(label(true,true,true,ok).text,'✓ 20:22');
 assert.match(js,/trackSync83\('base',priorBaseSync83\)/);
 assert.match(js,/trackSync83\('photo',priorPhotoSync83\)/);
});


test('technology editor formats continuous speech in one editable text without writing TTK fields',()=>{
 const pf=scripts.find(s=>s.includes('function formatTech102('));assert.ok(pf);
 const code=pf.slice(pf.indexOf('function formatTech102('),pf.indexOf(' const ed=',pf.indexOf('function formatTech102(')));
 const run=new Function(code+';return formatTech102;')();
 assert.equal(run('Взвешиваем 2 кг креветок промываем креветки наливаем 4 л воды доводим до кипения бросаем креветки варим до готовности охлаждаем промываем холодной водой чистим перекладываем в гастроёмкость маркируем храним при +2…+6 °C'),'Взвесить 2 кг креветок. Промыть креветки. Налить 4 л воды. Довести до кипения. Поместить креветки. Варить до готовности. Охладить. Промыть холодной водой. Очистить. Переложить в гастроёмкость. Промаркировать. Хранить при +2…+6 °C.');
 assert.equal(run('Берём огурцы моем нарезаем соломкой перекладываем в контейнер маркируем'),'Взять огурцы. Промыть. Нарезать соломкой. Переложить в контейнер. Промаркировать.');
 assert.equal(run('Взвешиваем майонез добавляем соус смешиваем перекладываем в контейнер маркируем'),'Взвесить майонез. Добавить соус. Смешать. Переложить в контейнер. Промаркировать.');
 assert.equal(run(''),'');
 const noodles=run('сначала кастрюля Набрать 4 л воды вскипятить как только закипел вода закидывать туда лапшу на одну или две пачки вот зачем ставить таймер на 10 минут после 10 минут достать отсииживать промывать холодной водой образ затем убрать контейнер промаркировать всё готово');
 assert.match(noodles,/В кастрюлю налить 4 л воды\. Довести до кипения/);
 assert.match(noodles,/одну или две пачки/);assert.match(noodles,/10 минут/);assert.match(noodles,/Промыть холодной водой/);
 assert.match(noodles,/Уточнить: переложить продукт в контейнер или убрать контейнер/);
 assert.match(run('Добавляем соус не перемешиваем до готовности'),/не перемеш/);
 assert.match(pf,/class="pf-output102"/);assert.match(pf,/navigator\.clipboard\.writeText/);assert.match(pf,/SpeechRecognition/);
 assert.doesNotMatch(pf,/pfGroups87|CreateWebWorkerMLCEngine|pf-apply87|field\(keys\[i\]\)\.value\s*=/);
});

test('AI Horde is sole cloud editor, chooses online models and preserves final text',async()=>{
 const pf=scripts.find(s=>s.includes('function requestHorde111('));assert.ok(pf);
 const code=pf.slice(pf.indexOf('function hordePrompt111('),pf.indexOf(' const ed=',pf.indexOf('function hordePrompt111(')));
 const request=new Function(code+';return requestHorde111;')();
 const calls=[];
 const models={data:[{id:'Qwen3-32B',x_horde:{workers:0},context_length:8192,top_provider:{max_completion_tokens:512}},{id:'Qwen3-0.6B',x_horde:{workers:40},context_length:8192,top_provider:{max_completion_tokens:512}},{id:'Qwen3-14B',x_horde:{workers:2},context_length:8192,top_provider:{max_completion_tokens:256}}]};
 const reply=await request('Варим 10 минут',undefined,async(url,opts)=>{
  calls.push({url,opts});return {ok:true,json:async()=>url.endsWith('/models')?models:{model:'Qwen3-14B',choices:[{finish_reason:'stop',message:{content:'Варить 10 минут.',reasoning_content:'private'}}]}};
 });
 assert.deepEqual(reply,{text:'Варить 10 минут.',model:'Qwen3-14B'});
 assert.equal(calls[0].url,'https://oai.aihorde.net/v1/models');
 assert.equal(calls[1].url,'https://oai.aihorde.net/v1/chat/completions');
 assert.equal(calls[1].opts.credentials,'omit');
 assert.equal(calls[1].opts.headers.Authorization,'Bearer 0000000000');
 const payload=JSON.parse(calls[1].opts.body);assert.equal(payload.model,'Qwen3-14B');assert.equal(payload.max_tokens,256);assert.equal(payload.messages[1].content,'Варим 10 минут');
 await assert.rejects(request('test',undefined,async()=>({ok:false,status:429})),/HTTP 429/);
 await assert.rejects(request('test',undefined,async()=>({ok:true,json:async()=>({data:[]})})),/Нет доступных подходящих моделей/);
 await assert.rejects(request('test',undefined,async url=>({ok:true,json:async()=>url.endsWith('/models')?models:{choices:[{finish_reason:'length',message:{content:'partial'}}]}})),/полный текст/);
 await assert.rejects(request('Варить 10 минут',undefined,async url=>({ok:true,json:async()=>url.endsWith('/models')?models:{choices:[{finish_reason:'stop',message:{content:'Варить 20 минут.'}}]}})),/числовые параметры/);
 await assert.rejects(request('Промаркировать',undefined,async url=>({ok:true,json:async()=>url.endsWith('/models')?models:{choices:[{finish_reason:'stop',message:{content:'Переложить в контейнер.'}}]}})),/пропустил маркировку/);
 assert.doesNotMatch(pf,/Olala|kepler\.ai|show\(formatTech102\(source\.value\)\)/i);
 assert.match(pf,/pending103!==controller/);
});

test('realtime joins owner-filtered tables, invalidates on events and closes safely',async()=>{
 const oldFetch=globalThis.fetch;
 globalThis.fetch=async()=>({ok:true,json:async()=>({access_token:'test',user:{id:'owner-test'},expires_in:3600})});
 let socket;const signals=[];
 class FakeSocket{constructor(url){this.url=url;this.readyState=0;this.sent=[];socket=this}send(s){this.sent.push(JSON.parse(s))}close(){this.readyState=3}message(m){this.onmessage({data:JSON.stringify(m)})}}
 const m=await import('./cloud-backup.mjs?realtime-test');
 let handle;
 try{
  await m.signIn('test@example.invalid','test-only');handle=m.watchSharedChanges(x=>signals.push(x),FakeSocket);
  for(let i=0;i<20&&!socket;i++)await Promise.resolve();
  assert.ok(socket);assert.match(socket.url,/wss:.*vsn=1.0.0/);
  socket.readyState=1;socket.onopen();const join=socket.sent[0];
  assert.equal(join.event,'phx_join');assert.equal(join.payload.access_token,'test');
  assert.equal(join.payload.config.postgres_changes.length,4);
  assert.ok(join.payload.config.postgres_changes.every(x=>x.filter==='owner_id=eq.owner-test'));
  socket.message({topic:join.topic,event:'phx_reply',ref:join.ref,payload:{status:'ok',response:{postgres_changes:[1,2,3,4]}}});
  socket.message({topic:join.topic,event:'postgres_changes',payload:{data:{table:'mss_studio_shared_v2'}}});
  socket.message({topic:join.topic,event:'postgres_changes',payload:{data:{table:'unrelated'}}});
  assert.deepEqual(signals,[null,'mss_studio_shared_v2']);handle.close();assert.equal(handle.active(),false);
  socket.message({topic:join.topic,event:'postgres_changes',payload:{data:{table:'mss_studio_assets_v1'}}});
  assert.equal(signals.length,2);
 }finally{handle?.close();globalThis.fetch=oldFetch}
});

test('shared Chronos splash is valid and uses readiness rather than a timed percent',()=>{
 const intro=readFileSync(new URL('./ocean-cinema-intro.js',import.meta.url),'utf8');
 const mobile=readFileSync(new URL('./mobile.html',import.meta.url),'utf8');
 const hub=readFileSync(new URL('./workspace-hub.js',import.meta.url),'utf8');
 assert.doesNotThrow(()=>new Script(intro));
 assert.doesNotThrow(()=>new Script(hub));
 assert.ok(html.includes('ocean-cinema-intro.js?v=8'));
 assert.ok(mobile.includes('ocean-cinema-intro.js?v=8'));
 assert.ok(hub.includes('MoreSushiIntro.startup'));
 assert.ok(intro.includes('mss-art-loading74'));
 assert.ok(intro.includes('DOMContentLoaded'));
 assert.ok(intro.includes("FarruhChronosIntro/3"));
 assert.ok(intro.includes("KEY+':'+surface"));
 assert.ok(!intro.includes("window.top!==window.self"));
 assert.ok(!intro.includes('dt/duration'));
 assert.match(intro,/HOLD_MS=4000, FADE_MS=1000/);
});

test('legacy WebP assets are separate, valid and locally referenced',()=>{
 const assets=['icon-atlas','category-reference','header-panorama','category-atlas','chef-decor','aurora-foot','water-decor'];
 for(const name of assets){
  const path='photos/legacy136-'+name+'.webp';
  assert.ok(html.includes('./'+path),path);
  const bytes=readFileSync(new URL('./'+path,import.meta.url));
  assert.equal(bytes.toString('ascii',0,4),'RIFF',path);
  assert.equal(bytes.toString('ascii',8,12),'WEBP',path);
 }
 assert.ok(Buffer.byteLength(html)<Buffer.byteLength(readFileSync(new URL('../qa-fixtures/more-sushi-baseline-7976547.html',import.meta.url)))*.75,'HTML size budget');
});

test('recipe totals include every ingredient, ignore empty rows, and never show partial sums',()=>{
 const source=readFileSync(new URL('./recipe-weight-totals.js',import.meta.url),'utf8');
 const win={};new Script(source).runInNewContext({window:win,document:{getElementById:()=>null}});
 const {totals,format}=win.recipeWeights197;
 const ingredient=(gross,net,name='Ингредиент')=>({name,gross,net});
 const rows=[ingredient('1 000,50','800'),ingredient('2.25','2.125','Нори'),ingredient('','','')];
 assert.equal(totals(rows).gross,1002.75);
 assert.equal(totals(rows).net,802.125);
 assert.equal(totals([...rows,ingredient('',0)]).gross,null);
 assert.equal(totals([...rows,ingredient('',0)]).net,802.125);
 assert.equal(totals([...rows,ingredient(-1,'н/д')]).net,null);
 assert.equal(totals([]).gross,null);
 assert.equal(format(0,true),'0 г');
 assert.equal(format(null,true),'—');
 for(const file of ['sapphire-templates.js','ruby-lacquer-pf.js','pf-cook-sheet.js']){
  const template=readFileSync(new URL('./'+file,import.meta.url),'utf8');
  assert.ok(template.includes('<tfoot><tr class="recipe-totals197">'),file);
  assert.ok(template.includes('recipeWeights197'),file);
 }
});
