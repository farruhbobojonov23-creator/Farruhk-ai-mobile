import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const load = path => readFile(new URL('../'+path, import.meta.url), 'utf8');

test('Owner photo uploads are marked manual and clear returns to 3D',async()=>{
 const owner=await load('public/print-control.js');
 assert.match(owner,/photoChanged=true;showPhoto\(\)/);
 assert.match(owner,/chosenPhoto=data;photoChanged=true;showPhoto\(\);formError/);
 assert.match(owner,/if\(photoChanged\)p\.photoStyle=chosenPhoto\?'manual':kind==='prep'\?'3d':'menu'/);
});
test('Cloud recovers accepted offline edits and staff favors manual photos',async()=>{
 const cloud=await load('public/print-control-cloud.js');
 const app=await load('public/farukh-print/print.js');
 const sync=await load('public/farukh-print/print-sync.js');
 assert.match(cloud,/accepted\?\.revision===rev&&accepted\.remote===digest\(remoteProducts\)/);
 assert.match(cloud,/if\(auto&&!same\)/);
 assert.match(cloud,/carryOwnerPhotos\(local,remoteProducts\)/);
 assert.match(cloud,/photoStyle:p\.photo\?'manual':'3d'/);
 assert.match(app,/p\.photoStyle==='manual'\|\|\(!p\.photoStyle&&original!==bundled\)/);
 assert.match(app,/bundledPrepPhotos=m/);
 assert.match(sync,/cache:'no-store'/);
 assert.match(sync,/!localMatches/);
});
