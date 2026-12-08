/* Ready-dish editor workspace. Reuses the existing fields, validation, and print pipeline. */
(() => {
 'use strict';
 const ed=$('editor'),paper=$('paper'),tabs=$('editorTabs34'),scroller=ed.querySelector('.editor-scroll41');
 const sections=['recipe','technology','nutrition','storage','control','document'];
 const oldAll=tabs.querySelector('[data-tab="all"]'), oldNutrition=tabs.querySelector('[data-tab="nutrition"]');
 const oldControl=tabs.querySelector('[data-tab="control"]');
 const readiness=$('check28'), hint=$('yieldHint');
 const isDish=()=>type30.value==='dish';
 const make=(tag,cls,label)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(label)n.textContent=label;return n};
 const button=(cls,label)=>{const n=make('button',cls,label);n.type='button';return n};
 const tag=(node,section)=>{if(node)node.dataset.panel177=section};
 for(const part of paper.querySelectorAll('.block[data-group34]'))tag(part,part.dataset.group34);
 tag(paper.querySelector('.storage-table')?.closest('.block'),'storage');
 for(const part of paper.querySelectorAll('.block'))if(part.querySelector('h3')?.textContent.includes('Нормативная база'))tag(part,'document');
 tag(paper.querySelector(':scope > .paperhead'),'document');tag(paper.querySelector(':scope > .paperfoot'),'document');
 tag(paper.querySelector(':scope > .fields'),'recipe');tag(paper.querySelector(':scope > .facts'),'recipe');
 for(const pair of paper.querySelectorAll(':scope > .pair')){
  pair.dataset.panels177=[...new Set([...pair.children].map(n=>n.dataset.panel177).filter(Boolean))].join(' ');
 }
 const shell=ed.querySelector('.pro-controls32'),storagePanel=$('storageStatus')?.closest('.work-panel47');
 const titlePanel=scroller.querySelector('.editor-hero35');
 const sheet=scroller.querySelector('.sheetwrap'),mass=scroller.querySelector('.mass-settings');
 const massAnchor=document.createComment('recipe tools origin');mass?.before(massAnchor);
 function placeMass(){
  if(!sheet||!mass)return;
  const anchor=isDish()?sheet:massAnchor;
  if(anchor.nextSibling!==mass)anchor.after(mass);
 }
 if(shell) shell.dataset.editorTool177='document';
 const production=scroller.querySelector('.production-tools30');if(production)production.dataset.editorTool177='document';
 if(storagePanel)storagePanel.dataset.editorTool177='storage';
 if(titlePanel)titlePanel.dataset.editorTool177='duplicate';
 const oldCheck=readiness.closest('.work-panel47');if(oldCheck)oldCheck.dataset.editorTool177='duplicate';
 const assist=scroller.querySelector('.pf-tech87');

 const toolbar=make('div','ttk-toolbar177 screen-only');
 const review=button('ttk-mini177 ttk-check177','На проверку');review.id='ttkReview177';review.setAttribute('aria-haspopup','dialog');
 const documentButton=button('ttk-mini177','Реквизиты');documentButton.setAttribute('aria-pressed','false');
 const saveState=make('small','ttk-save177');saveState.setAttribute('role','status');
 toolbar.append(review,documentButton,saveState);tabs.after(toolbar);
 const dialog=make('dialog','data-dialog ttk-review177');
 const dialogTitle=make('h2','','На проверку');dialogTitle.id='ttkReviewHeading177';dialog.setAttribute('aria-labelledby',dialogTitle.id);
 const lead=make('p','','Нажмите на замечание, чтобы перейти прямо к полю.');
 const list=make('div','ttk-review-list177'), close=button('secondary','Вернуться к ТТК');
 close.onclick=()=>dialog.close();dialog.append(dialogTitle,lead,list,close);document.body.append(dialog);
 const storage=paper.querySelector('.storage-table'), storageBody=storage?.tBodies[0];
 const storageStatusHome195=$('storageStatus').parentElement;
 const heading=storage?.closest('.block')?.querySelector('h3');
 const headingText=heading&&[...heading.childNodes].find(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim());
 const originalHeading=headingText?.textContent;
 const originalRows=storageBody?[...storageBody.rows]:[];
 const storageRows=new Map(originalRows.map(row=>[row.querySelector('[data-f]')?.dataset.f,row]));
 const originalLabels=new Map(originalRows.map(row=>[row,row.cells[0].textContent]));
 const handling=window.readyHandling179;
 const row179=(label,control)=>{
  const r=make('tr','screen-only'),th=make('th','',label),td=make('td','');
  th.scope='row';td.append(control);r.append(th,td);return r;
 };
 const group179=label=>{
  const r=make('tr','screen-only ttk-storage-group179'),th=make('th','',label);th.colSpan=2;
  r.append(th);return r;
 };
 const groupStorage=group179('Хранение и срок годности');
 const coldPrint=make('small','ttk-legacy179');
 coldPrint.id='ttkColdSale181';coldPrint.hidden=true;storageRows.get('sale')?.cells[1].append(coldPrint);

 const groupTransfer=group179('Упаковка и перевозка');
 const modeSelect=make('select','');modeSelect.id='ttkDispatch179';modeSelect.setAttribute('aria-label','Способ отпуска');
 for(const [value,label] of [['','По сохранённым данным'],['hall','Только в зале'],['takeaway','Навынос / самовывоз'],['delivery','Доставка'],['both','Навынос и доставка']]){
  const option=make('option','',label);option.value=value;modeSelect.append(option);
 }
 const modeRow=row179('Способ отпуска',modeSelect);
 const pack=make('textarea','');pack.rows=2;pack.id='ttkPackaging179';pack.setAttribute('aria-label','Упаковка');
 const packRow=row179('Упаковка',pack);
 const legacy=make('details','ttk-legacy179'),legacyBody=make('p','');
 legacy.append(make('summary','','Прежняя запись о компонентах'),legacyBody);
 const legacyRow=row179('Сведения о компонентах',legacy);
 let savedPack=null,storageView;
 const aliases=new Map();
 for(const [key,label] of [['life','Срок годности'],['temp','Температура готового блюда'],['storage','Условия хранения готового блюда']]){
  const canonical=field(key),alias=make('textarea','screen-only ttk-alias179');
  alias.id='ttkStorage179-'+key;alias.rows=2;alias.setAttribute('aria-label',label);
  canonical.after(alias);canonical.classList.add('ttk-canonical179');
  alias.addEventListener('input',()=>{const saved=handling?.separate?.(canonical.value);canonical.value=alias.value+(saved?'\n\nОтдельно о компонентах: '+saved:'');canonical.dispatchEvent(new Event('input',{bubbles:true}));});
  aliases.set(key,alias);
 }
 function aliasValue(key){
  const value=field(key).value;
  if(!handling)return value;
  if(key==='life'&&handling.repeatsSale(value,field('sale').value))return '';
  if(key==='temp'&&handling.componentTemp(value))return '';
  if(key==='storage'&&(handling.componentStorage(value)||handling.packagingOnly(value)))return '';
  return key==='life'&&handling.compactLife?handling.compactLife(value,field('temp').value):handling.first?.(value)??value;
 }
 function syncHandling(){
  if(!handling||!isDish()||!storageView)return;
  for(const [key,alias] of aliases){const value=aliasValue(key);if(document.activeElement!==alias&&alias.value!==value)alias.value=value}
  if(handling.profile&&coldPrint){
   const f=Object.fromEntries(['title','category','sale','life','temp','storage','transport'].map(k=>[k,field(k).value]));
   const profile=handling.profile(f), printed=handling.displaySale(f,handling.canShowStorage(f,storageConfirmed));
   coldPrint.hidden=!profile||printed===f.sale.trim();
   const label=profile?'В А4: '+printed:'';
   if(coldPrint.textContent!==label)coldPrint.textContent=label;
  }
  const legacyStorage=field('storage').value, legacyTemp=field('temp').value;
  const value=savedPack??(handling.packagingOnly(legacyStorage)?legacyStorage:'');
  if(document.activeElement!==pack&&pack.value!==value)pack.value=value;
  const mode=modeSelect.value, showPack=handling.showPack(mode,value),showTransport=handling.showTransport(mode,field('transport').value);
  packRow.hidden=!showPack;
  storageRows.get('transport').hidden=!showTransport;
  groupTransfer.hidden=!(showPack&&showTransport);
  const components=[handling.separate?.(legacyTemp)||(handling.componentTemp(legacyTemp)?legacyTemp:''),handling.separate?.(legacyStorage)||(handling.componentStorage(legacyStorage)?legacyStorage:'')].filter(Boolean).join(' ');
  if(legacyBody.textContent!==components)legacyBody.textContent=components;
  legacyRow.hidden=!components;
 }
 function storageLayout(dish){
  if(!storageBody||storageView===dish)return;
  storageView=dish;
  if(headingText)headingText.textContent=dish&&handling?handling.heading:originalHeading;
  if(!dish){
   if($('storageStatus').parentElement!==storageStatusHome195)storageStatusHome195.append($('storageStatus'));
   for(const row of [groupStorage,groupTransfer,modeRow,packRow,legacyRow])row.remove();
   for(const row of originalRows){row.hidden=false;row.cells[0].textContent=originalLabels.get(row);storageBody.append(row)}
   return;
  }
  storage?.before($('storageStatus'));
  const labels={sale:'Отпуск',life:'Срок годности',temp:'Температура готового блюда',storage:'Условия хранения готового блюда',transport:'Перевозка'};
  for(const [key,label] of Object.entries(labels))storageRows.get(key).cells[0].textContent=label;
  storageBody.append(storageRows.get('sale'),groupStorage,storageRows.get('life'),storageRows.get('temp'),storageRows.get('storage'),legacyRow,modeRow,groupTransfer,packRow,storageRows.get('transport'));
  syncHandling();
 }
 modeSelect.onchange=()=>{syncHandling();invalidateStorage28();calc();dirtyMark28()};
 pack.oninput=()=>{savedPack=pack.value;dirtyMark28()};
 window.readyDispatchCurrent179=()=>modeSelect.value;
 window.readyEditorTarget179=n=>isDish()&&aliases.has(n?.dataset.f)?aliases.get(n.dataset.f):n;
 const freshHandling=fresh;fresh=function(...args){
  modeSelect.value='';savedPack=null;
  const r=freshHandling.apply(this,args);syncHandling();return r;
 };
 const openHandling=openDoc;openDoc=function(d,...args){
  const r=openHandling.call(this,d,...args);
  modeSelect.value=handling?.mode(d?.readyDispatchMode179)||'';
  savedPack=d&&Object.hasOwn(d,'readyPackaging179')?String(d.readyPackaging179??''):null;
  legacy.open=false;syncHandling();
  return r;
 };
 const getHandling=get;get=function(...args){
  const d=getHandling.apply(this,args);
  if(d.docType30!=='pf'){
   if(modeSelect.value)d.readyDispatchMode179=modeSelect.value;
   if(savedPack!==null)d.readyPackaging179=savedPack.trim();
  }
  return d;
 };
 const allergyBlock=$('allergyEditor')?.closest('.block');
 const allergyConfirm=button('secondary ttk-confirm177','Подтвердить состав и аллергены');allergyConfirm.id='ttkAllergyConfirm177';
 if(allergyBlock)allergyBlock.querySelector('.inner').append(allergyConfirm);
 allergyConfirm.onclick=()=>{$('allergyChecked28').click();calc();refresh()};

 let chosen='recipe',lastTab='',pending=0;
 const oldTab=tab34;
 const baseTab=v=>v==='storage'?'control':v==='document'?'all':v;
 function refresh(){
  if(!isDish()||!ed.classList.contains('active'))return;
  if(chosen==='storage')syncHandling();
  const tasks=readiness28().filter(x=>x[1]!=='ok');
  review.textContent=tasks.length?'На проверку · '+tasks.length:'На проверку';
  review.dataset.tone=tasks.some(x=>x[1]==='error')?'error':tasks.length?'warn':'ok';
  const s=$('autosave28').textContent.trim();
  const status=$('status').textContent;
  const text=status&&!/^(?:локальный черновик|черновик ·|✓ черновик сохранён)/iu.test(status.trim())?status:/сохран/i.test(s)?s:'';
  if(text!==saveState.textContent)saveState.textContent=text;
  if(dialog.open)drawReviews(tasks);
 }
 function schedule(){if(!pending)pending=requestAnimationFrame(()=>{pending=0;refresh()})}
 function setLabels(){
  if(isDish()&&oldAll.nextElementSibling!==oldControl)oldControl.before(oldAll);
  if(!isDish()&&oldControl.nextElementSibling!==oldAll)oldControl.after(oldAll);
  oldAll.textContent=isDish()?'Хранение':matchMedia('(max-width:600px)').matches?'Проверка':'Всё';
  oldNutrition.textContent=isDish()?'КБЖУ и аллергены':'КБЖУ';
 }
 function state(tab){
  ed.classList.toggle('ttk-work177',isDish());
  if(storagePanel){if(isDish())storagePanel.style.setProperty('display','none','important');else storagePanel.style.removeProperty('display');}
  setLabels();placeMass();storageLayout(isDish());
  if(isDish()&&tab==='storage')syncHandling();
  if(!isDish()){delete ed.dataset.section177;return}
  ed.dataset.section177=tab;
  ed.classList.remove('phone-review-mode');
  for(const b of tabs.querySelectorAll('[data-tab]')){
   const name=b===oldAll?'storage':b.dataset.tab;
   b.setAttribute('aria-pressed',String(tab===name));
  }
  documentButton.setAttribute('aria-pressed',String(tab==='document'));
  if(chosen!==lastTab){
   scroller.scrollTop=0;
   if(tab==='technology'&&assist)assist.open=false;
   lastTab=chosen;
  }
  schedule();
 }
 tab34=function(v){
  if(!isDish()){const r=oldTab(v);state('recipe');return r}
  const next=v==='all'?'document':sections.includes(v)?v:'recipe';
  chosen=next;
  const r=oldTab(baseTab(next));
  state(next);
  return r;
 };
 // Capture only the re-labelled tab; all other existing handlers still run normally.
 tabs.addEventListener('click',e=>{
  if(!isDish()||!e.target.closest('[data-tab="all"]'))return;
  e.preventDefault();e.stopImmediatePropagation();tab34('storage');
 },true);
 documentButton.onclick=()=>tab34('document');
 const onType=type30.onchange;type30.onchange=function(...args){const r=onType?.apply(this,args);tab34('recipe');return r};
 field('category').addEventListener('change',()=>{if(ed.classList.contains('active'))tab34(chosen)});
 const oldOpen=openDoc;
 openDoc=function(...args){const r=oldOpen.apply(this,args);lastTab='';tab34('recipe');return r};
 const priorReady=updateReady28;updateReady28=function(...args){const r=priorReady.apply(this,args);schedule();return r};
 const priorGo=go;go=function(...args){const r=priorGo.apply(this,args);if(args[0]==='editor')state(chosen);return r};
 new MutationObserver(schedule).observe($('status'),{childList:true,characterData:true,subtree:true});
 new MutationObserver(schedule).observe($('autosave28'),{childList:true,characterData:true,subtree:true});
 matchMedia('(max-width:600px)').addEventListener('change',()=>state(chosen));

 const missing=keys=>keys.map(field).find(e=>e&&!e.value.trim());
 const recipeField=()=>{
  for(const tr of $('rows').rows){
   const [n,g,m]=tr.querySelectorAll('input');
   if(![n,g,m].some(e=>e.value.trim()))continue;
   if(!n.value.trim())return n;
   if(g.value===''||+g.value<0)return g;
   if(m.value===''||+m.value<=0||+m.value>+g.value)return m;
  }
  return $('ingredients28');
 };
 const targets={
  'Название и категория':()=>['recipe',missing(['title','category'])||field('title')],
  'Рецептура':()=>['recipe',recipeField()],
  'Выход':()=>['recipe',field('yield').value?field('yield'):recipeField()],
  'Технология и органолептика':()=>{
   const e=missing(['step0','step1','step2','step3','organ0','organ1','organ2','organ3'])||field('step0');
   return [e.dataset.f.startsWith('organ')?'control':'technology',e];
  },
  'КБЖУ':()=>['nutrition',missing(['kcal','p','f','c'])||$('ingredientData')],
  'Аллергены':()=>['nutrition',allergyConfirm],
  'Условия хранения':()=>{const key=activeStorageMissing179();return ['storage',key?field(key):$('storageStatus').querySelector('button')||field('life')]},
  'Ответственные лица':()=>['document',missing(['author','approver','date'])||field('author')],
  'Сырьё для проработки':()=>['recipe',$('ingredients28')],
  'Связанные полуфабрикаты':()=>['recipe',$('linkReview31')||$('ingredients28')],
  'Потери сырья':()=>['recipe',[...$('rows').rows].find(r=>r.querySelector('input').value.trim()&&actualLoss(r)===null)?.querySelector('.loss21 input')||recipeField()]
 };
 // Also used by the dashboard review queue; does not write or confirm anything.
 window.revealTtkField177=(target)=>{
  if(!visible(target))return;
  const step=target.closest('#steps .step');
  if(step)step.querySelector('.phone-step[aria-expanded="false"]')?.click();
  if(allergyBlock?.contains(target)&&ed.classList.contains('phone-ttk')){
   const expand=$('phoneAllergens');if(expand?.getAttribute('aria-expanded')==='false')expand.click();
  }
  if(target.closest('td.loss21')&&ed.classList.contains('phone-ttk')){
   const toggle=target.closest('tr').querySelector('td:first-child .phone-mini[aria-expanded="false"]');toggle?.click();
  }
  for(let details=target.closest('details');details;details=details.parentElement?.closest('details'))details.open=true;
 };
 function visible(n){return n?.isConnected}
 function focus(n){
  n=window.readyEditorTarget179(n);
  if(!visible(n))return;
  window.revealTtkField177(n);
  requestAnimationFrame(()=>{
   if(!visible(n)||!n.getClientRects().length)return;
   n.scrollIntoView({block:'center',inline:'nearest'});
   if(!matchMedia('(pointer:coarse)').matches)n.focus({preventScroll:true});
   ed.querySelector('.ttk-target177')?.classList.remove('ttk-target177');
   n.classList.add('ttk-target177');setTimeout(()=>n.classList.remove('ttk-target177'),2600);
  });
 }
 let taskSignature='';
 function drawReviews(tasks){
  const key=JSON.stringify(tasks);if(key===taskSignature)return;taskSignature=key;
  list.replaceChildren();
  if(!tasks.length){list.append(make('p','ttk-review-empty177','Нет замечаний по заполнению. Это не утверждение карты.'));return}
  for(const [label,tone,desc] of tasks){
   const b=button('ttk-review-row177','');b.dataset.tone=tone;
   const icon=make('span','ttk-review-icon177',tone==='error'?'×':'!');icon.setAttribute('aria-hidden','true');
   const copy=make('span','');copy.append(make('strong','',label),make('small','',desc));
   const arrow=make('span','ttk-review-arrow177','›');arrow.setAttribute('aria-hidden','true');
   b.append(icon,copy,arrow);
   b.onclick=()=>{const [section,target]=(targets[label]||(()=>['control',field('quality')]))();dialog.close();tab34(section);focus(target)};
   list.append(b);
  }
 }
 review.onclick=()=>{taskSignature='';drawReviews(readiness28().filter(x=>x[1]!=='ok'));dialog.showModal()};
 // Deliberate approval of the open card only. The print pipeline still gates unchecked data.
 let storageBasis184='',candidate195=null;
 const keys195=['sale','life','temp','storage','transport'];
 const labels195={sale:'Отпуск',life:'Срок годности',temp:'Температура готового блюда',storage:'Условия хранения готового блюда',transport:'Перевозка'};
 const standardKeys196=Object.keys(standardStorage196);
 const withStandard196=f=>({...f,...standardStorage196});
 const loadStandard196=()=>{
  for(const k of standardKeys196){field(k).value=standardStorage196[k];autoValues[k]=standardStorage196[k]}
 };
 const snapshot195=()=>({id:active||draftId28,type:type30.value,mode:modeSelect.value,
  fields:Object.fromEntries(['title','code','category',...keys195].map(k=>[k,field(k).value]))});
 const effective195=f=>({...f,...Object.fromEntries(['life','temp','storage'].map(k=>[k,
  f[k].replace(/^На проверку(?:, только для охлаждённой продукции)?\s*:\s*/iu,'').trim()]))});
 const noStorage195=f=>/^(?:готов(?:ую|ый|ое) (?:порцию|ролл|блюдо) )?не хранить\.?$/iu.test(handling.first(f.life));
 const assess195=(f,mode,dish)=>{
  if(!f.title.trim())return ['title','Укажите название ТТК, чтобы сохранить режим.'];
  if(!dish){
   const missing=standardKeys196.find(k=>!f[k].trim());
   if(missing)return [missing,'Заполните поле «'+labels195[missing]+'».'];
   return null;
  }
  const missing=handling.missing(f,mode);
  if(missing)return [missing,'Заполните поле «'+labels195[missing]+'». Условия хранения компонентов не заменяют режим готового блюда.'];
  if(!noStorage195(f)&&!handling.canShowStorage(f,true))return ['storage','Укажите отдельный режим для охлаждённого блюда. Для горячего отпуска проверьте описание охлаждения и хранения.'];
  return null;
 };
 const verify195=make('dialog','data-dialog ttk-approve195');
 verify195.id='storageApproval195';
 const headline195=make('h2','','Подтвердить режим хранения');headline195.id='storageHeading195';verify195.setAttribute('aria-labelledby',headline195.id);
 const target195=make('p','ttk-approve-target195'), summary195=make('dl','ttk-approve-list195');
 const assent195=make('label','ttk-approve-check195'),check195=make('input','');check195.type='checkbox';
 assent195.append(check195,document.createTextNode('Я сверил режим для этой позиции. Подтверждение сохранит текущую ТТК вместе с внесёнными правками.'));
 const err195=make('p','ttk-approve-error195');err195.setAttribute('role','status');
 const ok195=button('primary','Подтвердить'),cancel195=button('secondary','Отмена');ok195.disabled=true;
 const action195=make('div','row');action195.append(cancel195,ok195);
 verify195.append(headline195,target195,summary195,assent195,err195,action195);document.body.append(verify195);
 check195.onchange=()=>{ok195.disabled=!check195.checked};
 cancel195.onclick=()=>verify195.close();
 verify195.addEventListener('close',()=>{candidate195=null});
 updateStorage=function(...args){
  const box=$('storageStatus');box.replaceChildren();
  $('draftmark').hidden=false;
  if(!category.value)return;
  const note=make('span','',storageConfirmed?'✓ Режим хранения подтверждён':'Проверьте срок и условия для этой позиции.');
  note.setAttribute('role','status');
  const launch=button('secondary ttk-store195',storageConfirmed?'Снять подтверждение':'Подтвердить режим хранения');
  launch.id='ttkStorageApprove195';
  if(!storageConfirmed)launch.setAttribute('aria-haspopup','dialog');
  box.append(launch,note);
  const openApproval196=(useStandard=false)=>{
   if(storageConfirmed&&!useStandard){storageConfirmed=false;storageBasis184='';syncHandling();updateStorage();dirtyMark28();calc();return;}
   const before=snapshot195(), dish=before.type==='dish';
   const checked=effective195(useStandard?withStandard196(before.fields):before.fields);
   const problem=assess195(checked,before.mode,dish);
   if(problem){note.textContent=problem[1];focus(field(problem[0]));return;}
   candidate195={before:JSON.stringify(before),checked,mode:before.mode,dish};
   target195.textContent=[checked.code.trim(),checked.title.trim()||'Без названия'].filter(Boolean).join(' · ');
   summary195.replaceChildren();
   const hot=dish&&handling.profile(checked)==='hot'&&!noStorage195(checked);
   const values={sale:dish?handling.displaySale(checked,true):checked.sale.trim(),
    life:(hot?'Для охлаждённой продукции: ':'')+handling.compactLife(checked.life,checked.temp),
    temp:noStorage195(checked)?'':handling.first(checked.temp),
    storage:noStorage195(checked)?'':handling.first(checked.storage),
    transport:handling.showTransport(before.mode,checked.transport)?checked.transport.trim():''};
   for(const k of keys195)if(values[k])summary195.append(make('dt','',labels195[k]),make('dd','',values[k]));
   if(useStandard){
    const previous=standardKeys196.filter(k=>before.fields[k].trim()).map(k=>labels195[k]+': '+before.fields[k]).join('\n');
    if(previous)summary195.append(make('dt','','Текущая запись'),make('dd','',previous));
   }
   check195.checked=false;ok195.disabled=true;
   const standard=standardKeys196.every(k=>checked[k]===standardStorage196[k]);
   err195.textContent=useStandard||standard?'Этот режим только для охлаждённой продукции. Подтверждайте его, только если он обоснован для этой позиции.':'';
   verify195.showModal();
  };
  launch.onclick=()=>openApproval196(false);
  if(standardKeys196.some(k=>field(k).value!==standardStorage196[k])){
   const preset=button('secondary ttk-store195','Проверить вариант: 12 ч, +2…+6 °C');
   preset.id='ttkStorageStandard196';preset.setAttribute('aria-haspopup','dialog');
   preset.onclick=()=>openApproval196(true);box.append(preset);
  }
 };
 ok195.onclick=()=>{
  if(!check195.checked||!candidate195||JSON.stringify(snapshot195())!==candidate195.before){
   err195.textContent='Карта изменилась. Откройте окно подтверждения снова.';return;
  }
  const {checked,mode,dish}=candidate195,problem=assess195(checked,mode,dish);
  if(problem){err195.textContent=problem[1];return;}
  const previous=snapshot195().fields, wasConfirmed=storageConfirmed, basis=storageBasis184;
  for(const k of standardKeys196)field(k).value=checked[k];
  storageBasis184='';storageConfirmed=true;
  verify195.close();syncHandling();updateStorage();resizeText();calc();
  // Reuse ordinary validation, local save and the existing cloud queue.
  const id=active||draftId28;
  save();
  const saved=docs.find(d=>d.id===id);
  const stored=saved?.storageConfirmed===true&&standardKeys196.every(k=>saved.fields[k]===checked[k]);
  if(!stored){
   for(const k of standardKeys196)field(k).value=previous[k];
   storageBasis184=basis;storageConfirmed=wasConfirmed;
   syncHandling();updateStorage();resizeText();dirtyMark28();calc();
  }
  const b=$('storageStatus'),n=b.querySelector('[role=status]');
  if(n)n.textContent=stored?'Режим подтверждён и сохранён.':'Не удалось сохранить режим. '+$('status').textContent;
  b.querySelector('button')?.focus({preventScroll:true});
 };
 pack.addEventListener('input',()=>{invalidateStorage28();syncHandling()});
 const style195=make('style','');style195.textContent=`
  #ttkStorageApprove195{min-height:44px}
  #storageApproval195{box-sizing:border-box;width:min(540px,94vw);max-height:88dvh;overflow:auto;padding:16px;background:#173452;color:#f6fbff;border:1px solid #83a8c6;border-radius:14px}
  #storageApproval195 h2{margin:0 0 5px;font-size:18px;color:#fff}
  #storageApproval195 .ttk-approve-target195{margin:0 0 10px;font-weight:800;color:#c8e2f5}
  #storageApproval195 dl{padding:9px 12px;border:1px solid #8eabc5;background:#f5fbff;color:#183247;border-radius:10px;margin:0 0 12px;display:grid;gap:3px}
  #storageApproval195 dt{font-weight:800;margin-top:4px}#storageApproval195 dd{margin:0 0 4px;white-space:pre-wrap;overflow-wrap:anywhere}
  #storageApproval195 label.ttk-approve-check195{display:flex;gap:9px;align-items:flex-start;padding:8px 0;color:#fff}
  #storageApproval195 .ttk-approve-check195 input{width:20px;height:20px;margin:0;flex:0 0 20px}
  #storageApproval195 .row{flex-wrap:wrap}#storageApproval195 .row button{min-height:44px}
  #storageApproval195 .ttk-approve-error195:empty{display:none}
  #storageApproval195 .ttk-approve-error195{color:#ffdcb1}
 `;document.head.append(style195);
 const oldStorageOpen184=openDoc;openDoc=function(d,...args){storageBasis184=d?.storageConfirmed?String(d.storageBasis184??''):'';const r=oldStorageOpen184.call(this,d,...args);
  if(!storageConfirmed&&standardKeys196.every(k=>!field(k).value.trim()))loadStandard196();
  syncHandling();updateStorage();return r};
 const oldStorageFresh184=fresh;fresh=function(...args){storageBasis184='';const r=oldStorageFresh184.apply(this,args);loadStandard196();syncHandling();updateStorage();return r};
 const storageType195=type30.onchange;type30.onchange=function(...args){const r=storageType195?.apply(this,args);updateStorage();return r};
 const oldStorageGet184=get;get=function(...args){const d=oldStorageGet184.apply(this,args);if(d.docType30!=='pf'&&d.storageConfirmed&&storageBasis184)d.storageBasis184=storageBasis184;return d};
 updateStorage();
 state('recipe');
})();
