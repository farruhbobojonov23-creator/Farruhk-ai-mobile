import {clean,validate,invoiceKey,units} from './journal-core.mjs?v=5';
export function readImport(s){
 if(typeof s!=='string'||s.length>160000)throw Error('Текст слишком большой.');
 let parsed;
 try{parsed=JSON.parse(s.trim().replace(/^\uFEFF/u,''));}catch{throw Error('Вставьте весь текст из файла накладных.');}
 if(parsed?.format!=='farruh-supply-review-v1'||!Array.isArray(parsed?.invoices)||parsed.invoices.length>30||!parsed.invoices.length)
  throw Error('Это не файл для «Саплая».');
 const seen=new Set();
 return parsed.invoices.map((a,i)=>{
  if(!Array.isArray(a?.rows)||!a.rows.length||a.rows.length>120)throw Error('Нет строк у накладной '+(i+1)+'.');
  const d={vendor:clean(a.vendor).slice(0,120),num:clean(a.num).slice(0,90),date:clean(a.date).slice(0,10),expected:clean(a.expected),
   rows:a.rows.map(t=>{
    if(!Array.isArray(t)||t.length!==4||!units.includes(t[2]))throw Error('Проверьте единицы в накладной '+(i+1)+'.');
    return {name:clean(t[0]).slice(0,180),qty:clean(t[1]),unit:t[2],sum:clean(t[3]),pack:'',review:false};
   })};
  const err=validate(d),id=invoiceKey(d);
  if(!d.expected||err||seen.has(id))throw Error('Накладная '+(i+1)+': '+(err||(!d.expected?'нет итога.':'повторяется в файле.')));
  seen.add(id);
  d.rows=d.rows.map(r=>({...r,review:true}));
  return d;
 });
}
