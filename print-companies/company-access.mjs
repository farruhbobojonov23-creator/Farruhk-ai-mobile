import {createHash,randomBytes,randomUUID,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt);
const loginPattern=/^[a-z][a-z0-9_.-]{2,44}$/;
const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
const sha=v=>createHash('sha256').update(v).digest('hex');
const secret=()=>randomBytes(32).toString('base64url');
const err=(code,message)=>Object.assign(new Error(message),{code});
const deny=()=>err(403,'Недостаточно прав.');
const text=(v,max)=>typeof v==='string'&&v.trim()&&v.trim().length<=max&&!/[\x00-\x1f\x7f]/.test(v)?v.trim():'';
const dayFmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'});
const MAX_MEMBERS=100,MAX_INVITES=120,MAX_SESSIONS=240;
const safeCompany=({id,slug,name,points,enabled,through,expiresAt})=>({id,slug,name,points:[...points],enabled,through,expiresAt});
const safeUser=({id,name,login,role,companyId,point,enabled})=>({id,name,login,role,companyId,point,enabled});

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
 // Single-process pilot. Serialize mutations and write via atomic rename.
 const write=fn=>{
   const promise=queue.then(async()=>{
     const next=structuredClone(state);const result=await fn(next);
     await store.write(name,next);
     state=next;return result;
   });
   queue=promise.catch(()=>{});return promise;
 };
 function resolveActor(s,token,scope){
   if(!tokenPattern.test(token||''))return null;
   if(scope===null)return timingSafeEqual(Buffer.from(sha(token)),Buffer.from(sha(ownerProof)))?owner:null;
   const session=s.sessions.find(x=>x.digest===sha(token)&&x.until>now());
   if(!session)return null;
   const c=findCompany(s,scope);
   if(!allowed(c,now()))return null;
   const u=s.users.find(a=>a.id===session.userId&&a.companyId===c.id);
   return u?.enabled===true?u:null;
 }
 const asOwner=(s,t)=>{const a=resolveActor(s,t,null);if(!a)throw deny();return a};
 const asManager=(s,t,slug)=>{const a=resolveActor(s,t,slug);if(a?.role!=='manager')throw deny();return a};
 function issueSession(s,u){
   s.sessions=s.sessions.filter(x=>x.until>now());
   if(s.sessions.length>=MAX_SESSIONS)throw err(429,'Слишком много активных входов.');
   const t=secret();s.sessions.push({digest:sha(t),userId:u.id,until:now()+12*3600*1000});
   return t;
 }
 return {
  list(t){asOwner(state,t);return state.companies.map(safeCompany)},
  company(slug){const c=findCompany(state,slug);return c?safeCompany(c):null},
  canUse(slug){return allowed(findCompany(state,slug),now())},
  actor(t,slug=null){const a=resolveActor(state,t,slug);return a?safeUser(a):null},
  async login({scope=null,login,password}){
   if(!loginPattern.test(login||'')||!passwordOk(password))throw err(401,'Логин или пароль не подошёл.');
   if(scope===null)throw deny();
   const c=findCompany(state,scope);
   const user=state.users.find(u=>u.companyId===c?.id&&u.login===login);
   if(!await matchPassword(user,password))throw err(401,'Логин или пароль не подошёл.');
   return write(s=>{
    if(!allowed(findCompany(s,scope),now())||!s.users.some(u=>u.id===user.id&&u.enabled&&u.hash===user.hash))throw deny();
    return {token:issueSession(s,user),user:safeUser(user)};
   });
  },
  logout(t){
    if(!tokenPattern.test(t||'')||!state.sessions.some(x=>x.digest===sha(t)))return Promise.resolve();
    return write(s=>{s.sessions=s.sessions.filter(x=>x.digest!==sha(t));});
  },
  setAccess(t,slug,{through,enabled}){
   return write(s=>{
    asOwner(s,t);const c=findCompany(s,slug);if(!c)throw err(404,'Компания не найдена.');
    if(typeof enabled!=='boolean')throw err(400,'Укажи состояние доступа.');
    const wasOpen=allowed(c,now());
    Object.assign(c,throughMoscow(through),{enabled});
    if(!wasOpen||!allowed(c,now())){
     const ids=new Set(s.users.filter(u=>u.companyId===c.id).map(u=>u.id));
     s.sessions=s.sessions.filter(x=>!ids.has(x.userId));
     s.invites=s.invites.filter(x=>x.companyId!==c.id);
    }
    return safeCompany(c);
   });
  },
  invite(t,slug,{role,point=null}){
   return write(s=>{
    const c=findCompany(s,slug);
    const a=role==='manager'?asOwner(s,t):role==='cook'?asManager(s,t,slug):null;
    if(!a||!allowed(c,now()))throw deny();
    if(role==='cook'&&!c.points.includes(point))throw err(400,'Выбери точку этой компании.');
    s.invites=s.invites.filter(x=>x.until>now());
    if(s.invites.filter(x=>x.companyId===c.id).length>=MAX_INVITES)throw err(429,'Слишком много ожидающих приглашений.');
    const code=secret(),until=now()+24*3600*1000;
    s.invites.push({digest:sha(code),by:a.id,companyId:c.id,role,point:role==='cook'?point:null,until});
    return {code,until,company:safeCompany(c),role};
   });
  },
  async redeem(slug,{code,login,name,password}){
   if(!tokenPattern.test(code||'')||!loginPattern.test(login||'')||!text(name,65)||!passwordOk(password))throw err(400,'Проверь приглашение, имя, логин и пароль.');
   const isUsable=(s)=>{
     const c=findCompany(s,slug),index=s.invites.findIndex(i=>i.digest===sha(code)&&i.companyId===c?.id&&i.until>now());
     if(!allowed(c,now())||index<0)throw err(403,'Приглашение истекло или недействительно.');
     const i=s.invites[index];
     if(i.role==='cook'&&(!c.points.includes(i.point)||!s.users.some(u=>u.id===i.by&&u.companyId===c.id&&u.role==='manager'&&u.enabled)))throw deny();
     return {c,index,i};
   };
   isUsable(state);const pass=await credentials(password);
   return write(s=>{
    const {c,index,i}=isUsable(s);
    const accounts=s.users.filter(u=>u.companyId===c.id);
    if(accounts.some(u=>u.login===login))throw err(409,'Этот логин уже есть в компании.');
    if(accounts.length>=MAX_MEMBERS)throw err(429,'Лимит пилота: 100 сотрудников в компании.');
    const u={id:randomUUID(),companyId:c.id,login,name:name.trim(),role:i.role,point:i.point,enabled:true,...pass};
    s.users.push(u);s.invites.splice(index,1);
    return {token:issueSession(s,u),user:safeUser(u)};
   });
  },
  members(t,slug){const a=asManager(state,t,slug);return state.users.filter(u=>u.companyId===a.companyId).map(safeUser)},
  revokeCook(t,slug,id){
   return write(s=>{
    const a=asManager(s,t,slug);
    const u=s.users.find(x=>x.companyId===a.companyId&&x.id===id&&x.role==='cook');
    if(!u)throw err(404,'Повар не найден.');
    u.enabled=false;s.sessions=s.sessions.filter(x=>x.userId!==id);
    return safeUser(u);
   });
  }
 };
}
