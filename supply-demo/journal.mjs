import {looksWarehouseShot,scanWarehouseShot} from './scan-screenshot.mjs?v=9';
import {clean,key,number,units,money,fmt,localDate,dateLabel,invoiceKey,emptyRow,rowData,validate,parseScan,purchases,windowFrom} from './journal-core.mjs?v=6';
import {parseInvoiceOcr, previewCandidate, wipeGrid, deskew, isEastWest} from './scan-table.mjs?v=6';
import {packUnits,packaged,inferPack} from './pack-units.mjs?v=3';
import {readImport} from './scan-import.mjs?v=1';
import {startOcr,startCompatibilityOcr} from './ocr-runtime.mjs?v=3';
import {productGraph,validLinks,priceOverview} from './product-match.mjs?v=2';
import {renderPriceDashboard} from './price-dashboard.mjs?v=4';
import {mountSupplierCompare} from './supplier-compare.mjs?v=1';
import {summarizeSpend,priceAnalytics} from './supply-analytics.mjs?v=1';
const productCompareView=mountSupplierCompare();
let paperModules;
function paperReaders(){
 return paperModules??=Promise.all([
  import('./scan-upd.mjs?v=6'),
  import('./scan-virgo.mjs?v=3'),
  import('./scan-grid-new.mjs?v=2'),
  import('./scan-alidi.mjs?v=1'),
  import('./scan-shanghai-v2.mjs?v=1'),
  import('./scan-marr.mjs?v=1'),
  import('./scan-flex-grid.mjs?v=5'),
  import('./scan-standard-v2.mjs?v=1'),
 ]).catch(error=>{paperModules=null;throw error;});
}
const $=id=>document.getElementById(id);
if($('scanBuild'))$('scanBuild').textContent=' · Версия 36';
const elem=(tag,text='',cls='')=>{const x=document.createElement(tag);x.textContent=text;x.className=cls;return x;};
const byIdb=(req)=>new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
const dbReady=new Promise((resolve,reject)=>{
 const req=indexedDB.open('farruh-supply-journal',1);
 req.onupgradeneeded=()=>{const db=req.result;
  const bills=db.createObjectStore('invoices',{keyPath:'id'});bills.createIndex('image','hash',{unique:true});
  db.createObjectStore('photos');};
 req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
});
const getData=async()=>byIdb((await dbReady).transaction('invoices').objectStore('invoices').getAll());
let cache=[],rows=[],photos=[],pageIndex=0,photoUrl='',generation=0,scanning=false,saving=false,ocrLib,activePage='journal';
let warehouseEditor=false,warehouseProof=null,warehouseManual=false;
const cents=n=>Math.round(n*100);
let pagesUnverified=false,lastScanHeader={},hideReliable=false,triage=false,batchEligible=false,editorMode='manual',rowOpen=new WeakMap();
const LINK_STORE='farruh-supply-product-links-v1';
let links=[];try{links=validLinks(JSON.parse(localStorage.getItem(LINK_STORE)||'[]'));}catch{}
function graph(){return productGraph(purchases(cache),links);}
const points=['journal','prices','buy'];
const report=(msg)=>{$('appStatus').textContent=msg;};
const state=(msg,tone='invalid')=>{const box=$('formStatus');box.textContent=msg;box.dataset.tone=tone;};
function option(select,value,label){select.append(new Option(label,value));}
function button(label,fn,cls=''){const b=elem('button',label,cls);b.type='button';b.onclick=fn;return b;}
function card(title,detail,klass='card'){
 const x=elem('div','',klass);
 if(title)x.append(elem('h3',title));if(detail)x.append(elem('p',detail,'sub'));return x;
}
function stat(host,label,value){const x=elem('div','','card');x.append(elem('small',label),elem('strong',value));host.append(x)}
function summaryTotal(invoice){return invoice.rows.reduce((n,r)=>n+rowData(r).sum,0);}
function currentPeriod(period){
 if(period==='all')return [...cache];
 const now=new Date(),today=localDate(now);
 const start=period==='lastmonth'?localDate(new Date(now.getFullYear(),now.getMonth()-1,1)):windowFrom(period,now);
 const end=period==='lastmonth'?localDate(new Date(now.getFullYear(),now.getMonth(),0)):today;
 return cache.filter(d=>!start||(d.date>=start&&d.date<=end));
}
function paintPages(){
 if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl='';
 const page=photos[pageIndex],host=$('photoPages');
 host.replaceChildren();host.hidden=!page;
 $('figure').hidden=$('readPhoto').hidden=!page;
 $('browsePhoto').textContent=page?'Добавить страницу':'Выбрать фото';
 if(!page){
  $('preview').removeAttribute('src');$('zoomedPhoto').removeAttribute('src');return;
 }
 photoUrl=URL.createObjectURL(page);$('preview').src=photoUrl;
 $('photoName').textContent=photos.length>1?'Страница '+(pageIndex+1)+' из '+photos.length:page.name;
 photos.forEach((_,i)=>{
  const el=button('Стр. '+(i+1),()=>{pageIndex=i;paintPages();});
  el.setAttribute('aria-pressed',String(i===pageIndex));host.append(el);
 });
 host.append(button('Убрать страницу',()=>{
  if(saving)return;
  photos.splice(pageIndex,1);pageIndex=Math.max(0,Math.min(pageIndex,photos.length-1));
  invalidateScan();paintPages();
  $('scanStatus').textContent=photos.length?'Набор страниц изменён. Нажмите «Распознать» ещё раз.':'Фото убрано. Добавьте его или заполните накладную вручную.';
 }));
}
let autoScanTimer=null,queuedScan=false,pageProof=null,abortActiveScan=null,spareScan=null,spareTimer=null;
function autoScan(){
 clearTimeout(autoScanTimer);
 autoScanTimer=setTimeout(()=>{if(!$('editor').open||!photos.length)return;if(scanning)queuedScan=true;else $('readPhoto').click();},750);
}
function clearPhoto(){warehouseEditor=false;warehouseProof=null;warehouseManual=false;$('warehouseTotalCheck').hidden=true;$('confirmWarehouseTotal').checked=false;$('expected').readOnly=false;abortActiveScan?.();clearTimeout(autoScanTimer);queuedScan=false;pageProof=null;$('pairConfirmation').hidden=true;$('confirmPages').checked=false;photos=[];pageIndex=0;pagesUnverified=false;lastScanHeader={};paintPages();}
function invalidateScan(){
 warehouseEditor=false;warehouseProof=null;warehouseManual=false;$('warehouseTotalCheck').hidden=true;$('confirmWarehouseTotal').checked=false;$('expected').readOnly=false;
 ++generation;abortActiveScan?.();
 for(const [k,value] of Object.entries(lastScanHeader))if($(k).value===value)$(k).value='';
 lastScanHeader={};batchEligible=false;hideReliable=false;triage=false;pageProof=null;$('manualFromScan').hidden=true;$('scanKind').hidden=true;$('readPhoto').textContent='Распознать';
 rows=rows.filter(r=>!r.scanOrigin);if(!rows.length)rows=[emptyRow()];
 pagesUnverified=photos.length>1||(pagesUnverified&&photos.length>0);
 $('pairConfirmation').hidden=true;$('confirmPages').checked=false;
 $('scanCandidates').hidden=true;$('scanCandidates').replaceChildren();
 $('ocrDetails').hidden=true;redrawRows();state('');
}
function refreshSuggestions(){
 const vendors=[...new Set(cache.map(d=>d.vendor))].sort((a,b)=>a.localeCompare(b,'ru'));
 $('vendors').replaceChildren();
 for(const v of vendors)option($('vendors'),v,v);
}
async function viewPhoto(id,host,b){
 try{
  const stored=await byIdb((await dbReady).transaction('photos').objectStore('photos').get(id));
  const blobs=(Array.isArray(stored)?stored:[stored]).filter(v=>v instanceof Blob);
  if(!blobs.length){b.textContent='Фото не сохранено';return;}
  const gallery=elem('div','','saved-pages');
  blobs.forEach((blob,i)=>{
   const img=elem('img','','thumb');img.alt=blobs.length>1?'Фото страницы '+(i+1):'Фото сохранённой накладной';
   const url=URL.createObjectURL(blob);img.src=url;img.onload=img.onerror=()=>URL.revokeObjectURL(url);gallery.append(img);
  });
  host.append(gallery);b.remove();
 }catch{report('Не удалось открыть сохранённое фото.');}
}
const unitRate=(r)=>money(r.price)+'/'+r.base;
const perUnit={кг:'Цена за кг',л:'Цена за литр',шт:'Цена за штуку',уп:'Цена за упаковку',лист:'Цена за лист',пар:'Цена за пару'};
const exactMoney=new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',minimumFractionDigits:2,maximumFractionDigits:2});
const receiptMoney=(v)=>exactMoney.format(v);
function priceFacts(r){
 if(!r.unit||!(r.qty>0)||!(r.sum>=0))return [];
 const countUnit=r.pack?(r.unit==='уп'?'уп.':'шт.'):(r.unit==='уп'?'уп.':r.unit);
 const facts=[['Купили',fmt(r.qty)+' '+countUnit]];
 if(r.pack){facts.push(['В одной упаковке',fmt(r.pack)+' '+r.packUnit],['Всего',fmt(r.converted)+' '+r.base],['Цена за упаковку',money(r.invoicePrice)]);}
 facts.push([perUnit[r.base]??'Цена за единицу',money(r.price)]);
 facts.push(['Сумма позиции',receiptMoney(r.sum)]);
 return facts;
}
function paintSpend(docs,report){
 const host=$('spendAnalytics'),oldMore=host.querySelector('.spend-more')?.open||false;
 host.replaceChildren();host.hidden=!docs.length;if(!docs.length)return;
 const lead=elem('div','','spend-lead'),headline=elem('div');
 headline.append(elem('small','ОБЪЁМ ЗАКУПОК'),elem('strong',money(report.total)));
 lead.append(headline);host.append(lead,elem('h3','Расходы по поставщикам'));
 const rank=elem('div','','spend-rank');
 function supplierRow(v){
  const b=button('',()=>{$('billVendor').value=v.id;paintJournal();$('billHead').scrollIntoView({block:'start'});},'spend-vendor');
  const name=elem('span',v.name,'spend-vendor-name'),value=elem('strong',money(v.amount)),meta=elem('small',fmt(v.count)+' накл. · '+fmt(Math.round(v.share*10)/10)+'%');
  const bar=elem('meter');bar.min=0;bar.max=100;bar.value=v.share;bar.setAttribute('aria-hidden','true');
  b.append(name,value,bar,meta);return b;
 }
 for(const v of report.vendors.slice(0,3))rank.append(supplierRow(v));host.append(rank);
 if(report.vendors.length>3||report.months.length>1){
  const more=elem('details','','spend-more');more.open=oldMore;
  more.append(elem('summary',report.vendors.length>3?'Все поставщики и суммы по месяцам':'Суммы по месяцам'));
  if(report.vendors.length>3){const rest=elem('div','','spend-rank');for(const v of report.vendors.slice(3))rest.append(supplierRow(v));more.append(rest);}
  if(report.months.length>1){
   const months=elem('ul','','spend-months');
   const monthsFmt=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'});
   for(const m of report.months){const [y,n]=m.id.split('-').map(Number),line=elem('li');line.append(elem('span',monthsFmt.format(new Date(y,n-1,15))),elem('strong',money(m.amount)));months.append(line);}
   more.append(elem('h3','Закупки по месяцам'),months);
  }
  host.append(more);
 }
}
function paintJournal(){
 const period=currentPeriod($('journalPeriod').value).sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created),parent=$('bills'),s=$('journalStats');
 const summary=summarizeSpend(period),picker=$('billVendor'),chosen=picker.value;
 picker.replaceChildren();option(picker,'','Все поставщики');for(const v of summary.vendors)option(picker,v.id,v.name);
 picker.value=summary.vendors.some(x=>x.id===chosen)?chosen:'';$('billVendorWrap').hidden=summary.vendors.length<2;
 const list=picker.value?period.filter(d=>key(d.vendor)===picker.value):period;
 s.replaceChildren();stat(s,'Накладные',fmt(period.length));stat(s,'Поставщики',fmt(summary.vendors.length));stat(s,'Средняя накладная',money(summary.average));
 paintSpend(period,summary);
 parent.replaceChildren();
 if(!list.length){parent.append(card('Поставок пока нет','Сфотографируйте накладную или введите её вручную. Сюда попадут только записи после вашей сверки.'));return;}
 for(const d of list){
  const details=elem('details','','card bill'),summary=elem('summary','','details-head');
  const wrap=elem('span');wrap.append(elem('strong',d.vendor),elem('p',dateLabel(d.date)+' · № '+d.num,'sub'));summary.append(wrap,elem('b',receiptMoney(summaryTotal(d))));
  const list=elem('ul');
  for(const raw of d.rows){
   const r=rowData(raw);
   const li=elem('li'),left=elem('span',r.name),facts=priceFacts(r);
   for(const [label,value] of facts.filter(([label])=>!label.startsWith('Цена')&&label!=='Сумма позиции'))left.append(elem('small',label+': '+value));
   const right=elem('span',receiptMoney(r.sum));
   for(const [label,value] of facts.filter(([label])=>label.startsWith('Цена')))right.append(elem('small',label+': '+value));
   if(number(raw.printedPrice)>0&&Math.abs(number(raw.printedPrice)-r.invoicePrice)>.005)right.append(elem('small','Цена в документе: '+money(number(raw.printedPrice))));
   li.append(left,right);list.append(li);
  }
  details.append(summary);if(d.note)details.append(elem('p','Примечание: '+d.note,'sub'));details.append(list);
  if(d.hash){const b=button(d.pageCount>1?'Фото накладной · '+d.pageCount+' стр.':'Фото накладной',()=>viewPhoto(d.id,details,b));details.append(b);}
  parent.append(details);
 }
}
let priceFilter='compare';
function paintPrices(){
 const stats=$('priceStats'),filters=$('priceFilters'),list=$('pricesList');if(!filters)return;
 const g=graph(),period=$('pricePeriod').value;
 const rows=g.rows(purchases(currentPeriod(period)));
 const products=priceOverview(rows,g),analytics=priceAnalytics(products,g.rows(purchases(cache)));
 const controls=$('priceControls');
 const refilter=(id,fromState=false)=>{
  priceFilter=id;if(fromState)controls.open=true;
  paintPrices();filters.querySelector('[data-filter="'+id+'"]')?.focus({preventScroll:!fromState});
  if(fromState)controls.scrollIntoView({block:'nearest'});
 };
 renderPriceDashboard({stats,filters,list,lead:$('priceLead'),status:$('priceMatchState'),filterSummary:$('priceFilterSummary'),movers:$('priceMovers'),moverMetrics:$('priceMoverMetrics'),moverBody:$('priceMoverBody')},products,priceFilter,refilter,openLinksFor,analytics);
}
function paint(){
 refreshSuggestions();paintJournal();paintPrices();const g=graph();productCompareView.update(g,g.rows(purchases(cache)));
}
const reducedTabMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const transitionRoot=document.documentElement;
const pageButtons=[...document.querySelectorAll('[data-page]')];
let tabEpoch=0,tabTransition=null,tabTimer;
function renderPage(k){
 activePage=k;points.forEach(x=>$(x).hidden=x!==k);
 try{sessionStorage.setItem('supply-active-tab',k);}catch{}
 for(const b of pageButtons){if(b.dataset.page===k)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
 window.scrollTo(0,0);
}
function finishTabMotion(){
 clearTimeout(tabTimer);tabTransition=null;
 delete transitionRoot.dataset.supplyMotion;delete transitionRoot.dataset.supplyCut;
}
function switchPage(k,{animate=false}={}){
 if(!points.includes(k))return;
 // A new tap always wins, including a tap back while the first capture is pending.
 if(k===activePage&&!tabTransition&&animate)return;
 const epoch=++tabEpoch;
 tabTransition?.skipTransition();
 finishTabMotion();
 const commit=()=>{if(epoch===tabEpoch)renderPage(k);};
 const finish=()=>{if(epoch===tabEpoch)finishTabMotion();};
 if(!animate||reducedTabMotion.matches||document.visibilityState!=='visible'||k===activePage){commit();return;}
 const direction=points.indexOf(k)>points.indexOf(activePage)?'next':'prev';
 transitionRoot.dataset.supplyMotion=direction;
 if(typeof document.startViewTransition==='function'&&CSS.supports('view-transition-name','supply-page')){
  try{
   transitionRoot.dataset.supplyCut='snapshot';
   const transition=document.startViewTransition(commit);tabTransition=transition;
   transition.ready.catch(()=>{});
   transition.finished.then(finish,finish);
   return;
  }catch{}
 }
 commit();
 // WebViews without snapshot support get the same short entrance on live content.
 delete transitionRoot.dataset.supplyCut;
 document.querySelector('main')?.getBoundingClientRect();
 transitionRoot.dataset.supplyCut='fallback';
 tabTimer=setTimeout(finish,480);
}
reducedTabMotion.addEventListener?.('change',()=>{
 if(!reducedTabMotion.matches)return;
 tabTransition?.skipTransition();finishTabMotion();
});
for(const b of pageButtons)b.onclick=()=>switchPage(b.dataset.page,{animate:true});
$('journalPeriod').onchange=()=>{$('billVendor').value='';paintJournal();};$('billVendor').onchange=paintJournal;$('pricePeriod').onchange=paintPrices;

const linkModal=$('productLinks');
function linkOptions(first){
 const g=graph(),selA=$('linkA'),selB=$('linkB');
 const entries=[...g.products.values()].sort((a,b)=>a.label.localeCompare(b.label,'ru'));
 const label=p=>p.label+' · '+p.base+' · '+[...p.vendors].join(', ');
 selA.replaceChildren();option(selA,'','Выберите товар');for(const p of entries)option(selA,p.id,label(p));
 if(g.products.has(first))selA.value=first;
 const p=g.products.get(selA.value);selB.replaceChildren();option(selB,'','Выберите написание');
 if(p)for(const q of entries){if(q.base===p.base&&g.root(q.id)!==g.root(p.id))option(selB,q.id,label(q));}
 const list=$('linksList');list.replaceChildren();
 for(const l of links){
  const a=g.lookup(l.a),b=g.lookup(l.b);if(!a||!b)continue;
  const line=card('',g.alias(l.a)+' ↔ '+g.alias(l.b));
  line.append(button('Удалить связь',()=>{
   if(saveLinks(links.filter(x=>x!==l))){linkOptions(selA.value);$('linkStatus').textContent='Связь удалена.';paint();}
  }));list.append(line);
 }
 $('applyLink').disabled=!p||selB.options.length<2;
}
function saveLinks(next){
 try{localStorage.setItem(LINK_STORE,JSON.stringify(next));links=next;return true;}
 catch{$('linkStatus').textContent='Не удалось сохранить связь на устройстве.';return false;}
}
function openLinksFor(id){if(!linkModal)return;$('linkStatus').textContent='';linkOptions(id);linkModal.showModal();}
if(linkModal){
 $('priceLink').onclick=()=>openLinksFor('');
 $('closeLinks').onclick=()=>linkModal.close();
 $('linkA').onchange=()=>linkOptions($('linkA').value);
 $('applyLink').onclick=()=>{
  const g=graph(),a=g.products.get($('linkA').value),b=g.products.get($('linkB').value);
  if(!a||!b||a.base!==b.base||g.root(a.id)===g.root(b.id)){$('linkStatus').textContent='Выберите два разных написания с одинаковой единицей цены.';return;}
  if(links.length>=400){$('linkStatus').textContent='Достигнут предел сохранённых связей.';return;}
  if(saveLinks([...links,{a:a.id,b:b.id}])){
   linkOptions(a.id);$('linkStatus').textContent='Связано. Теперь цены сравниваются вместе.';paint();
  }
 };
}

function field(host,name,opt={}){
 const label=elem('label',name);const input=opt.options?elem('select'):elem(opt.multiline?'textarea':'input');
 if(opt.multiline)input.rows=2;
 input.setAttribute('aria-label',name);
 if(opt.options){if(opt.empty||opt.value==='')option(input,'',opt.emptyLabel||'Выберите');for(const n of opt.options)option(input,n,n);}
 if(opt.numeric)input.inputMode='decimal';
 if(opt.max)input.maxLength=opt.max;
 input.value=opt.value??'';label.append(input);host.append(label);return input;
}
const material=r=>!!(clean(r.name)||clean(r.qty)||clean(r.sum));
function rowReady(r){
 const d=rowData(r);
 if(!clean(r.name)||!(d.qty>0)||!units.includes(r.unit)||!(d.sum>=0))return false;
 return !packaged(r.unit)||(!(clean(r.pack)||r.packUnit))||(d.pack>0&&(!['шт','лист','пар'].includes(d.packUnit)||Number.isInteger(d.pack)));
}
const needsReview=r=>material(r)&&(!rowReady(r)||r.review);
const reviewed=r=>r.ocr&&!r.review&&rowReady(r);
const hiddenByReview=r=>hideReliable&&reviewed(r);
const fieldIds=['vendor','num','date'];
function headerReady(){return fieldIds.every(i=>clean($(i).value));}
function editorScroll(target){
 const body=$('invoiceBody');if(!body||!target)return;
 const top=body.scrollTop+target.getBoundingClientRect().top-body.getBoundingClientRect().top-6;
 body.scrollTo({top:Math.max(0,top),behavior:'instant'});
}
function showStep(step){
 const ids={photo:'invoiceScan',fields:'invoiceFields',rows:'invoiceReview'};
 editorScroll($(ids[step]));
}
function showRow(i){
 if(!rows[i])return;
 if(hiddenByReview(rows[i])){hideReliable=false;redrawRows();}
 const spot=$('editorRows').querySelector('[data-row="'+i+'"]');
 if(!spot)return;
 spot.open=true;rowOpen.set(rows[i],true);editorScroll(spot);
}
function reviewGuide(){
 $('expectedHelp').textContent=warehouseProof>0?'По строке «Итого» на скрине':warehouseManual?'Введите итог с фото и отметьте сверку':'Необязательно';
 const want=number($('expected').value),visibleRows=rows.filter(material),pending=visibleRows.filter(needsReview).length;
 const complete=visibleRows.length>0&&visibleRows.length===rows.length&&Number.isFinite(want)&&
  (warehouseEditor?cents(want)===rows.reduce((n,r)=>n+cents(number(r.sum)),0):Math.abs(want-rows.reduce((n,r)=>n+number(r.sum),0))<.02)&&rows.every(rowReady);
 const openIssues=rows.some(r=>r.scanIssue&&r.review);
 $('checkImported').hidden=!((batchEligible||warehouseProof>0||warehouseManual&&$('confirmWarehouseTotal').checked)&&complete&&!openIssues&&rows.some(r=>r.review));
 const checked=rows.filter(reviewed).length,blocked=visibleRows.filter(r=>!rowReady(r)).length;
 const issues=visibleRows.filter(r=>rowReady(r)&&r.review).length;
 $('toggleReliable').hidden=!triage||checked===0;
 $('reviewSummary').hidden=!visibleRows.length;
 $('toggleReliable').textContent=hideReliable?'Все строки · '+visibleRows.length:'Только на сверку · '+pending;
 const pendingBadge=$('reviewPending'),okBadge=$('reviewOkay');
 const pendingText=blocked?'Исправить: '+blocked+(issues?' · На сверку: '+issues:''):pending?'На сверку: '+pending:'Нет спорных строк';
 pendingBadge.hidden=!triage&&!pending;
 pendingBadge.textContent=pendingText;pendingBadge.dataset.tone=blocked?'invalid':pending?'warn':'ready';
 okBadge.hidden=!checked;okBadge.textContent='✓ Сверено: '+checked;
 $('reviewSummary').hidden=pendingBadge.hidden&&okBadge.hidden;
 $('reviewEmpty').hidden=!(triage&&hideReliable&&visibleRows.length&&rows.every(hiddenByReview));
 if($('nextReview'))$('nextReview').hidden=!pending;
 const pair=$('pairConfirmation');
 const expected=clean($('expected').value);
 const sum=visibleRows.reduce((v,r)=>v+rowData(r).sum,0);
 if(pageProof){
  const corrected=Number.isFinite(want)&&visibleRows.length===rows.length&&visibleRows.every(rowReady)&&
   Math.abs(want-pageProof)<.005&&Math.abs(sum-pageProof)<=.02;
  pagesUnverified=!corrected;pair.hidden=!corrected;if(!corrected)$('confirmPages').checked=false;
 }
 let gap=0;
 if(warehouseProof>0){
  gap=cents(warehouseProof)-visibleRows.reduce((n,r)=>{const a=number(r.sum);return n+(Number.isFinite(a)?cents(a):0);},0);
  pagesUnverified=!complete||cents(want)!==cents(warehouseProof);
 }
 if(warehouseManual){
  gap=Number.isFinite(want)?cents(want)-visibleRows.reduce((n,r)=>{const a=number(r.sum);return n+(Number.isFinite(a)?cents(a):0);},0):0;
  pagesUnverified=!complete||!$('confirmWarehouseTotal').checked||!(want>0);
 }
 let step='rows',cue='Проверьте позиции',tone='warn';
 if(scanning){step='photo';cue='Распознаю документ';}
 else if(pagesUnverified){
  step=warehouseProof>0||warehouseManual?'rows':'photo';
  cue=warehouseManual&&!$('confirmWarehouseTotal').checked?'Сверьте итог с фото':gap?'Итог не сходится на '+receiptMoney(Math.abs(gap)/100):warehouseEditor?'Сверьте скрин и итог':'Нужны все страницы';tone='invalid';
 }
 else if(!visibleRows.length&&editorMode!=='manual'){step='photo';cue=photos.length?'Распознайте фото':'Добавьте фото или заполните вручную';}
 else if(!headerReady()){step='fields';cue=warehouseEditor&&!clean($('num').value)?'Укажите номер из примечания':'Заполните данные';}
 else if(!visibleRows.length)cue='Добавьте позиции';
 else if(!pair.hidden&&!$('confirmPages').checked){cue='Подтвердите итоговый лист';tone='invalid';}
 else if(blocked){cue='Исправьте красные строки';tone='invalid';}
 else if(issues)cue='Сверьте жёлтые строки';
 else if(expected&&(!Number.isFinite(want)||Math.abs(sum-want)>.02)){cue='Проверьте итог накладной';tone='invalid';}
 else if(rows.length!==visibleRows.length){cue='Заполните пустую позицию';tone='invalid';}
 else {cue='Можно сохранить';tone='ready';}
 $('invoiceCue').dataset.tone=tone;
 if($('invoiceCue'))$('invoiceCue').textContent=cue;
 for(const b of document.querySelectorAll('[data-invoice-step]')){
  const isCurrent=b.dataset.invoiceStep===step;if(isCurrent)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
 }
}
function editedReceipt(){state('');reviewGuide();}
$('expected').addEventListener('input',()=>{if(warehouseManual)$('confirmWarehouseTotal').checked=false;editedReceipt();});
$('confirmWarehouseTotal').addEventListener('change',editedReceipt);
for(const i of fieldIds)$(i).addEventListener('input',editedReceipt);
$('confirmPages').addEventListener('change',editedReceipt);
for(const b of document.querySelectorAll('[data-invoice-step]'))b.onclick=()=>showStep(b.dataset.invoiceStep);
if($('nextReview'))$('nextReview').onclick=()=>{const flagged=rows.findIndex(r=>r.scanIssue&&needsReview(r));const i=flagged>=0?flagged:rows.findIndex(needsReview);if(i>=0)showRow(i);};
$('toggleReliable').onclick=()=>{hideReliable=!hideReliable;redrawRows();};
function redrawRows(){
 const parent=$('editorRows');parent.replaceChildren();
 rows.forEach((r,i)=>{
  const outer=elem('details','','card invoice-item'),title=elem('summary','','invoice-item-title');
  const caption=elem('strong',''), badge=elem('small','','invoice-item-status'),body=elem('div','','invoice-item-body');
  const itemMain=elem('span','','invoice-item-main'), quick=elem('small','','invoice-item-quick');
  itemMain.append(caption,quick);title.append(itemMain,badge);outer.append(title,body);outer.dataset.row=i;
  outer.hidden=hiddenByReview(r);
  outer.open=rowOpen.get(r)??(!r.scanOrigin&&!(r.review&&material(r)));
  outer.ontoggle=()=>{rowOpen.set(r,outer.open);};
  const x=body,head=elem('div','','linehead');
  head.append(elem('strong','Позиция '+(i+1)),button('Убрать',()=>{rows.splice(i,1);if(!rows.length)rows.push(emptyRow());redrawRows();}));x.append(head);
  const summary=()=>{
   caption.textContent=clean(r.name)||'Позиция '+(i+1);
   badge.textContent=material(r)&&!rowReady(r)?'Исправить':r.scanIssue&&r.review?'Сверьте цифры':needsReview(r)?'На сверку':rowReady(r)?(r.ocr?'✓ Сверено':money(number(r.sum))):'Заполнить';
   badge.dataset.tone=material(r)&&!rowReady(r)?'invalid':needsReview(r)?'warn':rowReady(r)?'ready':'empty';
  };
  const name=field(x,'Товар',{value:r.name,max:180,multiline:true}),cells=elem('div','','linecalc');
  const qty=field(cells,'Количество',{value:r.qty,numeric:true}),unit=field(cells,'Единица в накладной',{value:r.unit,options:units});
  const sum=field(cells,'Сумма строки, ₽',{value:r.sum,numeric:true});
  const setup=elem('div','','linecalc pack-setup');
  let specified=r.packManual??(r.packUnit!=null), suggested=inferPack(r.name);
  const legacy=clean(r.pack)&&r.unit==='уп';
  const packUnit=field(setup,'Единица внутри упаковки',{value:r.packUnit??(legacy?'кг':suggested?.unit??''),options:packUnits,empty:true,emptyLabel:'Без пересчёта'});
  const pack=field(setup,'В одной упаковке',{value:specified||legacy?r.pack:suggested?.size,numeric:true});
  const note=elem('p','','sub');
  const info=elem('div','','purchase-breakdown');x.append(cells,setup,note,info);
  const unitWarning=elem('p','Единица в накладной не прочиталась. Выберите её с фото.','warn sub');
  if(r.unitNeedsReview)x.append(unitWarning);
  if(number(r.printedPrice)>0)x.append(elem('p','Цена за единицу на скрине: '+money(number(r.printedPrice)),'sub'));
  if(r.scanIssue)x.append(elem('p',r.scanIssue,'warn sub'));
  if(r.nameNeedsReview)x.append(elem('p','Название не удалось прочитать уверенно. Сверьте и впишите его с фото.','warn sub'));
  if(r.qtyDerived)x.append(elem('p','Количество рассчитано по цене и сумме. Сверьте его с документом.','sub'));
  if(r.ttnGross)x.append(elem('p','Вес брутто в накладной: '+fmt(r.ttnGross)+' кг. В цену за единицу он не входит.','sub'));
  r.ocr ||= !!r.review||!!r.scanOrigin;
  const confirm=elem('label','','reviewline'),check=elem('input');check.type='checkbox';check.checked=!r.review;
  if(r.ocr||r.mismatch){
   confirm.hidden=!r.review;
   confirm.append(check,document.createTextNode(r.mismatch?'Сумма распознана неоднозначно. Я сверил её с накладной.':'Я сверил строку с накладной.'));x.append(confirm);
   check.onchange=()=>{
    r.review=!check.checked;summary();editedReceipt();
    if(hiddenByReview(r)){
     outer.hidden=true;
     const next=rows.findIndex(needsReview);
     if(next>=0){showRow(next);parent.querySelector('[data-row="'+next+'"]>summary')?.focus({preventScroll:true});}
     else {$('save').focus({preventScroll:true});editorScroll($('invoiceReview'));}
    }
   };
  }
  function bind(event){
   if(event&&(event.target===pack||event.target===packUnit)){specified=true;if(event.target===packUnit&&!packUnit.value)pack.value='';}
   if(event?.target===name&&!specified&&!legacy){
    suggested=inferPack(name.value);pack.value=suggested?.size??'';packUnit.value=suggested?.unit??'';
   }
   Object.assign(r,{name:name.value,qty:qty.value,unit:unit.value,sum:sum.value,
    packManual:specified,pack:packaged(unit.value)?pack.value:'',packUnit:packaged(unit.value)?packUnit.value:''});
   if(event&&(event.target===qty||event.target===sum))delete r.printedPrice;
   if(event&&r.ocr){r.review=true;r.verified=false;check.checked=false;confirm.hidden=false;}
   setup.hidden=!packaged(r.unit);unitWarning.hidden=!!r.unit;
   note.textContent=setup.hidden?'':!specified&&suggested?'Фасовка из названия. Сверьте перед сохранением.':'Если продаётся упаковками, укажите, сколько в одной.';
   const v=rowData(r);
   info.replaceChildren();quick.replaceChildren();
   const facts=priceFacts(v);
   quick.hidden=!facts.length;
   if(facts.length){
    for(const [label,value] of facts){
     const tile=elem('span','','purchase-metric');tile.append(elem('small',label),elem('b',value));info.append(tile);
     if(['Купили','Цена за упаковку','Цена за кг','Цена за литр','Цена за штуку','Цена за лист','Цена за пару','Сумма позиции'].includes(label))
      quick.append(elem('span',label==='Купили'?value:label==='Сумма позиции'?'Сумма '+value:value+'/'+(label==='Цена за упаковку'?'уп.':v.base)));
    }
   }else info.append(elem('p',v.unit?'Цены появятся после ввода количества и суммы.':'Выберите единицу из накладной.','sub'));
   summary();if(event){state('');subtotal();reviewGuide();}
  }
  for(const input of [name,qty,unit,sum,pack,packUnit])input.addEventListener('input',bind);
  parent.append(outer);bind();
 });subtotal();reviewGuide();
}
function subtotal(){
 const total=receiptMoney(rows.reduce((s,r)=>{const v=rowData(r).sum;return s+(Number.isFinite(v)?v:0);},0));
 $('subtotal').textContent=total;if($('footerTotal'))$('footerTotal').textContent=total;
}
$('checkImported').onclick=()=>{
 for(const row of rows)row.review=false;
 redrawRows();$('checkImported').hidden=true;
 state('Строки сверены. Теперь можно сохранить поставку.','ready');
 $('save').focus({preventScroll:true});
};
function reset(){
 warehouseEditor=false;
 rowOpen=new WeakMap();
 $('checkImported').hidden=true;hideReliable=false;triage=false;batchEligible=false;
 ++generation;clearPhoto();rows=[emptyRow()];$('invoice').reset();$('invoiceNoteWrap').hidden=true;$('camera').value=$('file').value='';
 $('date').value=localDate();$('figure').hidden=true;$('ocrDetails').hidden=true;$('readPhoto').hidden=true;$('scanKind').hidden=true;$('manualFromScan').hidden=true;$('scanCandidates').hidden=true;$('scanCandidates').replaceChildren();
 $('scanStatus').textContent='Фото обрабатывается на устройстве. Сверяйте распознанные строки.';state('');redrawRows();
}
function openInvoice(mode='manual'){
 editorMode=mode;reset();$('editor').showModal();showStep(mode==='manual'?'fields':'photo');reviewGuide();
 if(mode!=='manual')prepareScanner();
 if(mode==='camera')$('camera').click();
 if(mode==='file')$('file').click();
}
$('photo').onclick=()=>openInvoice('camera');
$('manual').onclick=()=>openInvoice();
$('manualFromScan').onclick=()=>{editorMode='manual';showStep('fields');$('vendor').focus({preventScroll:true});};
$('priceNew').onclick=()=>openInvoice('choose');
if($('journalBrowse'))$('journalBrowse').onclick=()=>openInvoice('file');
$('cancel').onclick=()=>{if(saving)return;$('editor').close();};
$('editor').addEventListener('close',()=>{++generation;clearPhoto();});
$('editor').addEventListener('cancel',e=>{if(saving)e.preventDefault()});
$('zoomPhoto').onclick=()=>{if(!photoUrl)return;$('zoomedPhoto').src=photoUrl;$('photoZoom').showModal();};
$('closeZoom').onclick=()=>$('photoZoom').close();
$('useCamera').onclick=()=>$('camera').click();
$('browsePhoto').onclick=()=>$('file').click();
$('addRow').onclick=()=>{rows.push(emptyRow());redrawRows();showRow(rows.length-1);$('editorRows').lastElementChild?.querySelector('textarea')?.focus({preventScroll:true});};
for(const id of ['camera','file'])$(id).addEventListener('change',e=>{
 const incoming=Array.from(e.target.files||[]);e.target.value='';if(!incoming.length||saving)return;
 let duplicates=0,invalid=0,limited=0;const accepted=[];
 let bytes=photos.reduce((n,p)=>n+p.size,0);
 for(const f of incoming){
  if((!/^image\/(?:jpeg|png|webp)$/i.test(f.type)&&!(/^(?:application\/octet-stream)?$/i.test(f.type)&&/\.(?:jpe?g|png|webp)$/i.test(f.name)))||!f.size||f.size>18*1024*1024){invalid++;continue;}
  if([...photos,...accepted].some(p=>p.name===f.name&&p.size===f.size&&p.lastModified===f.lastModified)){duplicates++;continue;}
  if(photos.length+accepted.length>=8||bytes+f.size>60*1024*1024){limited++;continue;}
  bytes+=f.size;accepted.push(f);
 }
 const rejected=[invalid?'Нужны JPEG, PNG или WebP до 18 МБ.':'',duplicates?'Повторы не добавлены.':'',limited?'Максимум 8 страниц и 60 МБ.':''].filter(Boolean).join(' ');
 if(!accepted.length){$('scanStatus').textContent=rejected;return;}
 photos.push(...accepted);pageIndex=photos.length-1;invalidateScan();paintPages();
 if($('date').value===localDate())$('date').value='';
 $('scanStatus').textContent=(photos.length>1?'Страниц: '+photos.length+'. Проверяю вместе.':'Фото добавлено. Определяю формат автоматически.')+(rejected?' '+rejected:'');
 autoScan();
});
function library(){
 if(ocrLib)return ocrLib;
 ocrLib=new Promise((resolve,reject)=>{
  const s=elem('script');s.src='./ocr/tesseract.min.js';
  s.integrity='sha384-r1ru3tcf6FhnCFR4B7pIFG+BhFF9LlFtz/P1y4pblWn3AGs9y3lBx5SKLNf4+rED';s.crossOrigin='anonymous';
  s.onload=()=>window.Tesseract?resolve(window.Tesseract):reject(new Error('OCR unavailable'));
  s.onerror=()=>reject(new Error('OCR unavailable'));document.head.append(s);
 }).catch(e=>{ocrLib=null;throw e;});
 return ocrLib;
}
// Camera originals stay in the receipt. Only OCR uses a bounded image so
// high-resolution phones don't allocate a full-size canvas for every parser.
function discardSpare(){
 clearTimeout(spareTimer);spareTimer=null;
 const old=spareScan;spareScan=null;
 if(old)old.promise.then(w=>w?.terminate().catch(()=>{}),()=>{});
}
function holdScanner(entry){
 discardSpare();spareScan=entry;spareTimer=setTimeout(discardSpare,60000);
}
function prepareScanner(){
 if(scanning||spareScan)return;
 const entry={update:()=>{}};
 entry.promise=library().then(T=>startOcr(T,{update:m=>entry.update(m)}));
 entry.promise.catch(()=>{});
 holdScanner(entry);
}
async function scanner(T,options){
 const entry=spareScan;spareScan=null;clearTimeout(spareTimer);
 if(entry){
  entry.update=options.update;
  const w=await entry.promise;
  if(w){if(options.current())return w;await w.terminate().catch(()=>{});return null;}
 }
 return options.current()?startOcr(T,options):null;
}
window.addEventListener('pagehide',discardSpare);
async function workingPhoto(file){
 const img=await createImageBitmap(file);
 try{
  const longest=Math.max(img.width,img.height),limit=2200;
  if(longest<=limit)return file;
  const ratio=limit/longest,c=elem('canvas');
  c.width=Math.max(1,Math.round(img.width*ratio));c.height=Math.max(1,Math.round(img.height*ratio));
  const g=c.getContext('2d',{alpha:false});
  g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';
  g.drawImage(img,0,0,c.width,c.height);
  const copy=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.92));
  if(!copy)throw Error('OCR photo resize failed');
  return copy;
 }finally{img.close();}
}
async function ocrImage(file,portion=1,enhance=false){
 const img=await createImageBitmap(file);
 try{
  const srcH=Math.ceil(img.height*portion),s=Math.min(1.7,(enhance?2650:2200)/Math.max(img.width,srcH)),c=elem('canvas');
  const w=Math.max(1,Math.round(img.width*s)),h=Math.max(1,Math.round(srcH*s));c.width=w+24;c.height=h+24;
  const g=c.getContext('2d',{willReadFrequently:enhance});g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
  g.imageSmoothingQuality='high';if(enhance)g.filter='grayscale(1) contrast(1.22) brightness(1.05)';
  g.drawImage(img,0,0,img.width,srcH,12,12,w,h);g.filter='none';
  const straight=deskew(c);return enhance?wipeGrid(straight):straight;
 }finally{img.close();}
}
async function regionalOcr(worker,photo){
 const img=await createImageBitmap(photo);
 async function slice(x,y,w,h,numbers){
  const c=elem('canvas');const iw=Math.round(img.width*w),ih=Math.round(img.height*h);
  c.width=iw*3+24;c.height=ih*3+24;
  const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
  g.filter='grayscale(1) contrast(1.45) brightness(1.08)';g.imageSmoothingQuality='high';
  g.drawImage(img,Math.floor(img.width*x),Math.floor(img.height*y),iw,ih,12,12,iw*3,ih*3);g.filter='none';
  await worker.setParameters({tessedit_pageseg_mode:7,tessedit_char_whitelist:numbers?'0123456789.,/-':''});
  const r=await worker.recognize(wipeGrid(c));return clean(r.data.text);
 }
 try{
  const dateText=await slice(.774,.105,.10,.018,true);
  const numText=await slice(.598,.1065,.110,.019,true);
  const unitText=await slice(.401,.382,.029,.018,false);
  const kilo=/(?:^|[^\p{L}])[кk][гgr](?=$|[^\p{L}])/iu.test(unitText)||clean(await slice(.447,.381,.027,.019,true))==='166';
  const sumText=await slice(.537,.377,.062,.021,true);
  const qtyText=await slice(.609,.374,.060,.023,true);
  const grossText=await slice(.686,.373,.053,.022,true);
  const totalText=await slice(.574,.438,.075,.019,true);
  const amount=(x)=>x.match(/(?:\d{1,3}(?:[, .]\d{3})+|\d{2,})[.,]\d{2}(?![\d.,])/u)?.[0]||'';
  const weight=(x)=>x.match(/\d+[.,]\d{3}(?![\d.,])/u)?.[0]||'';
  const m=dateText.match(/(\d{2})[./-](\d{2})[./-](20\d{2})/);
  const n=numText.match(/\d{8,14}\s*\/\s*\d{1,3}/)?.[0]?.replace(/\s+/g,'')||'';
  return {date:m?[m[3],m[2],m[1]].join('-'):'',num:n,
   unit:kilo?'кг':'',sum:amount(sumText),qty:weight(qtyText),gross:weight(grossText),total:amount(totalText)};
 }finally{img.close();}
}
function candidateButtons(found){
 const target=$('scanCandidates');target.replaceChildren();target.hidden=!found.length;
 if(!found.length)return;
 target.append(elem('h3','Строки для ручной сверки'),elem('p','Нажмите на строку, чтобы перенести её в форму. Неподтверждённые суммы остаются пустыми.','sub'));
 for(const line of found){
  const b=button(line,()=>{
   const r=previewCandidate(line);
   rows=rows.filter(x=>clean(x.name)||clean(x.qty)||clean(x.sum));
   rows.push(r);redrawRows();b.disabled=true;
   $('editorRows').lastElementChild?.scrollIntoView({block:'nearest'});
  });target.append(b);
 }
}
function applyScanHeader(got){
 if(got.note){got={...got,invoiceNote:got.note};$('invoiceNoteWrap').hidden=false;}
 for(const k of ['vendor','num','date','expected','invoiceNote']){
  const previous=lastScanHeader[k];
  if(got[k]&&(!$(k).value||$(k).value===previous||k==='date'&&$(k).value===localDate())){
   $(k).value=got[k];lastScanHeader[k]=$(k).value;
  }
 }
}
function renderScan(got){
 const incoming=Array.isArray(got.rows)?got.rows:[];
 $('rawText').value=got.source||'';$('ocrDetails').hidden=!got.source;
 const expected=number(got.expected),sum=incoming.reduce((n,r)=>n+number(r.sum),0);
 const reconciled=incoming.length>0&&Number.isFinite(expected)&&(warehouseEditor?cents(sum)===cents(expected):Math.abs(sum-expected)<.02);
 const candidates=got.candidates||[];
 candidateButtons(reconciled?[]:candidates);
 applyScanHeader(got);
 if(incoming.length){
  batchEligible=reconciled;
  const manual=rows.filter(r=>!r.scanOrigin&&(clean(r.name)||clean(r.qty)||clean(r.sum)));
  const seen=new Set(manual.map(r=>JSON.stringify([key(r.name),number(r.qty),number(r.sum)])));
  const added=incoming.filter(r=>!seen.has(JSON.stringify([key(r.name),number(r.qty),number(r.sum)]))).map(r=>({
   ...r,scanOrigin:true,review:!(reconciled&&r.verified===true)
  }));
  rows=[...manual,...added];triage=true;hideReliable=false;redrawRows();
  const reviewCount=added.filter(needsReview).length;
  const summary=(warehouseEditor?'Найдено строк: '+added.length:'Заполнено позиций: '+added.length+' из '+incoming.length)+'. '+(reconciled?'Итог сошёлся. ':'Проверьте итог. ');
  $('scanStatus').textContent=(got.notice?got.notice+' ':'')+summary+(reviewCount?'Строк для сверки: '+reviewCount+'.':'Несверенных строк нет.');
  if(!headerReady())showStep('fields');
  else {showStep('rows');const flagged=rows.findIndex(r=>r.scanIssue&&needsReview(r));const next=flagged>=0?flagged:rows.findIndex(needsReview);if(next>=0&&(flagged>=0||next===rows.findIndex(r=>!hiddenByReview(r)))) {
   const spot=$('editorRows').querySelector('[data-row="'+next+'"]');if(spot){spot.open=true;rowOpen.set(rows[next],true);}
  }}
 }else{
  $('scanStatus').textContent=got.notice||'Таблица не прочиталась. Приложите фото целого листа или введите позиции с оригинала.';
  $('manualFromScan').hidden=pagesUnverified;
 }
}
$('readPhoto').onclick=async()=>{
 if(!photos.length||scanning)return;
 clearTimeout(autoScanTimer);queuedScan=false;pageProof=null;warehouseEditor=false;warehouseProof=null;warehouseManual=false;$('warehouseTotalCheck').hidden=true;$('confirmWarehouseTotal').checked=false;$('expected').readOnly=false;$('manualFromScan').hidden=true;
 const gen=generation,originals=photos.slice();let worker,rawWorker,lastJob,timer,progressTimer,partialAlidi,warehouseFallback,expired=false,stage='setup';scanning=true;$('readPhoto').disabled=true;reviewGuide();
 const current=()=>gen===generation&&$('editor').open&&!expired&&!cancelled;
 let cancelled=false,completed=false,reconfigured=false;
 const aborted=new Promise((_,reject)=>{abortActiveScan=()=>{cancelled=true;reject(new Error('cancelled'));};});
 $('scanStatus').textContent='Загружается распознавание. Фото не отправляется на сервер.';
 const started=Date.now(),clock=$('scanElapsed');clock.hidden=false;clock.textContent='0 с';
 progressTimer=setInterval(()=>{if(current())clock.textContent=Math.floor((Date.now()-started)/1000)+' с';},1000);
 const run=async()=>{
  const T=await library();
  stage='photo';
  const snapshot=[];
  for(const photo of originals){snapshot.push(await workingPhoto(photo));if(!current())return;}
  const source=snapshot[0];
  if(!current())return;
  stage='setup';
  rawWorker=await scanner(T,{current,update:m=>{if(current())$('scanStatus').textContent=m;}});
  if(!current()||!rawWorker){if(rawWorker)await rawWorker.terminate().catch(()=>{});rawWorker=null;return;}
  const job=(method,args)=>{
   if(!current())throw Error('cancelled');
   const pending=rawWorker[method](...args);lastJob=pending;
   const clear=()=>{if(lastJob===pending)lastJob=null;};
   pending.then(clear,clear);return pending;
  };
  worker={recognize:(...args)=>job('recognize',args),setParameters:(...args)=>job('setParameters',args),reinitialize:(...args)=>{reconfigured=true;return job('reinitialize',args);}};
  stage='reading';$('scanStatus').textContent='Читаю шапку накладной…';
  const rec=async(input,blocks=false)=>(await worker.recognize(input,{}, {text:true,blocks})).data;
  const rawHead=await ocrImage(source,.27,true);
  const headMode={tessedit_pageseg_mode:11,tessedit_char_whitelist:'',preserve_interword_spaces:'1'};
  await worker.setParameters(headMode);
  const shortHead=(await rec(rawHead)).text;
  const tryScreenshot=async(text,force=false)=>{
   if(snapshot.length!==1||!force&&!looksWarehouseShot(text)||!current())return false;
   $('scanStatus').textContent='Читаю колонки со скрина…';
   const progress=message=>{if(current())$('scanStatus').textContent=message;};
   const isAndroid=/Android/i.test(navigator.userAgent);
   let shot=await scanWarehouseShot(worker,source,{head:text,current,variant:isAndroid?'mobile':'normal',update:progress});
   if(shot?.incomplete&&shot.rows.length)warehouseFallback=shot;
   const defects=r=>r.rows.filter(row=>row.scanIssue||!row.unit).length;
   if(shot?.rows.length&&current()&&(shot.incomplete&&(shot.warehouseProof||shot.canNormalize||shot.manualTotal)&&Date.now()-started<65000||shot.canNormalize&&defects(shot))){
    progress('Перечитываю таблицу в другом масштабе…');
    const retry=await scanWarehouseShot(worker,source,{head:text,current,variant:shot.canNormalize?'normalized':'crisp',update:progress});
    if(retry?.warehouseProof&&(!shot.warehouseProof||retry.warehouseProof===shot.warehouseProof)&&retry.rows.length>=shot.rows.length&&
     (!retry.incomplete&&(shot.incomplete||defects(retry)<defects(shot))))shot=retry;
   }
   if(current()&&shot?.incomplete&&shot.rows.length&&isAndroid&&Date.now()-started<78000){
    progress('Проверяю цифры в режиме совместимости…');
    const normal=rawWorker;rawWorker=null;
    await normal?.terminate().catch(()=>{});
    try {
     const compat=await startCompatibilityOcr(T);
     if(!current()){await compat.terminate().catch(()=>{});return true;}
     rawWorker=compat;
     const recovered=await scanWarehouseShot(worker,source,{head:text,current,variant:'portable',update:progress});
     // Never replace previous evidence with a second incomplete reading.
     if(recovered?.warehouseProof&&!recovered.incomplete&&recovered.rows.length>=shot.rows.length)shot=recovered;
    } catch {}
   }
   if(!current())return true;
   if(!shot)return false;
   $('scanKind').hidden=false;$('scanKind').textContent='Формат: скрин складской накладной';
   if(!shot.incomplete)state('');
   warehouseEditor=true;
   warehouseProof=number(shot.warehouseProof);
   warehouseManual=Boolean(shot.manualTotal)&&!(warehouseProof>0);
   if(warehouseManual){
    $('warehouseTotalCheck').hidden=false;
    // Do not seed an unproven OCR total into the editable proof field.
    $('expected').value='';delete lastScanHeader.expected;shot.expected='';
   }
   if(warehouseProof>0){
    $('expected').value=shot.warehouseProof;lastScanHeader.expected=$('expected').value;$('expected').readOnly=true;
   }
   pagesUnverified=shot.incomplete===true;
   if(!shot.num&&(!clean($('num').value)||$('num').value===lastScanHeader.num)){
    $('num').value='';delete lastScanHeader.num;
    shot.notice+=' Номер из «Примечания» не прочитался. Впишите его в данные накладной.';
   }
   renderScan(shot);return true;
  };
  if(await tryScreenshot(shortHead))return;
  if(!current())return;
  const [
   {looksLikeUpd, scanShanhai},
   {isVirgo,scanVirgo,standardSeller},
   {layoutNotice,layoutType,scanMoreLayouts},
   {scanAlidiPages},
   {scanShanghaiV2},
   {scanMarr},
   {scanFlexPage,scanMarrFlexPages,balanceFlex,scanAlidiContinuation},
   {scanStandardV2}
  ]=await paperReaders();
  if(!current())return;
  const image=await ocrImage(source);
  let head=shortHead,main=null;
  const full=async()=>{
   if(!main){
    await worker.setParameters({tessedit_pageseg_mode:3,tessedit_char_whitelist:'',preserve_interword_spaces:'0'});
    main=await rec(image,true);
    head=shortHead+'\n'+main.text;
    if(current())await worker.setParameters(headMode);
   }
   return main;
  };
  const identify=t=>{
   const guessed=layoutType(t);
   const isAlidi=/(?:ал[и1]ди.{0,12}про[фр]|акт.{0,10}при[её]ма.{0,11}передачи|alidi\.ru)/isu.test(t);
   const isMarr=guessed==='marr'||/реал[ие]заци[яи].{0,15}\d{2}[PР2][RРP8В]{1,2}\s*\d{5,}|спб.{0,6}wms.{0,6}new/isu.test(t);
   const isShanghai=guessed==='shanhai'||/(?:шан[хж]ай|шан[хж][аa][йи])[^\n]{0,6}тор[гr]|(?:ШТП|WTP|LWTN)\s*[0О]?\d{6,9}/iu.test(t);
   return {guessed,isAlidi,isMarr,isShanghai};
  };
  let type=identify(head);
  if(!type.guessed&&!type.isAlidi&&!type.isMarr&&!type.isShanghai){await full();if(await tryScreenshot(head))return;type=identify(head);if(!type.guessed&&!type.isAlidi&&!type.isMarr&&!type.isShanghai&&!looksWarehouseShot(head)&&await tryScreenshot(head,true))return;}
  if(!current())return;
  const {guessed,isAlidi,isMarr,isShanghai}=type;
  $('scanStatus').textContent='Сверяю строки и суммы по колонкам…';
  const showKind=name=>{$('scanKind').hidden=false;$('scanKind').textContent='Формат: '+name+' (автоматически)';};
  if(isAlidi)showKind('АЛИДИ');
  else if(isMarr)showKind('МАРР');
  else if(isShanghai)showKind('Шанхай-Торг');
  else if(guessed)showKind(guessed==='east'?'Восток-Запад':'УПД');
  $('pairConfirmation').hidden=true;$('confirmPages').checked=false;pagesUnverified=false;
  if(snapshot.length>1||isAlidi){
   $('scanStatus').textContent='Сверяю страницы и общий итог…';
   let gathered=null;
   if(isAlidi&&snapshot.length===2){
    gathered=await scanAlidiContinuation(worker,snapshot,head,current,({meta,page,rows})=>{
     if(!current())return;
     applyScanHeader(meta);
     if(rows.length)partialAlidi={...meta,rows:[...rows],incomplete:true};
     $('scanStatus').textContent='АЛИДИ: лист '+page+' из 2. Прочитано позиций: '+rows.length+'.';
    });
   }
   if(isMarr)gathered=await scanMarrFlexPages(worker,snapshot,head,current);
   else if((isAlidi||!guessed)&&!gathered?.pairNeedsReview){
    if(current())$('scanStatus').textContent='Проверяю итоговый лист…';
    const backup=await scanAlidiPages(worker,snapshot,current);
    if(!gathered?.rows?.length||backup?.rows?.length&&!backup.incomplete)gathered=backup;
   }
   if(!current())return;
   pagesUnverified=!(gathered?.rows?.length&&!gathered.incomplete);
   $('pairConfirmation').hidden=pagesUnverified||!gathered?.pairNeedsReview;
   if((isMarr||isAlidi)&&gathered?.incomplete&&gathered.num&&gathered.rows?.length&&number(gathered.expected)>0){
    pageProof=number(gathered.expected);
    gathered.notice+=' Можно сверить и исправить позиции по фото. Сохранение откроется после совпадения с печатным итогом и подтверждения листов.';
   }
   renderScan(gathered||{rows:[],notice:'Формат или связь листов не подтверждены. Оставьте страницы только одной накладной и попробуйте ещё раз.'});
   return;
  }
  let partial=null;
  if(isShanghai||!guessed&&image.width>image.height){
   const flex=await scanFlexPage(worker,source,'shanhai',{text:head,current});
   if(!current())return;
   if(flex?.rows?.length){
    showKind('Шанхай-Торг');const ok=balanceFlex(flex.rows,flex.expected);
    if(ok){renderScan({...flex,notice:'Формат «Шанхай-Торг» определён.'});return;}
    partial={...flex,notice:!flex.expected?'Строки прочитаны предварительно. Не виден общий итог «Шанхай-Торг»: добавьте следующий лист, если он есть, или переснимите лист целиком.':'Строки «Шанхай-Торг» не сошлись с печатным итогом. Проверьте фото и значения.'};
   }
  }
  if(isMarr){
   const flex=await scanMarrFlexPages(worker,snapshot,head,current);
   if(!current())return;
   if(flex?.rows?.length&&!flex.incomplete){renderScan(flex);return;}
   // Some forms place the printed grand total beneath the ruled table.
   // Read the whole page only when the quicker grid pass could not confirm it.
   await full();if(!current())return;
   if(flex?.rows?.length&&!flex.expected){
    const total=head.match(/ит[оo]го\s+с[уy]мма\s*[:=]?\s*([\d ]{3,12})[,. ](\d{2})\b/iu);
    const printed=total?total[1].replace(/\s/gu,'')+'.'+total[2]:'';
    if(printed&&balanceFlex(flex.rows,printed)){
     renderScan({...flex,expected:printed,incomplete:false,notice:'Распознана реализация «МАРР».'});return;
    }
   }
   const strict=await scanMarr(worker,source,head,current);
   if(!current())return;
   if(strict?.rows?.length){renderScan(strict);return;}
   if(flex?.rows?.length){pagesUnverified=true;renderScan(flex);return;}
  }
  if(guessed==='standard'||!guessed&&image.width<image.height){
   const flex=await scanFlexPage(worker,source,'standard',{text:head,current});
   if(!current())return;
   if(flex?.rows?.length){
    showKind(flex.vendor||'УПД');
    if(flex.footer&&balanceFlex(flex.rows,flex.expected)){const parsed=main?parseInvoiceOcr(main):parseInvoiceOcr({text:head});renderScan({...flex,vendor:flex.vendor||parsed.vendor,num:flex.num||parsed.num,date:flex.date||parsed.date});return;}
    if(!partial)partial={...flex,notice:'УПД прочитан предварительно. Сверьте строки и итог с накладной.'};
   }
  }
  await full();if(!current())return;
  const choice='auto';
  const notice=layoutNotice(head,image.width>image.height);
  if(notice){pagesUnverified=true;candidateButtons([]);$('scanStatus').textContent=notice;return;}
  let fields=null,got=parseInvoiceOcr(main);
  if(got.ttn&&isEastWest(main)){
   $('scanStatus').textContent='Проверяю сумму и количество по колонкам накладной…';
   fields=await regionalOcr(worker,source);
   if(!current())return;
   got=parseInvoiceOcr(main,fields);
  }
  if(!got.rows.length&&!got.ttn&&(choice==='virgo'||isVirgo(main.text))){
   $('scanStatus').textContent='Проверяю строки по цене без НДС, сумме налога и общему итогу…';
   const alt=await scanStandardV2(worker,source,main.text,current);
   if(!current())return;
   if(alt?.rows?.length)got={...got,...alt,candidates:[]};
  }
  if(!got.rows.length&&!got.ttn&&(choice==='virgo'||isVirgo(main.text))){
   $('scanStatus').textContent='Читаю колонки УПД и сверяю сумму с НДС…';
   const upd=await scanVirgo(worker,source,main.text,current);
   if(!current())return;
   if(upd)got={...got,...upd,candidates:upd.rows.length?[]:got.candidates};
  }
  if(!got.rows.length&&!got.ttn&&!standardSeller(got.vendor)&&choice!=='virgo'&&choice!=='marr'&&(choice==='upd'||choice==='auto'||looksLikeUpd(main))){
   $('scanStatus').textContent='Разбираю колонки УПД и сверяю НДС и итог…';
   const upd=await scanShanhai(worker,source,main.text,current);
   if(!current())return;
   if(upd)got={...got,...upd,candidates:upd.rows.length?[]:got.candidates};
  }
  if(!got.rows.length&&!got.ttn&&(isShanghai||layoutType(main.text,choice)==='shanhai')){
   $('scanStatus').textContent='Выравниваю таблицу «Шанхай-Торг» и сверяю строки с итогом…';
   const angled=await scanShanghaiV2(worker,source,head,current);
   if(!current())return;
   if(angled)got={...got,...angled,candidates:angled.rows.length?[]:got.candidates};
  }
  if(!got.rows.length&&!got.ttn&&layoutType(main.text,choice)==='marr'){
   $('scanStatus').textContent='Читаю таблицу «МАРР» и проверяю количество, цену и суммы…';
   const alt=await scanMarr(worker,source,main.text,current);
   if(!current())return;
   if(alt?.rows?.length)got={...got,...alt,candidates:[]};
  }
  if(!got.rows.length&&layoutType(main.text,choice)){
   $('scanStatus').textContent='Подстраиваю колонки под фото и проверяю итог…';
   const better=await scanMoreLayouts(worker,source,main.text,choice,current);
   if(!current())return;
   if(better&&better.rows.length)got={...got,...better,candidates:[]};
   else if(better?.vendor&&better.vendor==='Шанхай-Торг')got={...got,vendor:better.vendor,num:better.num,date:better.date};
  }
  if(!got.rows.length&&choice==='auto'&&!standardSeller(got.vendor)&&!/^Шанхай-Торг$/iu.test(got.vendor)){
   $('scanStatus').textContent='Проверяю колонки и убираю линии таблицы…';
   await worker.setParameters({tessedit_pageseg_mode:11,preserve_interword_spaces:'1',tessedit_char_whitelist:''});
   const extra=await rec(await ocrImage(source,.74,true));
   if(!current())return;
   let alt=parseInvoiceOcr(extra,fields||{});
   if(alt.ttn&&!fields){
    fields=await regionalOcr(worker,source);
    if(!current())return;
    alt=parseInvoiceOcr(extra,fields);
   }
   got=(alt.ttn||got.ttn)?(alt.ttn?alt:got):{vendor:got.vendor||alt.vendor,num:got.num||alt.num,date:got.date||alt.date,expected:got.expected||alt.expected,
    rows:alt.rows,source:alt.source||got.source,candidates:[...new Set([...alt.candidates,...got.candidates])].slice(0,14)};
  }
  if(partial&&(!got.rows.length||!got.expected)){
   pagesUnverified=true;renderScan({...partial,vendor:partial.vendor||got.vendor,num:partial.num||got.num,date:partial.date||got.date});return;
  }
  pagesUnverified=/(?:лист|стр(?:аница)?)[.\s]+1\s*(?:из|\/)\s*[2-9]/iu.test(head)||Boolean(isShanghai&&got.rows.length&&!got.expected);
  if(pagesUnverified)got.notice='Не виден итог всего документа. Добавьте оставшиеся страницы перед сохранением.';
  renderScan(got);
 };
 try{await Promise.race([run(),aborted,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('time')),originals.length>1?145000:120000);})]);completed=current();}
 catch(e){
  if(current()&&e?.message==='time'&&warehouseFallback){
   warehouseEditor=true;pagesUnverified=true;
   warehouseManual=Boolean(warehouseFallback.manualTotal);
   $('warehouseTotalCheck').hidden=!warehouseManual;
   $('scanKind').hidden=false;$('scanKind').textContent='Формат: скрин складской накладной';
   if($('expected').value===lastScanHeader.expected){$('expected').value='';delete lastScanHeader.expected;}
   const partial={...warehouseFallback,expected:'',notice:'Показаны прочитанные строки. Проверьте выделенные поля и итог по оригиналу.'};
   renderScan(partial);
  }else if(current()&&e?.message==='time'&&partialAlidi){
   pagesUnverified=true;renderScan({...partialAlidi,notice:'Часть строк прочитана, но общий итог не подтверждён. Проверьте фото обоих листов.'});
  }else if(current())$('scanStatus').textContent=stage==='setup'?'Не удалось загрузить распознавание. Фото сохранено на экране: проверьте соединение и нажмите «Повторить».':stage==='photo'?'Не удалось открыть файл. Выберите оригинал JPEG, PNG или WebP.':e?.message==='time'?'Распознавание заняло слишком много времени. Фото не потеряно: попробуйте снова с чётким снимком.':'Не удалось обработать таблицу. Фото не потеряно: нажмите «Повторить» или добавьте более чёткий снимок.';
  if(current())$('manualFromScan').hidden=pagesUnverified;
  expired=true;
 }
 finally{clearTimeout(timer);clearInterval(progressTimer);clock.hidden=true;abortActiveScan=null;if(rawWorker){
   const old=rawWorker;
   if(completed&&!reconfigured)holdScanner({promise:Promise.resolve(old)});
   else if(lastJob){
    let cleanup;
    Promise.race([lastJob.catch(()=>{}),new Promise(resolve=>{cleanup=setTimeout(resolve,12000);})])
     .finally(()=>{clearTimeout(cleanup);old.terminate().catch(()=>{});});
   }else old.terminate().catch(()=>{});
  }
  scanning=false;$('readPhoto').disabled=false;$('readPhoto').textContent='Повторить';reviewGuide();if(queuedScan)autoScan();}
};
let pastedBills=[];
const imports=$('reviewImport');
function paintReview(){
 const list=$('reviewList');list.replaceChildren();
 for(const d of pastedBills){
  const item=card(d.vendor+' · № '+d.num,dateLabel(d.date)+' · '+fmt(d.rows.length)+' поз. · '+money(summaryTotal(d)));
  if(cache.some(x=>invoiceKey(x)===invoiceKey(d)))item.append(elem('p','Уже в журнале','sub'));
  else item.append(button('Открыть для сверки',()=>{
   imports.close();openInvoice();
   for(const k of ['vendor','num','date','expected'])$(k).value=d[k];
   rows=d.rows.map(r=>({...r,ocr:true}));batchEligible=true;triage=true;hideReliable=true;redrawRows();showStep('rows');
   $('scanStatus').textContent='Позиции загружены из текста. Сверьте их с оригиналом; при желании приложите фото.';
  }));
  list.append(item);
 }
}
$('importReview').onclick=()=>{paintReview();imports.showModal();};
$('closeReview').onclick=()=>imports.close();
$('readReview').onclick=()=>{
 try{pastedBills=readImport($('reviewText').value);$('reviewStatus').textContent='Накладных к сверке: '+pastedBills.length;paintReview();}
 catch(e){$('reviewStatus').textContent=e.message;}
};
async function store(d,attachment){
 const db=await dbReady;
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['invoices','photos'],'readwrite');tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  tx.objectStore('invoices').add(d);
  if(attachment)tx.objectStore('photos').add(attachment,d.id);
 });
}
$('invoice').onsubmit=async(e)=>{
 e.preventDefault();if(saving)return;
 if(scanning){state('Дождитесь окончания распознавания.');return;}
 if(pagesUnverified){
  if(warehouseManual&&!$('confirmWarehouseTotal').checked){state('Введите итог с оригинала и отметьте, что сверили его.');editorScroll($('expected'));}
  else if(warehouseProof>0||warehouseManual){state('Пока нельзя сохранить. Сверьте спорные позиции: сумма должна совпасть с итогом на скрине до копейки.');showStep('rows');}
  else {state(warehouseEditor?'Пока нельзя сохранить. Сверьте скрин: заголовок, все позиции и строка «Итого» должны быть видны.':'Пока нельзя сохранить. Проверьте сообщение рядом с фото и добавьте недостающие листы, если они есть.');showStep('photo');}
  return;
 }
 if(!$('pairConfirmation').hidden&&!$('confirmPages').checked){state('Подтвердите, что итоговый лист относится к этой накладной.');editorScroll($('pairConfirmation'));return;}
 const d={vendor:clean($('vendor').value),num:clean($('num').value),date:$('date').value,expected:clean($('expected').value),...(clean($('invoiceNote').value)?{note:clean($('invoiceNote').value)}:{}),rows:rows.map(r=>({...r,name:clean(r.name)})),created:Date.now()};
 if(warehouseProof>0&&d.rows.reduce((n,r)=>n+cents(number(r.sum)),0)!==cents(warehouseProof)){state('Итог на скрине и сумма строк должны совпасть до копейки.');showStep('rows');return;}
 const invalid=validate(d);if(invalid){
  state(invalid);
  const missing=fieldIds.find(i=>!clean($(i).value));
  const n=invalid.match(/позици[яю]\s+(\d+)/iu)?.[1];
  if(missing||/дату накладной/iu.test(invalid))showStep('fields');
  else if(n)showRow(Number(n)-1);
  else if(/накладной|сумма/iu.test(invalid))editorScroll($('expected'));
  else showStep('rows');
  return;
 }
 saving=true;$('save').disabled=true;$('cancel').disabled=true;state('');
 try{
  d.id=invoiceKey(d);
  const pages=photos.slice();
  if(pages.length){
   const hex=buf=>Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join('');
   const fingerprints=await Promise.all(pages.map(async blob=>hex(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))));
   if(new Set(fingerprints).size!==fingerprints.length){state('Одна страница добавлена дважды. Уберите повторное фото.');return;}
   d.hash=pages.length===1?fingerprints[0]:hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(fingerprints.sort().join(':'))));
   d.pageCount=pages.length;
  }
  await store(d,pages.length>1?pages:pages[0]||null);
  cache=await getData();$('editor').close();paint();switchPage('journal');report('Поставка '+d.num+' сохранена на этом устройстве.');
 }catch(e){
  state(e?.name==='ConstraintError'?'Такая накладная или фотография уже есть в журнале.':'Не удалось сохранить. Проверьте свободное место и доступ браузера к хранилищу.');
 }finally{saving=false;$('save').disabled=false;$('cancel').disabled=false;}
};
try{cache=await getData();paint();let previous='journal';try{previous=sessionStorage.getItem('supply-active-tab')||'journal';}catch{}if(points.includes(previous))switchPage(previous);}catch{report('Хранилище браузера недоступно. Откройте Саплай в обычной вкладке.');}
