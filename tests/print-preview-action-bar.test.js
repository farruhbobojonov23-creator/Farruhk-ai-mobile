import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');

test('Product and custom preview keep their count and print action outside the scrolling content',async()=>{
 const html=await read('public/farukh-print/index.html');
 const product=html.slice(html.indexOf('<div class="printing-panel"'),html.indexOf('<div id="worker-preview-backdrop"'));
 const custom=html.slice(html.indexOf('<div class="custom-card custom-print-panel"'),html.indexOf('<div id="fp-custom-backdrop"'));
 for(const [text,qty,action,sheet] of [[product,'copies','print-now','preview-wrap'],[custom,'custom-copies','custom-print','custom-preview-box']]){
  const body=text.indexOf('class="fp-preview-body"'),footer=text.indexOf('class="fp-preview-footer"');
  assert(body>=0&&footer>body);
  assert.match(text.slice(body,footer),new RegExp(sheet));
  assert.match(text.slice(body,footer),/<details class="fp-diagnostics">/);
  assert.doesNotMatch(text.slice(body,footer),new RegExp('id="'+action+'"'));
  assert.match(text.slice(footer),new RegExp('class="fp-output-bar"[\\s\\S]*id="'+qty+'"[\\s\\S]*id="'+action+'"'));
  assert.match(text,new RegExp('id="'+qty+'" type="number"[^>]*min="1"[^>]*max="20"'));
  for(const id of [qty,action])assert.equal(html.split('id="'+id+'"').length,2);
 }
 const css=await read('public/farukh-print/print-crystal.css');
 assert.match(css,/\.fp-preview-body\{[^}]*overflow:auto/);
 assert.match(css,/\.fp-preview-footer\{flex:none/);
 assert.match(css,/\.fp-template-fields\{display:none!important\}/);
});

test('Rendering a valid label re-evaluates the existing auth and preview controls',async()=>{
 const app=await read('public/farukh-print/print.js');
 assert.match(app,/previewError='';\$\('no-preview'\)\.textContent=[^;]+;[\s\S]{0,135}updatePrintAccessUI\(\);/);
 assert.match(app,/\['print-now',!allowed\|\|!p\|\|!!previewError\|\|busy\]/);
});
