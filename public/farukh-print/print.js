(()=>{'use strict';
const $=id=>document.getElementById(id);
const KEY='farukh-print:catalog:v1';
// Названия получены от владельца. СанПиН 2.3/2.4.4282-26 (с 01.09.2026)
// не задаёт единого срока годности для каждой из этих заготовок.
// Черновики НЕ пригодны для печати до подтверждения технологической документации.
// Рекомендации по оформлению сведений без назначения вымышленных сроков.
// Категория описывает ожидаемый способ использования, но не доказывает
// безопасность, отсутствие термообработки или исходную температуру.
const PREP_GUIDANCE={
 'Соус спайси':['Соус собственного приготовления, без нагрева','ТТК, состав, документы на майонез после вскрытия; 48 ч — только предложение владельца, не норма СанПиН.'],
 'Соус сырный':['Соус собственного приготовления','ТТК с полным составом, технологией и утверждённым сроком смешанной продукции.'],
 'Фирменный соус':['Соус собственного приготовления','ТТК с полным составом, обработкой и утверждённым сроком хранения.'],
 'Сливочный соус':['Соус собственного приготовления','ТТК: уточнить состав, наличие нагрева, охлаждение и срок.'],
 'Огурцы':['Свежие овощи, подготовленные к использованию','Форма обработки: цельные, промытые или нарезанные; срок после обработки по ТТК.'],
 'Капуста':['Свежие овощи, подготовленные к использованию','Состав заготовки и обработка: целая, шинкованная, маринованная; срок по ТТК.'],
 'Перец':['Свежие овощи, подготовленные к использованию','Форма нарезки, мойка, режим хранения и утверждённая ТТК.'],
 'Морковь':['Свежие овощи, подготовленные к использованию','Мойка, очистка и нарезка; технология и срок по ТТК.'],
 'Такуан':['Готовый к использованию маринованный продукт','Маркировка поставщика и указанный изготовителем срок после вскрытия; факт нарезки.'],
 'Форель':['Рыба для приготовления блюд','Особо важно: происхождение, сырой/солёный/термообработанный вид, размораживание, температура по маркировке, ТТК.'],
 'Угорь':['Рыба/рыбная заготовка','Уточнить, готовый ли термообработанный угорь или иной продукт; маркировка поставщика после вскрытия и ТТК.'],
 'Креветка':['Морепродукт для приготовления блюд','Уточнить сырая/варёная/размороженная, упаковка, дата вскрытия и условия изготовителя.'],
 'Курица готовая':['Готовая птица после тепловой обработки','ТТК: достаточность термообработки, охлаждение, порционирование и утверждённый срок.'],
 'Снежный краб':['Готовый крабовый продукт/сурими — тип уточняется','Маркировка изготовителя, фактический состав, режим и срок после вскрытия; ТТК при смешивании.'],
 'Омлет':['Готовый продукт из яиц','ТТК, термообработка, охлаждение, хранение; не переносить срок другого продукта.'],
 'Бульон Том Ям':['Готовая заготовка бульона','ТТК: термообработка, охлаждение, контейнер, хранение; срок обосновать.'],
 'Унаги соус':['Соус: готовый заводской или собственный — уточняется','Для заводского — маркировка после вскрытия; для собственного — рецептура и ТТК.'],
 'Терияки соус':['Соус: готовый заводской или собственный — уточняется','Для заводского — маркировка после вскрытия; для собственного — рецептура и ТТК.'],
 'Сладкий чили':['Соус: готовый заводской или собственный — уточняется','Для заводского — маркировка после вскрытия; для собственного — рецептура и ТТК.']
};
const guideFor=p=>p?.kind==='prep'?PREP_GUIDANCE[p.name]||['Полуфабрикат','Состав, технологию, температуру и срок подтвердить по ТТК/производителю.']:null;
let adviceLoader=null;
function openProductAdvice(p){
 // Load only on demand; the preview already owns the print controls.
 if(!adviceLoader)adviceLoader=import('/farukh-print/employee-advice.js?v=8').catch(e=>{adviceLoader=null;throw e});
 void adviceLoader.then(({openAdvice})=>{
  const active=current();
  if($('catalog').hidden||active?.id!==p.id||active.kind!==p.kind)return;
  openAdvice({...active,category:active.category||(active.kind==='ready'?window.FarukhPrintCategories?.category?.(active):'')});
 }).catch(e=>status('Советы недоступны: '+e.message,true));
}

// 203 dpi printer: 30 mm × 20 mm = 240 × 160 dots; ready product remains 58 × 40 mm.
const WIDTH={ready:464,prep:240},HEIGHT={ready:320,prep:160};
let products=[],kind='ready',manageKind='ready',selected=null,editing=null,busy=false,previewError='',editFromCatalog=null,cloudPaired=false;
let activeCategory='';
const cardCopies=new Map();
const copyKey=p=>p.kind+'|'+p.id;
const getCopies=p=>cardCopies.get(copyKey(p))||1;
let quickReporting=false;
let gridPhotoLoader=null;
function quickAction(p,now=Date.now()){
 if(p.needsReview)return 'review';
 if(isHaccp(p)){
  const template=HACCP.getTemplate(p),batch=haccpBatch(p);
  return template.mode==='place'||(!haccpStockDraft(p)&&Number.isFinite(batch?.start)&&batch.start<=now&&Number.isFinite(batch.end)&&batch.end>now)?'direct':'haccp';
 }
 if(!Number.isInteger(p.hours)||p.hours<=0||!str(p.storage)||(p.kind==='ready'&&!str(p.composition)))return 'review';
 if(p.kind==='prep'&&p.prepEvent==='opened')return 'opened';
 if(p.kind==='prep'&&p.prepEvent==='thawed')return 'thawed';
 return 'direct';
}
const quickActionTitle={
 direct:'Быстрая печать',
 opened:'Печать: указать время вскрытия',
 thawed:'Печать: указать время разморозки',
 haccp:'Печать: проверить данные партии',
 review:'Печать: проверить данные этикетки'
};
function refreshCardActions(){
 const allowed=canPrint();
 (document.querySelectorAll?.('.fp-card-quick')||[]).forEach(button=>{
  button.disabled=!allowed||busy||batchRunning;
  button.title=allowed?quickActionTitle[button.dataset.action]:'Для печати войди как сотрудник и подключи устройство';
 });
 (document.querySelectorAll?.('.fp-card-step')||[]).forEach(button=>{
  const counter=button.parentElement;
  button.disabled=busy||batchRunning||(button.dataset.step==='-1'?Number(counter.dataset.copies)<=1:Number(counter.dataset.copies)>=20);
 });
}
function setCardCopies(p,value){
 const count=Math.max(1,Math.min(20,Math.trunc(value)||1));
 cardCopies.set(copyKey(p),count);
 const counter=Array.from($('product-list').querySelectorAll('.fp-card-quantity')).find(x=>x.dataset.key===copyKey(p));
 if(counter){counter.dataset.copies=count;counter.querySelector('output').textContent=count+' шт.';}
 refreshCardActions();
 return count;
}
function showGridPhoto(img){
 const source=img.getAttribute('src');
 if(!img.isConnected||!source||(!source.startsWith('data:image/')&&!/^\/(?!\/)/.test(source)))return;
 if(!gridPhotoLoader)gridPhotoLoader=import('/farukh-print/catalog-cutout.js?v=1');
 void gridPhotoLoader.then(m=>m.cutout(img,source)).catch(()=>{});
}
let HACCP=null,haccpDraft=null;
let bundledPrepPhotos=null,bundledBrothPhoto='';
const isHaccp=p=>!!HACCP?.getTemplate(p);
// Original FARUKH PRINT APK accepts only a 31×20 mm TSPL transport.
// Preserve the 30×20 mm visual layout and pad exactly 1 mm of EMPTY bits
// solely when the old native validator explicitly rejects 30×20.
let legacyNative30Transport=false,pendingNativePrint=null,editorPhoto='',favoritesOnly=false,activePrintEvent=null,manualPremium=false,manualPrepPremium=false,editorPhotoChanged=false;
let lastSuccessfulTransfer=null;
// New products start with the current local production time. Manual edits freeze
// that value until the cook selects another product or presses «Сейчас».
let autoPrintedAt=true;
let batchMode=false,batchRunning=false;
const batchSelection=new Set();
let nativePrintResolver=null;
const native=typeof window.FarukhPrinter?.postMessage==='function';
const sendNative=packet=>window.FarukhPrinter.postMessage(JSON.stringify(packet));
const status=(message,error=false)=>{
 const node=$('print-message');node.textContent=message;node.dataset.error=error?'yes':'no';
 const quick=quickReporting?$('catalog-print-feedback'):null;
 if(quick&&quickReporting){quick.hidden=false;quick.textContent=message;quick.dataset.error=error?'yes':'no';}
};
const nowLocal=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)};
function refreshPrintedAt(){
 // Do not overwrite real batch timestamps, HACCP times, or a manual edit.
 if(!autoPrintedAt||busy||batchRunning||!current()||isHaccp(current())||$('catalog').hidden)return false;
 const now=nowLocal();
 if($('printed-at').value===now)return false;
 $('printed-at').value=now;
 updatePreview();
 return true;
}
const formatted=epoch=>new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(epoch)).replace(',','');
const nv=n=>String(n).replace('.',',');
const str=s=>String(s??'').trim();
const makeId=()=>globalThis.crypto?.randomUUID?.()||String(Date.now())+'-'+Math.random().toString(36).slice(2);
// Pechagin Professional 67%, dry spices, cold-mixed, as supplied by the
// owner. 48 h is an OWNER-PROPOSED interval, NOT a shelf life verified by
// SanPiN or the manufacturer; printing stays disabled until separate approval.
const SPICY_PROPOSAL={storage:'+2…+6 °C',hours:48,recipeMemo:'Майонез «Печагин» 67%, сухие специи; смешивание без нагрева.',needsReview:true};
function isSpicy(p){return p.kind==='prep'&&str(p.name).toLocaleLowerCase('ru')==='соус спайси'}
function fillSpicyProposal(){
 let changed=false;
 for(const row of products){
  if(!isSpicy(row)||row.needsReview!==true)continue;
  // Only fill *empty* owner-unreviewed drafts. Never overwrite a chosen
  // storage temperature, a shelf life, or a confirmed recipe.
  const fillHours=row.hours===null||row.hours===undefined||row.hours==='';
  const fillStorage=!str(row.storage);
  if(fillHours){row.hours=SPICY_PROPOSAL.hours;changed=true}
  if(fillStorage){row.storage=SPICY_PROPOSAL.storage;changed=true}
  if(!row.recipeMemo){row.recipeMemo=SPICY_PROPOSAL.recipeMemo;changed=true}
 }
 return changed;
}
function load(){
 let saved=null;
 try{saved=localStorage.getItem(KEY);const old=JSON.parse(saved||'[]');products=Array.isArray(old)?old.filter(x=>x&&['ready','prep'].includes(x.kind)&&typeof x.name==='string').slice(0,1000):[]}catch{products=[]}
 // No automatic preparation starters on a freshly installed WebView.
 // Preserve all saved rows and keep starter imports behind the explicit template action.
 if(saved!==null&&!window.FARUKH_PRINT_EMPLOYEE_ENTRY&&fillSpicyProposal())save();
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(products));return true}catch(e){alert('Не удалось сохранить базу на этом устройстве: '+e.message);return false}}
function node(tag,cls,txt){const x=document.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;return x}
function current(){return listingProducts().find(p=>p.id===selected&&p.kind===kind&&(!p.publicPreview||p.hasGuestLabel))||null}
const isManaged=()=>window.FARUKH_PRINT_EMPLOYEE_ENTRY===true||localStorage.getItem('farukh-print:staff-managed:v1')==='1';
let guestPreparations=null;
let ownerApproved=false,ownerCatalogue=null,ownerCatalogueTask=null,ownerCatalogueChecked=0,ownerCatalogueState='checking';
const ownerRoute=new URLSearchParams(window.location?.search||'').get('ownerCatalog')==='prep';
const ownerBrowse=()=>!isManaged()&&!cloudPaired&&!localStorage.getItem('farukh-print:device:v1');
const listingProducts=()=>!ownerBrowse()?products:ownerCatalogue!==null?ownerCatalogue:
 guestPreparations!==null?products.filter(p=>p.kind!=='prep').concat(guestPreparations):products;
const canManage=()=>ownerApproved&&!isManaged()&&!cloudPaired&&ownerCatalogue===null&&!ownerRoute;
const canPrint=()=>localStorage.getItem('farukh-print:staff-managed:v1')==='1'
 &&window.FARUKH_PRINT_STAFF_API?.loggedIn()===true
 &&window.FARUKH_PRINT_DEVICE_SYNC?.state()?.connected===true;
