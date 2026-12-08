import test from 'node:test';
import assert from 'node:assert/strict';
import {YandexAssistantStore} from '../assistant-cloud-store.js';
test('Transient cloud API errors retry without replacing the confirmed state',async()=>{
 let calls=0;const store=new YandexAssistantStore(' token \n',async(url,options)=>{calls++;if(calls===1)return {ok:false,status:503};if(url.startsWith('https://cloud-api')){assert.equal(options.headers.Authorization,'OAuth token');return {ok:true,status:200,json:async()=>({href:'https://storage.test/state'})}}return {ok:true,json:async()=>({revision:12,recipes:[{name:'Филадельфия'}]})}});
 const state=await store.state();assert.equal(state.revision,12);assert.equal(state.recipes[0].name,'Филадельфия');assert.equal(calls,3);
});
test('Cloud connection failures do not become an empty recipe list',async()=>{
 let calls=0;const store=new YandexAssistantStore('token',async()=>{calls++;throw new TypeError('network failure')});await assert.rejects(()=>store.state(),TypeError);assert.equal(calls,2);
});
test('Invalid JSON remains an error and cannot initialize replacement state',async()=>{
 const store=new YandexAssistantStore('token',async url=>url.startsWith('https://cloud-api')?{ok:true,status:200,json:async()=>({href:'https://storage.test/state'})}:{ok:true,json:async()=>{throw new SyntaxError('invalid JSON')}});await assert.rejects(()=>store.state(),SyntaxError);
});
test('A failed download gets a fresh signed link before retrying',async()=>{
 let links=0;const downloads=[];
 const store=new YandexAssistantStore('token',async url=>{
  if(url.startsWith('https://cloud-api'))return {ok:true,status:200,json:async()=>({href:'https://storage.test/'+(++links)})};
  downloads.push(url);return links===1?{ok:false,status:503}:{ok:true,json:async()=>({revision:25,recipes:[{name:'Сохранённая карта'}]})};
 });
 assert.equal((await store.state()).revision,25);assert.deepEqual(downloads,['https://storage.test/1','https://storage.test/2']);
});
test('WebDAV fallback reads the same file and never resets it on a missing response',async()=>{
 for(const status of [200,404]){
  const store=new YandexAssistantStore('token',async(url,options)=>{
   if(url.startsWith('https://cloud-api'))return {ok:true,status:200,json:async()=>({href:'https://storage.test/file'})};
   if(url.startsWith('https://webdav.yandex.ru/')){assert.equal(url,'https://webdav.yandex.ru/FARRUKH_AI_STORAGE/FARRUKH_AI_V2/state.json');assert.equal(options.headers.Authorization,'OAuth token');assert.equal(options.redirect,'error');return {ok:status===200,status,json:async()=>({revision:30,recipes:[{name:'Карта'}]})}}
   return {ok:false,status:500};
  });
  if(status===200)assert.equal((await store.state()).revision,30);else await assert.rejects(()=>store.state(),e=>e.status===502);
 }
});

test('Provider HTTP 500 on download retries metadata file link without overwriting state',async()=>{
 const seen=[];const store=new YandexAssistantStore('token',async(url)=>{
   seen.push(url);
   if(url.startsWith('https://cloud-api')&&url.includes('/resources/download?'))return {ok:true,status:200,json:async()=>({href:'https://storage.test/failing'})};
   if(url.startsWith('https://cloud-api')&&url.includes('/resources?'))return {ok:true,status:200,json:async()=>({type:'file',size:4200,file:'https://storage.test/alternate'})};
   if(url==='https://storage.test/alternate')return {ok:true,status:200,json:async()=>({revision:42,recipes:[{name:'Существующая карта'}]})};
   if(url==='https://storage.test/failing')return {ok:false,status:500};
   throw Error('Unexpected URL');
 });
 const state=await store.state();
 assert.equal(state.revision,42);
 assert.equal(state.recipes[0].name,'Существующая карта');
 assert.equal(seen.filter(url=>url==='https://storage.test/failing').length,2);
 assert.ok(seen.includes('https://storage.test/alternate'));
});
test('Missing metadata fallback never treats failed previously confirmed download as empty state',async()=>{
 const store=new YandexAssistantStore('token',async(url)=>{
   if(url.startsWith('https://cloud-api')&&url.includes('/resources/download?'))return {ok:true,status:200,json:async()=>({href:'https://storage.test/broken'})};
   if(url.startsWith('https://cloud-api')&&url.includes('/resources?'))return {ok:false,status:404,json:async()=>({message:'absent'})};
   if(url.startsWith('https://webdav.yandex.ru'))return {ok:false,status:401};
   return {ok:false,status:500};
 });
 await assert.rejects(()=>store.state(),error=>error.status===502);
});

