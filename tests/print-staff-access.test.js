import test from 'node:test';
import assert from 'node:assert/strict';
import {installPrintSyncApi} from '../print-sync-api.js';

function setup(){
 const routes=new Map(),persist=new Map();
 const app={};
 for(const method of ['get','post','put','patch','delete'])app[method]=(path,...handlers)=>routes.set(method+' '+path,handlers);
 const store={
  storage:'yandex',
  read:async(name,fallback)=>persist.has(name)?structuredClone(persist.get(name)):structuredClone(fallback),
  write:async(name,data)=>{persist.set(name,structuredClone(data))},
  transaction:async fn=>fn(),
 };
 installPrintSyncApi(app,{store,auth:{enabled:true,verify:t=>t==='ok'},prepCatalogImport:null});
 const call=async(method,path,{body={},owner='',device='',staff='',params={},query={},ip='127.0.0.1'}={})=>{
  const stack=routes.get(method+' '+path);
  assert.ok(stack,'Missing '+method+' '+path);
  const req={body,params,query,ip,method:method.toUpperCase(),headers:{cookie:owner?'fai_owner='+owner:''},get(key){
   return {'origin':'https://example.com','host':'example.com','X-Farukh-Print-Device':device,'X-Farukh-Print-Staff':staff}[key]||''
  }};
  const res={code:200,data:null,head:{},
    status(c){this.code=c;return this},
    set(k,v){this.head[k]=v;return this},
    json(value){this.data=value;return this},
  };
  for(const fn of stack){
   let ok=false;
   if(fn.length===3){await fn(req,res,()=>ok=true);if(!ok)break}
   else{await fn(req,res);break}
  }
  return res;
 };
 return {call,persist};
}
test('Owner creates employee, credentials are one-time, only authorized kitchen can print',async()=>{
 const {call,persist}=setup(),own={owner:'ok'};
 const anon=await call('get','/api/farukh-print/admin/staff');
 assert.equal(anon.code,401);
 const invalid=await call('post','/api/farukh-print/admin/staff',{...own,body:{name:'Гуля',login:'g',point:'Плазма'}});
 assert.equal(invalid.code,400);
 const create=await call('post','/api/farukh-print/admin/staff',{...own,body:{name:'Гуля',login:'gulya01',point:'Плазма'}});
 assert.equal(create.code,201);assert.equal(create.data.staff.role,'Повар · только печать');
 assert.match(create.data.password,/^[A-Za-z0-9_-]{16}$/);
 const account=persist.get('farukh-print-staff.json')[0];
 assert.equal(account.passhash.length,64);
 assert.equal('password' in account,false);
 assert.equal('password' in (await call('get','/api/farukh-print/admin/staff',own)).data.staff[0],false);
 const duplicate=await call('post','/api/farukh-print/admin/staff',{...own,body:{name:'Другой',login:'gulya01',point:'Плазма'}});
 assert.equal(duplicate.code,409);
 const draft={kind:'prep',id:'p1',name:'Непроверенный',hours:48,storage:'+2…+6 °C',needsReview:true};
 const approved={kind:'prep',id:'p2',name:'Соус спайси',hours:24,storage:'+2…+6 °C',needsReview:false};
 assert.equal((await call('put','/api/farukh-print/admin/catalog',{...own,body:{revision:0,products:[draft,approved]}})).code,200);
 const code=(await call('post','/api/farukh-print/admin/pair',own)).data.code;
 const device=(await call('post','/api/farukh-print/device/pair',{body:{code,name:'Плазма планшет'}})).data.token;
 const wrong=await call('post','/api/farukh-print/device/staff/login',{device,body:{login:'gulya01',password:'not-a-valid-password'}});
 assert.equal(wrong.code,401);
 const login=await call('post','/api/farukh-print/device/staff/login',{device,body:{login:'gulya01',password:create.data.password}});
 assert.equal(login.code,200);
 const staff=login.data.session;assert.equal(staff.length,43);
 const noStaff=await call('post','/api/farukh-print/device/staff/authorize-print',{device,body:{productId:'p2',point:'Плазма',copies:1,printedAt:new Date().toISOString(),catalogRevision:1}});
 assert.equal(noStaff.code,401);
 const wrongPoint=await call('post','/api/farukh-print/device/staff/authorize-print',{device,staff,body:{productId:'p2',point:'Центр',copies:1,printedAt:new Date().toISOString(),catalogRevision:1}});
 assert.equal(wrongPoint.code,403);
 const wrongProduct=await call('post','/api/farukh-print/device/staff/authorize-print',{device,staff,body:{productId:'p1',point:'Плазма',copies:1,printedAt:new Date().toISOString(),catalogRevision:1}});
 assert.equal(wrongProduct.code,403);
 const approvedRequest=await call('post','/api/farukh-print/device/staff/authorize-print',{device,staff,body:{productId:'p2',point:'Плазма',copies:2,printedAt:new Date().toISOString(),catalogRevision:1}});
 assert.equal(approvedRequest.code,200);
 const log=(await call('get','/api/farukh-print/admin/staff/activity',own)).data.events;
 assert.equal(log.length,1);assert.equal(log[0].copies,2);
 assert.match(log[0].status,/не подтверждение физической печати/);
 const changed=await call('put','/api/farukh-print/admin/catalog',{
  ...own,body:{revision:1,products:[draft,{...approved,hours:12}]}
 });
 assert.equal(changed.code,200);
 const stale=await call('post','/api/farukh-print/device/staff/authorize-print',{
  device,staff,body:{productId:'p2',point:'Плазма',copies:1,printedAt:new Date().toISOString(),catalogRevision:1}
 });
 assert.equal(stale.code,409);
 const current=await call('post','/api/farukh-print/device/staff/authorize-print',{
  device,staff,body:{productId:'p2',point:'Плазма',copies:1,printedAt:new Date().toISOString(),catalogRevision:2}
 });
 assert.equal(current.code,200);
 const disabled=await call('post','/api/farukh-print/admin/staff/:id/status',{...own,params:{id:account.id},body:{active:false}});
 assert.equal(disabled.code,200);
 const denied=await call('post','/api/farukh-print/device/staff/authorize-print',{device,staff,body:{productId:'p2',point:'Плазма',copies:1,printedAt:new Date().toISOString(),catalogRevision:1}});
 assert.equal(denied.code,401);
 const noNewLogin=await call('post','/api/farukh-print/device/staff/login',{device,body:{login:'gulya01',password:create.data.password}});
 assert.equal(noNewLogin.code,401);
});
test('New password ends existing employee session immediately',async()=>{
 const {call}=setup(),own={owner:'ok'};
 const p=(await call('post','/api/farukh-print/admin/staff',{...own,body:{name:'Повар',login:'cook_01',point:'Плазма'}})).data;
 const code=(await call('post','/api/farukh-print/admin/pair',own)).data.code;
 const device=(await call('post','/api/farukh-print/device/pair',{body:{code}})).data.token;
 const oldSession=(await call('post','/api/farukh-print/device/staff/login',{device,body:{login:p.staff.login,password:p.password}})).data.session;
 const reset=await call('post','/api/farukh-print/admin/staff/:id/reset',{...own,params:{id:p.staff.id}});
 assert.equal(reset.code,200);
 assert.notEqual(reset.data.password,p.password);
 assert.equal((await call('get','/api/farukh-print/device/staff/session',{device,staff:oldSession})).code,401);
 assert.equal((await call('post','/api/farukh-print/device/staff/login',{device,body:{login:p.staff.login,password:p.password}})).code,401);
 assert.equal((await call('post','/api/farukh-print/device/staff/login',{device,body:{login:p.staff.login,password:reset.data.password}})).code,200);
});

