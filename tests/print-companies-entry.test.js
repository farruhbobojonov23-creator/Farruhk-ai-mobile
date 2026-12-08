import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {installPrintCompanies,COMPANY_API} from '../print-companies/entry.mjs';

test('Company pilot stays opt-in, uses separate durable keys and checks a cook before each one-sticker request',async t=>{
 let now=Date.parse('2026-12-07T20:59:50Z');
 const database=new Map(),dirty=[];
 const store={storage:'yandex',read:async(k,f)=>structuredClone(database.get(k)??f),
  write:async(k,d)=>{dirty.push(k);database.set(k,structuredClone(d));}};
 const app=express();app.use(express.json({limit:'10kb'}));
 installPrintCompanies(app,{store,authEnabled:true,printOwner:{verifyForPrint:req=>req.get('x-test-owner')==='true'},
  clock:()=>now,origin:'https://test.invalid'});
 const server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s))});
 t.after(()=>new Promise(r=>server.close(r)));
 const base='http://127.0.0.1:'+server.address().port;
 const owner={owner:true},manager={},cook={},anon={};
 const req=async(actor,url,body,status=200,origin='https://test.invalid')=>{
  const headers={...(actor.owner?{'x-test-owner':'true'}:{}),...(actor.cookie?{Cookie:actor.cookie}:{})};
  const res=await fetch(base+COMPANY_API+url,body===undefined?{headers}:{method:'POST',headers:{...headers,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const ans=await res.json();assert.equal(res.status,status,JSON.stringify(ans));
  assert.equal(res.headers.get('cache-control'),'no-store');
  const cookie=res.headers.get('set-cookie');
  if(cookie){
   assert.match(cookie,/Path=\/api\/farukh-print-companies\/; Secure; HttpOnly; SameSite=Strict/);
   actor.cookie=cookie.split(';')[0];
  }
  assert.equal(typeof ans.token,'undefined');
  return ans;
 };
 const route=op=>'/companies/test-dostavka/'+op;
 const page=await fetch(base+'/farukh-print/companies/');
 assert.equal(page.status,200);assert.match(page.headers.get('content-security-policy'),/frame-ancestors 'none'/);
 assert.match(await page.text(),/Тестовый макет/);
 await req(anon,'/companies',undefined,403);
 assert.deepEqual(dirty,[]);
 await req(owner,'/enter-owner',{},403,'https://other.invalid');
 await req(owner,'/enter-owner',{});
 const projectTeam=()=>req(owner,route('project-team'));
 assert.deepEqual((await projectTeam()).project,{
  id:'farukh-print',name:'Farukh Print',active:true,enabled:true,through:null,
  managers:{total:0,connected:0},cooks:{total:0,connected:0}
 });
 await req(anon,route('project-team'),undefined,403);
 await req(owner,'/companies/another-delivery/project-team',undefined,404);
 assert.equal((await req(owner,'/companies')).companies[0].slug,'test-dostavka');
 await req(owner,'/companies',{slug:'another-company'},404);
 await req(owner,route('access'),{enabled:true,through:'2026-12-07'});
 const creds={login:'manager',name:'Тестовый управляющий',password:'only-a-test-passphrase'};
 const managerRecord=(await req(owner,route('create-manager'),creds)).user;
 assert.equal(managerRecord.mustChangePassword,true);
 assert.deepEqual((await projectTeam()).project.managers,{total:1,connected:0});
 assert.equal((await projectTeam()).project.through,'2026-12-07');
 assert.equal((await req(owner,route('managers'))).members[0].login,'manager');
 await req(owner,route('create-manager'),creds,409);
 await req(anon,'/redeem',{scope:'test-dostavka'},410);
 await req(anon,route('create-manager'),creds,403);
 await req(manager,'/login',{login:creds.login,password:creds.password});
 assert.equal((await req(manager,'/session?scope=test-dostavka')).user.mustChangePassword,true);
 assert.equal((await req(manager,route('labels'),undefined,403)).token,undefined);
 await req(manager,route('create-cook'),{...creds,point:'Тестовая кухня'},403);
 await req(manager,'/change-password',{password:creds.password},400);
 const preChange={cookie:manager.cookie};
 await req(manager,'/change-password',{password:'permanent-manager-fixture'});
 assert.deepEqual((await projectTeam()).project.managers,{total:1,connected:1});
 await req(manager,route('project-team'),undefined,403);
 await req(preChange,'/session?scope=test-dostavka',undefined,403);
 assert.equal((await req(manager,'/session?scope=test-dostavka')).user.mustChangePassword,false);
 await req(anon,'/login',{login:creds.login,password:creds.password},401);
 await req(manager,route('create-manager'),{...creds,login:'another-manager'},403);
 const cookRecord=(await req(manager,route('create-cook'),{...creds,login:'cook',point:'Тестовая кухня'})).user;
 assert.equal(cookRecord.role,'cook');
 assert.deepEqual((await projectTeam()).cooks,[{name:creds.name,point:'Тестовая кухня',state:'pending'}]);
 assert.deepEqual((await projectTeam()).project.cooks,{total:1,connected:0});
 await req(cook,'/login',{login:'cook',password:creds.password});
 await req(cook,route('labels'),undefined,403);
 await req(cook,'/change-password',{password:'permanent-cook-fixture'});
 assert.deepEqual((await projectTeam()).project.cooks,{total:1,connected:1});
 assert.deepEqual((await projectTeam()).cooks,[{name:creds.name,point:'Тестовая кухня',state:'active'}]);
 await req(cook,route('project-team'),undefined,403);
 await req(manager,route('reset-cook'),{id:managerRecord.id,password:'cannot-reset-owner'},404);
 await req(cook,route('access'),{enabled:true,through:null},403);
 await req(cook,'/companies/unknown-delivery/labels',undefined,404);
 await req(owner,route('labels'),undefined,403);
 const {label,revision}=await req(manager,route('labels'),{revision:0,format:'30x20',name:'Образец',hours:1,storage:'Только тестовые данные'});
 assert.deepEqual((await req(cook,route('labels'))).labels,[]);
 await req(cook,route('test-print'),{id:label.id,revision,confirmed:true},404);
 const approved=await req(manager,route('approve'),{id:label.id,revision,authority:'ТТК',confirmed:true});
 const job={id:label.id,revision:approved.revision,confirmed:true};
 await req(cook,route('test-print'),{...job,confirmed:false},400);
 await req(manager,route('test-print'),job,403);
 await req(cook,route('test-print'),job,403,'https://other.invalid');
 const proof=await req(cook,route('test-print'),job);
 assert.deepEqual(proof,{sample:true,label:{format:'30x20',name:'Образец'},company:'Тестовая доставка',point:'Тестовая кухня'});
 const old=now;now=Date.parse('2026-12-07T21:00:00Z');
 const expired=await projectTeam();
 assert.equal(expired.project.enabled,true);
 assert.equal(expired.project.active,false);
 assert.deepEqual(expired.project.managers,{total:1,connected:0});
 assert.deepEqual(expired.project.cooks,{total:1,connected:0});
 assert.equal(expired.cooks[0].state,'blocked');
 await req(cook,route('test-print'),job,403);
 now=old;
 await req(owner,route('access'),{enabled:false,through:null});
 assert.equal((await projectTeam()).project.active,false);
 assert.equal((await projectTeam()).project.enabled,false);
 await req(cook,route('test-print'),job,403);
 assert(dirty.length>=5);
 await req(owner,route('access'),{enabled:true,through:null});
 await req(anon,'/login',{login:'cook',password:'permanent-cook-fixture'});
 await req(manager,'/login',{login:'manager',password:'permanent-manager-fixture'});
 await req(manager,route('reset-cook'),{id:cookRecord.id,password:'permanent-cook-fixture'},400);
 await req(manager,route('reset-cook'),{id:cookRecord.id,password:'reset-new-temp-fixture'});
 assert.equal((await projectTeam()).project.cooks.connected,0);
 assert.equal((await projectTeam()).cooks[0].state,'pending');
 await req(anon,route('labels'),undefined,403);
 await req(anon,'/login',{login:'cook',password:'permanent-cook-fixture'},401);
 const issued=await req(anon,'/login',{login:'cook',password:'reset-new-temp-fixture'});
 assert.equal(issued.user.mustChangePassword,true);
 now+=86_400_000;
 await req(cook,'/login',{login:'cook',password:'reset-new-temp-fixture'},401);

 assert(dirty.every(k=>k.startsWith('farukh-print-company-pilot-')));
 assert(!JSON.stringify([...database.values()]).includes(creds.password));
});

test('Company pilot refuses a non-persistent installation without touching its store',async t=>{
 const app=express();
 const store={storage:'disk',read:()=>assert.fail('disk must not be used'),write:()=>assert.fail('disk must not be used')};
 installPrintCompanies(app,{store,authEnabled:true,printOwner:{verifyForPrint:()=>true},durable:false});
 const server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s))});
 t.after(()=>new Promise(r=>server.close(r)));
 const r=await fetch('http://127.0.0.1:'+server.address().port+COMPANY_API+'/auth-state');
 assert.equal(r.status,503);
});

