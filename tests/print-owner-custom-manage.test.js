import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('owner sees third management tab without altering food label categories',()=>{
 const html=read('public/farukh-print/index.html');
 const engine=read('public/farukh-print/print.js');
 assert.match(html,/id="manage-ready"/);
 assert.match(html,/id="manage-prep"/);
 assert.match(html,/id="manage-custom"/);
 assert.match(html,/id="manage-custom-panel"[^>]*hidden/);
 assert.match(html,/manage-custom-cloud\.css\?v=1/);
 assert.match(html,/legacy\/print\.js\?v=65/);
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
 assert.match(engine,/import\('\/print-control-custom\.js\?v=2'\)/);
 assert.match(ai,/import\('\/print-control-custom\.js\?v=2'\)/);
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
