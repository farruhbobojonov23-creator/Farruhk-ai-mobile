import {BASKET_LIMIT,amountInCents,basketConditions,basketOffer,conditionKey,validQuantity} from './basket-optimizer.mjs?v=3';
const integers=new Set(['шт','уп','лист','пар']);
export function prepareSwitches(lines,preferred){
 if(!Array.isArray(lines)||!lines.length||lines.length>BASKET_LIMIT)return [];
 return lines.map(l=>{
  const quantity=validQuantity(l.qty),valid=quantity!==null&&(!integers.has(l.base)||Number.isInteger(quantity));
  const choices=new Map();
  for(const q of valid?l.quotes||[]:[]){
   const offer=basketOffer({...l,quantity},q);if(!offer)continue;
   const id=conditionKey(q.vendor),previous=choices.get(id);
   if(!previous||offer.cost<previous.cost)choices.set(id,{...offer,id,vendor:q.vendor});
  }
  const offers=[...choices.values()].sort((a,b)=>(b.date||'').localeCompare(a.date||'')||a.vendor.localeCompare(b.vendor,'ru'));
  const saved=preferred?.get(l.id);
  const defaults=offers.length===1||offers[0]?.date!==offers[1]?.date?offers[0]?.id:'';
  const from=offers.find(x=>x.id===(saved??defaults));
  return {...l,quantity,valid,offers,saved,from};
 });
}
function evaluate(items,terms,threshold){
 const groups=new Map();let goods=0,delivery=0;
 for(const o of items){
  const g=groups.get(o.id)||{vendor:o.vendor,subtotal:0};
  g.subtotal+=o.cost;goods+=o.cost;groups.set(o.id,g);
 }
 const blocked=[];
 for(const [id,g] of groups){
  const result=basketConditions(id,g.subtotal,terms,threshold);
  if(result.reason)blocked.push({...result,vendor:g.vendor});else delivery+=result.delivery;
 }
 return blocked.length?{blocked}:{goods,delivery,total:goods+delivery};
}
export function basketSwitches(lines,preferred,terms,{freeFrom=null}={}){
 const threshold=freeFrom===null?null:amountInCents(freeFrom);
 const products=prepareSwitches(lines,preferred);
 const empty={products,options:[],tested:0,skipped:0,unknown:0};
 if(!products.length||products.some(p=>!p.valid))return {...empty,status:'quantity'};
 if(products.some(p=>!p.from))return {...empty,status:'choose'};
 const assignment=products.map(p=>p.from);
 const base=evaluate(assignment,terms,threshold);
 if(base.blocked)return {...empty,status:'blocked',blocked:base.blocked};
 const options=[];let tested=0,skipped=0,unknown=0;
 // Each suggestion changes only one product. Savings are independent and never added.
 for(const [index,p] of products.entries()){
  let best=null;
  for(const to of p.offers){
   if(to.id===p.from.id)continue;
   const updated=assignment.slice();updated[index]=to;
   const after=evaluate(updated,terms,threshold);
   if(after.blocked){skipped++;if(after.blocked.some(x=>x.reason.endsWith('-unknown')))unknown++;continue;}
   tested++;
   const saving=base.total-after.total;
   if(saving>0&&(!best||saving>best.saving)){
    best={id:p.id,label:p.label,unit:p.base,qty:p.quantity,from:p.from,to,after,saving,goodsDelta:base.goods-after.goods,deliveryDelta:base.delivery-after.delivery};
   }
  }
  if(best)options.push(best);
 }
 options.sort((a,b)=>b.saving-a.saving||a.label.localeCompare(b.label,'ru'));
 return {status:'ok',products,base,options:options.slice(0,3),tested,skipped,unknown};
}
