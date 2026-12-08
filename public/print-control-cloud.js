import {confirmGlass,promptGlass} from './print-glass-popups.js?v=2';
// FARUKH AI's owner-only remote catalog publishing and device administration.
// Protected /api/farukh-print/admin/* requires the existing owner login cookie.
// Publishing to cloud is opt-in, guarded by optimistic revision comparison.
const KEY='farukh-print:catalog:v1', AGREED='farukh-print:owner-cloud-agreed:v1';
const remote='/api/farukh-print';
// Report last sync, not whether the app is currently open. The server batches
// device timestamps at five-minute intervals.
export function deviceSignal(value,now=Date.now()){
 if(!value)return 'unknown';
 const seen=Date.parse(value);
 return !Number.isFinite(seen)||seen>now?'unknown':now-seen<15*60*1000?'recent':'stale';
}
export function catalogReadiness(products){
 const ready=products.filter(p=>p.needsReview!==true&&(p.template||(p.hours&&p.storage))).length;
 return {ready,total:products.length,percent:products.length?Math.round(100*ready/products.length):null};
}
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
const read=(storage=localStorage)=>{try{const data=JSON.parse(storage.getItem(KEY)||'[]');return Array.isArray(data)?data:[]}catch{throw Error('Локальная база повреждена. Восстанови резервную копию.')}}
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
export function mountPrintCloudControl({root,renderLocal,standaloneOwner=false,ownerCatalog=null,onCatalogState=()=>{}}){
 const storage=ownerCatalog||localStorage;
 const readLocal=()=>read(storage);
 const stampLocal=()=>ownerCatalog?ownerCatalog.token():localStorage.getItem(KEY);
 const box=el('section','pcloud');
 const title=el('h2','','Состояние системы');
 const signalRow=el('div','pa-signalbar');
 const cloudSignal=el('span','pa-cloud-signal','Связь не проверена');
 const checkTime=el('time','pa-check-time');checkTime.hidden=true;
 cloudSignal.setAttribute('role','status');signalRow.append(cloudSignal,checkTime);
 const stats=el('div','pa-stats');stats.hidden=true;
 const readiness=el('div','pa-metric'),readinessValue=el('strong','','—'),readinessNote=el('small','','');
 const readinessBar=el('progress','pa-progress');readinessBar.max=100;readinessBar.setAttribute('aria-label','Доля этикеток, готовых к печати');
 readiness.append(el('span','','Готовность каталога'),readinessValue,readinessNote,readinessBar);
 const activeCount=el('div','pa-metric'),activeValue=el('strong','','—'),activeNote=el('small','','');
 activeCount.append(el('span','','Разрешённые устройства'),activeValue,activeNote);
 stats.append(readiness,activeCount);
 const status=el('p','pcloud-status','Проверяю доступность…');
 const publishBadge=el('div','pcloud-connection-summary');
 const publishState=el('span','pcloud-state','Облако: проверка');
 const transferHelp=el('p','pcloud-foot',standaloneOwner?'Сначала сверь каталог. Правки каталога отправляются при ручной публикации. Замена отдельного фото передаётся при сохранении.':'1. Добавь товары или собственные фото выше. 2. Опубликуй локальную базу один раз. 3. После согласования базы новые изменения будут отправляться автоматически. Подключённые планшеты проверяют изменения примерно раз в минуту.');
 publishBadge.append(publishState);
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
 const pairing=btn('Создать код подключения',pair);
 const operations=el('details','pa-operations');
 operations.append(el('summary','','Дополнительно'));
 const reserve=el('details','pa-reserve');
 reserve.append(el('summary','','Резервное подключение'),el('p','pcloud-foot','Для обычного входа Суши Бери код не нужен. Выдавай код только для резервного подключения.'),pairing);
 operations.append(reserve);
 actions.append(syncUp,syncDown);
 const staffUrl='https://farruhk-ai-mobile.onrender.com/farukh-print/staff/';
 const staffLink=el('a','pcloud-btn pcloud-staff-link','↗ Открыть страницу сотрудников');
 staffLink.href=staffUrl;staffLink.target='_blank';staffLink.rel='noopener noreferrer';
 const copyStaff=btn('⧉ Скопировать ссылку для сотрудников',async()=>{
  const url=staffUrl;
  try{await navigator.clipboard.writeText(url);tell('Ссылка для сотрудников скопирована. Отправь её на iPhone или Android. Сотрудник входит под своим логином и паролем, без кода.')}
  catch{await promptGlass(root,'Скопируй и отправь сотруднику эту ссылку:',url,{readonly:true})}
 });
 actions.append(staffLink,copyStaff);operations.append(actions);
 const codeBox=el('div','pcloud-pairing');codeBox.hidden=true;
 const codeLabel=el('small','','Код для ввода на устройстве (действует 10 минут):');
 const codeValue=el('strong','pcloud-code','');const codeUntil=el('small','','');
 codeBox.append(codeLabel,codeValue,codeUntil);reserve.append(codeBox);
 const devicesTitle=el('h3','','Устройства');
 const devices=el('div','pcloud-devices');devices.id='fp-cloud-devices';
 const more=btn('',null,'pcloud-btn pa-more');
 more.hidden=true;more.setAttribute('aria-expanded','false');more.setAttribute('aria-controls',devices.id);
 more.onclick=()=>{showAll=!showAll;paintDevices()};
 operations.append(transferHelp,el('p','pcloud-foot','Загрузка заменяет локальные этикетки. Перед этим сохрани копию JSON.'));
 box.append(title,signalRow,stats,refresh,publishBadge,loginForm,status,devicesTitle,devices,more,operations);
 if(standaloneOwner){
  const relogin=el('a','pcloud-btn','Войти в управление');relogin.href='/farukh-print/owner/';
  loginForm.replaceWith(relogin);relogin.hidden=true;
  box.dataset.printOwnerStandalone='1';
 }
 root.insertBefore(box,root.children[3]||null); // cloud controls after catalog counters, before editor
 let enabled=false,rev=null,remoteProducts=[],auto=false,busy=false,queue=Promise.resolve(),fetched=false,loginRequired=false;
 let activeDevices=[],showAll=false;
 function paintStats(){
  const result=catalogReadiness(remoteProducts),now=Date.now();
  const recent=activeDevices.filter(d=>deviceSignal(d.lastSeenAt,now)==='recent').length;
  const stale=activeDevices.filter(d=>deviceSignal(d.lastSeenAt,now)==='stale').length;
  readinessValue.textContent=result.percent===null?'—':result.percent+'%';
  readinessNote.textContent=result.ready+' из '+result.total+' · к печати';
  readinessBar.value=result.percent??0;readinessBar.hidden=result.percent===null;
  activeValue.textContent=String(activeDevices.length);
  activeNote.textContent='Недавняя связь: '+recent+' · давно: '+stale+(recent+stale<activeDevices.length?' · нет данных: '+(activeDevices.length-recent-stale):'');
 }
 const tell=(message,err=false)=>{status.textContent=message;status.dataset.error=err?'yes':'no'};
 const mark=(label,pending=false)=>{
  publishState.textContent=label;
  publishState.dataset.pending=pending?'yes':'no';
 };
 const glassLink=state=>{
  cloudSignal.dataset.state=state;
  cloudSignal.textContent={ready:'Облако на связи',offline:'Ошибка проверки связи',login:'Нужен вход владельца',checking:'Проверяю связь'}[state]||'Связь не проверена';
  const checkedAt=['ready','offline','login'].includes(state)?Date.now():null;
  if(checkedAt!==null){checkTime.hidden=false;checkTime.dateTime=new Date(checkedAt).toISOString();checkTime.textContent='Проверено: '+time(checkedAt)+' МСК';}
  stats.hidden=state!=='ready';if(!stats.hidden)paintStats();
  // Do not present historical devices as up-to-date after a failed check.
  devices.dataset.snapshot=state;
  root.dispatchEvent?.(new CustomEvent('farukh-print-glass-cloud',{detail:{state,checkedAt}}));
 };
 const lock=on=>{busy=on;pairing.disabled=refresh.disabled=on;for(const item of actions.querySelectorAll('button'))item.disabled=on};
 const askForLogin=()=>{
   glassLink('login');
   loginRequired=true;fetched=false;auto=false;loginForm.hidden=false;codeBox.hidden=true;
   onCatalogState('error','Сессия закончилась. Войди в управление снова.');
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
    onCatalogState('error','Облачный каталог недоступен. Стартовые заготовки не подставлены.');glassLink('offline');updateState();return;
   }
   await refreshRemote();
  }catch(e){onCatalogState('error','Не удалось открыть облачный каталог. '+e.message);glassLink('offline');tell('Не удалось проверить облако: '+e.message,true)}
 }
 async function refreshRemote(){
  if(!enabled||busy)return;
  lock(true);mark('Облако: проверяю…');glassLink('checking');
  try{
    const data=await api('/admin/catalog');
    rev=data.revision;remoteProducts=data.products;
    if(ownerCatalog)ownerCatalog.refresh(data.products,data.revision);
    fetched=true;loginRequired=false;loginForm.hidden=true;
    onCatalogState('ready',ownerCatalog?.snapshot()?.dirty?'Показана твоя локальная копия с неопубликованными правками. Облако её не заменяло.':'');
    if(typeof window.dispatchEvent==='function')window.dispatchEvent(new CustomEvent('farukh-print-cloud-catalog',{detail:{products:remoteProducts}}));
    const local=readLocal();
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
    mark(same?'Каталоги совпадают · версия '+rev:auto?'Общий каталог · версия '+rev:'Есть неопубликованные отличия · версия '+rev,!same&&!auto);
    const dirty=ownerCatalog?.snapshot()?.dirty;
    tell(dirty?'Локальные правки сохранены. Они не заменены облачной версией.':'В облаке: '+remoteProducts.length+' · На устройстве: '+local.length);
    glassLink('ready');
    await loadDevices().catch(()=>{
      more.hidden=true;activeValue.textContent='—';activeNote.textContent='Не удалось проверить список.';
      devices.replaceChildren(el('p','pcloud-empty','Не удалось загрузить список устройств.'));
    });
    // Resume changes saved offline or just before a page reload, but ONLY
    // when the owner-approved remote revision is still unchanged.
    if(auto&&!same){
      tell('Есть локальные изменения. Отправляю их в FARUKH PRINT…');
      setTimeout(()=>{queue=queue.then(()=>publish(true)).catch(e=>tell('Автосинхронизация: '+e.message,true))},0);
    }
    if(typeof window.dispatchEvent==='function')window.dispatchEvent(new Event('farukh-print-owner-authenticated'));
  }catch(e){fetched=false;auto=false;glassLink('offline');mark('Облако: недоступно',true);if(e.status===401)askForLogin();else{onCatalogState('error','Облачный каталог не загружен. '+e.message);tell('Облачный каталог не загружен: '+e.message,true)}}
  finally{lock(false);updateState()}
 }
 async function publish(autoMode=false){
  if(!enabled||!fetched||rev===null)return;
  if(ownerCatalog?.snapshot()?.revision!==undefined&&ownerCatalog.snapshot().revision!==rev){tell('Облако изменилось после твоих правок. Скачай копию правок и сверь её с новой базой перед публикацией.',true);return;}
  if(standaloneOwner&&!readLocal().length&&remoteProducts.length){tell('Нельзя заменить рабочий каталог пустой базой. Сначала загрузи базу из облака.',true);return;}
  // Interactive manual publication is confirmed. Automatic publication only
  // happens after the owner has linked identical or explicitly chosen data.
  const beforeRevision=rev,beforeLocal=stampLocal();
  if(!autoMode&&!await confirmGlass(root,'Опубликовать текущую локальную базу на все подключённые устройства? Перед публикацией проверь сроки хранения.'))return;
  if(!autoMode&&(beforeRevision!==rev||beforeLocal!==stampLocal())){tell('Каталог изменился. Проверь его и повтори публикацию.',true);return;}
  const local=readLocal(),submitted=carryOwnerPhotos(local,remoteProducts),originalRev=rev;
  lock(true);mark('Публикую изменения…',true);
  try{
    const out=await api('/admin/catalog',{method:'PUT',body:JSON.stringify({revision:originalRev,products:submitted})});
    rev=out.revision;remoteProducts=out.products;auto=!standaloneOwner;
    if(ownerCatalog){if(stampLocal()===beforeLocal){ownerCatalog.accept(out.products,out.revision);onCatalogState('ready');renderLocal?.();}}
    else if(JSON.stringify(local)!==JSON.stringify(submitted)){
      localStorage.setItem(KEY,JSON.stringify(submitted));
      renderLocal?.();
    }
    if(!standaloneOwner)remember(rev,submitted,remoteProducts);
    if(typeof window.dispatchEvent==='function')window.dispatchEvent(new CustomEvent('farukh-print-cloud-catalog',{detail:{products:remoteProducts}}));
    mark('Опубликовано · версия '+rev);paintStats();
    tell('Опубликована версия '+rev+' · '+out.products.length+' этикеток. Телефоны и планшеты получат обновление.');
  }catch(e){
    auto=false;mark('Изменения не опубликованы',true);if(e.status===401)askForLogin();else tell('База не опубликована: '+e.message+(e.status===409?' Нельзя перезаписывать изменения с другого устройства.':'') ,true);
  }finally{lock(false);updateState()}
 }
 async function download(){
  if(!enabled||!fetched)return;
  const beforeRevision=rev,beforeLocal=stampLocal();
  if(!await confirmGlass(root,'Заменить локальные этикетки ('+readLocal().length+' шт.) облачной базой ('+remoteProducts.length+' шт.)? Сначала скачай резервную копию, если есть свои изменения.'))return;
  if(beforeRevision!==rev||beforeLocal!==stampLocal()){tell('Каталог изменился. Проверь его и повтори загрузку.',true);return;}
  try{
    if(ownerCatalog){ownerCatalog.accept(remoteProducts,rev);onCatalogState('ready');}
    else{localStorage.setItem(KEY,JSON.stringify(remoteProducts));
    window.dispatchEvent(new StorageEvent('storage',{key:KEY,newValue:JSON.stringify(remoteProducts)}));}
    renderLocal?.();
    auto=!standaloneOwner;if(!standaloneOwner)remember(rev,remoteProducts,remoteProducts);
    mark('Каталог синхронизирован · версия '+rev);tell(standaloneOwner?'База загружена из облака. Изменения публикуются по кнопке.':'База загружена из облака. Теперь изменения через управляющий центр будут публиковаться автоматически.');
  }catch(e){tell('Ошибка записи локальной базы: '+e.message,true)}
  updateState();
 }
 async function pair(){
  if(busy||!enabled||loginRequired||!fetched)return;
  if(!remoteProducts.length&&readLocal().length){
    tell('Сначала нажми «Опубликовать локальную базу», чтобы на устройства отправились твои '+readLocal().length+' этикеток, а не пустой каталог.',true);
    return;
  }
  lock(true);
  try{
    const data=await api('/admin/pair',{method:'POST',body:'{}'});
    codeValue.textContent=data.code.replace(/(.{4})/g,'$1 ').trim();
    codeUntil.textContent='Действует до '+time(data.expiresAt)+' (по Москве).';
    codeBox.hidden=false;
    codeBox.scrollIntoView({block:'center'});
    tell('На телефоне: «Настройки приложения → Дополнительно → Резервное подключение по коду».');
  }catch(e){if(e.status===401)askForLogin();else tell('Не получилось создать код: '+e.message,true)}
  finally{lock(false);updateState()}
 }
 async function loadDevices(){
  const result=await api('/admin/devices');
  activeDevices=result.devices.filter(x=>!x.revoked);
  paintDevices();paintStats();
 }
 function paintDevices(){
  devices.replaceChildren();
  const active=[...activeDevices].sort((a,b)=>(Date.parse(b.lastSeenAt)||0)-(Date.parse(a.lastSeenAt)||0));
  const now=Date.now();
  const recent=active.filter(d=>deviceSignal(d.lastSeenAt,now)==='recent');
  const rest=active.length-recent.length;
  more.hidden=rest===0;
  more.textContent=showAll?'Свернуть остальные устройства':'Остальные устройства · '+rest;
  more.setAttribute('aria-expanded',String(showAll));
  if(!active.length){devices.append(el('p','pcloud-empty','Пока нет подключённых устройств. Телефон появится после входа сотрудника.'));return}
  if(!recent.length&&!showAll)devices.append(el('p','pcloud-empty','За последние 15 минут ни одно устройство не синхронизировалось.'));
  for(const d of (showAll?active:recent)){
    const row=el('div','pcloud-device');const info=el('div','pa-device-info');
    info.append(el('strong','',d.name),el('small','','Последняя синхронизация: '+(d.lastSeenAt?time(d.lastSeenAt)+' МСК':'—')));
    const revoke=btn('Отключить',async()=>{
      if(!await confirmGlass(root,'Отключить синхронизацию для «'+d.name+'»? Уже сохранённые на устройстве этикетки не удалятся.'))return;
      try{await api('/admin/devices/'+encodeURIComponent(d.id),{method:'DELETE',body:'{}'});await loadDevices();tell('Доступ к облачной синхронизации отключён: '+d.name)}
      catch(e){if(e.status===401)askForLogin();else tell('Не удалось отключить устройство: '+e.message,true)}
    },'pcloud-revoke');
    const state=deviceSignal(d.lastSeenAt,now);
    const signal=el('span','pg-device-status',{recent:'Недавняя связь',stale:'Давно не было связи',unknown:'Связь не проверена'}[state]);
    signal.dataset.signal=state;
    const options=el('details','pa-device-options'),summary=el('summary','','⋯');
    summary.setAttribute('aria-label','Действия с устройством '+d.name);
    const details=el('div','pp-device-history');details.hidden=true;details.setAttribute('role','status');
    const showHistory=btn('Последние операции',async()=>{
      if(!details.hidden){details.hidden=true;return;}
      details.hidden=false;details.textContent='Проверяю журнал…';
      try{
        const data=await api('/admin/staff/device-activity?id='+encodeURIComponent(d.id));
        details.replaceChildren();
        if(!data.events?.length)details.append(el('p','','В журнале по устройству пока нет данных.'));
        else for(const e of data.events){
          const entry=el('div','pp-note-row');
          const result=({sent:'Передано принтеру',failed:'Ошибка отправки',system:'Диалог печати',pending:'Ожидает результата'})[e.result]||'Запрос';
          entry.append(el('strong','',(e.staff||'Сотрудник')+' · '+(e.product||'Этикетка')),
           el('small','',(e.point||'Точка не записана')+' · '+time(e.at)+' МСК · '+result));
          details.append(entry);
        }
      }catch(e){details.textContent='Не удалось загрузить журнал: '+e.message;}
    },'pcloud-btn pp-device-events');
    options.append(summary,showHistory,revoke);row.append(info,signal,options,details);devices.append(row);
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
   if(ownerCatalog)ownerCatalog.rebasePhoto(snapshot.revision,out.revision);
   if(!fetched||rev===null||rev<=out.revision){
    rev=out.revision;remoteProducts=next;fetched=true;paintStats();
    const same=JSON.stringify(readLocal())===JSON.stringify(remoteProducts);
    if(!standaloneOwner&&wasAgreed)remember(rev,readLocal(),remoteProducts);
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
 updateState();begin();
 window.addEventListener('hashchange',begin);
 return {refresh:refreshRemote};
}
