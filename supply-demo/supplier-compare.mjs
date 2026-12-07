import {key,money,dateLabel} from './journal-core.mjs?v=6';
import {priceOverview} from './product-match.mjs?v=2';
const make=(tag,text='',cls='')=>{const node=document.createElement(tag);node.className=cls;node.textContent=text;return node;};
const byId=id=>document.getElementById(id);
const STORAGE='supply-compared-product';
const visiblePrice=n=>Math.round((n+Number.EPSILON)*100);
function sessionRead(){try{return sessionStorage.getItem(STORAGE)||'';}catch{return '';}}
function sessionWrite(id){try{sessionStorage.setItem(STORAGE,id);}catch{}}
export function mountSupplierCompare(){
 const pick=byId('comparePick'),product=byId('compareProduct'),result=byId('compareResult');
 const dialog=byId('compareChooser'),search=byId('compareSearch'),choices=byId('compareChoices');
 let selected=sessionRead(),catalog=[],items=new Map(),names=new Map();
 const unitBy=n=>n==='шт'?'штуку':n==='уп'?'упаковку':n;
 function render(){
  const p=items.get(selected);
  product.textContent=p?p.label:'Выбрать товар';pick.disabled=!catalog.length;
  result.replaceChildren();
  if(!p){result.append(make('p','Пока нет товаров. Добавьте накладную в «Приёмке».','compare-note'));return;}
  const table=make('table','','compare-table');
  table.setAttribute('aria-label','Последние цены: '+p.label);
  const head=table.createTHead().insertRow(),body=table.createTBody();
  const vendor=make('th','Поставщик'),price=make('th','Цена за '+unitBy(p.base));
  vendor.scope=price.scope='col';head.append(vendor,price);
  const lowest=visiblePrice(p.best.price),hasRange=p.vendors.length>1&&visiblePrice(p.high.price)>lowest;
  for(const r of p.vendors){
   const row=body.insertRow(),name=make('th',r.vendor),value=row.insertCell();
   name.scope='row';row.prepend(name);value.append(make('strong',money(r.price)));
   if(hasRange&&visiblePrice(r.price)===lowest){value.classList.add('compare-low');value.querySelector('strong').setAttribute('aria-label','Ниже по последним накладным: '+money(r.price));}
   if(r.date)name.append(make('small',dateLabel(r.date)));
  }
  const wrap=make('div','','compare-table-frame');wrap.append(table);result.append(wrap);
  let note='Цены из последних накладных.';
  if(p.vendors.length===1)note='Пока один поставщик по этому товару.';
  else if(!hasRange)note='Цены одинаковые.';
  if(p.mismatchedUnits.length)note+=' Цены в разных единицах показаны отдельно.';
  result.append(make('p',note,'compare-note'));
 }
 function renderChoices(){
  const term=key(search.value);
  const found=catalog.filter(p=>!term||key(p.label).includes(term)||[...(names.get(p.id)||[])].some(v=>v.includes(term)));
  choices.replaceChildren();
  if(!found.length){choices.append(make('p','Ничего не найдено. Попробуйте другое название.','compare-note'));return;}
  for(const p of found.slice(0,100)){
   const b=make('button','','compare-choice');b.type='button';b.setAttribute('aria-pressed',String(selected===p.id));
   b.append(make('span',p.label),make('small',p.base));
   b.onclick=()=>{selected=p.id;sessionWrite(selected);render();dialog.close();};
   choices.append(b);
  }
  if(found.length>100)choices.append(make('p','Уточните название, чтобы сузить список.','compare-note'));
 }
 pick.onclick=()=>{search.value='';renderChoices();dialog.showModal();};
 byId('compareClose').onclick=()=>dialog.close();
 search.oninput=renderChoices;
 search.onkeydown=e=>{if(e.key==='Enter'&&choices.querySelectorAll('button').length===1){e.preventDefault();choices.querySelector('button').click();}};
 return {update(graph,rows){
  const byScore=priceOverview(rows,graph);items=new Map(byScore.map(p=>[p.id,p]));
  names=new Map();
  for(const row of rows){if(!names.has(row.productKey))names.set(row.productKey,new Set());names.get(row.productKey).add(key(row.name));}
  catalog=[...byScore].sort((a,b)=>a.label.localeCompare(b.label,'ru')||a.base.localeCompare(b.base,'ru'));
  selected=(selected&&graph.root(selected))||'';
  if(!items.has(selected))selected=byScore[0]?.id||'';
  render();if(dialog.open)renderChoices();
 }};
}
