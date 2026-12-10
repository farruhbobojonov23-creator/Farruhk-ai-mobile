const {test}=require('node:test'),a=require('node:assert/strict');require('./set-builder-core.js');const C=globalThis.moreSushiSetCore202;
function dish(id,qty,yield_,kcal,allergens){return {id,docType30:'dish',fields:{title:id,qty,yield:yield_,kcal,p:10,f:2,c:20},allergens,allergyReviewed28:true}}
test('mixed 8/6 portions total 14 pieces and net weighted nutrition',()=>{
 const x=C.add(C.source(dish('Креветка',8,296.5,200,['Ракообразные','Молоко']))),y=C.add(C.source(dish('Маки',6,121.5,150,['Молоко'])));
 let t=C.calculate([x,y]);a.equal(t.pieces,14);a.equal(t.net,418);a.equal(t.whole.kcal,775.25);a.deepEqual(t.allergens,['Ракообразные','Молоко']);
 C.resize(y,2);a.equal(y.net,40.5);a.equal(C.calculate([x,y]).pieces,10);
 y.gross=50;y.net=45;t=C.calculate([x,y]);a.equal(t.gross,346.5);a.equal(t.net,341.5);a.equal(t.whole.kcal,660.5);
 C.resize(x,16);a.equal(x.net,593);a.equal(C.units(x),'2 порц. по 8 шт.');y.net=51;a.equal(C.calculate([x,y]).valid,false)
});
test('no partial nutrition calculation; no nesting; snapshots preserve previous approved set contents',()=>{
 const src=dish('Назначение',2,60,'',['Рыба']), x=C.add(C.source(src));src.fields.yield=120;src.allergens.push('Яйцо');
 a.equal(C.calculate([x]).net,60);a.equal(C.calculate([x]).per100,undefined);a.deepEqual(C.calculate([x]).allergens,['Рыба']);
 a.equal(C.source({...src,docType30:'pf'}),null);a.equal(C.source({...src,setBuilder202:{version:1}}),null);
});
test('a manual output and count persist independently from recipe; nutrients per 100 g use final output',()=>{
 const rows=[C.add(C.source(dish('Ролл',8,296.5,200,['Рыба'])))];
 const state=C.normalized({version:1,lines:rows,final:{output:250,count:6}});
 const t=C.calculate(state.lines,state.final);
 a.equal(t.net,296.5);a.equal(t.pieces,8);
 a.equal(t.output,250);a.equal(t.count,6);
 a.equal(t.whole.kcal,593);a.equal(t.per100.kcal,237.2);
 a.equal(C.calculate(rows,{output:-1,count:2.5}).output,296.5);
 a.equal(C.calculate(rows,{output:-1,count:2.5}).count,8);
 a.equal(C.calculate(rows,C.normalized({version:1,lines:rows}).final).output,296.5);
});
test('fills an incomplete linked snapshot without mutating its recipe or replacing complete values',()=>{
 const d=dish('Ролл',8,320,'',['Рыба']);
 const old=C.source(d), current=C.source(d,{kcal:200,p:10,f:2,c:20});
 const fixed=C.recover(old,current);
 a.equal(fixed.nutrition.kcal,200);a.equal(old.nutrition.kcal,null);
 a.equal(C.calculate([C.add(fixed)],{output:300}).per100.kcal,64000/300);
 a.equal(C.recover(fixed,{...current,nutrition:{...current.nutrition,kcal:230}}),fixed);
 a.equal(C.recover(old,{...current,baseWeight:300}),old);
 a.equal(C.recover(old,{...current,id:'другой'}),old);
 a.equal(C.recover(old,{...current,nutrition:{...current.nutrition,kcal:''}}),old);
});
