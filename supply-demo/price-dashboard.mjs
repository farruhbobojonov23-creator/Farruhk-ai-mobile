import {dateLabel,money,fmt} from './journal-core.mjs?v=6';
const dom=(tag,content='',cls='')=>{const el=document.createElement(tag);el.textContent=content;el.className=cls;return el;};
const button=(text,action,cls='')=>{const b=dom('button',text,cls);b.type='button';b.onclick=action;return b;};
const percent=x=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}).format(x)+'%';
const byUnit=(v,u)=>money(v)+'/'+u;
const plural=new Intl.PluralRules('ru-RU');
const suppliers=n=>({one:'поставщик',few:'поставщика',many:'поставщиков',other:'поставщика'})[plural.select(n)];
function metric(label,value,kind){
 const el=dom('div','',kind?'pulse-kpi '+kind:'pulse-kpi');
 el.append(dom('span',label),dom('strong',fmt(value)));return el;
}
function offer(r,type,tag){
 const el=dom('div','','pulse-offer '+type);
 el.append(dom('span',tag,'pulse-tag'),dom('span',r.vendor,'pulse-vendor'));
 el.append(dom('strong',byUnit(r.price,r.base),'pulse-price'));
 el.append(dom('span',dateLabel(r.date),'pulse-date'));
 return el;
}
function vendorDetail(r,p){
 const gap=Math.round((r.price-p.best.price)*100)/100;
 const row=dom('li','','pulse-vendor-detail');
 const left=dom('div',''),right=dom('div','','pulse-vendor-amount');
 left.append(dom('strong',r.vendor),dom('small',dateLabel(r.date)+' · № '+r.docs.join(', ')));
 right.append(dom('strong',byUnit(r.price,p.base)));
 if(p.comparable)right.append(dom('small',gap>0?'+'+byUnit(gap,p.base)+' к меньшей цене':'Лучшая цена'));
 row.append(left,right);return row;
}
// Compare only observed dates for one supplier; no placeholder history.
function changeGraphic(change){
 const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 76 24');svg.setAttribute('aria-hidden','true');
 svg.setAttribute('class','pulse-change-art');
 const y0=change.delta>0?18:change.delta<0?6:12, y1=24-y0;
 function part(tag,attrs){const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);svg.append(el);}
 part('path',{d:`M4,${y0} L72,${y1} V23 H4 Z`,class:'pulse-change-fill'});
 part('path',{d:`M4,${y0} L72,${y1}`,class:'pulse-change-line'});
 part('circle',{cx:4,cy:y0,r:2});part('circle',{cx:72,cy:y1,r:2.4});
 return svg;
}
function icon(kind){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('class','price-icon');
 const path=document.createElementNS(ns,'path');path.setAttribute('d',{
  shop:'M4 10v10h16V10M3 9l2-5h14l2 5c0 2-3 3-4 1-1 2-4 2-5 0-1 2-4 2-5 0-1 2-4 1-4-1Zm6 11v-5h6v5',
  check:'m6 12 4 4 8-9',
  scale:'M12 3v17m-5 0h10M5 6h14M5 6l-3 7h6L5 6Zm14 0-3 7h6l-3-7Z'
 }[kind]);svg.append(path);
 return svg;
}
function compareArt(p){
 const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 116 74');svg.setAttribute('class','lead-compare-art');svg.setAttribute('aria-hidden','true');
 const draw=(d,cls)=>{const e=document.createElementNS(ns,'path');e.setAttribute('d',d);e.setAttribute('class',cls);svg.append(e);};
 const defs=document.createElementNS(ns,'defs');
 for(const [id,x2,y2,stops] of [
  ['lead-face','1','1',[['0%','#d3acff',.86],['30%','#7851b1',.72],['68%','#2b163d',.91],['100%','#9c64d7',.7]]],
  ['lead-cap','1','0',[['0%','#412356',.83],['48%','#a36ce2',.7],['100%','#f3dcff',.94]]],
  ['lead-side','0','1',[['0%','#7d48b4',.82],['44%','#1b1030',.96],['100%','#6338a1',.84]]]
 ]){
  const grad=document.createElementNS(ns,'linearGradient');
  for(const [k,v] of Object.entries({id,x1:'0',y1:'0',x2,y2}))grad.setAttribute(k,v);
  for(const [o,c,a] of stops){
   const stop=document.createElementNS(ns,'stop');stop.setAttribute('offset',o);stop.setAttribute('stop-color',c);stop.setAttribute('stop-opacity',a);grad.append(stop);
  }
  defs.append(grad);
 }
 svg.append(defs);
 draw('M8 62h91l14-10H25Z','lead-chart-base');
 const max=p.high.price;
 for(const [x,price] of [[20,p.best.price],[64,max]]){
   const h=Math.max(2,Math.round(39*price/max)),y=57-h;
   draw(`M${x} ${y}h28v${h}h-28Z`,'lead-chart-front');
   draw(`M${x} ${y}l13-10h28l-13 10Z`,'lead-chart-top');
   draw(`M${x+28} ${y}l13-10v${h}l-13 10Z`,'lead-chart-side');
 }
 return svg;
}
function productCard(p,openLink,lead=false,analytics){
 const art=dom('article','','pulse-product'+(p.comparable&&p.gap>0?' has-spread':'')+(lead?' is-lead':''));
 const head=dom('div','','pulse-product-head');
 const title=dom('div','','pulse-title');title.append(dom('h3',p.label));
 const vendorNumber=fmt(p.vendors.length)+' '+suppliers(p.vendors.length);
 if(!lead)title.append(dom('small',vendorNumber+' · ₽/'+p.base));
 const spread=dom('div','','pulse-spread');
 if(p.comparable){
  spread.classList.add(p.gap>0?'up':'equal');
  spread.append(dom('small',p.gap>0?'РАЗНИЦА':'БЕЗ РАЗНИЦЫ'),dom('strong',byUnit(p.gap,p.base)));
  if(p.gap>0&&p.pct!=null)spread.append(dom('span','+'+percent(p.pct)));
 }else spread.append(dom('small',p.mismatchedUnits.length?'РАЗНЫЕ ЕД.':'БЕЗ ПАРЫ'));
 if(lead&&p.gap>0){
  const price=dom('div','','lead-difference');
  price.append(dom('small','РАЗНИЦА В ЦЕНЕ'),dom('strong',byUnit(p.gap,p.base)));
  if(Number.isFinite(p.pct))price.append(dom('span','+'+percent(p.pct)+' к меньшей цене'));
  head.append(price,title,compareArt(p));
 }else head.append(title,spread);
 art.append(head);
 const offerRow=dom('div','','pulse-offers'+(p.comparable?'':' one'));
 offerRow.append(offer(p.best,p.comparable?(p.gap>0?'lower':'equal-first'):'only',p.comparable?(p.gap>0?'↓ ДЕШЕВЛЕ':'ЦЕНА'):'ПОСЛЕДНЯЯ ЦЕНА'));
 if(p.comparable)offerRow.append(offer(p.high,p.gap>0?'higher':'same',p.gap>0?'↑ ДОРОЖЕ':'ЦЕНА'));
 if(lead)for(const quote of offerRow.children)quote.prepend(icon('shop'));
 art.append(offerRow);
 if(lead&&p.comparable){
  const matched=dom('div','','lead-match-status'),circle=dom('span','','lead-match-check');
  circle.append(icon('check'));
  matched.append(circle,dom('strong','Цены сопоставлены'),dom('small',vendorNumber));art.append(matched);
 }
 if(p.mismatchedUnits.length)art.append(dom('p','В накладных разные единицы: '+p.mismatchedUnits.join(' и ')+'. Такие цены не смешиваются.','pulse-unit-note'));
 const details=dom('details','','pulse-details');
 details.append(dom('summary',p.comparable?'Все поставщики и накладные':'Накладная и сопоставление'));
 const list=dom('ul','','pulse-vendor-list');
 for(const r of p.vendors)list.append(vendorDetail(r,p));details.append(list);
 const changes=analytics?.timeline?.get(p.id)||[];
 if(changes.length){
  const trends=dom('div','','pulse-trends');trends.append(dom('h4','История цены по поставщикам'));
  for(const c of changes)trends.append(moverCard(c,false));
  details.append(trends);
 }
 if(!p.comparable)details.append(button('Связать другое написание',()=>openLink(p.id),'pulse-link-small'));
 art.append(details);return art;
}
function moverCard(c,includeName=true){
 const details=dom('details','','mover-card'),header=dom('summary');
 const what=dom('span','','mover-name');
 if(includeName)what.append(dom('strong',c.label),dom('small',c.vendor));
 else what.append(dom('strong',c.vendor));
 const mark=c.delta>0?'+':c.delta<0?'−':'';
 const difference=dom('span',mark+byUnit(Math.abs(c.delta),c.base),'mover-difference');
 difference.dataset.tone=c.delta>0?'up':c.delta<0?'down':'same';
 if(Number.isFinite(c.pct))difference.append(dom('small',mark+percent(Math.abs(c.pct))));
 header.append(what,difference);details.append(header);
 const numbers=dom('div','','mover-latest');
 numbers.append(dom('strong',byUnit(c.earlier,c.base)+' → '+byUnit(c.latest,c.base)),changeGraphic(c),dom('small',dateLabel(c.prevDate)+' → '+dateLabel(c.lastDate)));
 details.append(numbers);
 const list=dom('ul','','mover-history');
 for(const n of c.records){const item=dom('li');item.append(dom('span',dateLabel(n.date)),dom('strong',byUnit(n.price,c.base)));list.append(item);}
 if(c.records.length>2)details.append(dom('h4','Последние цены по датам'),list);
 return details;
}
function renderMovers(movers,metrics,host,analytics,products){
 if(!movers||!host||!metrics)return;
 movers.hidden=metrics.hidden=!products.length;host.replaceChildren();metrics.replaceChildren();if(!products.length)return;
 const tabs=[['up','Подорожали','↑'],['down','Подешевели','↓'],['same','Без изменений','＝']];
 let direction='',expanded=false;
 const draw=()=>{
  host.replaceChildren();metrics.replaceChildren();
  const group=dom('div','','mover-toggles');group.setAttribute('role','group');group.setAttribute('aria-label','Изменения цены');
  for(const [id,label,symbol] of tabs){
   const b=button('',()=>{direction=direction===id?'':id;expanded=false;draw();metrics.querySelector('[data-direction="'+id+'"]')?.focus({preventScroll:true});movers.scrollIntoView({block:'nearest'});});
   b.dataset.direction=id;b.setAttribute('aria-pressed',String(direction===id));b.append(dom('small',label),dom('strong',symbol+' '+fmt(analytics[id].length)));group.append(b);
  }
  metrics.append(group);host.append(dom('p','Одна позиция у одного поставщика. Сравнение с его предыдущей накладной, даже если она раньше выбранного периода.','sub mover-note'));
  const found=direction?analytics[direction]:[analytics.up[0],analytics.down[0]].filter(Boolean);
  if(!found.length){
   const hasHistory=tabs.some(([id])=>analytics[id].length);
   host.append(dom('p',!hasHistory?'Динамика появится после второй поставки того же товара у одного поставщика.':direction?'По этому фильтру нет записей.':'По повторным поставкам цены не изменились.','sub mover-empty'));return;
  }
  const items=dom('div','','mover-items');
  for(const c of found.slice(0,expanded?found.length:4))items.append(moverCard(c));
  host.append(items);
  if(found.length>4)host.append(button(expanded?'Показать первые 4':'Все изменения · '+fmt(found.length),()=>{expanded=!expanded;draw();host.querySelector('.mover-more')?.focus({preventScroll:true});},'mover-more'));
 };
 draw();
}
export function renderPriceDashboard(nodes,products,filter,onFilter,openLink,analytics){
 const {stats,filters,list,lead,status,filterSummary,movers,moverMetrics,moverBody}=nodes;
 renderMovers(movers,moverMetrics,moverBody,analytics,products);
 stats.replaceChildren();filters.replaceChildren();list.replaceChildren();lead?.replaceChildren();status?.replaceChildren();
 const compared=products.filter(p=>p.comparable),gap=compared.filter(p=>p.gap>0);
 const single=products.filter(p=>!p.comparable);
 stats.append(metric('С разницей',gap.length,'highlight'),metric('Сопоставлено',compared.length),metric('Без пары',single.length));
 const opts=[['compare','Сравнение',compared.length],['all','Все товары',products.length],['single','Без пары',single.length]];
 for(const [k,label,count] of opts){
  const b=button(label+' · '+count,()=>onFilter(k),'pulse-chip');
  b.dataset.filter=k;b.setAttribute('aria-pressed',String(k===filter));filters.append(b);
 }
 if(filterSummary)filterSummary.textContent=opts.find(([k])=>k===filter)?.[1]||'';
 const shown=filter==='all'?products:filter==='single'?single:compared;
 const spotlight=lead&&filter!=='single'&&shown[0]?.comparable?shown[0]:null;
 if(lead)lead.hidden=!spotlight;
 if(spotlight)lead.append(productCard(spotlight,openLink,true,analytics));
 if(status&&single.length&&filter!=='single'){
  const jump=button('',()=>onFilter('single',true),'price-status-line');
  jump.append(icon('scale'),dom('span','Без пары'),dom('strong',fmt(single.length)),dom('span','›','price-status-arrow'));
  status.append(jump);
 }
 const rest=spotlight?shown.slice(1):shown;
 if(!shown.length){
  const panel=dom('div','','pulse-empty');
  panel.append(dom('strong',!products.length?'За этот период нет закупок':filter==='single'?'У всех товаров есть с чем сравнить':'Пока нет сопоставимых цен'));
  panel.append(dom('p',!products.length?'Добавьте накладную или выберите другой период.':
   filter==='single'?'Откройте сводку, чтобы увидеть разницу.':'Когда один товар появится у двух поставщиков, здесь сразу будет видно, у кого дешевле.'));
  if(filter==='compare'&&single.length)panel.append(button('Показать товары без пары',()=>onFilter('single')));
  list.append(panel);return;
 }
 if(!rest.length)return;
 if(filter!=='single'){
  const note=dom('p','Сверху товары с наибольшей разницей в %. Сравниваются последние цены за одну и ту же единицу.','pulse-hint');
  list.append(note);
 }
 if(filter!=='single'&&rest.some(p=>p.comparable)){
  const head=dom('div','','pulse-table-head');
  ['Товар','Дешевле','Дороже','Разница'].forEach(t=>head.append(dom('span',t)));list.append(head);
 }
 for(const p of rest)list.append(productCard(p,openLink,false,analytics));
}
