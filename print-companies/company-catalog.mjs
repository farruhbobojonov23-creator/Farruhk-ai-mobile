import {randomUUID} from 'node:crypto';
const fail=(code,message)=>Object.assign(new Error(message),{code});
const required=(v,len)=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=len&&!/[\x00-\x1f\x7f]/.test(v)?v.trim():'';
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const FORMAT=new Set(['58x40','30x20']);
const AUTHORITIES=new Set(['ТТК','Маркировка изготовителя']);

export function createPilotCatalog({store,access,time=()=>Date.now()}){
 if(typeof store?.read!=='function'||typeof store?.write!=='function')throw Error('Missing isolated catalog location');
 const pending=new Map();
 function authorize(token,slug,manager){
  const company=access.company(slug),actor=access.actor(token,slug);
  if(!company||!UUID.test(company.id)||!actor||actor.companyId!==company.id||(manager?actor.role!=='manager':!['manager','cook'].includes(actor.role)))
    throw fail(403,'Доступ к каталогу этой доставки закрыт.');
  return {company,actor};
 }
 const file=id=>'farukh-print-company-pilot-catalog-'+id+'.json';
 async function read(id){
   const data=await store.read(file(id),{companyId:id,revision:0,labels:[]});
   if(!data||data.companyId!==id||!Number.isSafeInteger(data.revision)||data.revision<0||!Array.isArray(data.labels)||data.labels.some(x=>x?.companyId!==id))
    throw fail(503,'Каталог недоступен.');
   return data;
 }
 const publicLabel=({companyId,...l})=>l;
 const publicCatalog=(db,only)=>({revision:db.revision,labels:db.labels.filter(l=>!only||l.approved===true).map(publicLabel)});
 function update(token,slug,revision,change){
  const {company}=authorize(token,slug,true);
  if(!Number.isSafeInteger(revision)||revision<0)throw fail(400,'Не указана версия каталога.');
  const id=company.id;
  const run=(pending.get(id)||Promise.resolve()).then(async()=>{
   authorize(token,slug,true);const db=await read(id);
   if(db.revision!==revision)throw fail(409,'Каталог изменился. Обнови страницу.');
   const result=change(db);authorize(token,slug,true);
   const next={...db,revision:db.revision+1};
   authorize(token,slug,true);await store.write(file(id),next);
   return {revision:next.revision,label:publicLabel(result)};
  });
  const held=run.catch(()=>{});pending.set(id,held);void held.then(()=>{if(pending.get(id)===held)pending.delete(id)});
  return run;
 }
 return {
  async list(token,slug){
   const {company}=authorize(token,slug,false);const db=await read(company.id);
   const {actor}=authorize(token,slug,false);
   return publicCatalog(db,actor.role==='cook');
  },
  async save(token,slug,{id=null,revision,name,format,composition='',storage='',hours=null}){
   const labelName=required(name,90),labelStorage=storage===''?'':required(storage,80);
   if(!labelName||!FORMAT.has(format)||typeof composition!=='string'||composition.length>600||
     (storage!==''&&!labelStorage)||(hours!==null&&(!Number.isInteger(hours)||hours<1||hours>8760)))throw fail(400,'Проверь поля этикетки.');
   return update(token,slug,revision,db=>{
    const current=id===null?null:db.labels.find(l=>l.id===id);
    if(id!==null&&!current)throw fail(404,'Этикетка не найдена.');
    if(id===null&&db.labels.length>=400)throw fail(429,'Лимит пилотного каталога.');
    if(db.labels.some(x=>x.id!==id&&x.format===format&&x.name.toLocaleLowerCase('ru')===labelName.toLocaleLowerCase('ru')))throw fail(409,'Этикетка с этим названием уже есть.');
    const next={companyId:db.companyId,id:id??randomUUID(),name:labelName,format,composition:composition.trim(),storage:labelStorage,hours,
      approved:false,approvedAt:null,authority:null,updatedAt:new Date(time()).toISOString()};
    if(current)db.labels[db.labels.indexOf(current)]=next;else db.labels.push(next);
    return next;
   });
  },
  async approve(token,slug,{id,revision,authority,confirmed}){
   if(confirmed!==true||!AUTHORITIES.has(authority))throw fail(400,'Подтверди срок и температуру по ТТК или маркировке.');
   return update(token,slug,revision,db=>{
    const current=db.labels.find(l=>l.id===id);
    if(!current)throw fail(404,'Этикетка не найдена.');
    if(!current.storage||!current.hours)throw fail(400,'В этикетке нужен срок и условия хранения.');
    Object.assign(current,{approved:true,authority,approvedAt:new Date(time()).toISOString()});return current;
   });
  },
  async approvedLabel(token,slug,id,revision){
   const result=await this.list(token,slug);
   if(result.revision!==revision)throw fail(409,'Обнови каталог перед печатью.');
   const chosen=result.labels.find(l=>l.id===id&&l.approved===true);
   if(!chosen)throw fail(404,'Подтверждённая этикетка не найдена.');
   return chosen; // Queue / device binding is the job of the existing print engine, not this check.
  }
 };
}
