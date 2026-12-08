import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {openCompanyPilot} from './company-access.mjs';
import {createPilotCatalog} from './company-catalog.mjs';

export const COMPANY_WEB='/farukh-print/companies/';
export const COMPANY_API='/api/farukh-print-companies';
const COOKIE='__Secure-farukh_print_company_pilot';
const TEST_SLUG='test-dostavka';
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const DENY='Доступ закрыт. Войди в нужный кабинет или обратись к владельцу.';
const fail=(code,message)=>Object.assign(new Error(message),{code});
const sessionCookie=req=>String(req.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';
const cookie=(res,value,age)=>res.append('Set-Cookie',COOKIE+'='+value+'; Path='+COMPANY_API+'/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age);
const shield=res=>res.set({'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff'});
const htmlShield=res=>shield(res).set({
 'X-Frame-Options':'DENY','Referrer-Policy':'no-referrer',
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'"
});
// Keep archived data untouched. Old links return to the two-role Print entry;
// archived sessions cannot read or write through the retired API.
export function installRetiredPrintCompanies(app){
 app.get(['/farukh-print/companies',COMPANY_WEB],(_req,res)=>shield(res).redirect(302,'/farukh-print/'));
 app.use('/farukh-print/companies',(_req,res)=>shield(res).sendStatus(410));
 app.use(COMPANY_API,(_req,res)=>shield(res).status(410).json({error:'Вход для других компаний отключён. Открой FARUKH PRINT.'}));
}

export function installPrintCompanies(app,{store,printOwner,authEnabled,clock=()=>Date.now(),
 origin='https://farruhk-ai-mobile.onrender.com',durable=store?.storage==='yandex'||process.env.FARUKH_PRINT_PERSISTENT_STORAGE==='true'}){
 const enabled=!!(authEnabled&&durable&&store&&printOwner?.verifyForPrint);
 const ownerProof=randomBytes(32).toString('base64url');
 // Store names are dedicated to this pilot. Do not mount the worker or TTK storage APIs here.
 let ready;
 const get=()=>ready||(ready=openCompanyPilot({store,ownerProof,clock}).then(access=>({
  access,catalog:createPilotCatalog({store,access,time:clock})
 })).catch(e=>{ready=null;throw e;}));
 const attempts=new Map();
 function rate(req,kind,max,windowMs){
   const now=Date.now();for(const [key,value] of attempts)if(value.until<=now)attempts.delete(key);
   const id=kind+'|'+(req.ip||'unknown');
   const prev=attempts.get(id);
   if((prev?.count||0)>=max||(!prev&&attempts.size>=1800))throw fail(429,'Слишком много попыток. Попробуй чуть позже.');
   attempts.set(id,{count:(prev?.count||0)+1,until:prev?.until||now+windowMs});
 }
 const isOwner=req=>printOwner.verifyForPrint(req);
 const scopeOf=req=>{
   const scope=req.query.scope||null;
   if(scope!==null&&scope!==TEST_SLUG)throw fail(403,DENY);
   return scope;
 };
 const packet=(label,company,actor)=>({label:{name:label.name,format:label.format},company:company.name,point:actor.point,sample:true});
 app.get(['/farukh-print/companies',COMPANY_WEB],async(req,res,next)=>{
  htmlShield(res);
  if(!enabled)return res.status(503).type('text').send('Тестовая доставка пока недоступна. Рабочий FARUKH PRINT можно открыть как обычно.');
  try{res.type('html').send(await readFile(new URL('../views/print-companies.html',import.meta.url),'utf8'));}catch(e){next(e)}
 });
 app.use(COMPANY_API,async(req,res)=>{
  shield(res);
  try{
   if(!enabled)throw fail(503,'Тестовое хранилище недоступно.');
   const method=req.method,path=req.path;
   if(method!=='GET'){
    if(method!=='POST'||req.get('origin')!==origin)throw fail(403,DENY);
    if(!req.is('application/json'))throw fail(415,'Нужен JSON.');
    if(!req.body||typeof req.body!=='object'||Array.isArray(req.body)||Buffer.byteLength(JSON.stringify(req.body))>10000)throw fail(400,'Проверь данные формы.');
   }
   const data=req.body||{},old=sessionCookie(req);
   // Owner makes an explicit choice of that role; a staff session never acquires owner rights by coexisting with that cookie.
   const owner=()=>{if(!isOwner(req))throw fail(403,'Войди через рабочий кабинет владельца FARUKH PRINT.');return ownerProof;};
   const isSession=path==='/session'&&method==='GET';
   if((path==='/enter-owner'||path==='/companies')&&!(method==='POST'&&path==='/enter-owner'||method==='GET'&&path==='/companies'))throw fail(404,'Команда не найдена.');
   if((isSession&&!scopeOf(req))||path==='/enter-owner'||path==='/companies')owner();
   if(path==='/redeem')throw fail(410,'Вход по приглашению заменён. Попроси выдать логин и временный пароль.');
   if(path==='/login'||path==='/change-password'){
    if(method!=='POST'||(data.scope!==undefined&&data.scope!==TEST_SLUG))throw fail(403,DENY);
    rate(req,path,18,60_000);
   }
   if(path==='/auth-state'&&method==='GET')return res.json({owner:isOwner(req)});
   const {access,catalog}=await get();
   let out;
   if(isSession){
    const scope=scopeOf(req);
    if(scope)await access.prepareSession(old);
    const user=access.sessionUser(scope?old:owner(),scope);
    if(!user)throw fail(403,DENY);
    out={user,company:scope?access.company(scope):null};
   }else if(path==='/enter-owner'&&method==='POST'){
    const user=access.actor(owner());out={user,company:null};
   }else if(path==='/login'&&method==='POST'){
    const {token,user,maxAge}=await access.login({scope:TEST_SLUG,login:data.login,password:data.password,replaceToken:old});
    cookie(res,token,maxAge);out={user,company:access.company(TEST_SLUG)};
   }else if(path==='/change-password'&&method==='POST'){
    await access.prepareSession(old);
    const {token,user,maxAge}=await access.changePassword(old,TEST_SLUG,data);
    cookie(res,token,maxAge);out={user,company:access.company(TEST_SLUG)};
   }else if(path==='/logout'&&method==='POST'){
    await access.logout(old);cookie(res,'',0);out={ok:true};
   }else if(path==='/companies'&&method==='GET'){
    out={companies:access.list(owner()).map(c=>({...c,active:access.canUse(c.slug)}))};
   }else{
    const teamMatch=/^\/companies\/([a-z0-9][a-z0-9-]{0,79})\/project-team$/.exec(path);
    if(teamMatch&&method==='GET')return res.json(access.projectTeam(owner(),teamMatch[1]));
    const match=/^\/companies\/test-dostavka\/(access|managers|create-manager|edit-manager|state-manager|reset-manager|create-cook|reset-cook|members|revoke|labels|approve|preview|test-print)$/.exec(path);
    if(!match)throw fail(404,'Команда не найдена.');
    const [,action]=match,slug=TEST_SLUG;
    if(['create-cook','reset-cook','members','revoke','labels','approve','preview','test-print'].includes(action))
     await access.prepareSession(old);
    if(action==='access'&&method==='POST')out={company:await access.setAccess(owner(),slug,data)};
    else if(action==='managers'&&method==='GET')out={members:access.managerAccounts(owner(),slug)};
    else if(action==='create-manager'&&method==='POST')out={user:await access.createAccount(owner(),slug,'manager',data)};
    else if(action==='edit-manager'&&method==='POST')out={user:await access.editManager(owner(),slug,data)};
    else if(action==='state-manager'&&method==='POST')out={user:await access.setManagerState(owner(),slug,data)};
    else if(action==='reset-manager'&&method==='POST')out={user:await access.resetAccount(owner(),slug,'manager',data)};
    else if(action==='create-cook'&&method==='POST')out={user:await access.createAccount(old,slug,'cook',data)};
    else if(action==='reset-cook'&&method==='POST')out={user:await access.resetAccount(old,slug,'cook',data)};
    else if(action==='members'&&method==='GET')out={members:access.members(old,slug)};
    else if(action==='revoke'&&method==='POST')out=await access.revokeCook(old,slug,data.id);
    else if(action==='labels'&&method==='GET')out=await catalog.list(old,slug);
    else if(action==='labels'&&method==='POST')out=await catalog.save(old,slug,data);
    else if(action==='approve'&&method==='POST')out=await catalog.approve(old,slug,data);
    else if((action==='preview'||action==='test-print')&&method==='POST'){
     const actor=access.actor(old,slug);
     if(actor?.role!=='cook')throw fail(403,DENY);
     if(!UUID.test(data.id||'')||!Number.isSafeInteger(data.revision))throw fail(400,'Выбери этикетку из каталога.');
     if(action==='test-print'){
      if(data.confirmed!==true)throw fail(400,'Подтверди одну пробную этикетку.');
      rate(req,'sample-print',12,60_000);
     }
     const label=await catalog.approvedLabel(old,slug,data.id,data.revision);
     out=packet(label,access.company(slug),actor);
    }else throw fail(404,'Команда не найдена.');
   }
   return res.json(out);
  }catch(e){
   const status=Number.isInteger(e.code)&&e.code>=400&&e.code<500?e.code:503;
   if(status===503){
    const phase=req.path==='/login'?'login':req.path==='/session'?'session':'other';
    const upstream=Number.isInteger(e?.status)&&e.status>=400&&e.status<600?e.status:0;
    const kind=e?.name==='TimeoutError'||e?.name==='AbortError'?'timeout':e?.name==='SyntaxError'?'invalid-json':upstream?'upstream':'unknown';
    // Log only coarse diagnostics. Never log credentials or the registry.
    console.warn('[fp-company-storage] phase='+phase+' kind='+kind+' upstream='+upstream);
   }
   return res.status(status).json({error:status===503?'Хранилище тестовой доставки недоступно. Рабочая печать не затронута.':e.message});
  }
 });
}
