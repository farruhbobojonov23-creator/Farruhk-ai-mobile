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