// Each actual print must also be authorized by the protected server endpoint.
function requirePrintAccess(){
 if(current()?.publicPreview)throw Error('Это гостевой предпросмотр. Для печати войди под логином сотрудника.');
 if(!canPrint())throw Error('Сначала подключи устройство к FARUKH AI и войди под логином сотрудника. Каталог открыт для просмотра.');
}
function updatePrintAccessUI(){
 const p=current(),allowed=canPrint()&&!p?.publicPreview,note=$('print-access-note');
 document.body?.classList?.toggle('print-guest',!allowed);
 document.body?.classList?.toggle('print-owner',canManage());
 if(note){note.hidden=allowed;note.textContent='Режим просмотра: каталог и этикетки доступны. Для печати подключи устройство через FARUKH AI и войди под логином сотрудника.';}
 for(const [id,disabled] of [
  ['print-now',!allowed||!p||!!previewError||busy],
  ['print-system',!allowed||!p||!!previewError||busy],
  ['select-printer',!allowed||busy],['check-printer',!allowed||busy],
  ['pro-batch-toggle',!allowed||batchRunning],
  ['pro-batch-start',!allowed||batchRunning||!native||!batchSelection.size]
 ]){const control=$(id);if(control)control.disabled=disabled}
 refreshCardActions();
}
function drawOwnerCatalogue(){
 renderWorker();renderHome();
 if(!$('catalog').hidden)renderCatalog();
}
function checkOwnerAccess(force=false){
 if(!ownerBrowse())return Promise.resolve();
 if(ownerCatalogueTask)return ownerCatalogueTask;
 if(!force&&Date.now()-ownerCatalogueChecked<20_000)return Promise.resolve();
 ownerCatalogueChecked=Date.now();
 ownerCatalogueState='checking';drawOwnerCatalogue();
 ownerCatalogueTask=(async()=>{
  try{
   const reply=await fetch('/api/farukh-print/admin/catalog',{credentials:'same-origin',cache:'no-store'});
   if(!ownerBrowse())return;
   if(reply.status===401||reply.status===403){
    ownerCatalogue=null;ownerApproved=false;
    const response=await fetch('/api/farukh-print/preview/preparations',{credentials:'omit',cache:'no-store'});
    if(!response.ok)throw Error('Каталог заготовок недоступен');
    const guest=await response.json();
    if(!Array.isArray(guest.products)||guest.products.length>1000||guest.products.some(p=>!p||!/^preview-prep-[a-f0-9]{20}$/.test(p.id)||typeof p.name!=='string'))throw Error('Неверный список заготовок');
    if(!ownerBrowse())return;
    // Display only. Never place public cards into local, owner or employee databases.
    guestPreparations=guest.products.map(({id,name,photoUrl,label})=>{
     const hasGuestLabel=typeof label?.storage==='string'&&!!label.storage.trim()&&label.storage.length<=60&&Number.isSafeInteger(label.hours)&&label.hours>=1&&label.hours<=8760;
     return {
      id,name,kind:'prep',publicPreview:true,hasGuestLabel,
      ...(hasGuestLabel?{storage:label.storage,hours:label.hours,prepEvent:['opened','thawed'].includes(label.prepEvent)?label.prepEvent:'prepared'}:{}),
      previewPhoto:typeof photoUrl==='string'&&photoUrl.startsWith('/api/farukh-print/preview/preparations/'+id+'/photo?v=')&&/^[a-f0-9]{16}$/.test(photoUrl.split('?v=')[1])?photoUrl:''
     };
    });
    ownerCatalogueState='guest';return;
   }
   if(!reply.ok)throw Error('Каталог недоступен');
   const state=await reply.json();
   if(!Array.isArray(state.products)||state.products.length>1000||state.products.some(p=>!p||!['ready','prep'].includes(p.kind)||typeof p.id!=='string'||typeof p.name!=='string'||(p.photo&&!window.FarukhPrintPhotos?.isPhoto(p.photo))))throw Error('Неверный каталог');
   if(!ownerBrowse())return;
   // In-memory owner view only. Never seed, overwrite or authorize staff storage.
   ownerCatalogue=state.products;ownerApproved=true;ownerCatalogueState='ready';
  }catch{
   ownerCatalogueState='error';
  }finally{
   ownerCatalogueTask=null;
   if(ownerBrowse())drawOwnerCatalogue();
  }
 })();
 return ownerCatalogueTask;
}
let workerLoggedIn=null;
const pref=which=>'farukh-print:'+which+':v1:'+(workerLoggedIn?.login||'local');
const favs=()=>{try{const x=JSON.parse(localStorage.getItem(pref('favs'))||'[]');return Array.isArray(x)?x:[]}catch{return []}};
const lastSent=()=>{try{return JSON.parse(localStorage.getItem(pref('last-sent'))||'null')}catch{return null}};
function renderProductVisual(p){
 const visual=node('span','product-visual');
 const fallbackArt=()=>{
  const art=node('span','product-photo-placeholder');
  art.dataset.crystalArt=p.kind==='prep'?'catalog':'staff';art.setAttribute('aria-hidden','true');
  return art;
 };
 // Owner-approved visually rich 3D-style renders take priority for the
 // 12 matching prep ingredients. Other prep items use their real/studio
 // food imagery before a vector fallback. Never mutate p.photo or labels.
 const approved=p.kind==='prep'?window.FarukhApprovedPrep3D?.find(p):null;
 const threeD=p.kind==='prep'?window.FarukhPrep3DElements?.find(p):null;
 const fallback=p.kind==='prep'?window.FarukhPrepPhotoLibrary?.find(p):null;
 const original=p.photo&&window.FarukhPrintPhotos?.isPhoto(p.photo)?p.photo:'';
 // Existing owner images saved before photoStyle was introduced must also
 // win over the default 3D artwork if they differ from the bundled stock.
 const bundled=p.kind==='prep'?(p.name==='Бульон Том Ям'?bundledBrothPhoto:bundledPrepPhotos?.photoFor(p)||''):'';
 const usingCustom=!!original&&(p.photoStyle==='manual'||(!p.photoStyle&&original!==bundled));
 const guestPhoto=p.publicPreview?p.previewPhoto:'';
 // A verified official menu match wins over the small legacy ready thumbnail.
 // Never apply the on-device edge mask to a ready dish, including fallbacks.
 const official=p.kind==='ready'&&!(original&&p.photoStyle==='manual')?window.FarukhReadyMenuPhotos?.find(p):'';
 const displayed=usingCustom?original:(approved?.url||threeD?.url||original||fallback?.url||'');
 const artwork=guestPhoto||displayed;
 if(official||artwork){
  if(artwork===approved?.url)visual.classList.add('prep-photo3d-preview');
  else if(artwork===threeD?.url)visual.classList.add('prep-3d-preview');
  else if(artwork===fallback?.url&&fallback?.studio)visual.classList.add('studio-preview');
  const img=node('img','product-photo');
  img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
  if(p.kind==='prep')img.onload=()=>showGridPhoto(img);
  img.alt=(artwork===approved?.url?'Реалистичный 3D-рендер: ':artwork===threeD?.url?'3D-иллюстрация: ':'Изображение продукта: ')+p.name;
  if(official)img.title='Фото из меню Суши Бери — '+p.name;
  if(artwork===approved?.url)img.title='Утверждённый объёмный рендер FARUKH PRINT — '+p.name;
  let triedFallback=false;
  img.onerror=()=>{
   const backup=guestPhoto?(approved?.url||threeD?.url||fallback?.url):(original||fallback?.url||threeD?.url);
   if(!triedFallback&&backup&&backup!==(official||artwork)){
    triedFallback=true;img.src=backup;
    visual.classList.remove('prep-photo3d-preview','prep-3d-preview');
    return;
   }
   img.remove();visual.append(fallbackArt());
  };
  if(guestPhoto)img.src=guestPhoto;else if(official)img.src=official;else img.src=displayed;
  visual.append(img);
 }else visual.append(fallbackArt());
 return visual;
}
function renderShortcuts(){
 const worker=isManaged()&&!!workerLoggedIn;$('worker-shortcuts').hidden=!worker;$('worker-fav-filter').hidden=!worker;if(!worker)return;
 $('worker-fav-filter').classList.toggle('selected',favoritesOnly);
 $('worker-fav-filter').setAttribute('aria-pressed',String(favoritesOnly));
 const row=lastSent(),p=row&&products.find(x=>x.id===row.id&&x.kind===row.kind);
 $('worker-repeat').disabled=!p||!!p.needsReview||(!isHaccp(p)&&(!p.hours||!p.storage));
 $('worker-repeat').textContent=p?'↻ Повторить: '+p.name+' · '+row.copies+' шт.':'↻ Повторить отправку';
 $('worker-repeat-hint').textContent=p?(isHaccp(p)?'Повтор с сохранёнными датами':'Новая дата и повторная проверка доступа'):'Нет предыдущей отправки';
}
function saveLast(p,copies){
 if(!p)return;
 try{localStorage.setItem(pref('last-sent'),JSON.stringify({id:p.id,kind:p.kind,copies}))}catch{}
 renderShortcuts();
}
function toggleFav(id){
 const set=new Set(favs());set.has(id)?set.delete(id):set.add(id);
 try{localStorage.setItem(pref('favs'),JSON.stringify([...set].slice(0,1000)))}catch{}
 renderCatalog();
}
async function repeatLast(){
 if(busy||!workerLoggedIn)return;
 const old=lastSent(),p=old&&products.find(x=>x.id===old.id&&x.kind===old.kind);
 if(!p||p.needsReview||(!isHaccp(p)&&(!p.hours||!p.storage))){status('Последнюю этикетку нельзя повторить — проверь товар.',true);return}
 if(kind!==p.kind)openCatalog(p.kind);
 quickReporting=false;
 activeCategory='';
 selected=p.id;autoPrintedAt=true;$('printed-at').value=nowLocal();$('copies').value=String(Math.min(20,Math.max(1,Number(old.copies)||1)));
 if(p.kind==='prep')$('point-name').value=workerLoggedIn.point;
 favoritesOnly=false;renderCatalog();openWorkerPreview();await doPrint(false);
}

