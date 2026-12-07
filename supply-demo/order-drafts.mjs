import {clean,fmt} from './journal-core.mjs?v=6';

import {orderDayOf,orderDayLabel} from './supplier-schedule.mjs?v=1';

const STORE='farruh-supply-order-drafts-v1';
const MAX=14000;
const el=(tag,text='',cls='')=>{const node=document.createElement(tag);node.textContent=text;node.className=cls;return node;};
const button=(text,fn,cls='')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
const whole=new Intl.PluralRules('ru-RU');
const forms={лист:{one:'лист',few:'листа',many:'листов',other:'листа'},пар:{one:'пара',few:'пары',many:'пар',other:'пары'}};
const line=s=>clean(s).replace(/\s+/gu,' ');
function units(q,u){
 const shown=forms[u]?.[whole.select(q)]||({шт:'шт.',уп:'уп.'})[u]||u;
 return fmt(q)+' '+shown;
}
export function orderQuantity(p){
 const amount=Number.isFinite(p.ordered)&&p.ordered>0?p.ordered:p.qty;
 if(!Number.isFinite(amount)||amount<=0||!p.unit)return '';
 const total=units(amount,p.unit);
 if(!Number.isSafeInteger(p.packages)||p.packages<1||!Number.isFinite(p.step)||p.step<=0)return total;
 return fmt(p.packages)+' уп. × '+units(p.step,p.unit)+' (всего '+total+')';
}
export function orderMessage(g){
 const items=Array.isArray(g?.items)?g.items:[];
 const list=items.flatMap(p=>{
  const description=line(p?.name),quantity=orderQuantity(p||{});
  return description&&quantity?[description+' — '+quantity]:[];
 });
 if(!list.length||list.length!==items.length)return '';
 return ['Здравствуйте! Хотим заказать:','',...list.map((s,i)=>(i+1)+'. '+s),'',
  'Подтвердите, пожалуйста, наличие, актуальные цены, стоимость и ближайшую дату доставки.'].join('\n');
}
function stamp(plan){
 if(!plan?.groups?.length)return '';
 return JSON.stringify(plan.groups.map(g=>[g.id,g.vendor,g.minimum,g.fee,g.total,
  g.items.map(p=>[p.id,p.name,p.unit,p.ordered,p.qty,p.step,p.packages,p.cost,p.date])]));
}
function load(){
 try{
  const d=JSON.parse(localStorage.getItem(STORE)||'{}');
  if(typeof d?.stamp==='string'&&d.stamp.length<=90000&&Array.isArray(d.text)){
   return {stamp:d.stamp,text:new Map(d.text.filter(p=>Array.isArray(p)&&typeof p[0]==='string'&&p[0].length<300&&typeof p[1]==='string').slice(0,40).map(([k,v])=>[k,v.slice(0,MAX)]))};
  }
 }catch{}
 return {stamp:'',text:new Map()};
}
async function copyText(area){
 const text=area.value;
 if(navigator.clipboard?.writeText){
  try{await navigator.clipboard.writeText(text);return true;}catch{}
 }
 // Older Android WebViews may not have Clipboard API permission.
 area.focus({preventScroll:true});area.select();area.setSelectionRange(0,text.length);
 try{return document.execCommand('copy');}catch{return false;}
}
export function mountOrderDrafts(){
 const modal=document.getElementById('orderDrafts');
 if(!modal)return {available:false,update(){},open(){}};
 const host=document.getElementById('orderDraftList'),status=document.getElementById('orderDraftStatus');
 const close=document.getElementById('orderDraftClose'),stale=document.getElementById('orderDraftStale');
 let cached=load(),current='',active='';
 close.onclick=()=>modal.close();
 modal.addEventListener('close',()=>{active='';});
 function persist(){
  try{localStorage.setItem(STORE,JSON.stringify({stamp:cached.stamp,text:[...cached.text]}));}
  catch{status.textContent='Текст можно скопировать, но он не сохранится после закрытия приложения.';}
 }
 function update(plan){
  if(!modal.open)return;
  current=stamp(plan);
  const changed=active!==current;stale.hidden=!changed;
  for(const controls of host.querySelectorAll('fieldset'))controls.disabled=changed;
  if(changed)status.textContent='';
 }
 function open(plan){
  const signature=stamp(plan);
  if(!signature)return;
  const rows=plan.groups.map(g=>({g,template:orderMessage(g)}));
  if(rows.some(x=>!x.template))return;
  if(cached.stamp!==signature)cached={stamp:signature,text:new Map()};
  active=current=signature;
  host.replaceChildren();status.textContent='';stale.hidden=true;
  for(const {g,template} of rows){
   const box=el('fieldset','','order-panel'),heading=el('legend',g.vendor),actions=el('div','','order-actions');
   const weekday=orderDayLabel(orderDayOf(g.vendor));
   const info=el('p',(weekday?'Отправка: '+weekday+' · ':'')+g.items.length+' поз. · редактируемый текст','sub');
   const area=el('textarea','','order-message');area.rows=Math.min(14,Math.max(7,g.items.length+5));area.maxLength=MAX;
   area.setAttribute('aria-label','Сообщение для '+g.vendor);area.value=cached.text.get(g.id)??template;
   const copy=button('Скопировать',async()=>{
    if(current!==active||!clean(area.value))return;
    const ok=await copyText(area);
    status.textContent=ok?'Скопировано для «'+g.vendor+'». Ничего не отправлено.':'Текст выделен. Нажмите «Копировать» в меню телефона.';
   },'primary');
   const reset=button('Вернуть шаблон',()=>{
    area.value=template;cached.text.delete(g.id);status.textContent='';
    copy.disabled=false;reset.hidden=true;persist();
   });
   const change=()=>{
    cached.text.set(g.id,area.value);status.textContent='';
    reset.hidden=area.value===template;copy.disabled=!clean(area.value);persist();
   };
   area.oninput=change;copy.disabled=!clean(area.value);reset.hidden=area.value===template;
   actions.append(copy,reset);box.append(heading,info,area,actions);host.append(box);
  }
  if(!modal.open)modal.showModal();
 }
 return {available:true,update,open};
}
