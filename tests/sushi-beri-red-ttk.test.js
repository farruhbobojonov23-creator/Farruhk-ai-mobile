import test from 'node:test';
import assert from 'node:assert/strict';
import {sushiBeriRedPdf,redCardData,isSushiBeri,redGridData} from '../recipe-sushi-beri-red.js';
import {recipeCategories,individualRecipeFields,resolveCategoryFields} from '../public/recipe-math.js';
const sample={name:'Филадельфия с мандарином',projectId:'sushi-beri',projectName:'Суши Бери',category:'Холодные роллы',cardNumber:'050',cardDate:'2026-12-02',status:'ready',pieces:8,netYieldGrams:325.5,ingredients:[{name:'Водоросли нори',grossGrams:.5,grams:.5},{name:'Сыр творожный',grossGrams:65,grams:65},{name:'Мандарин',grossGrams:50,grams:40},{name:'Форель слайсы',grossGrams:75,grams:60},{name:'Соус Юдзу',grossGrams:30,grams:30},{name:'Рис готовый',grossGrams:130,grams:130}]};
test('red TTK preserves quantities, computes loss, and respects project boundary',()=>{
 const data=redCardData(sample);
 assert.equal(data.ingredients.length,7);
 assert.equal(data.ingredients[3][4],'20');
 assert.equal(data.allergens.length,15);
 assert.ok(isSushiBeri(sample));assert.ok(!isSushiBeri({projectId:'more-sushi',projectName:'Море Суши'}));
 assert.ok(data.storage.some(row=>row.join(' ').includes('12 часов')));
});
test('all categories provide medium autofill; preserve manual changes',()=>{
 for(const category of recipeCategories){const data=individualRecipeFields({...sample,category});assert.ok(data.storage);assert.ok(data.forming);assert.ok(data.safety);assert.ok(data.scope)}
 const data=resolveCategoryFields({...sample,forming:'Ручная инструкция',customTemplate:true});assert.equal(data.forming,'Ручная инструкция');
 assert.ok(!individualRecipeFields({...sample,category:'Воки'}).storage.includes('+2…+6'));
});
test('red PDF emits exactly one A4 page for representative cold roll',async()=>{
 const doc=sushiBeriRedPdf(sample);
 assert.equal(doc.bufferedPageRange().count,1);
 assert.ok(Math.abs(doc.page.width-595.28)<1);assert.ok(Math.abs(doc.page.height-841.89)<1);
 const bytes=await new Promise((resolve,reject)=>{const chunks=[];doc.on('data',b=>chunks.push(b));doc.on('error',reject);doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.end()});
 assert.ok(bytes.length>1000);
});

test('representative one-page cards across all 11 categories',async()=>{
 for(const category of recipeCategories){
  const doc=sushiBeriRedPdf({...sample,category});
  assert.equal(doc.bufferedPageRange().count,1,category);
  assert.ok(doc.ttkLayoutScale>=.84,category);
  const bytes=await new Promise((resolve,reject)=>{const chunks=[];doc.on('data',b=>chunks.push(b));doc.on('error',reject);doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.end()});
  assert.ok(bytes.length>1000,category);
 }
});
test('oversized cards fail explicitly rather than deleting rows or creating a second page',()=>{
 assert.throws(()=>sushiBeriRedPdf({...sample,ingredients:Array.from({length:200},(_,i)=>({...sample.ingredients[0],name:'Ингредиент '+i}))}),{code:'TTK_A4_TOO_DENSE'});
});

test('RED GRID ELITE preserves source rows, shows waste before net and includes totals',()=>{
 const d=redCardData(sample),g=redGridData(d);
 assert.deepEqual(g.grid[0].slice(2),['Брутто, г','Отходы, %','Нетто, г']);
 assert.equal(g.grid.length,14);
 assert.deepEqual(g.grid[7],['7','','','','']);
 assert.equal(g.grid[3][3],'20');
 assert.equal(g.grid.at(-1)[1],'ИТОГО / ВЫХОД');
 assert.equal(g.process.length,3);
 assert.equal(g.safety.length,1);
 assert.equal(g.allergens.flat().filter(Boolean).length,15);
});

test('RED GRID ELITE reserves twelve ingredient slots and never truncates extra ingredients',()=>{
 for(const count of [5,10,12,13]){
  const ingredients=Array.from({length:count},(_,i)=>({name:'Компонент '+(i+1),grams:5,grossGrams:5}));
  const {grid}=redGridData(redCardData({...sample,ingredients,netYieldGrams:5*count}));
  assert.equal(grid.length,Math.max(12,count)+2);
  assert.equal(grid[count][1],'Компонент '+count);
  for(let i=count+1;i<=12;i++)assert.deepEqual(grid[i],[String(i),'','','','']);
  assert.equal(grid.at(-1)[1],'ИТОГО / ВЫХОД');
  assert.equal(grid.at(-1)[2],String(5*count));
 }
});
