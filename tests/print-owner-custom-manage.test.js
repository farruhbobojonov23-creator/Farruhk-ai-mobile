import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {labelPdfViewport} from '../public/print-control-custom.js';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('owner sees third management tab without altering food label categories',()=>{
 const html=read('public/farukh-print/index.html');
 const engine=read('public/farukh-print/print.js');
 assert.match(html,/id="manage-ready"/);
 assert.match(html,/id="manage-prep"/);
 assert.match(html,/id="manage-custom"/);
 assert.match(html,/id="manage-custom-panel"[^>]*hidden/);
 assert.match(html,/manage-custom-cloud\.css\?v=1/);
 assert.match(html,/legacy\/print\.js\?v=67/);
 assert.match(engine,/\$\('manage-custom'\)\.onclick=\(\)=>openManage\('custom'\)/);
 assert.match(engine,/\$\('manage-custom-panel'\)\.hidden=!shared/);
 assert.match(engine,/if\(shared\)\{/);
 assert.match(engine,/ensureOwnerCustomPanel\(\)/);
 assert.match(engine,/const canManage=\(\)=>ownerApproved&&!isManaged\(\)&&!cloudPaired/);
 assert.match(engine,/if\(isManaged\(\)\)return;/);
 assert.match(engine,/if\(!canManage\(\)\)return;/);
});
test('standalone and FARRUH AI both mount the same owner-secured cloud library',()=>{
 const engine=read('public/farukh-print/print.js');
 const ai=read('public/index.html');
 const cloud=read('public/print-control-custom.js');
 assert.match(engine,/import\('\/print-control-custom\.js\?v=4'\)/);
 assert.match(ai,/import\('\/print-control-custom\.js\?v=7'\)/);
 assert.match(cloud,/const apiRoot='\/api\/farukh-print\/admin\/custom-labels'/);
 assert.match(cloud,/credentials:'same-origin'/);
 assert.match(cloud,/apiRoot\+path/);
});
test('owner can deliberately migrate existing saved files into cloud safely',()=>{
 const cloud=read('public/print-control-custom.js');
 const css=read('public/farukh-print/manage-custom-cloud.css');
 assert.match(cloud,/Перенести локальные этикетки в облако/);
 assert.match(cloud,/indexedDB\.open\('farukh-print-custom-labels-v1',1\)/);
 assert.match(cloud,/db\.transaction\('labels','readonly'\)/);
 assert.match(cloud,/request\('','POST',\{revision,name:item\.name,format:item\.format/);
 assert.match(cloud,/crypto\.subtle\.digest\('SHA-256',buffer\)/);
 assert.match(cloud,/checksum===digest/);
 assert.match(cloud,/Оригиналы останутся на устройстве/);
 assert.doesNotMatch(cloud,/\.delete\(record\.id\)/);
 assert.match(css,/#manage\[data-manage-kind="custom"\]/);
 assert.match(css,/#manage-custom-panel/);
});

test('PDF preview supports both modern and numeric-only legacy getViewport signatures',()=>{
 const legacy={getViewport(input){return typeof input==='number'?{width:58*input,height:40*input}:{width:NaN,height:NaN}}};
 assert.deepEqual(labelPdfViewport(legacy,2.25),{width:130.5,height:90});
 const modern={getViewport(input){if(typeof input!=='object')throw Error('object required');return {width:150*input.scale,height:100*input.scale}}};
 assert.deepEqual(labelPdfViewport(modern,2),{width:300,height:200});
 const throwingLegacy={getViewport(input){if(typeof input==='object')throw TypeError('invalid');return {width:240*input,height:160*input}}};
 assert.deepEqual(labelPdfViewport(throwingLegacy,1),{width:240,height:160});
 assert.throws(()=>labelPdfViewport({getViewport(){return {width:0,height:0}}},1),/размер страницы не определён/);
});
test('A blank preview never claims the published owner label was not saved',()=>{
 const cloud=read('public/print-control-custom.js');
 assert.match(cloud,/const rendering=page\.render\(\{canvasContext:ctx,viewport:view\}\)/);
 assert.match(cloud,/await \(rendering\.promise\|\|rendering\)/);
 assert.match(cloud,/tmp\.width=Math\.ceil\(view\.width\);tmp\.height=Math\.ceil\(view\.height\)/);
 assert.match(cloud,/if\(!tmp\.width\|\|!tmp\.height\)throw Error/);
 assert.match(cloud,/try\{await drawPreview\(result\.item,data\)\}/);
 assert.match(cloud,/Изменения сохранены в облаке, но предпросмотр не построен/);
 assert.match(cloud,/опубликована в облаке, но предпросмотр не открылся/);
 assert.match(cloud,/if\(blobURL\)URL\.revokeObjectURL\(blobURL\)/);
});