function closeWorkerPreview(){
 document.body.classList.remove('worker-preview-open');
 $('worker-preview-backdrop').hidden=true;
 $('worker-close-preview').hidden=true;
}
function prepareFastPrint(){
 const p=current(),api=window.FARUKH_PRINT_STAFF_API;
 if(!canPrint()||!api?.prepare||!p||p.publicPreview||p.needsReview||busy||batchRunning)return;
 const copies=Number($('copies').value),dateValue=$('printed-at').value;
 if(!Number.isInteger(copies)||copies<1||copies>20||!dateValue)return;
 void api.prepare({product:p,copies,dateValue});
}
function openWorkerPreview(){
 // Visitors may open the same label preview; printing remains server-authorized.
 if(!current())return;
 // Pre-check permissions while the cook examines the label.
 prepareFastPrint();
 document.body.classList.add('worker-preview-open');
 $('worker-preview-backdrop').hidden=false;
 $('worker-close-preview').hidden=false;
 if(window.innerWidth>770)$('printing-panel').scrollIntoView?.({behavior:'smooth',block:'nearest'});
}
function renderWorker(){
 const managed=isManaged(),showWorker=managed&&!!workerLoggedIn;
 document.body.classList.toggle('worker-managed',managed);
 document.body.classList.toggle('worker-logged-in',showWorker);
 $('worker-dashboard').hidden=!showWorker;
 $('worker-refresh').hidden=!showWorker;
 $('catalog-mini-point').hidden=!showWorker;
 $('catalog-mini-point').textContent=showWorker?workerLoggedIn.point:'';
 $('catalog-online').hidden=!showWorker||$('worker-dashboard').dataset.sync!=='ready';
 renderShortcuts();
 $('worker-staff-info').textContent=showWorker?'Повар: '+workerLoggedIn.name:'Войди под личным логином.';
 $('worker-point').textContent=showWorker?'Точка · '+workerLoggedIn.point:'Точка не выбрана';
 $('worker-ready-tab').classList.toggle('selected',kind==='ready');
 $('worker-prep-tab').classList.toggle('selected',kind==='prep');
 $('open-settings').hidden=!canManage();
 $('manage-from-home').hidden=!canManage();
 $('home-premium-template').hidden=!canManage();
 $('home-premium-prep').hidden=!canManage();
 $('use-premium-prep').disabled=!canManage();
 $('use-premium-template').disabled=!canManage();
 if(managed)$('point-field').hidden=true;
 if(!showWorker)closeWorkerPreview();
  updatePrintAccessUI();
}
function updateWorkerSession(staff){
 window.FARUKH_PRINT_STAFF_API?.clearPrepared?.();
 const wasLoggedIn=!!workerLoggedIn;
 if((staff?.login||null)!==(workerLoggedIn?.login||null)){cardCopies.clear();quickReporting=false;}
 workerLoggedIn=staff||null;
 renderWorker();
 if(isManaged()&&workerLoggedIn&&!wasLoggedIn){
   closeWorkerPreview();show('home');renderHome();
 }else if(isManaged()&&!workerLoggedIn){
   selected=null;closeWorkerPreview();show('home');renderHome();
 }else renderHome();
}
function updatePremiumNav(section){
 const nav=$('print-mobile-nav');
 if(!nav)return;
 for(const [id,active] of [
  ['print-nav-home',section==='home'||section==='manage'||section==='service-settings'],
  ['print-nav-prep',section==='catalog'&&kind==='prep'],
  ['print-nav-ready',section==='catalog'&&kind==='ready'],
  ['print-nav-custom',section==='custom-labels']
 ]){
  const button=$(id);
  if(!button)continue;
  if(active)button.setAttribute('aria-current','page');
  else button.removeAttribute('aria-current');
 }
}
function show(section){
 const shell=$('fp-workspace-scroll')?.parentElement;if(shell)shell.dataset.fpScreen=section;
 document.body.classList.toggle('fp-catalog-screen',['catalog','custom-labels'].includes(section));
 for(const id of ['catalog-actions','catalog-filters'])if($(id)?.hasAttribute('open'))$(id).close();
 for(const id of ['home','catalog','manage','custom-labels','service-settings'])if($(id))$(id).hidden=id!==section;
 updatePremiumNav(section);
 const workspace=$('fp-workspace-scroll');if(workspace)workspace.scrollTop=0;
 window.scrollTo?.({top:0,behavior:'instant'});
}
function homeFeatureArt(){
 // Home artwork reuses current products and owner-approved 3D renders.
 // This never changes photos, expiration dates or label templates.
 const choose=(type,names)=>{
  const rows=listingProducts().filter(p=>p.kind===type);
  const selectedCover=rows.find(p=>p.homeCover===true);
  if(selectedCover)return selectedCover;
  const matches=names.map(n=>rows.find(p=>str(p.name).toLocaleLowerCase('ru')===n)).filter(Boolean);
  return (type==='ready'?(matches.find(p=>p.photo)||rows.find(p=>p.photo)||matches[0]):matches[0])||rows[0];
 };
 const picks=[['home-prep-art',choose('prep',['форель','креветка','огурцы','соус спайси'])],
  ['home-ready-art',choose('ready',['филадельфия','фила','калифорния'])]];
 for(const [id,p] of picks){
  const image=$(id);if(!image)continue;
  const valid=p&&window.FarukhPrintPhotos?.isPhoto(p.photo)?p.photo:'';
  const stock=p?.kind==='prep'?(p.name==='Бульон Том Ям'?bundledBrothPhoto:bundledPrepPhotos?.photoFor(p)||''):'';
  const owner=!!valid&&(p?.photoStyle==='manual'||(!p?.photoStyle&&stock&&valid!==stock));
  const src=!p?'':p.kind==='ready'?valid:owner?valid:(window.FarukhApprovedPrep3D?.find(p)?.url||window.FarukhPrep3DElements?.find(p)?.url||valid||window.FarukhPrepPhotoLibrary?.find(p)?.url||'');
  if(src){if(image.getAttribute('src')!==src)image.src=src;image.hidden=false;}
  else{image.hidden=true;image.removeAttribute('src');}
 }
}
function renderHome(){
 $('home-premium-template').hidden=!canManage();
 $('home-premium-prep').hidden=!canManage();
 $('use-premium-prep').disabled=!canManage();
 $('use-premium-template').disabled=!canManage();
 $('count-ready').textContent=listingProducts().filter(x=>x.kind==='ready').length;
 $('count-prep').textContent=listingProducts().filter(x=>x.kind==='prep').length;
 $('manage-count-ready').textContent=products.filter(x=>x.kind==='ready').length;
 $('manage-count-prep').textContent=products.filter(x=>x.kind==='prep').length;
 const status=$('home-status'),info=$('home-worker-info'),point=$('home-location');
 if(workerLoggedIn){
  status.textContent='● Доступ открыт';
  info.textContent='Сотрудник: '+workerLoggedIn.name+' · Выбери категорию для печати';
  $('home-point-name').textContent=workerLoggedIn.point;
  point.hidden=false;
 }else{
  status.textContent='○ Просмотр без печати';
  info.textContent='Выбирай товары и смотри этикетки. Для печати нужен вход сотрудника.';
  point.hidden=true;
 }
 homeFeatureArt();
}
function openCatalog(type){
 closeWorkerPreview();quickReporting=false;
 if($('catalog-print-feedback'))$('catalog-print-feedback').hidden=true;
 batchMode=false;batchSelection.clear();renderBatchToolbar();
 kind=type;selected=null;activeCategory='';$('catalog-search').value='';
 $('catalog-title').textContent=type==='ready'?'Готовая продукция · 58 × 40':'Полуфабрикаты · 30 × 20';
 $('catalog-kicker').textContent=type==='ready'?'ГОТОВАЯ ПРОДУКЦИЯ':'ПОЛУФАБРИКАТЫ';
 $('print-size-badge').textContent=type==='ready'?'58 × 40 мм':'30 × 20 мм';
 $('point-field').hidden=type==='ready'||isManaged();
 autoPrintedAt=true;$('printed-at').value=nowLocal();$('copies').value='1';
 show('catalog');renderWorker();renderCatalog();
 if(ownerBrowse())void checkOwnerAccess();
}
function prepGroup(p){
 const name=str(p.name).toLocaleLowerCase('ru').replace(/ё/g,'е');
 if(/соус|унаги|терияки|чили|заправк|кимчи|бульон/.test(name))return 'Соусы и бульоны';
 if(/форел|лосос|семг|угор|тунец|рыб|кревет|краб|сурими|мид|морепродукт|осьминог|кальмар/.test(name))return 'Рыба и морепродукты';
 if(/огур|морков|капуст|перец|такуан|помидор|овощ|зелень|лук|дайкон|авокадо/.test(name))return 'Овощи и нарезки';
 if(/сыр|молок|сливк|масло/.test(name))return 'Молочные';
 return 'Другие заготовки';
}
function productGroup(p){
 return p.kind==='prep'?prepGroup(p):window.FarukhPrintCategories.category(p);
}
function productStorageSummary(p){
 if(isHaccp(p))return p.mode==='place'?'Место хранения · 58 × 40':p.mode==='shift'?'Замена до конца смены':p.days+' дней · 58 × 40';
 const filled=Number.isInteger(p.hours)&&p.hours>0&&str(p.storage);
 if(p.needsReview||!filled)return filled?p.hours+' ч · '+p.storage+' · требует подтверждения':'Срок требует проверки';
 return p.hours+' ч · '+p.storage;
}
function catalogSearchText(value){
 return str(value).toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/[^a-zа-я0-9]+/g,' ').trim();
}
function catalogSearchMatches(product,words){
 if(!words.length)return true;
 const haystack=catalogSearchText(str(product.name)+' '+str(product.composition));
 return words.every(word=>haystack.includes(word));
}
function catalogCategoryCounts(rows){
 const counts=new Map();
 for(const row of rows){
  const group=productGroup(row);
  if(group)counts.set(group,(counts.get(group)||0)+1);
 }
 return counts;
}
function renderCategories(rows){
 const bar=$('catalog-categories'),counts=catalogCategoryCounts(rows);
 const order=kind==='ready'?window.FarukhPrintCategories.list(rows):[...counts.keys()];
 const names=order.filter(name=>counts.has(name));
 if(activeCategory&&!counts.has(activeCategory))activeCategory='';
 bar.replaceChildren();
 const frag=document.createDocumentFragment();
 for(const name of ['',...names]){
  const count=name?counts.get(name):rows.length;
  const button=node('button','category-chip'+(name===activeCategory?' selected':''));
  button.type='button';button.setAttribute('aria-pressed',String(name===activeCategory));
  button.append(node('span','',name||'Все'),node('small','',String(count)));
  button.onclick=()=>{activeCategory=name;selected=null;closeWorkerPreview();if($('catalog-filters')?.hasAttribute('open'))$('catalog-filters').close();renderCatalog()};
  frag.append(button);
 }
 bar.append(frag);bar.hidden=rows.length===0;
}
// The studio atlas is decoded asynchronously after initial paint; repaint
// only the visible gallery. This changes images, never product/shelf data.
if(typeof window.addEventListener==='function'){
 let artFrame=0;
 const refreshIngredientArt=()=>{
  if(artFrame||typeof document==='undefined'||!document.getElementById('catalog')||$('catalog').hidden)return;
  artFrame=requestAnimationFrame(()=>{artFrame=0;if(!$('catalog').hidden)renderCatalog()});
 };
 window.addEventListener('farukh-studio-ready',refreshIngredientArt);
 window.addEventListener('farukh-approved-3d-ready',()=>{
  refreshIngredientArt();
  if(!$('home').hidden)homeFeatureArt();
 });
}
function renderCatalog(){
 const rows=listingProducts().filter(p=>p.kind===kind);
 renderCategories(rows);
 renderBatchToolbar();
 const list=$('product-list');list.replaceChildren();
 const cards=document.createDocumentFragment();
 const q=catalogSearchText($('catalog-search').value),words=q?q.split(' '):[];
 const favorite=new Set(favs()),worker=isManaged()&&!!workerLoggedIn;
 const reset=$('catalog-reset');if(reset)reset.hidden=!str($('catalog-search').value)&&!activeCategory&&!(worker&&favoritesOnly);
 const items=rows.filter(p=>(!activeCategory||productGroup(p)===activeCategory)&&catalogSearchMatches(p,words)&&(!worker||!favoritesOnly||favorite.has(p.id)))
  .sort((a,b)=>worker?Number(favorite.has(b.id))-Number(favorite.has(a.id))||a.name.localeCompare(b.name,'ru'):a.name.localeCompare(b.name,'ru'));
 if(selected&&!rows.some(p=>p.id===selected))selected=null;
 $('catalog-found').textContent=items.length===rows.length?String(items.length)+' поз.':items.length+' из '+rows.length;
 $('catalog-active-filter').hidden=!activeCategory;
 $('catalog-active-filter').textContent=activeCategory;
 $('catalog-filter-open').disabled=rows.length===0;
 const pending=items.filter(p=>p.needsReview).length;
 $('catalog-review-count').textContent=pending?'На проверке: '+pending:'Нет пометок «на проверке»';
 $('catalog-review-count').classList.toggle('is-review',!!pending);
 $('catalog-empty').hidden=items.length!==0;
 $('catalog-empty').textContent=q?'По этому запросу ничего не найдено.':worker&&favoritesOnly?'Избранных пока нет. Нажми ☆ на карточке товара.':activeCategory==='ХАССП'?'Категория ХАССП пока пуста.':activeCategory?'В категории «'+activeCategory+'» пока нет товаров.':'В этой категории нет товаров.';
 const empty=$('catalog-empty'),prep=kind==='prep'&&!q&&!activeCategory,source=$('catalog-source-note');
 source.hidden=true;source.textContent='';
 if(prep&&ownerBrowse()&&ownerCatalogue===null){
  if(ownerCatalogueState==='checking'&&guestPreparations===null&&!rows.length){
   $('catalog-found').textContent='Загрузка…';empty.textContent='Загружаю заготовки…';
  }else if(ownerCatalogueState==='error'){
   const prompt=rows.length?source:empty;
   prompt.hidden=false;prompt.textContent=rows.length?'Не удалось обновить список заготовок.':'Не удалось загрузить заготовки.';
   const again=node('button','fp-catalog-source-link','Повторить');again.type='button';again.onclick=()=>void checkOwnerAccess(true);prompt.append(again);
  }else if(guestPreparations!==null&&rows.length){
   source.hidden=false;source.textContent='Просмотр без входа. Печать доступна после входа сотрудника.';
  }
 }else if(prep&&ownerBrowse()&&ownerCatalogue!==null&&ownerCatalogueState==='error'){
  source.hidden=false;source.textContent='Показан последний загруженный список. Новые изменения пока не получены.';
  const again=node('button','fp-catalog-source-link','Обновить список');again.type='button';again.onclick=()=>void checkOwnerAccess(true);source.append(again);
 }else if(prep&&!ownerBrowse()&&!rows.length&&!window.FARUKH_PRINT_DEVICE_SYNC?.state()?.connected){
  empty.textContent='Подключи рабочее устройство в настройках и обнови каталог.';
 }
 for(const p of items){
  const item=node('div','product-item product-tile'+(p.id===selected?' selected':'')),select=node('button','product-select');select.type='button';
  select.setAttribute('aria-label','Открыть этикетку: '+p.name);
  const visual=renderProductVisual(p);
  const bottom=node('span','product-tile-info');bottom.append(node('strong','',p.name));
  if(p.publicPreview){
   select.setAttribute('aria-label',(p.hasGuestLabel?'Открыть этикетку: ':'Посмотреть: ')+p.name);
   select.onclick=()=>{
    if(p.hasGuestLabel){
     selected=p.id;quickReporting=false;autoPrintedAt=false;
     $('printed-at').value=nowLocal();$('copies').value='1';$('point-name').value='';
     list.querySelector('.product-tile.selected')?.classList.remove('selected');item.classList.add('selected');
     updatePreview();openWorkerPreview();return;
    }
    const peek=$('public-prep-peek');$('public-prep-name').textContent=p.name;
    if(!peek.open)peek.showModal();
   };
   select.append(visual,bottom);item.append(select);cards.append(item);continue;
  }
  if(batchMode){
   const mark=node('span','pro-pick-mark',batchSelection.has(p.id)?'✓':'＋');
   mark.setAttribute('aria-hidden','true');item.append(mark);
   if(batchSelection.has(p.id))item.classList.add('pro-picked');
  }
  const pick=()=>{
   selected=p.id;haccpDraft=null;$('haccp-limit').value='';
   autoPrintedAt=true;$('printed-at').value=nowLocal();
   $('copies').value=String(getCopies(p));
   if(kind==='prep')$('point-name').value=window.FARUKH_PRINT_STAFF_API?.point()||p.point||'';
   list.querySelector('.product-tile.selected')?.classList.remove('selected');
   item.classList.add('selected');
  };
  select.append(visual,bottom);select.onclick=()=>{
    if(busy||batchRunning)return;
    if(batchMode){
     if(batchSelection.has(p.id))batchSelection.delete(p.id);
     else if(batchSelection.size<10)batchSelection.add(p.id);
     else{status('За один пакет можно выбрать до 10 позиций.',true);return}
     item.classList.toggle('pro-picked',batchSelection.has(p.id));
     const mark=item.querySelector('.pro-pick-mark');if(mark)mark.textContent=batchSelection.has(p.id)?'✓':'＋';
     renderBatchToolbar();return;
    }
    quickReporting=false;if($('catalog-print-feedback'))$('catalog-print-feedback').hidden=true;
    pick();updatePreview();openWorkerPreview();
   };item.append(select);
  if(!batchMode){
   const actions=node('div','fp-card-actions'),quantity=node('div','fp-card-quantity');
   quantity.dataset.copies=getCopies(p);quantity.dataset.key=copyKey(p);
   const count=node('output','fp-card-count',getCopies(p)+' шт.');
   const step=(delta)=>{
    const button=node('button','fp-card-step',delta<0?'−':'+');button.type='button';
    button.dataset.step=delta;
    button.setAttribute('aria-label',(delta<0?'Уменьшить количество: ':'Увеличить количество: ')+p.name);
    button.onclick=()=>{
     if(busy||batchRunning)return;
     const count=setCardCopies(p,getCopies(p)+delta);
     if(selected===p.id){
      $('copies').value=String(count);
      window.FARUKH_PRINT_STAFF_API?.clearPrepared?.();
     }
    };
    return button;
   };
   quantity.append(step(-1),count,step(1));
   const print=node('button','fp-card-quick');print.type='button';
   const printArt=node('span','fp-side-art');printArt.dataset.art='print';printArt.setAttribute('aria-hidden','true');print.append(printArt);
   const action=quickAction(p);
   print.dataset.action=action;
   print.setAttribute('aria-label',quickActionTitle[action]+': '+p.name);
   print.onclick=()=>{
    if(!canPrint()||busy||batchRunning)return;
    const mode=quickAction(p);
    $('catalog-print-feedback').hidden=true;
    pick();
    if(mode!=='direct'){
     quickReporting=false;
     const date=$('printed-at');
     if(mode==='opened'||mode==='thawed'){autoPrintedAt=false;date.value='';}
     updatePreview();
     openWorkerPreview();
     if(mode==='opened'||mode==='thawed'){
      status(mode==='opened'?'Укажи фактическую дату и время вскрытия.':'Укажи фактическую дату и время разморозки.');
      date.focus();
     }else if(mode==='haccp'){
      const limit=$('haccp-limit'), saved=haccpBatch(p);
      if(saved){status('Срок этой порции истёк. Для новой ёмкости нажми «Новая порция / заполнение».',true);$('haccp-new').focus();}
      else if(!$('haccp-limit-field').hidden){status('Укажи обязательную дату для этой этикетки.');limit.focus();}
     }else if(!previewError){
      status('Проверь данные этикетки перед печатью.');
     }
     return;
    }
    closeWorkerPreview();quickReporting=true;
    // Use the ordinary server-authorized print path; don't open the sheet.
    void doPrint(false);
   };
   actions.append(quantity,print);item.append(actions);
   if(p.needsReview){visual.append(node('small','fp-card-review','Требует проверки'));}
  }
  if(worker){
   const saved=favorite.has(p.id),star=node('button','product-favorite'+(saved?' is-favorite':''));
   star.type='button';star.setAttribute('aria-label',(saved?'Убрать из избранного: ':'В избранное: ')+p.name);
   star.setAttribute('aria-pressed',String(saved));
   const icon=node('span',saved?'fp-side-art':'',saved?'':'☆');icon.setAttribute('aria-hidden','true');
   if(saved)icon.dataset.art='star';
   star.append(icon);star.onclick=()=>toggleFav(p.id);item.append(star);
  }
  cards.append(item);
 }
 list.append(cards);
 renderShortcuts();updatePreview();
}
let ownerCustomPanel=null,ownerCustomLoading=null;
function ensureOwnerCustomPanel(){
 if(ownerCustomPanel)return Promise.resolve(ownerCustomPanel);
 if(ownerCustomLoading)return ownerCustomLoading;
 const root=$('manage-custom-panel');
 root.textContent='Загружаю облачную библиотеку…';
 ownerCustomLoading=import('/print-control-custom.js?v=8')
  .then(module=>{
   if(!canManage())throw Error('Управлять общими макетами может только владелец.');
   root.replaceChildren();
   ownerCustomPanel=module.mountPrintCustomControl({root});
   return ownerCustomPanel;
  }).catch(error=>{
   ownerCustomLoading=null;
   root.textContent='Не удалось открыть общую библиотеку: '+error.message;
   throw error;
  });
 return ownerCustomLoading;
}
function openManage(type=manageKind){
 if(isManaged())return;
 if(!canManage())return;
 manageKind=type;show('manage');renderManage();
}
function renderManage(){
 renderHome();
 const shared=manageKind==='custom';
 $('manage').dataset.manageKind=manageKind;
 $('manage-ready').classList.toggle('selected',manageKind==='ready');
 $('manage-prep').classList.toggle('selected',manageKind==='prep');
 $('manage-custom').classList.toggle('selected',shared);
 $('manage-context').textContent=shared?'ОБЩАЯ ОБЛАЧНАЯ БИБЛИОТЕКА':'ЛОКАЛЬНАЯ БАЗА';
 $('manage-intro').textContent=shared
  ?'Макеты PDF / PNG / JPG публикуются владельцем в облаке и становятся доступны сотрудникам всех подключённых точек. Здесь можно загрузить новые и перенести уже сохранённые на этом устройстве.'
  :'Создай свою базу один раз. Она хранится на этом устройстве, отдельно от FARUKH AI. Для переноса на телефон или планшет используй резервную копию.';
 $('manage-custom-panel').hidden=!shared;
 $('add-item').hidden=shared;
 $('premium-template-card').hidden=manageKind!=='ready';
 $('premium-prep-card').hidden=manageKind!=='prep';
 if(shared){
  if(ownerCustomPanel)void ownerCustomPanel.refresh();
  else void ensureOwnerCustomPanel().catch(error=>status(error.message,true));
  return;
 }
 const list=$('manage-list');list.replaceChildren();
 const items=products.filter(p=>p.kind===manageKind).sort((a,b)=>a.name.localeCompare(b.name,'ru'));
 $('manage-empty').hidden=items.length>0;
 for(const p of items){
  const row=node('div','manage-item'), info=node('div');
  info.append(node('strong','',p.name));
  const guide=guideFor(p);
  if(guide){info.append(node('small','prep-kind',guide[0]));info.append(node('small','prep-guide',guide[1]))}
  info.append(node('small','',isHaccp(p)?'ХАССП · Чёткая таблица':p.needsReview?(isSpicy(p)&&p.hours===48?'Предложено владельцем: 48 ч · +2…+6 °C · печать до подтверждения заблокирована':(p.hours&&p.storage?'Предложено: '+p.hours+' ч · '+p.storage+' · печать до подтверждения заблокирована':'Требуется подтверждение данных · печать заблокирована')):manageKind==='ready'?('Вес '+p.weight+' г · '+p.hours+' ч · '+p.storage):(p.hours+' ч · '+p.storage)));
  const actions=node('div');const edit=node('button','','Изменить'),del=node('button','delete','Удалить');
  edit.type='button';del.type='button';edit.disabled=cloudPaired||isHaccp(p);del.disabled=cloudPaired;edit.onclick=()=>openEditor(p);
  del.onclick=()=>{if(cloudPaired)return;if(!confirm('Удалить этикетку «'+p.name+'» из базы?'))return;products=products.filter(x=>x.id!==p.id);if(save()){renderManage();if(selected===p.id)selected=null}};
  actions.append(edit,del);row.append(info,actions);list.append(row);
 }
}
function setFormKind(type){
 $('ready-fields').hidden=type!=='ready';$('prep-fields').hidden=type!=='prep';
 $('ready-fields').querySelectorAll('input,textarea').forEach(el=>el.disabled=type!=='ready');
 $('prep-fields').querySelectorAll('input').forEach(el=>el.disabled=type!=='prep');
 // Both manually created ready food and semi-finished products require
 // explicit review of the actual TTK/supplier storage conditions.
 $('approval-area').hidden=false;
}
function renderEditorPhoto(){
 const img=$('edit-photo-preview'),empty=$('edit-photo-empty');
 const ok=!!editorPhoto;
 img.hidden=!ok;empty.hidden=ok;
 if(ok)img.src=editorPhoto;else img.removeAttribute('src');
 $('edit-photo-clear').disabled=!ok;
}
async function chooseEditorPhoto(ev){
 const file=ev.target.files?.[0];ev.target.value='';if(!file)return;
 try{
  editorPhoto=await window.FarukhPrintPhotos.compress(file);
  editorPhotoChanged=true;
  renderEditorPhoto();
 }catch(e){alert('Фото не добавлено: '+e.message)}
}
function updateNutritionUnits(){
 const basis=['мл','л'].includes($('edit-weightUnit').value)?'мл':'г';
 for(const [key,label] of [['p','Белки'],['f','Жиры'],['c','Углеводы'],['kcal','Ккал']])$('edit-'+key).parentElement.firstChild.nodeValue=label+' /100 '+basis;
}
function openEditor(p,fromPremiumTemplate=false){
 if(isManaged()||!canManage())return;
 if(cloudPaired){alert('Каталог управляется из FARUKH AI. Здесь можно только печатать и скачать резервную копию.');return}
 manualPremium=!!fromPremiumTemplate;
 manualPrepPremium=fromPremiumTemplate==='prep';
 manageKind=p?.kind||(manualPrepPremium?'prep':manualPremium?'ready':manageKind);
 editing=p?.id||null;
 editorPhoto=window.FarukhPrintPhotos?.isPhoto(p?.photo)?p?.photo||'':'';
 editorPhotoChanged=false;
 renderEditorPhoto();
 const type=p?.kind||manageKind;
 setFormKind(type);
 $('ready-category-options').replaceChildren(...window.FarukhPrintCategories.list(products).map(name=>{const option=node('option');option.value=name;return option}));
 $('edit-category').value=p?window.FarukhPrintCategories.category(p):'';
 $('edit-prepCategory').value=p?.category||'Полуфабрикаты';
 $('editor-title').textContent=manualPrepPremium?'Эталон 30 × 20 · Вручную':manualPremium?'Эталон 58 × 40 · Вручную':p?'Изменить этикетку':'Новый товар';
 const labelPicker=$('edit-labelStyle');
 labelPicker.parentElement.hidden=type!=='ready';
 labelPicker.parentElement.style.display=type==='ready'?'':'none';
 labelPicker.value=p?.labelStyle&&[...labelPicker.options].some(o=>o.value===p.labelStyle)?p.labelStyle:(p?'premium-ready-58x40':'vintage-cloche-reference-58x40');
 const vintage=type==='ready'&&window.FarukhPremiumReady?.hasVintage?.({kind:type,labelStyle:labelPicker.value});
 $('edit-allergens').parentElement.hidden=type!=='ready';
 $('edit-allergens').parentElement.style.display=type==='ready'?'':'none';
 const vals={name:p?.name||'',composition:p?.composition||'',allergens:p?.allergens||'',p:p?.p??'',f:p?.f??'',c:p?.c??'',kcal:p?.kcal??'',weight:p?.weight??'',tolerance:p?.tolerance??(manualPremium?'':10),point:p?.point||'',storage:p?.storage??(manualPremium?'':type==='ready'&&!vintage?'+2…+6 °C':''),hours:p?.hours??(manualPremium?'':type==='ready'&&!vintage?12:'')};
 for(const [key,val] of Object.entries(vals))$('edit-'+key).value=val;
 $('edit-weightUnit').value=p?.weightUnit||'г';
 updateNutritionUnits();
 $('edit-approval').checked=!!p&&!p.needsReview;
 $('edit-prep-event').value=p?.prepEvent||'prepared';
 const tip=guideFor(p||{kind:type,name:str($('edit-name').value)});
 $('sanpin-item-guidance').hidden=!tip;
 $('sanpin-item-guidance').textContent=tip?'Для проверки: '+tip[1]:'';
 $('manual-template-preview').hidden=false;
 $('manual-template-preview').querySelector('strong').textContent=type==='prep'?'Предпросмотр · Премиум 30 × 20':vintage?'Предпросмотр · Винтаж №3, 58 × 40':'Предпросмотр · Премиум 58 × 40';
 $('editor').showModal();updateManualPreview();setTimeout(()=>$('edit-name').focus(),30);
}
function updateManualPreview(){
 if($('manual-template-preview').hidden||!$('editor').open)return;
 const hint=$('manual-template-preview-hint'),host=$('manual-template-preview-svg');
 const type=manageKind;
 const picker=$('edit-labelStyle');
 const vintage=type==='ready'&&window.FarukhPremiumReady?.hasVintage?.({kind:type,labelStyle:picker.value});
 if(type==='ready')$('manual-template-preview').querySelector('strong').textContent=(picker.selectedOptions[0]?.textContent||'Макет')+' · 58 × 40';
 const keys=type==='prep'?['name','storage','hours']:['name','composition','p','f','c','kcal','weight','tolerance','storage','hours'];
 if(!vintage&&keys.some(k=>!str($('edit-'+k).value))){host.replaceChildren();hint.textContent='Заполни название, полный состав, КБЖУ, вес, условия и срок хранения. Никаких примерных сроков не подставляется.';return}
 const p={};for(const key of keys)p[key]=['p','f','c','kcal','weight','tolerance','hours'].includes(key)?(str($('edit-'+key).value)?Number($('edit-'+key).value):null):str($('edit-'+key).value);
 try{
  const prep=type==='prep';
  if(prep)p.prepEvent=$('edit-prep-event').value;
  else{p.weightUnit=$('edit-weightUnit').value;p.category=$('edit-category').value;p.labelStyle=picker.value;p.allergens=str($('edit-allergens').value);}
  const surface=window.FarukhLabelSVG.surface(prep?240:464,prep?160:320);
  if(prep)window.FarukhPremiumPrep.draw(surface.g,p,Date.now(),{formatDate:formatted});
  else window.FarukhPremiumReady.draw(surface.g,p,vintage?null:Date.now(),{formatDate:formatted,preview:vintage});
  host.replaceChildren(window.FarukhLabelSVG.element(surface.c.toSVG()));
  hint.textContent='Предпросмотр с твоими данными. Фактическую дату изготовления выберешь перед печатью; неподтверждённые сроки печатать нельзя.';
 }catch(e){host.replaceChildren();hint.textContent='Предпросмотр: '+e.message}
}
function saveEditor(ev){
 ev.preventDefault();
 if(cloudPaired||!canManage())return;
 const type=manageKind;
 const hoursText=str($('edit-hours').value);
 const needsReview=!$('edit-approval').checked;
 const fields={name:str($('edit-name').value),kind:type,storage:str($('edit-storage').value),hours:hoursText?Number(hoursText):null,photo:editorPhoto};
 if(editorPhotoChanged)fields.photoStyle=editorPhoto?'manual':type==='prep'?'3d':'menu';
 else if(type==='prep')fields.photoStyle=products.find(p=>p.id===editing)?.photoStyle||'3d';
 if(!fields.name||fields.name.length>90||hoursText&&(!Number.isSafeInteger(fields.hours)||fields.hours<1||fields.hours>8760)){
  alert('Укажи название и корректный срок годности, если он известен.');return;
 }
 if(!needsReview&&(!fields.storage||!Number.isSafeInteger(fields.hours)||fields.hours<1)){
  alert('Подтверди условия хранения и срок годности.');return;
 }
 if(type==='ready'){
  fields.category=str($('edit-category').value).slice(0,60);
  fields.weightUnit=$('edit-weightUnit').value;
  fields.composition=str($('edit-composition').value);
  for(const x of ['p','f','c','kcal','weight','tolerance'])fields[x]=Number($('edit-'+x).value);
  if(!fields.composition||['p','f','c','kcal','weight','tolerance'].some(x=>$('edit-'+x).value===''||!Number.isFinite(fields[x]))||fields.weight<=0||fields.tolerance<0){
   alert('Заполни состав, вес и все значения КБЖУ. Неизвестные цифры нельзя заменять нулями.');return;
  }
 }else{fields.point=str($('edit-point').value);fields.category=str($('edit-prepCategory').value).slice(0,60)}
 fields.needsReview=needsReview;
 if(type==='prep')fields.prepEvent=$('edit-prep-event').value;
 if(type==='ready'){
  const prior=products.find(item=>item.id===editing), style=$('edit-labelStyle').value;
  if(!prior||prior.labelStyle||style!=='premium-ready-58x40')fields.labelStyle=style;
  const allergens=str($('edit-allergens').value);
  if(allergens||prior?.allergens!==undefined)fields.allergens=allergens;
 }
 if(type==='prep'&&manualPrepPremium&&!editing)fields.labelStyle='premium-prep-30x20';
 if(!editing&&products.some(p=>p.kind===type&&p.name.toLocaleLowerCase('ru')===fields.name.toLocaleLowerCase('ru'))){
  alert('Этикетка с таким названием уже есть в выбранной категории.');return;
 }
 if(editing){const at=products.findIndex(p=>p.id===editing);if(at>=0)products[at]={...products[at],...fields}}
 else products.push({id:makeId(),...fields});
 if(save()){
  $('editor').close();
  if(editFromCatalog){
    selected=editFromCatalog;editFromCatalog=null;
    show('catalog');renderCatalog();
  }else renderManage();
}
}
const rect=(g,x,y,w,h,line=2)=>{g.lineWidth=line;g.strokeRect(x+.5,y+.5,w-1,h-1)};
const hLine=(g,y,x1,x2)=>{g.beginPath();g.moveTo(x1,y+.5);g.lineTo(x2,y+.5);g.stroke()};
const vLine=(g,x,y1,y2)=>{g.beginPath();g.moveTo(x+.5,y1);g.lineTo(x+.5,y2);g.stroke()};
function fit(g,value,max,size=15,min=8,weight='700'){
 let fontSize=size;
 for(;fontSize>=min;fontSize-=.5){g.font=weight+' '+fontSize+'px Arial,sans-serif';if(g.measureText(value).width<=max)break}
 g.font=weight+' '+Math.max(min,fontSize)+'px Arial,sans-serif';
 return g.measureText(value).width<=max;
}
function write(g,value,x,y,opts={}){
 const content=String(value??'');
 if(!fit(g,content,opts.width??400,opts.size??14,opts.min??8,opts.weight??'700'))throw Error('Надпись «'+content.slice(0,25)+'…» слишком длинная для этикетки.');
 g.textAlign=opts.align||'left';g.fillText(content,x,y);
}
function wrap(g,text,maxWidth,maxLines,size,weight='400'){
 g.font=weight+' '+size+'px Arial,sans-serif';
 const words=String(text).split(/\s+/).filter(Boolean);const out=[];let row='';
 for(const word of words){
  const next=row?row+' '+word:word;
  if(g.measureText(next).width<=maxWidth)row=next;
  else{
   if(row)out.push(row);
   row='';
   for(const letter of word){if(row&&g.measureText(row+letter).width>maxWidth){out.push(row);row=letter}else row+=letter}
  }
 }
 if(row)out.push(row);
 if(out.length>maxLines)throw Error('Состав не помещается на этикетку 58 × 40. Сократи текст или название ингредиентов.');
 return out;
}
function canvasBase(w,h,scale=1,vector=false){
 if(vector){
  if(!window.FarukhLabelSVG)throw Error('SVG-движок этикеток не загрузился.');
  const {c,g}=window.FarukhLabelSVG.surface(w,h);
  g.fillStyle='#fff';g.fillRect(0,0,w,h);g.fillStyle='#000';g.strokeStyle='#000';g.textBaseline='middle';
  return {c,g};
 }
 // Native V3 BT works at 203 dpi; its bitmap has fixed physical dimensions.
 const c=document.createElement('canvas');c.width=w*scale;c.height=h*scale;
 const g=c.getContext('2d',{willReadFrequently:scale===1});
 if(!g)throw Error('Canvas недоступен');
 if(scale!==1)g.scale(scale,scale);
 g.fillStyle='#fff';g.fillRect(0,0,w,h);g.fillStyle='#000';g.strokeStyle='#000';g.textBaseline='middle';
 return {c,g};
}
// Crisp monochrome layout v3. Physical raster: 58×40 mm = 464×320 dots.
// The saved TTK, production times, nutritional values and shelf-life are the
// only data used. Decorative example values are NEVER inserted into labels.
// Approved 58×40 premium image: second concept + icon set from first.
// Both FARUKH PRINT and FARUKH AI use the same vector geometry.
function drawReady(p,epoch,scale=1,vector=false){
 if(!window.FarukhPremiumReady?.draw){
  if(['vintage-cloche-58x40','vintage-cloche-reference-58x40'].includes(p.labelStyle))throw Error('Обнови приложение, чтобы открыть макет Винтаж №3.');
  return drawReadyPrevious(p,epoch,scale,vector);
 }
 const {c,g}=canvasBase(464,320,scale,vector);
 window.FarukhPremiumReady.draw(g,p,epoch,{formatDate:formatted});
 return c;
}
function drawReadyPrevious(p,epoch,scale=1,vector=false){
 const {c,g}=canvasBase(464,320,scale,vector);
 // Single strong border consumes less ink and stays legible at 203 dpi.
 rect(g,6,6,452,308,2);
 write(g,'СУШИ БЕРИ',18,26,{size:19,min:16,weight:'900',width:240});
 write(g,'ГОТОВАЯ ПРОДУКЦИЯ',444,26,{size:11.5,min:9,weight:'800',align:'right',width:190});
 g.lineWidth=2;hLine(g,42,14,450);

 const title=str(p.name).toUpperCase();
 if(fit(g,title,419,25,16,'900')){
  write(g,title,232,70,{size:25,min:16,weight:'900',align:'center',width:422});
 }else{
  const lines=wrap(g,title,420,2,18,'900');
  lines.forEach((line,i)=>write(g,line,232,59+i*21,{size:18,min:13,weight:'900',align:'center',width:420}));
 }
 g.lineWidth=1.5;hLine(g,97,14,450);

 // Ingredients remain printable even when a recipe contains several words.
 // Never silently ellipsize or hide ingredients if the text doesn't fit.
 const full='Состав: '+str(p.composition);
 let lines,sz=11.8,step=13.1;
 try{lines=wrap(g,full,425,4,sz)}
 catch{sz=10.3;step=11.5;lines=wrap(g,full,425,5,sz)}
 g.font='600 '+sz+'px Arial,sans-serif';g.textAlign='left';
 lines.forEach((line,i)=>g.fillText(line,19,113+i*step));

 // KBZhU is a symmetrical fixed grid; no text overlaps the lines.
 rect(g,14,176,436,54,1.5);
 hLine(g,196,14,450);
 write(g,'КБЖУ НА 100 Г',232,185,{size:12.2,min:11,weight:'900',align:'center',width:412});
 const nutritional=[['Б',nv(p.p)],['Ж',nv(p.f)],['У',nv(p.c)],['ККАЛ',nv(p.kcal)]];
 const cellW=109;
 for(let i=0;i<4;i++){
  const x=14+cellW*i;
  if(i)g.lineWidth=1.2,vLine(g,x,196,230);
  const mid=x+cellW/2;
  write(g,nutritional[i][0],mid,203,{size:10.5,min:9.5,weight:'800',align:'center',width:cellW-8});
  write(g,nutritional[i][1],mid,218,{size:16,min:12,weight:'900',align:'center',width:cellW-8});
 }

 // Dates are explicit, both from the actual order/production timestamp.
 g.lineWidth=1.3;hLine(g,236,14,450);
 vLine(g,232,236,276);
 write(g,'ИЗГОТОВЛЕНО',22,246,{size:10.6,min:9.2,weight:'700',width:185});
 write(g,formatted(epoch),22,264,{size:15,min:11,weight:'900',width:195});
 write(g,'ГОДЕН ДО',243,246,{size:10.6,min:9.2,weight:'700',width:187});
 write(g,formatted(epoch+Number(p.hours)*3600000),243,264,{size:15,min:11,weight:'900',width:198});

 hLine(g,278,14,450);
 vLine(g,164,278,308);vLine(g,313,278,308);
 write(g,'ВЕС НЕТТО',20,285,{size:9.2,weight:'700',width:139});
 write(g,p.weight+' г ±'+p.tolerance+' г',20,299,{size:14.4,min:10,weight:'900',width:138});
 write(g,'ХРАНИТЬ',175,285,{size:9.2,weight:'700',width:130});
 write(g,p.storage,175,299,{size:13.7,min:10,weight:'900',width:129});
 write(g,'СРОК',324,285,{size:9.2,weight:'700',width:119});
 write(g,p.hours+' ч',324,299,{size:14.4,min:10,weight:'900',width:119});
 return c;
}

