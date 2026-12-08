// FARUKH PRINT — paired Android / browser clients.
// Read-only cloud catalog: only FARUKH AI owner's panel can publish updates.
(()=>{'use strict';
const BASE='/api/farukh-print', TOKEN_KEY='farukh-print:device:v1', STAFF_MANAGED='farukh-print:staff-managed:v1';
const root=document.getElementById('fp-service-cards')||document.getElementById('home');
const overview=document.getElementById('fp-visual-catalog'),overviewAction=document.getElementById('fp-visual-catalog-action');
if(!root||!window.FARUKH_PRINT_SYNC_API)return;
const box=document.createElement('section');box.className='print-sync';
const top=document.createElement('div');top.className='print-sync-head';
const headline=document.createElement('strong');headline.textContent='Связь с управляющим центром';
const badge=document.createElement('span');badge.className='print-sync-badge';badge.textContent='Проверка…';
top.append(headline,badge);
const hint=document.createElement('p');hint.textContent='Товары и фотографии обновляются из FARUKH AI. Подключённые сотрудники печатают только после онлайн-проверки прав и актуальности каталога.';
const reserve=document.createElement('details');reserve.className='fp-reserve-connection';reserve.hidden=true;
const reserveTitle=document.createElement('summary');reserveTitle.textContent='Резервное подключение по коду';
const reserveHint=document.createElement('p');reserveHint.textContent='Обычный вход Суши Бери не требует кода. Используй этот способ только по указанию владельца.';
const form=document.createElement('form');form.className='print-sync-form';reserve.append(reserveTitle,reserveHint,form);
const code=document.createElement('input');code.type='text';code.autocomplete='one-time-code';code.placeholder='12-значный код из FARUKH AI';code.maxLength=16;code.setAttribute('aria-label','Код подключения устройства');
const name=document.createElement('input');name.type='text';name.placeholder='Название устройства (например, Планшет Плазма)';name.maxLength=60;name.value='FARUKH PRINT · '+(navigator.userAgent.includes('Android')?'Android':'Браузер');name.setAttribute('aria-label','Название устройства');
const link=document.createElement('button');link.type='submit';link.textContent='Подключить к центру';
form.append(code,name,link);
const controls=document.createElement('div');controls.className='print-sync-buttons';
const update=document.createElement('button');update.type='button';update.textContent='↻ Обновить базу';
const forget=document.createElement('button');forget.type='button';forget.textContent='Отключить это устройство';forget.className='print-sync-danger';
controls.append(forget);if(overviewAction){update.hidden=true;overviewAction.append(update)}else controls.prepend(update);
const message=document.createElement('p');message.className='print-sync-message';message.setAttribute('role','status');
box.append(top,hint,reserve,controls,message);
const homeFoot=root.querySelector('.app-foot');if(homeFoot)homeFoot.before(box);else root.append(box);
let stored=null,connected=false,cloudRev=-1,busy=false,poll=null,consentDeferred=false,connectionHealthy=false;
function paintOverview(text,tone='neutral'){
 if(overview){overview.textContent=text;overview.dataset.tone=tone;}
}

try{const raw=localStorage.getItem(TOKEN_KEY);if(raw)stored=JSON.parse(raw)}catch{}
function note(str,error=false){
 connectionHealthy=!error;message.textContent=str;message.dataset.error=error?'yes':'no';
 window.dispatchEvent(new CustomEvent('farukh-print-sync-status',{detail:{
  state:error?'error':'ready',message:str,revision:cloudRev,connected,
  count:window.FARUKH_PRINT_SYNC_API.get().length
 }}));
}
function paint(){
 controls.hidden=!stored?.token;
 reserve.hidden=!!stored?.token;
 if(reserve.hidden)reserve.open=false; // re-pairing does not unlock employee print gate
 link.disabled=busy;update.disabled=busy;
 badge.textContent=connected?(connectionHealthy?'● Подключено':'○ Связь не подтверждена'):localStorage.getItem(STAFF_MANAGED)==='1'?'● Нужна повторная привязка':'○ Не подключено';
 badge.dataset.connected=connected&&connectionHealthy?'yes':'no';
 if(overviewAction){overviewAction.hidden=!connected;update.hidden=!connected;}
 paintOverview(busy?'Обновление…':badge.textContent.replace(/^[●○] /,''),busy?'pending':connected?(connectionHealthy?'ok':'warn'):'neutral');
 const protectedDevice=connected||localStorage.getItem(STAFF_MANAGED)==='1';
 window.FARUKH_PRINT_SYNC_API.setPaired(protectedDevice);
 window.FARUKH_PRINT_STAFF_API?.setPaired(protectedDevice);
}
async function call(path,opts={}){
 const headers={'Content-Type':'application/json',...opts.headers};
 if(stored?.token)headers['X-Farukh-Print-Device']=stored.token;
 if(stored?.autoStaff){
   const credential=localStorage.getItem('farukh-print:staff-session:v1')||sessionStorage.getItem('farukh-print:staff-session:v1');
   if(credential)headers['X-Farukh-Print-Staff']=credential;
 }
 const res=await fetch(BASE+path,{...opts,headers,cache:'no-store'});
 if(res.status===304)return {notModified:true};
 const data=await res.json().catch(()=>({}));
 if(!res.ok)throw Object.assign(Error(data.error||'Сервер временно недоступен.'),{status:res.status});
 return data;
}
// Detect local drift before trusting the server's authenticated 304.
// This is a local integrity marker, NOT an authorization credential.
function catalogFingerprint(items){
 const source=JSON.stringify(items);
 let hash=2166136261;
 for(let i=0;i<source.length;i++){hash^=source.charCodeAt(i);hash=Math.imul(hash,16777619)}
 return source.length+':'+(hash>>>0).toString(16);
}
async function sync(first=false){
 if(!stored?.token||busy||(consentDeferred&&!first)||
    (stored.autoStaff&&window.FARUKH_PRINT_STAFF_API?.loggedIn?.()!==true))return;
 const requestToken=stored.token;
 busy=true;paint();
 try{
   let current=window.FARUKH_PRINT_SYNC_API.get();
   const localFingerprint=catalogFingerprint(current);
   if(cloudRev<0&&Number.isSafeInteger(stored.syncedRevision)&&stored.catalogFingerprint===localFingerprint){
     cloudRev=stored.syncedRevision;
   }
   // Fresh employees get label data first; the bulky artwork travels in a
   // separate request after the catalog is visible. Legacy pairing is unchanged.
   if(stored.autoStaff&&(first||cloudRev<0)&&!Number.isSafeInteger(stored.syncedRevision)){
     const compact=await call('/device/catalog?view=compact');
     if(stored?.token!==requestToken||window.FARUKH_PRINT_STAFF_API?.loggedIn?.()!==true)return;
     window.FARUKH_PRINT_SYNC_API.replace(compact.products);
     cloudRev=compact.revision;connected=true;
     note('Каталог открыт. Фотографии загружаются…');paint();
     current=window.FARUKH_PRINT_SYNC_API.get();
   }
   const currentRevision=cloudRev>=0&&!first&&Number.isSafeInteger(stored.syncedRevision)&&stored.syncedRevision===cloudRev
    &&typeof stored.catalogFingerprint==='string'&&stored.catalogFingerprint===localFingerprint;
   const state=await call('/device/catalog',currentRevision?{headers:{'If-None-Match':'"farukh-print-r'+cloudRev+'"'}}:{});
   if(stored?.token!==requestToken||(stored.autoStaff&&window.FARUKH_PRINT_STAFF_API?.loggedIn?.()!==true))return;
   if(state.notModified){
     connected=true;
     note('✓ Синхронизировано · версия '+cloudRev+' · проверено '+new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})+'.');
     return;
   }
   const requiresConsent=!Number.isInteger(stored.syncedRevision);
   if(!stored.autoStaff&&(first||requiresConsent)&&current.length&&requiresConsent){
     const should=confirm('Подключиться к облачной базе из '+state.products.length+' товаров? Это заменит локальные '+current.length+' позиций на устройстве. Перед подключением рекомендуем сохранить локальную JSON-копию в «Управлении этикетками».');
     if(!should){connected=true;consentDeferred=true;note('Код принят, но загрузка ещё не подтверждена. Сохрани JSON-копию через «Управление этикетками», затем нажми «Обновить базу».',true);return}
   }
   // A connected device can lose localStorage (or another tab can change
   // it) while keeping the same revision in RAM. Repair against the current
   // authenticated catalog instead of silently using stale food labels.
   const localMatches=JSON.stringify(current)===JSON.stringify(state.products);
   if(first||state.revision!==cloudRev||!localMatches){
     window.FARUKH_PRINT_SYNC_API.replace(state.products);
     cloudRev=state.revision;
   }
   consentDeferred=false;
   stored.syncedRevision=state.revision;
   stored.catalogFingerprint=catalogFingerprint(window.FARUKH_PRINT_SYNC_API.get());
   localStorage.setItem(TOKEN_KEY,JSON.stringify(stored));
   connected=true;
   note('✓ Синхронизировано: '+state.products.length+' этикеток · версия '+state.revision+'. Обновления поступают автоматически.');
 }catch(e){
   if(stored?.token!==requestToken)return;
   if((e.status===401||e.status===403)&&stored?.autoStaff&&!/Доступ устройства отключён владельцем/.test(e.message)){
     connected=false;note('Для обновления каталога и печати нужен действующий вход сотрудника. '+e.message,true);
   }
   else if(e.status===401||e.status===403){
     connected=false;clearInterval(poll);poll=null;stored=null;localStorage.removeItem(TOKEN_KEY);
     note('Владелец отключил доступ устройства. Локальные этикетки сохранены, но печать сотрудникам заблокирована.',true);
     window.FARUKH_PRINT_STAFF_API?.setPaired(true);
   }
   else{connected=false;note('Нет соединения: '+e.message+'. Каталог доступен для просмотра, но печать сотрудников требует связи.',true);}
 }finally{busy=false;paint()}
}
async function connect(event){
 event.preventDefault();
 if(busy)return;
 const key=code.value.replace(/[\s-]/g,'').toUpperCase();
 if(!/^[A-HJ-NP-Z2-9]{12}$/.test(key)){note('Введи 12 символов кода из управляющего центра FARUKH AI.',true);return}
 busy=true;paint();
 try{
   const data=await call('/device/pair',{method:'POST',body:JSON.stringify({code:key,name:name.value.trim()})});
   stored={token:data.token,name:data.device.name};
   localStorage.setItem(TOKEN_KEY,JSON.stringify(stored));
   localStorage.setItem(STAFF_MANAGED,'1'); // paired kitchen is always staff-protected
   window.FARUKH_PRINT_STAFF_API?.setPaired(true);
   code.value='';connected=true;note('Устройство подключено. Загружаю каталог…');
 }catch(e){note('Подключение не выполнено: '+e.message,true);busy=false;paint();return}
 busy=false;await sync(true);if(stored?.token&&!poll)poll=setInterval(()=>{if(document.visibilityState!=='hidden')void sync()},60_000);
}
function disconnect(){
 if(!confirm('Отключить синхронизацию на этом устройстве? Сохранённые здесь этикетки останутся.'))return;
 stored=null;cloudRev=-1;connected=false;localStorage.removeItem(TOKEN_KEY);
 // Never unlock a centrally-managed kitchen device by clicking Disconnect.
 // Re-enrollment or owner-controlled data reset is needed to change roles.
 window.FARUKH_PRINT_STAFF_API?.setPaired(true);
 if(poll){clearInterval(poll);poll=null}
 note('Синхронизация отключена. Режим сотрудников и ограничение печати остаются включены; для работы обратись к владельцу FARUKH AI.');
 paint();
}
function startPoll(){
 if(stored?.token&&!poll)poll=setInterval(()=>{if(document.visibilityState!=='hidden')void sync()},60_000);
}
let staffWasActive=false;
window.addEventListener('farukh-print-staff-changed',e=>{
 const active=!!e.detail?.staff,changed=staffWasActive!==active;
 staffWasActive=active;
 if(!stored?.autoStaff||!changed)return;
 if(active){void sync(!Number.isSafeInteger(stored.syncedRevision));startPoll();}
 else{connected=false;note('Каталог можно смотреть; для обновления и печати войди снова.',true);}
});
window.FARUKH_PRINT_DEVICE_SYNC={
 attachStaffDevice(token,name){
   const device={token,name:name||'FARUKH PRINT',autoStaff:true};
   localStorage.setItem(TOKEN_KEY,JSON.stringify(device));
   localStorage.setItem(STAFF_MANAGED,'1');
   stored=device;connected=false;cloudRev=-1;consentDeferred=false;
   window.FARUKH_PRINT_SYNC_API.setPaired(true);
 },
 refresh:()=>sync(cloudRev<0),
 state:()=>({connected:connected&&connectionHealthy&&cloudRev>=0,revision:cloudRev,managed:localStorage.getItem(STAFF_MANAGED)==='1'})
};
form.addEventListener('submit',connect);
update.onclick=()=>sync(cloudRev<0);
forget.onclick=disconnect;
void (async()=>{
 try{
   const info=await call('/sync/status');
   if(!info.enabled){
     reserve.hidden=true;controls.hidden=true;badge.textContent='Не настроено';paintOverview('Не настроено');
     note('Онлайн-связь пока не включена владельцем. Каталог доступен для просмотра. Печать требует привязки устройства и входа сотрудника.');
     return;
   }
   if(stored?.token)localStorage.setItem(STAFF_MANAGED,'1');
   paint();
   if(stored?.token)await sync(!Number.isInteger(stored.syncedRevision));
   startPoll();
 }catch(e){paintOverview('Связь недоступна','warn');note('Проверка облака недоступна. Для печати сотрудника необходимо подключение.',true)}
})();
window.addEventListener('offline',()=>{
 if(!stored?.token)return;
 connected=false;note('Нет интернета. Сохранённый каталог можно смотреть, печать недоступна.',true);paint();
});
window.addEventListener('online',()=>{if(stored?.token)void sync();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&stored?.token)void sync()});
})();