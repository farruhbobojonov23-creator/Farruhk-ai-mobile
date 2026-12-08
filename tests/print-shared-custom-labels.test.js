import test from 'node:test';
import assert from 'node:assert/strict';
import {installPrintSyncApi} from '../print-sync-api.js';

const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9XHqZt8AAAAASUVORK5CYII=','base64');
function environment(){
 const routes=new Map(),persist=new Map();
 const app={};
 for(const method of ['get','post','put','patch','delete'])app[method]=(url,...handlers)=>routes.set(method.toUpperCase()+' '+url,handlers);
 const store={storage:'yandex',read:async(name,fallback)=>structuredClone(persist.has(name)?persist.get(name):fallback),
  write:async(name,data)=>persist.set(name,structuredClone(data)),transaction:async fn=>fn()};
 installPrintSyncApi(app,{store,auth:{enabled:true,verify:key=>key==='owner'},
  readyCatalogImport:null,catalogPhotoImport:null,haccpCatalogImport:null,prepCatalogImport:null});
 async function call(method,path,{owner='',device='',staff='',body={},params={}}={}){
  const handlers=routes.get(method.toUpperCase()+' '+path);
  assert.ok(handlers,'Missing '+method+' '+path);
  const req={method:method.toUpperCase(),body,params,ip:'127.0.0.1',headers:{cookie:owner?'fai_owner='+owner:''},
   get:key=>({'origin':'https://example.com','host':'example.com',
    'X-Farukh-Print-Device':device,'X-Farukh-Print-Staff':staff})[key]||''};
  const res={code:200,data:null,headers:{},set(headers){Object.assign(this.headers,headers);return this},status(code){this.code=code;return this},
   type(type){this.mime=type;return this},send(data){this.data=data;return this},sendStatus(code){return this.status(code)},
   json(data){this.data=data;return this},end(){return this}};
  for(const handler of handlers){
   if(handler.length===3){let ok=false;await handler(req,res,()=>{ok=true});if(!ok)break}
   else{await handler(req,res);break}
  }
  return res;
 }
 return {persist,call};
}
test('Only owner publishes artwork; paired staff receives a read-only shared library and can print its IDs',async()=>{
 const {call,persist}=environment(),owner={owner:'owner'};
 const initial=await call('get','/api/farukh-print/admin/custom-labels',owner);
 assert.equal(initial.code,200);assert.equal(initial.data.revision,0);
 const payload={revision:0,name:'С Днём матери!',format:'58x40',rotate:false,mime:'image/png',base64:png.toString('base64')};
 assert.equal((await call('post','/api/farukh-print/admin/custom-labels',{body:payload})).code,401);
 const published=await call('post','/api/farukh-print/admin/custom-labels',{...owner,body:payload});
 assert.equal(published.code,201);assert.equal(published.data.revision,1);
 const id=published.data.item.id;
 assert.equal(persist.has('farukh-print-custom-'+id+'.json'),true);
 const index=(await call('get','/api/farukh-print/admin/custom-labels',owner)).data;
 assert.equal(index.items.length,1);assert.equal('base64' in index.items[0],false);
 assert.equal((await call('post','/api/farukh-print/admin/custom-labels',{...owner,body:payload})).code,409);
 const worker=(await call('post','/api/farukh-print/admin/staff',{...owner,body:{name:'Повар',login:'cook01',point:'Плазма'}})).data;
 const pair=(await call('post','/api/farukh-print/admin/pair',owner)).data.code;
 const device=(await call('post','/api/farukh-print/device/pair',{body:{code:pair,name:'Плазма'}})).data.token;
 const staff=(await call('post','/api/farukh-print/device/staff/login',{device,body:{login:'cook01',password:worker.password}})).data.session;
 assert.equal((await call('get','/api/farukh-print/device/staff/custom-labels',{device})).code,401);
 const list=await call('get','/api/farukh-print/device/staff/custom-labels',{device,staff});
 assert.equal(list.code,200);assert.equal(list.data.items[0].name,'С Днём матери!');
 assert.equal('base64' in list.data.items[0],false);
 const detail=await call('get','/api/farukh-print/device/staff/custom-labels/:id',{device,staff,params:{id}});
 assert.equal(detail.code,200);assert.equal(detail.data.item.base64,payload.base64);
 const print={id,name:payload.name,format:'58x40',copies:1,point:'Плазма'};
 assert.equal((await call('post','/api/farukh-print/device/staff/authorize-custom-print',{device,staff,body:{...print,id:'not-a-label'}})).code,403);
 assert.equal((await call('post','/api/farukh-print/device/staff/authorize-custom-print',{device,staff,body:{...print,point:'Баумана 18'}})).code,403);
 assert.equal((await call('post','/api/farukh-print/device/staff/authorize-custom-print',{device,staff,body:{...print,name:'Поддельная'}})).code,403);
 assert.equal((await call('post','/api/farukh-print/device/staff/authorize-custom-print',{device,staff,body:print})).code,200);
 const changed=await call('patch','/api/farukh-print/admin/custom-labels/:id',{...owner,params:{id},body:{revision:1,name:'Новое поздравление',format:'30x20',rotate:true}});
 assert.equal(changed.code,200);assert.equal(changed.data.revision,2);
 assert.equal((await call('post','/api/farukh-print/device/staff/authorize-custom-print',{device,staff,body:print})).code,403);
 assert.equal((await call('delete','/api/farukh-print/admin/custom-labels/:id',{params:{id},body:{revision:2}})).code,401);
 assert.equal((await call('delete','/api/farukh-print/admin/custom-labels/:id',{...owner,params:{id},body:{revision:2}})).code,200);
 assert.deepEqual((await call('get','/api/farukh-print/device/staff/custom-labels',{device,staff})).data.items,[]);
 assert.equal((await call('get','/api/farukh-print/device/staff/custom-labels/:id',{device,staff,params:{id}})).code,404);
 assert.equal((await call('post','/api/farukh-print/device/staff/authorize-custom-print',{device,staff,body:print})).code,403);
 assert.equal(persist.has('farukh-print-catalog.json'),false,'Existing food catalog untouched');
});
test('Custom label publishing rejects corrupt and oversized media without modifying cloud index',async()=>{
 const {call}=environment(),owner={owner:'owner'};
 const basic={revision:0,name:'Тест',format:'58x40',rotate:false,mime:'application/pdf'};
 assert.equal((await call('post','/api/farukh-print/admin/custom-labels',{...owner,body:{...basic,base64:png.toString('base64')}})).code,400);
 assert.equal((await call('post','/api/farukh-print/admin/custom-labels',{...owner,body:{...basic,mime:'image/png',base64:Buffer.alloc(8*1024*1024+1).toString('base64')}})).code,413);
 assert.equal((await call('get','/api/farukh-print/admin/custom-labels',owner)).data.items.length,0);
});

