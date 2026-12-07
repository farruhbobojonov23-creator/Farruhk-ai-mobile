import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');

test('Print role links return to the same staff origin without accepting arbitrary destinations',async()=>{
 const code=await read('public/farukh-print/print-copper.js');
 const store=new Map([['farukh-print:staff-session:v1','employee-session']]);
 const run=(hostname,search,mode)=>{
  const nav={href:'default'},exit={href:'/farukh-print/staff/'};
  const document={querySelector:()=>null,querySelectorAll:s=>s.includes('copper-enter')&&mode==='print'?[nav]:s==='[data-staff-return]'&&mode==='owner'?[exit]:[]};
  runInNewContext(code,{document,location:{hostname,search},sessionStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}});
  return {nav:nav.href,exit:exit.href};
 };
 const ownerHost='farruhk-ai-mobile.onrender.com', staffHost='farukh-print-staff-gateway.onrender.com';
 assert.equal(run(staffHost,'','print').nav,'https://'+ownerHost+'/farukh-print/owner/?from=staff-gateway');
 assert.equal(run(ownerHost,'?from=staff-gateway','owner').exit,'https://'+staffHost+'/farukh-print/staff/');
 assert.equal(run(ownerHost,'','owner').exit,'https://'+staffHost+'/farukh-print/staff/','Return hint survives the login redirect.');
 assert.equal(run(ownerHost,'?from=staff-app','owner').exit,'/farukh-print/staff/','Explicit APK view clears an older browser hint.');
 assert.equal(run(ownerHost,'?from=https://other.example','owner').exit,'/farukh-print/staff/');
 assert.equal(store.get('farukh-print:staff-session:v1'),'employee-session');
});

test('Scroll workspace is above a separate four-section nav and product tiles use image and name',async()=>{
 const [page,app,css,owner]=await Promise.all([
 read('public/farukh-print/index.html'),read('public/farukh-print/print.js'),read('public/farukh-print/print-crystal.css'),read('views/print-owner-shell.html')
 ]);
 assert.match(page,/<main id="fp-workspace-scroll">/);
 assert.match(page,/<\/main>\s*<nav id="print-mobile-nav"/);
 assert.match(page,/id="print-nav-custom"/);
 assert.match(app,/workspace\.scrollTop=0/);
 assert.match(app,/select\.append\(visual,bottom\)/);
 assert.match(app,/bottom\.append\(node\('strong','',p\.name\)\)/);
 assert.match(css,/#fp-workspace-scroll\{flex:1 1 0;min-height:0;overflow-y:auto/);
 assert.match(css,/\.print-mobile-nav\{position:static/);
 assert.match(owner,/<a href="\/farukh-print\/staff\/" data-staff-return>/);
});

test('Aurora Crystal replaces Copper on both roles and keeps the preview paper neutral',async()=>{
 const [staff,manager,login,css,icons]=await Promise.all([
  'public/farukh-print/index.html','views/print-owner-shell.html','print-owner-entry.js',
  'public/farukh-print/print-crystal.css','public/farukh-print/crystal/art.css'].map(read));
 assert.match(staff,/print-crystal\.css\?v=5/);
 for (const html of [staff,manager,login]){
  assert.match(html,/print-crystal\.css\?v=\d+/);
  assert.match(html,/crystal\/art\.css\?v=2/);
  assert.doesNotMatch(html,/print-copper\.css|print-owner-copper\.css/);
 }
 assert.match(staff,/data-crystal-art="summary"/);
 assert.match(css,/crystal\/printer\.svg/);
 assert.match(icons,/crystal\/objects\.svg/);
 assert.match(css,/#preview-svg\),\.fp-copper #custom-labels \.custom-preview-box\{background:#fff/);
 assert.doesNotMatch(css,/@media print|\/farukh-print\/copper\//);
});

test('Crystal home is frameless for owner and cook without changing print components',async()=>{
 const [page,css,ownerJS,ownerCSS]=await Promise.all([
  'public/farukh-print/index.html','public/farukh-print/print-crystal.css',
  'public/print-control-glass.js','public/print-control-glass.css'].map(read));
 assert.match(ownerJS,/crystal\/printer\.svg\?v=2/);
 assert.match(ownerCSS,/data-pg-tone="summary"\] \.pg-hero\{[\s\S]*?overflow:visible;border:0!important/);
 assert.match(css,/\.type-card:is\(#choose-ready,#choose-prep,#choose-custom\)::before/);
 assert.match(css,/content:none!important;display:none!important/);
 assert.match(page,/<span class="type-icon" aria-hidden="true" data-crystal-art="summary"><\/span>/);
 assert.match(css,/background:#fff;border-color:#cddced/);
});


test('Crystal galleries share borderless styling and quick access reuses product artwork',async()=>{
 const [page,app,css]=await Promise.all([
  read('public/farukh-print/index.html'),read('public/farukh-print/print.js'),read('public/farukh-print/print-crystal.css')
 ]);
 const gallery=css.slice(css.indexOf('/* Browse like the home screen'));
 for(const surface of ['.product-item.product-tile','.home-quick-card','.custom-category','.custom-template-card','.custom-template-cover']){
  assert.ok(gallery.slice(0,gallery.indexOf('background:none;border:0')).includes(surface));
 }
 assert.match(gallery,/background:none;border:0;border-radius:0;box-shadow:none/);
 assert.match(app,/button\.append\(renderProductVisual\(p\),node\('strong','',p\.name\)\)/);
 assert.match(app,/const visual=renderProductVisual\(p\)/);
 assert.match(page,/class="custom-category-icon" aria-hidden="true" data-crystal-art="backup"/);
});

test('Two doors show no credential fields until employee role is chosen',async()=>{
 const [staff,owner,css]=await Promise.all([
 read('public/farukh-print/print-staff.js'),read('print-owner-entry.js'),read('public/farukh-print/print-crystal.css')
 ]);
 assert.match(staff,/let view='pick'/);
 assert.match(staff,/staffRole.onclick=\(\)=>changeView\('signin'\)/);
 assert.match(staff,/form.hidden=step!=='signin'\|\|!paired\|\|!enrolled/);
 assert.match(staff,/if\(next!=='signin'\)password.value='';/);
 assert.match(staff,/preview.onclick=[^\n]+changeView\('browse'\)/);
 assert.match(css,/\[data-fp-entry="pick"\] #fp-workspace-scroll/);
 assert.match(owner,/class="fp-entry-back" href="\/farukh-print\/staff\/" data-staff-return/);
});

test('Side rail uses crystal controls and puts categories into a dismissible dialog',async()=>{
 const [page,js,css]=await Promise.all([
  read('public/farukh-print/index.html'),read('public/farukh-print/print.js'),read('public/farukh-print/print-crystal.css')
 ]);
 const rail=page.match(/<aside class="fp-side-rail"[^>]*>([\s\S]*?)<\/aside>/)?.[1]||'';
 for(const id of ['pro-qr-open','catalog-filter-open','worker-fav-filter','worker-refresh','catalog-more-open'])assert.match(rail,new RegExp('id="'+id+'"'));
 assert.match(page,/<dialog id="catalog-filters"[\s\S]*?<nav id="catalog-categories"/);
 assert.match(page,/<dialog id="catalog-actions"[\s\S]*?id="worker-repeat"/);
 assert.match(css,/catalog-tools.svg/);
 assert.match(css,/#catalog-review-count:not\(\.is-review\)\{display:none\}/);
 assert.match(js,/data.state==='ready'&&data.connected===true/);
 assert.match(js,/void doPrint\(false\)/);
});