test('Owner can edit, pause, archive and restore a manager without changing any cook or credential',async t=>{
 const docs=new Map();
 const store={storage:'yandex',read:async(k,f)=>structuredClone(docs.get(k)??f),
  write:async(k,d)=>docs.set(k,structuredClone(d))};
 const app=express();app.use(express.json({limit:'10kb'}));
 installPrintCompanies(app,{store,authEnabled:true,printOwner:{verifyForPrint:req=>req.get('x-test-owner')==='true'},
  origin:'https://test.invalid'});
 const server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s))});
 t.after(()=>new Promise(r=>server.close(r)));
 const origin='http://127.0.0.1:'+server.address().port;
 const path=verb=>'/companies/test-dostavka/'+verb;
 const owner={owner:true},manager={},cook={},anon={};
 const post=async(actor,url,body,code=200)=>{
  const headers={...(actor.owner?{'x-test-owner':'true'}:{}),...(actor.cookie?{Cookie:actor.cookie}:{})};
  const r=await fetch(origin+COMPANY_API+url,body===undefined?{headers}:{method:'POST',headers:{...headers,Origin:'https://test.invalid','Content-Type':'application/json'},body:JSON.stringify(body)});
  const json=await r.json();assert.equal(r.status,code,JSON.stringify(json));
  const cookie=r.headers.get('set-cookie');if(cookie)actor.cookie=cookie.split(';')[0];
  return json;
 };
 const temp='test-temporary-secret',password='test-permanent-secret';
 const login=(actor,name,pw,code)=>post(actor,'/login',{login:name,password:pw},code);
 const session=actor=>post(actor,'/session?scope=test-dostavka');
 const {user:a}=await post(owner,path('create-manager'),{name:'Алина',login:'alina',password:temp});
 const {user:b}=await post(owner,path('create-manager'),{name:'Олег',login:'oleg',password:temp});
 const action=(action,actor=owner)=>post(actor,path('state-manager'),{id:a.id,action});
 const update=(data,actor=owner,code)=>post(actor,path('edit-manager'),{id:a.id,...data},code);
 await login(manager,'alina',temp);
 await post(manager,'/change-password',{password});
 const {user:c}=await post(manager,path('create-cook'),{name:'Повар',login:'cook',password:temp,point:'Тестовая кухня'});
 await login(cook,'cook',temp);
 await post(cook,'/change-password',{password:'cook-test-permanent-123'});
 await update({name:'Новое имя',login:'alina-new'},manager,403);
 await post(cook,path('state-manager'),{id:a.id,action:'archive'},403);
 await post(owner,path('state-manager'),{id:c.id,action:'archive'},404);
 await update({name:'Новое имя',login:b.login},owner,409);
 const oldManager={cookie:manager.cookie};
 assert.equal((await update({name:'Новое имя',login:'alina-new'})).user.login,'alina-new');
 await post(oldManager,'/session?scope=test-dostavka',undefined,403);
 await login(anon,'alina',password,401);
 await login(manager,'alina-new',password);
 assert.equal((await session(manager)).user.name,'Новое имя');
 await action('pause');
 await post(manager,'/session?scope=test-dostavka',undefined,403);
 await login(manager,'alina-new',password,403);
 await action('resume');
 await post(manager,'/session?scope=test-dostavka',undefined,403);
 await login(manager,'alina-new',password);
 await action('archive');
 await post(manager,'/session?scope=test-dostavka',undefined,403);
 await login(manager,'alina-new',password,403);
 const list=await post(owner,path('managers'));
 assert.equal(list.members.length,2);
 assert.ok(list.members.find(x=>x.id===a.id).archivedAt);
 assert.equal(list.members.find(x=>x.id===b.id).enabled,true);
 await post(owner,path('state-manager'),{id:a.id,action:'resume'},409);
 await update({name:'Из архива',login:'alina-new'},owner,409);
 const restored=await action('restore');
 assert.equal(restored.user.archivedAt,null);
 assert.equal(restored.user.enabled,false);
 await login(manager,'alina-new',password,403);
 await action('resume');await login(manager,'alina-new',password);
 assert.equal((await session(cook)).user.id,c.id);
 assert.equal(docs.get('farukh-print-company-pilot-registry-v1.json').sessions.length,0);
 assert.ok([...docs.keys()].some(k=>k.startsWith('farukh-print-company-pilot-session-v2-')));
 assert.ok([...docs.keys()].every(k=>k.startsWith('farukh-print-company-pilot-')));
});

