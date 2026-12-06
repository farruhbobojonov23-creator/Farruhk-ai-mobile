import {clean,key,number,units,money,fmt,localDate,dateLabel,invoiceKey,itemKey,emptyRow,rowData,validate,parseScan,purchases,latestByVendor,vendorChanges,windowFrom} from './journal-core.mjs?v=5';
import {parseInvoiceOcr, previewCandidate, wipeGrid, deskew, isEastWest} from './scan-table.mjs?v=6';
import {looksLikeUpd, scanShanhai} from './scan-upd.mjs?v=6';
import {packUnits,packaged,inferPack} from './pack-units.mjs?v=3';
import {isVirgo,scanVirgo,standardSeller} from './scan-virgo.mjs?v=3';
import {layoutNotice,layoutType,scanMoreLayouts} from './scan-grid-new.mjs?v=1';
import {readImport} from './scan-import.mjs?v=1';
const $=id=>document.getElementById(id);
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
let cache=[],rows=[],photo=null,photoUrl='',generation=0,scanning=false,saving=false,ocrLib,activePage='journal';
const full=()=>purchases(cache);
const points=['journal','prices','buy'];
const report=(msg)=>{$('appStatus').textContent=msg;};
const state=(msg)=>{$('formStatus').textContent=msg;};
function option(select,value,label){select.append(new Option(label,value));}
function button(label,fn,cls=''){const b=elem('button',label,cls);b.type='button';b.onclick=fn;return b;}
function card(title,detail,klass='card'){
 const x=elem('div','',klass);
 if(title)x.append(elem('h3',title));if(detail)x.append(elem('p',detail,'sub'));return x;
}
function stat(host,label,value){const x=elem('div','','card');x.append(elem('small',label),elem('strong',value));host.append(x)}
function summaryTotal(invoice){return invoice.rows.reduce((n,r)=>n+rowData(r).sum,0);}
function currentPeriod(period){const start=windowFrom(period),today=localDate();return cache.filter(d=>!start||(d.date>=start&&d.date<=today));}
const clearPhoto=()=>{if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl='';photo=null;$('preview').removeAttribute('src');$('zoomedPhoto').removeAttribute('src');};
function refreshSuggestions(){
 const vendors=[...new Set(cache.map(d=>d.vendor))].sort((a,b)=>a.localeCompare(b,'ru'));
 $('vendors').replaceChildren();
 for(const v of vendors)option($('vendors'),v,v);
 const names=new Map(full().map(r=>[itemKey(r),r.name+' · ₽/'+r.base]));
 for(const id of ['priceItem','buyItem']){
  const sel=$(id),old=sel.value;sel.replaceChildren();
  if(!names.size)option(sel,'','Нет сохранённых товаров');
  for(const [id,txt] of [...names].sort((a,b)=>a[1].localeCompare(b[1],'ru')))option(sel,id,txt);
  if(names.has(old))sel.value=old;
 }
}
async function viewPhoto(id,host,b){
 try{
  const blob=await byIdb((await dbReady).transaction('photos').objectStore('photos').get(id));
  if(!blob){b.textContent='Фото не сохранено';return;}
  const img=elem('img','','thumb');img.alt='Фото сохранённой накладной';
  const url=URL.createObjectURL(blob);img.src=url;img.onload=img.onerror=()=>URL.revokeObjectURL(url);host.append(img);b.remove();
 }catch{report('Не удалось открыть сохранённое фото.');}
}
const qtyLabel=r=>r.pack ? fmt(r.qty)+' уп. × '+fmt(r.pack)+' '+r.packUnit : fmt(r.qty)+' '+r.unit;
const unitRate=(r)=>money(r.price)+'/'+r.base;
function paintJournal(){
 const list=currentPeriod($('journalPeriod').value).sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created),parent=$('bills'),s=$('journalStats');
 s.replaceChildren();stat(s,'Накладные',fmt(list.length));stat(s,'Поставщики',fmt(new Set(list.map(d=>key(d.vendor))).size));stat(s,'Закупки',money(list.reduce((n,d)=>n+summaryTotal(d),0)));
 parent.replaceChildren();
 if(!list.length){parent.append(card('Поставок пока нет','Сфотографируйте накладную или введите её вручную. Сюда попадут только записи после вашей сверки.'));return;}
 for(const d of list){
  const details=elem('details','','card bill'),summary=elem('summary','','details-head');
  const wrap=elem('span');wrap.append(elem('strong',d.vendor),elem('p',dateLabel(d.date)+' · № '+d.num,'sub'));summary.append(wrap,elem('b',money(summaryTotal(d))));
  const list=elem('ul');
  for(const r of d.rows.map(rowData)){
   const li=elem('li'),left=elem('span',r.name);left.append(elem('small',qtyLabel(r)));
   if(r.pack)left.append(elem('small','Всего '+fmt(r.converted)+' '+r.base));
   const right=elem('span',money(r.sum));right.append(elem('small',unitRate(r)));if(r.pack)right.append(elem('small',money(r.invoicePrice)+'/уп.'));li.append(left,right);list.append(li);
  }
  details.append(summary,list);
  if(d.hash){const b=button('Фото накладной',()=>viewPhoto(d.id,details,b));details.append(b);}
  parent.append(details);
 }
}
function paintPrices(){
 const out=$('pricesList'),stats=$('priceStats'),which=$('priceItem').value,period=$('pricePeriod').value;
 const rows=purchases(currentPeriod(period)).filter(r=>itemKey(r)===which);
 out.replaceChildren();stats.replaceChildren();
 if(!rows.length){out.append(card('Нет данных за этот период','Выберите другой период или добавьте накладную.'));return;}
 const qty=rows.reduce((n,r)=>n+r.converted,0),sum=rows.reduce((n,r)=>n+r.sum,0);
 stat(stats,'Куплено',fmt(qty)+' '+rows[0].base);stat(stats,'Потрачено',money(sum));stat(stats,'Средняя',money(sum/qty)+'/'+rows[0].base);
 const changes=vendorChanges(rows,which);
 if(!changes.length)out.append(card('Нужны две поставки от одного поставщика','Пока показываем суммы и последние фактические цены, без выдуманной динамики.'));
 for(const x of changes){
  const pct=x.pct===null?'':(x.pct>0?'+':'')+fmt(x.pct)+'%';
  const node=card(x.vendor+(pct?' · '+pct:''),money(x.earlier)+' → '+money(x.latest)+' за '+rows[0].base);
  node.append(elem('p',dateLabel(x.prevDate)+' → '+dateLabel(x.lastDate),'sub'));
  out.append(node);
 }
 for(const r of latestByVendor(rows,which))out.append(card(r.vendor+' · '+money(r.price)+'/'+r.base,dateLabel(r.date)+' · № '+r.docs.join(', ')));
}
function paintBuy(){
 const out=$('buyList'),which=$('buyItem').value,qty=number($('buyQty').value);
 const vendors=latestByVendor(full(),which);out.replaceChildren();
 $('buyQtyLabel').firstChild.nodeValue='Сколько нужно'+(vendors.length?' ('+vendors[0].base+')':'');
 if(!vendors.length){out.append(card('Пока нечего сравнивать','Добавьте накладную. Для выбора поставщика по одному товару нужны поставки минимум от двух.'));return;}
 if(!(qty>0)){out.append(card('Укажите количество','Введите объём следующей закупки.'));return;}
 vendors.forEach((r,i)=>{
  const x=card(r.vendor,dateLabel(r.date)+' · № '+r.docs.join(', '));
  if(!i&&vendors.length>1)x.prepend(elem('small','Ниже по последним накладным','price'));
  const cost=elem('div','','metric-line');
  cost.append(elem('span',money(r.price)+'/'+r.base),elem('b',money(r.price*qty),'price'));x.append(cost);out.append(x);
 });
 if(vendors.length>1)out.prepend(card('Разница с ближайшим вариантом: '+money((vendors[1].price-vendors[0].price)*qty),'За '+fmt(qty)+' '+vendors[0].base+' без доставки и минимального заказа.'));
 else out.prepend(card('Пока один поставщик','После второй сопоставимой закупки здесь появится сравнение.'));
}
function paint(){refreshSuggestions();paintJournal();paintPrices();paintBuy();}
function switchPage(k){
 if(!points.includes(k))return;
 activePage=k;points.forEach(x=>$(x).hidden=x!==k);
 for(const b of document.querySelectorAll('[data-page]')){if(b.dataset.page===k)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
 window.scrollTo(0,0);
}
for(const b of document.querySelectorAll('[data-page]'))b.onclick=()=>switchPage(b.dataset.page);
$('journalPeriod').onchange=paintJournal;$('pricePeriod').onchange=$('priceItem').onchange=paintPrices;$('buyItem').onchange=$('buyQty').oninput=paintBuy;

function field(host,name,opt={}){
 const label=elem('label',name);const input=opt.options?elem('select'):elem(opt.multiline?'textarea':'input');
 if(opt.multiline)input.rows=2;
 input.setAttribute('aria-label',name);
 if(opt.options){if(opt.empty||opt.value==='')option(input,'',opt.emptyLabel||'Выберите');for(const n of opt.options)option(input,n,n);}
 if(opt.numeric)input.inputMode='decimal';
 if(opt.max)input.maxLength=opt.max;
 input.value=opt.value??'';label.append(input);host.append(label);return input;
}
function redrawRows(){
 const parent=$('editorRows');parent.replaceChildren();
 rows.forEach((r,i)=>{
  const x=card('',null),head=elem('div','','linehead');
  head.append(elem('strong','Позиция '+(i+1)),button('Убрать',()=>{rows.splice(i,1);if(!rows.length)rows.push(emptyRow());redrawRows();}));x.append(head);
  const name=field(x,'Товар',{value:r.name,max:180,multiline:true}),cells=elem('div','','linecalc');
  const qty=field(cells,'Количество',{value:r.qty,numeric:true}),unit=field(cells,'Единица в накладной',{value:r.unit,options:units});
  const sum=field(cells,'Сумма строки, ₽',{value:r.sum,numeric:true});
  const setup=elem('div','','linecalc pack-setup');
  let specified=r.packManual??(r.packUnit!=null), suggested=inferPack(r.name);
  const legacy=clean(r.pack)&&r.unit==='уп';
  const packUnit=field(setup,'Единица внутри упаковки',{value:r.packUnit??(legacy?'кг':suggested?.unit??''),options:packUnits,empty:true,emptyLabel:'Без пересчёта'});
  const pack=field(setup,'В одной упаковке',{value:specified||legacy?r.pack:suggested?.size,numeric:true});
  const note=elem('p','','sub');
  const info=elem('p','','pack-result');x.append(cells,setup,note,info);
  const unitWarning=elem('p','Единица в накладной не прочиталась. Выберите её с фото.','warn sub');
  if(r.unitNeedsReview)x.append(unitWarning);
  if(r.nameNeedsReview)x.append(elem('p','Название не удалось прочитать уверенно. Сверьте и впишите его с фото.','warn sub'));
  if(r.qtyDerived)x.append(elem('p','Количество рассчитано по цене и сумме. Сверьте его с документом.','sub'));
  if(r.ttnGross)x.append(elem('p','Вес брутто в накладной: '+fmt(r.ttnGross)+' кг. В цену за единицу он не входит.','sub'));
  const confirm=elem('label','','reviewline'),check=elem('input');check.type='checkbox';check.checked=!r.review;
  if(r.review||r.mismatch){
   confirm.append(check,document.createTextNode(r.mismatch?'В исходной строке суммы не сошлись. Я сверил цифры.':'Я сверил строку с накладной.'));x.append(confirm);
   check.onchange=()=>{r.review=!check.checked;};
  }
  function bind(event){
   if(event&&(event.target===pack||event.target===packUnit)){specified=true;if(event.target===packUnit&&!packUnit.value)pack.value='';}
   if(event?.target===name&&!specified&&!legacy){
    suggested=inferPack(name.value);pack.value=suggested?.size??'';packUnit.value=suggested?.unit??'';
   }
   Object.assign(r,{name:name.value,qty:qty.value,unit:unit.value,sum:sum.value,
    packManual:specified,pack:packaged(unit.value)?pack.value:'',packUnit:packaged(unit.value)?packUnit.value:''});
   if(event&&r.ocr){r.review=true;check.checked=false;}
   setup.hidden=!packaged(r.unit);unitWarning.hidden=!!r.unit;
   note.textContent=setup.hidden?'':!specified&&suggested?'Фасовка из названия. Сверьте перед сохранением.':'Если продаётся упаковками, укажите, сколько в одной.';
   const v=rowData(r);
   info.replaceChildren();
   if(v.unit&&Number.isFinite(v.price)&&v.converted>0){
    info.append(elem('span',qtyLabel(v)+' · '+money(v.invoicePrice)+'/'+(v.pack?'уп.':v.unit)));
    if(v.pack)info.append(elem('strong','Всего '+fmt(v.converted)+' '+v.base+' · '+unitRate(v)));
   }else info.textContent=v.unit?'Цена появится после ввода количества и суммы.':'Чтобы рассчитать цену, выберите единицу из накладной.';
   subtotal();
  }
  r.ocr ||= !!r.review;
  for(const input of [name,qty,unit,sum,pack,packUnit])input.addEventListener('input',bind);
  parent.append(x);bind();
 });subtotal();
}
function subtotal(){
 $('subtotal').textContent=money(rows.reduce((s,r)=>{const v=rowData(r).sum;return s+(Number.isFinite(v)?v:0);},0));
}
$('checkImported').onclick=()=>{
 for(const row of rows)row.review=false;
 redrawRows();$('checkImported').hidden=true;
 state('Строки отмечены сверенными. Нажмите «Сверить и сохранить поставку», чтобы добавить её в журнал.');
};
function reset(){
 $('checkImported').hidden=true;
 ++generation;clearPhoto();rows=[emptyRow()];$('invoice').reset();$('camera').value=$('file').value='';
 $('date').value=localDate();$('figure').hidden=true;$('ocrDetails').hidden=true;$('readPhoto').hidden=true;$('cropChoice').hidden=true;$('scanCandidates').hidden=true;$('scanCandidates').replaceChildren();
 $('scanStatus').textContent='Фото обрабатывается на устройстве. Сверяйте распознанные строки.';state('');redrawRows();
}
function openInvoice(withCamera=false){
 reset();$('editor').showModal();if(withCamera)$('camera').click();
}
$('photo').onclick=()=>openInvoice(true);
$('manual').onclick=()=>openInvoice(false);
$('cancel').onclick=()=>{if(saving)return;$('editor').close();};
$('editor').addEventListener('close',()=>{++generation;clearPhoto();});
$('editor').addEventListener('cancel',e=>{if(saving)e.preventDefault()});
$('zoomPhoto').onclick=()=>{if(!photoUrl)return;$('zoomedPhoto').src=photoUrl;$('photoZoom').showModal();};
$('closeZoom').onclick=()=>$('photoZoom').close();
$('useCamera').onclick=()=>$('camera').click();
$('browsePhoto').onclick=()=>$('file').click();
$('addRow').onclick=()=>{rows.push(emptyRow());redrawRows();$('editorRows').lastElementChild?.querySelector('input')?.focus();};
for(const id of ['camera','file'])$(id).addEventListener('change',e=>{
 const f=e.target.files?.[0];if(!f)return;
 if(!/^image\/(?:jpeg|png|webp)$/i.test(f.type)||f.size>18*1024*1024){
  $('scanStatus').textContent='Выберите JPEG, PNG или WebP до 18 МБ.';return;
 }
 ++generation;clearPhoto();photo=f;photoUrl=URL.createObjectURL(photo);
 if($('date').value===localDate())$('date').value='';
 $('preview').src=photoUrl;$('photoName').textContent=photo.name;$('figure').hidden=false;$('readPhoto').hidden=false;$('cropChoice').hidden=false;$('scanCandidates').hidden=true;$('scanCandidates').replaceChildren();
 $('scanStatus').textContent='Фото добавлено. Нажмите «Распознать» или заполните поля вручную.';
});
function library(){
 if(ocrLib)return ocrLib;
 ocrLib=new Promise((resolve,reject)=>{
  const s=elem('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';
  s.integrity='sha384-r1ru3tcf6FhnCFR4B7pIFG+BhFF9LlFtz/P1y4pblWn3AGs9y3lBx5SKLNf4+rED';s.crossOrigin='anonymous';
  s.onload=()=>window.Tesseract?resolve(window.Tesseract):reject(new Error('OCR unavailable'));
  s.onerror=()=>reject(new Error('OCR unavailable'));document.head.append(s);
 }).catch(e=>{ocrLib=null;throw e;});
 return ocrLib;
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
$('readPhoto').onclick=async()=>{
 if(!photo||scanning)return;
 const gen=generation,source=photo;let worker,timer,expired=false;scanning=true;$('readPhoto').disabled=true;
 const current=()=>gen===generation&&$('editor').open&&!expired;
 $('scanStatus').textContent='Загружается распознавание. Фото не отправляется на сервер.';
 const run=async()=>{
  const T=await library(), choice=$('crop').value;
  const portion=choice==='top72'?.72:(choice==='top55'||choice==='virgo')?.55:choice==='upd'?.65:1;
  const image=await ocrImage(source,portion,choice!=='auto');
  if(!current())return;
  worker=await T.createWorker(['rus','eng'],1,{corePath:'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0',workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js',
   logger:m=>{if(current()&&m.status==='recognizing text')$('scanStatus').textContent='Распознаю накладную: '+Math.floor(m.progress*100)+'%';}});
  if(!current()){await worker.terminate();worker=null;return;}
  const rec=async input=>(await worker.recognize(input,{}, {text:true,blocks:true})).data;
  const main=(choice==='upd'||choice==='virgo')?{text:'',blocks:[]}:await rec(image);
  if(!current())return;
  const notice=layoutNotice(main.text,image.width>image.height);
  if(notice){candidateButtons([]);$('scanStatus').textContent=notice;return;}
  let fields=null,got=parseInvoiceOcr(main);
  if(got.ttn&&isEastWest(main)){
   $('scanStatus').textContent='Проверяю сумму и количество по колонкам накладной…';
   fields=await regionalOcr(worker,source);
   if(!current())return;
   got=parseInvoiceOcr(main,fields);
  }
  if(!got.ttn&&(choice==='virgo'||isVirgo(main.text))){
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
  $('rawText').value=got.source;$('ocrDetails').hidden=!got.source;
  const rowsSum=got.rows.reduce((n,r)=>n+number(r.sum),0);
  if(!got.rows.length&&!got.ttn&&!standardSeller(got.vendor)&&!/^Шанхай-Торг$/iu.test(got.vendor))got.date='';
  candidateButtons(got.rows.length&&Number.isFinite(number(got.expected))&&Math.abs(rowsSum-number(got.expected))<.02?[]:got.candidates);
  for(const k of ['vendor','num','date','expected'])if(got[k]&&(!$(k).value||k==='date'&&$(k).value===localDate()))$(k).value=got[k];
  if(got.rows.length){
   const manual=rows.filter(r=>clean(r.name)||clean(r.qty)||clean(r.sum));
   const seen=new Set(manual.map(r=>JSON.stringify([key(r.name),number(r.qty),number(r.sum)])));
   rows=[...manual,...got.rows.filter(r=>!seen.has(JSON.stringify([key(r.name),number(r.qty),number(r.sum)])))];redrawRows();
   $('scanStatus').textContent='Найдено строк: '+got.rows.length+'. Сверьте их с фото. Остальные позиции при необходимости добавьте вручную.';
  }else $('scanStatus').textContent='Не удалось сверить таблицу с итогом. Попробуйте более ровное фото или воспользуйтесь «Вставить накладные» в журнале.';
 };
 try{await Promise.race([run(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('time')),145000);})]);}
 catch(e){if(current())$('scanStatus').textContent='С фото не удалось распознать позиции. Выберите более чёткое фото или введите строки вручную.';expired=true;}
 finally{clearTimeout(timer);if(worker)await worker.terminate().catch(()=>{});scanning=false;$('readPhoto').disabled=false;}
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
   rows=d.rows.map(r=>({...r}));redrawRows();$('checkImported').hidden=false;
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
 const d={vendor:clean($('vendor').value),num:clean($('num').value),date:$('date').value,expected:clean($('expected').value),rows:rows.map(r=>({...r,name:clean(r.name)})),created:Date.now()};
 const invalid=validate(d);if(invalid){state(invalid);return;}
 saving=true;$('save').disabled=true;$('cancel').disabled=true;state('');
 try{
  d.id=invoiceKey(d);
  if(photo){
   const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',await photo.arrayBuffer()));
   d.hash=Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
  }
  await store(d,photo);
  cache=await getData();$('editor').close();paint();switchPage('journal');report('Поставка '+d.num+' сохранена на этом устройстве.');
 }catch(e){
  state(e?.name==='ConstraintError'?'Такая накладная или фотография уже есть в журнале.':'Не удалось сохранить. Проверьте свободное место и доступ браузера к хранилищу.');
 }finally{saving=false;$('save').disabled=false;$('cancel').disabled=false;}
};
try{cache=await getData();paint();}catch{report('Хранилище браузера недоступно. Откройте Саплай в обычной вкладке.');}
