import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const load=name=>readFileSync(new URL('../public/'+name,import.meta.url),'utf8');

test('manual publish cancellation cannot send a PUT',async()=>{
 const nodes=[],calls=[],data=new Map(),listeners={};
 function element(tag){
  const n={tag,children:[],dataset:{},textContent:'',append(...x){this.children.push(...x)},insertBefore(x){this.children.push(x)},replaceChildren(){this.children=[]},querySelectorAll(t){return this.children.filter(x=>x.tag===t)},addEventListener(){}};nodes.push(n);return n;
 }
 const document={createElement:element,body:{dataset:{view:'print-control'}}};
 const window={addEventListener:(k,fn)=>{listeners[k]=fn},dispatchEvent(){}};
 const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 let confirmations=0,accept=false;
 const fetch=async(url,opts={})=>{
  calls.push([url,opts.method||'GET']);
  const body=url.endsWith('/sync/status')?{enabled:true}:url.endsWith('/admin/devices')?{devices:[]}: {revision:0,products:[]};
  return {ok:true,json:async()=>body};
 };
 const src=load('print-control-cloud.js').replace('export function mountPrintCloudControl','function mountPrintCloudControl');
 const mount=runInNewContext(src+'\nmountPrintCloudControl',{document,window,localStorage:storage,fetch,confirm:()=>{confirmations++;return accept},CustomEvent:class{},Event:class{},setTimeout,JSON,Date,Intl,Math,Error});
 mount({root:element('root')});
 await new Promise(resolve=>setTimeout(resolve,10));
 const publish=nodes.find(n=>n.textContent==='↑ Опубликовать локальную базу');
 assert.ok(publish&&!publish.disabled);
 publish.onclick({type:'click'});
 await new Promise(resolve=>setTimeout(resolve,10));
 assert.equal(confirmations,1);
 assert.equal(calls.filter(x=>x[1]==='PUT').length,0);
 accept=true;
 publish.onclick({type:'click'});
 await new Promise(resolve=>setTimeout(resolve,10));
 assert.equal(confirmations,2);
 assert.equal(calls.filter(x=>x[1]==='PUT').length,1);
});
test('owner controls protect selection, report order and required approval',()=>{
 const custom=load('print-control-custom.js'),staff=load('print-control-staff.js'),catalog=load('print-control.js');
 assert.match(custom,/ticket!==selectionEpoch/);
 assert.match(custom,/form.hidden=!chosen/);
 assert.match(custom,/loadingSelection\|\|revision===null/);
 assert.match(staff,/ticket!==reportEpoch/);
 assert.match(staff,/ticket!==historyEpoch/);
 assert.match(staff,/Доступ и пароль/);
 assert.match(catalog,/needsReview:!verify.checked/);
 assert.match(catalog,/Для подтверждённого товара укажи условия и срок годности/);
 assert.match(catalog,/pc-advanced-transfer/);
});
