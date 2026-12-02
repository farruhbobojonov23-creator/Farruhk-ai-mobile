import {validateCategories} from './public/category-validation.js';
import {validAllergenOverrides} from './public/ttk-allergens.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

export function httpError(status,message){return Object.assign(new Error(message),{status})}
export function cleanState(input={}){
  const text=(v,n)=>String(v??'').slice(0,n);
  const list=(v)=>Array.isArray(v)?v:[];
  const optional=v=>v===null||v===undefined||v===''?null:positive(v);
  const positive=v=>Number.isFinite(Number(v))?Math.min(10000000,Math.max(0,Number(v))):0;
  return {
    ...(input.categories!==undefined?{categories:validateCategories(input.categories)}:{}),
    tasks:list(input.tasks).slice(-300).map(t=>({id:text(t.id||crypto.randomUUID(),80),text:text(t.text,500),done:!!t.done,priority:t.priority==='high'?'high':'normal',due:t.due&&Number.isFinite(Date.parse(t.due))?new Date(t.due).toISOString():null,createdAt:text(t.createdAt,64)||new Date().toISOString(),notifiedAt:t.notifiedAt?text(t.notifiedAt,64):null})).filter(t=>t.text),
    memory:list(input.memory).slice(-200).map(m=>({id:text(m.id||crypto.randomUUID(),80),text:text(m.text,1000),createdAt:text(m.createdAt,64)})).filter(m=>m.text),
    chat:list(input.chat).slice(-80).map(m=>({role:m.role==='user'?'user':'ai',text:text(m.text,6000)})).filter(m=>m.text),
    recipes:list(input.recipes).slice(-300).map(r=>({id:text(r.id||crypto.randomUUID(),80),name:text(r.name,200),category:text(r.category,100),status:['draft','ready'].includes(r.status)?r.status:'draft',technology:text(r.technology,10000),
 layoutTemplate:['emerald-master-a4','teal-matrix','process-matrix','gold-allergen','premium-blue'].includes(r.layoutTemplate)?r.layoutTemplate:r.layoutTemplate==='royal-a4'?'premium-blue':'teal-matrix',
 brandLogo:typeof r.brandLogo==='string'&&r.brandLogo.length<1800000&&/^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/=]+$/i.test(r.brandLogo)?r.brandLogo:null,
 photo:typeof r.photo==='string'&&r.photo.length<=3000000&&/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/i.test(r.photo)?r.photo:null,
 projectId:text(r.projectId,100),projectName:text(r.projectName,120),
 archived:r.archived===true,createdAt:text(r.createdAt,64),updatedAt:text(r.updatedAt,64),
 subdivision:text(r.subdivision,2000),rawStandards:text(r.rawStandards,2000),rawDocuments:text(r.rawDocuments,2000),processStep4:text(r.processStep4,2000),processStep5:text(r.processStep5,2000),processStep6:text(r.processStep6,2000),processRegime1:text(r.processRegime1,2000),processRegime2:text(r.processRegime2,2000),processRegime3:text(r.processRegime3,2000),processRegime4:text(r.processRegime4,2000),processRegime5:text(r.processRegime5,2000),processRegime6:text(r.processRegime6,2000),transport:text(r.transport,2000),consistency:text(r.consistency,2000),color:text(r.color,2000),smell:text(r.smell,2000),microbiology:text(r.microbiology,2000),equipment:text(r.equipment,2000),controlParameters:text(r.controlParameters,2000),equipment2:text(r.equipment2,2000),controlParameters2:text(r.controlParameters2,2000),equipment3:text(r.equipment3,2000),controlParameters3:text(r.controlParameters3,2000),cardNumber:text(r.cardNumber,50),cardDate:text(r.cardDate,30),pieces:optional(r.pieces),netYieldGrams:optional(r.netYieldGrams),scope:text(r.scope,2000),safety:text(r.safety,4000),rawRequirements:text(r.rawRequirements,4000),preparation:text(r.preparation,4000),forming:text(r.forming,10000),serving:text(r.serving,4000),storage:text(r.storage,4000),appearance:text(r.appearance,2000),taste:text(r.taste,2000),chef:text(r.chef,120),approver:text(r.approver,120),customTemplate:r.customTemplate===true,allergenOverrides:validAllergenOverrides(r.allergenOverrides),nutritionMode:r.nutritionMode==='ingredients'?'ingredients':'manual',nutrition:Object.fromEntries(['protein','fat','carbs','kcal'].map(k=>[k,optional(r.nutrition?.[k])])),ingredients:list(r.ingredients).map(i=>({name:text(i.name,200),grams:positive(i.grams),grossGrams:optional(i.grossGrams),lossPercent:optional(i.lossPercent),nutrition:Object.fromEntries(['protein','fat','carbs','kcal'].map(k=>[k,optional(i.nutrition?.[k])])),nutritionOrigin:i.nutritionOrigin==='reference'?'reference':i.nutritionOrigin==='saved'?'saved':'manual',price:positive(i.price)}))})).filter(r=>r.name),
    inspections:list(input.inspections).slice(-300).map(i=>({id:text(i.id||crypto.randomUUID(),80),point:text(i.point,120),text:text(i.text,1000),owner:text(i.owner,120),due:text(i.due,30),done:!!i.done})).filter(i=>i.text),
    tts:input.tts!==false,
    timeZone:validTimeZone(input.timeZone)?input.timeZone:'Europe/Moscow'
  };
}
export function validTimeZone(value){try{new Intl.DateTimeFormat('ru',{timeZone:value});return typeof value==='string'&&value.length<80}catch{return false}}
export class AssistantStore{
  constructor(directory){this.storage='disk';this.directory=path.resolve(directory);this.queue=Promise.resolve()}
  async read(name,fallback){try{return JSON.parse(await fs.readFile(path.join(this.directory,name),'utf8'))}catch(e){if(e.code==='ENOENT')return structuredClone(fallback);throw e}}
  async write(name,data){
    const target=path.join(this.directory,name),temp=target+'.'+crypto.randomUUID()+'.tmp';
    await fs.mkdir(path.dirname(target),{recursive:true,mode:0o700});
    const handle=await fs.open(temp,'wx',0o600);
    try{await handle.writeFile(JSON.stringify(data));await handle.sync()}finally{await handle.close()}
    await fs.rename(temp,target);
  }
  transaction(fn){const job=this.queue.then(fn);this.queue=job.catch(()=>{});return job}
  async state(){return this.read('state.json',{...cleanState(),revision:0,updatedAt:null,storage:this.storage})}
  save(input){return this.transaction(async()=>{
    const current=await this.state();
    if(input.revision!==current.revision)throw Object.assign(httpError(409,'Данные изменились на другом устройстве. Сверьте версии перед сохранением.'),{state:current});
    const next={...cleanState({...input,categories:input.categories??current.categories,recipes:input.recipes??current.recipes,inspections:input.inspections??current.inspections}),revision:current.revision+1,updatedAt:new Date().toISOString(),storage:this.storage};
    await this.write('state.json',next);return next;
  })}
  mutate(fn){return this.transaction(async()=>{const current=await this.state();await fn(current);const next={...current,revision:current.revision+1,updatedAt:new Date().toISOString(),storage:this.storage};await this.write('state.json',next);return next})}
  async backup(reason='manual'){
    return this.transaction(async()=>{
      const state=await this.state(),name='backup-'+Date.now()+'-'+crypto.randomUUID()+'.json';
      await this.write('backups/'+name,{version:2,reason,createdAt:new Date().toISOString(),state});
      return {name,path:name,storage:this.storage,createdAt:new Date().toISOString()};
    });
  }
  async backups(){
    const dir=path.join(this.directory,'backups');await fs.mkdir(dir,{recursive:true,mode:0o700});
    const names=(await fs.readdir(dir)).filter(n=>/^backup-[\w-]+\.json$/.test(n)).sort().reverse().slice(0,30);
    return Promise.all(names.map(async name=>{const stat=await fs.stat(path.join(dir,name));return {name,path:name,size:stat.size,modified:stat.mtime.toISOString()}}));
  }
  async restore(name,revision){
    if(!/^backup-[\w-]+\.json$/.test(name))throw httpError(400,'Некорректное имя копии');
    const data=await this.read('backups/'+name,null);if(!data?.state)throw httpError(404,'Копия не найдена');
    await this.backup('before-restore');return this.save({...data.state,revision});
  }
}

export function ownerAuth({password,secret,now=()=>Date.now()}){
  const enabled=!!password&&!!secret;
  const signature=value=>crypto.createHmac('sha256',secret||'disabled').update(value).digest('hex');
  const equal=(a,b)=>{const aa=Buffer.from(a),bb=Buffer.from(b);return aa.length===bb.length&&crypto.timingSafeEqual(aa,bb)};
  return {
    enabled,
    login(value){if(!enabled)throw httpError(503,'Вход не настроен: задайте ASSISTANT_PASSWORD и ASSISTANT_SESSION_SECRET на сервере.');if(!equal(crypto.createHash('sha256').update(String(value)).digest('hex'),crypto.createHash('sha256').update(password).digest('hex')))throw httpError(401,'Неверный пароль');const body=String(now()+7*86400000);return body+'.'+signature(body)},
    verify(value){if(!enabled||typeof value!=='string')return false;const [expiry,sig,...extra]=value.split('.');return !extra.length&&Number(expiry)>now()&&Number(expiry)<=now()+7*86400000+1000&&equal(sig||'',signature(expiry))}
  };
}
