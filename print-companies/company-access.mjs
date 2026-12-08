import {createHash,createHmac,randomBytes,randomUUID,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt);
const loginPattern=/^[a-z][a-z0-9_.-]{2,44}$/;
const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
const sessionPattern=/^v2\.([0-9a-f-]{36})\.([A-Za-z0-9_-]{43})\.([A-Za-z0-9_-]{43})$/;
const epochOf=u=>u?.sessionEpoch||'initial';
const sessionFile=id=>'farukh-print-company-pilot-session-v2-'+id+'.json';
const endedFile=id=>'farukh-print-company-pilot-ended-v2-'+id+'.json';
const sessionProof=(u,nonce)=>createHmac('sha256',Buffer.from(u.hash,'hex'))
 .update('FARUKH PRINT company session v2\0'+u.id+'\0'+u.companyId+'\0'+epochOf(u)+'\0'+nonce).digest('base64url');
const sameText=(a,b)=>a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const sha=v=>createHash('sha256').update(v).digest('hex');
const secret=()=>randomBytes(32).toString('base64url');
const err=(code,message)=>Object.assign(new Error(message),{code});
const deny=()=>err(403,'Недостаточно прав.');
const text=(v,max)=>typeof v==='string'&&v.trim()&&v.trim().length<=max&&!/[\x00-\x1f\x7f]/.test(v)?v.trim():'';
const dayFmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'});
const MAX_MEMBERS=100,MAX_SESSIONS=240;
const FULL_AGE=12*3600,TEMP_SESSION_AGE=15*60,TEMP_PASSWORD_AGE=24*3600*1000;
const safeCompany=({id,slug,name,points,enabled,through,expiresAt})=>({id,slug,name,points:[...points],enabled,through,expiresAt});
const safeUser=({id,name,login,role,companyId,point,enabled,mustChangePassword,archivedAt})=>({id,name,login,role,companyId,point,enabled,mustChangePassword:mustChangePassword===true,archivedAt:archivedAt||null});

