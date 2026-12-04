/* FARRUH WORKSPACE PRO v1.1 · independent project launcher. 
   All user-owned changes save locally first and send a scoped cloud-sync event.
   Login/session data are managed by the existing MORE SUSHI studio. */
(function(){
'use strict';
const root=document.documentElement;
const app=document.getElementById('mssCategoryApp');
if(!app)return;
const tabs=new Set(['home','projects','ttk','tools','more']);
// The standalone Android shell keeps all HTTPS projects in the SAME native
// WebView using top-level navigation (cross-origin iframe restrictions remain).
const insideNative=/\bFarruhWorkspaceNative\/1\.\d+\b/.test(navigator.userAgent);

root.classList.toggle('workspace-webview',insideNative);

const defaults=[
 {id:'more',name:'MORE SUSHI STUDIO',desc:'ТТК · Рецептуры · Каталог · PDF',url:'https://moresushi.onrender.com/?ocean=1',color:'ruby',symbol:'wc-fish'},
 {id:'ai',name:'FARRUH AI',desc:'ИИ-помощник шеф-повара',url:'https://farruhk-ai-mobile.onrender.com/',color:'charcoal',symbol:'wc-a'},
 {id:'revision',name:'FARUKH REVISION',desc:'Ревизия · Склад · Остатки',url:'./revision.html?rev=045',color:'green',symbol:'wc-chart'},
 {id:'print',name:'FARUKH PRINT',desc:'Этикетки · QR · Печать',url:'https://farruhk-ai-mobile.onrender.com/farukh-print/staff/',color:'blue',symbol:'wc-print'},
 {id:'kitchen',name:'FARUKH KITCHEN',desc:'База ТТК · ПФ · Обучение',url:'https://chefaka.onrender.com/',color:'gold',symbol:'wc-book'},
 {id:'shef51',name:'SHEF51',desc:'Сайт · Услуги · Бронирование',url:'https://shef51.onrender.com/',color:'blue',label:'51'},
 {id:'sushiberi',name:'СУШИ БЕРИ',desc:'Доставка · Меню · Акции',url:'https://sushi-beri.ru/murmansk',color:'ruby',symbol:'wc-fish'}
];
const key='farruh-workspace-projects-v1',favoritesKey='farruh-workspace-favorites-v1';
const safeColors=new Set(['ruby','blue','green','gold','charcoal']);
const $=(selector,parent=document)=>parent.querySelector(selector);
const $$=(selector,parent=document)=>Array.from(parent.querySelectorAll(selector));
function load(name,fallback){
 try{const x=JSON.parse(localStorage.getItem(name)||'null');return x===null?fallback:x}catch{return fallback}
}
let custom=load(key,[]);
if(!Array.isArray(custom))custom=[];
custom=custom.filter(p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&typeof p.url==='string').slice(0,60);
let favorites=load(favoritesKey,[]);
if(!Array.isArray(favorites))favorites=[];
const persistLocal=()=>{try{localStorage.setItem(key,JSON.stringify(custom));localStorage.setItem(favoritesKey,JSON.stringify(favorites))}catch{toast('Не удалось сохранить: память устройства заполнена')}};
const save=()=>{persistLocal();window.dispatchEvent(new CustomEvent('hub:local-saved',{detail:{reason:'user-edit'}}))};
function toast(message){
 const el=$('#hubToast');if(!el)return;
 el.textContent=message;el.hidden=false;clearTimeout(el._timer);el._timer=setTimeout(()=>{el.hidden=true},3600);
}
function normalizeUrl(raw){
 try{const u=new URL(String(raw).trim(),document.baseURI);
 if(u.protocol!=='https:'&&!(u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)))return null;
 return u.href;
 }catch{return null}
}
function allProjects(){
 const modified=defaults.map(p=>{
  const merged=Object.assign({},p,custom.find(x=>x.id===p.id&&x.override) || {});
  // The built-in MORE SUSHI card always uses the production origin, including old cloud overrides.
  if(p.id==='more')merged.url=p.url;
  return merged;
 });
 const own=custom.filter(p=>!p.override);
 return [...modified,...own].filter(p=>!!normalizeUrl(p.url));
}
function icon(name){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 const use=document.createElementNS('http://www.w3.org/2000/svg','use');
 use.setAttribute('href','#'+name);svg.appendChild(use);return svg;
}
// Server applications with X-Frame-Options / CSP frame restrictions must not
// be opened as nested iframes: Android WebView shows ERR_BLOCKED_BY_RESPONSE.
// Treat external websites as top-level navigation by default, except the two
// sites verified in user screenshots to support embedding.
const frameApproved=new Map([
 ['kitchen','https://chefaka.onrender.com'],
 ['shef51','https://shef51.onrender.com']
]);
function canEmbed(p,url){
 try{
  const target=new URL(url);
  if(target.origin===location.origin)return true;
  return frameApproved.get(p.id)===target.origin;
 }catch{return false}
}
function directIcon(p){
 const url=normalizeUrl(p.url);
 return url&&!insideNative&&!canEmbed(p,url)?'wc-external':'wc-arrow';
}
function byFavorite(list){return [...list].sort((a,b)=>Number(b.id==='more')-Number(a.id==='more')||Number(favorites.includes(b.id))-Number(favorites.includes(a.id)))}
function renderCard(p,{wide=false,edit=false}={}){
 const card=document.createElement('article');
 card.className='project-card p-'+(safeColors.has(p.color)?p.color:'ruby')+(wide?' wide-project':'');

 if(!edit && !p.logo && defaults.some(project=>project.id===p.id)){
  card.dataset.art=p.id;
  const illustration=document.createElement('img');
  illustration.className='collection-art';
  illustration.src='./alabaster/full/'+(p.id==='kitchen'?'kitchen-book':p.id)+'.webp?v=1.9.5';
  illustration.alt='';
  illustration.draggable=false;
  card.appendChild(illustration);
 }
 const top=document.createElement('div');top.className='project-top';
 const logo=document.createElement('span');logo.className='project-logo';
 if(typeof p.logo==='string'&&/^data:image\/(png|jpeg|webp);base64,/.test(p.logo)&&p.logo.length<140000){
   const img=document.createElement('img');img.src=p.logo;img.alt='';logo.appendChild(img);
 }else if(edit && defaults.some(project=>project.id===p.id)){
   const img=document.createElement('img');
   img.src='./alabaster/full/'+(p.id==='kitchen'?'kitchen-book':p.id)+'.webp?v=1.9.5';
   img.alt='';
   logo.classList.add('art-logo');
   logo.appendChild(img);
 }else if(p.symbol){logo.appendChild(icon(p.symbol))}
 else {logo.textContent=p.label||p.name.slice(0,2).toUpperCase()}
 const fav=document.createElement('button');fav.type='button';fav.className='project-fav'+(favorites.includes(p.id)?' is-favorite':'');
 fav.setAttribute('aria-label',(favorites.includes(p.id)?'Убрать из избранного: ':'В избранное: ')+p.name);
 fav.appendChild(icon('wc-star'));
 fav.addEventListener('click',()=>{favorites=favorites.includes(p.id)?favorites.filter(x=>x!==p.id):[...favorites,p.id];save();renderProjects()});
 top.append(logo,fav);
 const name=document.createElement('strong');name.className='project-title';name.textContent=p.name;
 const desc=document.createElement('small');desc.className='project-desc';desc.textContent=p.desc;
 const go=document.createElement('button');go.type='button';go.className='project-go';go.setAttribute('aria-label','Открыть '+p.name);go.appendChild(icon(directIcon(p)));go.addEventListener('click',()=>openProject(p));
 // A real text panel separates lettering from 3D product artwork;
 // preserving existing links, favorites, edit and click behavior.
 const copy=document.createElement('div');copy.className='project-copy';
 copy.append(name,desc);
 card.append(top,copy,go);
 if(edit){
 const editBtn=document.createElement('button');editBtn.type='button';editBtn.className='project-edit';editBtn.textContent='Изменить';
 editBtn.addEventListener('click',()=>editProject(p));card.appendChild(editBtn);
 const builtIn=defaults.some(x=>x.id===p.id);
 const overridden=builtIn&&custom.some(x=>x.id===p.id&&x.override);
 if(!builtIn||overridden){
  const remove=document.createElement('button');
  remove.type='button';remove.className='project-remove';
  remove.textContent=builtIn?'Вернуть стандартную ссылку':'Удалить';
  remove.setAttribute('aria-label',(builtIn?'Сбросить настройки ':'Удалить проект ')+p.name);
  remove.addEventListener('click',()=>{
   const question=builtIn?
    'Восстановить стандартную карточку «'+p.name+'»?':
    'Убрать ярлык «'+p.name+'» из Workspace? Сам сайт и его данные не будут удалены.';
   if(!confirm(question))return;
   custom=custom.filter(x=>x.id!==p.id);
   favorites=favorites.filter(id=>id!==p.id);
   save();renderProjects();toast(builtIn?'Стандартная ссылка восстановлена ✓':'Ярлык удалён ✓');
  });
  card.appendChild(remove);
 }
 }
 card.addEventListener('click',e=>{
 if(e.target.closest('button'))return;
 openProject(p);
 });
 card.tabIndex=0;card.setAttribute('role','group');card.setAttribute('aria-label',p.name);
 card.addEventListener('keydown',e=>{if(e.target!==card)return;if(e.key==='Enter'||e.key===' '){e.preventDefault();openProject(p)}});
 return card;
}
function renderProjects(){
 const list=byFavorite(allProjects());
 const featured=$('#hubFeaturedProjects'),full=$('#hubAllProjects');
 if(featured){
  featured.replaceChildren();
  list.slice(0,7).forEach(p=>featured.appendChild(renderCard(p,{wide:p.id==='more'})));
 }
 if(full){
  full.replaceChildren();
  const search=($('#hubProjectSearch')?.value||'').trim().toLowerCase();
  list.filter(p=>[p.name,p.desc].some(t=>String(t||'').toLowerCase().includes(search))).forEach(p=>full.appendChild(renderCard(p,{edit:true})));
  const add=document.createElement('button');add.type='button';add.className='add-project-tile';add.append(icon('wc-plus'),document.createTextNode('Добавить проект'));add.addEventListener('click',()=>editProject(null));full.appendChild(add);
 }
}
$('#hubProjectSearch')?.addEventListener('input',renderProjects);
const form=$('#hubProjectForm'),dialog=$('#hubProjectDialog');
function editProject(p){
 if(!form||!dialog)return;
 form.reset();
 $('#hubEditId').value=p?.id||'';
 $('#hubEditName').value=p?.name||'';
 $('#hubEditUrl').value=p?.url||'';
 $('#hubEditDescription').value=p?.desc||'';
 $('#hubEditColor').value=p?.color||'ruby';
 $('#hubDialogTitle').textContent=p?'Изменить проект':'Добавить проект';
 if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
}
$$('[data-hub-add]').forEach(button=>button.addEventListener('click',()=>editProject(null)));
$$('[data-hub-close-dialog]').forEach(button=>button.addEventListener('click',()=>dialog?.close()));
dialog?.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
function readLogo(file){
 return new Promise((resolve,reject)=>{
  if(!file){resolve(null);return}
  if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>4*1024*1024){reject(new Error('Выбери PNG, JPG или WEBP до 4 МБ'));return}
  const image=new Image(),reader=new FileReader();
  reader.onerror=()=>reject(new Error('Не удалось прочитать изображение'));
  reader.onload=()=>{image.onload=()=>{
   const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;
   const ctx=canvas.getContext('2d');if(!ctx){reject(new Error('Canvas недоступен'));return}
   ctx.clearRect(0,0,128,128);
   const k=Math.min(128/image.width,128/image.height);const w=image.width*k,h=image.height*k;
   ctx.drawImage(image,(128-w)/2,(128-h)/2,w,h);
   resolve(canvas.toDataURL('image/png'));
  };image.onerror=()=>reject(new Error('Ошибка изображения'));image.src=reader.result};
  reader.readAsDataURL(file);
 });
}
form?.addEventListener('submit',async event=>{
 event.preventDefault();
 const name=$('#hubEditName').value.trim(),url=normalizeUrl($('#hubEditUrl').value),desc=$('#hubEditDescription').value.trim(),color=$('#hubEditColor').value;
 if(!name||!url){toast('Проверь название и ссылку https://');return}
 const id=$('#hubEditId').value||'custom-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,6);
 const existing=allProjects().find(x=>x.id===id);
 let logo=existing?.logo||'';
 try{const image=await readLogo($('#hubEditLogo').files[0]);if(image)logo=image}catch(error){toast(error.message);return}
 const replacement={id,name,url:id==='more'?defaults.find(x=>x.id==='more').url:url,desc,color,logo};
 if(defaults.some(p=>p.id===id))replacement.override=true;
 custom=custom.filter(p=>p.id!==id);
 custom.push(replacement);save();renderProjects();dialog.close();toast('Проект сохранён на этом устройстве ✓');
});
let activeTab='home';
const viewer=$('#hubViewer'),frame=$('#hubViewerFrame'),viewerExternal=$('#hubViewerExternal');
let viewing=null;
function openProject(p){
 let url=normalizeUrl(p.url);if(!url){toast('Ссылка проекта некорректна');return}
 // Upgrade only the built-in studio's old addresses, never other custom projects.
 if(p.id==='more')url=defaults.find(x=>x.id==='more').url;
 // The Chromium iframe error "ERR_BLOCKED_BY_RESPONSE" is not a site outage.
 // Open non-frameable destinations as real pages, not in a frame. Android
 // users can return using the hardware/system Back button; browser history
 // has a Workspace entry immediately before the external destination.
 if(insideNative||!canEmbed(p,url)){
   dismissViewer();
   try{sessionStorage.setItem('farruh-workspace-external-return-v1',JSON.stringify({
    project:p.id,back:location.href,savedAt:Date.now()
   }))}catch{}
   window.location.assign(url);
   return;
 }
 viewing=p;$('#hubViewerTitle').textContent=p.name;frame.title=p.name;frame.src=url;
 viewerExternal.href=url;viewerExternal.setAttribute('rel','noopener noreferrer');
 // Same-site pages should remain in the WebView; the fallback is also a regular
 // link for devices and sites that block iframe embedding.
 viewerExternal.target='_self';
 if(typeof viewer.showModal==='function')viewer.showModal();else viewer.setAttribute('open','');
 history.pushState({hubViewer:p.id,hubTab:activeTab},'', '#open-'+encodeURIComponent(p.id));
}
function dismissViewer(){
 if(!viewer?.open)return;
 frame.src='about:blank';viewing=null;viewer.close();
}
$('#hubViewerBack')?.addEventListener('click',()=>{
 if(location.hash.startsWith('#open-'))history.back();else dismissViewer();
});
viewer?.addEventListener('cancel',event=>{
 event.preventDefault();if(location.hash.startsWith('#open-'))history.back();else dismissViewer();
});
document.addEventListener('click',event=>{
 const link=event.target.closest('a[data-hub-open]');
 if(!link)return;
 const url=normalizeUrl(link.getAttribute('href'));if(!url)return;
 event.preventDefault();openProject({id:'tool-'+Date.now(),name:link.dataset.title||link.textContent.trim(),url});
});
function tabFromHash(){
 const fragment=decodeURIComponent(location.hash.replace(/^#/,''));
 if(tabs.has(fragment))return fragment;
 if(fragment==='catalog'||fragment==='pdf')return 'tools';
 if(fragment.startsWith('open-'))return history.state?.hubTab||activeTab;
 return 'home';
}
function showTab(tab,record=false,withMotion=true){
 if(!tabs.has(tab))tab='home';
 activeTab=tab;root.dataset.mssTab=tab;
 $$('[data-mss-panel]').forEach(panel=>panel.hidden=panel.dataset.mssPanel!==tab);
 $$('.bottomnav [data-mss-tab]').forEach(button=>{
  const active=button.dataset.mssTab===tab;button.classList.toggle('active',active);
  button.setAttribute('aria-current',active?'page':'false');
  button.setAttribute('aria-pressed',String(active));
 });
 if(record)history.pushState({hubTab:tab},'',tab==='home'?'#home':'#'+tab);
 if(!record&&location.hash.startsWith('#open-'))return;
 const scrollRegion=$('#hubScrollRegion');
 if(scrollRegion&&getComputedStyle(scrollRegion).overflowY==='auto')
  scrollRegion.scrollTo({top:0,behavior:'instant'});
 else window.scrollTo({top:0,behavior:'instant'});
 if(withMotion)animateVisible(tab);
}
function animateVisible(tab){
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 root.classList.add('hub-motion');
 const panel=$('#mss-'+tab);
 const nodes=tab==='home'?$$('.section-heading,.project-card,.quick-tool,.system-card',panel):$$('.panel-heading,.project-card,.action-card,.ttk-stat-card,.settings-row',panel);
 nodes.slice(0,23).forEach((node,index)=>{
  node.classList.remove('hub-appear');void node.offsetWidth;
  node.style.setProperty('--hub-delay',Math.min(index*50,650)+'ms');
  node.classList.add('hub-appear');
 });
}
$$('[data-mss-tab]').forEach(button=>button.addEventListener('click',()=>{
 const tab=button.dataset.mssTab;
 if(!tabs.has(tab))return;
 dismissViewer();showTab(tab,true);
}));
function syncHistory(){
 if(!location.hash.startsWith('#open-'))dismissViewer();
 showTab(tabFromHash());
}
window.addEventListener('popstate',syncHistory);
window.addEventListener('hashchange',syncHistory);
function startSplash(){
 const splash=$('#hubSplash');if(!splash)return;
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 let replay=false;try{replay=sessionStorage.getItem('hub-replay')==='1';sessionStorage.removeItem('hub-replay')}catch{}
 const seenKey='hub-porcelain-intro-hq-1';
 let seen=false;
 try{seen=sessionStorage.getItem(seenKey)==='1'}catch{}
 if((seen||reduced||navigator.userAgent.includes('FarruhLocalIntro/1'))&&!replay){splash.remove();return}
 try{sessionStorage.setItem(seenKey,'1')}catch{}
 if(replay)root.classList.add('hub-explicit-motion');
 const mark=splash.querySelector('.pc-mark');
 const title=splash.querySelector('.pc-name span'), sub=splash.querySelector('.pc-name small');
 const percent=splash.querySelector('.pc-dial text'), arc=splash.querySelector('.pc-arc');
 const rows=Array.from(splash.querySelectorAll('[data-label]'));
 const start=performance.now();
 let frame,done=false;
 const timeout=setTimeout(finish,6000);
 function write(el,text,length){
  const next=text.slice(0,Math.max(0,Math.floor(length)));
  if(el.textContent!==next)el.textContent=next;
 }
 function paint(now){
  const t=(now-start)/1000,v=Math.min(1,t/4.8),progress=v*v*(3-2*v)*100;
  percent.textContent=Math.round(progress)+'%';arc.setAttribute('stroke-dashoffset',100-progress);
  write(title,'FARRUH',t*5.3);write(sub,'WORKSPACE PRO',(t-.9)*12.5);
  rows.forEach((el,i)=>{
   const elapsed=t-.38-i*1.3;
   write(el,el.dataset.label,elapsed*26+1);
   el.parentElement.classList.toggle('done',elapsed>=1.12);
  });
  if(!done&&v<1)frame=requestAnimationFrame(paint);
 }
 function finish(){
  if(done)return;
  done=true;clearTimeout(timeout);cancelAnimationFrame(frame);
  document.removeEventListener('visibilitychange',onVisibility);
  splash.classList.add('is-leaving');
  setTimeout(()=>{splash.remove();animateVisible(activeTab);if(activeTab==='home')typeHeroOnce()},470);
 }
 function onVisibility(){if(document.hidden)finish()}
 $('#hubSkipSplash')?.addEventListener('click',finish,{once:true});
 document.addEventListener('visibilitychange',onVisibility);
 mark.src=mark.dataset.src;
 frame=requestAnimationFrame(paint);
}
let heroTypedOnce=false;
function typeHeroOnce(){
 if(heroTypedOnce||(window.matchMedia('(prefers-reduced-motion: reduce)').matches&&!root.classList.contains('hub-explicit-motion')))return;
 heroTypedOnce=true;
 const heading=$('#hubHeroHeading');if(!heading)return;
 const plain=Array.from(heading.childNodes).find(n=>n.nodeType===3&&n.nodeValue.trim());
 const emphasis=heading.querySelector('em')?.firstChild;
 const textNodes=[plain,emphasis].filter(Boolean);
 if(!textNodes.length)return;
 const originals=textNodes.map(n=>n.nodeValue);
 textNodes.forEach(n=>n.nodeValue='');
 const start=performance.now();const period=55;
 function frame(){
  if(!heading.isConnected)return;
  const count=Math.floor((performance.now()-start)/period);
  let written=0;
  textNodes.forEach((node,i)=>{
   const full=Array.from(originals[i]);const length=Math.max(0,Math.min(full.length,count-written));
   node.nodeValue=full.slice(0,length).join('');written+=full.length;
  });
  if(count<originals.reduce((n,s)=>n+Array.from(s).length,0))requestAnimationFrame(frame);
  else textNodes.forEach((node,i)=>node.nodeValue=originals[i]);
 }
 requestAnimationFrame(frame);
}
$('#hubReplay')?.addEventListener('click',()=>{
 try{sessionStorage.setItem('hub-replay','1')}catch{}
 location.reload();
});
$('#hubNotifications')?.addEventListener('click',()=>toast('Уведомления пока не подключены — события проектов здесь не отображаются.'));
$('#hubCloudSyncSettings')?.addEventListener('click',()=>window.WorkspaceCloud?.syncNow());

/* BACKUP: only data from Workspace project shortcuts, never auth credentials,
 * recipes, TTK, inventory or private tokens. Save is explicit and local first. */
const backupVersion='farruh-workspace-links-v1';
function backupPayload(){
 return {
  format:backupVersion,
  exported_at:new Date().toISOString(),
  project_count:custom.length,
  projects:custom.map(p=>({...p})),
  favorites:[...favorites]
 };
}
const backupDialog=$('#hubExportDialog');
const backupText=$('#hubExportText');
const backupStatus=$('#hubExportStatus');
function backupFile(){
 return new File([backupText.value],'FARRUH_WORKSPACE_Backup_'+new Date().toISOString().slice(0,10)+'.json',{type:'application/json'});
}
function revisionMigrationStatus(storage){
 const read=(key,fallback)=>JSON.parse(storage.getItem(key)||JSON.stringify(fallback));
 const drafts=read('farukh-revision-drafts-v040',{});
 const demo=read('farukh-revision-demo-v1',{history:[]});
 if(!drafts||typeof drafts!=='object'||Array.isArray(drafts)||!Array.isArray(demo.history))throw Error('Неверный формат данных ревизии');
 let pending=0;
 for(let i=0;i<storage.length;i++){
  const key=storage.key(i);
  if(!key?.startsWith('farukh-revision-pending-v041-'))continue;
  const queue=read(key,[]);
  if(!Array.isArray(queue))throw Error('Не удалось прочитать очередь');
  pending+=queue.length;
 }
 const count=Object.values(drafts).filter(d=>{
  if(!d?.products||typeof d.products!=='object')throw Error('Не удалось прочитать черновик');
  return Boolean(d.operator?.trim())||Object.values(d.products).some(row=>['program','raw','pf','price'].some(field=>String(row?.[field]??'').trim()!==''));
 }).length;
 return {drafts:count,pending,history:demo.history.length};
}
function showRevisionMigrationStatus(){
 const target=$('#hubLocalRevisionStatus');
 try{
  const s=revisionMigrationStatus(localStorage);
  target.textContent='Ревизии на этом устройстве. Черновики: '+s.drafts+' · В очереди: '+s.pending+' · Локальная история: '+s.history+'. '+
   (s.drafts||s.pending||s.history?'Сохрани приложение до переноса этих записей.':'В этих трёх разделах локальных записей нет.');
 }catch{target.textContent='Не удалось проверить ревизии на этом устройстве. Сохрани установленное приложение.'}
}
function downloadBackup(){
 showRevisionMigrationStatus();
 const data=backupPayload();
 backupText.value=JSON.stringify(data,null,2);
 backupStatus.textContent=data.projects.length||data.favorites.length
  ? 'Свои и изменённые проекты: '+data.projects.length+' · Избранное: '+data.favorites.length
  : 'Своих и изменённых проектов пока нет. Избранное пусто. Встроенные проекты уже есть в Workspace.';
 let share=false;
 try{share=!!navigator.canShare?.({files:[backupFile()]})}catch{}
 $('#hubShareBackup').hidden=!share;
 $('#hubSaveBackup').hidden=insideNative;
 backupDialog.showModal();
}
$('#hubCopyBackup').addEventListener('click',async()=>{
 try{
  await navigator.clipboard.writeText(backupText.value);
 }catch{
  backupText.focus();backupText.select();backupText.setSelectionRange(0,backupText.value.length);
  let copied=false;try{copied=document.execCommand('copy')}catch{}
  if(!copied){backupStatus.textContent='Текст выделен. Удерживай его и выбери «Копировать».';return}
 }
 backupStatus.textContent='Скопировано. Вставь текст в заметку и сохрани её.';
});
$('#hubShareBackup').addEventListener('click',async()=>{
 try{await navigator.share({files:[backupFile()]})}
 catch(err){if(err.name!=='AbortError')backupStatus.textContent='Передать файл не удалось. Используй «Скопировать».'}
});
$('#hubSaveBackup').addEventListener('click',()=>{
 const file=backupFile(), url=URL.createObjectURL(file);
 const a=document.createElement('a');a.href=url;a.download=file.name;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
});
function validateBackup(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||raw.format!==backupVersion)
  throw Error('Неверный формат резервной копии Workspace');
 if(!Array.isArray(raw.projects)||!Array.isArray(raw.favorites)||raw.projects.length>80||raw.favorites.length>150)
  throw Error('Файл содержит слишком много записей или неверные данные');
 const ids=new Set();
 const projects=raw.projects.map(p=>{
  if(!p||typeof p!=='object'||Array.isArray(p))throw Error('Повреждена карточка проекта');
  if(typeof p.id!=='string'||!/^([a-z0-9][a-z0-9-_]{0,79})$/i.test(p.id)||ids.has(p.id))throw Error('Недопустимый или повторяющийся ID проекта');
  ids.add(p.id);
  if(typeof p.name!=='string'||!p.name.trim()||p.name.length>70)throw Error('Некорректное название проекта');
  if(typeof p.url!=='string'||p.url.length>2000||!normalizeUrl(p.url))throw Error('Недопустимая ссылка проекта');
  if(p.color!==undefined&&!safeColors.has(p.color))throw Error('Недопустимый цвет карточки');
  if(p.logo!==undefined&&p.logo!==''&&!(typeof p.logo==='string'&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(p.logo)&&p.logo.length<140000))
   throw Error('Недопустимое изображение');
  if(p.desc!==undefined&&(typeof p.desc!=='string'||p.desc.length>180))throw Error('Недопустимое описание');
  const isDefault=defaults.some(x=>x.id===p.id);
  if(isDefault&&!p.override)throw Error('Некорректная карточка встроенного проекта');
  if(!isDefault&&p.override)throw Error('Некорректная карточка пользователя');
  const clean={id:p.id,name:p.name.trim(),url:normalizeUrl(p.url),desc:p.desc||'',color:p.color||'ruby'};
  if(p.logo)clean.logo=p.logo;
  if(isDefault)clean.override=true;
  return clean;
 });
 const fav=new Set();
 for(const id of raw.favorites){
  if(typeof id!=='string'||!/^([a-z0-9][a-z0-9-_]{0,79})$/i.test(id))throw Error('Некорректное избранное');
  fav.add(id);
 }
 return {projects,favorites:[...fav]};
}
async function restoreBackup(file){
 try{
  if(!file||file.size>12000000)throw Error('Файл резервной копии должен быть меньше 12 МБ');
  const raw=JSON.parse(await file.text());
  const next=validateBackup(raw);
  const ok=confirm('Восстановить '+next.projects.length+' дополнительных/изменённых проектов и '+next.favorites.length+
   ' избранных?\nТекущий список ссылок будет заменён, затем синхронизирован с облаком. Исходные ТТК, рецептуры и ревизии не затрагиваются.');
  if(!ok){toast('Восстановление отменено');return}
  custom=next.projects;favorites=next.favorites;save();renderProjects();
  toast('Резервная копия восстановлена ✓');
 }catch(e){toast('Не удалось восстановить: '+(e?.message||'ошибка файла'))}
 finally{const input=$('#hubBackupFile');if(input)input.value=''}
}
$('#hubBackupExport')?.addEventListener('click',downloadBackup);
$('#hubBackupImport')?.addEventListener('click',()=>$('#hubBackupFile')?.click());
$('#hubBackupFile')?.addEventListener('change',e=>restoreBackup(e.target.files?.[0]));

window.FarruhWorkspace={
 snapshot:()=>({projects:custom.map(x=>({...x})),favorites:[...favorites]}),
 applyCloud(value){
  if(!value||typeof value!=='object')return;
  custom=Array.isArray(value.projects)?value.projects.filter(p=>p&&typeof p.id==='string'&&p.id.length<90&&typeof p.name==='string'&&p.name.length<=70&&typeof p.url==='string'&&p.url.length<2000&&!!normalizeUrl(p.url)).slice(0,80).map(p=>({...p})):custom;
  favorites=Array.isArray(value.favorites)?value.favorites.filter(s=>typeof s==='string'&&s.length<90).slice(0,150):favorites;
  persistLocal();renderProjects();
 },
 safeProjectCount:()=>allProjects().length,
 exportBackup:backupPayload,
 validateBackup
};
renderProjects();showTab(tabFromHash(),false,false);startSplash();
})();