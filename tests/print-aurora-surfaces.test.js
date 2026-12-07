import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=f=>readFile(new URL('../public/farukh-print/'+f,import.meta.url),'utf8');
test('Aurora settings, preview and guide are screen-only and preserve the selected controls',async()=>{
 const [index,css]=await Promise.all([read('index.html'),read('print-surfaces.css')]);
 assert.match(index,/<link rel="stylesheet" href="\/farukh-print\/print-surfaces\.css\?v=1" media="screen">/);
 for(const id of ['service-settings','printing-panel','preview-product-qr','custom-print'])assert.match(index,new RegExp('id="'+id+'"'));
 assert.match(index,/id="preview-product-qr"[^>]+aria-label="QR-код товара"/);
 for(const skin of ['#service-settings','#printing-panel','.custom-print-panel','.print-advice-dialog','.print-advice-tab.is-active'])assert.ok(css.includes(skin));
 assert.doesNotMatch(css,/#preview-svg|#preview-canvas|#custom-preview|#print-paper|@media print/);
});
