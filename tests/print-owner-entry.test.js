import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {installPrintOwnerEntry} from '../print-owner-entry.js';
import {installPrintSyncApi} from '../print-sync-api.js';
import {installRetiredPrintCompanies,COMPANY_API,COMPANY_WEB} from '../print-companies/entry.mjs';

async function setup(t,options={}){
 const app=express();app.use(express.json());app.use(express.urlencoded({extended:false}));
 const data=new Map(),store={storage:'yandex',read:async(k,f)=>structuredClone(data.has(k)?data.get(k):f),
  write:async(k,v)=>{data.set(k,structuredClone(v));},transaction:async f=>f()};
 const printOwner=installPrintOwnerEntry(app,{username:'test-chef',password:'a-test-password-not-production',secret:'a-test-secret-no-production',...options});
 const auth={enabled:true,verify:v=>v==='old-legacy-session'};
 installRetiredPrintCompanies(app);
 installPrintSyncApi(app,{store,auth,printOwner,prepCatalogImport:null});
 // Reflect the existing AI cookie check, which is deliberately not replaced.
 app.get('/ai-only',(req,res)=>res.sendStatus(auth.verify((req.headers.cookie||'').split(';').find(x=>x.trim().startsWith('fai_owner='))?.trim().slice(10))?200:401));
 const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s))});t.after(()=>new Promise(r=>server.close(r)));
 const host='127.0.0.1:'+server.address().port,base='http://'+host;
 const req=(path,{method='GET',cookie,device,staff,body,origin='https://'+host}={})=>{
  const h={origin};if(body)h['content-type']='application/json';if(cookie)h.cookie=cookie;
  if(device)h['x-farukh-print-device']=device;if(staff)h['x-farukh-print-staff']=staff;
  return fetch(base+path,{method,headers:h,body:body?JSON.stringify(body):undefined,redirect:'manual'});
 };
 return {req,data,login:body=>req('/farukh-print/owner/login',{method:'POST',body})};
}
const ownerPath='/farukh-print/owner/', prefix='/api/farukh-print';
const legacy='fai_owner=old-legacy-session', credentials={login:'test-chef',password:'a-test-password-not-production'};
test('Print owner session is separate, opens shell, and does not authorize AI',async t=>{
 const {req,login,data}=await setup(t);
 let r=await req(ownerPath);assert.equal(r.status,401);assert.match(await r.text(),/Вход владельца/);
 assert.equal((await req('/print-owner-shell.html')).status,404);
 const printHome=await req('/farukh-print/');
 assert.equal(printHome.status,200);
 const appHtml=await printHome.text();
 assert.match(appHtml,/href="\/farukh-print\/owner\/"[^>]*>.*Вход владельца/);
 assert.doesNotMatch(appHtml,/window.FARUKH_PRINT_EMPLOYEE_ENTRY=true/);

 assert.equal((await login({...credentials,login:'wrong'})).status,401);
 assert.equal((await req(ownerPath+'login',{method:'POST',body:credentials,origin:'https://other.example'})).status,403);
 r=await login(credentials);assert.equal(r.status,303);assert.equal(r.headers.get('location'),ownerPath);
 const set=r.headers.get('set-cookie');assert.match(set,/Secure; HttpOnly; SameSite=Lax/);const cookie=set.split(';')[0];
 r=await req(ownerPath,{cookie});assert.equal(r.status,200);assert.match(await r.text(),/print-control-root/);
 assert.equal(data.size,0,'Opening the shell must not write catalog or staff data');
 assert.equal((await req(prefix+'/admin/session',{cookie})).status,200);
 for(const path of ['/admin/catalog','/admin/staff','/admin/custom-labels','/admin/devices'])
  assert.equal((await req(prefix+path,{cookie})).status,200,path);
 assert.equal((await req('/ai-only',{cookie})).status,401);
 assert.equal((await req('/ai-only',{cookie:legacy})).status,200);
 assert.equal((await req(prefix+'/admin/session',{cookie:legacy})).status,200);
 assert.equal((await req(prefix+'/admin/pair',{method:'POST',cookie,origin:'https://other.example',body:{}})).status,401);
 const out=await req(ownerPath+'logout',{method:'POST',cookie});
 assert.equal(out.status,303);assert.match(out.headers.get('set-cookie'),/Max-Age=0/);
});
test('Existing paired device, employee and authorized print continue unchanged with new owner entry',async t=>{
 const {req,login}=await setup(t);
 const employee=await req(prefix+'/admin/staff',{method:'POST',cookie:legacy,body:{name:'Повар тест',login:'print_cook_test',point:'Плазма'}});
 assert.equal(employee.status,201);const user=await employee.json();
 const pub=await req(prefix+'/admin/catalog',{method:'PUT',cookie:legacy,body:{revision:0,products:[{kind:'prep',id:'test-j',name:'Тестовая этикетка',storage:'+2…+6 °C',hours:24}]}});
 assert.equal(pub.status,200);
 const pair=await req(prefix+'/admin/pair',{cookie:legacy,method:'POST',body:{}});assert.equal(pair.status,200);
 const joined=await req(prefix+'/device/pair',{method:'POST',body:{code:(await pair.json()).code,name:'Тестовое устройство'}});
 assert.equal(joined.status,200);const device=(await joined.json()).token;
 const signed=await req(prefix+'/device/staff/login',{device,method:'POST',body:{login:'print_cook_test',password:user.password}});
 assert.equal(signed.status,200);const staff=(await signed.json()).session;
 const owner=(await login(credentials)).headers.get('set-cookie').split(';')[0];
 // The new session can inspect the very same durable records.
 const staffList=await req(prefix+'/admin/staff',{cookie:owner});
 assert.equal(staffList.status,200);assert.equal((await staffList.json()).staff[0].login,'print_cook_test');
 assert.equal((await req(prefix+'/admin/catalog',{device,staff})).status,401);
 assert.equal((await req(prefix+'/admin/staff',{device,staff})).status,401);
 assert.equal((await req(prefix+'/device/staff/session',{device,staff})).status,200);
 const print=await req(prefix+'/device/staff/authorize-print',{device,staff,method:'POST',
  body:{productId:'test-j',point:'Плазма',copies:1,printedAt:new Date().toISOString(),catalogRevision:1}});
 assert.equal(print.status,200);
});
test('Rate limit, session expiration and absent owner setup fail closed',async t=>{
 let time=Date.now();
 const {req,login}=await setup(t,{now:()=>time});
 for(let i=0;i<6;i++)assert.equal((await login({login:'wrong',password:'bad'})).status,401);
 assert.equal((await login(credentials)).status,429);
 time+=16*60*1000;
 const cookie=(await login(credentials)).headers.get('set-cookie').split(';')[0];
 assert.equal((await req(ownerPath,{cookie})).status,200);
 time+=12*3600*1000+1;
 assert.equal((await req(ownerPath,{cookie})).status,401);
 const disabled=await setup(t,{password:''});
 assert.equal((await disabled.req(ownerPath)).status,503);
 assert.equal((await disabled.req(prefix+'/admin/session',{cookie:legacy})).status,200);
});

