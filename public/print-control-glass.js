import {installGlassPickers} from './print-glass-popups.js?v=1';
// Copper Noir Glass display adapter. All actions call the original controls;
// no network requests, credentials or catalogue writes are introduced here.
const art='/farukh-print/owner-glass/';
const sections={
 summary:['УПРАВЛЕНИЕ ПЕЧАТЬЮ','Пульт владельца','Товары, команда и облако','Сводка'],
 catalog:['КАТАЛОГ И ЭТИКЕТКИ','Товары','Готовые блюда, заготовки и макеты.','Товары'],
 custom:['КАТАЛОГ И ЭТИКЕТКИ','Мои этикетки','Общая библиотека макетов для сотрудников.','Товары'],
 staff:['СОТРУДНИКИ И ТОЧКИ','Команда','Доступы, точки и история печати.','Команда'],
 cloud:['КАТАЛОГ И УСТРОЙСТВА','Облако','Публикация базы и синхронизация.','Облако'],
 backup:['РЕЗЕРВНЫЕ КОПИИ','Копии','Сохранение и перенос базы.','Копии']
};
const create=(tag,cls,text)=>{
 const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x;
};
const image=key=>{
 const x=create('img','pg-art');x.src=art+(key==='custom'?'catalog':key)+'.webp';x.alt='';x.decoding='async';return x;
};
const button=(label,cls,run)=>{
 const b=create('button',cls,label);b.type='button';b.addEventListener('click',run);return b;
};
const showLabels=(root,tab)=>{
 const nav=root.querySelector('.pstaff-tab[data-tab="'+tab+'"]');nav?.click();
};
export function mountGlassControl({root,selectView,add,review}){
 root.classList.add('pg-root');
 const print=document.querySelector('.po-top [data-staff-return]')||create('a','pg-print','К печати ↗');
 if(!print.hasAttribute('href')){print.href='/farukh-print/';print.target='_blank';print.rel='noopener noreferrer';}
 print.textContent='К печати';print.classList.add('pg-print');
 const ownerHeader=document.querySelector('.po-top');
 const logout=ownerHeader?.querySelector('form[action="/farukh-print/owner/logout"]');
 const top=create('header','pg-top'),brand=create('div','pg-brand'),name=create('div');
 name.append(create('strong','','FARUKH PRINT'),create('small','','COPPER NOIR / GLASS'));
 brand.append(image('summary'),name);
 const links=create('div','pg-links');links.append(print);if(logout)links.append(logout);
 top.append(brand,links);
 if(ownerHeader)ownerHeader.hidden=true;
 const hero=create('section','pg-hero'),heroArt=image('summary'),text=create('div','pg-hero-text');
 const kicker=create('div','pg-kicker'),title=create('h1'),desc=create('p','pg-intro');
 const statusbar=create('div','pg-statusbar'),state=create('span','pg-signal','Связь не проверена');
 const clock=create('time','pg-clock');
 statusbar.append(state,clock);text.append(kicker,title,desc,statusbar);hero.append(text,heroArt);
 const nav=create('nav','pg-dock');nav.setAttribute('aria-label','Разделы управления печатью');
 const tabs=[];
 for(const key of ['summary','catalog','staff','cloud','backup']){
  const b=button('','pg-tab',()=>selectView(key));b.dataset.view=key;
  b.append(image(key),create('span','',sections[key][3]));tabs.push(b);nav.append(b);
 }
 const sub=create('div','pg-subnav');sub.setAttribute('aria-label','Каталог и мои этикетки');
 const catalog=button('Каталог','pg-sub',()=>selectView('catalog'));
 const custom=button('Мои этикетки','pg-sub',()=>selectView('custom'));
 sub.append(catalog,custom);
 const dashboard=create('section','pg-dashboard');
 const metrics=create('div','pg-metrics');
 const val={};
 for(const [key,caption] of [['review','На проверке'],['ready','К печати'],['points','Точки']]){
  const card=create('div','pg-metric');card.dataset.metric=key;
  val[key]=create('strong','','—');card.append(val[key],create('small','',caption));metrics.append(card);
 }
 const quick=create('div','pg-quick');
 const shortcut=(label,note,key,run)=>{
  const b=button('','pg-quick-card',run);b.dataset.shortcut=key;
  const lab=create('span');lab.append(create('strong','',label),create('small','',note));
  b.append(image(key==='review'?'catalog':key),lab,create('span','pg-chevron','›'));return b;
 };
 const reviewCard=shortcut('Проверить сроки','Открыть список на проверке','review',review);
 const reviewCount=create('span','pg-review-count','—');reviewCard.insertBefore(reviewCount,reviewCard.lastChild);
 quick.append(reviewCard,shortcut('Команда','Сотрудники и доступы','staff',()=>{selectView('staff');showLabels(root,'team')}),
  shortcut('Устройства','Облако и подключения','cloud',()=>selectView('cloud')));
 dashboard.append(create('h2','pg-section-title','Сводка каталога'),metrics,create('h2','pg-section-title','Быстрые действия'),quick);
 const backupCard=create('section','pg-backup-card'),backupDate=create('strong','','На этом устройстве нет записи о скачивании');
 backupCard.append(create('small','','Последняя резервная копия'),backupDate);
 root.insertBefore(backupCard,root.querySelector('.pc-transfer'));
 const footer=create('div','pg-dock-wrap');
 const primary=button('','pg-primary',()=>{
  if(current==='summary'||current==='catalog'){add();return}
  if(current==='staff'){
   showLabels(root,'team');const details=root.querySelector('.pstaff-create-details');
   if(details){details.open=true;details.querySelector('summary')?.focus({preventScroll:true});details.scrollIntoView({block:'nearest'});}
   return;
  }
  const target=root.querySelector(current==='cloud'?'[data-pg-action="pair"]':current==='backup'?'[data-pg-action="backup"]':'[data-pg-action="upload"]');
  if(target&&!target.disabled)target.click();
 });
 footer.append(primary,nav);
 root.prepend(top,hero,sub,dashboard);root.append(footer);installGlassPickers(root);
 let current='summary',staffSelected=false;
 const syncPrimary=()=>{
  const target=root.querySelector(current==='cloud'?'[data-pg-action="pair"]':current==='custom'?'[data-pg-action="upload"]':'[data-pg-action="backup"]');
  const disabled=['cloud','custom','backup'].includes(current)&&(!target||target.disabled);
  if(primary.disabled!==disabled)primary.disabled=disabled;
 };
 const panelActions=new MutationObserver(syncPrimary);
 panelActions.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled']});
 // Guard state against arbitrary or stale labels. Colour follows verified responses.
 root.addEventListener('farukh-print-glass-cloud',event=>{
  const detail=event.detail||{};
  state.dataset.state=detail.state||'unknown';
  state.textContent=detail.state==='ready'?'Облако на связи':detail.state==='offline'?'Облако недоступно':detail.state==='login'?'Нужен вход владельца':'Связь не проверена';
 });
 root.addEventListener('farukh-print-glass-points',event=>{
  const count=event.detail?.count;val.points.textContent=Number.isInteger(count)&&count>=0?count:'—';
 });
 const updateClock=()=>{const now=new Date();clock.textContent=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now)+' МСК';clock.dateTime=now.toISOString();};
 updateClock();setInterval(updateClock,30000);
 function view(key){
  current=key;
  const [above,name,info]=sections[key]||sections.summary;
  kicker.textContent=above;title.textContent=name;desc.textContent=info;
  heroArt.src=art+(key==='custom'?'catalog':key)+'.webp';
  root.dataset.pgTone=key==='custom'?'catalog':key;
  heroArt.hidden=key==='summary';
  statusbar.hidden=key!=='summary';
  dashboard.hidden=key!=='summary';backupCard.hidden=key!=='backup';
  if(key==='staff'&&!staffSelected&&root.querySelector('.pstaff-tab[data-tab=team]')){showLabels(root,'team');staffSelected=true;}
  sub.hidden=key!=='catalog'&&key!=='custom';
  for(const b of tabs){const active=b.dataset.view===(key==='custom'?'catalog':key);b.classList.toggle('pg-selected',active);b.setAttribute('aria-current',active?'page':'false');}
  catalog.setAttribute('aria-pressed',String(key==='catalog'));custom.setAttribute('aria-pressed',String(key==='custom'));
  primary.textContent=key==='staff'?'+ Добавить сотрудника':key==='cloud'?'+ Подключить устройство':key==='backup'?'↓ Скачать копию JSON':key==='custom'?'+ Загрузить макет':'+ Добавить этикетку';
  syncPrimary();
 }
 function counts(records){
  const waiting=p=>p.needsReview===true||(!p.template&&(!p.hours||!p.storage));
  const count=records.filter(waiting).length;
  val.review.textContent=reviewCount.textContent=count;
  val.ready.textContent=records.length-count;
 }
 function backup(log){
  const item=[...log].reverse().find(x=>x.action==='Экспорт резервной копии');
  const date=item?new Date(item.at):null;
  backupDate.textContent=date&&Number.isFinite(date.valueOf())?
   new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(date)+' МСК'
   :'На этом устройстве нет записи о скачивании';
 }
 return {view,counts,backup};
}