test('Optional Yandex 360 WebDAV credentials are used only for read-only recovery',async()=>{
 const oldLogin=process.env.YANDEX_WEBDAV_LOGIN,oldPassword=process.env.YANDEX_WEBDAV_APP_PASSWORD;
 process.env.YANDEX_WEBDAV_LOGIN='owner-login';
 process.env.YANDEX_WEBDAV_APP_PASSWORD='private-app-password';
 try {
  const store=new YandexAssistantStore('legacy-oauth-token',async(url,options={})=>{
   if(url.startsWith('https://cloud-api.yandex.net')&&url.includes('/resources/download?'))return {ok:true,status:200,json:async()=>({href:'https://storage.test/broken'})};
   if(url.startsWith('https://cloud-api.yandex.net'))return {ok:true,status:200,json:async()=>({type:'file',size:200})};
   if(url.startsWith('https://webdav.yandex.ru')){
    assert.equal(options.headers.Authorization,'Basic '+Buffer.from('owner-login:private-app-password').toString('base64'));
    assert.equal(options.redirect,'error');
    assert.equal(options.method,undefined);
    return {ok:true,status:200,json:async()=>({revision:73,recipes:[{name:'Рецепт из защищённой копии'}]})};
   }
   return {ok:false,status:500};
  });
  assert.equal((await store.state()).revision,73);
 }finally{
  if(oldLogin===undefined)delete process.env.YANDEX_WEBDAV_LOGIN;else process.env.YANDEX_WEBDAV_LOGIN=oldLogin;
  if(oldPassword===undefined)delete process.env.YANDEX_WEBDAV_APP_PASSWORD;else process.env.YANDEX_WEBDAV_APP_PASSWORD=oldPassword;
 }
});

test('Company session writes on an existing cloud root skip both directory requests',async()=>{
 const steps=[];
 const store=new YandexAssistantStore('fixture-token',async(url,opts={})=>{
  steps.push({url,method:opts.method,authorization:opts.headers?.Authorization});
  if(url.startsWith('https://cloud-api.yandex.net/'))return {ok:true,status:200,json:async()=>({href:'https://uploads.test/fixture'})};
  return {ok:true,status:201};
 });
 const name='farukh-print-company-pilot-session-v2-'+'a'.repeat(64)+'.json';
 await store.writeCompanySession(name,{version:2});
 assert.equal(steps.length,2);
 assert.match(steps[0].url,/resources\/upload\?/);
 assert.match(decodeURIComponent(steps[0].url),new RegExp(name));
 assert.equal(steps[1].method,'PUT');
 assert.equal(steps[1].authorization,undefined);
 await assert.rejects(()=>store.writeCompanySession('state.json',{}),{status:400});
 assert.equal(steps.length,2);
});

test('Company session writer provisions folders only if the upload location is missing',async()=>{
 const calls=[];let missing=true;
 const store=new YandexAssistantStore('fixture-token',async(url)=>{
  calls.push(url);
  if(url.includes('/resources/upload?')&&missing){missing=false;return {ok:false,status:404,json:async()=>({message:'missing root'})};}
  if(url.includes('/resources/upload?'))return {ok:true,status:200,json:async()=>({href:'https://uploads.test/fixture'})};
  return {ok:true,status:201,json:async()=>({})};
 });
 await store.writeCompanySession('farukh-print-company-pilot-ended-v2-'+'b'.repeat(64)+'.json',{ended:true});
 assert.equal(calls.length,5);
 assert.equal(calls.filter(x=>x.includes('/resources?path=')).length,2);
});