test('Fresh Android owner can sign in straight to the protected live prep catalogue',async t=>{
 const {req,login}=await setup(t);
 const locked=await req(ownerPath+'?catalog=prep');
 assert.equal(locked.status,401);
 assert.match(await locked.text(),/name="catalog" value="prep"/);
 const wrong=await login({...credentials,password:'wrong',catalog:'prep'});
 assert.equal(wrong.status,401);assert.match(await wrong.text(),/name="catalog" value="prep"/);
 const demo=await login({...credentials,catalog:'https://evil.invalid'});
 assert.equal(demo.headers.get('location'),ownerPath);
 const granted=await login({...credentials,catalog:'prep'});
 assert.equal(granted.status,303);
 assert.equal(granted.headers.get('location'),'/farukh-print/?ownerCatalog=prep');
 const cookie=granted.headers.get('set-cookie').split(';')[0];
 assert.equal((await req(ownerPath+'?catalog=prep',{cookie})).headers.get('location'),'/farukh-print/?ownerCatalog=prep');
 assert.equal((await req(prefix+'/admin/catalog')).status,401);
 const expected=Array.from({length:46},(_,i)=>({id:'prep-'+i,kind:'prep',name:'Тестовая заготовка '+i,hours:null,storage:'',needsReview:true}));
 assert.equal((await req(prefix+'/admin/catalog',{method:'PUT',cookie,body:{revision:0,products:expected}})).status,200);
 const loaded=await req(prefix+'/admin/catalog',{cookie});
 assert.equal(loaded.status,200);
 assert.equal((await loaded.json()).products.filter(x=>x.kind==='prep').length,46);
});

