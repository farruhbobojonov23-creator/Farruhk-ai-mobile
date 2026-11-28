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
test('misread digit is not silently changed and needs manual review',()=>{
 const r=parseText(sample.replace('30.044 кг','50.044 кг'));
 assert.equal(r.balanced,false);assert.equal(r.items[1].quantity,50.044);
 assert.equal(r.items[1].rowAmountMismatch,true);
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

test('Frontpad cropped final row, mixed OCR currency and clipped digit verified against footer',()=>{
 const sample="23.11.2026 22:12:10 Копировать\nФилиал Полярные зори 43/1\nПоставщик ООО Учебный\nПримечание 100/2\n+Добавить сырье\n+ Добавить товар\n№ Наименование Кол-во Цена Сумма\n1 Ананас консерв. 2.55 кг. 305.34 pу6. 778.62 руб. X\n2 Креветка без головы 14.4 Кг. 1060.8 ру6. 15275.5: ру6. X\n3 Картошка фри, кг 5 кг. 239.12 ру6. 1195.6 руб. X\n4 Васаби порционный 1344 шт. 5.95 ру6. 7996.8 рyб. X\n5 Имбирь порционный 1008 шт. 10.43 руб. 10513.44 руб. x\n6 Нори для Онигири 100 шт. 8.18 руб. 818.38 руб. X\n7 Лапша Удон 3 кг. 217.3 руб. 651.9 pу6. X\n8 Соус Унаги, л 7.2 л. 329.74 руб. 2374.16 ру6. X\n9 Соевый соус (порционный) 1344 шт. 8.45 py6. 11356.8 руб. X\n10 Соус Терияки, л 1.8 л. 314.01 ру6. 565.22 py6. X\n11 Шрирача 1.63 кг. 386.01 ру6. 629.2 py6. X\n12 Шарики рисовые том ям. 1 Кг. 1002.84 руб. 1002.84 руб. X\nУгорь 5 кг. 1444.5 py6. 7222.5 руб. X\nИтого 60380.98 руб.";
 const bad=sample.replace('1344 шт. 5.95','1544 шт. 595');
 const r=globalThis.supplyFrontpadScan.parseOCR(bad,[],{samePhotoTexts:[bad+'\n---\n'+sample]});
 assert.equal(r.balanced,true);assert.equal(r.items.length,13);assert.equal(r.printedTotal,60380.98);assert.equal(r.items[1].invoiceTotal,15275.52);assert.equal(r.items[1].amountInferred,true);assert.equal(r.items[12].name,'Угорь');assert.equal(r.items[3].quantity,1344);
 const wrong=parseText(sample.replace('60380.98','60381.98'));assert.equal(wrong.balanced,false);assert.ok(!wrong.items.some(x=>x.amountInferred));
});

test('Frontpad: missing decimal separators require unique complete footer reconciliation',()=>{
 const sample="Накладная\nНомер 1234\nФилиал Полярные зори 43/1\nПоставщик ООО Учебный\nПримечание X123\n№ Наименование Кол-во Цена Сумма\n1 Продукт А 12 кг. 118868 руб. 1426416 руб. X\n2 Продукт Б 20 кг. 1113.21 руб. 22264.2 руб. X\n3 Продукт В 18 шт. 89.62 руб. 1613.2 руб. X\n4 Продукт Г 2 кг. 712.26 руб. 1424.52 руб. X\n5 Продукт Д кубик 3,5*3,5, кг 2 кг. 440.57 руб. 88114 — руб. X\n6 Продукт Е 2 кг. 830.19 руб. 1660.38 руб. X\nИтого 42107.6 руб.";
 const r=globalThis.supplyFrontpadScan.parseOCR(sample,[],{});assert.equal(r.balanced,true);assert.equal(r.items.length,6);assert.equal(r.items[0].price,1188.68);assert.equal(r.items[4].invoiceTotal,881.14);assert.equal(r.items[0].decimalInferred,true);
 const partial=globalThis.supplyFrontpadScan.parseOCR(sample.replace("3 Продукт В 18 шт. 89.62 руб. 1613.2 руб. X\n",'').replace('1426416 руб.','14264.16 руб.'),[],{});assert.equal(partial.balanced,false);assert.equal(partial.items[0].price,null);assert.equal(partial.detectedRows,6);
});

// A price with an appended zero is not proof of a lost decimal point.
test('Frontpad: ambiguous integer price must not be repaired',()=>{
 const sample="Копировать\n25.11.2026 22:42:45\nФилиал Полярные зори 43/1\nПоставщик ООО Шанхай торг У\nПримечание Штп0150677\n+Добавить сырье\n+Добавить товар\n№ Наименование Кол-во Цена Сумма\n1 Сыр Творожный (ВЕДРО) 105 кг. 423.81 руб. 44500 руб. X\n2 Кунжут, кг 2 кг. 355 руб. 710 руб. X\n3 Водоросли Нори 20 шт. 800 руб. 16000 руб. X\n4 Палочки для суши 1200 шт. 0.84 руб. 1008 руб. X\n5 Краб 18 кг. 490 руб. 8820 руб. X\nИтого 71038 руб.";
 for(const value of ['3550','35500']){const r=globalThis.supplyFrontpadScan.parseOCR(sample.replace('355 руб.',value+' руб.'));assert.equal(r.balanced,false);assert.equal(r.items[1].price,null);}
});