test('Public artwork is opt-in, only the sanitized raster is shared, and revocation is immediate',async()=>{
 const {call}=environment(),owner={owner:'owner'};
 const admin='/api/farukh-print/admin/custom-labels',guest='/api/farukh-print/preview/custom-labels';
 const patch=admin+'/:id/guest-preview', detail=guest+'/:id/:version';
 const pdf=Buffer.from('%PDF-1.4\nprivate second page bytes').toString('base64');
 // A valid 16 × 12 JPEG, plus a comment containing private client metadata.
 const fixture=Buffer.from('/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAMABADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAABv/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AJMAlBX/2Q==','base64');
 const privateNote=Buffer.from('private creation metadata');
 const len=Buffer.alloc(2);len.writeUInt16BE(privateNote.length+2);
 const image='data:image/jpeg;base64,'+Buffer.concat([fixture.subarray(0,2),Buffer.from([255,254]),len,privateNote,fixture.subarray(2)]).toString('base64');
 const item=(await call('post',admin,{...owner,body:{revision:0,name:'Праздничный',format:'58x40',rotate:false,mime:'application/pdf',base64:pdf}})).data.item;
 const extra=(await call('post',admin,{...owner,body:{revision:1,name:'Внутренний',format:'30x20',rotate:false,mime:'image/png',base64:png.toString('base64')}})).data.item;
 assert.deepEqual((await call('get',guest)).data.items,[]);
 assert.equal((await call('patch',patch,{params:{id:item.id},body:{revision:2,image}})).code,401);
 assert.equal((await call('patch',patch,{...owner,params:{id:item.id},body:{revision:2,image:'data:application/pdf;base64,'+pdf}})).code,400);
 const publish=await call('patch',patch,{...owner,params:{id:item.id},body:{revision:2,image}});
 assert.equal(publish.code,200);
 const list=await call('get',guest);assert.equal(list.headers['Cache-Control'],'no-store');
 const [card]=list.data.items;
 assert.equal(list.data.items.length,1);
 assert.deepEqual(Object.keys(card).sort(),['format','id','name','previewUrl']);
 assert.equal(card.format,'58x40');assert.notEqual(card.id,item.id);assert.notEqual(card.id,extra.id);
 const params={id:card.id,version:publish.data.item.guestVersion};
 const preview=await call('get',detail,{params});
 assert.equal(preview.code,200);assert.equal(preview.mime,'image/jpeg');
 assert.deepEqual(preview.data,fixture);
 assert.equal((await call('get',admin+'/:id',{params:{id:item.id}})).code,401);
 assert.equal((await call('get','/api/farukh-print/device/staff/custom-labels/:id',{params:{id:item.id}})).code,401);
 assert.equal((await call('post','/api/farukh-print/device/staff/authorize-custom-print',{body:{id:card.id}})).code,401);
 assert.equal((await call('get',detail,{params:{...params,id:item.id}})).code,404);
 const hidden=await call('patch',patch,{...owner,params:{id:item.id},body:{revision:3,image:null}});
 assert.equal(hidden.code,200);assert.equal((await call('get',detail,{params})).code,404);
 assert.deepEqual((await call('get',guest)).data.items,[]);
 assert.equal((await call('get',admin+'/:id',{...owner,params:{id:item.id}})).data.item.base64,pdf);
});
