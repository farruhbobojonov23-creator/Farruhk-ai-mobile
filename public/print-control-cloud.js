import {confirmGlass,promptGlass} from './print-glass-popups.js?v=1';
// FARUKH AI's owner-only remote catalog publishing and device administration.
// Protected /api/farukh-print/admin/* requires the existing owner login cookie.
// Publishing to cloud is opt-in, guarded by optimistic revision comparison.
const KEY='farukh-print:catalog:v1', AGREED='farukh-print:owner-cloud-agreed:v1';
const remote='/api/farukh-print';
// Backward-compatible recovery for photos selected before photoStyle existed.
// Only mark photographs changed versus the exact authenticated cloud baseline;
// older built-in illustrations remain in the approved 3D presentation.
const carryOwnerPhotos=(local,remoteProducts)=>{
 const ids=new Map(remoteProducts.map(p=>[p.id,p]));
 const keys=new Map(remoteProducts.map(p=>[p.kind+'|'+p.name.toLocaleLowerCase('ru'),p]));
 return local.map(p=>{
   if(p.kind!=='prep'||p.photoStyle==='manual'||p.photoStyle==='3d')return p;
   const old=ids.get(p.id)||keys.get(p.kind+'|'+p.name.toLocaleLowerCase('ru'));
   if((old&&String(p.photo||'')!==String(old.photo||''))||(!old&&p.photo))
     return {...p,photoStyle:p.photo?'manual':'3d'};
   return p;
 });
};
const el=(tag,cl,text)=>{const e=document.createElement(tag);if(cl)e.className=cl;if(text!==undefined)e.textContent=text;return e};
const btn=(label,handler,cls='pcloud-btn')=>{const b=el('button',cls,label);b.type='button';b.onclick=handler;return b};
const read=()=>{try{const data=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(data)?data:[]}catch{throw Error('Локальная база повреждена. Восстанови резервную копию.')}}
// Store compact agreement only after owner-approved publication/download.
// Without this, server-side validation normalizes optional fields and a page
// reload incorrectly disables automatic publishing even for an agreed catalog.
const digest=list=>{const str=JSON.stringify(list);let hash=2166136261;for(let i=0;i<str.length;i++)hash=Math.imul(hash^str.charCodeAt(i),16777619);return (hash>>>0).toString(16)+':'+str.length};
const agreed=()=>{try{return JSON.parse(localStorage.getItem(AGREED)||'null')}catch{return null}};
const remember=(revision,local,remote)=>{try{localStorage.setItem(AGREED,JSON.stringify({revision,local:digest(local),remote:digest(remote)}))}catch{/* no privileges are stored here */}};
async function api(path,options={}){
 const r=await fetch(remote+path,{credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',...options.headers},...options});
 const data=await r.json().catch(()=>({}));
 if(!r.ok)throw Object.assign(Error(data.error||'Не удалось связаться с облаком.'),{status:r.status});
 return data;
}
export function mountPrintCloudControl({root,renderLocal,standaloneOwner=false}){
 const box=el('section','pcloud');
 const title=el('h2','','Облачное управление FARUKH PRINT');
 const explanation=el('p','','Здесь публикуется единая база для подключённых телефонов и планшетов. Без специального кода и разрешения владельца устройства не подключатся.');
 const status=el('p','pcloud-status','Проверяю доступность…');
 const publishBadge=el('div','pcloud-connection-summary');
 const publishState=el('span','pcloud-state','Облако: проверка');
 const deviceState=el('span','pcloud-devices-count','Устройства: —');
 const transferHelp=el('p','pcloud-foot',standaloneOwner?'Сначала сверь каталог. Из этого кабинета изменения уходят сотрудникам только после ручной публикации.':'1. Добавь товары или собственные фото выше. 2. Опубликуй локальную базу один раз. 3. После согласования базы новые изменения будут отправляться автоматически. Подключённые планшеты проверяют изменения примерно раз в минуту.');
 publishBadge.append(publishState,deviceState);
 // The rest of FARUKH AI may be in passwordless mode. Device management must
 // still require a verified owner session: never weaken the server guard.
 const loginForm=el('form','pcloud-owner-login');
 loginForm.hidden=true;loginForm.autocomplete='on';
 const loginText=el('p','','Для облачного управления этикетками подтвердите вход владельца.');
 const loginLabel=el('label','pcloud-owner-label','Пароль владельца FARUKH AI');
 const password=el('input','pcloud-owner-password');
 password.type='password';password.name='password';password.autocomplete='current-password';password.required=true;password.maxLength=150;
 const loginButton=el('button','pcloud-btn pcloud-login-button','Войти как владелец');
 loginButton.type='submit';loginLabel.append(password);loginForm.append(loginText,loginLabel,loginButton);
 const actions=el('div','pcloud-actions');
 const syncUp=btn('↑ Опубликовать локальную базу',()=>void publish(false));
 const syncDown=btn('↓ Загрузить базу из облака',download);
 const refresh=btn('↻ Проверить облако',refreshRemote);
 const pairing=btn('＋ Подключить телефон / планшет',pair);pairing.dataset.pgAction='pair';
 actions.append(syncUp,syncDown,refresh,pairing);
 const staffUrl='https://farukh-print-staff-gateway.onrender.com/farukh-print/staff/';
 const staffLink=el('a','pcloud-btn pcloud-staff-link','↗ Открыть страницу сотрудников');
 staffLink.href=staffUrl;staffLink.target='_blank';staffLink.rel='noopener noreferrer';
 const copyStaff=btn('⧉ Скопировать ссылку для сотрудников',async()=>{
  const url=staffUrl;
  try{await navigator.clipboard.writeText(url);tell('Ссылка для сотрудников скопирована. Отправь её на iPhone или Android. Для доступа к каталогу нужен код подключения устройства и личный логин.')}
  catch{await promptGlass(root,'Скопируй и отправь сотруднику эту ссылку:',url,{readonly:true})}
 });
 actions.append(staffLink,copyStaff);
 const codeBox=el('div','pcloud-pairing');codeBox.hidden=true;
 const codeLabel=el('small','','Код для ввода на устройстве (действует 10 минут):');
 const codeValue=el('strong','pcloud-code','');const codeUntil=el('small','','');
 codeBox.append(codeLabel,codeValue,codeUntil);
 const devicesTitle=el('h3','','Разрешённые устройства');
 const devices=el('div','pcloud-devices');
 const hint=el('p','pcloud-foot','Первую загрузку делай осознанно: она заменяет локальную базу приложения. До переноса рекомендуется сохранить JSON-копию. Устройства автоматически получают обновления при соединении с интернетом.');
 box.append(title,explanation,status,publishBadge,transferHelp,loginForm,actions,codeBox,devicesTitle,devices,hint);
 if(standaloneOwner){
  const relogin=el('a','pcloud-btn','Войти в управление');relogin.href='/farukh-print/owner/';
  loginForm.replaceWith(relogin);relogin.hidden=true;
  box.dataset.printOwnerStandalone='1';
 }
 root.insertBefore(box,root.children[3]||null); // cloud controls after catalog counters, before editor
 let enabled=false,rev=null,remoteProducts=[],auto=false,busy=false,queue=Promise.resolve(),fetched=false,loginRequired=false;
 const tell=(message,err=false)=>{status.textContent=message;status.dataset.error=err?'yes':'no'};
 const mark=(label,pending=false)=>{
  publishState.textContent=label;
  publishState.dataset.pending=pending?'yes':'no';
 };
 const glassLink=state=>root.dispatchEvent?.(new CustomEvent('farukh-print-glass-cloud',{detail:{state}}));
 const lock=on=>{busy=on;for(const item of actions.querySelectorAll('button'))item.disabled=on};
 const askForLogin=()=>{
   glassLink('login');
   loginRequired=true;fetched=false;auto=false;loginForm.hidden=false;codeBox.hidden=true;
   if(standaloneOwner){box.querySelector('a[href="/farukh-print/owner/"]').hidden=false;tell('Сессия закончилась. Войди в кабинет владельца снова.',true);updateState();return;}
   tell('Требуется вход владельца для выдачи кодов и управления базой. FARUKH AI может открываться без пароля, но здесь нужна отдельная авторизация.',true);
   updateState();
 };
 const time=s=>{const d=new Date(s);return Number.isFinite(d.valueOf())?new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Moscow'}).format(d):'—'};
 function updateState(){
   const can=enabled&&fetched&&!busy&&!loginRequired;
   syncUp.disabled=!can;syncDown.disabled=!can||!rev;
   pairing.disabled=!can;refresh.disabled=!enabled||busy||loginRequired;
 }
 async function start(){
  try{
   const info=await api('/sync/status');
   enabled=!!info.enabled;
   if(!enabled){
    tell(info.permanent?'Нужно настроить защищённый вход владельца FARUKH AI.':'Облачная синхронизация пока недоступна: требуется постоянное хранилище Яндекс Диска.',true);
    glassLink('offline');updateState();return;
   }
   await refreshRemote();
  }catch(e){glassLink('offline');tell('Не удалось проверить облако: '+e.message,true)}
 }
 async function refreshRemote(){
  if(!enabled)return;
  lock(true);mark('Облако: проверяю…');
  try{
    const data=await api('/admin/catalog');
    fetched=true;rev=data.revision;remoteProducts=data.products;loginRequired=false;loginForm.hidden=true;
    if(typeof window.dispatchEvent==='function')window.dispatchEvent(new CustomEvent('farukh-print-cloud-catalog',{detail:{products:remoteProducts}}));
    const local=read();
    const accepted=agreed();
    // Restore the owner's previously confirmed automatic mode ONLY when
    // neither the remote revision nor either database has drifted.
    const same=JSON.stringify(local)===JSON.stringify(remoteProducts);
    // A saved local edit makes accepted.local differ after a reload. The
    // revision + remote digest still prove the cloud baseline was approved.
    // Recover automatic publication without overwriting concurrent edits.
    const continued=accepted?.revision===rev&&accepted.remote===digest(remoteProducts);
    auto=!standaloneOwner&&(same||continued);
    if(same&&!standaloneOwner)remember(rev,local,remoteProducts);
    mark(same||auto?'Каталог синхронизирован · версия '+rev:'Есть неопубликованные отличия · версия '+rev,!auto);
    tell('Облако: '+remoteProducts.length+' позиций · версия '+rev+'. Локально: '+local.length+'. '+(standaloneOwner?(same?'Каталоги совпадают. Публикация изменений только по кнопке.':'Каталоги отличаются. Сверь их до ручной публикации.'):auto?'Каталоги совпадают, последующие изменения будут публиковаться автоматически.':'Каталоги отличаются. Выбери «Опубликовать» или «Загрузить».'),false);
    await loadDevices();glassLink('ready');
    // Resume changes saved offline or just before a page reload, but ONLY
    // when the owner-approved remote revision is still unchanged.
    if(auto&&!same){
      tell('Есть локальные изменения. Отправляю их в FARUKH PRINT…');
      setTimeout(()=>{queue=queue.then(()=>publish(true)).catch(e=>tell('Автосинхронизация: '+e.message,true))},0);
    }
    if(typeof window.dispatchEvent==='function')window.dispatchEvent(new Event('farukh-print-owner-authenticated'));
  }catch(e){fetched=false;auto=false;glassLink('offline');mark('Облако: недоступно',true);if(e.status===401)askForLogin();else tell('Облачный каталог не загружен: '+e.message,true)}
  finally{lock(false);updateState()}
 }
 async function publish(autoMode=false){
  if(!enabled||rev===null)return;
  if(standaloneOwner&&!read().length&&remoteProducts.length){tell('Нельзя заменить рабочий каталог пустой базой. Сначала загрузи базу из облака.',true);return;}
  // Interactive manual publication is confirmed. Automatic publication only
  // happens after the owner has linked identical or explicitly chosen data.
  const beforeRevision=rev,beforeLocal=localStorage.getItem(KEY);
  if(!autoMode&&!await confirmGlass(root,'Опубликовать текущую локальную базу на все подключённые устройства? Перед публикацией проверь сроки хранения.'))return;
  if(!autoMode&&(beforeRevision!==rev||beforeLocal!==localStorage.getItem(KEY))){tell('Каталог изменился. Проверь его и повтори публикацию.',true);return;}
  const local=read(),submitted=carryOwnerPhotos(local,remoteProducts),originalRev=rev;
  lock(true);mark('Публикую изменения…',true);
  try{
    const out=await api('/admin/catalog',{method:'PUT',body:JSON.stringify({revision:originalRev,products:submitted})});
    rev=out.revision;remoteProducts=out.products;auto=!standaloneOwner;
    if(JSON.stringify(local)!==JSON.stringify(submitted)){
      localStorage.setItem(KEY,JSON.stringify(submitted));
      renderLocal?.();
    }
    if(!standaloneOwner)remember(rev,submitted,remoteProducts);
    if(typeof window.dispatchEvent==='function')window.dispatchEvent(new CustomEvent('farukh-print-cloud-catalog',{detail:{products:remoteProducts}}));
    mark('Опубликовано · версия '+rev);
    tell('Опубликована версия '+rev+' · '+out.products.length+' этикеток. Телефоны и планшеты получат обновление.');
  }catch(e){
    auto=false;mark('Изменения не опубликованы',true);if(e.status===401)askForLogin();else tell('База не опубликована: '+e.message+(e.status===409?' Нельзя перезаписывать изменения с другого устройства.':'') ,true);
  }finally{lock(false);updateState()}
 }
 async function download(){
  if(!enabled||!fetched)return;
  const beforeRevision=rev,beforeLocal=localStorage.getItem(KEY);
  if(!await confirmGlass(root,'Заменить локальные этикетки ('+read().length+' шт.) облачной базой ('+remoteProducts.length+' шт.)? Сначала скачай резервную копию, если есть свои изменения.'))return;
  if(beforeRevision!==rev||beforeLocal!==localStorage.getItem(KEY)){tell('Каталог изменился. Проверь его и повтори загрузку.',true);return;}
  try{
    localStorage.setItem(KEY,JSON.stringify(remoteProducts));
    window.dispatchEvent(new StorageEvent('storage',{key:KEY,newValue:JSON.stringify(remoteProducts)}));
    renderLocal?.();
    auto=!standaloneOwner;if(!standaloneOwner)remember(rev,remoteProducts,remoteProducts);
    mark('Каталог синхронизирован · версия '+rev);tell(standaloneOwner?'База загружена из облака. Изменения публикуются по кнопке.':'База загружена из облака. Теперь изменения через управляющий центр будут публиковаться автоматически.');
  }catch(e){tell('Ошибка записи локальной базы: '+e.message,true)}
  updateState();
 }
 async function pair(){
  if(!enabled||loginRequired||!fetched)return;
  if(!remoteProducts.length&&read().length){
    tell('Сначала нажми «Опубликовать локальную базу», чтобы на устройства отправились твои '+read().length+' этикеток, а не пустой каталог.',true);
    return;
  }
  lock(true);
  try{
    const data=await api('/admin/pair',{method:'POST',body:'{}'});
    codeValue.textContent=data.code.replace(/(.{4})/g,'$1 ').trim();
    codeUntil.textContent='Действует до '+time(data.expiresAt)+' (по Москве).';
    codeBox.hidden=false;
    tell('Открой FARUKH PRINT на планшете или телефоне → «Подключить к центру» и введи этот код.');
  }catch(e){if(e.status===401)askForLogin();else tell('Не получилось создать код: '+e.message,true)}
  finally{lock(false);updateState()}
 }
 async function loadDevices(){
  const result=await api('/admin/devices');devices.replaceChildren();
  const active=result.devices.filter(x=>!x.revoked);
  deviceState.textContent='Устройства: '+active.length+' подключено';
  if(!active.length){devices.append(el('p','pcloud-empty','Пока нет подключённых устройств. Создай код подключения.'));return}
  for(const d of active){
    const row=el('div','pcloud-device');const info=el('div');
    info.append(el('strong','',d.name),el('small','','Подключено: '+time(d.createdAt)+' · Последняя синхронизация: '+time(d.lastSeenAt)));
    const revoke=btn('Отключить',async()=>{
      if(!await confirmGlass(root,'Отключить синхронизацию для «'+d.name+'»? Уже сохранённые на устройстве этикетки не удалятся.'))return;
      try{await api('/admin/devices/'+encodeURIComponent(d.id),{method:'DELETE',body:'{}'});await loadDevices();tell('Доступ к облачной синхронизации отключён: '+d.name)}
      catch(e){if(e.status===401)askForLogin();else tell('Не удалось отключить устройство: '+e.message,true)}
    },'pcloud-revoke');
    const lastSeen=new Date(d.lastSeenAt).getTime();
    const age=Date.now()-lastSeen;
    const signal=el('span','pg-device-status',Number.isFinite(lastSeen)?(age>=0&&age<300000?'Недавняя связь':'Давно не было связи'):'Связь не проверена');
    signal.dataset.recent=String(Number.isFinite(lastSeen)&&age>=0&&age<300000);
    info.append(signal);row.append(info,revoke);devices.append(row);
  }
 }
 loginForm.addEventListener('submit',async event=>{
   event.preventDefault();
   if(busy)return;
   const entered=password.value;
   if(!entered){tell('Введи пароль владельца FARUKH AI.',true);return}
   loginButton.disabled=true;
   try{
     const response=await fetch('/api/auth/login',{
       method:'POST',credentials:'same-origin',cache:'no-store',
       headers:{'Content-Type':'application/json'},body:JSON.stringify({password:entered})
     });
     const result=await response.json().catch(()=>({}));
     if(!response.ok)throw Error(result.error||'Не удалось войти как владелец.');
     password.value='';loginRequired=false;loginForm.hidden=true;
     await refreshRemote();
   }catch(e){tell('Вход не выполнен: '+e.message,true);loginRequired=true;loginForm.hidden=false;password.value='';updateState()}
   finally{loginButton.disabled=false}
 });
 async function publishPhoto(edit){
  const notify=(ok,error='')=>window.dispatchEvent(new CustomEvent('farukh-print-photo-sync-result',{detail:{requestId:edit.requestId,ok,error}}));
  try{
   // Always compare against a fresh cloud revision. Never send the local catalogue.
   const snapshot=await api('/admin/catalog');
   const prior=agreed();
   const wasAgreed=!standaloneOwner&&prior?.revision===snapshot.revision&&prior.remote===digest(snapshot.products);
   const out=await api('/admin/catalog/photo',{method:'PATCH',body:JSON.stringify({
    id:edit.id,name:edit.name,kind:edit.kind,photo:edit.photo,revision:snapshot.revision
   })});
   const next=snapshot.products.map(p=>p.id===out.product.id?out.product:p);
   if(!fetched||rev===null||rev<=out.revision){
    rev=out.revision;remoteProducts=next;fetched=true;
    const same=JSON.stringify(read())===JSON.stringify(remoteProducts);
    if(!standaloneOwner&&wasAgreed)remember(rev,read(),remoteProducts);
    auto=!standaloneOwner&&(same||wasAgreed);
    mark(same?'Каталог синхронизирован · версия '+rev:'Фото отправлено · версия '+rev,!same);
   }
   tell('Обновлено только фото «'+out.product.name+'». Остальные товары и параметры печати не изменены.');
   window.dispatchEvent(new CustomEvent('farukh-print-cloud-catalog',{detail:{products:remoteProducts}}));
   notify(true);
  }catch(e){
   if(e.status===401)askForLogin();else tell('Фото не отправлено: '+e.message,true);
   notify(false,e.message);
  }finally{updateState();}
 }
 window.addEventListener('farukh-print-cloud-refresh',()=>{if(enabled)void refreshRemote()});
 window.addEventListener('farukh-print-catalog-local-updated',event=>{
   const photoEdit=event.detail?.photoEdit;
   if(photoEdit){
     queue=queue.then(()=>publishPhoto(photoEdit)).catch(e=>tell(e.message,true));
     return;
   }
   if(!enabled||!fetched){
     mark('Локальные изменения ожидают подключения',true);
     return;
   }
   mark('Не опубликованы последние изменения',true);
   if(!auto){
     tell('Товары сохранены локально. Нажми «Опубликовать локальную базу», чтобы передать фото и товары подключённым точкам.');
     return;
   }
   // Queue uses latest local state, ensures revision ordering.
   queue=queue.then(()=>publish(true)).catch(e=>tell(e.message,true));
 });
 // Re-fetch devices when the owner returns to the center.
 window.addEventListener('focus',()=>{if(enabled&&fetched&&!busy)void loadDevices().catch(()=>{})});
 let started=false;
 const begin=()=>{if(started)return;if(document.body.dataset.view!=='print-control')return;started=true;void start()};
 // Loading large FARUKH AI data and voice assistant must not wait for cloud.
 begin();
 window.addEventListener('hashchange',begin);
 return {refresh:refreshRemote};
}
