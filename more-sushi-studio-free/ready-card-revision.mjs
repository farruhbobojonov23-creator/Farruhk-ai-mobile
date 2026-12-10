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


// Ready-dish output standard: omit nori from weight only, deduct 10 g once, round to grams.
const clean=v=>String(v??'').trim();
const nori=name=>/^(?:(?:суш[её]ные |жареные )?(?:листы?|водоросли)\s+)?(?:нори|nori)(?:[^а-яёa-z]|$)/iu.test(clean(name));
const unweighedFryOil=r=>/^масло рафинированное для фритюра$/iu.test(clean(r.name))&&!clean(r.net);
const amount=v=>{const t=clean(v).replace(',','.');return /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(t)?Number(t):NaN};
export const usesReadyYield=kind=>kind==='dish';
export function readyYield(rows){
 const used=rows.filter(r=>!nori(r.name)&&!unweighedFryOil(r)&&(clean(r.name)||clean(r.net)||clean(r.gross)));
 if(!used.length)return null;
 let scaled=0;
 for(const r of used){
  const n=amount(r.net);if(!clean(r.name)||!(n>0)||!Number.isSafeInteger(Math.round(n*1e6)))return null;
  scaled+=Math.round(n*1e6);if(!Number.isSafeInteger(scaled))return null;
 }
 const result=Math.round((scaled-10e6)/1e6);
 return result>0?result:null;
}
const oldOutputNotes=/(?:Целевой выход|Выход)\s+\d+(?:[.,]\d+)?\s*г(?:\s+целевой, не измерен)?(?:; разница \d+(?:[.,]\d+)? г \([^)]*\) расч[её]тная, до взвешивания)?\./giu;
function withoutOldWeight(value){return clean(value).replace(oldOutputNotes,'').replace(/[ \t]{2,}/g,' ').trim()}
export function planReadyYieldRevision(docs){
 let total=0,scoped=0;const skipped=[];
 const next=docs.map(doc=>{
  if(doc.docType30==='pf'||doc.setBuilder202||doc.fields?.category==='Сеты'||(doc.readyManualYield205===true&&amount(doc.fields?.yield)>0))return doc;
  const f=doc.fields;
  if(!clean(f.title))return doc;
  ++scoped;
  const value=readyYield(doc.rows);
  if(value===null){skipped.push(f.code);return doc}
  const before=amount(f.yield),qty=amount(f.qty),yieldText=String(value),unit=qty>0?String(Math.round(value/qty*100)/100):'';
  if(f.yield===yieldText&&String(f.unit??'')===unit&&doc.autoYield27===true&&String(doc.loss27??'0')==='0')return doc;
  const fields={...f,yield:yieldText,unit},autoValues={...doc.autoValues};
  delete autoValues.yield;delete autoValues.unit;
  if(before!==value){
   for(const k of ['step3','quality'])if(f[k]!=null){
    const next=withoutOldWeight(f[k]);
    if(next!==clean(f[k])){fields[k]=next;delete autoValues[k]}
   }
  }
  const previous=doc.previousReadyYield??(doc.autoYield27!==true&&before>0?clean(f.yield):undefined);
  ++total;
  return {...doc,fields,autoValues,autoYield27:true,loss27:'0',nutritionPreliminary86:true,
   ...(previous?{previousReadyYield:previous}:{})};
 });
 return {docs:next,total,scoped,skipped};
}
