import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=name=>readFile(new URL('../'+name,import.meta.url),'utf8');

test('Print management uses the shared Copper Noir paint in both entry points, not on paper',async()=>{
 const [standalone,embedded,css]=await Promise.all(
  ['views/print-owner-shell.html','public/index.html','public/print-owner-crystal.css'].map(read));
 for (const html of [standalone,embedded])assert.match(html,/href="\/print-owner-crystal\.css\?v=1" media="screen"/);
 assert.match(css,/@media screen/);
 assert.match(css,/--pcm-raised:var\(--pg-control/);
 assert.match(css,/--pf-card-grad:var\(--pg-panel/);
 assert.match(css,/details\[open\]>summary/);
 assert.match(css,/:focus-visible/);
 assert.match(css,/grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);
 assert.match(css,/@media\(max-width:600px\)[\s\S]*min-height:44px/);
 assert.doesNotMatch(css,/\bbody\s*\{|@media print|\.pcustom-preview canvas/);
});
