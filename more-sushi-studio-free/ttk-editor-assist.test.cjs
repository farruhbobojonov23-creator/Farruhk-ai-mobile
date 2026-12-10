const {test}=require('node:test'),assert=require('node:assert/strict');
require('./ttk-editor-assist.js');const {textOptions,styleOf}=globalThis.TtkAssist205;
const c=(category,type='dish',isSet=false)=>({category,type,isSet,names:['Рис','Креветка']});
test('technology is short and category-aware for cold, baked, fried, sauces and sets',()=>{
 for(const [cat,re] of [['Холодные роллы',/Нарезать/],['Запечённые роллы',/Запечь/],['Темпура',/Обжарить/],['Соусы',/консистенции/],['Сеты',/сету|по каждой позиции/]]){
  const rules=textOptions('technology',c(cat));assert.ok(rules.length>1);assert.match(rules[0][1].step2,re);
 }
 assert.equal(styleOf('Заготовки','pf',false),'pf');
});
test('dispatch options are distinct and never autoapprove expiry or temperature',()=>{
 const opts=textOptions('storage',c('Сеты'));
 assert.deepEqual(opts.map(o=>o[0]),['Стандартный отпуск','Навынос','Самовывоз','Доставка']);
 for(const [,o] of opts)assert.ok(!('life' in o)&&!('temp' in o));
 assert.notEqual(opts[1][1].sale,opts[2][1].sale);
});
test('quality and organoleptic choices describe the actual category',()=>{
 assert.match(textOptions('quality',c('Сеты'))[0][1].quality,/комплектность/);
 assert.match(textOptions('sensory',c('Темпура'))[0][1].organ2,/хрустящая/);
 assert.match(textOptions('sensory',c('Суши'))[0][1].organ1,/Рис, Креветка/);
});
