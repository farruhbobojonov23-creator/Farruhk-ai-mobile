import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../public/farukh-print/premium-ready-label.js',import.meta.url),'utf8');
const vector=await readFile(new URL('../public/farukh-print/label-svg.js',import.meta.url),'utf8');
const epoch=Date.parse('2026-12-08T15:40:00+03:00');
const base={kind:'ready',labelStyle:'vintage-cloche-58x40',name:'Цезарь ролл',composition:'Рис, курица, омлет, пекинская капуста',allergens:'Яйцо, молоко',p:6.4,f:7.2,c:27.7,kcal:201.3,weight:330,tolerance:0,weightUnit:'г',hours:10,storage:'+2…+6 °C'};
function render(p=base,when=epoch,opts){
 const w={};const doc={createElement(){return{getContext(){return{font:'12px Arial',measureText(s){return{width:String(s).length*Number(/([\d.]+)px/.exec(this.font)?.[1]||12)*.54}}}}}}};
 new Function('window','document',vector)(w,doc);
 new Function('window',source)(w);
 const s=w.FarukhLabelSVG.surface(464,320);
 w.FarukhPremiumReady.draw(s.g,p,when,opts);
 return s.c.toSVG();
}
test('Vintage: data goes to its assigned zones and Moscow date rolls past midnight',()=>{
 const s=render();
 for(const val of ['ЦЕЗАРЬ РОЛЛ','Рис, курица, омлет, пекинская капуста','Яйцо, молоко','330 г','6,4','201,3','+2…+6 °C','10 ч','08.12.2026 15:40','09.12.2026 01:40'])assert.ok(s.includes(val),val);
 assert.match(s,/width="58mm" height="40mm"/);
 assert.doesNotMatch(s,/<image/);
 assert.match(s,/fill-rule="evenodd"/);
});
test('Vintage: preview can show blank form without inventing dates or values',()=>{
 const s=render({kind:'ready',labelStyle:base.labelStyle,name:'Ролл'},null,{preview:true});
 assert.match(s,/РОЛЛ/);assert.match(s,/ИЗГОТОВЛЕНО/);
 assert.doesNotMatch(s,/1970|12 ч|100 г</);
 assert.match(s,/АЛЛЕРГЕНЫ/);
 assert.throws(()=>render({...base,storage:''}),/Требуются/);
 assert.throws(()=>render({...base,kcal:null}),/Требуются/);
});
test('Vintage: long composition uses full width, overflow is explicit',()=>{
 const s=render({...base,composition:('Огурец, рис, сыр, курица, соус без добавок. ').repeat(6)});
 assert.match(s,/x="33" y="123"/);
 assert.throws(()=>render({...base,composition:'Очень длинный состав, '.repeat(30)}),/слишком длин|не помещаются/);
});
test('Earlier 58x40 template is still routed to the previous visual',()=>{
 const s=render({...base,labelStyle:'premium-ready-58x40'});
 assert.match(s,/ГОТОВАЯ ПРОДУКЦИЯ/);
 assert.doesNotMatch(s,/АЛЛЕРГЕНЫ/);
});

test('Photo reference: preserves engraving and dedicated date frame with actual product values',()=>{
 const p={...base,labelStyle:'vintage-cloche-reference-58x40'};
 const s=render(p);
 for(const v of ['ЦЕЗАРЬ РОЛЛ','330 г','Яйцо, молоко','КБЖУ НА 100 Г:','ХРАНЕНИЕ:','СРОК ГОДНОСТИ:','ДАТА И ВРЕМЯ','ИЗГОТОВЛЕНИЯ:','09.12.2026 01:40'])assert.ok(s.includes(v),v);
 assert.equal((s.match(/fill-rule="evenodd"/g)||[]).length,2);
 const blank=render({kind:'ready',labelStyle:p.labelStyle},null,{preview:true});
 assert.doesNotMatch(blank,/1970|330 г/);
 const classic=render({...p,labelStyle:'premium-ready-58x40'});
 assert.match(classic,/Аллергены:/);
 assert.match(classic.replace(/<[^>]+>/g,' ').replace(/\s+/g,' '),/Яйцо, молоко/);
});