test('Owner sees independent team counts and names for each registered company',async t=>{
 const company=(slug,name)=>({id:slug,slug,name,enabled:true,through:null,expiresAt:null,points:['Точка '+name]});
 const member=(id,companyId,role,extra={})=>({id,companyId,role,name:id,login:id,point:'Точка',enabled:true,mustChangePassword:false,...extra});
 const registry={version:1,companies:[company('test-dostavka','Компания А'),company('other-company','Компания Б')],
  users:[
   member('a-manager','test-dostavka','manager'),
   member('a-cook','test-dostavka','cook',{mustChangePassword:true}),
   member('b-cook','other-company','cook'),
   member('b-off','other-company','cook',{enabled:false}),
   member('b-archived','other-company','manager',{archivedAt:'2026-12-07',enabled:false}),
  ],invites:[],sessions:[]};
 const app=express();
 const store={storage:'yandex',read:async(k,f)=>structuredClone(k.endsWith('registry-v1.json')?registry:f),
  write:()=>assert.fail('Viewing the team must not change accounts')};
 installPrintCompanies(app,{store,authEnabled:true,printOwner:{verifyForPrint:req=>req.get('x-test-owner')==='true'}});
 const server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s))});
 t.after(()=>new Promise(r=>server.close(r)));
 const api='http://127.0.0.1:'+server.address().port+COMPANY_API+'/companies';
 const headers={'x-test-owner':'true'};
 const get=async path=>{const r=await fetch(api+path,{headers});assert.equal(r.status,200);return r.json();};
 assert.deepEqual((await get('')).companies.map(v=>v.slug),['test-dostavka','other-company']);
 const a=await get('/test-dostavka/project-team');
 const b=await get('/other-company/project-team');
 assert.deepEqual(a.project.managers,{total:1,connected:1});
 assert.deepEqual(a.project.cooks,{total:1,connected:0});
 assert.deepEqual(a.members.map(x=>x.name),['a-manager']);
 assert.deepEqual(a.cooks.map(x=>x.name),['a-cook']);
 assert.deepEqual(b.project.managers,{total:0,connected:0});
 assert.deepEqual(b.project.cooks,{total:2,connected:1});
 assert.deepEqual(b.members.map(x=>x.name),['b-archived']);
 assert.deepEqual(b.cooks.map(x=>x.name),['b-cook','b-off']);
 assert.equal((await fetch(api+'/other-company/project-team')).status,403);
 assert.equal((await fetch(api+'/other-company/access',{headers,method:'POST',body:'{}'})).status,403);
});

