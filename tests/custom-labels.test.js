import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
test('custom label category is separate from approved food catalog',()=>{
 const html=source('public/farukh-print/index.html');
 assert.match(html,/id="choose-custom"/);
 assert.match(html,/id="custom-labels"/);
 assert.match(html,/value="58x40"/);
 assert.match(html,/value="30x20"/);
 assert.match(html,/accept="[^"]*\.pdf/);
 assert.match(html,/src="\.\/custom-labels\.js\?v=7"/);
 assert.match(html,/id="choose-prep"/);
 assert.match(html,/id="choose-ready"/);
});
test('user uploads are persisted in an independent binary IndexedDB store',()=>{
 const js=source('public/farukh-print/custom-labels.js');
 assert.match(js,/indexedDB\.open\(DB,1\)/);
 assert.match(js,/file\.arrayBuffer\(\)/);
 assert.match(js,/await saveLabel\(item\)/);
 assert.match(js,/image\/png/);
 assert.match(js,/image\/jpeg/);
 assert.match(js,/application\/pdf/);
 assert.doesNotMatch(js,/farukh-print:catalog:v1/);
});
test('203 dpi labels are contained without image clipping',()=>{
 const js=source('public/farukh-print/custom-labels.js');
 assert.match(js,/'58x40':\[464,320\]/);
 assert.match(js,/'30x20':\[240,160\]/);
 assert.match(js,/Math\.min\(out\.width\/footprintW,out\.height\/footprintH\)/);
 assert.match(js,/g\.rotate\(-Math\.PI\/2\)/);
});
test('Bluetooth transport uses the existing secured TSPL bridge and audit',()=>{
 const engine=source('public/farukh-print/print.js');
 const staff=source('public/farukh-print/print-staff.js');
 const api=source('print-staff-api.js');
 assert.match(engine,/requirePrintAccess\(\)/);
 assert.match(engine,/tspl\(customCanvas,customCopies/);
 assert.match(engine,/FARUKH_PRINT_CUSTOM_BRIDGE/);
 assert.match(engine,/for\(const id of \['home','catalog','manage','custom-labels'\]\)/);
 assert.match(staff,/async authorizeCustom\(job\)/);
 assert.match(api,/authorize-custom-print',protectDevice,requireStaff,safe/);
 assert.match(api,/productId:id/);
});
test('PDF rasterization uses locally bundled pdfjs before network fallback',()=>{
 const js=source('public/farukh-print/custom-labels.js');
 const server=source('server.js');
 assert.match(js,/\/farukh-print\/vendor\/pdfjs\.js/);
 assert.match(server,/app\.get\('\/farukh-print\/vendor\/pdfjs\.js'/);
});

test('A signed-in employee uses the shared owner library even if older device flags are absent',()=>{
 const js=source('public/farukh-print/custom-labels.js');
 assert.match(js,/window\.FARUKH_PRINT_STAFF_API\?\.loggedIn\?\.\(\)===true/);
 assert.match(js,/var shared=managed\(\);[\s\S]*?var labels=shared\?\(useCache&&hasVerifiedList\(\)\?remoteItems:await remoteList\(\)\):await allLabels\(\)/);
 assert.match(js,/\$\('custom-refresh'\)\.hidden=!managed\(\)/);
 assert.match(js,/Общая библиотека пуста/);
 assert.doesNotMatch(js,/Пока нет макетов\. Загрузи PDF/);
});

test('shared labels cache is separate, scoped and versioned; downloads are bounded',()=>{
 const js=source('public/farukh-print/custom-labels.js');
 assert.match(js,/farukh-print-shared-cache-v1/);
 assert.match(js,/crypto\.subtle\.digest\('SHA-256'/);
 assert.match(js,/await pending\.promise/);
 assert.match(js,/await cacheRead\(scope,meta,'original'\)/);
 assert.match(js,/await cacheRead\(scope,item,'thumbnail'\)/);
 assert.match(js,/remotePending\.has\(key\)/);
 assert.match(js,/thumbRunning<2/);
 assert.match(js,/versions\.get\(old\.id\)!==itemVersion\(old\)/);
 assert.match(js,/await bridge\(\)\?\.print\(output,copies/);
});