// Same sharp typography, simplified for a dense 240×160 monochrome raster.
// The previous 30-mm layout is retained for known V3 BT / older APK compatibility.
function drawPrep(p,epoch,point,scale=1,vector=false){
 if(window.FarukhPremiumPrep?.draw){
  const {c,g}=canvasBase(240,160,scale,vector);
  window.FarukhPremiumPrep.draw(g,p,epoch,{formatDate:formatted});
  return c;
 }
 return drawPrepPrevious(p,epoch,point,scale,vector);
}
// Emergency fallback for an outdated APK that has the old template cached.
function drawPrepPrevious(p,epoch,point,scale=1,vector=false){
 const {c,g}=canvasBase(240,160,scale,vector);
 rect(g,4,4,232,152,2);
 write(g,'FARUKH PRINT',13,16,{size:11,min:9,weight:'900',width:145});
 const pointName=point&&fit(g,str(point).toUpperCase(),77,10,8,'800')?str(point).toUpperCase():'П/Ф';
 write(g,pointName,227,16,{size:10,min:8,weight:'800',align:'right',width:77});
 g.lineWidth=1.5;hLine(g,29,11,229);
 const name=str(p.name).toUpperCase();
 if(fit(g,name,210,22.5,14.5,'900')){
  write(g,name,120,51,{size:22.5,min:14.5,weight:'900',align:'center',width:210});
 }else{
  const lines=wrap(g,name,207,2,15,'900');
  lines.forEach((line,i)=>write(g,line,120,44+i*20,{size:15,min:10.5,weight:'900',align:'center',width:210}));
 }
 g.lineWidth=1.8;hLine(g,77,11,229);
 write(g,'Изгот.:',13,94,{size:11.1,min:10,weight:'800',width:80});
 write(g,formatted(epoch),228,94,{size:12.5,min:10,weight:'900',align:'right',width:129});
 g.lineWidth=1;hLine(g,106,11,229);
 write(g,'Годен до:',13,120,{size:11.1,min:10,weight:'800',width:83});
 write(g,formatted(epoch+Number(p.hours)*3600000),228,120,{size:12.5,min:10,weight:'900',align:'right',width:129});
 g.lineWidth=1.5;hLine(g,134,11,229);
 write(g,'Хранить:',13,146,{size:10.5,min:9.3,weight:'800',width:82});
 write(g,p.storage,228,146,{size:13,min:10,weight:'900',align:'right',width:129});
 return c;
}

