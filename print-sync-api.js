// FARUKH PRINT protected synchronization: independently stored catalog and
// revocable device permissions. Never mixes with FARUKH AI TTK or HACCP.
// Storage reuses the existing YandexAssistantStore through assistant.store.
// A Render free ephemeral disk is NOT a safe database: fail closed without
// Yandex cloud or an explicitly configured persistent installation.
import crypto from 'node:crypto';
import {previewImage} from './print-preview-image.js';
import {getTemplate} from './public/farukh-print/haccp-catalog.js';
import {installPrintStaffApi} from './print-staff-api.js';
import {createPrintCustomLibrary} from './print-custom-library.js';
import {configuredPrintStore} from './print-recovery-store.js';
import {acceleratePrintStore} from './print-fast-store.js';
import * as japanesePrepCatalog from './public/farukh-print/japanese-prep-catalog.js';
import * as brothPhoto from './public/farukh-print/broth-photo.js';
import * as supplementalPhotos from './public/farukh-print/supplemental-photos.js';

const FILE_CATALOG='farukh-print-catalog.json';
const FILE_DEVICES='farukh-print-devices.json';
const MAX_PRODUCTS=1000;
const MAX_CONNECTED_DEVICES=100;
// 93+ catalogue items with owner photos can exceed the old 1 MiB body cap.
// Keep per-photo validation (45 KiB) and the independent product count limit.
const MAX_JSON=5*1024*1024;
const printableChars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const error=(status,message)=>Object.assign(new Error(message),{status});
const sha=t=>crypto.createHash('sha256').update(t).digest('hex');
const sameOrigin=req=>{
  const origin=req.get('origin');
  if(!origin)return true; // Native WebView/Android requests may not send Origin.
  try{const u=new URL(origin);return u.protocol==='https:'&&u.host===req.get('host')}catch{return false}
};
const photoAccepted=v=>typeof v==='string'&&(v===''||(v.length<=45000&&/^data:image\/(?:jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v)));
const photoName=v=>String(v||'').trim().toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/\s+/g,' ');
const cookie=req=>String(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('fai_owner='))?.slice(10)||'';
function validateCatalog(data){
  if(!Array.isArray(data)||data.length>MAX_PRODUCTS)throw error(400,'База этикеток превышает допустимый размер.');
  const names=new Set(),covers={ready:0,prep:0};
  return data.map(p=>{
    if(!p||!['ready','prep'].includes(p.kind)||typeof p.name!=='string'||!p.name.trim()||p.name.length>90)throw error(400,'Некорректное название или тип этикетки.');
    const kind=p.kind,name=p.name.trim(),storage=String(p.storage||'').slice(0,60);
    const needsReview=p.needsReview===true;
    const key=kind+'|'+name.toLocaleLowerCase('ru');
    if(names.has(key))throw error(400,'В каталоге есть повторяющиеся названия.');names.add(key);
    if(p.template){const t=getTemplate(p);if(!t)throw error(400,'Неизвестный шаблон ХАССП.');return {...t,id:typeof p.id==='string'?p.id:t.id};}
    let hours=p.hours===null||p.hours===undefined||p.hours===''?null:Number(p.hours);
    if(hours!==null&&(!Number.isSafeInteger(hours)||hours<1||hours>8760))throw error(400,'Неверный срок годности «'+name+'».');
    if(!needsReview&&(!storage||hours===null))throw error(400,'Для готовой к печати этикетки необходим подтверждённый срок и хранение: '+name);
    const clean={id:typeof p.id==='string'&&p.id.length<=150?p.id:crypto.randomUUID(),kind,name,storage,hours,
      needsReview,point:String(p.point||'').slice(0,40)};
    // The selected home-card artwork follows the catalogue across devices.
    if(p.homeCover!==undefined&&typeof p.homeCover!=='boolean')throw error(400,'Некорректная настройка обложки «'+name+'».');
    if(p.homeCover===true){
      if(++covers[kind]>1)throw error(400,'В каталоге можно выбрать только одну обложку для каждого типа продукции.');
      clean.homeCover=true;
    }
    // These fields are part of the approved label templates, not merely local
    // preferences. Stripping them in the cloud used to turn "РАЗМОРОЖЕНО"
    // back into "ИЗГОТОВЛЕНО" on kitchen printers after synchronization.
    // Preserve only the known values; never allow arbitrary markup or styles.
    if(p.labelStyle!==undefined&&p.labelStyle!==''){
      const style=kind==='prep'?'premium-prep-30x20':'premium-ready-58x40';
      if(p.labelStyle!==style&&!(kind==='ready'&&['vintage-cloche-58x40','vintage-cloche-reference-58x40'].includes(p.labelStyle)))throw error(400,'Неизвестный шаблон этикетки «'+name+'».');
      clean.labelStyle=p.labelStyle;
    }
    if(p.prepEvent!==undefined&&p.prepEvent!==''){
      if(kind!=='prep'||!['prepared','thawed','opened'].includes(p.prepEvent))
        throw error(400,'Неверное событие изготовления/разморозки у «'+name+'».');
      clean.prepEvent=p.prepEvent;
    }
    // User-selected JPG thumbnail, aggressively compressed on device. Photos
    // are not printed on thermal labels and never bypass expiry approval.
    if(p.photo!==undefined&&p.photo!==''){
      if(!photoAccepted(p.photo))
        throw error(400,'Фотография «'+name+'» должна быть JPG или WEBP до 45 КБ. Попробуй выбрать её повторно.');
      clean.photo=p.photo;
    }
    // Persist the owner's display choice. Otherwise cloud validation strips
    // photoStyle and FARUKH PRINT always prioritizes its bundled 3D images.
    if(p.photoStyle!==undefined&&p.photoStyle!==''){
      if(!(kind==='prep'?['manual','3d']:['manual','menu']).includes(p.photoStyle))throw error(400,'Неизвестный режим изображения «'+name+'».');
      clean.photoStyle=p.photoStyle;
    }
    if(typeof p.recipeMemo==='string')clean.recipeMemo=p.recipeMemo.slice(0,1000);
    if(p.category!==undefined){
      if(typeof p.category!=='string'||p.category.trim().length>60)throw error(400,'Название категории должно быть до 60 символов.');
      clean.category=p.category.trim();
    }
    if(kind==='ready'){
      if(p.weightUnit!==undefined){
        if(!['г','кг','мл','л','шт'].includes(p.weightUnit))throw error(400,'Неизвестная единица нетто у '+name);
        clean.weightUnit=p.weightUnit;
      }
      clean.composition=String(p.composition||'').slice(0,600);
      if(p.allergens!==undefined){
        if(typeof p.allergens!=='string'||p.allergens.trim().length>180)throw error(400,'Некорректные сведения об аллергенах «'+name+'».');
        clean.allergens=p.allergens.trim();
      }
      for(const field of ['p','f','c','kcal','weight','tolerance']){
        const val=p[field];
        clean[field]=val===null||val===undefined||val===''?null:Number(val);
        if(clean[field]!==null&&(!Number.isFinite(clean[field])||clean[field]<0))throw error(400,'Неверный показатель '+field+' у '+name);
      }
      if(!needsReview&&(!clean.composition||['p','f','c','kcal','weight','tolerance'].some(k=>clean[k]===null)||clean.weight<=0))throw error(400,'Не заполнен состав/КБЖУ готовой этикетки '+name);
    }
    return clean;
  });
}
const safeDevice=d=>({id:d.id,name:d.name,createdAt:d.createdAt,lastSeenAt:d.lastSeenAt||null,revoked:!!d.revoked});
const digits=(len)=>Array.from(crypto.randomBytes(len),b=>printableChars[b%printableChars.length]).join('');
export function installPrintSyncApi(app,{store,auth,printOwner,readyCatalogImport,catalogPhotoImport,haccpCatalogImport,prepCatalogImport=japanesePrepCatalog}){
  store=acceleratePrintStore(configuredPrintStore(store));
  const customLibrary=createPrintCustomLibrary(store);
  const persistent=store?.storage==='yandex'||process.env.FARUKH_PRINT_PERSISTENT_STORAGE==='true';
  const enabled=!!persistent&&!!auth?.enabled; // do not bypass owner password in passwordless mode
  const pending=new Map(),attempts=new Map();
  let invalidateFastTickets=()=>{};
  const readCatalog=async()=>{
    const data=await store.read(FILE_CATALOG,{revision:0,products:[],updatedAt:null});
    if(!data||!Number.isSafeInteger(data.revision)||data.revision<0||!Array.isArray(data.products))throw error(503,'База FARUKH PRINT повреждена: изменения запрещены.');
    return data;
  };
  let importPromise;
  const ensureReadyCatalog=async()=>{
    if(!enabled||(!readyCatalogImport&&!catalogPhotoImport&&!haccpCatalogImport&&!prepCatalogImport))return;
    if(!importPromise)importPromise=store.transaction(async()=>{
      const current=await readCatalog();
      const appliedImports=[...(current.appliedImports||[])];
      let imported=current.products;
      if(readyCatalogImport&&!appliedImports.includes(readyCatalogImport.version)){
        imported=readyCatalogImport.merge(imported,appliedImports.includes(readyCatalogImport.previousVersion));
        appliedImports.push(readyCatalogImport.version);
      }
      if(catalogPhotoImport&&!appliedImports.includes(catalogPhotoImport.version)){
        imported=catalogPhotoImport.merge(imported);
        appliedImports.push(catalogPhotoImport.version);
      }
      if(haccpCatalogImport&&!appliedImports.includes(haccpCatalogImport.version)){imported=haccpCatalogImport.merge(imported);appliedImports.push(haccpCatalogImport.version);}
      if(!appliedImports.includes(supplementalPhotos.version)){imported=supplementalPhotos.merge(imported);appliedImports.push(supplementalPhotos.version);}
      if(!appliedImports.includes(brothPhoto.version)){imported=brothPhoto.merge(imported);appliedImports.push(brothPhoto.version);}
      // One-time additive import. Existing approved recipes/dates are never
      // replaced; all new preparation/storage suggestions stay review-locked.
      if(prepCatalogImport&&!appliedImports.includes(prepCatalogImport.version)){
        imported=prepCatalogImport.merge(imported);
        appliedImports.push(prepCatalogImport.version);
      }
      if(appliedImports.length===(current.appliedImports||[]).length)return;
      const products=validateCatalog(imported);
      await store.write(FILE_CATALOG,{...current,products,revision:current.revision+1,
        appliedImports,updatedAt:new Date().toISOString()});
      console.info('[print-catalog] revision='+(current.revision+1)+' products='+products.length+' photos='+products.filter(p=>p.photo).length);
    }).catch(e=>{importPromise=null;throw e});
    await importPromise;
  };
  if(enabled&&process.env.FARUKH_PRINT_RECOVERY_GENERATION==='20261024-v1')void ensureReadyCatalog().catch(e=>console.error('[print-catalog] migration-unavailable status='+(e.status||0)));
  const readDevices=async()=>{
    const data=await store.read(FILE_DEVICES,[]);
    if(!Array.isArray(data))throw error(503,'Список устройств повреждён.');
    return data;
  };
  const protectOwner=(req,res,next)=>{
    if(!enabled)return res.status(503).json({ok:false,error:'Онлайн-синхронизация требует защищённого входа владельца и постоянного облачного хранилища (Яндекс Диск).'});
    if(!auth.verify(cookie(req))&&!printOwner?.verifyForPrint(req))return res.status(401).json({ok:false,error:'Сначала войди в FARUKH AI как владелец.'});
    if(!['GET','HEAD'].includes(req.method)&&!sameOrigin(req))return res.status(403).json({ok:false,error:'Запрос с другого сайта запрещён.'});
    next();
  };
  const protectDevice=async(req,res,next)=>{
    if(req.farukhPrintFast)return next(); // fresh, one-use device-bound server approval
    if(!enabled)return res.status(503).json({ok:false,error:'Онлайн-синхронизация ещё не настроена владельцем.'});
    const token=String(req.get('X-Farukh-Print-Device')||'');
    if(!/^[a-zA-Z0-9_-]{43,90}$/.test(token))return res.status(401).json({ok:false,error:'Устройство не подключено.'});
    try{
      const devices=await readDevices(),entry=devices.find(d=>d.hash===sha(token)&&!d.revoked);
      if(!entry)return res.status(403).json({ok:false,error:'Доступ устройства отключён владельцем.'});
      req.farukhPrintDevice=entry;
      // Login must not depend on an unrelated catalog migration/upload.
      next();
    }catch(e){console.error('[farukh-print-device] storage-unavailable status='+(e.status||0));res.status(503).json({ok:false,error:'Облачное хранилище временно недоступно. Привязка устройства сохранена; повтори вход позже.'})}
  };
  const wrap=fn=>async(req,res)=>{try{await ensureReadyCatalog();await fn(req,res)}catch(e){console.error('[farukh-print-sync]',e.status||503,e.message);res.status(e.status||503).json({ok:false,error:e.status?e.message:'Хранилище временно недоступно. Изменения не опубликованы.'})}};
  // Public cards expose only display names and approved product thumbnails.
  // The selectable sample uses only the fields already shown on the approved printed label.
  // Never expose production IDs, recipes, points, or approval records.
  let prepPreviewCache=null,prepPreviewPending=null;
  const invalidatePrepPreview=()=>{prepPreviewCache=null;prepPreviewPending=null;};
  const prepPreview=()=>{
    if(prepPreviewCache&&prepPreviewCache.until>Date.now())return Promise.resolve(prepPreviewCache.entries);
    if(prepPreviewPending)return prepPreviewPending;
    let request;
    request=readCatalog().then(state=>{
      const entries=state.products.filter(p=>p?.kind==='prep'&&p.needsReview!==true&&!p.template&&p.archived!==true&&p.active!==false&&typeof p.name==='string'&&p.name.trim())
        .map(p=>{
          const id='preview-prep-'+sha(String(p.id)).slice(0,20), image=previewImage(p.photo);
          const label=typeof p.storage==='string'&&p.storage.trim()&&Number.isSafeInteger(p.hours)&&p.hours>=1&&p.hours<=8760?
            {storage:p.storage.trim().slice(0,60),hours:p.hours,prepEvent:['opened','thawed'].includes(p.prepEvent)?p.prepEvent:'prepared'}:null;
          return {id,name:p.name.trim().slice(0,90),image,version:image?sha(image.body).slice(0,16):null,label};
        });
      if(prepPreviewPending===request)prepPreviewCache={until:Date.now()+30_000,entries};
      return entries;
    }).finally(()=>{if(prepPreviewPending===request)prepPreviewPending=null;});
    prepPreviewPending=request;return request;
  };
  app.get('/api/farukh-print/preview/preparations',async(req,res)=>{
    res.set({'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'});
    if(!enabled)return res.status(503).json({ok:false,error:'Рабочий каталог недоступен.'});
    try{
      const cards=(await prepPreview()).map(({id,name,version,label})=>({
        id,name,...(version?{photoUrl:'/api/farukh-print/preview/preparations/'+id+'/photo?v='+version}:{}),
        ...(label?{label}:{})
      }));
      res.json({ok:true,products:cards});
    }
    catch{res.status(503).json({ok:false,error:'Не удалось загрузить заготовки.'});}
  });
  app.get('/api/farukh-print/preview/preparations/:id/photo',async(req,res)=>{
    res.set({'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff'});
    if(!enabled||!/^preview-prep-[a-f0-9]{20}$/.test(req.params.id))return res.sendStatus(404);
    try{
      const card=(await prepPreview()).find(p=>p.id===req.params.id);
      if(!card?.image||req.query.v!==card.version)return res.sendStatus(404);
      res.set('Cache-Control','public, max-age=30, must-revalidate');
      res.type(card.image.type).send(card.image.body);
    }catch{return res.sendStatus(503);}
  });
  app.get('/api/farukh-print/sync/status',(req,res)=>res.json({ok:true,enabled,permanent:!!persistent,ownerConfigured:!!auth?.enabled}));
  // Lightweight signed-in owner check: never expose catalog data to visitors.
  app.get('/api/farukh-print/admin/session',protectOwner,(req,res)=>{
    res.set('Cache-Control','no-store');res.json({ok:true,owner:true});
  });
  app.get('/api/farukh-print/admin/catalog',protectOwner,wrap(async(req,res)=>{
    const catalog=await readCatalog();res.set('Cache-Control','no-store');res.json({ok:true,...catalog});
  }));
  app.put('/api/farukh-print/admin/catalog',protectOwner,wrap(async(req,res)=>{
    if(JSON.stringify(req.body||{}).length>MAX_JSON)throw error(413,'Каталог слишком большой.');
    const incoming=validateCatalog(req.body?.products);
    const revision=req.body?.revision;
    if(!Number.isSafeInteger(revision)||revision<0)throw error(400,'Отсутствует версия каталога.');
    const next=await store.transaction(async()=>{
      const current=await readCatalog();
      if(current.revision!==revision)throw error(409,'Каталог изменён в другом окне. Обнови данные перед публикацией.');
      const newState={...current,revision:revision+1,products:incoming,updatedAt:new Date().toISOString()};
      await store.write(FILE_CATALOG,newState);return newState;
    });
    invalidatePrepPreview();
    invalidateFastTickets(); // reject stale preview approvals after a catalog change
    res.json({ok:true,...next});
  }));
  // A photo edit must not replace a larger cloud catalogue or change food/print metadata.
  app.patch('/api/farukh-print/admin/catalog/photo',protectOwner,wrap(async(req,res)=>{
    const {id,name,kind,photo,revision}=req.body||{};
    if(typeof id!=='string'||!id||id.length>150||typeof name!=='string'||!name.trim()||name.length>90||
       !['ready','prep'].includes(kind)||!photoAccepted(photo)||!Number.isSafeInteger(revision)||revision<0)
      throw error(400,'Некорректное фото или товар. Загрузи JPG/WEBP до 45 КБ.');
    let updated=false;
    const result=await store.transaction(async()=>{
      const current=await readCatalog();
      if(current.revision!==revision)throw error(409,'Каталог изменился. Открой товар заново и повтори сохранение фото.');
      const exact=current.products.filter(p=>p.id===id);
      const candidates=exact.length?exact:current.products.filter(p=>p.kind===kind&&photoName(p.name)===photoName(name));
      const item=candidates[0];
      if(candidates.length!==1||item.template||item.kind!==kind||photoName(item.name)!==photoName(name))
        throw error(404,'В облаке нет однозначного совпадения с этим товаром. Сначала сверь каталоги.');
      const photoStyle=photo?'manual':kind==='prep'?'3d':'menu';
      if((item.photo||'')===photo&&item.photoStyle===photoStyle)return {product:item,revision:current.revision};
      const product={...item,photoStyle};
      if(photo)product.photo=photo;else delete product.photo;
      const next={...current,revision:current.revision+1,updatedAt:new Date().toISOString(),
        products:current.products.map(p=>p===item?product:p)};
      await store.write(FILE_CATALOG,next);updated=true;return {product,revision:next.revision};
    });
    if(updated){invalidatePrepPreview();invalidateFastTickets();}
    res.set('Cache-Control','no-store').json({ok:true,...result});
  }));
  // Opt-in guest previews are raster copies. Staff and owner original-file routes stay protected.
  const guestArtworkHeaders={'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff'};
  app.get('/api/farukh-print/preview/custom-labels',async(req,res)=>{
    res.set(guestArtworkHeaders);
    if(!enabled)return res.status(503).json({ok:false,error:'Макеты недоступны.'});
    try{res.json({ok:true,items:await customLibrary.listGuest()});}
    catch{res.status(503).json({ok:false,error:'Не удалось загрузить макеты.'});}
  });
  app.get('/api/farukh-print/preview/custom-labels/:id/:version',async(req,res)=>{
    res.set(guestArtworkHeaders);
    if(!enabled)return res.sendStatus(404);
    try{
      const image=await customLibrary.getGuest(req.params.id,req.params.version);
      if(!image)return res.sendStatus(404);
      res.type(image.type).send(image.body);
    }catch{return res.sendStatus(503);}
  });
  app.patch('/api/farukh-print/admin/custom-labels/:id/guest-preview',protectOwner,wrap(async(req,res)=>{
    const result=await customLibrary.setGuest(req.params.id,req.body);
    res.set('Cache-Control','no-store').json({ok:true,...result});
  }));
  // Owner-only shared artwork management. Separate from food product metadata.
  app.get('/api/farukh-print/admin/custom-labels',protectOwner,wrap(async(req,res)=>{
    const library=await customLibrary.list();
    res.set('Cache-Control','no-store').json({ok:true,...library});
  }));
  app.post('/api/farukh-print/admin/custom-labels',protectOwner,wrap(async(req,res)=>{
    const created=await customLibrary.create(req.body);
    res.set('Cache-Control','no-store').status(201).json({ok:true,...created});
  }));
  app.patch('/api/farukh-print/admin/custom-labels/:id',protectOwner,wrap(async(req,res)=>{
    const result=await customLibrary.update(req.params.id,req.body);
    res.set('Cache-Control','no-store').json({ok:true,...result});
  }));
  app.delete('/api/farukh-print/admin/custom-labels/:id',protectOwner,wrap(async(req,res)=>{
    const result=await customLibrary.remove(req.params.id,req.body?.revision);
    res.set('Cache-Control','no-store').json({ok:true,...result});
  }));
  app.get('/api/farukh-print/admin/custom-labels/:id',protectOwner,wrap(async(req,res)=>{
    const item=await customLibrary.get(req.params.id);
    if(!item)throw error(404,'Макет не найден.');
    res.set('Cache-Control','no-store').json({ok:true,item});
  }));
  app.get('/api/farukh-print/admin/devices',protectOwner,wrap(async(req,res)=>{
    res.set('Cache-Control','no-store');res.json({ok:true,devices:(await readDevices()).map(safeDevice)});
  }));
  app.post('/api/farukh-print/admin/pair',protectOwner,wrap(async(req,res)=>{
    for(const [key,row] of pending)if(row.expires<Date.now())pending.delete(key);
    if(pending.size>=20)throw error(429,'Слишком много активных приглашений.');
    const code=digits(12),expires=Date.now()+10*60*1000;
    pending.set(sha(code),{expires});
    res.json({ok:true,code,expiresAt:new Date(expires).toISOString(),message:'Введи этот код на телефоне или планшете FARUKH PRINT в течение 10 минут.'});
  }));
  app.delete('/api/farukh-print/admin/devices/:id',protectOwner,wrap(async(req,res)=>{
    const list=await store.transaction(async()=>{
      const found=await readDevices();const d=found.find(x=>x.id===req.params.id);
      if(!d)throw error(404,'Устройство не найдено.');
      d.revoked=true;d.revokedAt=new Date().toISOString();
      await store.write(FILE_DEVICES,found);return found;
    });
    invalidateFastTickets(); // access revocations take effect for unused tickets
    res.json({ok:true,devices:list.map(safeDevice)});
  }));
  app.post('/api/farukh-print/device/pair',wrap(async(req,res)=>{
    if(!enabled)throw error(503,'Владелец ещё не включил защищённую синхронизацию.');
    if(!sameOrigin(req))throw error(403,'Запрос с другого сайта запрещён.');
    const ip=req.ip,now=Date.now(),attempt=attempts.get(ip)||{n:0,end:now+600000};
    if(attempt.end<now){attempt.n=0;attempt.end=now+600000}
    if(++attempt.n>12){attempts.set(ip,attempt);throw error(429,'Слишком много попыток. Подожди 10 минут.')}
    attempts.set(ip,attempt);
    const code=String(req.body?.code||'').replace(/[\s-]/g,'').toUpperCase();
    if(!/^[A-Z2-9]{12}$/.test(code))throw error(400,'Код состоит из 12 символов.');
    const key=sha(code),ticket=pending.get(key);
    if(!ticket||ticket.expires<now)throw error(401,'Код не подходит или срок действия истёк.');
    pending.delete(key);attempts.delete(ip);
    const name=String(req.body?.name||'Android FARUKH PRINT').trim().slice(0,60)||'Android FARUKH PRINT';
    const token=crypto.randomBytes(32).toString('base64url');
    const createdAt=new Date().toISOString();
    const device={id:crypto.randomUUID(),hash:sha(token),name,createdAt,lastSeenAt:createdAt,revoked:false};
    try{
      await store.transaction(async()=>{
        const list=await readDevices();
        if(list.filter(x=>!x.revoked).length>=MAX_CONNECTED_DEVICES)throw error(429,'Превышен лимит в '+MAX_CONNECTED_DEVICES+' подключённых устройств. Отключи неиспользуемое устройство в управляющем центре.');
        list.push(device);await store.write(FILE_DEVICES,list);
      });
    }catch(e){pending.set(key,ticket);throw e}
    res.set('Cache-Control','no-store');res.json({ok:true,token,device:safeDevice(device)});
  }));
  // Automatic enrollment is restricted to a validated employee, not a device
  // code. Reusing this installation is idempotent, including a lost response.
  // A revoked installation cannot create another registration with the same key.
  const enrollStaffDevice=async(account,installKey,label)=>{
    const list=await readDevices();
    const installHash=sha(installKey);
    const prior=list.find(d=>d.installHash===installHash);
    if(prior&&(prior.revoked||prior.staffUserId!==account.id))
      throw error(403,'Это устройство отключено или подключено к другому сотруднику. Обратись к управляющему.');
    if(!prior){
      if(list.filter(d=>!d.revoked).length>=MAX_CONNECTED_DEVICES)throw error(429,'Достигнут лимит устройств. Обратись к управляющему.');
      if(list.filter(d=>d.staffUserId===account.id&&!d.revoked).length>=2)
        throw error(429,'У тебя уже два подключённых устройства. Попроси управляющего отключить одно.');
    }
    const token=crypto.randomBytes(32).toString('base64url'),date=new Date().toISOString();
    const name=(typeof label==='string'?label.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,32):'')||'FARUKH PRINT';
    const device=prior||{id:crypto.randomUUID(),staffUserId:account.id,installHash,
      name:(name+' · '+account.name).slice(0,60),createdAt:date,revoked:false};
    device.hash=sha(token);device.lastSeenAt=date;
    if(!prior)list.push(device);
    await store.write(FILE_DEVICES,list);
    return {token,device,safeDevice:safeDevice(device)};
  };
  const staffApi=installPrintStaffApi(app,{store,auth,printOwner,enabled,protectDevice,readCatalog,customLibrary,enrollStaffDevice,readDevices});
  invalidateFastTickets=staffApi.invalidateFastTickets;
  const autoCatalogAccess=(req,res,next)=>req.farukhPrintDevice.staffUserId?staffApi.requireStaff(req,res,next):next();
  app.get('/api/farukh-print/device/catalog',protectDevice,autoCatalogAccess,wrap(async(req,res)=>{
    const state=await readCatalog();
    res.set('Cache-Control','no-store');
    // Authenticated revision check; no 5 MiB re-download for unchanged data.
    const compact=!!req.farukhPrintDevice.staffUserId&&req.query?.view==='compact';
    const etag='"farukh-print-r'+state.revision+(compact?'-compact':'')+'"';res.set('ETag',etag);
    if(req.get('If-None-Match')===etag)res.status(304).end();
    else{
      const products=compact?state.products.map(({photo,...item})=>item):state.products;
      res.json({ok:true,...state,products,device:safeDevice(req.farukhPrintDevice)});
    }
    const device=req.farukhPrintDevice;
    // Connection heartbeat is not a print confirmation. Update no more than every five minutes.
    if(Date.now()-Date.parse(device.lastSeenAt||0)>5*60*1000){
      void store.transaction(async()=>{
        const rows=await readDevices(),found=rows.find(d=>d.id===device.id&&!d.revoked);
        if(found){found.lastSeenAt=new Date().toISOString();await store.write(FILE_DEVICES,rows)}
      }).catch(e=>console.warn('[farukh-print-last-seen]',e.status||'unavailable'));
    }
  }));
}
