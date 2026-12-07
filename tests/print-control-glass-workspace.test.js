import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=name=>readFile(new URL('../'+name,import.meta.url),'utf8');
test('Glass workspace uses existing product, staff, cloud and backup actions',async()=>{
 const [local,glass,cloud,app,owner,css]=await Promise.all(
  ['public/print-control.js','public/print-control-glass.js','public/print-control-cloud.js','public/index.html','views/print-owner-shell.html','public/print-control-glass.css'].map(read));
 assert.match(local,/selectView\('summary',false\)/);
 assert.match(glass,/\['summary','catalog','staff','cloud','backup'\]/);
 assert.match(glass,/if\(target&&!target.disabled\)target.click\(\)/);
 assert.match(glass,/root.dispatch|root.addEventListener\('farukh-print-glass-cloud'/);
 assert.doesNotMatch(glass,/fetch\(|localStorage|document.cookie/);
 assert.match(cloud,/await loadDevices\(\);glassLink\('ready'\)/);
 for(const page of [app,owner])assert.match(page,/print-control-glass\.css\?v=2" media="screen"/);
 assert.match(css,/\.pg-dock-wrap\{position:sticky;bottom:0/);
});