function haccpKey(p){return 'farukh-print:haccp-batch:v1:'+encodeURIComponent(workerLoggedIn?.point||'local')+':'+p.id}
function haccpSaved(p){try{return JSON.parse(localStorage.getItem(haccpKey(p))||'null')}catch{return null}}
function haccpStockDraft(p){return haccpDraft?.id===p.id&&typeof haccpDraft.stockStart==='string'?haccpDraft:null}
function haccpStockBatch(p){
 const start=new Date(haccpStockDraft(p)?.stockStart||'').getTime();
 if(!Number.isFinite(start))throw Error('Укажи дату и время приготовления раствора.');
 if(start>Date.now())throw Error('Дата приготовления раствора не может быть в будущем.');
 const end=HACCP.deadline(HACCP.getTemplate(p),start,null);
 if(end<=Date.now())throw Error('Срок этой партии истёк. Проверь дату приготовления.');
 return {start,end,limit:null};
}
function haccpBatch(p){
 if(haccpStockDraft(p)){try{return haccpStockBatch(p)}catch{return null}}
 return haccpDraft?.id===p.id?haccpDraft.batch:haccpSaved(p);
}
function haccpNew(p){
 haccpDraft={id:p.id,batch:null};
 if(HACCP.getTemplate(p).mode==='stock')haccpDraft.stockStart=nowLocal();
 $('haccp-limit').value='';
}
function prepareHaccp(p){
 const t=HACCP.getTemplate(p);if(t.mode==='place')return;
 let b=haccpStockDraft(p)?haccpStockBatch(p):haccpBatch(p);
 if(!b){const start=Date.now(),limit=new Date($('haccp-limit').value).getTime();b={start,end:HACCP.deadline(t,start,limit),limit:Number.isFinite(limit)?limit:null};}
 if(!Number.isFinite(b.start)||!Number.isFinite(b.end)||b.end<=Date.now())throw Error('Срок этой порции истёк. Приготовь новую и нажми «Новая порция / заполнение».');
 // Persist before dispatch: cancelled or failed printing must not extend dates.
 localStorage.setItem(haccpKey(p),JSON.stringify(b));haccpDraft=null;
 $('printed-at').value=new Date(b.start-new Date(b.start).getTimezoneOffset()*60000).toISOString().slice(0,16);
}
function haccpControls(p){
 const yes=isHaccp(p),box=$('haccp-controls');if(!box)return;
 box.hidden=!yes;
 if($('printed-at')?.parentElement)$('printed-at').parentElement.hidden=yes;
 if($('printed-at-now'))$('printed-at-now').hidden=yes;
 if(!yes)return;
 const t=HACCP.getTemplate(p),b=haccpBatch(p),limited=['shift','replacement'].includes(t.mode);
 $('haccp-new').hidden=t.mode==='place';
 const start=$('haccp-start'),startField=$('haccp-start-field'),draft=haccpStockDraft(p);
 if(start&&startField){
  startField.hidden=t.mode!=='stock'||(!draft&&!b);
  start.disabled=!draft;
  start.max=nowLocal();
  const value=draft?draft.stockStart:b?new Date(b.start-new Date(b.start).getTimezoneOffset()*60000).toISOString().slice(0,16):'';
  if(start.value!==value)start.value=value;
 }
 $('haccp-limit-field').hidden=!limited;
 $('haccp-limit-title').textContent=t.mode==='shift'?'Окончание текущей смены':'Заводской срок годности (с упаковки)';
 $('haccp-limit').disabled=!!b;
 if(b?.limit)$('haccp-limit').value=new Date(b.limit-new Date(b.limit).getTimezoneOffset()*60000).toISOString().slice(0,16);
 $('haccp-help').textContent=t.mode==='place'?'Маркировка места хранения.':t.mode==='stock'?'Отдельный запас раствора, 21 день. Печатай при приготовлении. Концентрация и режим обработки — по инструкции средства.':t.mode==='shift'?'Отдельная порция для замачивания. Укажи конец смены. Режим обработки — по инструкции средства.':'30 дней — срок замены, заданный владельцем, не подтверждённый срок производителя. Укажи заводской срок; если после вскрытия он короче — укажи более раннюю дату. DECO S9: название сохранено со слов владельца.';
}
function drawHaccp(p,scale,vector=false){
 const {c,g}=canvasBase(464,320,scale,vector),t=HACCP.getTemplate(p);
 const rows=HACCP.rows(t,haccpBatch(p),formatted);
 rect(g,7,7,450,306);const heights=rows.map((_,i)=>i===0?58:i===1?48:(306-106)/(rows.length-2));
 let y=7;
 rows.forEach((s,i)=>{const h=heights[i];if(i)hLine(g,y,7,457);write(g,s,232,y+h/2,{width:432,size:i===0?34:i===1?23:19,min:12,align:'center',weight:i<2?'900':'600'});y+=h;});
 return c;
}
function makePreview(scale=1,vector=false){
 const p=current();if(!p){previewError='';return null}
 if(isHaccp(p)){if(haccpStockDraft(p))haccpStockBatch(p);return drawHaccp(p,scale,vector);}
 if(p.needsReview||!str(p.storage)||!Number.isInteger(p.hours)||p.hours<=0){
   throw Error('Срок и условия хранения не подтверждены. Укажи их по ТТК или маркировке изготовителя и подтверди.');
 }
 if(p.kind==='ready'&&!str(p.composition))throw Error('Для готового блюда не заполнен состав. Обратись к управляющему.');
 const when=new Date($('printed-at').value).getTime();
 if(!Number.isFinite(when))throw Error(p.prepEvent==='opened'?'Укажи дату и время вскрытия.':p.prepEvent==='thawed'?'Укажи дату и время разморозки.':'Укажи дату и время изготовления.');
 return kind==='ready'?drawReady(p,when,scale,vector):drawPrep(p,when,str($('point-name').value)||p.point,scale,vector);
}
function makeSVG(){
 const surface=makePreview(1,true);
 return surface?.toSVG()||null;
}
function updatePreview(){
 const p=current();
 const qr=$('preview-product-qr');if(qr)qr.hidden=!p||p.publicPreview;
 const guestHint=$('guest-label-date-hint');if(guestHint)guestHint.hidden=!p?.publicPreview;
 const panel=$('printing-panel');if(panel)panel.dataset.previewOnly=String(!!p?.publicPreview);
 const advice=$('preview-advice');if(advice)advice.disabled=!!p?.publicPreview;
 const storage=$('preview-storage');if(storage){
  storage.hidden=!p;
  $('preview-storage-value').textContent=p?productStorageSummary(p):'';
  storage.dataset.review=String(!!p&&(p.needsReview||(!isHaccp(p)&&(!Number.isInteger(p.hours)||p.hours<=0||!str(p.storage)))));
 }
 const dateField=$('printed-at').parentElement;
 if(dateField&&dateField.firstChild?.nodeType===Node.TEXT_NODE){
  dateField.firstChild.textContent=(p?.kind==='prep'&&p.prepEvent==='thawed'?'Дата и время разморозки':p?.kind==='prep'&&p.prepEvent==='opened'?'Дата и время вскрытия':'Дата и время изготовления');
 }
 haccpControls(p);$('no-preview').hidden=!!p;$('preview-canvas').hidden=true;
 const vectorHost=$('preview-svg');if(vectorHost)vectorHost.hidden=true;
 $('print-now').disabled=!canPrint()||!p||p.publicPreview;
 $('fix-label').hidden=!p||!p.needsReview||!canManage();
 updatePrintAccessUI();
 if(!p){if(!quickReporting)status('Выбери товар из списка.');return}
 try{
  if(window.FarukhLabelSVG&&vectorHost){
   // True resolution-independent vector SVG; no bitmap scaling in the preview.
   vectorHost.replaceChildren(window.FarukhLabelSVG.element(makeSVG()));
   vectorHost.hidden=false;
  }else{
   const canvas=makePreview(3);const prev=$('preview-canvas');
   prev.width=canvas.width;prev.height=canvas.height;
   const pg=prev.getContext('2d');pg.clearRect(0,0,prev.width,prev.height);
   pg.drawImage(canvas,0,0);prev.hidden=false;
  }
  previewError='';$('no-preview').textContent='Выбери товар для просмотра';
  // Recheck the UI against this valid preview, not the previous product’s error.
  updatePrintAccessUI();
  if(!quickReporting)status(canPrint()?(native?'Готово. Bluetooth-печать из приложения.':'Готово. Браузер откроет системную печать.'):'Просмотр этикетки. Для печати войди под логином сотрудника.');
 }catch(e){
  previewError=e.message;$('preview-canvas').hidden=true;
  if(vectorHost){vectorHost.hidden=true;vectorHost.replaceChildren()}
  $('no-preview').hidden=false;
  $('no-preview').textContent=e.message;
  if(!quickReporting)status('Проверь данные: '+e.message,true);$('print-now').disabled=true
 }
}
function tspl(canvas,copies,{legacy30=false}={}){
 const w=canvas.width,h=canvas.height;
 if(!((w===464&&h===320)||(w===240&&h===160)))throw Error('Неподдерживаемый формат этикетки.');
 const info=canvas.getContext('2d').getImageData(0,0,w,h).data;
 if(legacy30&&!(w===240&&h===160))throw Error('Совместимость допустима только для этикетки 30 × 20 мм.');
 const rowBytes=legacy30?31:w/8;
 const bitmap=new Uint8Array(rowBytes*h);bitmap.fill(255);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4;
  if((info[i]*299+info[i+1]*587+info[i+2]*114)/1000<164&&info[i+3]>80)bitmap[y*rowBytes+(x>>3)]&=~(128>>(x&7));
 }
 const mm=w===464?'58 mm,40 mm':(legacy30?'31 mm,20 mm':'30 mm,20 mm');
 const prefix=new TextEncoder().encode('\r\nSIZE '+mm+'\r\nGAP 2 mm,0 mm\r\nSPEED 3\r\nDENSITY 8\r\nDIRECTION 0,0\r\nREFERENCE 0,0\r\nCLS\r\nBITMAP 0,0,'+rowBytes+','+h+',0,');
 const suffix=new TextEncoder().encode('\r\nPRINT 1,'+copies+'\r\n');
 const result=new Uint8Array(prefix.length+bitmap.length+suffix.length);
 result.set(prefix);result.set(bitmap,prefix.length);result.set(suffix,prefix.length+bitmap.length);return result;
}
function toBase64(bytes){
 let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text);
}
function job(){
 const p=current();if(!p)throw Error('Выбери товар.');
 const copies=Number($('copies').value);
 if(!Number.isInteger(copies)||copies<1||copies>20)throw Error('Количество — от 1 до 20.');
 // The native printer always rasterizes the approved SVG at the exact 203-dpi
 // bitmap size. Avoid drawing the same label to a disposable canvas first.
 const svg=window.FarukhLabelSVG?makeSVG():null;
 let canvas;
 if(native&&svg&&typeof window.FarukhLabelSVG?.rasterize==='function'){
  canvas=document.createElement('canvas');
  canvas.width=kind==='ready'?464:240;
  canvas.height=kind==='ready'?320:160;
 }else canvas=makePreview();
 return {canvas,svg,copies};
}
function browserPrint({canvas,svg,copies}){
 const paper=$('print-paper');paper.replaceChildren();
 const width=canvas.width===464?58:30,height=canvas.height===320?40:20;
 const printStyle=$('print-size-style')||node('style');printStyle.id='print-size-style';
 printStyle.textContent='@media print{@page{size:'+width+'mm '+height+'mm;margin:0}.paper-only{width:'+width+'mm!important}.paper-only .print-label,.paper-only svg,.paper-only img{width:'+width+'mm!important;height:'+height+'mm!important}}';
 if(!printStyle.parentElement)document.head.append(printStyle);
 if(svg&&window.FarukhLabelSVG){
  // Browser print and PDF keep paths and text as actual SVG vectors.
  for(let i=0;i<copies;i++){
   const label=node('div','print-label');
   label.append(window.FarukhLabelSVG.element(svg));
   paper.append(label);
  }
 }else{
  const highRes=makePreview(3),url=highRes.toDataURL('image/png');
  for(let i=0;i<copies;i++){const img=node('img');img.src=url;img.alt='Этикетка';paper.append(img)}
 }
 window.print();
}
async function doPrint(forceSystem=false,waitForAck=false){
 if(busy)return false;
 // Refresh the time immediately before printing unless manually fixed.
 refreshPrintedAt();
 const startedAt=Date.now();
 let authorizationMs=0,rasterMs=0;
 let rasterTask=null;
 let value,printProduct,dateValue;try{
  requirePrintAccess();
  if(localStorage.getItem('farukh-print:staff-managed:v1')==='1'){
   const point=window.FARUKH_PRINT_STAFF_API?.point();
   if(!point)throw Error('Сначала войди под своим логином в разделе «Доступ сотрудников».');
   $('point-name').value=point;
  }
  if(isHaccp(current())){prepareHaccp(current());updatePreview();}
  value=job();
  printProduct=current();dateValue=$('printed-at').value;
  const key=printProduct.kind+'|'+printProduct.id+'|'+dateValue+'|'+value.copies;
  if(native&&!forceSystem&&lastSuccessfulTransfer?.key===key&&Date.now()-lastSuccessfulTransfer.at<12000){
   if(!confirm('Такая же этикетка уже отправлена менее 12 секунд назад. Напечатать повторно?')){quickReporting=false;return false;}
  }
  value.transferKey=key;
  // Prepare the exact label while the server checks this employee's rights.
  // No printer output is permitted until the server returns authorization.
  if(native&&!forceSystem&&value.svg&&typeof window.FarukhLabelSVG?.rasterize==='function'){
   const startRaster=Date.now();
   rasterTask=Promise.resolve().then(()=>window.FarukhLabelSVG.rasterize(value.svg,value.canvas.width,value.canvas.height))
    .then(canvas=>({canvas,elapsed:Date.now()-startRaster}),error=>({error,elapsed:Date.now()-startRaster}));
  }
 }catch(e){status(e.message,true);quickReporting=false;return false}
 busy=true;updatePrintAccessUI();
 try{
  requirePrintAccess();
  if(localStorage.getItem('farukh-print:staff-managed:v1')==='1'){
   const api=window.FARUKH_PRINT_STAFF_API;
   if(!api)throw Error('Проверка сотрудников ещё не загрузилась. Закрой и открой приложение.');
   status('Проверяю доступ к печати…');
   const beginAuth=Date.now();
   const authorized=await api.authorize({...value,product:printProduct,dateValue});
   authorizationMs=Date.now()-beginAuth;
   activePrintEvent=authorized.eventId||null;
  }
  requirePrintAccess();
  if(!native||forceSystem){
   browserPrint(value);busy=false;updatePrintAccessUI();
   if(activePrintEvent)void window.FARUKH_PRINT_STAFF_API?.reportPrint(activePrintEvent,'system','Открыт системный диалог, не факт печати.');
   activePrintEvent=null;saveLast(printProduct,value.copies);
   status('Открыт системный диалог печати. Физическая печать не подтверждена.');quickReporting=false;return true;
  }
  // V3 BT receives the SAME SVG rasterized only at the physical 203-dpi grid.
  if(rasterTask){
   const rendered=await rasterTask;
   rasterMs=rendered.elapsed;
   if(rendered.error)throw rendered.error;
   value.canvas=rendered.canvas;
  }else if(value.svg&&window.FarukhLabelSVG?.rasterize){
   const beforeRaster=Date.now();
   value.canvas=await window.FarukhLabelSVG.rasterize(value.svg,value.canvas.width,value.canvas.height);
   rasterMs=Date.now()-beforeRaster;
  }
  requirePrintAccess();
  const legacy=legacyNative30Transport&&value.canvas.width===240;
  pendingNativePrint={...value,legacy,eventId:activePrintEvent,product:printProduct,
   startedAt,authorizationMs,rasterMs};activePrintEvent=null;
  status(legacy?'Печатаю 30-мм макет в режиме совместимости старого Android-приложения…':'Передаю этикетку на Bluetooth-принтер V3 BT…');
  // The native callback resolves the promise only after Android replies.
  // Batch mode processes one product at a time; never auto-retries failures.
  const packet={type:'print',tspl:toBase64(tspl(value.canvas,value.copies,{legacy30:legacy}))};
  if(!waitForAck){sendNative(packet);return true}
  return await new Promise((resolve,reject)=>{
   nativePrintResolver=resolve;
   try{sendNative(packet)}
   catch(e){nativePrintResolver=null;reject(e)}
  });
 }catch(e){
  const id=activePrintEvent||pendingNativePrint?.eventId;
  if(id)void window.FARUKH_PRINT_STAFF_API?.reportPrint(id,'failed',e.message);
  activePrintEvent=null;busy=false;pendingNativePrint=null;updatePrintAccessUI();
  status('Печать не выполнена: '+e.message,true);quickReporting=false;
  return false;
 }
}
function choosePrinter(){
 if(!canPrint()){status('Для подключения принтера сначала войди под логином сотрудника.',true);return}
 if(!native){status('Прямое подключение доступно в Android-приложении FARUKH PRINT. В браузере используй системную печать.');return}
 if(busy)return;busy=true;pendingNativePrint=null;status('Выбери Printer001 в списке Bluetooth-устройств…');
 try{sendNative({type:'select'})}catch(e){busy=false;status('Ошибка: '+e.message,true)}
}
if(native){
 window.FarukhPrinter.onmessage=event=>{
  let answer;
  try{answer=JSON.parse(event.data)}catch{answer={ok:false,message:'Не удалось прочитать ответ Android.'}}
  // Retry ONLY after native rejected the TSPL header, before any Bluetooth
  // transmission took place. Never retry failures that may have printed.
  const oldValidator=answer.ok===false&&/размер должен быть\s*58\s*[×x]\s*40\s*или\s*31\s*[×x]\s*20/i.test(String(answer.message||''));
  if(oldValidator&&pendingNativePrint?.canvas.width===240&&!pendingNativePrint.legacy){
   const job=pendingNativePrint;
   try{
    const bytes=tspl(job.canvas,job.copies,{legacy30:true});
    legacyNative30Transport=true;
    pendingNativePrint={...job,legacy:true};
    status('Обнаружена старая версия FARUKH PRINT. Повторяю через совместимый протокол 31 мм; изображение остаётся шириной 30 мм. Проверь первую наклейку.');
    sendNative({type:'print',tspl:toBase64(bytes)});
    return;
   }catch(e){answer={ok:false,message:'Ошибка режима совместимости: '+e.message}}
  }
  busy=false;
  if(pendingNativePrint?.eventId)void window.FARUKH_PRINT_STAFF_API?.reportPrint(pendingNativePrint.eventId,answer.ok?'sent':'failed',answer.message||'');
  if(answer.ok&&pendingNativePrint?.product){
   saveLast(pendingNativePrint.product,pendingNativePrint.copies);
   lastSuccessfulTransfer={key:pendingNativePrint.transferKey,at:Date.now()};
  }
  if(answer.ok&&pendingNativePrint?.legacy){
   status(String(answer.message||'Этикетка отправлена.')+' Режим совместимости со старым APK: макет 30 мм в транспортном поле 31 мм. Проверь выравнивание первой наклейки.');
  }else if(answer.ok&&pendingNativePrint?.startedAt){
   const total=((Date.now()-pendingNativePrint.startedAt)/1000).toFixed(1);
   const auth=(pendingNativePrint.authorizationMs/1000).toFixed(1);
   const render=(pendingNativePrint.rasterMs/1000).toFixed(1);
   status(String(answer.message||'Задание отправлено.')+
    ' · Всего '+total+' с (проверка '+auth+' с, подготовка '+render+' с).');
  }else status(answer.message,answer.ok===false);
  quickReporting=false;pendingNativePrint=null;
  updatePrintAccessUI();
  if(nativePrintResolver){const resolve=nativePrintResolver;nativePrintResolver=null;resolve(answer.ok===true)}
 };
}
// Saved owner artwork is deliberately separate from food-product templates.
// Keep the existing TSPL transport, staff authentication and native callback.
window.FARUKH_PRINT_CUSTOM_BRIDGE={
 canManage,canPrint,
 open:()=>{closeWorkerPreview();show('custom-labels')},
 close:()=>{show('home');renderHome()},
 async print(customCanvas,customCopies,meta){
  if(busy)throw Error('Принтер занят другим заданием.');
  requirePrintAccess();
  if(!customCanvas||!((customCanvas.width===464&&customCanvas.height===320)
    ||(customCanvas.width===240&&customCanvas.height===160)))throw Error('Размеры макета не совпадают с форматом принтера.');
  if(!Number.isInteger(customCopies)||customCopies<1||customCopies>20)throw Error('Количество копий: 1–20.');
  if((meta?.format==='58x40')!==(customCanvas.width===464))throw Error('Размер макета изменился. Обнови предпросмотр.');
  if(!meta?.name||!meta?.id)throw Error('Сначала сохрани макет.');
  busy=true;updatePrintAccessUI();
  let eventId=null;
  try{
   const auth=await window.FARUKH_PRINT_STAFF_API?.authorizeCustom({
    id:meta.id,name:meta.name,format:meta.format,copies:customCopies,point:window.FARUKH_PRINT_STAFF_API?.point()
   });
   if(!auth?.ok)throw Error('Проверка прав печати не завершена.');
   eventId=auth.eventId||null;
   requirePrintAccess();
   if(!native){
    const paper=$('print-paper');paper.replaceChildren();
    const width=customCanvas.width===464?58:30,height=customCanvas.height===320?40:20;
    const printStyle=$('print-size-style')||node('style');
    printStyle.id='print-size-style';
    printStyle.textContent='@media print{@page{size:'+width+'mm '+height+'mm;margin:0}.paper-only{width:'+width+'mm!important}.paper-only img{width:'+width+'mm!important;height:'+height+'mm!important}}';
    if(!printStyle.parentElement)document.head.append(printStyle);
    const url=customCanvas.toDataURL('image/png');
    for(let i=0;i<customCopies;i++){const img=node('img');img.src=url;img.alt='Моя этикетка';paper.append(img);}
    window.print();
    if(eventId)void window.FARUKH_PRINT_STAFF_API?.reportPrint(eventId,'system','Открыт системный диалог для пользовательского макета.');
    eventId=null;
    return true;
   }
   const bytes=tspl(customCanvas,customCopies,{legacy30:legacyNative30Transport&&customCanvas.width===240});
   pendingNativePrint={
    canvas:customCanvas,copies:customCopies,legacy:legacyNative30Transport&&customCanvas.width===240,
    custom:true,eventId,startedAt:Date.now(),authorizationMs:0,rasterMs:0
   };
   eventId=null; // Native callback owns the audit until the transport responds.
   status('Передаю сохранённый макет по Bluetooth…');
   const confirmed=await new Promise((resolve,reject)=>{
    const cb=answer=>{clearTimeout(timer);resolve(answer);};
    const timer=setTimeout(()=>{
     if(nativePrintResolver===cb)nativePrintResolver=null;
     const pending=pendingNativePrint;
     if(pending?.custom){
      if(pending.eventId)void window.FARUKH_PRINT_STAFF_API?.reportPrint(pending.eventId,'failed','Нет ответа от Bluetooth. Печать может быть выполнена.');
      pendingNativePrint=null;busy=false;updatePrintAccessUI();
     }
     resolve(false);
    },30000);
    nativePrintResolver=cb;
    try{sendNative({type:'print',tspl:toBase64(bytes)});}
    catch(e){clearTimeout(timer);nativePrintResolver=null;reject(e);}
   });
   return confirmed===true;
  }catch(e){
   if(eventId)void window.FARUKH_PRINT_STAFF_API?.reportPrint(eventId,'failed',e.message);
   if(pendingNativePrint?.custom){if(pendingNativePrint.eventId)void window.FARUKH_PRINT_STAFF_API?.reportPrint(pendingNativePrint.eventId,'failed',e.message);pendingNativePrint=null;}
   throw e;
  }finally{if(!pendingNativePrint){busy=false;updatePrintAccessUI();}}
 }
};

