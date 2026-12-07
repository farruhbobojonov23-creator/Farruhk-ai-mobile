import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');

test('Premium v2 has two correct formats and reuses user photos or existing approved 3D art',async()=>{
 const html=await read('public/farukh-print/index.html');
 const js=await read('public/farukh-print/print.js');
 const skin=await read('public/farukh-print/print-premium.css');
 assert.match(html,/print-premium\.css\?v=\d+/);
 assert.ok(html.indexOf('id="choose-prep"')<html.indexOf('id="choose-ready"'));
 for(const id of ['home-prep-art','home-ready-art','home-status','home-worker-info','home-point-name'])
  assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(js,/function homeFeatureArt\(\)/);
 assert.match(js,/photoStyle==='manual'/);
 assert.match(js,/window\.FarukhApprovedPrep3D\?\.find\(p\)/);
 assert.doesNotMatch(js,/function homeQuickAccess\(\)/);
 assert.doesNotMatch(html,/id="home-quick"|class="copper-demo"/);
 assert.match(skin,/\.home-welcome\{/);
 assert.match(skin,/\.choice-grid \.type-image\{/);
});

test('Prep categories and status are display-only and retain employee access checks',async()=>{
 const js=await read('public/farukh-print/print.js');
 const html=await read('public/farukh-print/index.html');
 assert.match(js,/function prepGroup\(p\)/);
 assert.match(js,/function productGroup\(p\)/);
 assert.match(js,/productGroup\(p\)===activeCategory/);
 assert.match(html,/id="catalog-found"/);
 assert.match(html,/id="catalog-review-count"/);
 assert.match(js,/items\.filter\(p=>p\.needsReview\)/);
 assert.match(js,/const authorized=await api\.authorize/);
 assert.match(js,/closeWorkerPreview\(\);show\('home'\);renderHome\(\)/);
 assert.match(html,/id="worker-refresh"/);
 assert.match(js,/Нет пометок «на проверке»/);
});

test('Home printer status is a compact disclosure and all four dock destinations have their own art',async()=>{
 const html=await read('public/farukh-print/index.html'),css=await read('public/farukh-print/print-crystal.css');
 assert.match(html,/<details[^>]+id="fp-health-home"[^>]+data-state="unknown"/);
 assert.match(html,/<button id="copper-check-printer"/);
 const dock=html.match(/<nav id="print-mobile-nav"[\s\S]*?<\/nav>/)?.[0]||'';
 for(const key of ['home','prep','ready','custom'])assert.match(dock,new RegExp('data-nav-art="'+key+'"'));
 assert.match(css,/mobile-dock.svg/);
 assert.match(css,/translateY\(-5px\)/);
 assert.match(css,/fp-home-printer-status\[data-state="offline"\]/);
});

test('Northern lights preserves an accessible title, printer control and a final footer after navigation',async()=>{
 const html=await read('public/farukh-print/index.html'),css=await read('public/farukh-print/print-crystal.css');
 assert.match(html,/<h1 class="fp-aurora-title">Печать этикеток<span[^>]+aria-hidden="true">/);
 assert.match(html,/<\/nav>\s*<footer class="app-foot fp-home-signature">FARUKH PRINT/);
 assert.match(html,/<summary title="Проверка принтера">/);
 assert.match(css,/animation:fp-northern-glint 4\.4s infinite/);
 assert.match(css,/prefers-reduced-motion:reduce\)\{\.fp-aurora-glint\{display:none/);
 assert.match(css,/clear-dock.svg/);
});
