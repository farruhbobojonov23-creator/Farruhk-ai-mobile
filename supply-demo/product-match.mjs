import {clean,key} from './journal-core.mjs?v=6';
import {inferPack} from './pack-units.mjs?v=3';

export const CRAB_LABEL='Снежный краб · Санта Бремор · 500 г';
const CRAB_ID='sku:santa-bremor-snow-crab-500g';
const words=s=>key(s).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function naturalProduct(r){
 const name=words(r.name), explicit=inferPack(r.name);
 const brand=/(?:^| )(?:санта бремор|santa bremor)(?: |$)/u.test(name);
 const variant=/(?:^| )снежный краб(?: |$)/u.test(name);
 const sticks=/(?:^| )крабовые палочки(?: |$)/u.test(name);
 const otherVariant=/(?:^| )(?:с сыром|с начинкой|со вкусом|премиум|premium|мини|mini|ролл|роллы|салат|соус)(?: |$)/u.test(name);
 if(r.base==='кг'&&brand&&variant&&sticks&&!otherVariant&&explicit?.unit==='кг'&&explicit.size===.5&&(!r.pack||r.pack===.5))
  return {id:JSON.stringify([CRAB_ID,r.base]),label:CRAB_LABEL,known:true};
 return {id:JSON.stringify([key(r.name),r.base]),label:clean(r.name),known:false};
}
export function validLinks(items){
 return Array.isArray(items)?items.filter(v=>v&&typeof v.a==='string'&&typeof v.b==='string'&&v.a!==v.b&&v.a.length<=350&&v.b.length<=350).slice(0,400):[];
}
export function productGraph(rows,links=[]){
 const products=new Map(),parent=new Map();
 for(const r of rows){
  if(!clean(r.name)||!r.base||!(r.converted>0)||!Number.isFinite(r.price))continue;
  const p=naturalProduct(r);
  if(!products.has(p.id)){
   products.set(p.id,{...p,base:r.base,vendors:new Set()});
   parent.set(p.id,p.id);
  }
  products.get(p.id).vendors.add(r.vendor);
 }
 function root(id){
  if(!parent.has(id))return id;
  let r=id;while(parent.get(r)!==r)r=parent.get(r);
  while(parent.get(id)!==id){const q=parent.get(id);parent.set(id,r);id=q;}
  return r;
 }
 for(const pair of validLinks(links)){
  const a=products.get(pair.a),b=products.get(pair.b);
  if(!a||!b||a.base!==b.base)continue;
  const ar=root(a.id),br=root(b.id);if(ar===br)continue;
  const ak=products.get(ar).known,bk=products.get(br).known;
  const chosen=ak!==bk?(ak?ar:br):[ar,br].sort()[0];
  parent.set(chosen===ar?br:ar,chosen);
 }
 return {products,root,rows:source=>source.flatMap(r=>{const id=naturalProduct(r).id;if(!products.has(id))return [];
  return [{...r,productKey:root(id),naturalKey:id}];})};
}
export function productCompare(rows){
 if(rows.length<2)return null;
 const [a,b]=rows;
 if(!Number.isFinite(a.price)||!Number.isFinite(b.price)||a.base!==b.base)return null;
 return {a,b,gap:Math.max(0,b.price-a.price),unit:a.base};
}