test('Owner can configure four points and switch employee location without losing account',async()=>{
 const {call}=setup(),own={owner:'ok'};
 assert.deepEqual((await call('get','/api/farukh-print/admin/staff/points',own)).data.points,['Баумана 18','Плазма','Героев североморцев','Полярные зори']);
 for(const name of ['Пункт 2','Пункт 3','Пункт 4']){
  const res=await call('post','/api/farukh-print/admin/staff/points',{...own,body:{name}});
  assert.equal(res.code,201);
 }
 assert.equal((await call('get','/api/farukh-print/admin/staff/points',own)).data.points.length,7);
 assert.equal((await call('post','/api/farukh-print/admin/staff/points',{...own,body:{name:'пЛаЗмА'}})).code,409);
 const worker=(await call('post','/api/farukh-print/admin/staff',{...own,body:{name:'Повар один',login:'cook_one',point:'Плазма'}})).data.staff;
 const renamed=await call('patch','/api/farukh-print/admin/staff/:id',{...own,params:{id:worker.id},body:{name:'Повар первый',login:'cook_one',point:'Пункт 2'}});
 assert.equal(renamed.code,200);assert.equal(renamed.data.staff.point,'Пункт 2');
 const repeat=await call('post','/api/farukh-print/admin/staff',{...own,body:{name:'Повар два',login:'cook_two',point:'Пункт 4'}});
 assert.equal(repeat.code,201);
 const conflict=await call('patch','/api/farukh-print/admin/staff/:id',{...own,params:{id:worker.id},body:{name:'Повар один',login:'cook_two',point:'Плазма'}});
 assert.equal(conflict.code,409);
 const deletedActive=await call('delete','/api/farukh-print/admin/staff/points',{...own,body:{name:'Пункт 2'}});
 assert.equal(deletedActive.code,409);
 const pointRename=await call('patch','/api/farukh-print/admin/staff/points',{...own,body:{oldName:'Пункт 2',name:'Пункт второй'}});
 assert.equal(pointRename.code,200);
 const staff=(await call('get','/api/farukh-print/admin/staff',own)).data.staff;
 assert.equal(staff.find(x=>x.id===worker.id).point,'Пункт второй');
 const all=(await call('get','/api/farukh-print/admin/staff/points',own)).data.points;
 assert.ok(all.includes('Пункт второй')&&!all.includes('Пункт 2'));
 assert.equal((await call('delete','/api/farukh-print/admin/staff/points',{...own,body:{name:'Пункт 3'}})).code,200);
 assert.equal((await call('patch','/api/farukh-print/admin/staff/points',{body:{oldName:'Плазма',name:'Иное'}})).code,401);
});

