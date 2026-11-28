'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../supply-android/app/src/main/assets/invoice-parser.js');
const {parseText,parseWords}=globalThis.supplyFrontpadScan;
const sample=['Накладная','Наименование Кол-во Цена Сумма',
 '1 Продукт один 20 кг. 190.69 руб. 3813.72 руб.',
 '2 Другой продукт 30.044 кг. 1911.47 руб. 57428.2 руб.',
 '3 Третий продукт 2 шт. 216.7 руб. 433.4 руб.',
 'Итого 61675.33 руб.'].join('\n');
test('three Frontpad rows including per-line rounding and total',()=>{
 const r=parseText(sample);assert.equal(r.balanced,true);assert.equal(r.items.length,3);
 assert.deepEqual(r.items.map(x=>x.quantity),[20,30.044,2]);
});
test('misread digit corrected only as review suggestion backed by price and total',()=>{
 const r=parseText(sample.replace('30.044 кг','50.044 кг'));
 assert.equal(r.balanced,true);assert.equal(r.items[1].quantity,30.044);
 assert.equal(r.items[1].quantityCorrected,true);
});
test('one tampered sum refuses acceptance',()=>{
 const r=parseText(sample.replace('57428.2 руб.','51428.2 руб.'));
 assert.equal(r.balanced,false);
});
test('new assortment and quantities do not reuse fixed sample data',()=>{
 const r=parseText(['1 Непохожий продукт 5 шт. 12.34 руб. 61.70 руб.','Итого 61.70 руб.'].join('\n'));
 assert.equal(r.balanced,true);assert.equal(r.items[0].name,'Непохожий продукт');
});
test('synthetic word geometry must produce three rows and same invoice total',()=>{
 const poly=(x,y)=>[[x,y],[x+36,y],[x+36,y+16],[x,y+16]],w=(t,x,y)=>({text:t,poly:poly(x,y)});
 const words=[w('Наименование',64,410),w('Кол-во',281,410),w('Цена',380,410),w('Сумма',476,410)];
 [['Продукт один','20 кг.','190.69','3813.72'],['Другой продукт','30.044 кг.','1911.47','57428.2'],['Третий продукт','2 шт.','216.7','433.4']]
 .forEach((r,i)=>r.forEach((x,j)=>words.push(w(x,[64,280,380,475][j],440+i*24))));
 words.push(w('Итого',64,525),w('61675.33',475,525));
 const r=parseWords(words,{width:709,supplier:'Поставщик'});assert.equal(r.balanced,true);
 assert.equal(r.items.length,3);
});

test('Frontpad supplier number comes only from note',()=>{
 const raw=['Накладная','Номер 1377','От 26.11.2026 12:27:28','Филиал Полярные зори 43/1',
 'Поставщик Восток-Запад','Примечание 1000772820/2'].join('\n');
 const p=globalThis.supplyFrontpadScan.parseHeader(raw);
 assert.deepEqual(p,{number:'1000772820/2',frontpadNumber:'1377',date:'2026-11-26',pointId:'polyar'});
});
test('blank Frontpad note leaves supplier number empty',()=>{
 const p=globalThis.supplyFrontpadScan.parseHeader('Накладная № 1377\nНомер 1377\nПримечание\nПоставщик Восток-Запад');
 assert.equal(p.number,null);assert.equal(p.frontpadNumber,'1377');
});
test('note may be on the following line',()=>{
 const p=globalThis.supplyFrontpadScan.parseHeader('Номер 1377\nПримечание:\n A123/4\nФилиал Плазма');
 assert.equal(p.number,'A123/4');assert.equal(p.pointId,'plasma');
});
test('Frontpad unrelated orphan numbers cannot become document number',()=>{
 const raw='Накладная\nМайонез 20 кг 190.69 руб.\nВсего 61675.33';
 const p=globalThis.supplyFrontpadScan.parseHeader(raw);
 assert.equal(p.number,null);assert.equal(p.date,null);
});

test('Frontpad columns follow OCR header geometry on a shifted mobile screenshot',()=>{
 const w=(t,x,y)=>({text:t,score:.99,poly:[[x-14,y-7],[x+14,y-7],[x+14,y+7],[x-14,y+7]]});
 const words=[w('Наименование',30,200),w('Кол-во',420,200),w('Цена',665,200),w('Сумма',825,200)];
 [
  [['Сыр творожный',30],['5 кг.',420],['100.00',665],['500.00',825]],
  [['Кунжут белый',30],['2 кг.',420],['80.00',665],['160.00',825]],
  [['Нори 50 листов',30],['1 шт.',420],['50.00',665],['50.00',825]]
 ].forEach((row,i)=>row.forEach(([t,x])=>words.push(w(t,x,228+i*34))));
 words.push(w('Итого',30,339),w('710.00',825,339));
 const r=parseWords(words,{width:1000,supplier:'Шанхай-Торг'});
 assert.equal(r.headerVerified,true);assert.equal(r.balanced,true);assert.equal(r.items.length,3);
 assert.deepEqual(r.items.map(x=>x.quantity),[5,2,1]);
 assert.deepEqual(r.items.map(x=>x.price),[100,80,50]);
});
test('Frontpad rejects an incomplete row instead of shifting next product prices',()=>{
 const w=(t,x,y)=>({text:t,poly:[[x-12,y-6],[x+12,y-6],[x+12,y+6],[x-12,y+6]]});
 const words=[w('Наименование',50,100),w('Кол-во',330,100),w('Цена',520,100),w('Сумма',700,100)];
 [['Сыр', '2 кг.','120.00','240.00'],['Кунжут','1 кг.','50.00','50.00']].forEach((row,i)=>
  row.forEach((t,j)=>{if(!(i===0&&j===2))words.push(w(t,[50,330,520,700][j],125+i*30));}));
 words.push(w('Итого',50,200),w('290.00',700,200));
 const r=parseWords(words,{width:850,supplier:'Шанхай-Торг'});
 assert.equal(r.balanced,false);assert.equal(r.items.length,1);
 assert.ok(r.issues.some(s=>s.includes('Сыр')));
});
