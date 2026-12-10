import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planReadyCardRevision} from './ready-card-revision.mjs';
const dish={id:'d',docType30:'dish',fields:{code:'TTK-1',title:'ролл',sale:'до',kcal:'1'},rows:[{name:'рис',net:'100'}],allergens:['Рыба'],storageConfirmed:true,autoValues:{sale:'до',step0:'проверить'}};
const pf={id:'p',docType30:'pf',fields:{code:'TTK-2',title:'рис',sale:'до'}};
const patch=(entry={})=>({format:'mss-ready-card-notes-v1',entries:[{id:'d',code:'TTK-1',before:{sale:'до'},after:{sale:'после'},...entry}]});
test('Only requested notes change; reapply safely and keep the PF unchanged',()=>{
 const x=planReadyCardRevision([dish,pf],patch());assert.equal(x.total,1);
 assert.equal(x.docs[1],pf);const out=x.docs[0];
 assert.equal(out.fields.sale,'после');assert.equal(out.fields.kcal,'1');
 assert.equal(out.allergens,dish.allergens);assert.equal(out.rows,dish.rows);
 assert.equal(out.storageConfirmed,false);assert.equal(out.readyProcedureRevision,1);
 assert.deepEqual(out.autoValues,{step0:'проверить'});assert.equal(dish.fields.sale,'до');
 assert.equal(planReadyCardRevision(x.docs,patch()).total,0);
});
test('Conflicts are blocked; arbitrary keys and PF edits are denied',()=>{
 assert.throws(()=>planReadyCardRevision([dish,pf],patch({before:{sale:'несовпадение'}})),/изменилась/);
 assert.throws(()=>planReadyCardRevision([dish,pf],patch({before:{kcal:'1'},after:{kcal:'2'}})),/только технологию/);
 assert.throws(()=>planReadyCardRevision([dish,pf],patch({id:'p',code:'TTK-2'})),/Не найдена/);
 assert.throws(()=>planReadyCardRevision([dish,pf],patch({after:JSON.parse('{"__proto__":"value"}')})),/только технологию/);
});

import {planReadyYieldRevision, readyYield, usesReadyYield} from './ready-card-revision.mjs';
test('Roll output omits nori and subtracts a fixed 10 g without touching the recipe',()=>{
 const r={...dish,fields:{...dish.fields,category:'Холодные роллы',yield:'290',qty:'8',quality:'Закладка 296,5 г. Целевой выход 290 г; разница 6,5 г (2,19%) расчётная, до взвешивания.'},rows:[{name:'рис',net:'295'},{name:'Нори',net:'1.5'}]};
 const p=planReadyYieldRevision([r,pf]);
 assert.equal(p.total,1);assert.equal(p.docs[0].fields.yield,'285');assert.equal(p.docs[0].fields.unit,'35.63');assert.match(p.docs[0].fields.quality,/Закладка 296,5 г/);
 assert.doesNotMatch(p.docs[0].fields.quality,/290/);
 assert.equal(p.docs[0].rows,r.rows);assert.equal(p.docs[0].allergens,r.allergens);assert.equal(p.docs[1],pf);
 assert.equal(planReadyYieldRevision(p.docs).total,0);
});
test('Applies to all ready categories, rounds half up and never invents missing weights',()=>{
 const mass=[{name:'рис',net:'120'}];
 assert.equal(readyYield(mass),110);
 assert.equal(readyYield([...mass,{name:'Масло рафинированное для фритюра',net:''}]),110);
 assert.equal(readyYield([...mass,{name:'Масло рафинированное для фритюра',net:'6'}]),116);
 assert.equal(readyYield([...mass,{name:'сыр',net:''}]),null);
 assert.equal(readyYield([{name:'Рис',net:'130,50'},{name:'Nori',net:''},{name:'Лист нори',net:'3'}]),121);
 assert.equal(readyYield([{name:'Рис',net:'130.49'},{name:'Рис с нори',net:'2'}]),122);
 assert.equal(readyYield([{name:'Сыр',net:'10.49'}]),null);
 assert.equal(readyYield([{name:'',net:'25'}]),null);
 for(const category of ['Маки','Темпура','Холодные роллы','Запечённые роллы','Супы','Воки','Соусы','']){
  assert.ok(usesReadyYield('dish',category,mass));
  assert.equal(planReadyYieldRevision([{...dish,fields:{...dish.fields,category},rows:mass}]).docs[0].fields.yield,'110');
 }
 assert.equal(usesReadyYield('pf'),false);
});
test('Keeps previous manually entered weight and does not touch an incomplete card',()=>{
 const r={...dish,autoYield27:false,fields:{...dish.fields,yield:'112.5',qty:'1'},rows:[{name:'рис',net:'120'}]};
 const incomplete={...r,id:'other',fields:{...r.fields,code:'TTK-2'},rows:[{name:'сыр',net:''}]};
 const p=planReadyYieldRevision([r,incomplete,pf]);
 assert.deepEqual(p.skipped,['TTK-2']);assert.equal(p.total,1);assert.equal(p.docs[0].fields.yield,'110');
 assert.equal(p.docs[0].previousReadyYield,'112.5');assert.equal(p.docs[1],incomplete);assert.equal(p.docs[2],pf);
 assert.equal(p.docs[0].fields.kcal,r.fields.kcal);assert.equal(planReadyYieldRevision(p.docs).total,0);
});

test('bulk yield leaves manually weighed dishes and sets unchanged',()=>{
 const base={docType30:'dish',fields:{title:'Ролл',yield:'180',category:'Холодные роллы',qty:'8'},rows:[{name:'Рис',gross:200,net:200}]};
 const manual={...base,readyManualYield205:true};
 const set={...base,fields:{...base.fields,category:'Сеты'},setBuilder202:{version:1,lines:[]}};
 const result=planReadyYieldRevision([manual,set]);
 assert.equal(result.total,0);
 assert.deepEqual(result.docs,[manual,set]);
});