test('Owner sees honest counts of print REQUESTS by each point and period',async()=>{
 const {call}=setup(),own={owner:'ok'};
 await call('post','/api/farukh-print/admin/staff/points',{...own,body:{name:'Пункт 2'}});
 const first=(await call('post','/api/farukh-print/admin/staff',{...own,body:{name:'Повар первый',login:'cook_01',point:'Плазма'}})).data;
 await call('post','/api/farukh-print/admin/staff',{...own,body:{name:'Повар второй',login:'cook_02',point:'Пункт 2'}});
 const item={id:'roll-1',kind:'prep',name:'Соус',storage:'+2…+6 °C',hours:12,needsReview:false};
 assert.equal((await call('put','/api/farukh-print/admin/catalog',{...own,body:{revision:0,products:[item]}})).code,200);
 const invite=(await call('post','/api/farukh-print/admin/pair',own)).data.code;
 const paired=(await call('post','/api/farukh-print/device/pair',{body:{code:invite}})).data.token;
 const staff=(await call('post','/api/farukh-print/device/staff/login',{device:paired,body:{login:first.staff.login,password:first.password}})).data.session;
 const sent=await call('post','/api/farukh-print/device/staff/authorize-print',{device:paired,staff,body:{productId:'roll-1',point:'Плазма',copies:3,printedAt:new Date().toISOString(),catalogRevision:1}});
 assert.equal(sent.code,200);
 const report=(await call('get','/api/farukh-print/admin/staff/report',{...own,query:{days:'30'}})).data;
 assert.equal(report.summary.points,5);assert.equal(report.summary.staff,2);
 assert.equal(report.summary.requests,1);assert.equal(report.summary.labels,3);
 assert.equal(report.rows.find(r=>r.point==='Плазма').requests,1);
 assert.equal(report.rows.find(r=>r.point==='Пункт 2').requests,0);
 assert.match(report.note,/не доказательство фактической печати/);
 const filtered=(await call('get','/api/farukh-print/admin/staff/report',{...own,query:{days:'7',point:'Пункт 2'}})).data;
 assert.equal(filtered.summary.requests,0);assert.equal(filtered.rows.length,1);
 assert.equal((await call('get','/api/farukh-print/admin/staff/report',{...own,query:{days:'3'}})).code,400);
 assert.equal((await call('get','/api/farukh-print/admin/staff/report',{query:{days:'30'}})).code,401);
});


