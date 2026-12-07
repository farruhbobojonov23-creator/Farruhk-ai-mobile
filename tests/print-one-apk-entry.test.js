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
