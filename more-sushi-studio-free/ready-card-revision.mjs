/* Guarded, reversible changes to ready-dish notes only. */
const allowed=new Set(['step0','step1','step2','step3','temp','life','sale','storage','transport','raw','scope','quality','safety','traces','organ0','organ1','organ2','organ3']);
const isMap=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const str=v=>typeof v==='string'&&v.length<=6000;
export function planReadyCardRevision(docs,input){
 if(!isMap(input)||input.format!=='mss-ready-card-notes-v1'||!Array.isArray(input.entries)||!input.entries.length||input.entries.length>250)throw Error('Некорректный файл правок готовых ТТК.');
 const patches=new Map(),byId=new Map(docs.map(d=>[d.id,d]));
 for(const row of input.entries){
  if(!isMap(row)||typeof row.id!=='string'||typeof row.code!=='string'||patches.has(row.id)||!isMap(row.before)||!isMap(row.after))throw Error('Некорректная карточка или повтор в файле правок.');
  const before=Object.keys(row.before),after=Object.keys(row.after);
  if(!before.length||before.length!==after.length||before.some(k=>!allowed.has(k)||!Object.hasOwn(row.after,k)||!str(row.before[k])||!str(row.after[k])))throw Error('Этот импорт меняет только технологию и текстовые сведения готовых блюд.');
  const doc=byId.get(row.id);
  if(!doc||doc.docType30==='pf'||String(doc.fields.code||'')!==row.code)throw Error('Не найдена готовая ТТК: '+row.code);
  const already=before.every(k=>String(doc.fields[k]??'')===row.after[k]);
  if(!already&&before.some(k=>String(doc.fields[k]??'')!==row.before[k]))throw Error('Карта '+row.code+' изменилась после сверки. Пакет не применён.');
  patches.set(row.id,{row,already});
 }
 let total=0;
 const next=docs.map(doc=>{
  const p=patches.get(doc.id);
  if(!p||p.already)return doc;
  ++total;
  const newDoc={...doc,fields:{...doc.fields,...p.row.after},readyProcedureRevision:1};
  if(['temp','life','storage','sale','transport'].some(k=>Object.hasOwn(p.row.after,k)&&p.row.before[k]!==p.row.after[k]))newDoc.storageConfirmed=false;
  if(doc.autoValues){
   newDoc.autoValues={...doc.autoValues};
   for(const k of Object.keys(p.row.after))delete newDoc.autoValues[k];
  }
  return newDoc;
 });
 return {docs:next,total};
}

const nori=name=>/(^|[^а-яё])нори([^а-яё]|$)/iu.test(String(name||''));
export function usesRollYield(kind,category,rows){
 return kind==='dish'&&(/^(?:Холодные роллы|Запеч[её]нные роллы|Темпура|Маки)$/iu.test(String(category||'').trim())||(!String(category||'').trim()&&rows.some(r=>nori(r.name))));
}
const unweighedFryOil=r=>/^масло рафинированное для фритюра$/iu.test(String(r.name||'').trim())&&!String(r.net??'').trim();
export function rollYield(rows){
 const used=rows.filter(r=>String(r.name||'').trim()&&!unweighedFryOil(r));
 if(!used.length||used.some(r=>!Number.isFinite(Number(r.net))||Number(r.net)<=0))return null;
 const result=Math.round((used.reduce((sum,r)=>sum+(nori(r.name)?0:Number(r.net)),0)-10)*100)/100;
 return result>0?result:null;
}
const oldOutputNotes=/(?:Целевой выход|Выход)\s+\d+(?:[.,]\d+)?\s*г(?:\s+целевой, не измерен)?(?:; разница \d+(?:[.,]\d+)? г \([^)]*\) расч[её]тная, до взвешивания)?\./giu;
export function planRollYieldRevision(docs){
 let total=0, scoped=0; const skipped=[];
 const next=docs.map(doc=>{
  if(!usesRollYield(doc.docType30,doc.fields.category,doc.rows))return doc;
  ++scoped;
  const value=rollYield(doc.rows);
  if(value===null){skipped.push(doc.fields.code);return doc}
  const f=doc.fields, yieldText=String(value), hasNori=doc.rows.some(r=>nori(r.name));
  const note='Норма обрезков — 10 г.'+(hasNori?' Нори указано в закладке; в выход не входит.':'')+(doc.rows.some(unweighedFryOil)?' Поглощение масла не взвешено.':'');
  if(f.yield===yieldText&&doc.autoYield27&&(f.quality||'').includes(note))return doc;
  const clean=v=>String(v||'').replace(oldOutputNotes,'').replace(/[ \t]{2,}/g,' ').trim();
  const quality=[clean(f.quality),note].filter(Boolean).join(' ');
  const step3=clean(f.step3);
  const qty=Number(f.qty),unit=qty>0?String(Math.round(value/qty*100)/100):'';
  ++total;
  const fields={...f,yield:yieldText,unit,step3,quality};
  const autoValues={...doc.autoValues};delete autoValues.yield;delete autoValues.unit;delete autoValues.step3;delete autoValues.quality;
  return {...doc,fields,autoValues,autoYield27:true,loss27:'0',nutritionPreliminary86:true};
 });
 return {docs:next,total,scoped,skipped};
}