test('Staff login remains saved on the server until explicit sign-out and never stores a raw session token',async()=>{
 const {call,persist}=setup(),owner={owner:'ok'};
 const member=(await call('post','/api/farukh-print/admin/staff',{...owner,body:{name:'Ирина',login:'irina_staff',point:'Плазма',password:'Ready-To-Print-72'}})).data.staff;
 const pair=(await call('post','/api/farukh-print/admin/pair',owner)).data.code;
 const device=(await call('post','/api/farukh-print/device/pair',{body:{code:pair}})).data.token;
 const signed=await call('post','/api/farukh-print/device/staff/login',{device,body:{login:member.login,password:'Ready-To-Print-72'}});
 assert.equal(signed.code,200);
 const active=(await call('get','/api/farukh-print/device/staff/session',{device,staff:signed.data.session}));
 assert.equal(active.code,200);
 const stored=persist.get('farukh-print-staff-sessions.json');
 assert.equal(stored.length,1);assert.equal(stored[0].userId,member.id);
 assert.equal(stored[0].deviceId,persist.get('farukh-print-devices.json')[0].id);
 assert.equal('until' in stored[0],false);
 assert.equal('session' in stored[0],false);
 assert.ok(!JSON.stringify(stored).includes(signed.data.session));
 const signedOut=await call('post','/api/farukh-print/device/staff/logout',{device,staff:signed.data.session});
 assert.equal(signedOut.code,200);
 assert.equal((await call('get','/api/farukh-print/device/staff/session',{device,staff:signed.data.session})).code,401);
 assert.deepEqual(persist.get('farukh-print-staff-sessions.json'),[]);
});

