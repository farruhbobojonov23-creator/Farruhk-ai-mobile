import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');

test('Print keeps both device controls on the dedicated settings screen and routes back to printing',async()=>{
 const [page,app,sync,updates]=await Promise.all([
 read('public/farukh-print/index.html'),read('public/farukh-print/print.js'),read('public/farukh-print/print-sync.js'),read('public/farukh-print/print-updates.js')
 ]);
 assert.match(page,/id="fp-service-open"[^>]+aria-label="Настройки приложения"/);
 assert.match(page,/id="service-settings"[^>]+hidden/);
 assert.match(page,/id="fp-service-cards"/);
 assert.match(page,/id="fp-service-session"/);
 for(const script of [sync,updates])assert.match(script,/getElementById\('fp-service-cards'\)\|\|document\.getElementById\('home'\)/);
 assert.match(app,/show\('service-settings'\)/);
 assert.match(app,/\$\('fp-service-back'\)\.onclick=\(\)=>\$\('go-home'\)\.click\(\)/);
});

test('Authenticated staff row displays the assigned point and moves the existing management link, without altering credentials',async()=>{
 const [staff,css]=await Promise.all([read('public/farukh-print/print-staff.js'),read('public/farukh-print/print-crystal.css')]);
 assert.match(staff,/compactPoint\.textContent='Точка: '\+selectedPoint\(\)/);
 assert.match(staff,/roleSlot\.append\(switcher\)/);
 assert.match(staff,/serviceSession\.append\(logout\)/);
 assert.match(staff,/modeBar\.append\(switcher\)/);
 assert.match(css,/#catalog \.worker-tabs\{display:none}/);
 assert.match(css,/\.copper-cinema:before\{padding-bottom:43%}/);
});