export function throughMoscow(date){
 if(date===null)return {through:null,expiresAt:null};
 if(typeof date!=='string'||!/^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date))throw err(400,'Укажи дату окончания или «Без ограничения».');
 const last=Date.parse(date+'T23:59:59+03:00');
 if(!Number.isFinite(last)||dayFmt.format(last)!==date)throw err(400,'Укажи существующую дату.');
 return {through:date,expiresAt:last+1000}; // exclusive boundary, 00:00 Moscow next day
}
const allowed=(company,at)=>company?.enabled===true&&(company.expiresAt===null||Number.isSafeInteger(company.expiresAt)&&at<company.expiresAt);
const passwordOk=value=>typeof value==='string'&&value.length>=12&&value.length<=128&&!/[\x00-\x1f\x7f]/.test(value)&&value.trim()===value;
async function credentials(password){
 if(!passwordOk(password))throw err(400,'Пароль: от 12 до 128 символов.');
 const salt=randomBytes(16).toString('hex');
 return {salt,hash:(await derive(password,salt,32)).toString('hex')};
}
async function matchPassword(user,password){
 const actual=await derive(password,user?.salt||'0'.repeat(32),32);
 const expected=Buffer.from(user?.hash||'0'.repeat(64),'hex');
 return expected.length===actual.length&&timingSafeEqual(expected,actual)&&!!user;
}
const init=()=>({version:1,companies:[],users:[],invites:[],sessions:[]});
const transientStoreWrite=e=>{
 const status=e?.status;
 return [408,429,500,502,503,504].includes(status)
  ||['TimeoutError','AbortError'].includes(e?.name)
  ||['ETIMEDOUT','ECONNRESET','EAI_AGAIN','ECONNREFUSED','UND_ERR_CONNECT_TIMEOUT','UND_ERR_SOCKET'].includes(e?.cause?.code||e?.code)
  ||(e instanceof TypeError&&e.message==='fetch failed');
};
// A timed-out cloud PUT may already have landed. A retry writes the exact
// same queued registry snapshot, not a second login or another session.
async function saveRegistry(store,name,snapshot,operation='registry-write'){
 const write=operation!=='registry-write'&&typeof store.writeCompanySession==='function'
  ?()=>store.writeCompanySession(name,snapshot):()=>store.write(name,snapshot);
 try{await write();}
 catch(e){
  if(!transientStoreWrite(e)&&!(operation!=='registry-write'&&e?.status===423))throw e;
  console.warn('[fp-company-storage] operation='+operation+' transient=true retry=once');
  await new Promise(resolve=>setTimeout(resolve,250));
  await write();
 }
}
export async function openCompanyPilot({store,ownerProof,clock=()=>Date.now()}){
 if(typeof store?.read!=='function'||typeof store?.write!=='function'||!tokenPattern.test(ownerProof||''))throw Error('Missing isolated company storage.');
 const name='farukh-print-company-pilot-registry-v1.json';
 const seed={...init(),companies:[{id:'000ec737-bc95-4638-968c-394a90c8e90f',slug:'test-dostavka',
    name:'Тестовая доставка',points:['Тестовая кухня'],enabled:true,through:null,expiresAt:null}]};
 let state=await store.read(name,seed);
 if(state.version!==1||!['companies','users','invites','sessions'].every(k=>Array.isArray(state[k])))throw Error('Pilot registry unavailable.');
 const owner={id:'platform-owner',role:'owner',login:'owner',name:'Владелец сервиса',companyId:null,point:null,enabled:true};
 let queue=Promise.resolve();
 const now=()=>clock();
 const findCompany=(s,slug)=>s.companies.find(c=>c.slug===slug);
 // Keep mutations serialized: login can read the registry without writing it,
 // while pauses, resets and password changes still update the authoritative registry.
 const serialize=fn=>{
   const promise=queue.then(fn);queue=promise.catch(()=>{});return promise;
 };
 const write=fn=>serialize(async()=>{
   const next=structuredClone(state),result=await fn(next);
   await saveRegistry(store,name,next);
   state=next;return result;
 });
 // Unpredictable session names are never shared between logins. Use a durable
 // tombstone on logout instead of overwriting the session (which can be locked).
 const prepared=new Map();
 function lookup(s,t){
   if(typeof t!=='string'||t.length>130)return null;
   const legacy=tokenPattern.test(t);
   const match=legacy?null:sessionPattern.exec(t);
   if(!legacy&&!match)return null;
   const digest=sha(t);
   if(legacy){
    const entry=s.sessions.find(x=>x.digest===digest&&x.until>now());
    return entry?{digest,legacy:true,entry}:null;
   }
   const user=s.users.find(x=>x.id===match[1]);
   if(!user||!user.enabled||user.archivedAt||!sameText(sessionProof(user,match[2]),match[3]))return null;
   return {digest,legacy:false,user};
 }
 const remember=(digest,row)=>{
   const at=now();
   for(const [key,value] of prepared)if(value.until<=at)prepared.delete(key);
   if(prepared.size>=MAX_SESSIONS)prepared.delete(prepared.keys().next().value);
   prepared.set(digest,row);
 };
 async function prepareSession(t){
   const target=lookup(state,t);
   if(!target||prepared.has(target.digest))return;
   const [ended,record]=await Promise.all([
    store.read(endedFile(target.digest),null),
    target.legacy?Promise.resolve(target.entry):store.read(sessionFile(target.digest),null)
   ]);
   if(prepared.has(target.digest))return; // a concurrent logout wins
   if(ended)remember(target.digest,{ended:true,until:now()+FULL_AGE*1000});
   else if(record&&Number.isSafeInteger(record.until)&&record.until>now()&&(
    target.legacy||(record.version===2&&record.userId===target.user.id&&record.companyId===target.user.companyId&&record.epoch===epochOf(target.user))
   ))remember(target.digest,record);
 }
 function resolveActor(s,t,scope,{restricted=false}={}){
   if(scope===null)return typeof t==='string'&&tokenPattern.test(t)&&sameText(sha(t),sha(ownerProof))?owner:null;
   const target=lookup(s,t),session=target&&prepared.get(target.digest);
   if(!session||session.ended||session.until<=now())return null;
   const c=findCompany(s,scope);
   if(!allowed(c,now()))return null;
   const u=s.users.find(a=>a.id===session.userId&&a.companyId===c.id);
   if(u?.enabled!==true||u.archivedAt||(!target.legacy&&session.epoch!==epochOf(u)))return null;
   if(!u.mustChangePassword)return u;
   return restricted&&u.temporaryUntil>now()?u:null;
 }
 const asOwner=(s,t)=>{const a=resolveActor(s,t,null);if(!a)throw deny();return a};
 const asManager=(s,t,slug)=>{const a=resolveActor(s,t,slug);if(a?.role!=='manager')throw deny();return a};
 async function issueSession(u){
   const maxAge=u.mustChangePassword?Math.max(1,Math.min(TEMP_SESSION_AGE,Math.ceil((u.temporaryUntil-now())/1000))):FULL_AGE;
   const nonce=secret(),token='v2.'+u.id+'.'+nonce+'.'+sessionProof(u,nonce),digest=sha(token);
   const session={version:2,userId:u.id,companyId:u.companyId,epoch:epochOf(u),until:now()+maxAge*1000};
   await saveRegistry(store,sessionFile(digest),session,'session-create');
   remember(digest,session);return {token,user:safeUser(u),maxAge};
 }
 async function endSession(t){
   const target=lookup(state,t);
   if(!target)return;
   await prepareSession(t);
   const existing=prepared.get(target.digest);
   if(!existing||existing.ended||existing.until<=now())return;
   const ended={ended:true,until:existing.until};
   await saveRegistry(store,endedFile(target.digest),ended,'session-end');
   remember(target.digest,ended);
 }
 function accountWriter(s,t,slug,role){
  const c=findCompany(s,slug);
  if(!allowed(c,now()))throw deny();
  if(role==='manager')asOwner(s,t);
  else if(role==='cook')asManager(s,t,slug);
  else throw deny();
  return c;
 }
 function managedAccount(s,t,slug,id){
  asOwner(s,t);
  const c=findCompany(s,slug);
  const u=c&&s.users.find(a=>a.id===id&&a.companyId===c.id&&a.role==='manager');
  if(!u)throw err(404,'Аккаунт управляющего не найден.');
  return u;
 }
 const clearSessions=(s,id)=>{
  s.sessions=s.sessions.filter(x=>x.userId!==id);
  const u=s.users.find(x=>x.id===id);if(u)u.sessionEpoch=randomUUID();
 };
 return {
  prepareSession,
  list(t){asOwner(state,t);return state.companies.map(safeCompany)},
  company(slug){const c=findCompany(state,slug);return c?safeCompany(c):null},
  canUse(slug){return allowed(findCompany(state,slug),now())},
  actor(t,slug=null){const a=resolveActor(state,t,slug);return a?safeUser(a):null},
  sessionUser(t,slug=null){const a=resolveActor(state,t,slug,{restricted:true});return a?safeUser(a):null},
  async login({scope=null,login,password,replaceToken=''}){
   if(typeof login!=='string'||!loginPattern.test(login)||!passwordOk(password))throw err(401,'Логин или пароль не подошёл.');
   if(scope===null)throw deny();
   const c=findCompany(state,scope);
   const user=state.users.find(u=>u.companyId===c?.id&&u.login===login);
   if(!await matchPassword(user,password))throw err(401,'Логин или пароль не подошёл.');
   return serialize(async()=>{
    const live=state.users.find(u=>u.id===user.id&&u.login===login&&u.enabled&&!u.archivedAt&&u.hash===user.hash);
    if(!allowed(findCompany(state,scope),now())||!live)throw deny();
    if(live.mustChangePassword&&!(live.temporaryUntil>now()))
      throw err(401,'Временный пароль истёк. Попроси выдать новый.');
    const issued=await issueSession(live);
    if(replaceToken)await endSession(replaceToken);
    return issued;
   });
  },
  logout(t){return serialize(()=>endSession(t));},
  setAccess(t,slug,{through,enabled}){
   return write(s=>{
    asOwner(s,t);const c=findCompany(s,slug);if(!c)throw err(404,'Компания не найдена.');
    if(typeof enabled!=='boolean')throw err(400,'Укажи состояние доступа.');
    const wasOpen=allowed(c,now());
    Object.assign(c,throughMoscow(through),{enabled});
    if(!wasOpen||!allowed(c,now())){
     for(const u of s.users)if(u.companyId===c.id)clearSessions(s,u.id);
     s.invites=s.invites.filter(x=>x.companyId!==c.id);
    }
    return safeCompany(c);
   });
  },
  managerAccounts(t,slug){
   asOwner(state,t);
   const c=findCompany(state,slug);if(!c)throw deny();
   return state.users.filter(u=>u.companyId===c.id&&u.role==='manager').map(safeUser);
  },
  projectTeam(t,slug){
   asOwner(state,t);
   const company=findCompany(state,slug);if(!company)throw err(404,'Компания не найдена.');
   const active=allowed(company,now());
   const members=state.users.filter(u=>u.companyId===company.id&&u.role==='manager');
   const cooks=state.users.filter(u=>u.companyId===company.id&&u.role==='cook'&&!u.archivedAt);
   const accountState=u=>u.enabled!==true?'off':!active?'blocked':u.mustChangePassword?'pending':'active';
   const count=rows=>({total:rows.length,connected:rows.filter(u=>accountState(u)==='active').length});
   return {
    project:{id:'farukh-print',name:'Farukh Print',active,enabled:company.enabled,through:company.through,
     managers:count(members.filter(u=>!u.archivedAt)),cooks:count(cooks)},
    members:members.map(safeUser),
    cooks:cooks.map(u=>({name:u.name,point:u.point,state:accountState(u)}))
   };
  },
  editManager(t,slug,{id,name,login}){
   return write(s=>{
    const u=managedAccount(s,t,slug,id);
    if(u.archivedAt)throw err(409,'Сначала восстанови аккаунт из архива.');
    if(!text(name,65)||typeof login!=='string'||!loginPattern.test(login))
     throw err(400,'Проверь имя и логин.');
    if(s.users.some(a=>a.id!==u.id&&a.companyId===u.companyId&&a.login===login))
     throw err(409,'Логин занят, в том числе в архиве.');
    if(u.login!==login)clearSessions(s,u.id);
    Object.assign(u,{name:name.trim(),login});return safeUser(u);
   });
  },
  setManagerState(t,slug,{id,action}){
   return write(s=>{
    const u=managedAccount(s,t,slug,id);
    if(action==='archive'){
     if(!u.archivedAt)u.archivedAt=new Date(now()).toISOString();
     u.enabled=false;
    }else if(action==='restore'){
     // Recovery is intentionally separate from restoring somebody's authorisation.
     if(!u.archivedAt)throw err(409,'Аккаунт уже в основном списке.');
     delete u.archivedAt;u.enabled=false;
    }else if(action==='pause'||action==='resume'){
     if(u.archivedAt)throw err(409,'Сначала восстанови аккаунт из архива.');
     u.enabled=action==='resume';
    }else throw err(400,'Выбери действие для аккаунта.');
    clearSessions(s,u.id);
    return safeUser(u);
   });
  },
  async createAccount(t,slug,role,{login,name,password,point}){
   accountWriter(state,t,slug,role);
   if(typeof login!=='string'||!loginPattern.test(login)||!text(name,65)||!passwordOk(password))
     throw err(400,'Проверь имя, логин и временный пароль (минимум 12 символов).');
   const pass=await credentials(password);
   return write(s=>{
    const c=accountWriter(s,t,slug,role);
    if(role==='cook'&&!c.points.includes(point))throw err(400,'Выбери точку этой доставки.');
    const accounts=s.users.filter(u=>u.companyId===c.id);
    if(accounts.some(u=>u.login===login))throw err(409,'Такой логин уже есть. Для существующего аккаунта задай новый временный пароль.');
    if(accounts.length>=MAX_MEMBERS)throw err(429,'Лимит пилота: 100 сотрудников в компании.');
    const u={id:randomUUID(),companyId:c.id,login,name:name.trim(),role,point:role==='cook'?point:null,enabled:true,
     mustChangePassword:true,temporaryUntil:now()+TEMP_PASSWORD_AGE,...pass};
    s.users.push(u);return safeUser(u);
   });
  },
  async resetAccount(t,slug,role,{id,password}){
   const company=accountWriter(state,t,slug,role);
   const initial=state.users.find(a=>a.id===id&&a.companyId===company.id&&a.role===role&&a.enabled);
   if(!initial)throw err(404,'Активный аккаунт не найден.');
   if(!passwordOk(password))throw err(400,'Временный пароль: от 12 до 128 символов.');
   if(await matchPassword(initial,password))throw err(400,'Временный пароль должен отличаться от предыдущего.');
   const pass=await credentials(password);
   return write(s=>{
    const c=accountWriter(s,t,slug,role);
    const u=s.users.find(a=>a.id===id&&a.companyId===c.id&&a.role===role&&a.enabled);
    if(!u)throw err(404,'Активный аккаунт не найден.');
    if(u.hash!==initial.hash)throw err(409,'Пароль уже изменился. Обнови кабинет и попробуй снова.');
    Object.assign(u,pass,{mustChangePassword:true,temporaryUntil:now()+TEMP_PASSWORD_AGE});
    clearSessions(s,u.id);
    return safeUser(u);
   });
  },
  async changePassword(t,slug,{password}){
   const initial=resolveActor(state,t,slug,{restricted:true});
   if(!initial?.mustChangePassword)throw deny();
   if(!passwordOk(password))throw err(400,'Новый пароль: от 12 до 128 символов.');
   if(await matchPassword(initial,password))throw err(400,'Новый пароль должен отличаться от временного.');
   const pass=await credentials(password);
   return write(s=>{
    const u=resolveActor(s,t,slug,{restricted:true});
    if(!u?.mustChangePassword||u.hash!==initial.hash)throw deny();
    Object.assign(u,pass,{mustChangePassword:false});
    delete u.temporaryUntil;
    clearSessions(s,u.id);
    return issueSession(u);
   });
  },
  members(t,slug){const a=asManager(state,t,slug);return state.users.filter(u=>u.companyId===a.companyId).map(safeUser)},
  revokeCook(t,slug,id){
   return write(s=>{
    const a=asManager(s,t,slug);
    const u=s.users.find(x=>x.companyId===a.companyId&&x.id===id&&x.role==='cook');
    if(!u)throw err(404,'Повар не найден.');
    u.enabled=false;clearSessions(s,id);
    return safeUser(u);
   });
  }
 };
}