test('Print result history, point/date/status filters, current-session report and error alerts are owner-only',async()=>{
 const {call,persist}=setup(),owner={owner:'ok'};
 const member=(await call('post','/api/farukh-print/admin/staff',{...owner,body:{name:'Ирина',login:'irina_staff',point:'Плазма',password:'Ready-To-Print-72'}})).data.staff;
 const label={id:'confirmed-1',kind:'prep',name:'Соус сырный',storage:'+2…+6 °C',hours:24,needsReview:false};
 assert.equal((await call('put','/api/farukh-print/admin/catalog',{...owner,body:{revision:0,products:[label]}})).code,200);
 const pair=(await call('post','/api/farukh-print/admin/pair',owner)).data.code;
 const device=(await call('post','/api/farukh-print/device/pair',{body:{code:pair,name:'Плазма рабочий планшет'}})).data.token;
 const signed=(await call('post','/api/farukh-print/device/staff/login',{device,body:{login:member.login,password:'Ready-To-Print-72'}})).data.session;
 async function print(copies){
  return call('post','/api/farukh-print/device/staff/authorize-print',{
   device,staff:signed,body:{productId:label.id,point:'Плазма',copies,printedAt:new Date().toISOString(),catalogRevision:1}
  });
 }
 const first=(await print(2)).data,second=(await print(3)).data;
 const sent=await call('post','/api/farukh-print/device/staff/print-result',{device,staff:signed,body:{eventId:first.eventId,result:'sent',details:'Отправлено на V3 BT'}});
 assert.equal(sent.code,200);
 const fail=await call('post','/api/farukh-print/device/staff/print-result',{device,staff:signed,body:{eventId:second.eventId,result:'failed',details:'Принтер отключён'}});
 assert.equal(fail.code,200);
 const repeat=await call('post','/api/farukh-print/device/staff/print-result',{device,staff:signed,body:{eventId:second.eventId,result:'sent'}});
 assert.equal(repeat.code,200);assert.equal(repeat.data.result,'failed');
 const invalid=await call('post','/api/farukh-print/device/staff/print-result',{device,staff:signed,body:{eventId:second.eventId,result:'printed'}});assert.equal(invalid.code,400);
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const history=(await call('get','/api/farukh-print/admin/staff/activity',{...owner,query:{from:today,to:today,point:'Плазма',login:member.login,result:'failed'}}));
 assert.equal(history.code,200);assert.equal(history.data.events.length,1);assert.equal(history.data.events[0].id,second.eventId);
 assert.equal((await call('get','/api/farukh-print/admin/staff/activity',{query:{result:'failed'}})).code,401);
 const report=(await call('get','/api/farukh-print/admin/staff/report',{...owner,query:{days:'shift'}})).data;
 assert.equal(report.summary.requests,2);assert.equal(report.summary.labels,5);
 const plasma=report.rows.find(x=>x.point==='Плазма');
 assert.equal(plasma.failed,1);assert.equal(plasma.transmitted,1);
 assert.equal(plasma.users[0].requests,2);assert.equal(plasma.users[0].labels,5);
 assert.equal((await call('get','/api/farukh-print/admin/staff/report',{...owner,query:{days:'today'}})).data.summary.requests,2);
 assert.equal((await call('get','/api/farukh-print/admin/staff/report',{...owner,query:{days:'month'}})).data.summary.requests,2);
 const alerts=(await call('get','/api/farukh-print/admin/staff/alerts',owner)).data.alerts;
 assert.ok(alerts.some(a=>a.type==='print_error'&&a.message.includes('Принтер отключён')));
 const devices=persist.get('farukh-print-devices.json');devices[0].lastSeenAt='2020-01-01T00:00:00Z';persist.set('farukh-print-devices.json',devices);
 const offline=(await call('get','/api/farukh-print/admin/staff/alerts',owner)).data.alerts;
 assert.ok(offline.some(a=>a.type==='offline'&&a.device==='Плазма рабочий планшет'));
});


