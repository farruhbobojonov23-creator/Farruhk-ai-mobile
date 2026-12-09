import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as h from '../public/farukh-print/haccp-catalog.js';
const start=Date.parse('2026-10-24T09:00:00Z');
test('HACCP dates: 21 days reserve, 30 days bounded by factory date, explicit shift',()=>{
 assert.equal(h.deadline(h.templates[0],start),Date.parse('2026-11-14T09:00:00Z'));
 const t=h.templates[3];
 assert.equal(h.deadline(t,start,start+60*86400000),Date.parse('2026-11-23T09:00:00Z'));
 assert.equal(h.deadline(t,start,start+5*86400000),start+5*86400000);
 assert.throws(()=>h.deadline(t,start,NaN));
 assert.throws(()=>h.deadline(h.templates[1],start,start+25*3600000));
 assert.equal(h.deadline(h.templates[1],start,start+8*3600000),start+8*3600000);
 assert.equal(h.deadline(h.templates[6],start),null);
});
test('Saved batch survives repeated print and restart; nine templates render 464×320',async()=>{
 const storage=new Map(),els=new Map();
 const texts=[];
 const doc={getElementById(id){if(!els.has(id))els.set(id,{value:''});return els.get(id)},createElement(){return {width:0,height:0,getContext(){return {scale(){},fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fillText(s){texts.push(s)},measureText(s){return {width:s.length*parseFloat(/([0-9.]+)px/.exec(this.font)?.[1]||12)*.54}}}}}}};
 const code=(await fs.readFile(new URL('../public/farukh-print/print.js',import.meta.url),'utf8')).replace('boot();\n})();', 'window.test={set(m){HACCP=m},prepareHaccp,haccpBatch,drawHaccp,newBatch(p){haccpDraft={id:p.id,batch:null}}};\n})();');
 function load(){const w={};new Function('window','document','localStorage',code)(w,doc,{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)});w.test.set(h);return w.test;}
 let api=load();const p=h.templates[0];api.prepareHaccp(p);const first=api.haccpBatch(p);
 api.prepareHaccp(p);assert.deepEqual(api.haccpBatch(p),first);
 api=load();assert.deepEqual(api.haccpBatch(p),first);
 for(const t of h.templates){
  doc.getElementById('haccp-limit').value=new Date(Date.now()+3600000).toISOString();
  api.prepareHaccp(t);const c=api.drawHaccp(t,1);assert.equal(c.width,464);assert.equal(c.height,320);
 }
 assert.ok(texts.some(t=>t.includes('Заменить до:')));
 assert.ok(!texts.some(t=>t.includes('Ккал')));
});
test('Nika-2 stock uses the editable preparation date, never silently falls back for an invalid draft',async()=>{
 const p=h.templates[0], storage=new Map(), elements=new Map();
 const doc={getElementById(id){if(!elements.has(id))elements.set(id,{value:''});return elements.get(id)}};
 const src=await fs.readFile(new URL('../public/farukh-print/print.js',import.meta.url),'utf8');
 const code=src.replace('boot();\n})();','window.qa={set(m){HACCP=m},haccpNew,haccpBatch,haccpControls,prepareHaccp,edit(value){haccpDraft.stockStart=value}};\n})();');
 const w={};new Function('window','document','localStorage',code)(w,doc,{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)});
 const api=w.qa;api.set(h);
 const input=doc.getElementById('haccp-start');
 const label=doc.getElementById('haccp-start-field');
 api.prepareHaccp(p);
 const previous=[...storage.values()][0];
 api.haccpControls(p);assert.equal(input.disabled,true);assert.equal(label.hidden,false);
 api.haccpNew(p);api.haccpControls(p);
 assert.equal(label.hidden,false);assert.equal(input.disabled,false);assert.ok(input.value);
 const localValue=t=>new Date(t-new Date(t).getTimezoneOffset()*60000).toISOString().slice(0,16);
 const when=localValue(Date.now()-2*3600000);
 api.edit(when);api.haccpControls(p);
 assert.equal(input.value,when);
 const draft=api.haccpBatch(p);
 assert.equal(draft.start,new Date(when).getTime());
 assert.equal(draft.end,draft.start+21*86400000);
 assert.equal([...storage.values()][0],previous,'preview must not replace the previous batch');
 for(const [date,pattern] of [['',/Укажи/],[localValue(Date.now()+3600000),/будущем/],[localValue(Date.now()-22*86400000),/истёк/]]){
  api.edit(date);assert.throws(()=>api.prepareHaccp(p),pattern);
  assert.equal([...storage.values()][0],previous);
 }
 api.edit(when);api.prepareHaccp(p);api.haccpControls(p);
 assert.equal(input.disabled,true);assert.deepEqual(api.haccpBatch(p),draft);
 api.prepareHaccp(p);assert.deepEqual(api.haccpBatch(p),draft,'reprint keeps the originally printed date');
 api.haccpNew(h.templates[1]);api.haccpControls(h.templates[1]);assert.equal(label.hidden,true);
});
