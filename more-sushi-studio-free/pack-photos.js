/* Imports reviewed images using existing, account-scoped photo storage and sync. */
(()=>{
 const pane=document.createElement('div');pane.className='row';
 const trigger=document.createElement('button');trigger.type='button';trigger.className='secondary';trigger.id='packPhotoPick';trigger.textContent='Импорт фото продуктов и блюд';
 const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.hidden=true;
 const apply=document.createElement('button');apply.type='button';apply.className='primary';apply.id='packPhotoApply';apply.textContent='Применить фотографии';apply.style.display='none';
 const status=document.createElement('small');status.setAttribute('role','status');status.id='packPhotoStatus';
 let staged=null;
 pane.append(trigger,input,apply,status);settings32.append(pane);
 const safe=()=>new Map([
  ...catalogEntries28().map(i=>['raw:'+i.name,{id:photoId40('raw',i.name),kind:'raw',name:i.name}]),
  ...pfCatalog30().map(i=>['pf:'+i.code+':'+i.name,{id:photoId40('pf',i.name,i.ref),kind:'pf',name:i.name,ref:i.ref}]),
  ...docs.filter(d=>typeOf30(d)!=='pf').map(d=>['dish:'+d.fields.code+':'+d.fields.title,{id:photoId40('dish',d.fields.title,'doc:'+d.id),kind:'dish',name:d.fields.title,ref:'doc:'+d.id}])
 ]);
 const hasPhoto=(t)=>Boolean(defaultPhoto40(t.kind,t.name));
 trigger.onclick=()=>input.click();
 input.onchange=async()=>{
  const file=input.files?.[0];input.value='';if(!file)return;
  staged=null;trigger.disabled=true;apply.style.display='none';
  status.textContent='Проверяю карточки и изображения…';
  try{
   if(file.size>25*1024*1024)throw Error('Пакет больше 25 МБ');
   const payload=JSON.parse(await file.text()),onlyMissing=payload?.format==='mss-product-photos-missing-v2', replace=payload?.format==='mss-product-photos-replace-v3';
   if((!onlyMissing&&!replace&&payload?.format!=='mss-product-cutouts-v1')||!Array.isArray(payload.photos)||!payload.photos.length||payload.photos.length>200)throw Error('Нужен пакет фотографий «Море Суши»');
   const available=safe(),seen=new Set(),records=[];
   const canvas=document.createElement('canvas');canvas.width=96;canvas.height=96;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Обработка изображения недоступна');
   for(const e of payload.photos){
    const kind=e?.kind,key=kind==='raw'?'raw:'+e.name:kind==='pf'||((onlyMissing||replace)&&kind==='dish')?kind+':'+e.code+':'+e.name:'';
    const target=available.get(key);
    if(!target||seen.has(target.id))throw Error('Карточка отсутствует или повторяется: '+String(e?.name||'').slice(0,150));
    const allowed=kind==='dish'?/^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/:/^data:image\/(png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
    if(replace&&(typeof e.previous!=='string'||e.previous.length>1000000||!allowed.test(e.previous)||e.previous===e.data))throw Error('Нужна исходная версия фото: '+e.name);
    if(typeof e.data!=='string'||e.data.length>1000000||!allowed.test(e.data))throw Error('Некорректное фото: '+e.name);
    const img=new Image();img.src=e.data;await img.decode();
    if(img.naturalWidth!==img.naturalHeight||img.naturalWidth<128||img.naturalWidth>1600)throw Error('Нужно квадратное фото: '+e.name);
    ctx.clearRect(0,0,96,96);ctx.drawImage(img,0,0,96,96);
    const a=ctx.getImageData(0,0,96,96).data;let clear=0,solid=0;
    for(let i=3;i<a.length;i+=4){if(a[i]<8)clear++;if(a[i]>225)solid++}
    if(((kind!=='dish'||replace)&&clear<100)||solid<140)throw Error('Нет прозрачного фона или продукта: '+e.name);
    seen.add(target.id);records.push({key,id:target.id,mode:'custom',data:e.data,previous:replace?e.previous:null});
   }
   staged={records,onlyMissing,replace};apply.style.display='';status.textContent='Готово к установке: '+records.length+' фото. ТТК и сырьё не изменятся.'+(replace?' Заменю только совпадающие исходные фото.':onlyMissing?' Существующие фото не заменяются.':'');
  }catch(e){status.textContent='Не применено: '+e.message}
  finally{trigger.disabled=false}
 };
 apply.onclick=async()=>{
  if(!staged||apply.disabled)return;
  const {records,onlyMissing,replace}=staged;let inserted=0;apply.disabled=true;trigger.disabled=true;
  try{
   const available=safe();
   if(records.some(record=>available.get(record.key)?.id!==record.id))throw Error('База изменилась, загрузите пакет заново');
   const db=await openPhotoDB40();
   await new Promise((resolve,reject)=>{
    const tx=db.transaction(photoStore40,'readwrite'),s=tx.objectStore(photoStore40);
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('Запись отменена'));
    for(const {key,id,mode,data,previous} of records){
     const write=()=>{s.put({id,mode,data});inserted++};
     if(!onlyMissing&&!replace){write();continue}
     if(onlyMissing&&hasPhoto(available.get(key)))continue;
     const req=s.get(id);req.onsuccess=()=>{if(replace?(req.result?.mode==='custom'&&req.result.data===previous):!req.result)write()};
    }
   });
   staged=null;apply.style.display='none';
   await loadPhotos40();refreshProductPhotos40();if(typeof scheduleShared72==='function')scheduleShared72();
   status.textContent='✓ Установлено фото: '+inserted+(inserted<records.length?' · сохранены существующие: '+(records.length-inserted):'');
  }catch(e){status.textContent='Ошибка установки: '+e.message}
  finally{apply.disabled=false;trigger.disabled=false}
 };
})();
