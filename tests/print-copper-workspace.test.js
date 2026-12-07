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

test('Scroll workspace is above a separate four-section nav and all products share a category heading',async()=>{
 const [page,app,css,owner]=await Promise.all([
 read('public/farukh-print/index.html'),read('public/farukh-print/print.js'),read('public/farukh-print/print-crystal.css'),read('views/print-owner-shell.html')
 ]);
 assert.match(page,/<main id="fp-workspace-scroll">/);
 assert.match(page,/<\/main>\s*<nav id="print-mobile-nav"/);
 assert.match(page,/id="print-nav-custom"/);
 assert.match(app,/workspace\.scrollTop=0/);
 assert.match(app,/node\('small','copper-product-category',productGroup\(p\)\)/);
 assert.match(css,/#fp-workspace-scroll\{flex:1 1 0;min-height:0;overflow-y:auto/);
 assert.match(css,/\.print-mobile-nav\{position:static/);
 assert.match(owner,/<a href="\/farukh-print\/staff\/" data-staff-return>/);
});

test('Aurora Crystal replaces Copper on both roles and keeps the preview paper neutral',async()=>{
 const [staff,manager,login,css,icons]=await Promise.all([
  'public/farukh-print/index.html','views/print-owner-shell.html','print-owner-entry.js',
  'public/farukh-print/print-crystal.css','public/farukh-print/crystal/art.css'].map(read));
 for (const html of [staff,manager,login]){
  assert.match(html,/print-crystal\.css\?v=2/);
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