test('Temporary 30-day employee access expires server-side, including remembered sessions and print requests',async()=>{
 const {call,persist}=setup(),own={owner:'ok'},url='/api/farukh-print/admin/staff';
 const created=await call('post',url,{...own,body:{name:'Временный повар',login:'temp_cook',point:'Плазма',accessDays:30}});
 assert.equal(created.code,201);
 const employee=created.data.staff;
 assert.equal(employee.expired,false);
 assert.equal(employee.accessAllowed,true);
 const deadline=Date.parse(employee.expiresAt);
 assert.ok(deadline>Date.now()+29*86400000&&deadline<Date.now()+31*86400000);
 const code=(await call('post','/api/farukh-print/admin/pair',own)).data.code;
 const device=(await call('post','/api/farukh-print/device/pair',{body:{code}})).data.token;
 const signed=await call('post','/api/farukh-print/device/staff/login',{device,body:{login:employee.login,password:created.data.password}});
 assert.equal(signed.code,200);
 const session=signed.data.session;
 assert.equal((await call('get','/api/farukh-print/device/staff/session',{device,staff:session})).code,200);
 // Simulate the real expiry deadline passing. Importantly, this exercises
 // the cached user's actual expiry timestamp at every request, not a manual
 // out-of-band modification to the cloud database.
 const actualNow=Date.now;
 Date.now=()=>deadline+1000;
 try{
 const denied=await call('get','/api/farukh-print/device/staff/session',{device,staff:session});
 assert.equal(denied.code,403);
 assert.match(denied.data.error,/Срок доступа.*истёк/);
 const blocked=await call('post','/api/farukh-print/device/staff/login',{device,body:{login:employee.login,password:created.data.password}});
 assert.equal(blocked.code,403);
 assert.match(blocked.data.error,/истёк/);
 const print=await call('post','/api/farukh-print/device/staff/authorize-print',{device,staff:session,body:{productId:'item',point:'Плазма',copies:1,printedAt:new Date().toISOString(),catalogRevision:0}});
 assert.equal(print.code,403);
 const report=(await call('get',url+'/report',{...own,query:{days:'30'}})).data;
 assert.equal(report.summary.active,0);
 const listing=(await call('get',url,own)).data.staff[0];
 assert.equal(listing.active,true); // Expiry does not delete the account or alter manual status.
 assert.equal(listing.expired,true);
 assert.equal(listing.accessAllowed,false);
 const renewed=await call('post',url+'/:id/access',{...own,params:{id:employee.id},body:{accessDays:7}});
 assert.equal(renewed.code,200);
 assert.equal(renewed.data.staff.expired,false);
 assert.equal(renewed.data.staff.accessAllowed,true);
 assert.ok(Date.parse(renewed.data.staff.expiresAt)>Date.now()+6*86400000);
 assert.equal((await call('get','/api/farukh-print/device/staff/session',{device,staff:session})).code,401);
 assert.equal((await call('post','/api/farukh-print/device/staff/login',{device,body:{login:employee.login,password:created.data.password}})).code,200);
 }finally{Date.now=actualNow}
});

test('Owner can grant unlimited access, but bad durations and unauthorized renewals are refused',async()=>{
 const {call,persist}=setup(),owner={owner:'ok'};
 const path='/api/farukh-print/admin/staff';
 for(const invalid of [0,-3,1.5,'30',3651,true,{},'unlimited']){
  const res=await call('post',path,{...owner,body:{name:'Повар',login:'goodcook',point:'Плазма',accessDays:invalid}});
  assert.equal(res.code,400,'Invalid duration '+String(invalid));
 }
 const created=await call('post',path,{...owner,body:{name:'Повар',login:'goodcook',point:'Плазма',accessDays:1}});
 assert.equal(created.code,201);
 const id=created.data.staff.id;
 assert.equal((await call('post',path+'/:id/access',{params:{id},body:{accessDays:null}})).code,401);
 assert.equal((await call('post',path+'/:id/access',{...owner,params:{id},body:{}})).code,400);
 assert.equal((await call('post',path+'/:id/access',{...owner,params:{id},body:{accessDays:-1}})).code,400);
 const unlimited=await call('post',path+'/:id/access',{...owner,params:{id},body:{accessDays:null}});
 assert.equal(unlimited.code,200);assert.equal(unlimited.data.staff.expiresAt,null);
 const stored=persist.get('farukh-print-staff.json')[0];
 assert.equal(stored.expiresAt,null);
 // The migration is non-destructive: employees created with older UI have no expiry.
 delete stored.expiresAt;
 persist.set('farukh-print-staff.json',[stored]);
 const legacy=(await call('get',path,owner)).data.staff[0];
 assert.equal(legacy.accessAllowed,true);
 assert.equal(legacy.expiresAt,null);
});

