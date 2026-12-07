import {clean,key,number} from './journal-core.mjs?v=6';
export const BASKET_LIMIT=40;
const DP_LIMIT=12;
const QTY_LIMIT=100000;
const TERMS_LIMIT=100000000;
const vendorKey=v=>'v:'+key(v);
export function conditionKey(v){return vendorKey(v);}
export function amountInCents(v){
 const q=number(v);
 return clean(v)&&q>=0&&q<=TERMS_LIMIT?Math.round(q*100):null;
}
export function validQuantity(v){
 const n=number(v);return Number.isFinite(n)&&n>=.001&&n<=QTY_LIMIT?n:null;
}
function parseTerms(v){
 return {fee:amountInCents(v?.fee),minimum:amountInCents(v?.minimum)};
}
const deliveryFor=(v,subtotal)=>v.freeFrom!==null&&subtotal>=v.freeFrom?0:v.fee;
const vendorTotal=v=>v.offers.reduce((s,x)=>s+(x?.cost||0),0);
const roundedCost=(unitPrice,qty)=>{
 if(!Number.isFinite(unitPrice)||unitPrice<0||unitPrice>TERMS_LIMIT)return null;
 const cents=Math.round(unitPrice*qty*100);
 return Number.isSafeInteger(cents)&&cents<=1e12?cents:null;
};
export function basketOffer(p,q){
 if(!clean(q.vendor)||p.base!==q.base)return null;
 const step=Number.isFinite(q.step)&&q.step>0?q.step:0;
 const packages=step?Math.max(1,Math.ceil(p.quantity/step-1e-9)):null;
 const ordered=packages?Math.round(packages*step*1e6)/1e6:p.quantity;
 const cost=roundedCost(q.price,ordered);
 return cost===null?null:{cost,price:q.price,date:q.date,docs:q.docs||[],ordered,packages,step};
}
export function basketConditions(v,subtotal,terms,threshold){
 const {fee,minimum}=parseTerms(terms?.get(v));
 if(minimum===null)return {reason:'minimum-unknown'};
 if(subtotal<minimum)return {reason:'minimum',short:minimum-subtotal};
 const delivery=deliveryFor({fee,freeFrom:threshold},subtotal);
 return delivery===null?{reason:'fee-unknown'}:{delivery};
}
function subsetCosts(v,size){
 const a=new Float64Array(size);
 for(let s=1;s<size;s++){
  const bit=s&-s,idx=31-Math.clz32(bit);
  a[s]=a[s^bit]+(v.offers[idx]?.cost??Infinity);
 }
 return a;
}
function group(v,mask,products,subtotal){
 const fee=deliveryFor(v,subtotal);
 return {id:v.id,vendor:v.name,minimum:v.minimum,fee,subtotal,total:subtotal+fee,
  items:products.flatMap((p,i)=>(Array.isArray(mask)?mask[i]:mask&(1<<i))?[{id:p.id,name:p.label,qty:p.quantity,unit:p.base,...v.offers[i]}]:[])};
}
function cheapestPlan(vendors,products,size){
 const full=size-1;
 let dp=new Float64Array(size);dp.fill(Infinity);dp[0]=0;
 let used=new Uint8Array(size);used.fill(255);used[0]=0;
 const traces=[];let one=null;
 for(const v of vendors){
  const subtotalByMask=subsetCosts(v,size);
  const maxSubtotal=subtotalByMask[v.mask];
  if(maxSubtotal<v.minimum)continue;
  if(v.mask===full&&deliveryFor(v,maxSubtotal)!==null){
   const total=maxSubtotal+deliveryFor(v,maxSubtotal);
   if(!one||total<one.total)one=group(v,full,products,maxSubtotal);
  }
  const next=dp.slice(),nextUsed=used.slice(),t=new Uint16Array(size);
  for(let mask=0;mask<size;mask++){
   if(!Number.isFinite(dp[mask]))continue;
   const available=v.mask&~mask;
   for(let s=available;s;s=(s-1)&available){
    const subtotal=subtotalByMask[s],delivery=deliveryFor(v,subtotal);if(subtotal<v.minimum||delivery===null)continue;
    const to=mask|s,cost=dp[mask]+subtotal+delivery,visits=used[mask]+1;
    if(cost<next[to]||(cost===next[to]&&visits<nextUsed[to])){
     next[to]=cost;nextUsed[to]=visits;t[to]=s;
    }
   }
  }
  traces.push({v,t});dp=next;used=nextUsed;
 }
 if(!Number.isFinite(dp[full]))return {plan:null,one};
 const groups=[];let mask=full;
 for(let i=traces.length-1;i>=0;i--){
  const {v,t}=traces[i],s=t[mask];if(!s)continue;
  const sub=v.offers.reduce((n,o,j)=>s&(1<<j)?n+o.cost:n,0);
  groups.push(group(v,s,products,sub));mask^=s;
 }
 groups.sort((a,b)=>b.subtotal-a.subtotal||a.vendor.localeCompare(b.vendor,'ru'));
 return {plan:{groups,total:dp[full],subtotal:groups.reduce((n,g)=>n+g.subtotal,0),delivery:groups.reduce((n,g)=>n+g.fee,0),exact:true},one};
}
// Larger lists use a bounded branch-and-bound. A feasible candidate is never
// called the minimum unless the search finishes with a proof.
function bigPlan(vendors,products){
 const n=products.length,m=vendors.length,maxNodes=240000,all=Array(n).fill(true);
 let one=null,best=null,nodes=0,truncated=false;
 for(let j=0;j<m;j++){
  const v=vendors[j];if(!v.offers.every(Boolean))continue;
  const sum=v.offers.reduce((t,o)=>t+o.cost,0);if(sum<v.minimum||deliveryFor(v,sum)===null)continue;
  const g=group(v,all,products,sum);
  if(!one||g.total<one.total){one=g;best={total:g.total,used:1,route:Array(n).fill(j)};}
 }
 const ordered=Array.from({length:n},(_,i)=>{
  const choices=vendors.flatMap((v,j)=>v.offers[i]?[j]:[]);
  const fees=choices.map(j=>vendors[j].offers[i].cost);
  return {i,choices,min:Math.min(...fees),spread:Math.max(...fees)-Math.min(...fees)};
 }).sort((a,b)=>a.choices.length-b.choices.length||b.spread-a.spread);
 const suffix=new Float64Array(n+1),left=Array.from({length:n+1},()=>new Float64Array(m));
 for(let k=n-1;k>=0;k--){
  const {i,min}=ordered[k];suffix[k]=suffix[k+1]+min;
  for(let j=0;j<m;j++)left[k][j]=left[k+1][j]+(vendors[j].offers[i]?.cost||0);
 }
 const sub=new Float64Array(m),counts=new Uint8Array(m),route=Array(n).fill(-1);
 function visit(k,total,used){
  if(truncated)return;
  if(++nodes>maxNodes){truncated=true;return;}
  const bound=total+suffix[k];
  if(best&&(bound>best.total||(bound===best.total&&used>=best.used)))return;
  for(let j=0;j<m;j++)if(counts[j]&&(sub[j]+left[k][j]<vendors[j].minimum||deliveryFor(vendors[j],sub[j]+left[k][j])===null))return;
  if(k===n){
   let delivered=total;
   for(let j=0;j<m;j++)if(counts[j]){const fee=deliveryFor(vendors[j],sub[j]);if(fee===null)return;delivered+=fee;}
   if(!best||delivered<best.total||(delivered===best.total&&used<best.used))best={total:delivered,used,route:route.slice()};
   return;
  }
  const {i,choices}=ordered[k];
  // Heuristic sorting only; branch lower bounds deliberately ignore freight
  // because a growing order can cross the free-delivery threshold.
  const extra=j=>vendors[j].offers[i].cost+(counts[j]?0:(deliveryFor(vendors[j],sub[j]+vendors[j].offers[i].cost)||0));
  const sorted=choices.slice().sort((a,b)=>extra(a)-extra(b));
  for(const j of sorted){
   const v=vendors[j],cost=v.offers[i].cost,extra=counts[j]?0:1;
   if(sub[j]+cost+left[k+1][j]<v.minimum||deliveryFor(v,sub[j]+cost+left[k+1][j])===null)continue;
   counts[j]++;sub[j]+=cost;route[i]=j;
   visit(k+1,total+cost,used+extra);sub[j]-=cost;counts[j]--;
   if(truncated)break;
  }
 }
 visit(0,0,0);
 if(!best)return {plan:null,one,truncated};
 const groups=[];
 for(let j=0;j<m;j++){
  const assignments=best.route.map(v=>v===j);if(!assignments.some(Boolean))continue;
  const cost=vendors[j].offers.reduce((t,o,i)=>t+(assignments[i]?o.cost:0),0);
  groups.push(group(vendors[j],assignments,products,cost));
 }
 groups.sort((a,b)=>b.subtotal-a.subtotal||a.vendor.localeCompare(b.vendor,'ru'));
 return {one,truncated,plan:{groups,total:best.total,subtotal:groups.reduce((t,v)=>t+v.subtotal,0),delivery:groups.reduce((t,v)=>t+v.fee,0),exact:!truncated}};
}
export function estimateBasket(lines,terms,{freeFrom=null}={}){
 const threshold=freeFrom===null?null:amountInCents(freeFrom);
 if(!Array.isArray(lines)||!lines.length)return {status:'empty'};
 if(lines.length>BASKET_LIMIT)return {status:'limit'};
 const products=lines.map(x=>({...x,quantity:validQuantity(x.qty)}));
 const invalid=products.filter(x=>x.quantity===null||(['шт','уп','лист','пар'].includes(x.base)&&!Number.isInteger(x.quantity))).map(x=>x.label);
 if(invalid.length)return {status:'invalid',invalid};
 const map=new Map(),missing=[];let goodsOnly=0;
 for(let i=0;i<products.length;i++){
  const p=products[i];let best=Infinity;
  for(const q of p.quotes||[]){
   const offer=basketOffer(p,q);if(!offer)continue;
   const cost=offer.cost;
   const id=vendorKey(q.vendor);
   let v=map.get(id);
   if(!v){v={id,name:q.vendor,mask:0,offers:Array(products.length).fill(null),freeFrom:threshold,...parseTerms(terms?.get(id))};map.set(id,v);}
   if(!v.offers[i]||v.offers[i].cost>cost)v.offers[i]=offer;
   if(products.length<=DP_LIMIT)v.mask|=1<<i;best=Math.min(best,cost);
  }
  if(!Number.isFinite(best))missing.push(p.label);else goodsOnly+=best;
 }
 const all=[...map.values()].sort((a,b)=>a.name.localeCompare(b.name,'ru'));
 const known=all.filter(v=>v.minimum!==null&&(v.fee!==null||v.freeFrom!==null));
 const unknown=all.filter(v=>v.minimum===null||(v.fee===null&&v.freeFrom===null)).map(x=>x.name);
 const unknownFee=known.filter(v=>v.fee===null&&v.freeFrom!==null&&v.minimum<v.freeFrom&&
  v.offers.some(r=>r&&r.cost<v.freeFrom)).map(v=>v.name);
 const summary={goodsOnly:missing.length?null:goodsOnly,unknown,unknownFee,canCompare:known.length,byVendor:all.map(v=>({id:v.id,name:v.name}))};
 if(missing.length)return {...summary,status:'missing',missing};
 if(known.length>40)return {...summary,status:'limit'};
 const missingTerms=products.filter((_,i)=>!known.some(v=>v.offers[i])).map(x=>x.label);
 if(missingTerms.length)return {...summary,status:'conditions',missingTerms};
 const solve=vs=>products.length<=DP_LIMIT?cheapestPlan(vs,products,1<<products.length):bigPlan(vs,products);
 const result=solve(known);
 if(!result.plan){
  if(result.truncated)return {...summary,status:'search'};
  if(unknownFee.length){
   // This pass is diagnostic only: we never show prices or orders assuming free freight.
   const hypothetical=solve(known.map(v=>v.fee===null?{...v,fee:0}:v));
   if(hypothetical.plan||hypothetical.truncated)return {...summary,status:'delivery',below:unknownFee};
  }
  const minima=known.map(v=>({vendor:v.name,short:v.minimum-vendorTotal(v)})).filter(v=>v.short>0);
  return {...summary,status:'blocked',minima};
 }
 return {...summary,...result,status:'ok'};
}
