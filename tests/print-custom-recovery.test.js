import test from 'node:test';
import assert from 'node:assert/strict';
import {createPrintRecoveryStore} from '../print-recovery-store.js';

test('Existing Print recovery generation supports later shared artwork without resetting approved products',async()=>{
 const files=new Map();
 const source={storage:'yandex',read:async(name,fallback)=>structuredClone(files.has(name)?files.get(name):fallback),
  write:async(name,value)=>{files.set(name,structuredClone(value))},transaction:async(fn)=>fn()};
 const original=[{kind:'prep',id:'safe-roll',name:'Соус',storage:'+2…+6 °C',hours:12}];
 const first=createPrintRecoveryStore(source,original);
 await first.ready();
 const catalog=await first.read('farukh-print-catalog.json');
 assert.equal(catalog.products.length,1);
 assert.deepEqual(await first.read('farukh-print-custom-index.json',{revision:0,items:[]}),{revision:0,items:[]});
 const id='a561f681-1b6d-40bf-8e28-f300ed381cb9';
 await first.write('farukh-print-custom-'+id+'.json',{id,mime:'image/png',base64:'abcd'});
 await first.write('farukh-print-custom-index.json',{revision:1,items:[{id,name:'Поздравление'}]});
 const restarted=createPrintRecoveryStore(source,[]);
 await restarted.ready();
 assert.equal((await restarted.read('farukh-print-catalog.json')).products[0].id,'safe-roll');
 assert.equal((await restarted.read('farukh-print-custom-index.json')).items[0].name,'Поздравление');
 assert.equal((await restarted.read('farukh-print-custom-'+id+'.json')).id,id);
 await assert.rejects(()=>restarted.write('unknown-sensitive-file.json',{}),/Неизвестный файл/);
});