test('A transient company session save retries the identical snapshot; failed saves issue no cookie',async t=>{
 const docs=new Map(),attempts=[];let failCount=0,status=502;
 const store={storage:'yandex',read:async(k,f)=>structuredClone(docs.get(k)??f),
  write:async(k,d)=>{
   attempts.push(structuredClone(d));
   if(failCount-- >0)throw Object.assign(new Error('test storage failure'),{status});
   docs.set(k,structuredClone(d));
  }};
 const app=express();app.use(express.json());
 installPrintCompanies(app,{store,authEnabled:true,printOwner:{verifyForPrint:req=>req.get('x-test-owner')==='true'},
  origin:'https://test.invalid'});
 const server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s))});
 t.after(()=>new Promise(r=>server.close(r)));
 const base='http://127.0.0.1:'+server.address().port+COMPANY_API;
 const request=(p,data,headers={})=>fetch(base+p,{method:'POST',headers:{...headers,Origin:'https://test.invalid','Content-Type':'application/json'},body:JSON.stringify(data)});
 const account={login:'test-manager',name:'Тестовый управляющий',password:'a-synthetic-manager-password'};
 assert.equal((await request('/companies/test-dostavka/create-manager',account,{'x-test-owner':'true'})).status,200);
 const key='farukh-print-company-pilot-registry-v1.json';
 attempts.length=0;failCount=1;
 const success=await request('/login',account);
 assert.equal(success.status,200);
 assert.equal(success.headers.has('set-cookie'),true);
 assert.equal(attempts.length,2);
 assert.deepEqual(attempts[0],attempts[1]);
 assert.equal(docs.get(key).sessions.length,0);
 assert.equal([...docs.keys()].filter(k=>k.startsWith('farukh-print-company-pilot-session-v2-')).length,1);
 const before=structuredClone(docs.get(key));
 attempts.length=0;failCount=2;
 const unavailable=await request('/login',account);
 assert.equal(unavailable.status,503);
 assert.equal(unavailable.headers.has('set-cookie'),false);
 assert.equal(attempts.length,2);
 assert.deepEqual(docs.get(key),before);
 attempts.length=0;failCount=2;status=403;
 const deniedStore=await request('/login',account);
 assert.equal(deniedStore.status,503);
 assert.equal(attempts.length,1,'storage permissions errors are not retried');
 assert.equal(deniedStore.headers.has('set-cookie'),false);
});

