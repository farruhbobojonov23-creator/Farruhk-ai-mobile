import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=f=>readFile(new URL('../public/farukh-print/'+f,import.meta.url),'utf8');
test('Aurora settings, preview and guide are screen-only and preserve the selected controls',async()=>{
 const [index,css]=await Promise.all([read('index.html'),read('print-surfaces.css')]);
 assert.match(index,/<link rel="stylesheet" href="\/farukh-print\/print-surfaces\.css\?v=2" media="screen">/);
 for(const id of ['service-settings','printing-panel','preview-product-qr','custom-print'])assert.match(index,new RegExp('id="'+id+'"'));
 assert.match(index,/id="preview-product-qr"[^>]+aria-label="QR-код товара"/);
 for(const skin of ['#service-settings','#printing-panel','.custom-print-panel','.print-advice-dialog','.print-advice-tab.is-active'])assert.ok(css.includes(skin));
 assert.doesNotMatch(css,/#preview-svg|#preview-canvas|#custom-preview|#print-paper|@media print/);
});

test('Visual layout reuses preview actions and puts live status on the settings tiles',async()=>{
 const [index,css,sync,updates,printer,advice]=await Promise.all(
  ['index.html','print-surfaces.css','print-sync.js','print-updates.js','print-unified.js','employee-advice.js'].map(read));
 assert.match(index,/<details class="fp-service-details"><summary>Дополнительно/);
 for(const id of ['fp-visual-catalog','fp-visual-app','fp-health-service','fp-service-check-printer','preview-advice','preview-product-qr','copies','print-now']){
  assert.equal(index.split('id="'+id+'"').length,2,id+' occurs only once');
 }
 assert.match(sync,/overviewAction\.append\(update\)/);
 assert.match(sync,/update\.onclick=\(\)=>sync\(/);
 assert.match(updates,/paintOverview\('Доступно обновление','warn'\)/);
 assert.match(updates,/paintOverview\('Проверка не удалась','warn'\)/);
 assert.match(printer,/button\.id==='copper-check-printer'\|\|button\.id==='fp-service-check-printer'/);
 assert.match(printer,/printAllowed\(\)&&nativePrinter\(\)&&existing&&!existing\.disabled\)existing\.click\(\)/);
 assert.match(advice,/icon\.dataset\.visualArt/);
 assert.match(css,/\.print-advice-dialog \.print-advice-facts\{/);
});
