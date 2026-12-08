import {confirmGlass} from './print-glass-popups.js?v=2';
// FARUKH AI owner-only "Мои этикетки", matched to existing Print Control workspace.
// Older bundled PDF.js versions expect getViewport(scale), not getViewport({scale}).
// In the legacy API passing an object produces NaN dimensions (canvas 0 × 0).
export function labelPdfViewport(page, scale) {
 const valid=v=>Number.isFinite(v?.width)&&Number.isFinite(v?.height)&&v.width>0&&v.height>0;
 let viewport=null;
 try{viewport=page.getViewport({scale})}catch(_){}
 if(!valid(viewport))try{viewport=page.getViewport(scale)}catch(_){}
 if(!valid(viewport))throw Error('PDF не удалось открыть: размер страницы не определён.');
 return viewport;
}
export function mountPrintCustomControl({root}){
 const apiRoot='/api/farukh-print/admin/custom-labels';
 const node=(tag,cls,caption)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(caption!==undefined)x.textContent=caption;return x};
 const button=(caption,fn,cls='pc-secondary')=>{const b=node('button',cls,caption);b.type='button';b.onclick=fn;return b};
 const panel=node('section','pcustom');
 const head=node('div','pcustom-header');
 head.append(node('h2','','Мои этикетки'),node('p','','Общая библиотека для четырёх точек: загрузи макет один раз. Сотрудники смогут выбрать его и печатать, но не менять.'));
 const info=node('div','pcustom-status','Проверяю опубликованные шаблоны…');info.setAttribute('role','status');
 const layout=node('div','pcustom-grid'),left=node('div','pcustom-card'),right=node('div','pcustom-card');
 const title=node('h3','','Опубликованные макеты'),count=node('small','','0 шаблонов');
 const heading=node('div','pcustom-row');heading.append(title,count);
 const refreshButton=button('↻ Обновить список',()=>void refresh());
 const list=node('div','pcustom-list');
 const destination=node('label','pcustom-upload-category');
 destination.append(node('span','','Куда сохранить новый шаблон?'));
 const uploadCategory=node('select');
 const placeholder=node('option','','Выбери категорию');placeholder.value='';uploadCategory.append(placeholder);
 for(const [value,label] of [['58x40','Мои шаблоны 58 × 40'],['30x20','Мои шаблоны 30 × 20']]){
  const option=node('option','',label);option.value=value;uploadCategory.append(option);
 }
 destination.append(uploadCategory);
 const upload=button('＋ Загрузить PDF / PNG / JPG',()=>{
  if(!['58x40','30x20'].includes(uploadCategory.value)){
   say('Сначала выбери, в какую категорию сохранить новый шаблон.',true);
   uploadCategory.focus();return;
  }
  file.click();
 },'pc-primary');
 upload.dataset.pgAction='upload';
 const migrate=button('☁ Перенести локальные этикетки в облако',()=>void importLocal(),'pc-secondary');
 const file=node('input');file.type='file';file.accept='.pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg';file.hidden=true;
 const remark=node('p','pcustom-hint','До 8 МБ на файл. Размеры: 58 × 40 и 30 × 20 мм, горизонтальные. Вся библиотека сохраняется в защищённом облаке.');
 const migrateHint=node('p','pcustom-hint','Если PDF уже сохранён в FARUKH PRINT на этом телефоне, перенеси его в общую библиотеку один раз. Исходные файлы не удалятся.');
 const tools=node('details','pg-library-tools');tools.append(node('summary','','Перенос макетов'),migrate,migrateHint);
 if(root.classList?.contains('pg-root'))left.append(heading,refreshButton,list,destination,upload,file,remark,tools);
 else left.append(heading,refreshButton,destination,upload,migrate,migrateHint,file,remark,list);
 const editorTitle=node('h3','','Просмотр и настройки');
 const form=node('div','pcustom-fields');
 function field(label,control){const holder=node('label','');holder.append(node('span','',label),control);form.append(holder);return control}
 const name=field('Название макета',node('input'));name.maxLength=100;name.placeholder='Например: С Днём матери!';
 const size=node('select');for(const [value,label] of [['58x40','58 × 40 мм'],['30x20','30 × 20 мм']]){const option=node('option','',label);option.value=value;size.append(option)}field('Размер этикетки',size);
 const rotate=node('input');rotate.type='checkbox';const rotateField=node('label','pcustom-check');rotateField.append(rotate,node('span','','Повернуть на 90°'));form.append(rotateField);
 const previewBox=node('div','pcustom-preview');const canvas=node('canvas');canvas.width=464;canvas.height=320;previewBox.append(canvas);
 const help=node('p','pcustom-hint','Сначала выбери опубликованный шаблон или загрузи файл. Предпросмотр сохраняет пропорции, ничего не обрезает.');
 const save=button('✓ Сохранить изменения',()=>void saveChanges(),'pc-primary');
 const remove=button('Удалить макет',()=>void removeSelected());
 const publishGuest=button('Открыть просмотр без входа',()=>void toggleGuest());
 const footer=node('div','pcustom-actions');footer.append(save,publishGuest,remove);
 right.append(editorTitle,form,previewBox,help,footer);
 layout.append(left,right);panel.append(head,info,layout);root.append(panel);
 let revision=null,items=[],selected=null,busy=false;const files=new Map();let pdfPromise=null,renderEpoch=0;
 function say(value,error=false){info.textContent=value;info.dataset.error=error?'yes':'no'}
 function controls(){
  const chosen=!!selected;name.disabled=!chosen;size.disabled=!chosen;rotate.disabled=!chosen;
  const item=items.find(x=>x.id===selected);
  publishGuest.disabled=!chosen||busy;
  publishGuest.textContent=item?.guestVersion?'Закрыть просмотр без входа':'Открыть просмотр без входа';
  save.disabled=!chosen||busy;remove.disabled=!chosen||busy;upload.disabled=busy;migrate.disabled=busy;refreshButton.disabled=busy;
 }
 async function request(path='',method='GET',body){
  const r=await fetch(apiRoot+path,{method,credentials:'same-origin',cache:'no-store',
   headers:{'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(new Error(data.error||'Не удалось связаться с Управляющим центром.'),{status:r.status});
  return data;
 }
 function resetPreview(){const context=canvas.getContext('2d');context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);}
 function drawList(){
  list.replaceChildren();count.textContent=items.length+' шаблонов';
  if(!items.length){list.append(node('p','pcustom-hint','Пока нет общих макетов. Загрузи PDF, PNG или JPG — шаблон появится у подключённых сотрудников.'));return}
  for(const item of items){
   const b=button(item.name+' · '+(item.format==='58x40'?'58 × 40':'30 × 20')+' мм'+(item.guestVersion?' · Без входа':''),()=>void choose(item.id),'pcustom-item'+(selected===item.id?' active':''));
   list.append(b);
  }
 }
 async function refresh(){
  if(busy)return;
  try{
   const data=await request();revision=data.revision;items=data.items;
   if(!items.some(x=>x.id===selected)){selected=null;resetPreview()}
   drawList();controls();
   say('✓ В облаке '+items.length+' макетов. Подключённые сотрудники видят их после обновления списка.');
  }catch(e){say(e.status===401?'Войди как владелец во вкладке «Облако», затем обнови список.':e.message,true)}
 }
 const base64ToBytes=base64=>{
  const raw=atob(base64),bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return bytes;
 };
 function arrayToBase64(buffer){
  const bytes=new Uint8Array(buffer),chunk=32768;let out='';
  for(let i=0;i<bytes.length;i+=chunk)out+=String.fromCharCode(...bytes.subarray(i,i+chunk));
  return btoa(out);
 }
 async function pdfJs(){
  if((window.pdfjsLib||window.PDFJS)?.getDocument)return window.pdfjsLib||window.PDFJS;
  if(!pdfPromise)pdfPromise=new Promise((resolve,reject)=>{
   const script=node('script');script.src='/farukh-print/vendor/pdfjs.js';script.onload=()=>resolve(window.pdfjsLib||window.PDFJS);
   script.onerror=()=>reject(Error('PDF-движок недоступен.'));document.head.append(script);
  }).then(lib=>{if(!lib?.getDocument)throw Error('PDF не поддерживается на этом устройстве.');if(lib.GlobalWorkerOptions)lib.GlobalWorkerOptions.workerSrc='/farukh-print/vendor/pdfjs.worker.js';else lib.workerSrc='/farukh-print/vendor/pdfjs.worker.js';return lib}).catch(e=>{pdfPromise=null;throw e});
  return pdfPromise;
 }
 async function drawPreview(item,data){
  const epoch=++renderEpoch;
  const bytes=base64ToBytes(data.base64),mime=item.mime;
  let source,documentPdf=null,blobURL=null;
  try{
   if(mime==='application/pdf'){
    const lib=await pdfJs(),loading=lib.getDocument({data:bytes});
    documentPdf=await (loading.promise||loading);
    const page=await documentPdf.getPage(1),original=labelPdfViewport(page,1);
    const scale=Math.min(2.25,4096/Math.max(original.width,original.height));
    const view=labelPdfViewport(page,scale),tmp=node('canvas');
    tmp.width=Math.ceil(view.width);tmp.height=Math.ceil(view.height);
    if(!tmp.width||!tmp.height)throw Error('PDF не удалось открыть: размер страницы равен нулю.');
    const ctx=tmp.getContext('2d');
    if(!ctx)throw Error('Предпросмотр PDF недоступен на этом устройстве.');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,tmp.width,tmp.height);
    const rendering=page.render({canvasContext:ctx,viewport:view});
    await (rendering.promise||rendering);
    source=tmp;
   }else{
    const blob=new Blob([bytes],{type:mime});
    blobURL=URL.createObjectURL(blob);
    const img=new Image();img.src=blobURL;
    if(typeof img.decode==='function')await img.decode();
    else await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Изображение не открывается.'))});
    source=img;
   }
   if(epoch!==renderEpoch)return false;
   const [w,h]=item.format==='30x20'?[240,160]:[464,320];
   const sw=source.naturalWidth||source.width,sh=source.naturalHeight||source.height;
   if(!Number.isFinite(sw)||!Number.isFinite(sh)||sw<=0||sh<=0)
    throw Error('В файле нет изображения для предпросмотра. Проверь первую страницу PDF.');
   const rotated=!!item.rotate,scale=Math.min(w/(rotated?sh:sw),h/(rotated?sw:sh));
   if(!Number.isFinite(scale)||scale<=0)throw Error('Некорректные пропорции макета.');
   canvas.width=w;canvas.height=h;
   const ctx=canvas.getContext('2d');
   if(!ctx)throw Error('Предпросмотр не поддерживается на этом устройстве.');
   ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
   ctx.save();
   try{
    ctx.translate(w/2,h/2);if(rotated)ctx.rotate(-Math.PI/2);
    ctx.drawImage(source,-sw*scale/2,-sh*scale/2,sw*scale,sh*scale);
   }finally{ctx.restore()}
   return true;
  }finally{
   if(blobURL)URL.revokeObjectURL(blobURL);
   try{await documentPdf?.destroy?.()}catch(_){}
  }
 }
 async function choose(id){
  const item=items.find(x=>x.id===id);if(!item)return;
  selected=id;name.value=item.name;size.value=item.format;rotate.checked=!!item.rotate;drawList();controls();
  say('Загружаю предпросмотр…');
  try{
   let data=files.get(id);
   if(!data){const response=await request('/'+encodeURIComponent(id));data=response.item;files.set(id,data)}
   if(selected!==id)return;
   const ok=await drawPreview(item,data);
   if(ok){say('✓ Макет открыт. Изменения доступны только владельцу.');return true}
   return false;
  }catch(e){say('Не удалось показать макет: '+e.message+' Файл в облаке не удалён.',true);return false}
 }
 async function confirmPdfCategory(buffer,format){
  let doc=null;
  try{
   const lib=await pdfJs(),loading=lib.getDocument({data:new Uint8Array(buffer.slice(0))});
   doc=await (loading.promise||loading);
   const page=await doc.getPage(1),view=labelPdfViewport(page,1);
   const actual=[view.width*25.4/72,view.height*25.4/72];
   const expected=format==='30x20'?[30,20]:[58,40];
   const matches=(a,b)=>Math.abs(actual[0]-a)<2&&Math.abs(actual[1]-b)<2;
   if(matches(...expected)||matches(expected[1],expected[0]))return true;
   const real=actual.map(value=>Math.round(value)).join(' × ');
   const target=expected.join(' × ');
   return confirmGlass(root,'Размер страницы PDF: '+real+' мм, а выбрана категория '+target+
    ' мм. Приложение подгонит страницу под этикетку. Продолжить публикацию?');
  }catch(_){
   // Upload remains possible when an older device cannot inspect PDF metadata.
   return true;
  }finally{try{await doc?.destroy?.()}catch(_){}}
 }
 async function uploadFile(event){
  const chosen=event.target.files?.[0];file.value='';if(!chosen)return;
  if(!['58x40','30x20'].includes(uploadCategory.value)){say('Укажи категорию перед загрузкой файла.',true);return}
  if(chosen.size>8*1024*1024||chosen.size<10){say('Файл должен быть не больше 8 МБ.',true);return}
  const ext=(chosen.name.split('.').pop()||'').toLowerCase();
  const mime=ext==='pdf'?'application/pdf':ext==='png'?'image/png':['jpg','jpeg'].includes(ext)?'image/jpeg':'';
  if(!mime){say('Поддерживаются только PDF, PNG, JPG.',true);return}
  if(revision===null){say('Сначала войди как владелец и обнови библиотеку.',true);return}
  busy=true;controls();say('Сохраняю макет в общую библиотеку…');
  try{
   const buffer=await chosen.arrayBuffer();
   if(mime==='application/pdf'&&!(await confirmPdfCategory(buffer,uploadCategory.value))){say('Публикация отменена: выбери правильную категорию PDF.');return;}
   const base64=arrayToBase64(buffer);
   const result=await request('','POST',{
    revision,name:chosen.name.replace(/\.[^.]+$/,'').slice(0,100)||'Моя этикетка',
    format:uploadCategory.value,rotate:false,mime,base64});
   revision=result.revision;files.set(result.item.id,{...result.item,base64});
   items.unshift(result.item);busy=false;drawList();
   uploadCategory.value='';
   const previewOk=await choose(result.item.id);
   say(previewOk?'✓ «'+result.item.name+'» опубликована для сотрудников всех подключённых точек.':
    '✓ «'+result.item.name+'» опубликована в облаке, но предпросмотр не открылся. Файл сохранён.',!previewOk);
  }catch(e){say('Не опубликовано: '+e.message,true)}
  finally{busy=false;controls()}
 }
 // Existing local templates were stored only on the owner device.
 // Importing is deliberate and additive: the originals remain untouched.
 async function localTemplates(){
  if(!globalThis.indexedDB)throw Error('Локальное хранилище недоступно.');
  return new Promise((resolve,reject)=>{
   const request=indexedDB.open('farukh-print-custom-labels-v1',1);
   request.onerror=()=>reject(request.error||Error('Не удалось открыть локальные этикетки.'));
   request.onblocked=()=>reject(Error('Закрой другие вкладки FARUKH PRINT и повтори.'));
   request.onupgradeneeded=()=>{}; // A fresh database has no saved labels.
   request.onsuccess=()=>{
    const db=request.result;
    if(!db.objectStoreNames.contains('labels')){db.close();resolve([]);return}
    const tx=db.transaction('labels','readonly'),get=tx.objectStore('labels').getAll();
    get.onsuccess=()=>{const records=get.result||[];db.close();resolve(records)};
    get.onerror=()=>{db.close();reject(get.error||Error('Не удалось прочитать локальные PDF.'))};
   };
  });
 }
 function normalizeLocal(local){
  const bytes=local.bytes instanceof ArrayBuffer?local.bytes:
   ArrayBuffer.isView(local.bytes)?local.bytes.buffer.slice(local.bytes.byteOffset,local.bytes.byteOffset+local.bytes.byteLength):null;
  if(!bytes||bytes.byteLength<10||bytes.byteLength>8*1024*1024)throw Error('Файл отсутствует или больше 8 МБ.');
  if(!['application/pdf','image/png','image/jpeg'].includes(local.mime))throw Error('Формат файла не поддерживается.');
  return {bytes,mime:local.mime,name:String(local.name||'Моя этикетка').trim().slice(0,100)||'Моя этикетка',
   format:['58x40','30x20'].includes(local.format)?local.format:'58x40',rotate:!!local.rotate};
 }
 async function sha256(buffer){
  if(!globalThis.crypto?.subtle)return null;
  const hash=await crypto.subtle.digest('SHA-256',buffer);
  return [...new Uint8Array(hash)].map(v=>v.toString(16).padStart(2,'0')).join('');
 }
 async function importLocal(){
  if(busy)return;
  if(revision===null){say('Войди как владелец и обнови облачную библиотеку перед переносом.',true);return}
  let records;
  try{records=await localTemplates()}catch(error){say('Локальные этикетки: '+error.message,true);return}
  if(!records.length){say('На этом устройстве нет локально сохранённых PDF/PNG/JPG. Облако не изменено.');return}
  if(!await confirmGlass(root,'Опубликовать '+records.length+' локальных макетов для сотрудников всех подключённых точек? Оригиналы останутся на устройстве.'))return;
  busy=true;controls();let added=0,skipped=0,failures=[];
  try{
   for(const record of records){
    try{
     const item=normalizeLocal(record);
     const digest=await sha256(item.bytes);
     if(digest&&items.some(existing=>existing.checksum===digest)){skipped++;continue}
     const result=await request('','POST',{revision,name:item.name,format:item.format,
      rotate:item.rotate,mime:item.mime,base64:arrayToBase64(item.bytes)});
     revision=result.revision;items.unshift(result.item);added++;
    }catch(error){
     if(error.status===409){const latest=await request();revision=latest.revision;items=latest.items}
     failures.push((record.name||'Макет')+': '+error.message);
    }
   }
   drawList();
   say('Перенос завершён: опубликовано '+added+', уже в облаке '+skipped+', ошибок '+failures.length+
     (failures.length?' — '+failures.slice(0,2).join('; '):'.'),failures.length>0);
  }catch(error){say('Перенос остановлен: '+error.message,true)}
  finally{busy=false;controls()}
 }
 async function saveChanges(){
  if(!selected||busy||revision===null)return;busy=true;controls();
  try{
   const result=await request('/'+encodeURIComponent(selected),'PATCH',{
    revision,name:name.value.trim(),format:size.value,rotate:rotate.checked});
   revision=result.revision;items=items.map(x=>x.id===selected?result.item:x);drawList();
   const data=files.get(selected);
   controls();
   if(data){
    try{await drawPreview(result.item,data)}
    catch(previewError){
     say('✓ Изменения сохранены в облаке, но предпросмотр не построен: '+previewError.message,true);
     return;
    }
   }
   say('✓ Изменения сохранены. Если нужно, открой обновлённый предпросмотр без входа.');
  }catch(e){say('Изменения не сохранены в облаке: '+e.message,true)}
  finally{busy=false;controls()}
 }
 async function toggleGuest(){
  if(!selected||busy||revision===null)return;
  const item=items.find(x=>x.id===selected),rev=revision;
  if(!item)return;
  const hide=!!item.guestVersion;
  if(!hide&&(name.value.trim()!==item.name||size.value!==item.format||rotate.checked!==item.rotate)){
   say('Сначала сохрани изменения макета.',true);return;
  }
  if(!await confirmGlass(root,hide?'Закрыть предпросмотр «'+item.name+'» для гостей? Сотрудники по-прежнему смогут печатать.':
    'Показать изображение «'+item.name+'» любому, кто откроет FARUKH PRINT без входа? Исходный файл и кнопка печати останутся недоступны.'))return;
  if(busy||selected!==item.id||revision!==rev)return;
  busy=true;controls();
  try{
   let image=null;
   if(!hide){
    const data=files.get(item.id)||(await request('/'+encodeURIComponent(item.id))).item;
    if(!await drawPreview(item,data))throw Error('Макет не загрузился. Открой его заново.');
    for(const quality of [0.88,0.72,0.55,0.38]){
     image=canvas.toDataURL('image/jpeg',quality);
     if(image.length<=45000)break;
    }
    if(image.length>45000)throw Error('Не удалось уменьшить размер картинки предпросмотра.');
   }
   const result=await request('/'+encodeURIComponent(item.id)+'/guest-preview','PATCH',{revision:rev,image});
   revision=result.revision;items=items.map(x=>x.id===item.id?result.item:x);drawList();
   say(hide?'Гостевой предпросмотр закрыт.':'Предпросмотр открыт без входа. Печать доступна только сотрудникам.');
  }catch(e){say(e.message,true)}
  finally{busy=false;controls()}
 }
 async function removeSelected(){
  if(!selected||busy||revision===null)return;
  const id=selected,item=items.find(x=>x.id===id);
  if(!await confirmGlass(root,'Удалить макет «'+item.name+'» у всех сотрудников?'))return;
  busy=true;controls();
  try{
   const result=await request('/'+encodeURIComponent(id),'DELETE',{revision});
   revision=result.revision;items=items.filter(x=>x.id!==id);files.delete(id);selected=null;
   name.value='';drawList();resetPreview();say('✓ Макет удалён из общей библиотеки.');
  }catch(e){say('Не удалено: '+e.message,true)}
  finally{busy=false;controls()}
 }
 size.onchange=()=>{if(selected){const item=items.find(x=>x.id===selected);const data=files.get(selected);if(item&&data)void drawPreview({...item,format:size.value,rotate:rotate.checked},data).catch(e=>say('Предпросмотр: '+e.message,true))}};
 rotate.onchange=()=>{if(selected){const item=items.find(x=>x.id===selected);const data=files.get(selected);if(item&&data)void drawPreview({...item,format:size.value,rotate:rotate.checked},data).catch(e=>say('Предпросмотр: '+e.message,true))}};
 file.addEventListener('change',event=>void uploadFile(event));
 window.addEventListener('farukh-print-owner-authenticated',()=>void refresh());
 root.addEventListener('farukh-print-custom-open',()=>void refresh());
 resetPreview();controls();void refresh();
 return {refresh};
}