test('Warm preview approval prints once quickly and still records employee, point and result',async()=>{
 const {call,persist}=setup(),owner={owner:'ok'};
 const employee=(await call('post','/api/farukh-print/admin/staff',{
  ...owner,body:{name:'Кухня',login:'fastcook',point:'Плазма'}
 })).data;
 const product={kind:'prep',id:'spicy',name:'Соус спайси',hours:48,storage:'+2…+6 °C',needsReview:false};
 assert.equal((await call('put','/api/farukh-print/admin/catalog',{
  ...owner,body:{revision:0,products:[product]}
 })).code,200);
 const code=(await call('post','/api/farukh-print/admin/pair',owner)).data.code;
 const device=(await call('post','/api/farukh-print/device/pair',{body:{code,name:'Рабочая точка'}})).data.token;
 const staff=(await call('post','/api/farukh-print/device/staff/login',{
  device,body:{login:'fastcook',password:employee.password}
 })).data.session;
 const job={productId:'spicy',copies:10,point:'Плазма',printedAt:new Date().toISOString(),catalogRevision:1};
 const preview=await call('post','/api/farukh-print/device/staff/preflight',{device,staff,body:job});
 assert.equal(preview.code,200);
 assert.ok(preview.data.fastTicket.length>=43);
 assert.ok(preview.data.expiresAt>Date.now());
 assert.equal(persist.get('farukh-print-staff-activity.json')?.length||0,0,'Preview is not a print request');
 const printed=await call('post','/api/farukh-print/device/staff/authorize-print',{
  device,staff,body:{...job,fastTicket:preview.data.fastTicket}
 });
 assert.equal(printed.code,200);assert.ok(printed.data.eventId);
 const report=await call('post','/api/farukh-print/device/staff/print-result',{
  device,staff,body:{eventId:printed.data.eventId,result:'sent'}
 });
 assert.equal(report.code,200);
 const activity=(await call('get','/api/farukh-print/admin/staff/activity',owner)).data.events;
 assert.equal(activity.length,1);
 assert.equal(activity[0].result,'sent');assert.equal(activity[0].copies,10);
 assert.equal(activity[0].login,'fastcook');assert.equal(activity[0].point,'Плазма');
 const second=await call('post','/api/farukh-print/device/staff/authorize-print',{
  device,staff,body:{...job,fastTicket:preview.data.fastTicket}
 });
 assert.equal(second.code,200,'Used fast ticket must fall back to live authorization');
 const ownerAudit=await call('get','/api/farukh-print/admin/staff/activity',owner);
 assert.equal(ownerAudit.code,200);
 assert.equal(ownerAudit.data.events.length,2,'Owner history awaits asynchronous journal writes');
});
test('Owner revoking a worker or changing catalog invalidates unused fast print approvals',async()=>{
 const {call}=setup(),owner={owner:'ok'};
 const employee=(await call('post','/api/farukh-print/admin/staff',{
  ...owner,body:{name:'Кухня',login:'safechef',point:'Плазма'}
 })).data;
 const product={kind:'prep',id:'spicy',name:'Соус спайси',hours:48,storage:'+2…+6 °C',needsReview:false};
 assert.equal((await call('put','/api/farukh-print/admin/catalog',{...owner,body:{revision:0,products:[product]}})).code,200);
 const pair=(await call('post','/api/farukh-print/admin/pair',owner)).data.code;
 const device=(await call('post','/api/farukh-print/device/pair',{body:{code:pair}})).data.token;
 const staff=(await call('post','/api/farukh-print/device/staff/login',{
  device,body:{login:'safechef',password:employee.password}
 })).data.session;
 const job={productId:'spicy',copies:1,point:'Плазма',printedAt:new Date().toISOString(),catalogRevision:1};
 const p1=(await call('post','/api/farukh-print/device/staff/preflight',{device,staff,body:job})).data.fastTicket;
 assert.equal((await call('put','/api/farukh-print/admin/catalog',{
  ...owner,body:{revision:1,products:[{...product,hours:12}]}
 })).code,200);
 const stale=await call('post','/api/farukh-print/device/staff/authorize-print',{
  device,staff,body:{...job,fastTicket:p1}
 });
 assert.equal(stale.code,409,'Server must reject stale approved food terms');
 const newJob={...job,catalogRevision:2};
 const p2=(await call('post','/api/farukh-print/device/staff/preflight',{device,staff,body:newJob})).data.fastTicket;
 assert.equal((await call('post','/api/farukh-print/admin/staff/:id/status',{
  ...owner,params:{id:employee.staff.id},body:{active:false}
 })).code,200);
 const revoked=await call('post','/api/farukh-print/device/staff/authorize-print',{
  device,staff,body:{...newJob,fastTicket:p2}
 });
 assert.equal(revoked.code,401,'Disabling the employee must revoke saved session and prepared print approval');
});

