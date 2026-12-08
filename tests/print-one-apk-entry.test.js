import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=(file)=>readFile(new URL('../'+file,import.meta.url),'utf8');
test('Paired Print home links to protected owner entry within the installed APK origin',async()=>{
 const [html, android, staff, server, owner]=await Promise.all([
  read('public/farukh-print/index.html'),
  read('android/print/src/main/java/ai/farukh/print/MainActivity.java'),
  read('public/farukh-print/print-staff.js'),
  read('server.js'),read('print-owner-entry.js'),
 ]);
 const host=android.match(/String HOST = "([^"]+)"/)[1];
 const home=html.match(/<section id="home" class="screen">([\s\S]+?)<section id="custom-labels"/)[1];
 const entry=home.match(/<a id="staff-owner-entry" href="([^"]+)" referrerpolicy="no-referrer">([^\n]+)<\/a>/);
 assert.ok(entry,'Managed home has a normal link, not an employee form action');
 const url=new URL(entry[1]);
 assert.equal(url.origin,'https://'+host);
 assert.equal(url.pathname,'/farukh-print/owner/');
 assert.match(entry[2],/Вход владельца/);
 assert.match(android,/if \(isOurUrl\(url\)\) return false/);
 assert.match(html,/body\.worker-managed #staff-owner-entry/);
 assert.match(staff,/el\('form','staff-login-form'\)/);
 assert.match(server,/const employee=html\.replace\('<head>'/);
 assert.match(owner,/if\(!verify\(req\)\)return res\.status\(401\)/);
});

test('Only owner and Sushi Beri employee entries remain; guest preview stays read-only',async()=>{
 const [html,staff,glass,server]=await Promise.all([
  'public/farukh-print/index.html','public/farukh-print/print-staff.js','public/print-control-glass.js','server.js'
 ].map(read));
 for(const surface of [html,staff,glass])assert.doesNotMatch(surface,/farukh-print\/companies|Вход для другой компании|fp-company-(?:settings-link|login)/);
 assert.match(staff,/aria-label','Сотрудник Суши Бери'/);
 assert.match(staff,/aria-label','Владелец · Управление FARUKH PRINT'/);
 assert.match(staff,/roles\.append\(staffRole,ownerRole\)/);
 assert.match(staff,/roles,preview,/);
 assert.match(staff,/Без печати до входа/);
 assert.match(staff,/await call\('\/login'/);
 assert.match(staff,/if\(!device\)throw Error/);
 assert.match(server,/installRetiredPrintCompanies\(app\)/);
 assert.doesNotMatch(server,/installPrintCompanies\(app/);
});

test('Initial app HTML cannot paint catalog or controls before deferred role selection',async()=>{
 const [html,staff]=await Promise.all([read('public/farukh-print/index.html'),read('public/farukh-print/print-staff.js')]);
 assert.match(html,/<div class="app" data-fp-screen="home" data-fp-entry="boot">\s*<section id="fp-startup"/);
 assert.match(html,/\.app\[data-fp-entry="boot"\]>:not\(#fp-startup\)\{display:none!important\}/);
 assert.match(html,/#fp-startup\{display:none!important\}/);
 assert.ok(html.indexOf('id="fp-first-paint"')<html.indexOf('rel="stylesheet"'));
 assert.match(staff,/const step=staff\?'active':view;\s*root\.dataset\.fpEntry=step/);
 assert.match(staff,/let view='pick';/);
});

test('Restoring a saved employee session keeps the pre-paint curtain until access is resolved',async()=>{
 const [html,staff]=await Promise.all([read('public/farukh-print/index.html'),read('public/farukh-print/print-staff.js')]);
 assert.match(html,/id="fp-startup-message"/);
 assert.match(staff,/if\(paired&&session&&deviceToken\(\)\)view='boot'/);
 assert.doesNotMatch(staff,/if\(session&&deviceToken\(\)\)view='browse'/);
 assert.match(staff,/Promise\.race\(\[call\('\/session'/);
 assert.match(staff,/if\(e.apiError&&\(e.status===401\|\|e.status===403\)\)[\s\S]{0,170}view='signin'/);
 assert.match(staff,/const firstFailure=view==='boot';\s*view='restore';/);
 assert.match(staff,/retry.onclick=\(\)=>void recheck\(\)/);
});


test('Company sign-in shows immediate feedback and does not wait for unrelated team data',async()=>{
 const [ui,view]=await Promise.all([read('public/farukh-print/companies/pilot.js'),read('views/print-companies.html')]);
 assert.match(view,/companies\/pilot\.js\?v=10/);
 assert.match(ui,/b\.textContent=caption==='Войти'\?'Входим…'/);
 assert.match(ui,/adopt\(logged,TEST_SCOPE\);await render\(\{verified:true\}\)/);
 assert.match(ui,/if\(direct\)entryForm\('staff'\);[\s\S]{0,170}void api\('\/api\/session/);
 assert.match(ui,/if\(tab==='staff'\)\{\s*const team=await api\(where\(currentScope,'members'\)\)/);
 assert.match(ui,/else\{\s*const data=await api\(where\(currentScope,'labels'\)\)/);
});
