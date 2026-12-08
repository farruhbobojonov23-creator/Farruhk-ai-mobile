import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=(p,format)=>readFile(new URL('../'+p,import.meta.url),format);
test('Owner dashboard and dock use five independent high-density transparent icons',async()=>{
 const css=await read('public/print-control-glass.css','utf8');
 for(const [key,asset] of [['summary','printer'],['catalog','catalog'],['staff','team'],['cloud','cloud'],['backup','backup']]){
  assert.ok(css.includes('data-crystal-art="'+key+'"]{--pg-icon:url(\'/farukh-print/crystal/owner/'+asset+'.webp'));
  const b=await read('public/farukh-print/crystal/owner/'+asset+'.webp');
  assert.equal(b.toString('ascii',0,4),'RIFF');
  assert.equal(b.toString('ascii',8,16),'WEBPVP8X');
  assert.equal(b[20]&16,16,'transparent margin flag');
  assert.equal(b.readUIntLE(24,3)+1,448);
  assert.equal(b.readUIntLE(27,3)+1,448);
 }
 assert.match(css,/background-image:var\(--pg-icon\);background-size:contain/);
 assert.match(css,/\.pg-dock \.pg-tab>\.pg-art\{\s*width:clamp\(33px,9\.2vw,39px\)/);
 for(const view of ['views/print-owner-shell.html','public/index.html'])
  assert.match(await read(view,'utf8'),/print-control-glass\.css\?v=9/);
});
