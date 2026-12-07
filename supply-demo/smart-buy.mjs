import {clean,key,fmt,money,dateLabel,itemKey,latestByVendor} from './journal-core.mjs?v=6';
import {BASKET_LIMIT,estimateBasket,conditionKey,validQuantity,amountInCents} from './basket-optimizer.mjs?v=3';

import {basketSwitches} from './basket-switches.mjs?v=1';
import {mountOrderDrafts} from './order-drafts.mjs?v=2';
import {FREE_FROM_RUB,orderDays,allowedOrderDay,orderDayLabel,orderDayOf,matchesOrderDay} from './supplier-schedule.mjs?v=1';

const STORE='farruh-supply-smart-buy-v1';
const el=(tag,text='',cls='')=>{const x=document.createElement(tag);x.textContent=text;x.className=cls;return x;};
const byId=id=>document.getElementById(id);
const rub=cents=>money(cents/100);
const button=(text,fn,cls='')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
const option=(host,value,label)=>host.append(new Option(label,value));
const kv=(text,value,cls='')=>{const x=el('div','','basket-metric'+(cls?' '+cls:''));x.append(el('span',text),el('strong',value));return x;};
const supplierPlural=new Intl.PluralRules('ru-RU');
const supplierCount=n=>n+' '+({one:'поставщик',few:'поставщика',many:'поставщиков',other:'поставщика'})[supplierPlural.select(n)];
const validField=x=>typeof x==='string'?x.slice(0,24):'';
function readDraft(){
 let v={};try{v=JSON.parse(localStorage.getItem(STORE)||'{}')||{};}catch{}
 const basket=Array.isArray(v.basket)?v.basket.filter(r=>typeof r?.id==='string'&&r.id.length<=400).slice(0,BASKET_LIMIT)
  .map(r=>({id:r.id,qty:validField(r.qty),label:clean(r.label).slice(0,180),base:clean(r.base).slice(0,12)})):[];
 const terms=new Map();
 if(Array.isArray(v.terms))for(const x of v.terms.slice(0,300)){
  if(Array.isArray(x)&&typeof x[0]==='string'&&x[0].startsWith('v:')&&x[0].length<300)
   terms.set(x[0],{fee:validField(x[1]?.fee),minimum:validField(x[1]?.minimum)});
 }
 const preferred=new Map((Array.isArray(v.preferred)?v.preferred:[]).slice(0,BASKET_LIMIT).filter(x=>Array.isArray(x)&&typeof x[0]==='string'&&x[0].length<=400&&typeof x[1]==='string'&&x[1].length<300&&x[1].startsWith('v:')));
 return {basket,terms,preferred,day:allowedOrderDay(v.day)?v.day:'all'};
}
export function mountSmartBuy(){
 if(!byId('smartBuy'))return {update(){}};
 const drafts=mountOrderDrafts();
 let {basket,terms,preferred,day}=readDraft(),catalog=new Map(),vendors=new Map(),resolveId=x=>x,timer;
 const add=byId('basketAdd'),search=byId('basketSearch'),pick=byId('basketItem'),lineHost=byId('basketLines'),msg=byId('basketMessage');
 const termsBox=byId('basketTerms'),out=byId('basketResult'),daySelect=byId('basketOrderDay');
 const activeQuotes=quotes=>quotes.filter(q=>matchesOrderDay(q.vendor,day));
 const estimate=()=>estimateBasket(makeList(),terms,{freeFrom:FREE_FROM_RUB});
 function persist(){
  try{localStorage.setItem(STORE,JSON.stringify({basket,terms:[...terms],preferred:[...preferred].slice(0,BASKET_LIMIT),day}));}
  catch{msg.textContent='Список работает, но не сохранится после закрытия приложения.';}
 }
 function makeList(){
  const group=new Map();
  for(const r of basket){
   const id=resolveId(r.id),p=catalog.get(id);
   if(group.has(id)){
    const old=group.get(id),a=validQuantity(old.qty),b=validQuantity(r.qty);
    old.qty=a!==null&&b!==null?String(a+b):'';
   }else group.set(id,{...p,id,label:p?.label||r.label||'Товар больше не виден в журнале',base:p?.base||r.base,qty:r.qty,quotes:activeQuotes(p?.quotes||[])});
  }
  return [...group.values()];
 }
 function loadCalendar(){
  const rows=byId('supplierDays');if(!rows||!daySelect)return;
  for(const d of orderDays){
   const row=el('div','','schedule-line');
   row.append(el('strong',d.short),el('span',d.suppliers.join(', ')));rows.append(row);
   option(daySelect,d.id,d.title);
  }
  daySelect.value=day;
  daySelect.onchange=()=>setDay(daySelect.value);
 }
 function setDay(next){
  day=allowedOrderDay(next)?next:'all';
  if(daySelect)daySelect.value=day;
  persist();paintAll();
 }
 function paintCalendar(){
  const note=byId('basketDayNote');if(!note)return;
  note.textContent=day==='all'?'Это дни отправки заказов, не даты доставки.':
   'В расчёте только поставщики на выбранный день: '+orderDayLabel(day)+'. Товары из списка не удаляются.';
 }
 function picker(){
  const old=pick.value,q=key(search.value),used=new Set(basket.map(r=>resolveId(r.id)));
  const found=[...catalog.values()].filter(p=>!used.has(p.id)&&(!q||key(p.label).includes(q)||p.names.some(n=>key(n).includes(q))))
   .sort((a,b)=>a.label.localeCompare(b.label,'ru'));
  pick.replaceChildren();option(pick,'',found.length?'Выберите товар':q?'Нет совпадений':catalog.size?'Все товары уже в списке':'Нет доступных товаров');
  for(const p of found)option(pick,p.id,p.label+' · '+p.base);
  if(found.some(p=>p.id===old))pick.value=old;
  else if(q&&found.length===1)pick.value=found[0].id;
  add.disabled=!pick.value||basket.length>=BASKET_LIMIT;pick.disabled=!found.length;
 }
 function field(label,opts={}){
  const l=el('label',label),x=el('input');x.inputMode='decimal';x.maxLength=24;x.value=opts.value||'';
  if(opts.placeholder)x.placeholder=opts.placeholder;
  l.append(x);return [l,x];
 }
 function paintLines(){
  lineHost.replaceChildren();
  byId('basketCount').textContent=basket.length+' / '+BASKET_LIMIT;
  if(!basket.length){lineHost.append(el('p','Добавьте товары из накладных. Здесь будет ваш список на закупку.','sub'));return;}
  for(const [i,r] of basket.entries()){
   const p=catalog.get(resolveId(r.id));
   const card=el('article','','basket-line'),what=el('div','','basket-line-name');
   const offers=activeQuotes(p?.quotes||[]);
   what.append(el('strong',p?.label||r.label),el('small',offers.length?supplierCount(offers.length):day==='all'?'Нет цены для этой позиции':'Нет цены на выбранный день'));
   const [l,x]=field('Нужно, '+(p?.base||r.base||'ед.'),{value:r.qty});
   x.setAttribute('aria-label','Количество: '+(p?.label||r.label));
   x.oninput=()=>{r.qty=validField(x.value);persist();queue();};
   const remove=button('✕',()=>{basket.splice(i,1);persist();paintAll();},'basket-remove');
   remove.setAttribute('aria-label','Убрать '+(p?.label||r.label));
   card.append(what,l,remove);lineHost.append(card);
  }
 }
 function paintTerms(){
  const host=byId('basketTermRows'),wanted=new Set(makeList().flatMap(r=>r.quotes.map(q=>conditionKey(q.vendor))));
  const list=[...vendors.entries()].filter(([id,name])=>matchesOrderDay(name,day)&&(!basket.length||wanted.has(id))).sort((a,b)=>a[1].localeCompare(b[1],'ru'));
  host.replaceChildren();
  if(!list.length)host.append(el('p','Условия появятся, когда в журнале есть цены поставщика.','sub'));
  for(const [id,name] of list){
   const t=terms.get(id)||{fee:'',minimum:''};
   const row=el('div','','basket-term'),h=el('strong',name);
   const [fl,f]=field('Доставка до 5 000 ₽',{value:t.fee,placeholder:'Не указана'});
   const [ml,m]=field('Минимум товаров, ₽',{value:t.minimum,placeholder:'Не задан'});
   f.setAttribute('aria-label','Доставка: '+name);m.setAttribute('aria-label','Минимум: '+name);
   const badge=el('p','','basket-term-status');
   const status=()=>{
    const weekday=orderDayLabel(orderDayOf(name)),minimum=amountInCents(t.minimum),fee=amountInCents(t.fee);
    const qualifier=minimum===null?'укажите минималку или 0':fee===null&&minimum<FREE_FROM_RUB*100?'ниже 5 000 ₽ доставка не указана':'условия заданы';
    badge.textContent=(weekday?'Отправка: '+weekday+' · ':'')+qualifier;
   };
   const change=()=>{t.fee=validField(f.value);t.minimum=validField(m.value);terms.set(id,t);persist();status();queue();};
   f.oninput=m.oninput=change;status();row.append(h,fl,ml,badge);host.append(row);
  }
 }
 function notice(title,copy,tone='info'){
  const card=el('div','','basket-notice');card.dataset.tone=tone;
  card.append(el('strong',title),el('p',copy,'sub'));return card;
 }
 const openTerms=()=>{termsBox.open=true;termsBox.scrollIntoView({block:'start',behavior:'smooth'});};
 function blockedOrder(panel){
  if(!drafts.available)return panel;

  const action=button('Подготовить заказы',()=>{},'order-inactive');action.disabled=true;
  panel.append(action);return panel;
 }
 function groupCard(group){
  const card=el('article','','basket-group'),top=el('div','','basket-group-head'),h=el('div');
  const weekday=orderDayLabel(orderDayOf(group.vendor));
  h.append(el('strong',group.vendor),el('small',(weekday?'Отправка: '+weekday+' · ':'')+'минимум '+rub(group.minimum)+' · доставка '+rub(group.fee)));
  top.append(h,el('strong',rub(group.total),'basket-money'));card.append(top);
  const body=el('ul','','basket-group-list');
  for(const p of group.items){
   const row=el('li','','basket-group-item'),detail=el('div');
   const src=p.docs.length?' · № '+p.docs.join(', '):'';
   const quantity=p.ordered>p.qty
    ?'Нужно '+fmt(p.qty)+' '+p.unit+' · заказать '+fmt(p.ordered)+' '+p.unit+' ('+fmt(p.packages)+' уп.)'
    :fmt(p.qty)+' '+p.unit+(p.packages?' · '+fmt(p.packages)+' уп.':'');
   detail.append(el('strong',p.name),el('small',quantity),el('small',money(p.price)+'/'+p.unit+' · '+dateLabel(p.date)+src));
   row.append(detail,el('b',rub(p.cost)));body.append(row);
  }
  card.append(body);return card;
 }
 function paintSavings(lines,estimateResult){
  const host=byId('basketSavings'),wasOpen=host.querySelector('.savings-baseline')?.open||false;
  const notesOpen=new Set([...host.querySelectorAll('.savings-option[open]')].map(x=>x.dataset.id));
  host.replaceChildren();host.hidden=!lines.length;if(!lines.length)return;
  const cut=basketSwitches(lines,preferred,terms,{freeFrom:FREE_FROM_RUB});
  const title=el('h2','Где можно сэкономить');title.id='basketSavingsTitle';host.append(title);
  if(cut.status==='quantity'){host.append(el('p','Укажите количество для каждой позиции.','sub'));return;}
  const basePanel=el('details','','savings-baseline');basePanel.open=wasOpen||cut.status==='choose';
  basePanel.append(el('summary','С кем сравниваем: обычный заказ'));
  basePanel.append(el('p','По умолчанию последний поставщик по накладной среди доступных в выбранный день. Можно указать другого.','sub'));
  for(const p of cut.products){
   const row=el('label',p.label,'savings-pick'),select=el('select');select.setAttribute('aria-label','Обычный поставщик: '+p.label);
   option(select,'',p.saved&&!p.from?'Не доступен в выбранный день':'Выберите поставщика');
   for(const q of p.offers)option(select,q.id,q.vendor+(q.date?' · '+dateLabel(q.date):''));
   select.value=p.from?.id||'';
   select.onchange=()=>{if(select.value){
    preferred.delete(p.id);preferred.set(p.id,select.value);
    if(preferred.size>BASKET_LIMIT)preferred.delete(preferred.keys().next().value);
   }else preferred.delete(p.id);
    const controls=[...basePanel.querySelectorAll('select')],pick=controls.indexOf(select);
    persist();paintResult();host.querySelectorAll('.savings-pick select')[pick]?.focus({preventScroll:true});
   };
   row.append(select);basePanel.append(row);
  }
  if(cut.status==='choose'){
   host.append(el('p','Выберите обычного поставщика для позиций без однозначной цены. Если его нет в списке, проверьте выбранный день.','sub savings-warning'),basePanel);return;
  }
  if(cut.status==='blocked'){
   const lines=cut.blocked.map(x=>x.vendor+': '+(x.reason==='minimum'?'до минималки не хватает '+rub(x.short):x.reason==='minimum-unknown'?'не указана минималка':'не указана стоимость доставки'));
   host.append(el('p','Обычный заказ нельзя посчитать: '+lines.join('; ')+'.','sub savings-warning'),button('Условия поставщиков',openTerms,'basket-edit-terms'),basePanel);return;
  }
  const baseline=el('div','','savings-baseline-total');
  baseline.append(el('span','Обычный заказ с доставкой'),el('strong',rub(cut.base.total)));host.append(baseline);
  if(cut.options.length){
   host.append(el('p','До трёх самых выгодных замен. Каждая рассчитана отдельно на весь заказ. Складывать суммы нельзя.','sub'));
   for(const option of cut.options){
    const one=el('details','','savings-option');one.dataset.id=option.id;one.open=notesOpen.has(option.id);
    const summary=el('summary'),label=el('span');label.append(el('strong',option.label),el('small',option.from.vendor+' → '+option.to.vendor));
    summary.append(label,el('b','−'+rub(option.saving)));one.append(summary);
    const detail=el('div','','savings-option-data'),quantity=fmt(option.qty)+' '+option.unit;
    detail.append(kv('Объём',quantity),kv('Новый итог',rub(option.after.total)),kv('Доставка до → после',rub(cut.base.delivery)+' → '+rub(option.after.delivery)),kv('Позиция до → после',rub(option.from.cost)+' → '+rub(option.to.cost)));
    if(option.to.ordered>option.qty||option.from.ordered>option.qty){
     detail.append(el('p','С округлением до упаковок: '+fmt(option.from.ordered)+' → '+fmt(option.to.ordered)+' '+option.unit+'.','sub savings-pack'));
    }
    one.append(detail);host.append(one);
   }
  }else{
   const text=cut.tested?'Среди проверенных вариантов отдельная замена не снижает общий итог.':cut.skipped?'Нет замены с подтверждёнными условиями.':'Для выбранных позиций нет других поставщиков.';
   host.append(el('p',text,'sub'));
  }
  if(cut.unknown)host.append(el('p','Часть вариантов не сравнивалась: не заданы минималка или доставка.','sub savings-warning'));
  if(estimateResult.status==='ok'&&cut.base.total>estimateResult.plan.total){
   host.append(el('p','План в верхней карточке дешевле обычного заказа на '+rub(cut.base.total-estimateResult.plan.total)+'.','sub savings-plan-note'));
  }
  host.append(el('p','Цены из последних накладных, не подтверждённые цены нового заказа.','sub savings-disclaimer'),basePanel);
 }
 function paintResult(){
  const lines=makeList(),r=estimateBasket(lines,terms,{freeFrom:FREE_FROM_RUB});paintSavings(lines,r);drafts.update(r.status==='ok'?r.plan:null);out.replaceChildren();
  if(r.status==='empty'){out.append(blockedOrder(notice('Результат закупки','Добавьте продукты и укажите количество.')));return;}
  if(r.status==='invalid'){out.append(blockedOrder(notice('Проверьте количество','Для весовых товаров укажите количество, для шт., уп., листов и пар — целые числа: '+r.invalid.join(', ')+'.','warn')));return;}
  if(r.status==='limit'){out.append(blockedOrder(notice('Список слишком большой','Оставьте не больше '+BASKET_LIMIT+' позиций.','warn')));return;}
  if(r.status==='search'){out.append(blockedOrder(notice('Нужен более короткий список','Не удалось найти полный вариант за один расчёт. Сократите список, чтобы проверить все варианты.','warn')));return;}
  if(r.status==='missing'){
   const panel=notice(day==='all'?'Пока нет всех цен':'Часть товаров не попала в этот день',
    (day==='all'?'Нет цены в нужной единице: ':'Нет подходящего поставщика на выбранный день: ')+r.missing.join(', ')+'.','warn');
   if(day!=='all')panel.append(button('Показать все дни',()=>setDay('all')));out.append(blockedOrder(panel));return;
  }
  const rough=r.goodsOnly!==null?' По одним ценам товаров выходит от '+rub(r.goodsOnly)+', без доставки и минималок.':'';
  if(r.status==='conditions'){
   const panel=notice('Нужны условия поставщиков','Для полного расчёта не хватает условий на: '+r.missingTerms.join(', ')+'.'+rough,'warn');
   panel.append(button('Указать доставку и минимум',openTerms));out.append(blockedOrder(panel));return;
  }
  if(r.status==='delivery'){
   const panel=notice('Нужна цена доставки ниже 5 000 ₽','Не указана доставка для: '+r.below.join(', ')+'.'+rough,'warn');
   panel.append(button('Указать доставку',openTerms));out.append(blockedOrder(panel));return;
  }
  if(r.status==='blocked'){
   const why=r.minima.length?r.minima.map(x=>x.vendor+': до минималки не хватает '+rub(x.short)).join('; ')+'.':'Для этого списка ни одно распределение не проходит все минималки.';
   const panel=notice('Заказ не проходит по условиям',why+rough,'blocked');
   panel.append(button('Проверить условия',openTerms));out.append(blockedOrder(panel));return;
  }
  const top=el('div','','basket-result-card'),header=el('div','','basket-result-caption');
  const groups=r.plan.groups,heading=el('div','','basket-plan-heading');
  heading.append(el('span',groups.length>1?'РАЗДЕЛИТЬ ЗАКАЗ':'РЕКОМЕНДУЕМЫЙ ПОСТАВЩИК'),el('h2',groups.length>1?supplierCount(groups.length):groups[0].vendor));
  const total=el('div','','basket-plan-total');total.append(el('span','ИТОГО'),el('strong',rub(r.plan.total)));
  header.append(heading,total);top.append(header);
  const stats=el('div','','basket-result-metrics');
  stats.append(kv('Товары',rub(r.plan.subtotal)),kv('Доставка',rub(r.plan.delivery)));top.append(stats);
  if(groups.length>1){
   const vendors=el('ul','','basket-plan-vendors');
   for(const v of groups){const line=el('li');line.append(el('span',v.vendor),el('strong',rub(v.total)));vendors.append(line);}
   top.append(vendors);
  }
  if(r.unknown.length||r.unknownFee.length)top.append(el('p','Часть предложений не учтена: не заданы условия.','sub basket-plan-warning'));
  if(!r.plan.exact)top.append(el('p','Лучший из проверенных вариантов; не все комбинации перебраны.','sub basket-plan-warning'));
  if(drafts.available)top.append(button('Подготовить заказы',()=>{
   const fresh=estimate();
   if(fresh.status!=='ok'){paintResult();return;}
   drafts.open(fresh.plan);
  },'primary order-cta'));
  const more=el('details','','basket-plan-more');
  more.append(el('summary','Состав заказа и условия'));
  if(r.one&&r.one.total>r.plan.total){
   more.append(el('p','На '+rub(r.one.total-r.plan.total)+' дешевле, чем купить всё у «'+r.one.vendor+'».','basket-result-delta'));
  }
  if(!r.one)more.append(el('p','Ни один поставщик не покрывает весь список и минимальный заказ.','sub'));
  if(r.unknown.length)more.append(notice('Не для всех заданы минималки','Укажите условия: '+r.unknown.join(', ')+'.','warn'));
  if(r.unknownFee.length)more.append(notice('Не учтена неизвестная доставка ниже порога',r.unknownFee.join(', ')+'.','warn'));
  for(const v of groups)more.append(groupCard(v));
  more.append(button('Изменить условия доставки',openTerms,'basket-edit-terms'));
  top.append(more);out.append(top);
  more.append(el('p','Цены из последних накладных. При известной фасовке расчёт округляет до целых упаковок.','sub basket-caveat'));
 }
 function queue(){clearTimeout(timer);timer=setTimeout(paintResult,110);}
 function paintAll(){paintCalendar();picker();paintLines();paintTerms();paintResult();}
 pick.onchange=()=>{add.disabled=!pick.value||basket.length>=BASKET_LIMIT;};search.oninput=picker;
 add.onclick=()=>{
  const p=catalog.get(pick.value);if(!p||basket.length>=BASKET_LIMIT)return;
  if(basket.some(r=>resolveId(r.id)===p.id))return;
  basket.push({id:p.id,label:p.label,base:p.base,qty:'1'});search.value='';msg.textContent='';
  persist();paintAll();
 };
 loadCalendar();
 return {update(g,rows){
  resolveId=g.root;const all=new Map();vendors=new Map();
  for(const r of rows){
   const id=itemKey(r);if(!all.has(id))all.set(id,[]);all.get(id).push(r);
   vendors.set(conditionKey(r.vendor),r.vendor);
  }
  catalog=new Map([...all].map(([id,rs])=>{
   const p=g.products.get(id);
   const quotes=latestByVendor(rs,id).map(q=>{
    const dates=rs.filter(r=>key(r.vendor)===key(q.vendor)&&r.date===q.date);
    const sizes=[...new Set(dates.map(r=>r.pack&&r.packUnit===q.base?r.pack:0))];
    return {...q,step:sizes.length===1?sizes[0]:0};
   });
   return [id,{id,label:p?.label||rs[0].name,base:rs[0].base,names:[...new Set(rs.map(r=>r.name))],quotes}];
  }));
  clearTimeout(timer);paintAll();
 }};
}
