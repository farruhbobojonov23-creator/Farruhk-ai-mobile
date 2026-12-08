'use strict';
const q=id=>document.getElementById(id);
const app=q('pilot-app'),entry=q('pilot-entry'),control=q('print-control'),view=q('print-control-root'),home=q('home'),catalog=q('catalog');
const status=q('status'),paper=q('paper'),logout=q('logout'),nav=q('print-mobile-nav'),dialog=q('pilot-preview');
let scope=null,session=null,revision=0,generation=0,busy=false,managerTab='catalog',cookTab='custom';
const openTeams=new Set();
const API='/api/farukh-print-companies';
const TEST_SCOPE='test-dostavka';
const savedScope='farukh-print:company-pilot-scope:v1';
const workplace='https://farruhk-ai-mobile.onrender.com/farukh-print/';
const ownerEntry=workplace+'owner/';
const titles={prep:'Заготовки',ready:'Готовые блюда',custom:'Каталог компании'};
const stamp=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit'});
const tick=()=>{q('pilot-clock').textContent=stamp.format(new Date());};
tick();setInterval(tick,10_000);
const make=(tag,text,cls)=>{const a=document.createElement(tag);if(text)a.textContent=text;if(cls)a.className=cls;return a};
const append=(parent,...children)=>{parent.append(...children);return parent};
const card=(title,...children)=>append(make('section',null,'pilot-card pg-backup-card'),make('h2',title),...children);
const stateChip=(name,state)=>{const chip=make('span',name,'company-status');chip.dataset.state=state;return chip;};
const art=(type)=>{const a=make('span',null,'fp-role-art');a.dataset.crystalArt=type;a.setAttribute('aria-hidden','true');return a;};
const ownerArt=type=>{const a=make('span',null,'pg-art');a.dataset.crystalArt=type;a.setAttribute('aria-hidden','true');return a;};
const brand=()=>append(make('div',null,'pg-brand'),ownerArt('summary'),append(make('div'),make('strong','FARUKH PRINT'),make('small','AURORA CRYSTAL')));
function ownerShell(k,title,sub,tone){
 view.dataset.pgTone=tone;
 const bar=append(make('header',null,'pg-top'),brand(),append(make('div',null,'pilot-links'),button('Выйти',signOut,'pg-print')));
 const text=append(make('div',null,'pg-hero-text'),make('div',k,'pg-kicker'),make('h1',title),make('p',sub,'pg-intro'));
 const printer=make('img',null,'pg-crystal-printer');printer.src='/farukh-print/crystal/printer.svg?v=2';printer.alt='';
 return [bar,append(make('section',null,'pg-hero'),text,tone==='summary'?printer:ownerArt(tone==='staff'?'staff':'catalog'))];
}
function controlDock(items,active){
 const list=make('nav',null,'pg-dock pilot-tabs');list.setAttribute('aria-label','Разделы управления');
 if(items.length===1)list.classList.add('pilot-one-tab');
 for(const [key,label,icon,go] of items){
  const b=button('',go,'pg-tab'+(active===key?' pg-selected':''));
  if(active===key)b.setAttribute('aria-current','page');
  b.dataset.view=icon;b.append(ownerArt(icon),make('span',label));list.append(b);
 }
 return append(make('div',null,'pg-dock-wrap'),list);
}
const button=(text,handler,cls='button button-main')=>{const a=make('button',text,cls===true?'button button-ghost pilot-button':cls);a.type='button';a.onclick=()=>void run(handler);return a};
const note=(s='',bad=false)=>{status.textContent=s;status.dataset.state=bad?'error':'success';};
function controls(text,element){return append(make('label',text,element.type==='checkbox'?'check':''),element)}
function field(name,type='text',v='',opts={}){
 const x=make('input');x.name=name;x.type=type;if(type==='checkbox')x.checked=!!v;else x.value=v;Object.assign(x,opts);return x;
}
function choice(name,opts){
 const s=make('select');s.name=name;
 for(const [v,t] of opts){const o=make('option',t);o.value=v;s.append(o)}
 return s;
}
function form(items,caption,submit){
 const f=append(make('form',null,'pilot-form staff-login-form'),...items);f.method='post';const b=make('button',caption,'button button-main pg-primary');b.type='submit';f.append(b);
 f.onsubmit=e=>{
  e.preventDefault();if(busy)return;
  const d=Object.fromEntries(new FormData(f).entries());
  void run(async()=>{
   b.disabled=true;b.textContent=caption==='Войти'?'Входим…':'Сохраняем…';
   try{await submit(d,f);}finally{if(b.isConnected){b.disabled=false;b.textContent=caption;}}
  });
 };
 return f;
}
const secretOptions={minLength:12,maxLength:128,required:true,autocomplete:'new-password'};
const userOptions={pattern:'[a-z][a-z0-9_.\\-]{2,44}',required:true,autocomplete:'username',autocapitalize:'none',spellcheck:false,maxLength:45};
function detail(caption,...elements){return append(make('details'),make('summary',caption),...elements)}
async function api(url,data){
 const res=await fetch(url.replace(/^\/api(?=\/)/,API),data===undefined?{cache:'no-store'}:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data),cache:'no-store'});
 const out=await res.json();if(!res.ok)throw Object.assign(new Error(out.error),{status:res.status});
 return out;
}
const where=(slug,path)=>'/api/companies/'+encodeURIComponent(slug)+'/'+path;
function closePaper(){if(dialog.open)dialog.close();paper.hidden=true;paper.replaceChildren();delete paper.dataset.format;q('test-print').hidden=true;q('test-print').onclick=null;}
async function run(fn){
 if(busy)return;
 busy=true;note();
 try{await fn()}catch(err){
  if(err.status===403&&session?.company){
   // Re-check the active session rather than treating a rejected operation as an expired account.
   try{await verify()}catch{ }
  }
  note(err.message||'Не удалось выполнить действие.',true);
 }finally{busy=false}
}
function adopt(s,slug){
 session=s;scope=slug;generation++;managerTab='catalog';cookTab='custom';try{sessionStorage.setItem(savedScope,scope||'owner')}catch{}
 logout.hidden=false;closePaper();
}
function switchScreen(screen){
 app.dataset.fpScreen=screen;
 control.hidden=screen!=='manage';home.hidden=screen!=='home'||!session;catalog.hidden=screen!=='catalog';
 q('pilot-header').hidden=screen==='manage';nav.hidden=session?.user.role!=='cook'||session.user.mustChangePassword===true;
 document.body.classList.toggle('print-owner-shell',screen==='manage');
 const staff=session?.user.role==='cook'&&session.user.mustChangePassword!==true;
 for(const flag of ['worker-managed','worker-logged-in'])document.body.classList.toggle(flag,staff);
 if(screen==='manage')document.body.dataset.view='print-control';else delete document.body.dataset.view;
 const scrolling=q('fp-workspace-scroll');scrolling.scrollTop=0;window.scrollTo(0,0);
}
function picker(){
 app.dataset.fpEntry='pick';
 const portrait=make('div',null,'fp-entry-printer');portrait.setAttribute('aria-hidden','true');
 const choices=make('nav',null,'fp-role-choices');choices.setAttribute('aria-label','Вход в FARUKH PRINT');
 const door=(name,caption,icon,mode)=>{
  return append(button('',()=>entryForm(mode),'fp-role-choice'),art(icon),make('strong',name),make('small',caption),make('span','Войти →'));
 };
 choices.append(door('Сотрудник','Управляющий или повар','summary','staff'),door('Владелец','Управление компаниями','backup','owner'));
 entry.replaceChildren(append(make('section',null,'fp-role-gate'),portrait,make('p','AURORA CRYSTAL · ВЫБОР РОЛИ','fp-entry-kicker'),
  make('h1','Кто входит?'),make('p','Выбери рабочий кабинет','fp-entry-help'),choices,staffHomeLink()));
}
function staffHomeLink(caption='← К рабочей печати'){
 const link=make('a',caption,'fp-entry-back pilot-return');link.href=workplace;
 return link;
}
async function enterOwner(){
 const auth=await api('/api/auth-state');
 if(!auth.owner){location.assign(ownerEntry);return;}
 adopt(await api('/api/enter-owner',{}),null);await render();
}
function entryForm(mode){
 if(mode==='owner')return enterOwner();
 app.dataset.fpEntry='signin';
 const items=[controls('Логин',field('login','text','',userOptions)),
  controls('Пароль',field('password','password','',{required:true,maxLength:128,autocomplete:'current-password'}))];
 const direct=new URLSearchParams(location.search).get('staff')==='1';
 const back=direct?staffHomeLink('← К выбору входа'):button('← К выбору роли',picker,'fp-entry-back');
 entry.replaceChildren(append(make('section',null,'fp-entry-form'),back,
  make('p','AURORA CRYSTAL · ВХОД ПО ЛОГИНУ','fp-entry-kicker'),make('h1','Вход в компанию'),
  make('p','Введи логин управляющего или сотрудника. Код подключения не нужен.','fp-entry-help'),
  form(items,'Войти',async (d,f)=>{const logged=await api('/api/login',d);f.reset();adopt(logged,TEST_SCOPE);await render({verified:true});})));
}
function rotateForm(){
 switchScreen('entry');entry.hidden=false;app.dataset.fpEntry='signin';logout.hidden=false;
 entry.replaceChildren(append(make('section',null,'fp-entry-form'),
  make('p','AURORA CRYSTAL · ПЕРВЫЙ ВХОД','fp-entry-kicker'),make('h1','Придумай свой пароль'),
  make('p','Временный пароль больше не понадобится. Новый — не менее 12 символов.','fp-entry-help'),
  form([controls('Новый пароль',field('password','password','',secretOptions)),
        controls('Повтори новый пароль',field('again','password','',secretOptions))],
   'Сохранить и войти',async (d,f)=>{
    if(d.password!==d.again)throw Error('Пароли не совпадают.');
    const logged=await api('/api/change-password',{password:d.password});f.reset();adopt(logged,TEST_SCOPE);await render({verified:true});
   })));
}
function reset(){
 session=null;generation++;openTeams.clear();logout.hidden=true;closePaper();entry.hidden=false;
 try{sessionStorage.removeItem(savedScope)}catch{}
 view.replaceChildren();home.replaceChildren();catalog.replaceChildren();switchScreen('home');picker();
}
async function verify(){
 if(!session)return;
 const token=generation;
 try{const x=await api('/api/session'+(scope?'?scope='+encodeURIComponent(scope):''));
  if(token===generation)session=x;
 }catch(e){
  if(e.status===403&&token===generation){reset();note('Доступ закончился или отключён. Войди снова после продления.',true);}
  throw e;
 }
}
function accountForm(slug,role,points=[]){
 const items=[
  controls('Имя',field('name','text','',{required:true,maxLength:65,autocomplete:'off'})),
  controls('Логин',field('login','text','',{...userOptions,autocomplete:'off',placeholder:'Латиницей, например ivan'})),
  controls('Временный пароль',field('password','password','',{...secretOptions,placeholder:'Не менее 12 символов'}))
 ];
 if(role==='cook')items.push(controls('Точка',choice('point',points.map(p=>[p,p]))));
 const account=form(items,'Создать аккаунт',async (d,f)=>{
   await api(where(slug,'create-'+role),d);f.reset();await render();
   note('Аккаунт создан. Передай логин и временный пароль лично. При первом входе сотрудник сменит пароль.');
 });
 return append(make('div'),make('p','Выбери временный пароль и передай его вместе с логином. Он действует 24 часа.'),account);
}
function passwordReset(slug,role,m){
 return detail('Новый временный пароль',form([controls('Временный пароль',field('password','password','',secretOptions))],
  'Сбросить пароль',async (d,f)=>{
   await api(where(slug,'reset-'+role),{id:m.id,password:d.password});f.reset();await render();note('Пароль изменён, прежние входы закрыты.');
  }));
}
function accountStatus(m){
 return stateChip(!m.enabled?'Отключён':m.mustChangePassword?'Временный пароль':'Активен',!m.enabled?'off':m.mustChangePassword?'pending':'active');
}
function accountCard(slug,role,m,canManage=true){
 const fields=[make('p','Логин: '+m.login+(m.point?' · '+m.point:'')),accountStatus(m)];
 if(m.enabled&&canManage){
  fields.push(passwordReset(slug,role,m));
  if(role==='cook')fields.push(button('Закрыть доступ',async()=>{
   if(!window.confirm('Закрыть доступ сотруднику '+m.name+'?'))return;
   await api(where(slug,'revoke'),{id:m.id});await render();note('Доступ сотрудника закрыт.');
  },true));
 }
 return card(m.name,...fields);
}
async function managerState(slug,id,action,message){
 await api(where(slug,'state-manager'),{id,action});await render();note(message);
}
function managerCard(slug,m,projectOpen,editable=true){
 const edit=form([
  controls('Имя',field('name','text',m.name,{required:true,maxLength:65,autocomplete:'off'})),
  controls('Логин',field('login','text',m.login,{...userOptions,autocomplete:'off'})),
  make('p','При смене логина управляющему нужно будет заново войти.','form-hint')
 ],'Сохранить изменения',async d=>{
  const result=await api(where(slug,'edit-manager'),{id:m.id,...d});await render();
  note(result.user.login!==m.login?'Изменения сохранены. Передай управляющему новый логин.':'Изменения сохранены.');
 });
 const change=button(m.enabled?'Отключить доступ':'Включить доступ',async()=>{
  if(m.enabled&&!window.confirm('Отключить доступ управляющему «'+m.name+'»? Его сеансы закроются.'))return;
  await managerState(slug,m.id,m.enabled?'pause':'resume',m.enabled?'Доступ отключён.':'Аккаунт включён.');
 },m.enabled?'account-secondary':'pg-print');
 const archive=button('Удалить в архив',async()=>{
  if(!window.confirm('Убрать «'+m.name+'» из списка и закрыть доступ? Аккаунт можно восстановить из архива.'))return;
  await managerState(slug,m.id,'archive','Управляющий убран в архив. Доступ закрыт.');
 },'account-danger');
 const name=make('h3',m.name);
 const monogram=make('span',[...m.name.trim()][0]?.toLocaleUpperCase('ru')||'•','account-monogram');
 monogram.setAttribute('aria-hidden','true');
 const heading=append(make('div',null,'account-identity'),name,make('small','Логин: '+m.login));
 const chip=m.enabled&&!projectOpen?stateChip('Проект закрыт','off'):accountStatus(m);chip.classList.add('account-row-status');
 if(!editable)return append(make('section',null,'pilot-card pg-backup-card account-compact account-readonly'),monogram,heading,chip);
 const more=make('summary','⋯','account-more');
 more.setAttribute('aria-label','Действия: '+m.name);more.title='Действия с аккаунтом';
 const editor=detail('Изменить имя и логин',edit);
 const actions=append(make('div',null,'account-menu-body'),make('strong','Действия с аккаунтом'),editor);
 if(m.enabled&&projectOpen)actions.append(passwordReset(slug,'manager',m));
 actions.append(append(make('div',null,'account-actions'),change,archive));
 const menu=append(make('details',null,'account-menu'),more,actions);
 menu.addEventListener('toggle',()=>{
  if(menu.open&&menu.isConnected)for(const other of menu.closest('.pilot-panel').querySelectorAll('.account-menu[open]'))if(other!==menu)other.open=false;
 });
 menu.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&menu.open){menu.open=false;more.focus();event.stopPropagation();}
 });
 return append(make('section',null,'pilot-card pg-backup-card account-compact'),monogram,heading,chip,menu);
}
function managerArchive(slug,rows){
 const title='Архив управляющих ('+rows.length+')';
 const list=make('div',null,'account-archive');
 list.append(make('p','Доступ отключён. После восстановления аккаунт вернётся в список, но доступ нужно включить отдельно.'));
 for(const m of rows){
  const who=append(make('div',null,'account-archive-identity'),make('strong',m.name),make('small','Логин: '+m.login));
  const restore=button('Восстановить',()=>managerState(slug,m.id,'restore','Аккаунт восстановлен. Доступ пока отключён.'),'pg-print');
  list.append(append(make('div',null,'account-archive-row'),who,restore));
 }
 return card('Архив',detail(title,list));
}
function projectStats(label,count){
 const metric=make('strong',count.connected+' из '+count.total);
 return append(make('div',null,'project-stat'),make('span',label),metric);
}
function projectCooks(cooks){
 const states={active:['Подключён','active'],pending:['Ожидает входа','pending'],off:['Отключён','off'],blocked:['Проект закрыт','off']};
 const list=make('div',null,'project-cooks');
 for(const cook of cooks){
  const [label,color]=states[cook.state]||states.off;
  const who=append(make('div',null,'account-archive-identity'),make('strong',cook.name),make('small',cook.point));
  list.append(append(make('div',null,'account-archive-row'),who,stateChip(label,color)));
 }
 return cooks.length?list:make('p','Аккаунтов поваров пока нет.');
}
async function ownerView(){
 const {companies}=await api('/api/companies');
 const panel=make('section',null,'pilot-panel');
 view.replaceChildren(...ownerShell('КАБИНЕТ ВЛАДЕЛЬЦА','Компании','Сотрудники и доступ по каждой компании.','summary'),panel);
 for(const c of companies){
  const {project,members,cooks}=await api(where(c.slug,'project-team'));
  const on=project.active===true;const editable=c.slug===TEST_SCOPE;
  const gate=form([
   controls('Доступ включён',field('enabled','checkbox',project.enabled)),
   controls('Доступ до (включительно, МСК)',field('through','date',project.through||'')),
   make('p','Оставь дату пустой, если доступ бессрочный.','form-hint')
  ],'Сохранить доступ',async d=>{
   await api(where(c.slug,'access'),{enabled:d.enabled==='on',through:d.through||null});await render();note('Срок и статус сохранены.');
  });
  const manager=on?detail('+ Добавить управляющего',accountForm(c.slug,'manager')):make('p','Для создания аккаунта открой доступ проекту.');
  const accessText=on?'Доступ открыт':project.enabled?'Срок истёк':'Доступ закрыт';
  const date=project.through?.split('-').reverse().join('.');
  const until=date?'До '+date+' включительно (МСК)':on?'Без ограничения по дате':'Дата окончания не задана';
  const current=members.filter(v=>!v.archivedAt);
  const archived=members.filter(v=>v.archivedAt);
  const companyCard=card(c.name,make('p','Точки: '+c.points.join(', ')));
  const staff={total:project.managers.total+project.cooks.total,connected:project.managers.connected+project.cooks.connected};
  companyCard.append(append(make('div',null,'company-staff'),
   make('h3','Сотрудники этой компании'),
   append(make('div',null,'company-staff-total'),make('strong',String(staff.connected)),make('span','подключено · всего '+staff.total)),
   append(make('div',null,'project-stats'),projectStats('Управляющие',project.managers),projectStats('Повара',project.cooks))));
  const header=append(make('div',null,'company-compact-head'),make('h3',project.name),stateChip(accessText,on?'active':project.enabled?'pending':'off'));
  const team=make('div',null,'project-team');
  team.append(make('p','Подключены те, кто завершил настройку пароля и сейчас имеет доступ. Это не статус онлайн.'));
  team.append(make('h3','Управляющие','company-team-title'));
  for(const m of current)team.append(managerCard(c.slug,m,on,editable));
  if(!current.length)team.append(make('p','Пока нет управляющих.','company-empty'));
  if(editable)team.append(append(make('section',null,'pilot-card pg-backup-card company-add'),manager));
  if(editable&&archived.length)team.append(managerArchive(c.slug,archived));
  team.append(make('h3','Повара','company-team-title'),projectCooks(cooks));
  const conditions=detail('Изменить срок и доступ',gate);
  const teamPanel=detail('Команда компании',team);
  teamPanel.open=openTeams.has(c.slug);
  teamPanel.addEventListener('toggle',()=>{if(teamPanel.isConnected){if(teamPanel.open)openTeams.add(c.slug);else openTeams.delete(c.slug);}});
  const module=append(make('section',null,'company-project'),header,make('p',until,'project-until'));
  if(editable)module.append(conditions);
  companyCard.append(teamPanel,make('p','Доступ по проектам','project-kicker'),module);panel.append(companyCard);
 }
 view.append(controlDock([['companies','Компании','summary',render]],'companies'));
}
function labelForm(label=null){
 const f=choice('format',[['30x20','30 × 20 мм'],['58x40','58 × 40 мм']]);if(label)f.value=label.format;
 const composition=make('textarea');composition.name='composition';composition.value=label?.composition||'';composition.rows=2;composition.maxLength=600;
 return form([
  controls('Название',field('name','text',label?.name||'',{required:true,maxLength:90})),controls('Формат',f),
  controls('Состав',composition),controls('Условия хранения',field('storage','text',label?.storage||'',{maxLength:80,placeholder:'Укажи по документу'})),
  controls('Срок, часов',field('hours','number',label?.hours??'',{min:1,max:8760,step:1}))
 ],label?'Сохранить изменения':'Добавить этикетку',async d=>{
  await api(where(scope,'labels'),{...d,id:label?.id||null,hours:d.hours?Number(d.hours):null,revision});await render();note('Этикетка сохранена. Повар увидит её после подтверждения управляющим.');
 });
}
function approval(label){
 return form([
  controls('Основание',choice('authority',[['ТТК','ТТК'],['Маркировка изготовителя','Маркировка изготовителя']])),
  controls('Срок и условия совпадают с документом',field('confirmed','checkbox',false,{required:true}))
 ],'Подтвердить этикетку',async d=>{
  await api(where(scope,'approve'),{id:label.id,revision,authority:d.authority,confirmed:d.confirmed==='on'});await render();note('Этикетка доступна поварам этой доставки.');
 });
}
async function managerView(){
 const tab=managerTab,currentScope=scope,currentGeneration=generation;
 const loading=make('section',null,'pilot-panel');
 const statusLine=make('p',tab==='staff'?'Загружаем команду…':'Загружаем этикетки…','pilot-notice');
 statusLine.setAttribute('role','status');loading.append(statusLine);
 const tabs=controlDock([
  ['catalog','Каталог','catalog',async()=>{managerTab='catalog';await render({verified:true});}],
  ['staff','Команда','staff',async()=>{managerTab='staff';await render({verified:true});}]
 ],tab);
 view.replaceChildren(...ownerShell('КАБИНЕТ УПРАВЛЯЮЩЕГО',session.company.name,
  tab==='staff'?'Сотрудники и точки этой доставки.':'Этикетки и утверждение для кухни.',tab),loading,tabs);
 try{
  if(tab==='staff'){
   const team=await api(where(currentScope,'members'));
   if(!session||generation!==currentGeneration)return;
   const invite=accountForm(currentScope,'cook',session.company.points);
   const people=team.members.filter(m=>m.role==='cook').map(m=>accountCard(currentScope,'cook',m));
   loading.replaceChildren(card('Команда',detail('Создать вход повару',invite),...people));
  }else{
   const data=await api(where(currentScope,'labels'));
   if(!session||generation!==currentGeneration)return;
   revision=data.revision;
   loading.replaceChildren(card('Этикетки',detail('Добавить новую',labelForm())));
   for(const l of data.labels){
    const row=card(l.name,stateChip(l.approved?'Доступна поварам':'Ожидает подтверждения',l.approved?'active':'pending'),detail('Редактировать этикетку',labelForm(l)));
    if(!l.approved)row.append(detail('Подтвердить для кухни',approval(l)));
    loading.append(row);
   }
  }
 }catch(e){
  if(generation===currentGeneration)loading.replaceChildren(card('Не удалось загрузить раздел',button('Повторить',()=>managerView())));
  throw e;
 }
}
function navSelect(tab){
 cookTab=tab;
 for(const id of ['home','prep','ready','custom']){
  const b=q('print-nav-'+id);
  if(id===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 }
}
function cookHome(){
 switchScreen('home');navSelect('home');
 const title=append(make('h1','Печать этикеток','fp-aurora-title'),make('span','Печать этикеток','fp-aurora-glint'));
 title.lastElementChild.setAttribute('aria-hidden','true');
 const banner=append(make('section',null,'home-welcome'),title,make('p',session.company.name+' · '+session.user.point,'pilot-notice'));
 const cinema=append(make('div',null,'copper-cinema'),make('div',null,'copper-print-image'),make('div',null,'copper-light'));
 cinema.setAttribute('aria-hidden','true');
 const row=make('div',null,'choice-grid');
 const makeTile=(id,tab,caption,size,icon)=>{
  const b=button('',()=>cookCatalog(tab),'type-card '+tab);b.id=id;
  return append(b,append(art(icon)),append(make('span',null,'type-content'),make('strong',caption),make('span',size)));
 };
 row.append(makeTile('choose-prep','prep','Полуфабрикаты','30 × 20 мм','catalog'),
  makeTile('choose-ready','ready','Готовое','58 × 40 мм','summary'),
  makeTile('choose-custom','custom','Все этикетки','Каталог компании','backup'));
 for(const b of row.children)b.firstElementChild.classList.add('type-icon');
 home.replaceChildren(banner,append(make('div',null,'fp-home-printer-stage'),cinema),row);
}
async function cookCatalog(tab,{verified=false}={}){
 if(!verified)await verify();
 if(!session)return;
 const requestGeneration=generation;
 switchScreen('catalog');navSelect(tab);
 const loading=make('p','Загружаем этикетки…','pilot-notice');loading.setAttribute('role','status');
 catalog.replaceChildren(make('h2',titles[tab],'pilot-catalog-heading'),loading);
 let list;
 try{list=await api(where(scope,'labels'));}
 catch(e){if(generation===requestGeneration)loading.replaceWith(button('Повторить загрузку',()=>cookCatalog(tab),true));throw e;}
 if(!session||generation!==requestGeneration)return;
 revision=list.revision;
 const small=tab==='prep'?'30x20':'58x40';
 const selected=tab==='custom'?list.labels:list.labels.filter(l=>l.format===small);
 const head=make('h2',titles[tab],'pilot-catalog-heading');
 const strip=append(make('div',null,'catalog-summary'),make('span',session.company.name+' · '+session.user.point),make('span',selected.length+' поз.'));
 catalog.replaceChildren(head,strip,make('p',window.FARUKH_COMPANY_TEST_PRINT?.available()?'Доступна пробная печать':'Для Bluetooth-печати открой Android-приложение','pilot-notice'),
  button('Обновить каталог',()=>cookCatalog(tab),true));
 if(!selected.length){catalog.append(make('p','Каталог пока пуст','pilot-empty'));return;}
 const listNode=make('div',null,'product-list');
 for(const row of selected){
  const b=button('',async()=>{
   const preview=await api(where(scope,'preview'),{id:row.id,revision});if(preview.sample!==true)throw Error('Это не тестовая этикетка.');
   paper.dataset.format=preview.label.format;
   q('print-size-badge').textContent=preview.label.format==='30x20'?'30 × 20 мм':'58 × 40 мм';
   paper.replaceChildren(make('p','ТЕСТ · НЕ ДЛЯ ПРОИЗВОДСТВА','watermark'),make('strong',preview.label.name),make('p',preview.company+' · '+preview.point));
   paper.hidden=false;
   const print=q('test-print');
   const bridge=window.FARUKH_COMPANY_TEST_PRINT;
   print.hidden=!bridge?.available();
   print.onclick=()=>void run(async()=>{
    if(!window.confirm('Напечатать одну пробную этикетку? Она не для продукции.'))return;
    print.disabled=true;
    q('preview-status').textContent='Проверяю доступ и принтер…';
    try{
     const sample=await api(where(scope,'test-print'),{id:row.id,revision,confirmed:true});
     await bridge.send(sample);
     q('preview-status').textContent='Android подтвердил отправку. Проверь наклейку на принтере.';
    }catch(e){q('preview-status').textContent=e.message;throw e;}finally{print.disabled=false}
   });
   q('preview-status').textContent='Тестовый макет. На принтер ничего не отправлено.';
   if(!dialog.open)dialog.showModal();
  },'product-select');
  b.setAttribute('aria-label','Открыть тестовую этикетку: '+row.name);
  const object=make('span',null,'pilot-product-art');object.dataset.kind=row.format==='30x20'?'prep':'ready';object.setAttribute('aria-hidden','true');
  b.append(append(make('span',null,'product-visual'),object),append(make('span',null,'product-tile-info'),make('strong',row.name),make('small',row.format==='30x20'?'30 × 20 мм':'58 × 40 мм')));
  listNode.append(append(make('article',null,'product-tile'),b));
 }
 catalog.append(listNode);
}
async function render({verified=false}={}){
 closePaper();if(!verified)await verify();if(!session)return;
 if(session.user.mustChangePassword)return rotateForm();
 entry.hidden=true;entry.replaceChildren();app.dataset.fpEntry='active';logout.hidden=false;
 if(session.user.role==='owner'){switchScreen('manage');await ownerView();}
 else if(session.user.role==='manager'){switchScreen('manage');await managerView();}
 else if(cookTab==='home')cookHome();
 else await cookCatalog(cookTab,{verified:true});
}
async function signOut(){if(scope)await api('/api/logout',{});scope=null;reset();}
logout.onclick=()=>void run(signOut);
q('pilot-home').onclick=()=>void run(()=>session?.user.mustChangePassword?rotateForm():session?.user.role==='cook'?cookHome():picker());
q('print-nav-home').onclick=()=>void run(cookHome);
for(const tab of ['prep','ready','custom'])q('print-nav-'+tab).onclick=()=>void run(()=>cookCatalog(tab));
q('close-preview').onclick=closePaper;
let saved=null;
try{saved=sessionStorage.getItem(savedScope)}catch{}
reset();
const entryParams=new URLSearchParams(location.search);
if(entryParams.get('owner')==='1')void run(enterOwner);
else {
 const direct=entryParams.get('staff')==='1';
 if(direct)entryForm('staff');
 if(direct||saved===TEST_SCOPE){
  const firstGeneration=generation;
  void api('/api/session?scope='+encodeURIComponent(TEST_SCOPE)).then(restored=>{
   if(busy||session||generation!==firstGeneration)return;
   return run(async()=>{adopt(restored,TEST_SCOPE);await render({verified:true});});
  }).catch(()=>{}); // Unconfirmed sessions never show a working catalog.
 }
}
setInterval(()=>{if(!busy&&session&&document.visibilityState==='visible')void verify().catch(()=>{});},15_000);