test('Guest preparations show live published names without exposing production or staff data',async t=>{
 const {req}=await setup(t);
 const pub=prefix+'/preview/preparations';
 const prep=(i)=>({id:'private-prep-'+i,kind:'prep',name:'Заготовка '+i,hours:24,storage:'Тестовые условия',point:'Скрытая точка',recipeMemo:'Скрытая рецептура',photo:'data:image/jpeg;base64,AAAA',needsReview:false});
 const prepared=Array.from({length:46},(_,i)=>prep(i+1));
 const ready={id:'private-ready',kind:'ready',name:'Блюдо',composition:'Секретный состав',needsReview:true};
 const draft={...prep(47),name:'Черновик для владельца',needsReview:true};
 assert.equal((await req(prefix+'/admin/catalog',{method:'PUT',cookie:legacy,body:{revision:0,products:[...prepared,ready,draft]}})).status,200);
 const published=await req(pub);
 assert.equal(published.status,200);
 assert.equal(published.headers.get('cache-control'),'no-store');
 const cards=(await published.json()).products;
 assert.equal(cards.length,46);
 assert.ok(!cards.some(card=>card.name===draft.name));
 for(const card of cards){
  assert.deepEqual(Object.keys(card).sort(),['id','label','name']);
  assert.match(card.id,/^preview-prep-[a-f0-9]{20}$/);
 }
 assert.equal(cards[0].name,'Заготовка 1');
 assert.equal((await req(prefix+'/admin/catalog')).status,401);
 assert.equal((await req(prefix+'/device/staff/authorize-print',{method:'POST',body:{productId:cards[0].id,copies:1}})).status,401);
 const rename={...prepared[0],name:'Обновлённая заготовка'};
 assert.equal((await req(prefix+'/admin/catalog',{method:'PUT',cookie:legacy,body:{revision:1,products:[rename,...prepared.slice(1),ready,draft]}})).status,200);
 const changed=(await (await req(pub)).json()).products;
 assert.equal(changed[0].name,'Обновлённая заготовка');
 assert.equal(changed[0].id,cards[0].id);
});


test('Guest prep cards reuse approved catalogue photo, not full owner data or draft photos',async t=>{
 const {req}=await setup(t);
 const webp='data:image/webp;base64,UklGRmAAAABXRUJQVlA4WAoAAAAQAAAADwAACwAAQUxQSAoAAAABB1DmiAhERP8DVlA4IDAAAADwAQCdASoQAAwAAUAmJaACdLoB+AAETAAA/t+AP/LPn8NnU5/9ej+ej+ej/OAAAAA=';
 const approved={id:'prep-secret-046',kind:'prep',name:'Краб замес',photo:webp,photoStyle:'manual',storage:'+2…+6 °C',hours:24,needsReview:false,recipeMemo:'owner only'};
 const draft={...approved,id:'draft-secret-01',name:'Черновик',needsReview:true};
 assert.equal((await req(prefix+'/admin/catalog',{method:'PUT',cookie:legacy,body:{revision:0,products:[approved,draft]}})).status,200);
 const uri=prefix+'/preview/preparations';
 const cards=(await (await req(uri)).json()).products;
 assert.equal(cards.length,1);assert.equal(cards[0].name,'Краб замес');
 assert.deepEqual(Object.keys(cards[0]).sort(),['id','label','name','photoUrl']);
 assert.deepEqual(cards[0].label,{storage:'+2…+6 °C',hours:24,prepEvent:'prepared'});
 const img=await req(cards[0].photoUrl);
 assert.equal(img.status,200);assert.equal(img.headers.get('content-type'),'image/webp');
 assert.equal(img.headers.get('x-content-type-options'),'nosniff');
 assert.ok((await img.arrayBuffer()).byteLength>0);
 assert.equal((await req(uri+'/prep-secret-046/photo')).status,404);
 const patched=await req(prefix+'/admin/catalog/photo',{method:'PATCH',cookie:legacy,body:{id:approved.id,name:approved.name,kind:'prep',photo:'',revision:1}});
 assert.equal(patched.status,200);
 assert.equal((await req(cards[0].photoUrl)).status,404,'previous URL is unavailable once photo is removed');
 assert.equal((await (await req(uri)).json()).products[0].photoUrl,undefined);
});

test('Retired company routes redirect old links and block all old API clients without touching data',async t=>{
 const {req,login,data}=await setup(t);
 const owner=(await login(credentials)).headers.get('set-cookie').split(';')[0];
 for(const path of [COMPANY_WEB+'?staff=1',COMPANY_WEB+'?owner=1','/farukh-print/companies']){
  const res=await req(path,{cookie:owner});
  assert.equal(res.status,302);assert.equal(res.headers.get('location'),'/farukh-print/');
  assert.equal(res.headers.get('cache-control'),'no-store');
 }
 for(const [path,method] of [['/session?scope=test-dostavka','GET'],['/companies','GET'],['/login','POST'],['/companies/test-dostavka/labels','POST'],['/companies/test-dostavka/test-print','POST']]){
  const res=await req(COMPANY_API+path,{method,cookie:owner,body:method==='POST'?{}:undefined});
  assert.equal(res.status,410);assert.match((await res.json()).error,/других компаний отключён/);
 }
 assert.equal((await req(COMPANY_WEB+'pilot.js')).status,410);
 assert.equal(data.size,0);
 assert.equal((await req(ownerPath,{cookie:owner})).status,200);
});
