// Employee access gate for managed FARUKH PRINT devices.
// A paired kitchen device never bypasses this gate when offline or revoked.
// Only owner-managed local installs (paired before) require staff credentials;
// unpaired personal installations retain their existing offline behavior.
(()=>{
'use strict';
const DEV='farukh-print:device:v1',MANAGED='farukh-print:staff-managed:v1',SESSION='farukh-print:staff-session:v1',POINT_SELECTION='farukh-print:selected-point:v1';
const base='/api/farukh-print/device/staff';
const INSTALL_KEY='farukh-print:staff-install:v1';
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const root=document.querySelector('.app'),head=root?.querySelector('.header');
if(!root||!head)return;
const employeeEntry=window.FARUKH_PRINT_EMPLOYEE_ENTRY===true;
let paired=employeeEntry||localStorage.getItem(MANAGED)==='1',staff=null,busy=false,session='',rechecking=false;
 const allowedPoints=()=>staff?(Array.isArray(staff.points)&&staff.points.length?staff.points:[staff.point].filter(Boolean)):[];
 const selectedPoint=()=>{
  const list=allowedPoints();
  let saved='';try{saved=localStorage.getItem(POINT_SELECTION)||''}catch{}
  return list.includes(saved)?saved:list[0]||'';
 };
// Server permission is prepared while the label is visible, held in RAM
// for <= 12 seconds and consumed exactly once. Never enable offline printing.
let prepared=null,preparing=null,prepareEpoch=0;
function clearPrepared(){prepareEpoch++;prepared=null;preparing=null;}
function grantKey(job){
 const revision=window.FARUKH_PRINT_DEVICE_SYNC?.state()?.revision;
 const product=job?.product;
 if(!Number.isSafeInteger(revision)||revision<0||!product?.id||!Number.isInteger(job.copies)||job.copies<1||job.copies>20)return '';
 return [deviceToken(),session,selectedPoint(),revision,product.id,job.copies].join('|');
}
try{
 session=localStorage.getItem(SESSION)||sessionStorage.getItem(SESSION)||'';
 if(session)localStorage.setItem(SESSION,session);
 sessionStorage.removeItem(SESSION);
}catch{}
const panel=el('section','staff-login');panel.hidden=false;
const top=el('div','staff-login-top');const heading=el('strong','','Доступ сотрудников');const badge=el('span','staff-badge','Вход не выполнен');top.append(heading,badge);
const compactPoint=el('small','copper-active-point');compactPoint.hidden=true;top.append(compactPoint);
const switcher=document.getElementById('copper-enter-owner'),modeBar=switcher?.parentNode;
const serviceSession=document.getElementById('fp-service-session');
const serviceEntry=document.getElementById('fp-service-staff-entry');
const servicePoint=document.getElementById('fp-service-staff-point');
const roleSlot=el('div','copper-active-role');roleSlot.hidden=true;
const info=el('p','fp-entry-help','Введи личный логин и пароль от управляющего.');
const form=el('form','staff-login-form');
const loginLabel=el('label','','Логин сотрудника'),passwordLabel=el('label','','Пароль');
const login=el('input');login.id='fp-staff-login';login.name='username';login.placeholder='Введите логин';login.autocapitalize='none';login.autocomplete='username';login.maxLength=32;login.required=true;
const password=el('input');password.id='fp-staff-password';password.name='password';password.type='password';password.autocomplete='current-password';password.maxLength=180;password.required=true;
loginLabel.htmlFor=login.id;passwordLabel.htmlFor=password.id;
const submit=el('button','','Войти');submit.type='submit';form.append(loginLabel,login,passwordLabel,password,submit);
const sessionText=el('p','staff-session-info','');
 const pointLabel=el('label','staff-point-picker','Выбери точку для печати');
 const pointSelect=el('select','staff-point-select');pointSelect.setAttribute('aria-label','Точка печати');
 pointLabel.append(pointSelect);
 pointSelect.addEventListener('change',()=>{
  if(!allowedPoints().includes(pointSelect.value))return;
  try{localStorage.setItem(POINT_SELECTION,pointSelect.value)}catch{}
  clearPrepared();paint();
 });
const logout=el('button','staff-logout','Выйти');logout.type='button';
const notice=el('p','staff-notice');notice.setAttribute('role','status');
const picker=el('section','fp-role-gate');picker.setAttribute('aria-labelledby','fp-role-title');
const art=(type)=>{const span=el('span','fp-role-art');span.dataset.crystalArt=type;span.setAttribute('aria-hidden','true');return span;};
const hero=el('div','fp-entry-printer');hero.setAttribute('aria-hidden','true');
const title=el('h1','','Кто входит?');title.id='fp-role-title';title.tabIndex=-1;
const roles=el('nav','fp-role-choices');roles.setAttribute('aria-label','Вход в FARUKH PRINT');
const staffRole=el('button','fp-role-choice');staffRole.type='button';
staffRole.setAttribute('aria-label','Сотрудник Суши Бери');
staffRole.append(art('summary'),el('strong','','Сотрудник'),el('small','','Суши Бери'),el('span','','Войти →'));
const ownerRole=el('a','fp-role-choice');ownerRole.href='https://farruhk-ai-mobile.onrender.com/farukh-print/owner/?from='+(location.hostname==='farukh-print-staff-gateway.onrender.com'?'staff-gateway':'staff-app');ownerRole.referrerPolicy='no-referrer';
ownerRole.setAttribute('aria-label','Владелец · Управление FARUKH PRINT');
ownerRole.append(art('backup'),el('strong','','Владелец'),el('small','','Управление FARUKH PRINT'),el('span','','Войти →'));
roles.append(staffRole,ownerRole);
const preview=el('button','fp-entry-catalog','Открыть каталог →');preview.type='button';
picker.append(hero,el('p','fp-entry-kicker','AURORA CRYSTAL · ВЫБОР РОЛИ'),title,el('p','fp-entry-help','Выберите, что нужно открыть'),roles,preview,el('p','fp-entry-muted','Без печати до входа'));
const sign=el('section','fp-entry-form');sign.setAttribute('aria-labelledby','fp-staff-title');
const back=el('button','fp-entry-back','← К выбору роли');back.type='button';
const signTitle=el('h1','','Вход сотрудника Суши Бери');signTitle.id='fp-staff-title';signTitle.tabIndex=-1;
sign.append(back,el('p','fp-entry-kicker','AURORA CRYSTAL · СОТРУДНИК'),signTitle,info,form,notice);
const returnToPicker=el('button','fp-entry-back fp-entry-return','← К выбору входа');returnToPicker.type='button';
let view='pick';
// Reuse the first-paint curtain until the remembered session is checked.
// A temporary network failure must not switch the user into the guest catalogue.
if(paired&&session&&deviceToken())view='boot';
const recovery=el('section','fp-entry-form');recovery.setAttribute('aria-labelledby','fp-restore-title');
const recoveryTitle=el('h1','','Восстановление входа');recoveryTitle.id='fp-restore-title';
const recoveryStatus=el('p','fp-entry-help');recoveryStatus.setAttribute('role','status');
const retry=el('button','fp-entry-catalog','Повторить');retry.type='button';
const browseWithoutPrint=el('button','fp-entry-back','Открыть каталог без печати');browseWithoutPrint.type='button';
const recoveryBack=el('button','fp-entry-back','← К выбору входа');recoveryBack.type='button';
const loginAgain=el('button','fp-entry-back','Войти с логином и паролем');loginAgain.type='button';
recovery.append(recoveryBack,recoveryTitle,recoveryStatus,retry,loginAgain,browseWithoutPrint);
const startupNote=document.getElementById('fp-startup-message');
if(view==='boot'&&startupNote)startupNote.textContent='Восстанавливаем вход…';
if(!paired&&new URLSearchParams(location.search).get('ownerCatalog')==='prep')view='browse';
function changeView(next){
 if(busy||staff)return;
 if(next!=='signin')password.value='';
 view=next;paintEntry();
 if(next==='signin')signTitle.focus();
 else if(next==='pick')title.focus();
 else document.getElementById('home')?.scrollIntoView?.({block:'start'});
}
function paintEntry(){
 const step=staff?'active':view;
 root.dataset.fpEntry=step;
 picker.hidden=step!=='pick';sign.hidden=step!=='signin';returnToPicker.hidden=step!=='browse';
 recovery.hidden=step!=='restore';
 retry.disabled=rechecking;
 if(step==='restore')recoveryStatus.textContent=rechecking?'Проверяем сохранённый вход…':
  (navigator.onLine===false?'Нет интернета. Вход восстановится, когда появится связь.':
   'Сервер пока не ответил. Вход сохранён, повторяем проверку автоматически.');
 form.hidden=step!=='signin';
 info.textContent='Введи личный логин и пароль от управляющего. Каталог загрузится автоматически.';
}
staffRole.onclick=()=>{
 if(paired&&session&&deviceToken()){changeView('restore');void recheck();}
 else changeView('signin');
};
if(serviceEntry)serviceEntry.onclick=()=>{
 if(staff||busy)return;
 document.getElementById('go-home')?.click();
 staffRole.onclick();
};
back.onclick=()=>changeView('pick');returnToPicker.onclick=()=>changeView('pick');
retry.onclick=()=>void recheck();
recoveryBack.onclick=()=>changeView('pick');
loginAgain.onclick=()=>changeView('signin');
browseWithoutPrint.onclick=()=>{document.getElementById('go-home')?.click();changeView('browse');};
preview.onclick=()=>{document.getElementById('go-home')?.click();changeView('browse');};
document.getElementById('fp-service-open')?.addEventListener('click',()=>{if(!staff){password.value='';view='browse';paintEntry();}});
document.getElementById('go-home')?.addEventListener('click',()=>{if(!staff&&view!=='pick')changeView('pick');});
panel.append(top,picker,sign,returnToPicker,recovery,sessionText,pointLabel,logout,roleSlot);
head.after(panel);
function deviceToken(){try{return JSON.parse(localStorage.getItem(DEV)||'null')?.token||''}catch{return ''}}
const tell=(msg,error=false)=>{notice.textContent=msg;notice.dataset.error=error?'yes':'no'};
function paint(){
 paired=employeeEntry||localStorage.getItem(MANAGED)==='1';
 // Browsing is public. Login is required only to print on a paired device.
 panel.hidden=false;
 paintEntry();
 logout.hidden=!paired||!staff;sessionText.hidden=!paired||!staff;pointLabel.hidden=!paired||!staff||allowedPoints().length<2;
 badge.textContent=staff?'● '+staff.name:'○ Просмотр без печати';
 badge.dataset.active=staff?'yes':'no';
 compactPoint.hidden=!staff;roleSlot.hidden=!staff;
 if(staff){
  compactPoint.textContent='Точка: '+selectedPoint();
  if(switcher&&switcher.parentNode!==roleSlot)roleSlot.append(switcher);
  if(serviceSession&&logout.parentNode!==serviceSession)serviceSession.append(logout);
 }else{
  if(modeBar&&switcher.parentNode!==modeBar)modeBar.append(switcher);
  if(logout.parentNode!==panel)roleSlot.before(logout);
 }
 if(staff){const deadline=staff.expiresAt?' · Доступ до '+new Date(staff.expiresAt).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})+' (Москва)':' · Без ограничения срока';
  const selected=selectedPoint();
   pointSelect.replaceChildren(...allowedPoints().map(p=>{const option=el('option','',p);option.value=p;return option}));
   pointSelect.value=selected;
   sessionText.textContent='Точка: '+selected+' · Только печать'+deadline;
  const point=document.getElementById('point-name');
  if(point){point.value=selected;point.readOnly=true;point.title='Точка выбрана из разрешённых в FARUKH AI';}
 }else{
  const point=document.getElementById('point-name');if(point){point.value='';point.readOnly=paired}
 }
 if(serviceEntry){serviceEntry.hidden=!!staff;serviceEntry.disabled=busy;}
 if(servicePoint)servicePoint.textContent=staff?'Точка: '+selectedPoint():'Вход не выполнен';
 submit.disabled=busy;
 // Keep the employee print workspace synchronized after login/logout/expiry.
 window.dispatchEvent(new CustomEvent('farukh-print-staff-changed',{detail:{
  managed:paired,
  staff:staff?{name:staff.name,point:selectedPoint(),points:allowedPoints(),login:staff.login}:null
 }}));
}
async function call(path,opts={}){
 const device=deviceToken();
 if(!device)throw Error('Устройство отключено от управляющего центра. Обратись к владельцу.');
 const headers={'Content-Type':'application/json','X-Farukh-Print-Device':device};
 if(session)headers['X-Farukh-Print-Staff']=session;
 const r=await fetch(base+path,{credentials:'same-origin',cache:'no-store',...opts,headers});
 const data=await r.json().catch(()=>({}));
 if(!r.ok)throw Object.assign(Error(data.error||'Не удалось проверить доступ.'),{status:r.status,apiError:data.ok===false&&typeof data.error==='string'});
 return data;
}
const RESTORE_TIMEOUT_MS=12_000;
async function recheck(){
 if(!paired||!session||rechecking||busy||!['boot','restore'].includes(view))return;
 rechecking=true;paintEntry();
 const checkedSession=session,checkedDevice=deviceToken();
 const controller=typeof AbortController==='function'?new AbortController():null;
 let timer;
 try{
  if(!checkedDevice){view='signin';return;}
  if(navigator.onLine===false)throw Error('Нет интернета.');
  const timeout=new Promise((_,reject)=>{
   timer=setTimeout(()=>{
    reject(Error('Сервер не ответил вовремя.'));
    controller?.abort();
   },RESTORE_TIMEOUT_MS);
  });
  const result=await Promise.race([call('/session',controller?{signal:controller.signal}:{}),timeout]);
  if(session!==checkedSession||deviceToken()!==checkedDevice)return;
  if(result?.ok!==true||!result.staff?.name||!result.staff?.login)throw Error('Сервер не подтвердил сохранённый вход.');
  if(!['boot','restore'].includes(view))return;
  view='browse';staff=result.staff;
  tell('Можно печатать утверждённые этикетки на разрешённых точках.');void flushResults();
 }catch(e){
  if(session!==checkedSession||deviceToken()!==checkedDevice)return;
  if(!['boot','restore'].includes(view))return;
  staff=null;clearPrepared();
  if(e.apiError&&(e.status===401||e.status===403)){
   session='';try{localStorage.removeItem(SESSION);sessionStorage.removeItem(SESSION)}catch{}
   view='signin';tell('Требуется вход сотрудника: '+e.message,true);
  }else{
   const firstFailure=view==='boot';
   view='restore';
   if(firstFailure&&navigator.onLine!==false)setTimeout(()=>void recheck(),1200);
   tell('Сохранённый вход проверится автоматически после восстановления связи. '+e.message,true);
  }
 }finally{clearTimeout(timer);rechecking=false;paint();}
}
function staffInstallKey(){
 const existing=localStorage.getItem(INSTALL_KEY);
 if(/^[A-Za-z0-9_-]{43}$/.test(existing||''))return existing;
 const bytes=crypto.getRandomValues(new Uint8Array(32));
 const key=btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 localStorage.setItem(INSTALL_KEY,key);
 return key;
}
async function enroll(name,password){
 const installKey=staffInstallKey();
 const response=await fetch(base+'/enroll',{
  method:'POST',credentials:'same-origin',cache:'no-store',
  headers:{'Content-Type':'application/json'},
  body:JSON.stringify({login:name,password,installKey,name:navigator.userAgent.includes('Android')?'Android':'FARUKH PRINT'})
 });
 const result=await response.json().catch(()=>({}));
 if(!response.ok)throw Object.assign(Error(result.error||'Не удалось подключить устройство.'),{status:response.status});
 if(!result.ok||!/^[A-Za-z0-9_-]{43}$/.test(result.deviceToken||'')||!/^[A-Za-z0-9_-]{43}$/.test(result.session||'')||!result.staff)
  throw Error('Сервер не подтвердил подключение.');
 if(!window.FARUKH_PRINT_DEVICE_SYNC?.attachStaffDevice)throw Error('Обнови приложение и повтори вход.');
 window.FARUKH_PRINT_DEVICE_SYNC.attachStaffDevice(result.deviceToken,result.device?.name);
 return result;
}
async function signin(e){
 clearPrepared();
 e.preventDefault();if(busy)return;
 busy=true;submit.disabled=true;
 try{
  const name=login.value.trim().toLowerCase();
  const data=deviceToken()?await call('/login',{method:'POST',body:JSON.stringify({login:name,password:password.value})}):await enroll(name,password.value);
  session=data.session;try{localStorage.setItem(SESSION,session);sessionStorage.removeItem(SESSION)}catch{}
  staff=data.staff;login.value='';password.value='';
  tell('Вход выполнен. Каталог обновляется в фоне.');void flushResults();
 }catch(e){if(e.status===401||e.status===403)password.value='';tell(e.message,true)}
 finally{busy=false;paint()}
}
async function signout(){
 clearPrepared();
 try{if(session&&deviceToken())await call('/logout',{method:'POST',body:'{}'})}catch{}
 session='';staff=null;view='pick';try{localStorage.removeItem(SESSION);sessionStorage.removeItem(SESSION)}catch{}
 tell('Выход выполнен. Для печати войди под своим логином.');paint();
}
form.addEventListener('submit',signin);logout.onclick=signout;
const RESULT_QUEUE='farukh-print:result-queue:v1';
const pendingResults=()=>{
 try{const list=JSON.parse(localStorage.getItem(RESULT_QUEUE)||'[]');return Array.isArray(list)?list.slice(-40):[]}
 catch{return []}
};
async function flushResults(){
 if(!staff||!session)return;
 const list=pendingResults(),rest=[];
 for(const entry of list){
  try{await call('/print-result',{method:'POST',body:JSON.stringify(entry)})}
  catch(e){if(![400,403,404].includes(e.status))rest.push(entry)}
 }
 try{localStorage.setItem(RESULT_QUEUE,JSON.stringify(rest))}catch{}
}
const API={
 setPaired(value){
  clearPrepared();
  // Previewing the employee URL must not permanently lock a personal owner
  // browser. Actual device pairing persists managed mode in print-sync.js.
  if(value&&!employeeEntry)localStorage.setItem(MANAGED,'1');
  const prior=paired;paired=employeeEntry||localStorage.getItem(MANAGED)==='1';
  paint();
  if(paired&&!prior)void recheck();
 },
 loggedIn:()=>!!staff,
 clearPrepared,
 async prepare(job){
  if(!staff||!session||localStorage.getItem(MANAGED)!=='1')return false;
  const key=grantKey(job);
  if(!key)return false;
  // Refresh before the 12-second grant expires while a roll stays open.
  if(prepared?.key===key&&Date.now()<prepared.expiresAt-4000)return true;
  if(preparing?.key===key)return preparing.promise;
  const epoch=++prepareEpoch;
  // While renewing the grant, keep the previous STILL-VALID grant usable
  // so a tap during the network request does not fall back to slow I/O.
  if(!prepared||prepared.key!==key||Date.now()>=prepared.expiresAt)prepared=null;
  // No event is logged during preview; print button logs one real request.
  const promise=(async()=>{
   try{
    const response=await call('/preflight',{method:'POST',body:JSON.stringify({
     productId:job.product.id,copies:job.copies,point:selectedPoint(),
     printedAt:new Date(job.dateValue).toISOString(),
     catalogRevision:window.FARUKH_PRINT_DEVICE_SYNC.state().revision
    })});
    if(epoch!==prepareEpoch||!response.fastTicket)return false;
    prepared={key,ticket:response.fastTicket,
     // Phone clocks can differ from server time; server still enforces the
     // absolute 12-second expiry. Use local remaining time conservatively.
     expiresAt:Date.now()+Math.min(12_000,Number(response.expiresInMs)||0)-1500};
    return true;
   }catch{return false;} // The print action still performs normal live checks.
   finally{if(preparing?.epoch===epoch)preparing=null;}
  })();
  preparing={key,epoch,promise};
  return promise;
 },
 login:()=>staff?.login||'',
 point:()=>selectedPoint(),
 async reportPrint(eventId,result,details=''){
  if(!eventId||!['sent','failed','system'].includes(result))return;
  const entry={eventId,result,details:String(details).slice(0,160)};
  try{await call('/print-result',{method:'POST',body:JSON.stringify(entry)});}
  catch(e){
   if(![400,403,404].includes(e.status)){
    const records=pendingResults();records.push(entry);
    try{localStorage.setItem(RESULT_QUEUE,JSON.stringify(records.slice(-40)))}catch{}
   }
  }
 },
 async authorizeCustom(job){
  if(localStorage.getItem(MANAGED)!=='1')throw Error('Для печати подключи устройство к FARUKH AI.');
  if(!staff||!session||!paired)throw Error('Войди под логином сотрудника и подключи устройство.');
  var point=selectedPoint();
  if(!point)throw Error('Точка сотрудника не выбрана.');
  var result=await call('/authorize-custom-print',{
    method:'POST',body:JSON.stringify({
      id:job.id,name:String(job.name||'').trim(),format:job.format,copies:job.copies,point
    })
  });
  return result;
 },
 async authorize(job){
  if(localStorage.getItem(MANAGED)!=='1')return {ok:true,unmanaged:true};
  if(!staff||!session)throw Error('Сначала войди как сотрудник на панели «Доступ сотрудников» вверху страницы.');
  const product=job.product;
  if(!product?.id)throw Error('Выбери товар для печати.');
  try{
   const revision=window.FARUKH_PRINT_DEVICE_SYNC?.state().revision;
   if(!Number.isSafeInteger(revision)||revision<0)throw Error('Каталог ещё не загружен из FARUKH AI. Нажми «Обновить товары» и повтори.');
   const key=grantKey(job);
   // If the cook tapped immediately after selecting the roll, reuse the
   // already-in-flight preview check rather than launching duplicate cloud reads.
   if(key&&preparing?.key===key&&!prepared){
    await Promise.race([preparing.promise,new Promise(resolve=>setTimeout(resolve,4500))]);
   }
   const fastTicket=prepared?.key===key&&Date.now()<prepared.expiresAt?prepared.ticket:null;
   clearPrepared(); // Never reuse after an attempted print.
   const result=await call('/authorize-print',{
    method:'POST',body:JSON.stringify({
     productId:product.id,copies:job.copies,point:selectedPoint(),
     printedAt:new Date(job.dateValue).toISOString(),catalogRevision:revision,
     ...(fastTicket?{fastTicket}:{})
    })
   });
   return result;
  }catch(e){
   if(e.status===401||(e.status===403&&/Доступ устройства отключён|Устройство не подключено|Срок доступа.*истёк|Доступ сотрудника отключён/.test(e.message))){
    staff=null;session='';try{localStorage.removeItem(SESSION);sessionStorage.removeItem(SESSION)}catch{}
    tell('Доступ к печати закрыт: '+e.message,true);paint();
   }
   throw e;
  }
 }
};
window.FARUKH_PRINT_STAFF_API=API;
paint();if(paired)void recheck();
window.addEventListener('online',()=>{if(paired&&!staff)void recheck()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&paired&&!staff)void recheck()});
setInterval(()=>{if(document.visibilityState!=='hidden'){if(paired&&session&&!staff)void recheck();void flushResults()}},30_000);
})();
