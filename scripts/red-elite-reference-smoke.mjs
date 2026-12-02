import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {mountRedElitePage} from '../public/ttk-red-elite-page.js';
import {RED_ELITE_FIELDS,mountRedFields,redFieldId} from '../public/ttk-red-elite-fields.js';
import {cleanState} from '../assistant-store.js';
const inputs=['card-number','card-date','recipe-name','card-approver','card-yield','card-chef','card-kcal','card-protein','card-fat','card-carbs'];
const areas=['card-scope','card-raw','card-prep','technology','card-serving','card-storage','card-appearance','card-taste','card-safety'];
const dom=new JSDOM('<form id="editor"><div class="ttk-paper"></div><div id="ingredients"></div><button id="addingredient" type="button">+</button><button id="sheet-download" type="button">PDF</button><input type="checkbox" id="nutrition-auto">'+inputs.map(id=>'<input id="'+id+'">').join('')+areas.map(id=>'<textarea id="'+id+'"></textarea>').join('')+['recipe-project','recipe-category','recipe-status','card-pieces'].map(id=>'<select id="'+id+'"><option value="1">Тест</option></select>').join('')+'</form>',{url:'https://example.test'});
for(const k of ['window','document','Node','Event','Option'])globalThis[k]=k==='window'?dom.window:k==='document'?dom.window.document:dom.window[k];
const editor=document.querySelector('#editor');
mountRedFields(editor);
for(const key of Object.keys(RED_ELITE_FIELDS))assert.ok(document.getElementById(redFieldId(key)),key);
const add=()=>{const row=document.createElement('div');row.className='ingredient';row.innerHTML='<input data-key="name"><input data-key="grossGrams"><input data-key="grams"><input data-key="lossPercent" value="0"><button type="button">remove</button>';row.querySelector('button').onclick=()=>row.remove();document.getElementById('ingredients').append(row)};
document.getElementById('addingredient').onclick=add;add();
const live=mountRedElitePage(editor);editor.append(live.shell);
assert.deepEqual([...live.page.querySelectorAll('[data-re-section]')].map(n=>n.dataset.reSection),['1','2','3','4','5','6','7','8','9']);
assert.equal(live.page.querySelector('.re-formula-table tbody').rows.length,12);
assert.equal(live.page.querySelector('[data-re-section="4"] tbody').rows.length,6);
assert.equal(live.page.querySelector('[data-re-section="9"] tbody').rows.length,3);
const control=live.page.querySelector('[data-source="recipe-name"]');control.value='Ролл';control.dispatchEvent(new Event('input',{bubbles:true}));assert.equal(document.getElementById('recipe-name').value,'Ролл');
const equipment=live.page.querySelector('[data-source="red-field-equipment"]');equipment.value='Весы';equipment.dispatchEvent(new Event('input',{bubbles:true}));assert.equal(document.getElementById('red-field-equipment').value,'Весы');
const clean=cleanState({recipes:[{id:'test',name:'Ролл',equipment:'Весы',controlParameters:'Масса',processStep4:'Проверка'}]}).recipes[0];assert.equal(clean.equipment,'Весы');assert.equal(clean.controlParameters,'Масса');assert.equal(clean.processStep4,'Проверка');
live.page.querySelector('.re-empty-row').click();assert.equal(document.querySelectorAll('#ingredients .ingredient').length,2);assert.equal(live.page.querySelector('.re-formula-table tbody').rows.length,12);
console.log('RED ELITE reference DOM: 9 sections, 12 ingredient slots, 6 operations, 3 equipment rows, canonical fields preserved.');
dom.window.close();

import express from 'express';
import {createHash} from 'node:crypto';
import {installRecipePdfApi} from '../recipe-pdf.js';
import {installRecipeExportApi} from '../recipe-export-api.js';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const testRecipe={id:'red-elite-qa-v3',name:'ТЕСТ — Филадельфия',category:'Холодные роллы',projectId:'sushi-beri',status:'ready',customTemplate:true,cardNumber:'QA-001',cardDate:'2026-12-02',netYieldGrams:250,pieces:8,scope:'Тестовая карта',rawRequirements:'Проверка качества',preparation:'Подготовка',forming:'Сборка',serving:'Нарезка',storage:'Срок подтвердить',appearance:'Ровная форма',taste:'По рецептуре',safety:'Проверка',equipment:'Весы',controlParameters:'Масса',ingredients:[{name:'Рис',grams:120,grossGrams:120},{name:'Форель',grams:60,grossGrams:60},{name:'Сыр творожный',grams:70,grossGrams:70}],nutritionMode:'manual',nutrition:{kcal:180,protein:8,fat:7,carbs:20}};
const app=express();app.use(express.json({limit:'20mb'}));
installRecipePdfApi(app,{store:{state:async()=>({recipes:[]})}});
let delivered=null;
installRecipeExportApi(app,{request:async(url,opts)=>{
 const packet=JSON.parse(opts.body);
 if(packet.action==='check')return {ok:true,json:async()=>({receiverVersion:'sushi-beri-red-grid-2'})};
 delivered=Buffer.from(packet.pdfBase64,'base64');assert.equal(packet.pdfPageCount,1);
 return {ok:true,json:async()=>({ok:true,recipeId:packet.recipe.id,digest:packet.digest,documentUrl:'https://docs.google.com/document/d/testdocument123/edit',pdfUrl:'https://drive.google.com/file/d/testpdffile123/view'})};
}});
const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
const base='http://127.0.0.1:'+server.address().port;
const post=(path,data)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
try{
 const local=await post('/api/recipes/pdf',{recipe:testRecipe});assert.equal(local.status,200);
 const bytes=Buffer.from(await local.arrayBuffer());assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
 const google=await post('/api/recipes/google-sync',{endpoint:'https://script.google.com/macros/s/TEST_RECEIVER_1234567890/exec',key:'TEST_ONLY_NOT_REAL_SECRET_1234',action:'sync',digest:'a'.repeat(64),projectId:'sushi-beri',projectName:'Суши Бери',recipe:testRecipe});assert.equal(google.status,200,await google.clone().text());
 assert.equal((await google.json()).pdfReady,true);
 assert.ok(delivered);assert.equal(hash(delivered),hash(bytes),'PDF bytes differ between download and Google payload');
 console.log('PASS: actual Express PDF and Google sync routes produced identical SHA-256 '+hash(bytes)+' ('+bytes.length+' bytes); simulated receiver, no Google production write.');
}finally{await new Promise(r=>server.close(r))}

process.exit(0);
