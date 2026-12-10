/* Linked finished-dish snapshots. No implicit publication or source-card writes. */
(() => {
 'use strict';
 const keys=['kcal','p','f','c'],text=v=>String(v??'').trim();
 const n=v=>{const s=text(v).replace(',','.');if(!/^\d+(?:\.\d+)?$/.test(s))return null;const x=Number(s);return Number.isFinite(x)&&x<=1000000?x:null};
 const round=v=>Math.round((v+Number.EPSILON)*1000)/1000;
 const qty=v=>{const a=n(v);return Number.isInteger(a)&&a>0&&a<=9999?a:null};
 const complete=values=>keys.every(k=>n(values?.[k])!==null);
 function source(doc,fallback){
  if(doc?.docType30==='pf'||doc?.setBuilder202||doc?.fields?.category==='Сеты')return null;
  const f=doc?.fields,basePieces=qty(f?.qty),baseWeight=n(f?.yield);
  if(!doc?.id||!text(f?.title)||!basePieces||!baseWeight)return null;
  const nutrition=Object.fromEntries(keys.map(k=>[k,n(f[k])]));
  const calculated=!complete(nutrition)&&complete(fallback)&&keys.every(k=>nutrition[k]===null||Math.abs(nutrition[k]-n(fallback[k]))<=0.01);
  return {id:doc.id,name:text(f.title),code:text(f.code),basePieces,baseWeight,
   nutrition:calculated?Object.fromEntries(keys.map(k=>[k,n(fallback[k])])):nutrition,
   allergens:[...new Set((Array.isArray(doc.allergens)?doc.allergens:[]).map(text).filter(Boolean))],
   trace:text(f.traces).match(/(?:^|\n)\s*(?:Может содержать следы|Заявленные следы)\s*:\s*([^\n]+)/iu)?.[1]?.trim()||'',
   checked:doc.allergyReviewed28===true,preliminary:calculated||doc.nutritionPreliminary86===true};
 }
 // Only repair gaps: complete snapshots stay fixed and links are matched by ID, not name.
 function recover(snapshot,current){
  if(!snapshot||!current||snapshot.id!==current.id||complete(snapshot.nutrition)||!complete(current.nutrition)||
    snapshot.basePieces!==current.basePieces||snapshot.baseWeight!==current.baseWeight||
    keys.some(k=>n(snapshot.nutrition?.[k])!==null&&Math.abs(n(snapshot.nutrition[k])-n(current.nutrition[k]))>0.01))return snapshot;
  return {...snapshot,nutrition:{...current.nutrition},preliminary:snapshot.preliminary||current.preliminary};
 }
 const add=s=>({source:s,pieces:s.basePieces,gross:s.baseWeight,net:s.baseWeight});
 function resize(row,value){
  const next=qty(value),old=qty(row.pieces);if(!next)return;
  for(const k of ['gross','net']){const mass=n(row[k]);if(mass!==null)row[k]=round(old?mass*next/old:row.source.baseWeight*next/row.source.basePieces);}
  row.pieces=next;
 }
 const units=row=>{const size=qty(row.source.basePieces), pieces=qty(row.pieces);if(!size||!pieces)return '—';
  const whole=Math.floor(pieces/size),rest=pieces%size;return [whole?whole+' порц. по '+size+' шт.':'',rest?rest+' шт. из порции':''].filter(Boolean).join(' + ');};
 function calculate(rows,final={}){
  const valid=rows.length>0&&rows.every(r=>qty(r.pieces)&&n(r.gross)>0&&n(r.net)>0&&n(r.net)<=n(r.gross));
  const sum=f=>round(rows.reduce((a,r)=>a+f(r),0));
  const result={valid,gross:valid?sum(r=>n(r.gross)):null,net:valid?sum(r=>n(r.net)):null,
   pieces:valid?sum(r=>qty(r.pieces)):null,
   allergens:[...new Set(rows.flatMap(r=>r.source.allergens||[]))],
   traces:[...new Set(rows.map(r=>r.source.trace).filter(Boolean))],
   unreviewed:rows.filter(r=>r.source.checked!==true).map(r=>r.source.name),
   incomplete:rows.filter(r=>!complete(r.source.nutrition)).map(r=>r.source.name),
   preliminary:rows.some(r=>r.source.preliminary===true)};
  result.output=valid?(n(final.output)>0?n(final.output):result.net):null;
  result.count=valid?(qty(final.count)||result.pieces):null;
  if(valid&&!result.incomplete.length){
   const sums=Object.fromEntries(keys.map(k=>[k,rows.reduce((a,r)=>a+n(r.source.nutrition[k])*n(r.net)/100,0)]));
   result.per100=Object.fromEntries(keys.map(k=>[k,sums[k]*100/result.output]));
   result.whole=Object.fromEntries(keys.map(k=>[k,round(sums[k])]));
  }
  return result;
 }
 function normalized(v){
  if(!v||v.version!==1||!Array.isArray(v.lines))return null;
  const lines=v.lines.filter(r=>r?.source?.id&&text(r.source.name)&&qty(r.source.basePieces)&&n(r.source.baseWeight)>0);
  return {version:1,lines:JSON.parse(JSON.stringify(lines)),autoStage:text(v.autoStage),final:{output:n(v.final?.output)||null,count:qty(v.final?.count)}};
 }
 const api=Object.freeze({keys,n,qty,complete,source,recover,add,resize,units,calculate,normalized});
 globalThis.moreSushiSetCore202=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
})();
