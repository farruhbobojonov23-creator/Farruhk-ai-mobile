import test from 'node:test';
import assert from 'node:assert/strict';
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
 assert.match(js,/const canQuick=p=>!p\.needsReview&&!isHaccp\(p\)&&!\['opened','thawed'\]\.includes\(p\.prepEvent\)/);
 assert.match(js,/if\(!canPrint\(\)\|\|busy\|\|batchRunning\|\|!canQuick\(p\)\)return/);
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
