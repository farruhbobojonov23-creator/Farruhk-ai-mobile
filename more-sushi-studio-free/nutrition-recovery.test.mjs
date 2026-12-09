import test from 'node:test';
import assert from 'node:assert/strict';
import './nutrition-recovery.js';

const {missingFrom}=globalThis.MssNutritionRecovery;
const pf={id:'rice',docType30:'pf',fields:{yield:'400'},rows:[{name:'Рис',gross:'100',net:'100'},{name:'Вода',gross:'300',net:'300'}]};
const source={id:'roll',docType30:'dish',fields:{yield:'300',kcal:'159.39',p:'6.16',f:'5.34',c:'22.06'},rows:[{name:'Рис ПФ',gross:'125',net:'125',pfRef30:'rice/single'},{name:'Форель',gross:'40',net:'40'}]};
const saved=new Map([[pf.id,pf],[source.id,source]]);
const blank=()=>({...structuredClone(source),fields:{yield:'300',kcal:'',p:'',f:'',c:''}});
test('recover only missing values from exactly the same saved recipe, irrespective of row order or notation',()=>{
 const d=blank();d.rows.reverse();d.rows[0].name='ФОРЕЛЬ';d.fields.c='22.060';d.fields.yield='300,00';
 assert.deepEqual(missingFrom(d,source,saved,saved),{kcal:'159.39',p:'6.16',f:'5.34'});
});
test('refuse wrong card, changed yield, ingredient quantity, conflicting manual values, missing links or a changed semi-finished recipe',()=>{
 const d=blank();
 for(const edit of [x=>x.id='other',x=>x.fields.yield='320',x=>x.fields.p='5',x=>x.rows[1].net='41',x=>x.rows[0].pfRef30='another/single',x=>x.outputMode30='multi']){
  const changed=structuredClone(d);edit(changed);assert.equal(missingFrom(changed,source,saved,saved),null);
 }
 const another=structuredClone(pf);another.rows[0].net='90';assert.equal(missingFrom(d,source,new Map([[another.id,another]]),saved),null);
 assert.equal(missingFrom(d,source,new Map(),saved),null);
});
