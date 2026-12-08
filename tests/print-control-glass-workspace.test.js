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
 assert.match(cloud,/glassLink\('ready'\);\s*await loadDevices\(\)\.catch/);
 for(const page of [app,owner])assert.match(page,/print-control-glass\.css\?v=9" media="screen"/);
 assert.match(css,/\.pg-dock-wrap\{position:sticky;bottom:0/);
});

test('Owner entry opens the dashboard even while the cloud catalog is loading',async()=>{
 const [local,shell,owner]=await Promise.all(
  ['public/print-control.js','public/print-owner-shell.js','views/print-owner-shell.html'].map(read));
 assert.match(owner,/src="\/print-owner-shell\.js\?v=19"/);
 assert.match(shell,/import\('\/print-control\.js\?v=45'\)/);
 assert.match(shell,/mountPrintControl\(\{root,ownerCatalog\}\)/);
 assert.match(local,/\}\}\);\s*selectView\('summary',false\);/);
 assert.doesNotMatch(local,/selectView\('catalog',false\)/);
 assert.match(local,/if\(cloudStatus==='ready'\)glass\.counts\(records\)/);
});

test('Aurora shows only evidenced device recency and catalogue readiness',async()=>{
 const {deviceSignal,catalogReadiness}=await import('../public/print-control-cloud.js');
 const now=Date.parse('2026-12-07T16:00:00Z');
 assert.equal(deviceSignal(null,now),'unknown');
 assert.equal(deviceSignal('unreadable',now),'unknown');
 assert.equal(deviceSignal('2026-12-07T16:01:00Z',now),'unknown');
 assert.equal(deviceSignal('2026-12-07T15:52:00Z',now),'recent');
 assert.equal(deviceSignal('2026-12-07T15:45:00Z',now),'stale');
 assert.deepEqual(catalogReadiness([]),{ready:0,total:0,percent:null});
 assert.deepEqual(catalogReadiness([{hours:12,storage:'Cold'},{hours:24},{template:true},{hours:12,storage:'Cold',needsReview:true}]),{ready:2,total:4,percent:50});
});

test('Owner windows select distinct palettes without retheming printed previews',async()=>{
 const [view,css,editor,pop]=await Promise.all(
  ['public/print-control-glass.js','public/print-control-glass.css','public/print-control.js','public/print-glass-popups.js'].map(read));
 assert.match(view,/root\.dataset\.pgTone=key in sections\?key:'summary'/);
 for(const key of ['catalog','custom','staff','cloud','backup'])assert.ok(css.includes('data-pg-tone="'+key+'"'));
 for(const key of ['ready','prep','photo','guide'])assert.ok(css.includes('data-pg-editor="'+key+'"'));
 assert.match(editor,/aria-labelledby/);
 assert.match(pop,/editorNames\[context\]\|\|panelNames\[root\.dataset\.pgTone\]/);
 assert.match(css,/Physical label previews remain black on white/);
 assert.doesNotMatch(css,/[^\n{]*(?:canvas|\bsvg\b)[^\n{]*\{[^}]+(?:filter:|background:)/);
});

test('Fallback connection is collapsed on both screens and old devices are only filtered visually',async()=>{
 const [html,staff,sync,cloud,glass]=await Promise.all(
  ['public/farukh-print/index.html','public/farukh-print/print-staff.js','public/farukh-print/print-sync.js',
   'public/print-control-cloud.js','public/print-control-glass.js'].map(read));
 assert.match(html,/id="fp-service-staff-entry"/);
 assert.match(staff,/serviceEntry\.onclick=[\s\S]{0,170}staffRole\.onclick\(\)/);
 assert.match(staff,/servicePoint\.textContent=staff\?'Точка: '\+selectedPoint\(\)/);
 assert.match(sync,/reserve\.append\(reserveTitle,reserveHint,form\)/);
 assert.match(cloud,/operations\.append\(reserve\)/);
 assert.match(glass,/primary\.hidden=current==='cloud'/);
 assert.match(cloud,/for\(const d of \(showAll\?active:recent\)\)/);
 assert.match(cloud,/if\(!await confirmGlass\(root,'Отключить синхронизацию/);
});
