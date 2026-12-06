/* Imports product cutouts as one transaction, using existing photo storage and sync. */
(()=>{
 const pane=document.createElement('div');pane.className='row';
 const trigger=document.createElement('button');trigger.type='button';trigger.className='secondary';trigger.id='packPhotoPick';trigger.textContent='Импорт PNG / WebP для сырья и ПФ';
 const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.hidden=true;
 const apply=document.createElement('button');apply.type='button';apply.className='primary';apply.id='packPhotoApply';apply.textContent='Применить фотографии';apply.style.display='none';
 const status=document.createElement('small');status.setAttribute('role','status');status.id='packPhotoStatus';
 let staged=null;
 pane.append(trigger,input,apply,status);settings32.append(pane);
 const safe=()=>new Map([
  ...catalogEntries28().map(i=>['raw:'+i.name,photoId40('raw',i.name)]),
  ...pfCatalog30().map(i=>['pf:'+i.code+':'+i.name,photoId40('pf',i.name,i.ref)])
 ]);
 trigger.onclick=()=>input.click();
 input.onchange=async()=>{
  const file=input.files?.[0];input.value='';if(!file)return;
  staged=null;trigger.disabled=true;apply.style.display='none';
  status.textContent='Проверяю карточки и прозрачность…';
  try{
   if(file.size>25*1024*1024)throw Error('Пакет больше 25 МБ');
   const payload=JSON.parse(await file.text());
   if(payload?.format!=='mss-product-cutouts-v1'||!Array.isArray(payload.photos)||!payload.photos.length||payload.photos.length>200)throw Error('Нужен пакет фотографий «Море Суши»');
   const available=safe(),seen=new Set(), records=[];
   const canvas=document.createElement('canvas');canvas.width=96;canvas.height=96;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Обработка изображения недоступна');
   for(const e of payload.photos){
    const key=e?.kind==='raw'?'raw:'+e.name:e?.kind==='pf'?'pf:'+e.code+':'+e.name:'';
    const id=available.get(key);
    if(!id||seen.has(id))throw Error('Карточка отсутствует или повторяется: '+String(e?.name||'').slice(0,150));
    if(typeof e.data!=='string'||e.data.length>1000000||!/^data:image\/(png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(e.data))throw Error('Некорректное фото: '+e.name);
    const img=new Image();img.src=e.data;await img.decode();
    if(img.naturalWidth!==img.naturalHeight||img.naturalWidth<128||img.naturalWidth>1600)throw Error('Нужно квадратное фото: '+e.name);
    ctx.clearRect(0,0,96,96);ctx.drawImage(img,0,0,96,96);
    const a=ctx.getImageData(0,0,96,96).data;let clear=0,solid=0;
    for(let i=3;i<a.length;i+=4){if(a[i]<8)clear++;if(a[i]>225)solid++}
    if(clear<100||solid<140)throw Error('Нет прозрачного фона или продукта: '+e.name);
    seen.add(id);records.push({key,id,mode:'custom',data:e.data});
   }
   staged=records;apply.style.display='';status.textContent='Готово к установке: '+records.length+' фото. ТТК и сырьё не изменятся.';
  }catch(e){status.textContent='Не применено: '+e.message}
  finally{trigger.disabled=false}
 };
 apply.onclick=async()=>{
  if(!staged||apply.disabled)return;
  const count=staged.length;apply.disabled=true;trigger.disabled=true;
  try{
   const available=safe();
   if(staged.some(record=>available.get(record.key)!==record.id))throw Error('База изменилась, загрузите пакет заново');
   const db=await openPhotoDB40();
   await new Promise((resolve,reject)=>{
    const tx=db.transaction(photoStore40,'readwrite'),s=tx.objectStore(photoStore40);
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('Запись отменена'));
    for(const {id,mode,data} of staged)s.put({id,mode,data});
   });
   staged=null;apply.style.display='none';
   await loadPhotos40();refreshProductPhotos40();if(typeof scheduleShared72==='function')scheduleShared72();
   status.textContent='✓ Установлено фото: '+count;
  }catch(e){status.textContent='Ошибка установки: '+e.message}
  finally{apply.disabled=false;trigger.disabled=false}
 };
})();
