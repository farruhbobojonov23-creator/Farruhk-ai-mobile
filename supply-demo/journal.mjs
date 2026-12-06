import {clean,key,number,units,money,fmt,localDate,dateLabel,invoiceKey,itemKey,emptyRow,rowData,validate,parseScan,purchases,latestByVendor,vendorChanges,windowFrom} from './journal-core.mjs?v=1';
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
const clearPhoto=()=>{if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl='';photo=null;$('preview').removeAttribute('src');};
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
   const li=elem('li'),left=elem('span',r.name);left.append(elem('small',fmt(r.qty)+' '+r.unit+(r.pack?' × '+fmt(r.pack)+' кг':'')));
   const right=elem('span',money(r.sum));right.append(elem('small',money(r.price)+'/'+r.base));li.append(left,right);list.append(li);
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
 const label=elem('label',name);const input=opt.options?elem('select'):elem('input');
 input.setAttribute('aria-label',name);
 if(opt.options)for(const n of opt.options)option(input,n,n);
 if(opt.numeric)input.inputMode='decimal';
 if(opt.max)input.maxLength=opt.max;
 input.value=opt.value??'';label.append(input);host.append(label);return input;
}
function redrawRows(){
 const parent=$('editorRows');parent.replaceChildren();
 rows.forEach((r,i)=>{
  const x=card('',null),head=elem('div','','linehead');
  head.append(elem('strong','Позиция '+(i+1)),button('Убрать',()=>{rows.splice(i,1);if(!rows.length)rows.push(emptyRow());redrawRows();}));x.append(head);
  const name=field(x,'Товар',{value:r.name,max:180}),cells=elem('div','','linecalc');
  const qty=field(cells,'Количество',{value:r.qty,numeric:true}),unit=field(cells,'Единица',{value:r.unit,options:units});
  const sum=field(cells,'Сумма строки, ₽',{value:r.sum,numeric:true}),pack=field(cells,'Вес одной упаковки, кг',{value:r.pack,numeric:true});
  const info=elem('p','','sub');x.append(cells,info);
  const confirm=elem('label','','reviewline'),check=elem('input');check.type='checkbox';check.checked=!r.review;
  if(r.review||r.mismatch){
   confirm.append(check,document.createTextNode(r.mismatch?'В исходной строке суммы не сошлись. Я сверил цифры.':'Я сверил строку с накладной.'));x.append(confirm);
   check.onchange=()=>{r.review=!check.checked;};
  }
  function bind(){
   Object.assign(r,{name:name.value,qty:qty.value,unit:unit.value,sum:sum.value,pack:pack.value});
   pack.parentElement.hidden=r.unit!=='уп';
   const v=rowData(r);
   info.textContent=Number.isFinite(v.price)&&v.converted>0?(fmt(v.converted)+' '+v.base+' · '+money(v.price)+'/'+v.base):'Цена за единицу появится после ввода количества и суммы.';
   subtotal();
  }
  for(const input of [name,qty,unit,sum,pack])input.addEventListener('input',bind);
  parent.append(x);bind();
 });subtotal();
}
function subtotal(){
 $('subtotal').textContent=money(rows.reduce((s,r)=>{const v=rowData(r).sum;return s+(Number.isFinite(v)?v:0);},0));
}
function reset(){
 ++generation;clearPhoto();rows=[emptyRow()];$('invoice').reset();$('camera').value=$('file').value='';
 $('date').value=localDate();$('figure').hidden=true;$('ocrDetails').hidden=true;$('readPhoto').hidden=true;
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
$('useCamera').onclick=()=>$('camera').click();
$('browsePhoto').onclick=()=>$('file').click();
$('addRow').onclick=()=>{rows.push(emptyRow());redrawRows();$('editorRows').lastElementChild?.querySelector('input')?.focus();};
for(const id of ['camera','file'])$(id).addEventListener('change',e=>{
 const f=e.target.files?.[0];if(!f)return;
 if(!/^image\/(?:jpeg|png|webp)$/i.test(f.type)||f.size>18*1024*1024){
  $('scanStatus').textContent='Выберите JPEG, PNG или WebP до 18 МБ.';return;
 }
 ++generation;clearPhoto();photo=f;photoUrl=URL.createObjectURL(photo);
 $('preview').src=photoUrl;$('photoName').textContent=photo.name;$('figure').hidden=false;$('readPhoto').hidden=false;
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
async function ocrImage(file){
 const img=await createImageBitmap(file);
 try{
  const s=Math.min(1,2200/Math.max(img.width,img.height)),c=elem('canvas');
  c.width=Math.max(1,Math.round(img.width*s));c.height=Math.max(1,Math.round(img.height*s));
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);
  return c;
 }finally{img.close();}
}
$('readPhoto').onclick=async()=>{
 if(!photo||scanning)return;
 const gen=generation,source=photo;let worker,timer,expired=false;scanning=true;$('readPhoto').disabled=true;
 const current=()=>gen===generation&&$('editor').open&&!expired;
 $('scanStatus').textContent='Загружается распознавание. Фото не отправляется на сервер.';
 const run=async()=>{
  const T=await library(), image=await ocrImage(source);
  if(!current())return;
  worker=await T.createWorker(['rus','eng'],1,{corePath:'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0',workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js',
   logger:m=>{if(current()&&m.status==='recognizing text')$('scanStatus').textContent='Распознаю накладную: '+Math.floor(m.progress*100)+'%';}});
  if(!current()){await worker.terminate();worker=null;return;}
  const {data}=await worker.recognize(image);
  if(!current())return;
  const got=parseScan(data.text);$('rawText').value=got.source;$('ocrDetails').hidden=!got.source;
  for(const k of ['vendor','num','date','expected'])if(got[k]&&(!$(k).value||k==='date'&&$(k).value===localDate()))$(k).value=got[k];
  if(got.rows.length){
   const manual=rows.filter(r=>clean(r.name)||clean(r.qty)||clean(r.sum));
   const seen=new Set(manual.map(r=>JSON.stringify([key(r.name),number(r.qty),number(r.sum)])));
   rows=[...manual,...got.rows.filter(r=>!seen.has(JSON.stringify([key(r.name),number(r.qty),number(r.sum)])))];redrawRows();
   $('scanStatus').textContent='Найдено строк: '+got.rows.length+'. Сверьте их с фото. Остальные позиции при необходимости добавьте вручную.';
  }else $('scanStatus').textContent='Текст прочитан, но строки не удалось надёжно разделить. Откройте текст и перенесите позиции вручную.';
 };
 try{await Promise.race([run(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('time')),115000);})]);}
 catch(e){if(current())$('scanStatus').textContent='С фото не удалось распознать позиции. Выберите более чёткое фото или введите строки вручную.';expired=true;}
 finally{clearTimeout(timer);if(worker)await worker.terminate().catch(()=>{});scanning=false;$('readPhoto').disabled=false;}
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
