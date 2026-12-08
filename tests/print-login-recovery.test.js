import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const source=await fs.readFile(new URL('../public/farukh-print/print-staff.js',import.meta.url),'utf8');
const recheck=source.slice(source.indexOf('async function recheck(){'),source.indexOf('function staffInstallKey()'));
const response={ok:true,staff:{name:'Chef',login:'fixture',point:'Kitchen'}};
function harness(steps=[],{offline=false}={}){
 const removed=[],scheduled=[];
 let calls=0;
 const call=async(path,{signal}={})=>{
  assert.equal(path,'/session');
  const step=steps[calls++]??response;
  if(step==='hang')return new Promise((_,reject)=>signal?.addEventListener('abort',()=>reject(Error('abort'))));
  if(typeof step==='function')return step();
  if(step?.status)throw Object.assign(Error('unavailable'),step);
  return step;
 };
 const storage={removeItem:k=>removed.push(k)};
 const timer=(fn,ms)=>ms===1200?(scheduled.push(fn),undefined):setTimeout(fn,ms);
 const build=new Function('call','localStorage','sessionStorage','navigator','setTimeout',`
 let paired=true,session='saved-session',staff=null,rechecking=false,busy=false;
 let view='boot';
 const RESTORE_TIMEOUT_MS=20,deviceToken=()=>'fixture-device';
 const SESSION='session',tell=()=>{},paint=()=>{},paintEntry=()=>{},clearPrepared=()=>{},flushResults=()=>{};
 ${recheck}
 return {run:recheck,leave:()=>{view='browse'},state:()=>({session,staff,rechecking,view})};`);
 const navigator={onLine:!offline};
 return {api:build(call,storage,storage,navigator,timer),removed,scheduled,navigator,calls:()=>calls};
}

test('Cold start preserves credentials and restores automatically after a retry',async()=>{
 const {api,removed,scheduled,calls}=harness(['hang',response]);
 await api.run();
 assert.deepEqual(api.state(),{session:'saved-session',staff:null,rechecking:false,view:'restore'});
 assert.deepEqual(removed,[]);
 assert.equal(scheduled.length,1);
 scheduled[0]();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls(),2);
 assert.equal(api.state().staff.name,'Chef');
});
test('Offline starts no request; returning online restores access without credentials',async()=>{
 const {api,navigator,removed,calls}=harness([],{offline:true});
 await api.run();
 assert.equal(api.state().view,'restore');
 assert.equal(api.state().staff,null);
 assert.equal(calls(),0);
 assert.deepEqual(removed,[]);
 navigator.onLine=true;
 await api.run();
 assert.equal(api.state().staff.name,'Chef');
});
test('Only explicit access denial from the application clears a saved login',async()=>{
 for(const step of [{status:401,apiError:true},{status:403,apiError:true}]){
  const {api,removed}=harness([step]);await api.run();
  assert.equal(api.state().session,'');
  assert.equal(api.state().view,'signin');
  assert.equal(api.state().staff,null);
  assert.equal(removed.length,2);
 }
 for(const step of [{status:403,apiError:false},{status:503,apiError:true},{}]){
  const {api,removed}=harness([step]);await api.run();
  assert.equal(api.state().session,'saved-session');
  assert.equal(api.state().view,'restore');
  assert.equal(api.state().staff,null);
  assert.deepEqual(removed,[]);
 }
});
test('User-selected catalogue stays read-only after a late recovery result',async()=>{
 let finish;
 const {api,calls}=harness([()=>new Promise(resolve=>{finish=resolve})]);
 const running=api.run();
 await api.run(); // one in flight
 api.leave();finish(response);
 await running;await api.run();
 assert.equal(calls(),1);
 assert.equal(api.state().view,'browse');
 assert.equal(api.state().staff,null);
});
