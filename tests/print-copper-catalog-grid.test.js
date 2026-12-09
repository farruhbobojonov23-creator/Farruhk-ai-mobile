import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const read=p=>readFile(new URL('../public/farukh-print/'+p,import.meta.url),'utf8');

test('Copper Noir has two columns and keeps the selected count per product',async()=>{
 const [js,html,css]=await Promise.all([read('print.js'),read('index.html'),read('print-crystal.css')]);
 assert.match(css,/\.product-list\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(js,/copyKey=p=>p\.kind\+'\|'\+p\.id/);
 assert.match(js,/\$\('copies'\)\.value=String\(getCopies\(p\)\)/);
 const render=js.slice(js.indexOf('function renderCatalog()'),js.indexOf('let ownerCustomPanel'));
 assert.doesNotMatch(render,/qrButton|product-qr-button/);
 assert.match(render,/closeWorkerPreview\(\);quickReporting=true;[\s\S]*?void doPrint\(false\)/);
 assert.match(html,/id="preview-product-qr"/);
 assert.match(html,/id="catalog-print-feedback"[^>]+role="status"/);
});
test('Quick jobs keep ordinary access controls, approval, and product snapshot',async()=>{
 const js=await read('print.js');
 assert.match(js,/if\(!canPrint\(\)\|\|busy\|\|batchRunning\)return/);
 assert.match(js,/if\(mode!=='direct'\)[\s\S]*?openWorkerPreview\(\)[\s\S]*?return;[\s\S]*?void doPrint\(false\)/);
 assert.match(js,/api\.authorize\(\{\.\.\.value,product:printProduct,dateValue\}\)/);
 assert.match(js,/requirePrintAccess\(\);\s*const legacy=/);
});
test('Catalogue mask is bounded and non-destructive',async()=>{
 const [js,css]=await Promise.all([read('catalog-cutout.js'),read('print-crystal.css')]);
 assert.match(js,/requestIdleCallback/);
 assert.match(js,/previews\.size>128/);
 assert.match(js,/if\(d\[i\]<32\)return source/);
 assert.match(js,/if\(n<w\*h\*\.17\|\|n>w\*h\*\.94\)return source/);
 assert.doesNotMatch(js,/localStorage|fetch\(|\.photo\s*=/);
 assert.match(css,/\.product-select \.product-photo\{background:transparent;object-fit:contain/);
});


test('Quick card clicks print approved products and collect missing dates without sending a print',async()=>{
 const js=await read('print.js');
 const policy=js.slice(js.indexOf('function quickAction('),js.indexOf('function setCardCopies('));
 const handler=js.slice(js.indexOf('   const action=quickAction(p);'),js.indexOf('   actions.append(quantity,print)'));
 const now=Date.now();
 for(const t of [
  {name:'Запеченная Калифорния', kind:'ready', composition:'Рис', direct:true},
  {name:'Фирменный соус', kind:'prep', direct:true},
  {name:'Без состава', kind:'ready', direct:false, action:'review'},
  {name:'Без срока', kind:'prep', hours:0, direct:false, action:'review'},
  {name:'Унаги соус', kind:'prep', prepEvent:'opened', direct:false, action:'opened', focus:'printed-at'},
  {name:'Форель', kind:'prep', prepEvent:'thawed', direct:false, action:'thawed', focus:'printed-at'},
  {name:'Жидкое мыло', kind:'ready', template:'replacement', direct:false, action:'haccp', focus:'haccp-limit'},
  {name:'Жидкое мыло, действующая партия', kind:'ready', template:'replacement', batch:{start:now-5000,end:now+60000}, direct:true},
  {name:'Жидкое мыло, истекшая партия', kind:'ready', template:'replacement', batch:{start:now-5000,end:now-1000}, direct:false, action:'haccp', focus:'haccp-new'},
  {name:'Гость', kind:'ready', composition:'Рис', guest:true, direct:false},
 ]){
  const events=[], fields=new Map(), field=id=>{
   if(!fields.has(id))fields.set(id,{focus:()=>events.push(id)});
   return fields.get(id);
  };
  const button={dataset:{},setAttribute(){}};
  const context={p:{hours:12,storage:'+2…+6 °C',...t},print:button,str:String,
   HACCP:{getTemplate:p=>({mode:p.template})},haccpBatch:p=>p.batch,haccpStockDraft:()=>null,isHaccp:p=>!!p.template,
   canPrint:()=>!t.guest,busy:false,batchRunning:false,autoPrintedAt:true,quickReporting:false,previewError:'',
   document:{querySelectorAll:s=>s==='.fp-card-quick'?[button]:[]},
   $:field,pick:()=>{field('printed-at').value='auto';}, updatePreview:()=>{},status:()=>{},
   closeWorkerPreview:()=>events.push('close'),openWorkerPreview:()=>events.push('preview'),doPrint:()=>events.push('print')};
  context.str=v=>String(v??'').trim();
  vm.runInNewContext(policy+handler+';refreshCardActions();print.onclick();',context);
  assert.equal(button.disabled,!!t.guest,t.name);
  assert.deepEqual(events,t.guest?[]:t.direct?['close','print']:['preview',...(t.focus?[t.focus]:[])],t.name);
  assert.equal(button.dataset.action,t.action||'direct',t.name);
  if(t.focus==='printed-at'){
   assert.equal(field('printed-at').value,'');
   assert.equal(context.autoPrintedAt,false);
  }
 }
});
