import {clean,key,latestByVendor,itemKey} from './journal-core.mjs?v=6';
import {inferPack} from './pack-units.mjs?v=3';
export const CRAB_LABEL='Снежный краб · Санта Бремор · 500 г';
const labels={
 'sku:santa-bremor-snow-crab-500g':CRAB_LABEL,
 'sku:hochland-bistro-cheddar-1107g':'Бистро Чеддер · Hochland · 1,107 кг',
 'sku:tamaki-teriyaki-1800ml':'Соус терияки · Tamaki · 1,8 л',
 'sku:pechagin-profi-78-10l':'Майонез Профи 78% · Печагин · 10 л',
 'sku:kaminary-nori-premium-100':'Нори Premium · KAMINARY · 100 листов',
};
const words=s=>key(s).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const exactId=r=>JSON.stringify([key(r.name),r.base]);
const has=(s,p)=>p.test(s);
const weight=(q,u)=>({кг:q*1000,г:q,л:q*1000,мл:q})[u];
function exactTypography(text){
 // Match formatting variants without dropping words, fat %, ratios or sizes.
 return key(text)
  .replace(/(?<![\d.,])(?<!\d\/)\d+(?:[.,]\d+)?\s*(кг|г|мл|л)(?=$|[^\p{L}\d])/gu,(v,u)=>{
   const n=Number(v.match(/^\d+(?:[.,]\d+)?/u)?.[0]?.replace(',','.'));
   return Number.isFinite(n)?' '+Math.round(weight(n,u)*1000)/1000+(u==='кг'||u==='г'?'gram':'ml')+' ':v;
  })
  .replace(/(\d),(?=\d)/gu,'$1.')
  .replace(/[«»"„“”'():]/gu,' ')
  .replace(/[‐‑‒–—]/gu,'-')
  .replace(/[,.;]+(?=\s|$)/gu,' ')
  .replace(/\s+/gu,' ').trim();
}
export function naturalProduct(r){
 const name=words(r.name), raw=key(r.name), explicit=inferPack(r.name);
 const unusual=has(name,/(?:^| )(?:с сыром|с начинкой|со вкусом|премиум|premium|мини|mini|ролл|роллы|салат|соус)(?: |$)/u);
 const w=(n,u)=>explicit?.unit===u&&Math.abs(explicit.size-n)<.000001;
 let sku='';
 if(w(.5,'кг')&&(!r.pack||r.pack===.5)&&has(name,/(?:^| )(?:санта бремор|santa bremor)(?: |$)/u)&&
   has(name,/(?:^| )снежный краб(?: |$)/u)&&has(name,/(?:^| )крабовые палочки(?: |$)/u)&&!unusual)
  sku='sku:santa-bremor-snow-crab-500g';
 else if(w(1.107,'кг')&&has(name,/(?:^| )(?:hochland|хохланд)(?: |$)/u)&&
   has(name,/(?:^| )(?:бистро чеддер|bistro cheddar)(?: |$)/u)&&!unusual)
  sku='sku:hochland-bistro-cheddar-1107g';
 else if(w(1.8,'л')&&has(name,/(?:^| )(?:tamaki|тамаки)(?: |$)/u)&&has(name,/(?:^| )(?:терияки|teriyaki)(?: |$)/u)&&
   !has(name,/(?:^| )(?:унаги|unagi|острый|со вкусом)(?: |$)/u))
  sku='sku:tamaki-teriyaki-1800ml';
 else if(has(raw,/(?:^|\s|\/)10\s*л(?=$|[^\p{L}\d])/u)&&has(raw,/(?<!\d)78\s*%/u)&&
   has(name,/(?:^| )майонез(?: |$)/u)&&has(name,/(?:^| )(?:печагин|pechagin)(?: |$)/u)&&
   has(name,/(?:^| )(?:профи|profi)(?: |$)/u)&&!unusual)
  sku='sku:pechagin-profi-78-10l';
 else if(w(100,'лист')&&has(name,/(?:^| )нори(?: |$)/u)&&has(name,/(?:^| )kaminary(?: |$)/u)&&
   has(name,/(?:^| )premium(?: |$)/u)&&!has(name,/(?:^| )(?:для онигири|измельченные|стружка)(?: |$)/u))
  sku='sku:kaminary-nori-premium-100';
 if(sku)return {id:JSON.stringify([sku,r.base]),label:labels[sku],known:true,sku,typography:''};
 return {id:exactId(r),label:clean(r.name),known:false,sku:'',typography:exactTypography(r.name)};
}
export function validLinks(items){
 return Array.isArray(items)?items.filter(v=>v&&typeof v.a==='string'&&typeof v.b==='string'&&v.a!==v.b&&v.a.length<=350&&v.b.length<=350).slice(0,400):[];
}
export function productGraph(rows,links=[]){
 const products=new Map(),parent=new Map(),redirect=new Map(),aliases=new Map(),shared=new Map();
 for(const r of rows){
  if(!clean(r.name)||!r.base||!(r.converted>0)||!Number.isFinite(r.price))continue;
  const p=naturalProduct(r);
  if(!products.has(p.id)){
   products.set(p.id,{...p,base:r.base,vendors:new Set()});
   parent.set(p.id,p.id);
  }
  redirect.set(exactId(r),p.id);aliases.set(exactId(r),clean(r.name));
  products.get(p.id).vendors.add(r.vendor);
 }
 const native=id=>redirect.get(id)||id;
 const lookup=id=>products.get(native(id));
 function root(id){
  id=native(id);if(!parent.has(id))return id;
  let r=id;while(parent.get(r)!==r)r=parent.get(r);
  while(parent.get(id)!==id){const q=parent.get(id);parent.set(id,r);id=q;}
  return r;
 }
 function join(a,b){
  if(!a||!b||a.base!==b.base)return;
  const ar=root(a.id),br=root(b.id);if(ar===br)return;
  const ak=products.get(ar).known,bk=products.get(br).known;
  const chosen=ak!==bk?(ak?ar:br):[ar,br].sort()[0];
  parent.set(chosen===ar?br:ar,chosen);
 }
 for(const p of products.values()){
  if(p.known||p.typography.length<6)continue;
  const k=JSON.stringify([p.typography,p.base]);
  if(shared.has(k))join(p,shared.get(k));else shared.set(k,p);
 }
 for(const pair of validLinks(links))join(lookup(pair.a),lookup(pair.b));
 return {products,root,lookup,alias:id=>aliases.get(id)||lookup(id)?.label,rows:source=>source.flatMap(r=>{const id=naturalProduct(r).id;if(!products.has(id))return [];
  return [{...r,productKey:root(id),naturalKey:id}];})};
}
export function productCompare(rows){
 if(rows.length<2)return null;
 const [a,b]=rows;
 if(!Number.isFinite(a.price)||!Number.isFinite(b.price)||a.base!==b.base)return null;
 return {a,b,gap:Math.max(0,b.price-a.price),unit:a.base};
}
export function priceOverview(rows,graph){
 const groups=new Map(),skuUnits=new Map();
 for(const r of rows){
  const id=itemKey(r);
  if(!groups.has(id))groups.set(id,[]);
  groups.get(id).push(r);
  const sku=graph.products.get(id)?.sku;
  if(sku){
   if(!skuUnits.has(sku))skuUnits.set(sku,new Set());
   skuUnits.get(sku).add(r.base);
  }
 }
 return [...groups].map(([id,rs])=>{
  const p=graph.products.get(id), vendors=latestByVendor(rs,id);
  const best=vendors[0],high=vendors.at(-1),difference=Math.max(0,(high?.price||0)-(best?.price||0));
  const gap=Math.round((difference+Number.EPSILON)*100)/100;
  return {id,label:p?.label||rs[0].name,base:rs[0].base,rows:rs,vendors,best,high,gap,
   pct:best?.price>0?difference/best.price*100:null,comparable:vendors.length>1,
   mismatchedUnits:p?.sku&&(skuUnits.get(p.sku)?.size??0)>1?[...skuUnits.get(p.sku)]:[]};
 }).sort((a,b)=>(b.comparable-a.comparable)||Number(b.gap>0)-Number(a.gap>0)||(b.pct??-1)-(a.pct??-1)||a.label.localeCompare(b.label,'ru'));
}