test('Locked company registry no longer blocks sign-in or logout; sessions restore and revocations stay effective',async t=>{
 const docs=new Map(),operations=[];
 const registry='farukh-print-company-pilot-registry-v1.json';
 let locked=false;
 const store={storage:'yandex',read:async(k,f)=>structuredClone(docs.get(k)??f),write:async(k,data)=>{
  operations.push(k);
  if(locked&&k===registry)throw Object.assign(Error('fixture: registry locked'),{status:423});
  docs.set(k,structuredClone(data));
 }};
 async function server(){
  const app=express();app.use(express.json());
  installPrintCompanies(app,{store,authEnabled:true,origin:'https://test.invalid',
   printOwner:{verifyForPrint:req=>req.get('X-Owner-Test')==='yes'}});
  const listener=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s));});
  t.after(()=>new Promise(r=>listener.close(r)));
  const root='http://127.0.0.1:'+listener.address().port+COMPANY_API;
  return async(path,body,actor={})=>{
   const headers={...(actor.owner?{'X-Owner-Test':'yes'}:{}),...(actor.cookie?{Cookie:actor.cookie}:{})};
   const res=await fetch(root+path,body===undefined?{headers}:{method:'POST',headers:{...headers,Origin:'https://test.invalid','Content-Type':'application/json'},body:JSON.stringify(body)});
   const cookie=res.headers.get('set-cookie')?.split(';')[0];
   return {status:res.status,body:await res.json(),cookie};
  };
 }
 const start=await server(),owner={owner:true},scope='/session?scope=test-dostavka';
 const account={login:'demo-manager',name:'Управляющий',password:'fixture-temporary-only'};
 const path='/companies/test-dostavka/';
 const created=await start(path+'create-manager',account,owner);assert.equal(created.status,200);
 const ident=created.body.user.id;
 const initial=await start('/login',account);assert.equal(initial.status,200);
 const changed=await start('/change-password',{password:'fixture-permanent-only'},{cookie:initial.cookie});
 assert.equal(changed.status,200);assert.equal((await start(scope,undefined,{cookie:initial.cookie})).status,403);
 const credentials={login:account.login,password:'fixture-permanent-only'};
 locked=true;operations.length=0;
 const before=structuredClone(docs.get(registry));
 assert.equal((await start('/login',{...credentials,password:'invalid-test-password'})).status,401);
 assert.deepEqual(operations,[]);
 const live=await start('/login',credentials);
 assert.equal(live.status,200);assert.equal(live.body.user.mustChangePassword,false);
 assert.equal((await start(path+'labels',undefined,{cookie:live.cookie})).status,200);
 assert.deepEqual(docs.get(registry),before);
 assert.ok(operations.every(k=>k.startsWith('farukh-print-company-pilot-session-v2-')));
 const restarted=await server();
 assert.equal((await restarted(scope,undefined,{cookie:live.cookie})).status,200);
 const altered=live.cookie.slice(0,-2)+'XX';
 assert.equal((await restarted(scope,undefined,{cookie:altered})).status,403);
 assert.equal((await restarted('/logout',{}, {cookie:live.cookie})).status,200);
 const afterLogout=await server();
 assert.equal((await afterLogout(scope,undefined,{cookie:live.cookie})).status,403);
 assert.deepEqual(docs.get(registry),before);
 const reentered=await afterLogout('/login',credentials);
 assert.equal(reentered.status,200);
 locked=false;
 assert.equal((await afterLogout(path+'state-manager',{id:ident,action:'pause'},owner)).status,200);
 assert.equal((await afterLogout(scope,undefined,{cookie:reentered.cookie})).status,403);
 assert.equal((await afterLogout(path+'state-manager',{id:ident,action:'resume'},owner)).status,200);
 assert.equal((await afterLogout(scope,undefined,{cookie:reentered.cookie})).status,403);
 assert.equal((await afterLogout('/login',credentials)).status,200);
});