test('Owner can archive and restore a staff account without restoring its access or deleting its audit trail',async()=>{
 const {call,persist}=setup(),own={owner:'ok'},url='/api/farukh-print/admin/staff';
 const created=await call('post',url,{...own,body:{name:'Архивный повар',login:'archive_cook',point:'Плазма'}});
 assert.equal(created.code,201);
 const id=created.data.staff.id,params={id},body={archived:true};
 const code=(await call('post','/api/farukh-print/admin/pair',own)).data.code;
 const paired=(await call('post','/api/farukh-print/device/pair',{body:{code,name:'Устройство QA'}})).data;
 const dev={device:paired.token};
 const creds={login:'archive_cook',password:created.data.password};
 const session=(await call('post','/api/farukh-print/device/staff/login',{...dev,body:creds})).data.session;
 const registered=persist.get('farukh-print-devices.json')[0];
 const at=new Date(Date.now()-60_000).toISOString();
 const event={id:'event01',at,staff:'Архивный повар',userId:id,point:'Плазма',product:'Образец QA',deviceId:registered.id,copies:1,result:'failed'};
 persist.set('farukh-print-staff-activity.json',[event]);
 assert.equal((await call('get',url+'/point-activity')).code,401);
 const points=await call('get',url+'/point-activity',own);
 const plaza=points.data.rows.find(x=>x.point==='Плазма');
 assert.equal(plaza.failed24h,1);
 assert.equal(plaza.devices[0].last.staff,event.staff);
 assert.equal(points.data.rows.find(x=>x.point==='Баумана 18').devices.length,0);
 assert.equal((await call('get',url+'/device-activity',{...own,query:{id:registered.id}})).data.events[0].point,'Плазма');
 assert.equal((await call('get',url+'/device-activity',{query:{id:registered.id}})).code,401);
 assert.equal((await call('post',url+'/:id/archive',{params,body})).code,401);
 const archived=await call('post',url+'/:id/archive',{...own,params,body});
 assert.equal(archived.data.staff.accessAllowed,false);assert(archived.data.staff.archivedAt);
 assert.equal((await call('get','/api/farukh-print/device/staff/session',{...dev,staff:session})).code,401);
 assert.equal((await call('post','/api/farukh-print/device/staff/login',{...dev,body:creds})).code,401);
 assert.equal((await call('post',url+'/:id/status',{...own,params,body:{active:true}})).code,409);
 assert.equal((await call('post',url+'/:id/reset',{...own,params,body:{password:'fixture-reset-password'}})).code,409);
 assert.deepEqual(persist.get('farukh-print-staff-activity.json'),[event]);
 const restored=await call('post',url+'/:id/archive',{...own,params,body:{archived:false}});
 assert.equal(restored.data.staff.archivedAt,null);
 assert.equal(restored.data.staff.active,false);
 assert.equal((await call('post',url+'/:id/status',{...own,params,body:{active:true}})).code,200);
});
