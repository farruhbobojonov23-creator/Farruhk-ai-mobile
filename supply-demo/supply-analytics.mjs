import {itemKey,key,rowData} from './journal-core.mjs?v=6';
const cents=n=>Math.round((n+Number.EPSILON)*100);
export function summarizeSpend(docs){
 const vendors=new Map(),months=new Map();let total=0;
 for(const doc of docs){
  const amount=doc.rows.reduce((sum,r)=>{const value=rowData(r).sum;return sum+(Number.isFinite(value)?cents(value):0);},0);
  const id=key(doc.vendor),supplier=vendors.get(id)||{id,name:doc.vendor,amount:0,count:0};
  supplier.amount+=amount;supplier.count++;vendors.set(id,supplier);total+=amount;
  const month=doc.date.slice(0,7),bucket=months.get(month)||{id:month,amount:0,count:0};
  bucket.amount+=amount;bucket.count++;months.set(month,bucket);
 }
 return {total:total/100,average:docs.length?total/docs.length/100:0,
  vendors:[...vendors.values()].sort((a,b)=>b.amount-a.amount||a.name.localeCompare(b.name,'ru')).map(v=>({...v,amount:v.amount/100,share:total>0?v.amount/total*100:0})),
  months:[...months.values()].sort((a,b)=>b.id.localeCompare(a.id)).map(v=>({...v,amount:v.amount/100}))};
}
export function priceAnalytics(products,allRows){
 const wanted=new Map(products.map(p=>[p.id,new Map(p.vendors.map(v=>[key(v.vendor),v]))]));
 const grouped=new Map();
 for(const row of allRows){
  const id=itemKey(row),who=key(row.vendor),selected=wanted.get(id)?.get(who);
  if(!selected||row.date>selected.date||row.base!==selected.base||!Number.isFinite(row.sum)||!(row.converted>0))continue;
  if(!grouped.has(id))grouped.set(id,new Map());
  const vendors=grouped.get(id);if(!vendors.has(who))vendors.set(who,new Map());
  const dates=vendors.get(who),value=dates.get(row.date)||{date:row.date,total:0,qty:0};
  value.total+=cents(row.sum);value.qty+=row.converted;dates.set(row.date,value);
 }
 const changes=[],timeline=new Map();
 for(const p of products){
  const pairs=[];
  for(const [who,v] of wanted.get(p.id)){
   const days=[...(grouped.get(p.id)?.get(who)?.values()||[])].sort((a,b)=>b.date.localeCompare(a.date)).map(d=>({date:d.date,price:d.total/100/d.qty}));
   if(days.length<2)continue;
   const [last,prev]=days;
   const delta=(cents(last.price)-cents(prev.price))/100;
   const pair={vendor:v.vendor,id:p.id,label:p.label,base:p.base,lastDate:last.date,prevDate:prev.date,latest:last.price,earlier:prev.price,delta,pct:prev.price>0&&delta!==0?delta/prev.price*100:null,records:days.slice(0,6)};
   pairs.push(pair);changes.push(pair);
  }
  if(pairs.length)timeline.set(p.id,pairs);
 }
 const rank=(a,b)=>Math.abs(b.pct??0)-Math.abs(a.pct??0)||b.lastDate.localeCompare(a.lastDate)||Math.abs(b.delta)-Math.abs(a.delta)||a.label.localeCompare(b.label,'ru');
 return {up:changes.filter(x=>x.delta>0).sort(rank),down:changes.filter(x=>x.delta<0).sort(rank),same:changes.filter(x=>x.delta===0),timeline};
}
