/* FARUKH PRINT — independent library of user-supplied labels.
   Original PDF/JPG/PNG bytes are stored in IndexedDB, not in the food catalog.
   Printing is delegated to the existing authenticated V3 BT print bridge. */
(function(){
'use strict';
var $=id=>document.getElementById(id);
var DB='farukh-print-custom-labels-v1',STORE='labels',MAX_BYTES=8*1024*1024;
var selected=null,record=null,canvas=null,renderToken=0,printing=false,dbPromise=null;
var remoteRevision=-1,remoteItems=[],remoteFiles=new Map();
var currentCategory='58x40',thumbnailEpoch=0,thumbObserver=null,previewCache=new Map();
var renderedRemoteKey=null,remoteListPending=null,selectionTicket=0;
var verifiedCredentials=null,lastListCheck=0,backgroundSync=null;
function credentialsKey(){try{return JSON.stringify(remoteCredentials());}catch(_){return null;}}
function hasVerifiedList(){var key=credentialsKey();return !!key&&!!verifiedScope&&key===verifiedCredentials;}
function clearRemoteView(){
 verifiedScope=null;verifiedCredentials=null;remoteRevision=-1;remoteItems=[];lastListCheck=0;renderedRemoteKey=null;
 remoteFiles.clear();previewCache.clear();remotePending.clear();thumbnailEpoch++;thumbQueue=[];
 if(thumbObserver){thumbObserver.disconnect();thumbObserver=null;}
 selectionTicket++;renderToken++;canvas=null;
 if($('custom-list')){$('custom-list').replaceChildren();updateCategoryButtons([]);$('custom-count').textContent='0 сохранено';applyRecord(null);}
}
var cacheDB=null,verifiedScope=null,remotePending=new Map(),thumbQueue=[],thumbRunning=0;
var itemVersion=x=>JSON.stringify([x.checksum,x.updatedAt,x.name,x.mime,x.format,x.rotate]);
// Cache access follows a successful authenticated list request. No raw credentials on disk.
async function cacheScope(){
 try{
  var c=remoteCredentials();
  var hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(c)));
  return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
 }catch(_){return null;}
}
function openSharedCache(){
 if(!cacheDB)cacheDB=new Promise((resolve,reject)=>{
  var req=indexedDB.open('farukh-print-shared-cache-v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('artwork',{keyPath:'key'});
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
  req.onblocked=()=>reject(Error('Cache blocked'));
 }).catch(e=>{cacheDB=null;throw e;});
 return cacheDB;
}
async function cacheOp(mode,fn){
 try{
  var db=await openSharedCache();
  return await new Promise((resolve,reject)=>{
   var tx=db.transaction('artwork',mode),req;
   tx.oncomplete=()=>resolve(req?.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
   req=fn(tx.objectStore('artwork'));
  });
 }catch(_){return null;}
}
var cacheKey=(scope,item,kind)=>scope+':'+item.id+':'+kind;
async function cacheRead(scope,item,kind){
 if(!scope)return null;
 var x=await cacheOp('readonly',store=>store.get(cacheKey(scope,item,kind)));
 return x?.version===itemVersion(item)?x.data:null;
}
async function cacheWrite(scope,item,kind,data){
 if(!scope||verifiedScope!==scope||!remoteItems.some(x=>x.id===item.id&&itemVersion(x)===itemVersion(item)))return;
 await cacheOp('readwrite',store=>store.put({key:cacheKey(scope,item,kind),scope,id:item.id,version:itemVersion(item),data}));
}
async function pruneCache(scope,items){
 if(!scope)return;
 var versions=new Map(items.map(x=>[x.id,itemVersion(x)]));
 await cacheOp('readwrite',store=>{
  var req=store.openCursor();
  req.onsuccess=()=>{
   var c=req.result;if(!c)return;
   var x=c.value;if(x.scope!==scope||versions.get(x.id)!==x.version)c.delete();
   c.continue();
  };
  return req;
 });
}
function enqueueThumbnail(item,target,placeholder,epoch){
 thumbQueue.push({item,target,placeholder,epoch});pumpThumbnails();
}
function pumpThumbnails(){
 while(thumbRunning<2&&thumbQueue.length){
  var j=thumbQueue.shift();if(j.epoch!==thumbnailEpoch||!j.target.isConnected)continue;
  thumbRunning++;
  drawThumbnail(j.item,j.target,j.placeholder,j.epoch).finally(()=>{thumbRunning--;pumpThumbnails();});
 }
}
// An authenticated employee must use the shared library, even on an older device.
var managed=()=>window.FARUKH_PRINT_EMPLOYEE_ENTRY===true||localStorage.getItem('farukh-print:staff-managed:v1')==='1'||window.FARUKH_PRINT_STAFF_API?.loggedIn?.()===true;
function remoteCredentials(){
 var saved=JSON.parse(localStorage.getItem('farukh-print:device:v1')||'null');
 var session=localStorage.getItem('farukh-print:staff-session:v1')||sessionStorage.getItem('farukh-print:staff-session:v1');
 if(!saved?.token||!session)throw new Error('Подключи устройство и войди под логином сотрудника.');
 return {'X-Farukh-Print-Device':saved.token,'X-Farukh-Print-Staff':session};
}
async function remoteRequest(path=''){
 var res=await fetch('/api/farukh-print/device/staff/custom-labels'+path,{
  credentials:'same-origin',cache:'no-store',headers:remoteCredentials()});
 var data=await res.json().catch(()=>({}));
 if(!res.ok){var err=new Error(data.error||'Библиотека недоступна. Проверь интернет.');err.httpStatus=res.status;throw err;}
 return data;
}
async function remoteList(){
 var key=credentialsKey();
 if(verifiedCredentials&&verifiedCredentials!==key)clearRemoteView();
 var scope=await cacheScope(),pending=remoteListPending;
 if(!key||credentialsKey()!==key)throw Error('Сессия изменилась. Открой список заново.');
 if(!pending||pending.scope!==scope){pending={scope,promise:remoteRequest()};remoteListPending=pending;}
 var result;
 try{result=await pending.promise;}catch(e){
  if(credentialsKey()===key&&(e.httpStatus===401||e.httpStatus===403))clearRemoteView();
  throw e;
 }finally{if(remoteListPending===pending)remoteListPending=null;}
 if(credentialsKey()!==key||await cacheScope()!==scope)throw Error('Сессия изменилась. Открой список заново.');
 var items=result.items||[],changed=verifiedScope!==scope||remoteRevision!==result.revision;
 if(verifiedScope!==scope||!scope){remoteFiles.clear();previewCache.clear();remotePending.clear();renderedRemoteKey=null;}
 else if(changed){
  var versions=new Map(items.map(x=>[x.id,itemVersion(x)]));
  for(var old of remoteItems)if(versions.get(old.id)!==itemVersion(old)){remoteFiles.delete(old.id);previewCache.delete(old.id);}
 }
 verifiedScope=scope;verifiedCredentials=key;lastListCheck=Date.now();remoteRevision=result.revision;remoteItems=items;
 if(changed)void pruneCache(scope,items);
 if(selected&&!remoteItems.some(x=>x.id===selected)){applyRecord(null);canvas=null;}
 return remoteItems;
}
async function remoteLabel(id){
 var meta=remoteItems.find(x=>x.id===id),scope=verifiedScope;
 if(!meta)throw Error('Этот макет удалён владельцем. Обнови список.');
 if(await cacheScope()!==scope)throw Error('Сессия изменилась. Открой список заново.');
 var version=itemVersion(meta),key=JSON.stringify([scope,id,version]);
 if(remoteFiles.has(id))return remoteFiles.get(id);
 if(remotePending.has(key))return remotePending.get(key);
 var task=(async()=>{
  var bytes=await cacheRead(scope,meta,'original');
  if(!(bytes instanceof ArrayBuffer)){
   var result=await remoteRequest('/'+encodeURIComponent(id)),item=result.item;
   if(itemVersion(item)!==version)throw Error('Макет изменился. Обнови список.');
   var binary=atob(item.base64),decoded=new Uint8Array(binary.length);
   for(var i=0;i<decoded.length;i++)decoded[i]=binary.charCodeAt(i);
   bytes=decoded.buffer;
  }
  if(await cacheScope()!==scope||verifiedScope!==scope||!remoteItems.some(x=>x.id===id&&itemVersion(x)===version))
   throw Error('Макет изменился. Обнови список.');
  var saved={...meta,bytes};
  remoteFiles.set(id,saved);
  if(bytes.byteLength<=2*1024*1024)void cacheWrite(scope,meta,'original',bytes);
  return saved;
 })();
 remotePending.set(key,task);
 try{return await task;}finally{if(remotePending.get(key)===task)remotePending.delete(key);}
}
var guestItems=[],guestPending=null,guestFetched=0;
var staffLibrary=()=>managed()&&window.FARUKH_PRINT_STAFF_API?.loggedIn?.()===true;
var guestMode=()=>!canEdit()&&!staffLibrary();
async function guestList(force=false){
 if(!force&&guestFetched&&Date.now()-guestFetched<15000)return guestItems;
 if(!guestPending)guestPending=(async()=>{
  var res=await fetch('/api/farukh-print/preview/custom-labels',{cache:'no-store',credentials:'omit'});
  if(!res.ok)throw Error('Не удалось загрузить открытые макеты. Попробуй ещё раз.');
  var data=await res.json();
  guestItems=(Array.isArray(data.items)?data.items:[]).filter(x=>x&&typeof x.name==='string'&&sizes[x.format]
   &&/^preview-label-[a-f0-9]{24}$/.test(x.id)&&typeof x.previewUrl==='string'
   &&new RegExp('^/api/farukh-print/preview/custom-labels/'+x.id+'/[a-f0-9]{24}$').test(x.previewUrl))
   .map(x=>({...x,guestPreview:true}));
  guestFetched=Date.now();return guestItems;
 })().finally(()=>{guestPending=null;});
 return guestPending;
}
async function guestArtwork(item){
 var img=new Image();
 await new Promise((resolve,reject)=>{
  img.onload=resolve;img.onerror=()=>reject(Error('Предпросмотр недоступен. Обнови список.'));
  img.src=item.previewUrl;
 });
 return img;
}
var sizes={'58x40':[464,320],'30x20':[240,160]};
var el=(tag,cls,text)=>{var x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x;};
var bridge=()=>window.FARUKH_PRINT_CUSTOM_BRIDGE;
var canEdit=()=>bridge()?.canManage()===true;
function status(msg,error){
 var node=$('custom-status');if(!node)return;
 node.textContent=msg;node.dataset.error=error?'yes':'no';
}
function openDB(){
 if(dbPromise)return dbPromise;
 dbPromise=new Promise((resolve,reject)=>{
  if(!window.indexedDB)return reject(new Error('На этом устройстве недоступно постоянное хранилище.'));
  var req=indexedDB.open(DB,1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE,{keyPath:'id'});};
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error||new Error('Не удалось открыть базу.'));
  req.onblocked=()=>reject(new Error('Закрой другие вкладки FARUKH PRINT и повтори.'));
 }).catch(e=>{dbPromise=null;throw e});
 return dbPromise;
}
async function requestStore(mode,operation){
 var db=await openDB();
 return new Promise((resolve,reject)=>{
  var tx=db.transaction(STORE,mode),result,failed=false;
  tx.oncomplete=()=>resolve(result);
  tx.onerror=()=>{failed=true;reject(tx.error||new Error('Ошибка сохранения.'));};
  tx.onabort=()=>{if(!failed)reject(tx.error||new Error('Запись отменена.'));};
  try{result=operation(tx.objectStore(STORE));}catch(e){tx.abort();reject(e);}
 });
}
async function allLabels(){
 var req;
 await requestStore('readonly',store=>{req=store.getAll();});
 return (req.result||[]).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
}
async function getLabel(id){
 if(guestMode())return guestItems.find(x=>x.id===id)||null;
 if(staffLibrary())return remoteLabel(id);
 var req;await requestStore('readonly',s=>{req=s.get(id);});return req.result||null;
}
async function saveLabel(item){await requestStore('readwrite',s=>s.put(item));}
async function deleteLabel(id){await requestStore('readwrite',s=>s.delete(id));}
function uid(){return window.crypto?.randomUUID?.()||'custom-'+Date.now()+'-'+Math.random().toString(36).slice(2);}
function formatName(v){return sizes[v]?(v==='58x40'?'58 × 40':'30 × 20'):'неизвестный';}
function fileType(file){
 var ext=(file.name.split('.').pop()||'').toLowerCase();
 if(ext==='pdf'||file.type==='application/pdf')return 'application/pdf';
 if(ext==='png'||file.type==='image/png')return 'image/png';
 if(['jpg','jpeg'].includes(ext)||file.type==='image/jpeg')return 'image/jpeg';
 throw new Error('Поддерживаются только PDF, PNG и JPG.');
}
function signatureOk(bytes,type){
 var p=new Uint8Array(bytes.slice(0,8));
 if(type==='application/pdf')return String.fromCharCode(...p.slice(0,5))==='%PDF-';
 if(type==='image/png')return p.length===8&&p.every((v,i)=>v===[137,80,78,71,13,10,26,10][i]);
 return p[0]===255&&p[1]===216&&p[2]===255;
}
function loadScript(src){
 return new Promise((resolve,reject)=>{
  var script=document.createElement('script');script.src=src;script.async=true;
  script.onload=()=>resolve();script.onerror=()=>{script.remove();reject(new Error('Не удалось загрузить PDF-движок.'));};
  document.head.append(script);
 });
}
var pdfLoading=null;
function loadPdf(){
 if((window.pdfjsLib||window.PDFJS)?.getDocument)return Promise.resolve(window.pdfjsLib||window.PDFJS);
 if(!pdfLoading)pdfLoading=(async()=>{
  var options=['/farukh-print/vendor/pdfjs.js','https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'];
  for(var src of options){
   try{
    await loadScript(src);
    var pdf=window.pdfjsLib||window.PDFJS;
    if(pdf?.getDocument){
     var worker=src.startsWith('https://')?
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js':
      '/farukh-print/vendor/pdfjs.worker.js';
     if(pdf.GlobalWorkerOptions)pdf.GlobalWorkerOptions.workerSrc=worker;
     else pdf.workerSrc=worker;
     return pdf;
    }
   }catch(_){}
  }
  throw new Error('PDF-движок недоступен. Проверь интернет и повтори.');
 })().catch(err=>{pdfLoading=null;throw err});
 return pdfLoading;
}
async function pdfImage(item){
 var lib=await loadPdf(),array=new Uint8Array(item.bytes.slice(0));
 var task=lib.getDocument({data:array});
 var documentPdf=await (task.promise||task),page;
 try{
  page=await documentPdf.getPage(1);
  var viewportFor=scale=>{var v=page.getViewport({scale:scale});return v?.width?v:page.getViewport(scale);};
  var v=viewportFor(1),ratio=Math.min(3.5,Math.max(1,1200/Math.max(v.width,v.height)));
  var viewport=viewportFor(ratio);
  var c=document.createElement('canvas');c.width=Math.ceil(viewport.width);c.height=Math.ceil(viewport.height);
  var ctx=c.getContext('2d');if(!ctx)throw new Error('Не удалось создать PDF-предпросмотр.');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
  var work=page.render({canvasContext:ctx,viewport:viewport,background:'rgb(255,255,255)'});
  await (work.promise||work);
  if(documentPdf.numPages>1)status('У PDF несколько страниц. Печатается только первая страница.',false);
  return c;
 }finally{try{await documentPdf.destroy?.();}catch(_){}}
}
async function rasterImage(item){
 var blob=new Blob([item.bytes],{type:item.mime}),url=URL.createObjectURL(blob);
 try{
  var picture=new Image();
  picture.src=url;
  await new Promise((resolve,reject)=>{
   if(picture.complete&&picture.naturalWidth)return resolve();
   picture.onload=resolve;picture.onerror=()=>reject(new Error('Изображение не открывается.'));
  });
  if(!picture.naturalWidth||!picture.naturalHeight)throw new Error('У изображения нет размеров.');
  return picture;
 }finally{ /* Called after drawImage; the URL is also stored on the image. */
  setTimeout(()=>URL.revokeObjectURL(url),1500);
 }
}
async function renderLabel(item){
 var dims=sizes[item.format];
 if(!dims)throw new Error('Выбери размер этикетки.');
 var source=item.mime==='application/pdf'?await pdfImage(item):await rasterImage(item);
 var out=document.createElement('canvas');out.width=dims[0];out.height=dims[1];
 var g=out.getContext('2d',{willReadFrequently:true});
 if(!g)throw new Error('Canvas недоступен для печати.');
 g.fillStyle='#fff';g.fillRect(0,0,out.width,out.height);
 var sw=source.width||source.naturalWidth,sh=source.height||source.naturalHeight;
 var rotate=!!item.rotate,footprintW=rotate?sh:sw,footprintH=rotate?sw:sh;
 var scale=Math.min(out.width/footprintW,out.height/footprintH);
 // Contain only: never crop letters or distort printed proportions.
 g.save();g.translate(out.width/2,out.height/2);
 if(rotate)g.rotate(-Math.PI/2);
 g.drawImage(source,-sw*scale/2,-sh*scale/2,sw*scale,sh*scale);g.restore();
 return out;
}
function formItem(){
 if(!record)throw new Error('Сначала загрузи файл или выбери сохранённый макет.');
 if(managed())return {...record};
 var title=$('custom-name').value.trim();
 if(!title||title.length>100)throw new Error('Название должно содержать от 1 до 100 символов.');
 var format=$('custom-size').value;if(!sizes[format])throw new Error('Неизвестный размер.');
 return {...record,name:title,format:format,rotate:$('custom-rotate').checked,updatedAt:Date.now()};
}
async function refreshPreview(){
 var ticket=++renderToken;
 if(!record){$('custom-preview').hidden=true;$('custom-preview-empty').hidden=false;canvas=null;return;}
 try{
  var updated=record.guestPreview?record:formItem();
  status('Готовлю предпросмотр…');
  var next=updated.guestPreview?await guestArtwork(updated):await renderLabel(updated);
  if(ticket!==renderToken)return;
  canvas=updated.guestPreview?null:next;
  var prev=$('custom-preview');prev.width=next.width;prev.height=next.height;
  prev.getContext('2d').drawImage(next,0,0);
  prev.hidden=false;$('custom-preview-empty').hidden=true;
  status(updated.guestPreview?'Макет '+formatName(updated.format)+' мм · только просмотр.':'Макет '+formatName(updated.format)+' мм · чёрно-белая термопечать. Проверь первую наклейку.');
 }catch(e){if(ticket!==renderToken)return;canvas=null;$('custom-preview').hidden=true;$('custom-preview-empty').hidden=false;status(e.message,true);}
}
async function drawThumbnail(item,target,placeholder,epoch){
 try{
  var shared=!item.guestPreview&&staffLibrary(),scope=verifiedScope,version=itemVersion(item);
  var artwork=item.guestPreview?null:previewCache.get(item.id);
  if(shared&&await cacheScope()!==scope)return;
  if(!artwork&&shared){
   var stored=await cacheRead(scope,item,'thumbnail');
   if(stored instanceof ArrayBuffer){
    try{artwork=await rasterImage({bytes:stored,mime:'image/png'});}catch(_){}
   }
  }
  if(!artwork){
   var full=await getLabel(item.id);
   artwork=full?.guestPreview?await guestArtwork(full):await renderLabel(full);
   if(shared&&scope&&artwork.toBlob){
    var tiny=document.createElement('canvas'),ratio=Math.min(1,240/Math.max(artwork.width,artwork.height));
    tiny.width=Math.max(1,Math.round(artwork.width*ratio));tiny.height=Math.max(1,Math.round(artwork.height*ratio));
    tiny.getContext('2d').drawImage(artwork,0,0,tiny.width,tiny.height);
    tiny.toBlob(blob=>{if(blob)void blob.arrayBuffer().then(bytes=>cacheWrite(scope,item,'thumbnail',bytes)).catch(()=>{});},'image/png');
   }
  }
  if(shared&&(scope!==verifiedScope||await cacheScope()!==scope||!remoteItems.some(x=>x.id===item.id&&itemVersion(x)===version)))return;
  if(!item.guestPreview)previewCache.set(item.id,artwork);
  if(epoch!==thumbnailEpoch||!target.isConnected)return;
  target.width=artwork.width;target.height=artwork.height;
  var ctx=target.getContext('2d');
  if(!ctx)throw new Error('Предпросмотр недоступен');
  ctx.drawImage(artwork,0,0);
  target.hidden=false;placeholder.hidden=true;
 }catch(_){
  if(epoch===thumbnailEpoch&&target.isConnected)placeholder.textContent='Предпросмотр недоступен';
 }
}
function updateCategoryButtons(labels){
 for(const [format,suffix] of [['58x40','58'],['30x20','30']]){
  var active=currentCategory===format,button=$('custom-category-'+suffix);
  button.classList.toggle('active',active);
  button.setAttribute('aria-pressed',String(active));
  $('custom-category-count-'+suffix).textContent=labels.filter(x=>x.format===format).length;
 }
 $('custom-category-title').textContent='Мои шаблоны '+formatName(currentCategory);
}
async function showList(force=false,useCache=false){
 var guest=guestMode(),shared=staffLibrary();
 if(shared&&verifiedCredentials&&!hasVerifiedList())clearRemoteView();
 var labels=guest?await guestList(force):shared?(useCache&&hasVerifiedList()?remoteItems:await remoteList()):await allLabels(),list=$('custom-list');
 if(guest!==guestMode()||shared!==staffLibrary())return;
 if(shared&&!hasVerifiedList()&&verifiedScope)return;
 var key=shared?JSON.stringify([currentCategory,remoteRevision,labels.map(item=>[item.id,item.name,item.format])]):null;
 if(shared&&!force&&key===renderedRemoteKey){
  for(var card of list.querySelectorAll('.custom-template-card'))card.classList.toggle('active',card.dataset.labelId===selected);
  return;
 }
 renderedRemoteKey=key;
 var epoch=++thumbnailEpoch;thumbQueue=[];
 if(thumbObserver){thumbObserver.disconnect();thumbObserver=null;}
 list.replaceChildren();updateCategoryButtons(labels);
 var visible=labels.filter(x=>x.format===currentCategory);
 $('custom-count').textContent=visible.length+' сохранено';
 if(!visible.length){
  list.append(el('div','custom-empty',guest?'В этом размере пока нет макетов, открытых для просмотра без входа.':shared
   ?'Общая библиотека пуста для размера '+formatName(currentCategory)+' мм. Владелец добавляет этикетки через Управляющий центр.'
   :'В этой категории пока нет этикеток. Добавь PDF, PNG или JPG.'));
  return;
 }
 var elements=[];
 for(const item of visible){
  var card=el('article','custom-template-card'+(selected===item.id?' active':''));card.dataset.labelId=item.id;
  var openButton=el('button','custom-template-open');openButton.type='button';
  openButton.setAttribute('aria-label','Открыть этикетку '+item.name);
  var cover=el('span','custom-template-cover');
  var thumbnail=el('canvas','custom-template-thumbnail');thumbnail.hidden=true;
  var placeholder=el('span','custom-thumb-placeholder','Предпросмотр…');
  cover.append(thumbnail,placeholder);
  var name=el('strong','custom-template-name',item.name);
  var format=el('small','custom-template-format',formatName(item.format)+' мм');
  openButton.append(cover,name,format);
  openButton.onclick=()=>void choose(item.id);
  var print=el('button','custom-template-print','▣ Печать');print.type='button';
  print.setAttribute('aria-label','Настроить печать '+item.name);
  print.onclick=()=>void choose(item.id,true);
  card.append(openButton);if(!guest)card.append(print);list.append(card);
  elements.push({item,thumbnail,placeholder,cover});
 }
 if('IntersectionObserver' in window){
  var pending=new WeakMap();
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){
    if(!entry.isIntersecting)continue;
    observer.unobserve(entry.target);
    var data=pending.get(entry.target);
    if(data)enqueueThumbnail(data.item,data.thumbnail,data.placeholder,epoch);
   }
  },{rootMargin:'240px'});
  thumbObserver=observer;
  for(const data of elements){pending.set(data.cover,data);observer.observe(data.cover);}
 }else{
  for(const data of elements)enqueueThumbnail(data.item,data.thumbnail,data.placeholder,epoch);
 }
}
function syncInBackground(force=false){
 if(!staffLibrary()||!credentialsKey()||backgroundSync)return backgroundSync;
 if(!force&&hasVerifiedList()&&Date.now()-lastListCheck<15000)return;
 backgroundSync=remoteList().then(()=>{
  if(!$('custom-labels')?.hidden&&hasVerifiedList())return showList(false,true);
 }).catch(e=>{if(!$('custom-labels')?.hidden)status(e.message,true);}).finally(()=>{backgroundSync=null;});
 return backgroundSync;
}
async function switchCategory(format){
 if(!sizes[format]||currentCategory===format)return;
 currentCategory=format;selectionTicket++;renderToken++;applyRecord(null);canvas=null;
 await showList(false,true);
 await refreshPreview();
 if(managed())void syncInBackground();
}
function applyRecord(item){
 record=item;selected=item?.id||null;
 $('custom-name').value=item?.name||'';
 $('custom-size').value=item?.format||'58x40';
 $('custom-rotate').checked=!!item?.rotate;
 var previewOnly=guestMode()||item?.guestPreview===true;
 $('custom-labels').classList.toggle('custom-guest-only',previewOnly);
 $('custom-editor').hidden=!item;
 $('custom-preview-empty-only').hidden=!!item;
 $('custom-save').disabled=!canEdit();$('custom-delete').disabled=!canEdit();
 $('custom-upload').disabled=managed()||!canEdit();
 $('custom-upload').hidden=managed()||previewOnly;
 $('custom-save').hidden=managed();$('custom-delete').hidden=managed();
 for(var id of ['custom-name','custom-size','custom-rotate'])$(id).disabled=managed();
 $('custom-print').disabled=previewOnly||!item||bridge()?.canPrint()!==true;
 $('custom-print').textContent=window.FarukhPrinter?.postMessage?'▣ Печатать по Bluetooth':'▣ Системная печать';
}
async function choose(id,openPrint=false){
 var ticket=++selectionTicket,format=currentCategory;
 try{
  var item=await getLabel(id);
  if(ticket!==selectionTicket||format!==currentCategory||$('custom-labels').hidden)return;
  if(!item)throw new Error('Этикетка не найдена.');
  applyRecord(item);
  if(staffLibrary()||item.guestPreview){
   for(var card of $('custom-list').querySelectorAll('.custom-template-card'))card.classList.toggle('active',card.dataset.labelId===selected);
  }else await showList();
  if(ticket!==selectionTicket||format!==currentCategory||$('custom-labels').hidden)return;
  await refreshPreview();
  if(ticket!==selectionTicket||format!==currentCategory||$('custom-labels').hidden||selected!==id)return;
  document.dispatchEvent(new Event('farukh-print-custom-selected'));
  if(openPrint){$('custom-editor').scrollIntoView({behavior:'smooth',block:'start'});$('custom-copies').focus({preventScroll:true});}
 }catch(e){if(ticket===selectionTicket)status(e.message,true);}
}
async function importFile(file){
 if(!file)return;
 if(!canEdit()){status('Загружать и менять шаблоны может только владелец.',true);return;}
 try{
  if(file.size<10||file.size>MAX_BYTES)throw new Error('Размер файла: от 10 байт до 8 МБ.');
  var mime=fileType(file),bytes=await file.arrayBuffer();
  if(!signatureOk(bytes,mime))throw new Error('Содержимое файла не соответствует формату.');
  var name=file.name.replace(/\.[^.]+$/,'').trim().slice(0,100)||'Моя этикетка';
  var item={id:uid(),name,mime,bytes,format:currentCategory,rotate:false,updatedAt:Date.now()};
  // Verify that the file can actually be rendered before storing it.
  var preview=await renderLabel(item);
  await saveLabel(item);
  applyRecord(item);canvas=preview;
  await showList();await refreshPreview();
  status('✓ «'+name+'» сохранена на этом устройстве. Можно печатать без повторной загрузки.');
 }catch(e){status('Загрузка не выполнена: '+e.message,true);}
 finally{$('custom-file').value='';}
}
async function saveCurrent(){
 var next=formItem();
 if(!canEdit()){
  // Staff may choose size/rotation for a single print without editing the library.
  return next;
 }
 await saveLabel(next);record=next;await showList();return next;
}
async function saveAction(){
 try{if(!canEdit())throw new Error('Изменение шаблонов доступно владельцу.');
  await saveCurrent();await refreshPreview();status('✓ Шаблон сохранён. При следующем открытии файл останется в «Моих этикетках».');
 }catch(e){status(e.message,true);}
}
async function removeAction(){
 if(!record||!canEdit())return;
 if(!confirm('Удалить «'+record.name+'» только из «Моих этикеток»? Каталог товаров не изменится.'))return;
 try{
  await deleteLabel(record.id);applyRecord(null);canvas=null;await showList();await refreshPreview();status('Этикетка удалена.');
 }catch(e){status(e.message,true);}
}
async function printAction(){
 if(printing||!record||record.guestPreview||bridge()?.canPrint()!==true)return;
 printing=true;$('custom-print').disabled=true;
 try{
  var item=await saveCurrent(),copies=Number($('custom-copies').value);
  if(!Number.isInteger(copies)||copies<1||copies>20)throw new Error('Количество копий: от 1 до 20.');
  // Render again with the settings actually selected by the user.
  var output=await renderLabel(item);
  status('Проверяю доступ и подготавливаю печать…');
  var result=await bridge()?.print(output,copies,{name:item.name,format:item.format,id:item.id,mime:item.mime});
  if(result!==true)throw new Error('Передача задания не подтверждена принтером.');
  status(window.FarukhPrinter?.postMessage
   ?'✓ Приложение подтвердило передачу задания. Проверь напечатанную наклейку.'
   :'Открыт системный диалог. Физическая печать не подтверждена.');
 }catch(e){status('Печать не выполнена: '+e.message,true);}
 finally{printing=false;$('custom-print').disabled=!record||record.guestPreview||bridge()?.canPrint()!==true;}
}
async function open(){
 try{
  if(!bridge())throw new Error('Модуль FARUKH PRINT ещё загружается.');
  bridge().open();guestWasOpen=guestMode();
  $('custom-upload').disabled=managed()||!canEdit();
  applyRecord(null);
  $('custom-note').textContent=guestMode()?'Здесь видны макеты, открытые владельцем. Печать доступна после входа сотрудника.':staffLibrary()
   ?'Макеты опубликованы владельцем в FARRUH AI и одинаковы на всех подключённых точках. Выбери шаблон и нажми «Печать».'
   :canEdit()?'Личные файлы хранятся только на этом устройстве. Общие макеты загружаются владельцем через FARRUH AI.'
   :'Режим просмотра. Для изменения нужен доступ владельца.';
  $('custom-refresh').hidden=!staffLibrary()&&!guestMode();
  var hadCache=staffLibrary()&&hasVerifiedList();
  await showList(false,true);
  if(hadCache)void syncInBackground();
  if(selected&&!managed())await choose(selected);
  else{applyRecord(null);await refreshPreview();}
 }catch(e){status(e.message,true);}
}
function init(){
 var btn=$('choose-custom');if(!btn)return;
 btn.onclick=()=>void open();
 $('custom-back').onclick=()=>{selectionTicket++;bridge()?.close();};
 $('custom-category-58').onclick=()=>void switchCategory('58x40').catch(e=>status(e.message,true));
 $('custom-category-30').onclick=()=>void switchCategory('30x20').catch(e=>status(e.message,true));
 $('custom-upload').onclick=()=>{if(canEdit())$('custom-file').click();};
 var refresh=el('button','button button-ghost','↻ Обновить этикетки');
 refresh.type='button';refresh.id='custom-refresh';refresh.hidden=true;
 $('custom-list').before(refresh);
 refresh.onclick=()=>{
  if(refresh.disabled)return;
  refresh.disabled=true;
  void showList(true).then(()=>status('✓ Список макетов обновлён.'))
   .catch(e=>status(e.message,true)).finally(()=>{refresh.disabled=false;});
 };
 $('custom-file').onchange=e=>void importFile(e.target.files?.[0]);
 $('custom-save').onclick=()=>void saveAction();
 $('custom-delete').onclick=()=>void removeAction();
 $('custom-print').onclick=()=>void printAction();
 $('custom-size').onchange=()=>void refreshPreview();
 $('custom-rotate').onchange=()=>void refreshPreview();
 $('custom-name').oninput=()=>{if(record)status('Название изменено. Нажми «Сохранить» или «Печатать».');};
}
var guestWasOpen=null;
window.addEventListener('farukh-print-staff-changed',()=>{
 var mode=guestMode();
 if(guestWasOpen===mode)return;
 guestWasOpen=mode;
 if(!document.getElementById('custom-labels')?.hidden&&document.getElementById('custom-refresh')){
  if(verifiedCredentials&&!hasVerifiedList())clearRemoteView();
  selectionTicket++;renderToken++;thumbnailEpoch++;canvas=null;
  $('custom-list').replaceChildren();updateCategoryButtons([]);applyRecord(null);
  void open();
 }
});
document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState==='visible'&&managed()&&!$('custom-labels')?.hidden)
  void syncInBackground(true);
});
setInterval(()=>{
 if(verifiedCredentials&&!hasVerifiedList())clearRemoteView();
 if(managed()&&document.visibilityState==='visible'&&!$('custom-labels')?.hidden&&window.FARUKH_PRINT_STAFF_API?.loggedIn?.())
  void syncInBackground(true);
},60000);
// Warm only the lightweight, authenticated metadata; never download originals on the home screen.
var warmAttempts=0;
var warmTimer=setInterval(()=>{
 if(++warmAttempts>=15)clearInterval(warmTimer);
 if(managed()&&document.visibilityState==='visible'&&credentialsKey()&&window.FARUKH_PRINT_STAFF_API?.loggedIn?.()){
  clearInterval(warmTimer);void syncInBackground();
 }
},2000);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();