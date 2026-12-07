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
 read('public/farukh-print/index.html'),read('public/farukh-print/print.js'),read('public/farukh-print/print-copper.css'),read('views/print-owner-shell.html')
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
