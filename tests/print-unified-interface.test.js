import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const load=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const html=load('public/farukh-print/index.html');
const style=load('public/farukh-print/print-unified.css');
const logic=load('public/farukh-print/print-unified.js');
const oldPrinter=load('public/farukh-print/print.js');
const custom=load('public/farukh-print/custom-labels.js');

test('Unified premium print view applies to both product sizes and two owner templates',()=>{
 for(const id of ['worker-prep-tab','worker-ready-tab','custom-category-30','custom-category-58','fp-health-product','fp-health-custom','copies','custom-copies','custom-close-preview','fp-custom-backdrop']){
  assert.match(html,new RegExp('id="'+id+'"'));
 }
 assert.match(html,/print-unified\.css\?v=3/);
 assert.match(html,/print-unified\.js\?v=2/);
 assert.match(style,/#catalog \.printing-panel,#custom-labels \.custom-print-panel/);
 assert.match(style,/#custom-labels \.custom-template-card/);
 assert.match(style,/body\.worker-preview-open #catalog #print-now\{position:sticky/);
 assert.match(style,/body\.fp-custom-preview-open #custom-labels \.custom-print-panel/);
 assert.match(logic,/function openCustomSheet\(\)/);
 assert.match(logic,/function closeCustomSheet\(\)/);
 assert.match(style,/#custom-labels \.custom-print-panel #custom-print\{position:fixed/);
});

test('Both label sources use the same quantity control without changing 1–20 print contract',()=>{
 for(const id of ['copies','custom-copies']){
   assert.match(html,new RegExp('data-counter="'+id+'" data-step="-1"'));
   assert.match(html,new RegExp('data-counter="'+id+'" data-step="1"'));
   assert.match(html,new RegExp('id="'+id+'" type="number"[^>]*min="1" max="20"'));
 }
 assert.match(logic,/clampCounter\(\$\(button\.dataset\.counter\)/);
 assert.match(logic,/Math\.min\(upper,Math\.max\(lower/);
 assert.match(oldPrinter,/expected=\{ready:\[464,320\],prep:\[240,160\]\}/);
 assert.match(custom,/var sizes=\{'58x40':\[464,320\],'30x20':\[240,160\]\}/);
});

test('Printer indicator does not pretend that pairing means a successful print',()=>{
 assert.match(logic,/Задание передано/);
 assert.match(logic,/Проверь физический выход этикетки/);
 assert.match(logic,/Принтер найден среди сопряжённых/);
 assert.match(logic,/Соединение при печати ещё не проверено/);
 assert.match(logic,/requestBluetooth\('status'\)/);
 assert.match(html,/id="custom-check-printer"/);
 assert.match(logic,/if\(check&&!check\.disabled\)check\.click\(\)/);
 assert.doesNotMatch(logic,/sendNative\(/);
 assert.match(oldPrinter,/sendNative\(\{type:'status'\}\)/);
});

test('Bright compact print surfaces retain the same controls in both catalog and saved templates',()=>{
 assert.match(html,/class="fp-check-row" aria-label="Проверки перед печатью"/);
 assert.match(style,/#catalog \.fp-check-row,#custom-labels \.fp-custom-tools/);
 assert.match(style,/#catalog \.fp-health-icon,#custom-labels \.fp-health-icon/);
 assert.match(style,/#catalog \.fp-counter button,#custom-labels \.fp-counter button/);
 assert.match(style,/#catalog #print-now,#custom-labels #custom-print/);
 assert.match(style,/max-height:min\(87dvh,770px\)/);
});


test('Staff cleanup preserves diagnostics and removes duplicate visual controls',()=>{
 assert.match(html, /<details class="fp-diagnostics"><summary>Принтер и диагностика/);
 for(const id of ['check-printer','print-geometry-check','print-system','custom-select-printer','custom-check-printer'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(style,/body\.worker-managed #custom-labels \.custom-template-print\{display:none!important\}/);
 assert.match(style,/body\.worker-managed #custom-labels #custom-editor>\.custom-fields:first-child\{display:none!important\}/);
 assert.match(logic,/Нет ответа от Android/);
 assert.match(logic,/не отправляй повторно вслепую/);
 assert.match(custom,/key===renderedRemoteKey/);
 assert.match(custom,/selectionTicket/);
 assert.match(custom,/farukh-print-custom-selected/);
});
