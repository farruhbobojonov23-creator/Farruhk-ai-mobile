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
 assert.equal((await req(owner,'/companies')).companies[0].slug,'test-dostavka');
 await req(owner,'/companies',{slug:'another-company'},404);
 await req(owner,route('access'),{enabled:true,through:'2026-12-07'});
 const creds={login:'manager',name:'Тестовый управляющий',password:'only-a-test-passphrase'};
 const managerRecord=(await req(owner,route('create-manager'),creds)).user;
 assert.equal(managerRecord.mustChangePassword,true);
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
 await req(preChange,'/session?scope=test-dostavka',undefined,403);
 assert.equal((await req(manager,'/session?scope=test-dostavka')).user.mustChangePassword,false);
 await req(anon,'/login',{login:creds.login,password:creds.password},401);
 await req(manager,route('create-manager'),{...creds,login:'another-manager'},403);
 const cookRecord=(await req(manager,route('create-cook'),{...creds,login:'cook',point:'Тестовая кухня'})).user;
 assert.equal(cookRecord.role,'cook');
 await req(cook,'/login',{login:'cook',password:creds.password});
 await req(cook,route('labels'),undefined,403);
 await req(cook,'/change-password',{password:'permanent-cook-fixture'});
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
 await req(cook,route('test-print'),job,403);
 now=old;
 await req(owner,route('access'),{enabled:false,through:null});
 await req(cook,route('test-print'),job,403);
 assert(dirty.length>=5);
 await req(owner,route('access'),{enabled:true,through:null});
 await req(anon,'/login',{login:'cook',password:'permanent-cook-fixture'});
 await req(manager,'/login',{login:'manager',password:'permanent-manager-fixture'});
 await req(manager,route('reset-cook'),{id:cookRecord.id,password:'permanent-cook-fixture'},400);
 await req(manager,route('reset-cook'),{id:cookRecord.id,password:'reset-new-temp-fixture'});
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