function renderBatchToolbar(){
 const toggle=$('pro-batch-toggle'),bar=$('pro-batch-actions');
 if(!toggle||!bar)return;
 toggle.textContent=batchMode?'✕ Завершить выбор':'☷ Пакетная печать';
 toggle.disabled=batchRunning||!canPrint();
 toggle.setAttribute('aria-pressed',String(batchMode));
 bar.hidden=!batchMode;
 $('pro-batch-count').textContent='Выбрано '+batchSelection.size+' из 10';
 $('pro-batch-start').disabled=batchRunning||batchSelection.size===0||!native||!canPrint();
 $('pro-batch-start').textContent=batchRunning?'Печать пакета…':'Печатать '+batchSelection.size+' позиций';
}
function batchReady(p){
 return p&&p.kind===kind&&!p.needsReview&&!isHaccp(p)&&Number.isSafeInteger(p.hours)&&p.hours>0&&!!str(p.storage);
}
async function runBatchPrint(){
 if(!canPrint()){status('Пакетная печать доступна только после входа сотрудника.',true);return}
 if(batchRunning||busy||!native||!batchSelection.size)return;
 const jobs=[...batchSelection].map(id=>products.find(p=>p.id===id)).filter(Boolean);
 const wrong=jobs.filter(p=>!batchReady(p));
 if(wrong.length){status('Нельзя печатать пакет: '+wrong.map(p=>p.name).join(', ')+'. Проверь сроки и разрешения.',true);return;}
 if(Number($('copies').value)!==1){
  status('Для пакетной печати укажи 1 экземпляр: каждый товар — отдельная этикетка.',true);return;
 }
 const when=$('printed-at').value||nowLocal();
 if(!confirm('Отправить '+jobs.length+' отдельных заданий на V3 BT? Все товары получат дату '+when+
  '. Подтверди, что у всех выбранных заготовок действительно одинаковое время изготовления / разморозки. После ошибки пакет остановится.'))return;
 batchRunning=true;renderBatchToolbar();
 let done=0;
 try{
  for(const p of jobs){
   if(!batchReady(p))break;
   if(!canPrint()){status('Сеанс сотрудника завершён. Пакет остановлен.',true);break;}
   selected=p.id;haccpDraft=null;$('haccp-limit').value='';
   $('printed-at').value=when;$('copies').value='1';
   if(kind==='prep')$('point-name').value=window.FARUKH_PRINT_STAFF_API?.point()||p.point||'';
   // Server checks employee and catalog revision for EVERY packet separately.
   updatePreview();
   if(previewError){status('Пакет остановлен: '+previewError,true);break;}
   status('Задание '+(done+1)+'/'+jobs.length+': '+p.name);
   const success=await doPrint(false,true);
   if(!success){status('Пакет остановлен после '+done+' успешных передач. Проверь принтер перед повтором.',true);break;}
   done++;
  }
  if(done===jobs.length)status('Все '+done+' заданий переданы V3 BT. Проверь фактический выход этикеток.');
 }finally{
  batchRunning=false;batchMode=false;batchSelection.clear();renderCatalog();
 }
}
function exportDB(){
 if(!canManage())return;
 const output={format:'farukh-print-catalog-v1',createdAt:new Date().toISOString(),products};
 const blob=new Blob([JSON.stringify(output,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob);const link=node('a');link.href=url;link.download='farukh-print-backup-'+new Date().toISOString().slice(0,10)+'.json';
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
async function importDB(ev){
 if(!canManage())return;
 const file=ev.target.files?.[0];ev.target.value='';if(!file)return;
 if(file.size>5*1024*1024){alert('Файл базы слишком большой (лимит 5 МБ).');return}
 try{
  const payload=JSON.parse(await file.text());
  if(payload.format!=='farukh-print-catalog-v1'||!Array.isArray(payload.products)||payload.products.length>1000)throw Error('Неверный формат базы FARUKH PRINT.');
  const items=[];const used=new Set();
  for(const p of payload.products){
   if(!p||!['ready','prep'].includes(p.kind)||typeof p.name!=='string'||!str(p.name))throw Error('Не все товары имеют названия.');
   if(p.template){const t=HACCP?.getTemplate(p);if(!t)throw Error('Неизвестная этикетка ХАССП');items.push({...t,id:p.id||makeId()});continue;}
   if(!p.needsReview&&(!str(p.storage)||!Number.isSafeInteger(p.hours)||p.hours<1||p.hours>8760))throw Error('Не все действующие этикетки имеют подтверждённый срок и хранение.');
   if(p.photo&&!window.FarukhPrintPhotos?.isPhoto(p.photo))throw Error('Некорректный формат фотографии.');
   if(p.kind==='ready'&&(!str(p.composition)||!['p','f','c','kcal','weight','tolerance'].every(k=>typeof p[k]==='number'&&Number.isFinite(p[k]))))throw Error('Ошибка состава, веса или КБЖУ.');
   const key=p.kind+'|'+p.name.toLocaleLowerCase('ru');if(used.has(key))throw Error('В резервной копии есть дублирующиеся товары.');used.add(key);
   items.push({...p,id:makeId(),name:p.name.slice(0,90),storage:p.storage.slice(0,60),composition:str(p.composition).slice(0,600),point:str(p.point).slice(0,40)});
  }
  if(cloudPaired||!canManage()){alert('Импорт базы доступен только владельцу после входа в FARUKH AI.');return}
  if(!confirm('Заменить текущую базу из '+products.length+' товаров на '+items.length+' товаров из резервной копии?'))return;
  const old=products;products=items;if(!save()){products=old;return}
  selected=null;renderManage();alert('Готово! Импортировано '+items.length+' товаров.');
 }catch(e){alert('Не удалось загрузить базу: '+e.message)}
}
window.FARUKH_PRINT_PRO_SCAN={
 find:(value)=>{
  const token=str(value);
  if(!token||token.length>512)return null;
  const key=token.replace(/^farukh-print:(?:product:)?/i,'').replace(/^FP\|/i,'').trim().toLocaleLowerCase('ru');
  return listingProducts().find(p=>!p.publicPreview&&p.id.toLocaleLowerCase('ru')===key)
   ||listingProducts().find(p=>!p.publicPreview&&p.name.toLocaleLowerCase('ru')===key)||null;
 },
 select:p=>{
  if(!p||p.publicPreview||!listingProducts().some(x=>!x.publicPreview&&x.id===p.id&&x.kind===p.kind))return false;
  openCatalog(p.kind);selected=p.id;
  if(p.kind==='prep')$('point-name').value=window.FARUKH_PRINT_STAFF_API?.point()||p.point||'';
  renderCatalog();openWorkerPreview();return true;
 }
};
window.FARUKH_PRINT_SYNC_API={
 get:()=>structuredClone(products),
 setPaired:yes=>{
  cloudPaired=!!yes;
  if(cloudPaired){ownerCatalogue=null;guestPreparations=null;ownerApproved=false;}
  if($('add-item'))$('add-item').disabled=cloudPaired;
  $('use-premium-template').disabled=cloudPaired||isManaged();
  $('home-premium-template').hidden=cloudPaired||isManaged();
  $('use-premium-prep').disabled=cloudPaired||isManaged();
  $('home-premium-prep').hidden=cloudPaired||isManaged();
  if($('load-starter-prep'))$('load-starter-prep').disabled=cloudPaired;
  if($('import-db'))$('import-db').disabled=cloudPaired;
  if(!$('manage').hidden)renderManage();
 },
 replace:newProducts=>{
  window.FARUKH_PRINT_STAFF_API?.clearPrepared?.();
  if(!Array.isArray(newProducts)||newProducts.length>1000||newProducts.some(p=>!p||!['ready','prep'].includes(p.kind)||typeof p.name!=='string'||(p.photo&&!window.FarukhPrintPhotos?.isPhoto(p.photo))))throw Error('Получена повреждённая облачная база.');
  const old=products;products=structuredClone(newProducts);
  if(!save()){products=old;throw Error('Невозможно сохранить базу на Android.')}
  renderHome();
  batchMode=false;batchSelection.clear();
  if(!$('catalog').hidden)renderCatalog();
  if(!$('manage').hidden)renderManage();
 }
};
function boot(){
 import('/farukh-print/broth-photo.js?v=1').then(m=>{bundledBrothPhoto=m.photo;if(!$('home').hidden)homeFeatureArt();if(!$('catalog').hidden)renderCatalog();if(isManaged()||cloudPaired)return;const marker='farukh-print:import:'+m.version;if(localStorage.getItem(marker))return;products=m.merge(products);if(save())localStorage.setItem(marker,'1');renderHome();if(!$('catalog').hidden)renderCatalog();}).catch(e=>status('Фото: '+e.message,true));
 import('/farukh-print/supplemental-photos.js?v=1').then(m=>{bundledPrepPhotos=m;if(!$('home').hidden)homeFeatureArt();if(!$('catalog').hidden)renderCatalog();if(isManaged()||cloudPaired)return;const marker='farukh-print:import:'+m.version;if(localStorage.getItem(marker))return;products=m.merge(products);if(save())localStorage.setItem(marker,'1');renderHome();if(!$('catalog').hidden)renderCatalog();}).catch(e=>status('Фото: '+e.message,true));
 import('/farukh-print/haccp-catalog.js?v=2').then(m=>{HACCP=m;if(!isManaged()&&!cloudPaired&&!localStorage.getItem('farukh-print:import:'+m.version)){products=m.merge(products);if(save())localStorage.setItem('farukh-print:import:'+m.version,'1');}renderHome();if(!$('catalog').hidden)renderCatalog();}).catch(e=>status('ХАССП: '+e.message,true));
 importReadyCatalog();
 load();
 renderHome();$('printed-at').value=nowLocal();
 renderWorker();
 window.addEventListener('farukh-print-staff-changed',e=>updateWorkerSession(e.detail?.staff||null));
 window.addEventListener('farukh-print-sync-status',e=>{
   const data=e.detail||{};
   $('worker-sync-status').textContent=data.message||'Каталог: ожидание связи';
   const healthy=data.state==='ready'&&data.connected===true;
   $('worker-dashboard').dataset.sync=healthy?'ready':'warning';
   $('catalog-online').hidden=!healthy||!workerLoggedIn;
   $('catalog-online').title=healthy?$('worker-sync-status').textContent:'';
   window.FARUKH_PRINT_STAFF_API?.clearPrepared?.();
   updatePrintAccessUI();
 });
 for(const [button,panel] of [['catalog-filter-open','catalog-filters'],['catalog-more-open','catalog-actions']]){
  const dialog=$(panel);
  $(button).onclick=()=>{closeWorkerPreview();if(!dialog.hasAttribute('open'))dialog.showModal();};
  dialog.querySelector('[data-catalog-close]').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{if(!$('catalog').hidden)$(button).focus({preventScroll:true})});
 }
 $('worker-fav-filter').onclick=()=>{favoritesOnly=!favoritesOnly;renderCatalog()};
 $('worker-repeat').onclick=()=>{if($('catalog-actions').hasAttribute('open'))$('catalog-actions').close();void repeatLast();};
 $('worker-ready-tab').onclick=()=>openCatalog('ready');
 $('worker-prep-tab').onclick=()=>openCatalog('prep');
 $('worker-refresh').onclick=()=>{
  $('worker-dashboard').dataset.sync='warning';$('catalog-online').hidden=true;
  const api=window.FARUKH_PRINT_DEVICE_SYNC;
  if(!api){$('worker-sync-status').textContent='Обновление недоступно: проверь подключение устройства';return}
  if(!api.state().connected){
   $('worker-sync-status').textContent='Нет подключения к управляющему центру. Попроси владельца привязать устройство.';
   return;
  }
  $('worker-sync-status').textContent='Загружаю товары из FARUKH AI…';
  void api.refresh();
 };
 $('worker-close-preview').onclick=closeWorkerPreview;
 const qrButton=$('preview-product-qr');
 if(qrButton)qrButton.onclick=()=>{
  const p=current(),scanner=window.FARUKH_PRINT_PRO_SCANNER;
  if(p&&!p.publicPreview&&typeof scanner?.showCode==='function')scanner.showCode(p);
 };
 if($('preview-advice'))$('preview-advice').onclick=()=>{const p=current();if(p&&!p.publicPreview)openProductAdvice(p);};
 $('worker-preview-backdrop').onclick=closeWorkerPreview;
 $('choose-ready').onclick=()=>openCatalog('ready');$('choose-prep').onclick=()=>openCatalog('prep');
 $('manage-from-home').onclick=()=>openManage('ready');$('open-settings').onclick=()=>openManage('ready');
 $('print-nav-home').onclick=()=>{closeWorkerPreview();show('home');renderHome()};
 $('print-nav-prep').onclick=()=>openCatalog('prep');
 $('print-nav-ready').onclick=()=>openCatalog('ready');
 if($('print-nav-custom'))$('print-nav-custom').onclick=()=>$('choose-custom').click();
 $('go-home').onclick=()=>{show('home');renderHome()};
 if($('fp-service-open'))$('fp-service-open').onclick=()=>{closeWorkerPreview();show('service-settings');};
 if($('fp-service-back'))$('fp-service-back').onclick=()=>$('go-home').click();
 $('catalog-back').onclick=()=>{show('home');renderHome()};$('manage-back').onclick=()=>{show('home');renderHome()};
 let searchDebounce=0;
 $('catalog-search').addEventListener('input',()=>{clearTimeout(searchDebounce);searchDebounce=setTimeout(renderCatalog,110)});
 if($('catalog-reset'))$('catalog-reset').onclick=()=>{
  clearTimeout(searchDebounce);
  $('catalog-search').value='';activeCategory='';favoritesOnly=false;selected=null;
  closeWorkerPreview();renderCatalog();
 };
 $('pro-batch-toggle').onclick=()=>{
  if(!canPrint()||batchRunning||busy)return;
  if($('catalog-actions').hasAttribute('open'))$('catalog-actions').close();
  batchMode=!batchMode;batchSelection.clear();renderCatalog();
 };
 $('pro-batch-clear').onclick=()=>{batchSelection.clear();renderCatalog()};
 $('pro-batch-start').onclick=()=>void runBatchPrint();
 $('pro-qr-open').onclick=()=>{
  const scanner=window.FARUKH_PRINT_PRO_SCANNER;
  if(typeof scanner?.open!=='function'){status('QR-сканер ещё не загрузился. Обнови FARUKH PRINT.',true);return;}
  scanner.open();
 };
 $('printed-at').addEventListener('input',()=>{autoPrintedAt=false;updatePreview()});
 $('printed-at-now').onclick=()=>{autoPrintedAt=true;$('printed-at').value=nowLocal();updatePreview()};
 // Re-validate an open roll proactively, so the print button never relies on
 // an expired 12-second staff grant after the cook pauses for a few minutes.
 setInterval(()=>{
  if(!document.hidden&&document.body.classList.contains('worker-preview-open')
     &&!$('catalog').hidden&&!busy&&!batchRunning)prepareFastPrint();
 },4000);
 let prepareTimer;
 $('copies').addEventListener('input',()=>{const p=current(),n=Number($('copies').value);if(p&&Number.isInteger(n)&&n>=1&&n<=20)setCardCopies(p,n);window.FARUKH_PRINT_STAFF_API?.clearPrepared?.();clearTimeout(prepareTimer);prepareTimer=setTimeout(prepareFastPrint,220)});
 setInterval(refreshPrintedAt,20_000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshPrintedAt()});
 window.addEventListener('pageshow',refreshPrintedAt);
 $('haccp-new').onclick=()=>{const p=current();if(!isHaccp(p))return;if(!confirm('Начать новую порцию для этой ёмкости? Нажимай только после приготовления или заполнения.'))return;haccpNew(p);updatePreview();
  if(haccpStockDraft(p))$('haccp-start')?.focus();
 };
 $('haccp-start')?.addEventListener('input',e=>{
  const p=current(),draft=p&&haccpStockDraft(p);if(!draft)return;
  draft.stockStart=e.target.value;
  window.FARUKH_PRINT_STAFF_API?.clearPrepared?.();
  updatePreview();
 });
 $('haccp-limit').addEventListener('input',updatePreview);
 $('point-name').addEventListener('input',updatePreview);
 $('manage-ready').onclick=()=>openManage('ready');$('manage-prep').onclick=()=>openManage('prep');$('manage-custom').onclick=()=>openManage('custom');
 $('load-starter-prep').onclick=async()=>{
  if(!canManage()){alert('Каталогом управляет владелец FARUKH AI.');return}
  try{
   const catalog=await import('/farukh-print/japanese-prep-catalog.js?v=1');
   const next=catalog.merge(products),added=next.length-products.length;
   if(!next.some((p,i)=>p!==products[i])){alert('Все 36 заготовок уже есть. Проверь сроки в карточках.');return}
   if(!confirm('Добавить '+added+' новых заготовок и заполнить пустые поля предложенным ВНУТРЕННИМ сроком 12 ч? Это НЕ норма СанПиН. Новые сроки требуют подтверждения ТТК/маркировкой и до него печать заблокирована.'))return;
   const old=products;products=next;
   if(save()){openManage('prep');alert('Добавлено '+added+' полуфабрикатов. Предложения заполнены, но печать до подтверждения недоступна.')}else products=old;
  }catch(e){alert('Не удалось обновить базу: '+e.message)}
 };
 $('add-item').onclick=()=>openEditor(null);
 const openPremiumTemplate=()=>{
  if(!canManage()){alert('Новые товары создаёт владелец через FARUKH AI.');return}
  manageKind='ready';openManage('ready');openEditor(null,true);
 };
 $('use-premium-template').onclick=openPremiumTemplate;
 $('home-premium-template').onclick=openPremiumTemplate;
 const openPremiumPrep=()=>{
  if(!canManage()){alert('Новые позиции создаёт владелец через FARUKH AI.');return}
  openManage('prep');openEditor(null,'prep');
 };
 $('use-premium-prep').onclick=openPremiumPrep;
 $('home-premium-prep').onclick=openPremiumPrep;
 let manualPreviewTimer;
 $('editor-form').addEventListener('input',()=>{clearTimeout(manualPreviewTimer);manualPreviewTimer=setTimeout(updateManualPreview,200)});
 $('edit-labelStyle').addEventListener('change',updateManualPreview);
 $('edit-weightUnit').addEventListener('change',()=>{updateNutritionUnits();updateManualPreview()});
 $('editor-form').addEventListener('submit',saveEditor);
 $('edit-photo-file').addEventListener('change',chooseEditorPhoto);
 $('edit-photo-pick').onclick=()=>$('edit-photo-file').click();
 $('edit-photo-clear').onclick=()=>{editorPhoto='';editorPhotoChanged=true;renderEditorPhoto()};
 $('cancel-editor').onclick=()=>{editFromCatalog=null;$('editor').close()};
 $('close-editor').onclick=()=>{editFromCatalog=null;$('editor').close()};
 $('editor').addEventListener('cancel',()=>{editFromCatalog=null});
 $('fix-label').onclick=()=>{
   const p=current();if(!p)return;
   editFromCatalog=p.id;manageKind=p.kind;openEditor(p);
 };
 $('print-now').onclick=()=>doPrint(false);$('print-system').onclick=()=>doPrint(true);
 $('select-printer').onclick=choosePrinter;
 $('print-geometry-check').onclick=()=>{
  if(busy){status('Печать ещё выполняется. Проверку можно запустить после завершения.',true);return}
  try{
   const value=job(),p=current(),expected={ready:[464,320],prep:[240,160]}[p.kind];
   if(!expected||value.canvas.width!==expected[0]||value.canvas.height!==expected[1])
    throw Error('Размер растра не соответствует формату этикетки.');
   if(window.FarukhLabelSVG&&!value.svg)throw Error('Векторный SVG не сформирован.');
   const instruction=tspl(value.canvas,1,{legacy30:false});
   if(!instruction||instruction.length<100)throw Error('Команда V3 BT не сформирована.');
   status('✓ Макет '+(p.kind==='prep'?'30 × 20':'58 × 40')+' мм · '+
    expected.join(' × ')+' точек · SVG и TSPL проверены без отправки. Для проверки отступов, плотности и резкости нужна пробная печать.');
  }catch(e){status('Проверка макета: '+e.message,true)}
 };
 $('check-printer').onclick=()=>{
  if(!canPrint()){status('Для Bluetooth-проверки нужен вход сотрудника.',true);return}
  if(!native){status('Проверка V3 BT доступна только в Android-приложении.');return;}
  if(busy)return;
  busy=true;status('Проверяю Bluetooth и сохранённый принтер…');
  try{sendNative({type:'status'})}
  catch(e){busy=false;status('Диагностика недоступна: '+e.message,true)}
 };
 $('export-db').onclick=exportDB;$('import-db').onclick=()=>$('import-file').click();
 $('import-file').addEventListener('change',importDB);
 window.addEventListener('afterprint',()=>$('print-paper').replaceChildren());
 $('preview-canvas').hidden=true;$('no-preview').hidden=false;$('print-now').disabled=true;
 if(!native){$('select-printer').textContent='Android Bluetooth';}
 const requested=new URLSearchParams(location.search).get('manage');
 if(['ready','prep','custom'].includes(requested))openManage(requested);
 if(ownerRoute&&!isManaged())openCatalog('prep');
 void checkOwnerAccess();
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&ownerBrowse())void checkOwnerAccess();});
 window.addEventListener('storage',ev=>{
  if(ev.key!==KEY)return;
  // Same-origin FARUKH AI center may have changed this database in another tab.
  const focused=document.activeElement?.closest?.('#editor');
  if(focused||$('editor').open)return;
  const saved=localStorage.getItem(KEY);
  try{const newList=JSON.parse(saved||'[]');if(Array.isArray(newList))products=newList.filter(x=>x&&['ready','prep'].includes(x.kind)&&typeof x.name==='string').slice(0,1000)}catch{return}
  renderHome();
  if(!$('catalog').hidden)renderCatalog();
  if(!$('manage').hidden)renderManage();
 });
}
function importReadyCatalog(){
// One-time additive import for standalone devices. Managed devices receive the
// same import through their authenticated cloud catalog, never a local override.
import('/farukh-print/ready-catalog.js?v=2').then(catalog=>{
 const marker='farukh-print:import:'+catalog.version;
 if(isManaged()||cloudPaired||localStorage.getItem(marker))return;
 const previous=products;
 products=catalog.merge(products,!!localStorage.getItem('farukh-print:import:'+catalog.previousVersion));
 if(!save()){products=previous;return}
 localStorage.setItem(marker,'1');
 renderHome();
 if(!$('catalog').hidden)renderCatalog();
 if(!$('manage').hidden)renderManage();
}).then(importCatalogPhotos).catch(e=>status('Не удалось загрузить роллы: '+e.message,true));
}
async function importCatalogPhotos(){
 if(isManaged()||cloudPaired)return;
 const catalog=await import('/farukh-print/catalog-photos.js?v=1');
 const marker='farukh-print:import:'+catalog.version;
 if(isManaged()||cloudPaired||localStorage.getItem(marker))return;
 const previous=products;
 products=catalog.merge(products);
 if(!save()){products=previous;return}
 localStorage.setItem(marker,'1');
 if(!$('catalog').hidden)renderCatalog();
 if(!$('manage').hidden)renderManage();
}
boot();
})();
