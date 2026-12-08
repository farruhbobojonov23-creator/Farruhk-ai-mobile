// Separate, owner-published PDF/PNG/JPG label library for all paired FARUKH PRINT devices.
// No food-catalog records, staff accounts, or native printer transport are modified.
import crypto from 'node:crypto';
import {previewImage} from './print-preview-image.js';

const INDEX='farukh-print-custom-index.json';
const MAX_LABELS=50,MAX_BYTES=8*1024*1024;
const fail=(status,message)=>Object.assign(new Error(message),{status});
const filename=id=>'farukh-print-custom-'+id+'.json';
const guestId=id=>'preview-label-'+crypto.createHash('sha256').update(id).digest('hex').slice(0,24);
const guestFilename=(id,version)=>'farukh-print-guest-label-'+id+'-'+version+'.json';
const supported=new Set(['application/pdf','image/png','image/jpeg']);
const sizes=new Set(['58x40','30x20']);
const safeName=value=>{
 if(typeof value!=='string')throw fail(400,'Укажи название макета.');
 const name=value.trim();
 if(!name||name.length>100||/[\u0000-\u001f\u007f]/.test(name))throw fail(400,'Название должно быть от 1 до 100 символов.');
 return name;
};
const checkSettings=input=>{
 if(!sizes.has(input?.format))throw fail(400,'Размер: 58 × 40 либо 30 × 20 мм.');
 if(typeof input.rotate!=='boolean')throw fail(400,'Неверный поворот макета.');
 return {name:safeName(input.name),format:input.format,rotate:input.rotate};
};
function decodeUpload(input){
 if(!supported.has(input?.mime)||typeof input.base64!=='string')
  throw fail(400,'Формат файла должен быть PDF, PNG или JPG.');
 const value=input.base64;
 if(value.length<12||value.length>Math.ceil(MAX_BYTES/3)*4+4||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))
  throw fail(413,'Файл должен быть не больше 8 МБ.');
 const bytes=Buffer.from(value,'base64');
 if(bytes.length>MAX_BYTES)throw fail(413,'Файл должен быть не больше 8 МБ.');
 if(bytes.length<10||bytes.toString('base64')!==value)
  throw fail(400,'Повреждённый файл или неверный размер.');
 const type=input.mime;
 const valid=type==='application/pdf'?bytes.subarray(0,5).toString('ascii')==='%PDF-':
  type==='image/png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):
  bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 if(!valid)throw fail(400,'Содержимое файла не соответствует PDF, PNG или JPG.');
 return {bytes,mime:type};
}
export function createPrintCustomLibrary(store){
 const readIndex=async()=>{
  const value=await store.read(INDEX,{revision:0,items:[]});
  if(!value||!Number.isSafeInteger(value.revision)||value.revision<0
    ||!Array.isArray(value.items)||value.items.length>MAX_LABELS)
   throw fail(503,'Общая библиотека макетов повреждена.');
  return value;
 };
 const checkRevision=(state,revision)=>{
  if(!Number.isSafeInteger(revision)||revision!==state.revision)
   throw fail(409,'Список изменился в другом окне. Обнови и повтори.');
 };
 return {
  async list(){return readIndex();},
  async listGuest(){
   const {items}=await readIndex();
   return items.filter(x=>/^[a-f0-9]{24}$/.test(x.guestVersion||'')).map(x=>{
    const id=guestId(x.id);
    return {id,name:x.name,format:x.format,previewUrl:'/api/farukh-print/preview/custom-labels/'+id+'/'+x.guestVersion};
   });
  },
  async getGuest(id,version){
   if(!/^preview-label-[a-f0-9]{24}$/.test(id)||!/^[a-f0-9]{24}$/.test(version))return null;
   const {items}=await readIndex();
   const entry=items.find(x=>x.guestVersion===version&&guestId(x.id)===id);
   if(!entry)return null;
   const stored=await store.read(guestFilename(entry.id,version),null);
   return previewImage(stored?.image);
  },
  async setGuest(id,input){
   if(input?.image!==null&&typeof input?.image!=='string')throw fail(400,'Не задано изображение для предпросмотра.');
   const raster=input.image===null?null:previewImage(input.image);
   if(input.image!==null&&!raster)throw fail(400,'Предпросмотр должен быть изображением JPG или WebP до 45 КБ.');
   return store.transaction(async()=>{
    const state=await readIndex();checkRevision(state,input.revision);
    const old=state.items.find(x=>x.id===id);
    if(!old)throw fail(404,'Макет уже удалён.');
    const item={...old};
    if(raster){
     const version=crypto.createHash('sha256').update(raster.body).digest('hex').slice(0,24);
     await store.write(guestFilename(id,version),{image:'data:'+raster.type+';base64,'+raster.body.toString('base64')});
     item.guestVersion=version;
    }else delete item.guestVersion;
    const next={revision:state.revision+1,items:state.items.map(x=>x.id===id?item:x)};
    await store.write(INDEX,next);
    if(old.guestVersion&&old.guestVersion!==item.guestVersion){
     try{await store.write(guestFilename(id,old.guestVersion),{deleted:true});}
     catch(e){console.warn('[custom-label] guest preview cleanup deferred',e.status||503);}
    }
    return {revision:next.revision,item};
   });
  },
  async get(id){
   const state=await readIndex();
   const item=state.items.find(x=>x.id===id);
   if(!item)return null;
   const stored=await store.read(filename(id),null);
   if(!stored||stored.id!==id||stored.mime!==item.mime||typeof stored.base64!=='string')
    throw fail(503,'Файл макета повреждён в облаке.');
   return {...item,base64:stored.base64};
  },
  async create(input){
   const props=checkSettings(input),file=decodeUpload(input);
   return store.transaction(async()=>{
    const state=await readIndex();
    checkRevision(state,input.revision);
    if(state.items.length>=MAX_LABELS)throw fail(413,'В библиотеке максимум 50 макетов.');
    const id=crypto.randomUUID(),now=new Date().toISOString();
    const item={id,...props,mime:file.mime,bytes:file.bytes.length,
     checksum:crypto.createHash('sha256').update(file.bytes).digest('hex'),createdAt:now,updatedAt:now};
    // Write content first. A failed upload never publishes a broken label.
    await store.write(filename(id),{id,mime:file.mime,base64:input.base64});
    const next={revision:state.revision+1,items:[item,...state.items]};
    await store.write(INDEX,next);
    return {revision:next.revision,item};
   });
  },
  async update(id,input){
   const props=checkSettings(input);
   return store.transaction(async()=>{
    const state=await readIndex();checkRevision(state,input.revision);
    const old=state.items.find(x=>x.id===id);
    if(!old)throw fail(404,'Макет уже удалён.');
    const item={...old,...props,updatedAt:new Date().toISOString()};
    if(old.format!==item.format||old.rotate!==item.rotate||old.name!==item.name)delete item.guestVersion;
    await store.write(INDEX,{revision:state.revision+1,items:state.items.map(x=>x.id===id?item:x)});
    if(old.guestVersion&&!item.guestVersion){
     try{await store.write(guestFilename(id,old.guestVersion),{deleted:true});}
     catch(e){console.warn('[custom-label] guest preview cleanup deferred',e.status||503);}
    }
    return {revision:state.revision+1,item};
   });
  },
  async remove(id,revision){
   return store.transaction(async()=>{
    const state=await readIndex();checkRevision(state,revision);
    const old=state.items.find(x=>x.id===id);
    if(!old)throw fail(404,'Макет уже удалён.');
    await store.write(INDEX,{revision:state.revision+1,items:state.items.filter(x=>x.id!==id)});
    // Overwrite orphan content only after removal is confirmed; it is no
    // longer available to devices even if this best-effort wipe fails.
    try{await store.write(filename(id),{id,deleted:true});}
    catch(e){console.warn('[custom-label] blob cleanup deferred',e.status||503)}
    if(old.guestVersion){
     try{await store.write(guestFilename(id,old.guestVersion),{deleted:true});}
     catch(e){console.warn('[custom-label] guest preview cleanup deferred',e.status||503);}
    }
    return {revision:state.revision+1};
   });
  }
 };
}
