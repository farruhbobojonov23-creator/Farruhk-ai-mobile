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
