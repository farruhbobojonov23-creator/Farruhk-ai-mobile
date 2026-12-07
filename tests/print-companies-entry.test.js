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
 const ticket=(await req(owner,route('invite-manager'),{})).code;
 const f={scope:'test-dostavka',login:'manager',name:'Тестовый управляющий',password:'only-a-test-passphrase'};
 await req(manager,'/redeem',{...f,code:ticket});
 await req(anon,'/redeem',{...f,login:'another',code:ticket},403);
 const invitation=await req(manager,route('invite-cook'),{point:'Тестовая кухня'});
 await req(cook,'/redeem',{...f,login:'cook',code:invitation.code});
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
 assert(dirty.every(k=>k.startsWith('farukh-print-company-pilot-')));
 assert(!JSON.stringify([...database.values()]).includes(f.password));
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
