import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs/promises';
import {photos as sources} from '../public/farukh-print/catalog-photos.js';
const read=p=>fs.readFile(new URL('../public/farukh-print/'+p,import.meta.url));
test('Ready-card photos are exact, unique menu matches, not guesses or prep replacements',async()=>{
 const window={};
 vm.runInNewContext((await read('ready-menu-photos.js')).toString(),{window});
 const {find}=window.FarukhReadyMenuPhotos;
 assert.equal(sources.length,48);
 for(const {id,name,sourceId} of sources){
  assert.equal(find({id,name,kind:'ready'}),'/farukh-print/ready-menu-hq/v1/'+sourceId+'.webp');
  assert.equal(find({id,name,kind:'prep'}),'');
  assert.equal(find({id,name:'Другая позиция',kind:'ready'}),'');
  const bytes=await read('ready-menu-hq/v1/'+sourceId+'.webp');
  assert.equal(bytes.toString('ascii',0,4),'RIFF');
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
  assert.ok(bytes.includes(Buffer.from('ALPH')));
 }
 assert.ok(find({id:'local-new',name:'Ролл «Филадельфия»',kind:'ready'}).endsWith('/62137.webp'));
 assert.ok(find({id:'local-new',name:'Тигровая Премиум',kind:'ready'}).endsWith('/62140.webp'));
 assert.equal(find({kind:'ready',name:'Цезарь ролл'}),'');
});
test('Only prep cards retain on-device thumbnail masking; ready roll files load lazily',async()=>{
 const html=(await read('index.html')).toString(), js=(await read('print.js')).toString();
 assert.ok(html.indexOf('legacy/ready-menu-photos.js')<html.indexOf('legacy/print.js'));
 assert.match(js,/if\(p.kind==='prep'\)img.onload=\(\)=>showGridPhoto\(img\)/);
 assert.match(js,/const official=p.kind==='ready'&&\!\(original&&p.photoStyle==='manual'\)\?/);
 assert.match(js,/if\(official\)img.src=official;else img.src=displayed/);
 assert.match(js,/img.loading='lazy'/);
});
