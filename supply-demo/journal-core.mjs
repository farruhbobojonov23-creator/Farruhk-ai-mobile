import {packUnits,packaged,inferPack} from './pack-units.mjs?v=3';
export const clean=(v)=>String(v??'').trim();
export const key=(v)=>clean(v).normalize('NFKC').toLowerCase().replaceAll('ё','е').replace(/\s+/g,' ');
export const number=(v)=>{
 let s=clean(v).replace(/[\s\u00a0\u202f]+/gu,'');
 if(/^\d{1,3}(?:,\d{3})+\.\d+$/u.test(s))s=s.replaceAll(',','');
 else if(/^\d{1,3}(?:\.\d{3})+,\d+$/u.test(s))s=s.replaceAll('.','').replace(',','.');
 else s=s.replace(',','.');
 return /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(s)&&Number.isFinite(+s)?+s:NaN;
};
export const units=['кг','л','шт','уп'];
export const money=(v)=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:2,minimumFractionDigits:0}).format(v);
export const fmt=(v)=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:3}).format(v);
export const localDate=(d=new Date())=>[d.getFullYear(),d.getMonth()+1,d.getDate()].map((x,i)=>String(x).padStart(i?2:4,'0')).join('-');
export const dateLabel=(v)=>/^\d{4}-\d{2}-\d{2}$/.test(v)?v.split('-').reverse().join('.'):v;
export const invoiceKey=(d)=>JSON.stringify([key(d.vendor),key(d.num),d.date]);
export const itemKey=(r)=>r.productKey||JSON.stringify([key(r.name),r.base]);
export const emptyRow=()=>({name:'',qty:'',unit:'кг',pack:'',packUnit:'',packManual:false,sum:'',review:false});
export function rowData(r){
 const qty=number(r.qty),sum=Math.round(number(r.sum)*100)/100;
 const inferred=packaged(r.unit)&&(r.packUnit==null||r.packManual===false&&!r.packUnit)&&!clean(r.pack)?inferPack(r.name):null;
 const pack=inferred?.size??number(r.pack), chosen=inferred?.unit??(r.packUnit || (r.packUnit==null&&r.unit==='уп'?'кг':''));
 const hasPack=packaged(r.unit)&&pack>0&&packUnits.includes(chosen);
 const base=hasPack?chosen:r.unit, converted=hasPack?qty*pack:qty;
 return {name:clean(r.name),qty,unit:r.unit,pack:hasPack?pack:null,packUnit:hasPack?chosen:null,sum,converted,base,price:sum/converted,invoicePrice:sum/qty};
}
function validIso(s){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s}
export function validate(d){
 if(!clean(d.vendor)||!clean(d.num)||!validIso(d.date))return 'Укажите поставщика, номер и дату накладной.';
 if(!d.rows.length)return 'Добавьте хотя бы одну позицию.';
 for(const [i,r] of d.rows.entries()){
  const n=rowData(r);
  if(!n.name||!(n.qty>0)||!(n.sum>=0)||!units.includes(r.unit)||(packaged(r.unit)&&((clean(r.pack)||r.packUnit)&&(!(n.pack>0)||(['шт','лист','пар'].includes(n.packUnit)&&!Number.isInteger(n.pack))))))
   return 'Позиция '+(i+1)+': проверьте название, количество, единицу и сумму.';
  if(r.review)return 'Сверьте позицию '+(i+1)+' с накладной и отметьте её проверенной.';
 }
 if(clean(d.expected)){
  const target=number(d.expected);
  if(!Number.isFinite(target))return 'Проверьте сумму по накладной.';
  const amount=d.rows.reduce((v,r)=>v+rowData(r).sum,0);
  if(Math.abs(amount-target)>.02)return 'Сумма строк '+money(amount)+' не сходится с накладной '+money(target)+'.';
 }
 return '';
}
const n='(?:\\d{1,3}(?:[ \u00a0\u202f]\\d{3})+|\\d+)(?:[.,]\\d+)?';
const patterns=[
 new RegExp('^(.+?)\\s+('+n+')\\s*(кг|л|шт\\.?|уп\\.?)\\s+('+n+')\\s+('+n+')\\s*$','iu'),
 new RegExp('^(.+?)\\s+(кг|л|шт\\.?|уп\\.?)\\s*('+n+')\\s+('+n+')\\s+('+n+')\\s*$','iu')
];
export function parseScan(text){
 const source=clean(text).slice(0,35000),lines=source.split(/\r?\n/u).map(clean).filter(Boolean);
 const vendor=source.match(/(?:^|\n)\s*(?:поставщик|грузоотправитель)\s*[:：]\s*([^\n]+)/iu)?.[1]?.trim()||'';
 const bill=source.match(/(?:накладн\S*|упд)[^\n№]{0,40}(?:№|N[o°]?)\s*([\p{L}\p{N}][\p{L}\p{N}/.-]{0,38})/iu);
 const dateMatch=source.match(/(?:^|[\s,])(?:от|дата\s*:)\s*(\d{1,2})[./-](\d{1,2})[./-](20\d{2})/iu)||source.match(/(\d{1,2})\.(\d{1,2})\.(20\d{2})/u);
 const candidateDate=dateMatch?[dateMatch[3],dateMatch[2].padStart(2,'0'),dateMatch[1].padStart(2,'0')].join('-'):'';
 const expected=source.match(/(?:^|\n)\s*(?:всего к оплате|сумма к оплате|итого)\s*[:|]?\s*([\d \u00a0]+(?:[.,]\d{1,2})?)\s*(?:₽|руб\.?|$)/imu)?.[1]?.trim()||'';
 const rows=[];
 for(const line of lines){
  if(/^(?:поставщик|покупатель|итого|всего|накладн|наименование|т[оа]варная накладная|дата)/iu.test(line))continue;
  const s=line.replace(/[|¦]+/g,' ').replace(/\s{2,}/g,' ').trim();
  const m=s.match(patterns[0]),alt=s.match(patterns[1]);
  if(!m&&!alt)continue;
  const [rawName,qty,unit,unitPrice,sum]=m?m.slice(1):[alt[1],alt[3],alt[2],alt[4],alt[5]];
  const name=rawName.replace(/^\d+\s+(?=[\p{L}])/u,'').trim();
  if(!/\p{L}{2}/u.test(name)||!(number(qty)>0)||!(number(sum)>=0))continue;
  const consistent=Math.abs(number(qty)*number(unitPrice)-number(sum))<=Math.max(.06,number(qty)*.006);
  rows.push({name,qty,unit:key(unit).replace(/\.$/,''),sum,pack:'',review:true,mismatch:!consistent});
 }
 return {vendor,num:bill?.[1]||'',date:validIso(candidateDate)?candidateDate:'',expected,rows,source};
}
export function purchases(invoices){
 return invoices.flatMap(d=>d.rows.map(r=>({...rowData(r),vendor:d.vendor,date:d.date,num:d.num,created:d.created||0})));
}
export function latestByVendor(rows,product){
 const seen=new Map();
 for(const r of rows.filter(r=>itemKey(r)===product).sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created)){
  const k=key(r.vendor),old=seen.get(k);
  if(!old)seen.set(k,{...r,docs:[r.num]});
  else if(r.date===old.date){
   old.sum+=r.sum;old.converted+=r.converted;old.price=old.sum/old.converted;
   if(!old.docs.includes(r.num))old.docs.push(r.num);
  }
 }
 return [...seen.values()].sort((a,b)=>a.price-b.price);
}
export function vendorChanges(rows,product){
 const by=new Map();
 for(const r of rows.filter(r=>itemKey(r)===product)){
  const who=key(r.vendor);
  if(!by.has(who))by.set(who,new Map());
  const bucket=by.get(who);
  const entry=bucket.get(r.date)||{date:r.date,vendor:r.vendor,amount:0,qty:0};
  entry.amount+=r.sum;entry.qty+=r.converted;bucket.set(r.date,entry);
 }
 return [...by.values()].flatMap(g=>{
  const [last,prev]=[...g.values()].sort((a,b)=>b.date.localeCompare(a.date));
  if(!prev)return [];
  const latest=last.amount/last.qty,earlier=prev.amount/prev.qty;
  return [{vendor:last.vendor,last,lastDate:last.date,prevDate:prev.date,latest,earlier,delta:latest-earlier,pct:earlier?(latest/earlier-1)*100:null}];
 });
}
export function windowFrom(period,now=new Date()){
 const d=new Date(now);d.setHours(12,0,0,0);
 if(period==='week')d.setDate(d.getDate()-((d.getDay()+6)%7));
 else if(period==='month')d.setDate(1);
 else return '';
 return localDate(d);
}
