import {dateLabel,money,fmt,vendorChanges} from './journal-core.mjs?v=6';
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
function productCard(p,openLink){
 const art=dom('article','','pulse-product'+(p.comparable&&p.gap>0?' has-spread':''));
 const head=dom('div','','pulse-product-head');
 const title=dom('div','','pulse-title');title.append(dom('h3',p.label),dom('small',fmt(p.vendors.length)+' '+suppliers(p.vendors.length)+' · ₽/'+p.base));
 const spread=dom('div','','pulse-spread');
 if(p.comparable){
  spread.classList.add(p.gap>0?'up':'equal');
  spread.append(dom('small',p.gap>0?'РАЗНИЦА':'БЕЗ РАЗНИЦЫ'),dom('strong',byUnit(p.gap,p.base)));
  if(p.gap>0&&p.pct!=null)spread.append(dom('span','+'+percent(p.pct)));
 }else spread.append(dom('small',p.mismatchedUnits.length?'РАЗНЫЕ ЕД.':'БЕЗ ПАРЫ'));
 head.append(title,spread);art.append(head);
 const offerRow=dom('div','','pulse-offers'+(p.comparable?'':' one'));
 offerRow.append(offer(p.best,p.comparable?(p.gap>0?'lower':'equal-first'):'only',p.comparable?(p.gap>0?'↓ ДЕШЕВЛЕ':'ЦЕНА'):'ПОСЛЕДНЯЯ ЦЕНА'));
 if(p.comparable)offerRow.append(offer(p.high,p.gap>0?'higher':'same',p.gap>0?'↑ ДОРОЖЕ':'ЦЕНА'));
 art.append(offerRow);
 if(p.mismatchedUnits.length)art.append(dom('p','В накладных разные единицы: '+p.mismatchedUnits.join(' и ')+'. Такие цены не смешиваются.','pulse-unit-note'));
 const details=dom('details','','pulse-details');
 details.append(dom('summary',p.comparable?'Все поставщики и накладные':'Накладная и сопоставление'));
 const list=dom('ul','','pulse-vendor-list');
 for(const r of p.vendors)list.append(vendorDetail(r,p));details.append(list);
 const changes=vendorChanges(p.rows,p.id);
 if(changes.length){
  const trends=dom('div','','pulse-trends');trends.append(dom('h4','Как менялась цена у поставщика'));
  for(const c of changes){
   const row=dom('div','','pulse-trend'),delta=c.pct==null?'':(c.pct>0?'+':'')+percent(c.pct);
   row.append(dom('span',c.vendor),dom('strong',money(c.earlier)+' → '+byUnit(c.latest,p.base)));
   if(delta)row.append(dom('small',delta+' · '+dateLabel(c.prevDate)+' → '+dateLabel(c.lastDate)));
   if(Number.isFinite(c.delta))row.append(changeGraphic(c));
   trends.append(row);
  }
  details.append(trends);
 }
 if(!p.comparable)details.append(button('Связать другое написание',()=>openLink(p.id),'pulse-link-small'));
 art.append(details);return art;
}
export function renderPriceDashboard(nodes,products,filter,onFilter,openLink){
 const {stats,filters,list}=nodes;stats.replaceChildren();filters.replaceChildren();list.replaceChildren();
 const compared=products.filter(p=>p.comparable),gap=compared.filter(p=>p.gap>0);
 const single=products.filter(p=>!p.comparable);
 stats.append(metric('С разницей',gap.length,'highlight'),metric('Сопоставлено',compared.length),metric('Без пары',single.length));
 const opts=[['compare','Сравнение',compared.length],['all','Все',products.length],['single','Без пары',single.length]];
 for(const [k,label,count] of opts){
  const b=button(label+' · '+count,()=>onFilter(k),'pulse-chip');
  b.dataset.filter=k;b.setAttribute('aria-pressed',String(k===filter));filters.append(b);
 }
 const shown=filter==='all'?products:filter==='single'?single:compared;
 if(!shown.length){
  const panel=dom('div','','pulse-empty');
  panel.append(dom('strong',!products.length?'За этот период нет закупок':filter==='single'?'У всех товаров есть с чем сравнить':'Пока нет сопоставимых цен'));
  panel.append(dom('p',!products.length?'Добавьте накладную или выберите другой период.':
   filter==='single'?'Откройте сводку, чтобы увидеть разницу.':'Когда один товар появится у двух поставщиков, здесь сразу будет видно, у кого дешевле.'));
  if(filter==='compare'&&single.length)panel.append(button('Показать товары без пары',()=>onFilter('single')));
  list.append(panel);return;
 }
 if(filter!=='single'){
  const note=dom('p','Сверху товары с наибольшей разницей в %. Сравниваются последние цены за одну и ту же единицу.','pulse-hint');
  list.append(note);
 }
 if(filter!=='single'&&shown.some(p=>p.comparable)){
  const head=dom('div','','pulse-table-head');
  ['Товар','Дешевле','Дороже','Разница'].forEach(t=>head.append(dom('span',t)));list.append(head);
 }
 for(const p of shown)list.append(productCard(p,openLink));
}
