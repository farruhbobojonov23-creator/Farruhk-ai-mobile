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
   for(const row of [groupStorage,groupTransfer,modeRow,packRow,legacyRow])row.remove();
   for(const row of originalRows){row.hidden=false;row.cells[0].textContent=originalLabels.get(row);storageBody.append(row)}
   return;
  }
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
 // Storage confirmation is a separate per-card decision, not a bulk status.
 const storageKeys184=['sale','life','temp','storage','transport'];
 const label184={sale:'Отпуск',life:'Срок годности',temp:'Температура готового блюда',storage:'Условия хранения готового блюда',transport:'Перевозка'};
 const cleanReview184=v=>v.replace(/^На проверку(?:, только для охлаждённой продукции)?\s*:\s*/iu,'').trim();
 const snapshot184=()=>Object.fromEntries(['title','category',...storageKeys184].map(k=>[k,field(k).value]));
 const effective184=f=>({...f,...Object.fromEntries(['life','temp','storage'].map(k=>[k,cleanReview184(f[k])]))});
 let storageBasis184='', storageCandidate184=null;
 const storageDialog184=make('dialog','data-dialog');storageDialog184.id='storageApproval184';storageDialog184.setAttribute('aria-labelledby','storageApprovalTitle184');
 const storageHeading184=make('h2','','Подтвердить режим хранения');storageHeading184.id='storageApprovalTitle184';
 const storageSummary184=make('div','');const storageRecordLabel184=make('label','','Документ-основание (название, номер или дата)');
 const storageRecord184=make('input','');storageRecord184.type='text';storageRecord184.required=true;storageRecord184.maxLength=220;
 storageRecord184.setAttribute('aria-label','Документ-основание');storageRecordLabel184.append(storageRecord184);
 const storageAttestLabel184=make('label',''); const storageAttest184=make('input','');storageAttest184.type='checkbox';storageAttest184.required=true;
 storageAttestLabel184.append(storageAttest184,document.createTextNode(' Я сверил срок и режим с документом для этого блюда.'));
 const storageFeedback184=make('p','');storageFeedback184.setAttribute('role','status');storageFeedback184.style.color='var(--text)';
 const storageCancel184=button('secondary','Отмена');const storageApprove184=button('primary','Подтвердить проверенный режим');storageApprove184.disabled=true;
 const storageActions184=make('div','row');storageActions184.append(storageCancel184,storageApprove184);
 storageDialog184.append(storageHeading184,storageSummary184,storageRecordLabel184,storageAttestLabel184,storageFeedback184,storageActions184);
 document.body.append(storageDialog184);
 storageCancel184.onclick=()=>storageDialog184.close();
 const toggleApprove184=()=>{storageApprove184.disabled=!storageAttest184.checked||storageRecord184.value.trim().length<4};
 storageRecord184.oninput=toggleApprove184;storageAttest184.onchange=toggleApprove184;
 storageApprove184.onclick=()=>{
  if(storageApprove184.disabled||!storageCandidate184||!isDish()||JSON.stringify(snapshot184())!==storageCandidate184.before||modeSelect.value!==storageCandidate184.mode){
   storageFeedback184.textContent='Карта изменилась. Закройте окно и проверьте поля заново.';return;
  }
  const checked=storageCandidate184.checked;
  if(handling.missing(checked,modeSelect.value)||!handling.canShowStorage(checked,true)){
   storageFeedback184.textContent='Этот режим нельзя подтвердить. Проверьте условия хранения готового блюда.';return;
  }
  for(const key of ['life','temp','storage'])field(key).value=checked[key];
  storageBasis184=storageRecord184.value.trim();storageConfirmed=true;
  storageDialog184.close();syncHandling();updateStorage();resizeText();dirtyMark28();calc();
 };
 const oldStorage184=updateStorage;updateStorage=function(...args){
  const result=oldStorage184.apply(this,args);
  if(!isDish()||!handling?.pending)return result;
  const box=$('storageStatus'),b=box.querySelector('button'),note=box.querySelector('span');
  if(!b||!note)return result;
  const announce=t=>{note.textContent=t;note.title=t;note.setAttribute('role','status')};
  b.onclick=()=>{
   if(storageConfirmed){storageConfirmed=false;storageBasis184='';updateStorage();syncHandling();dirtyMark28();calc();return}
   const f=snapshot184(), checked=effective184(f), absent=handling.missing(checked,modeSelect.value);
   if(absent){announce('Заполните поле «'+label184[absent]+'».');focus(field(absent));return}
   if(!handling.canShowStorage(checked,true)){
    announce('Укажите условия охлаждения и отдельный режим для охлаждённого блюда. Горячую подачу и охлаждённое хранение не объединяйте.');focus(field('storage'));return;
   }
   storageCandidate184={before:JSON.stringify(f),checked,mode:modeSelect.value};
   storageSummary184.replaceChildren();
   for(const k of ['life','temp','storage']){
    const value=k==='life'?handling.compactLife(checked.life,checked.temp):handling.first(checked[k]);
    if(value)storageSummary184.append(make('p','',label184[k]+': '+value));
   }
   storageRecord184.value='';storageAttest184.checked=false;storageFeedback184.textContent='';toggleApprove184();storageDialog184.showModal();
  };
  if(storageConfirmed&&storageBasis184)announce('✓ Режим подтверждён. Сохраните ТТК, если только что внесли изменения.');
  return result;
 };
 const oldStorageOpen184=openDoc;openDoc=function(d,...args){storageBasis184=d?.storageConfirmed?String(d.storageBasis184??''):'';return oldStorageOpen184.call(this,d,...args)};
 const oldStorageFresh184=fresh;fresh=function(...args){storageBasis184='';return oldStorageFresh184.apply(this,args)};
 const oldStorageGet184=get;get=function(...args){const d=oldStorageGet184.apply(this,args);if(d.docType30!=='pf'&&d.storageConfirmed&&storageBasis184)d.storageBasis184=storageBasis184;return d};
 updateStorage();
 // A cold-roll approval applies only to the saved cards explicitly selected against one document.
 const groupCategory185='Холодные роллы';
 const groupButton185=button('secondary','Подтвердить режим для нескольких ТТК');
 const groupBar185=make('div','row');groupBar185.id='coldGroup185';groupBar185.hidden=true;
 const groupResult185=make('span','');groupResult185.setAttribute('role','status');groupBar185.append(groupButton185,groupResult185);
 $('categoryStrip37')?.after(groupBar185);
 const groupDialog185=make('dialog','data-dialog');groupDialog185.id='coldApproval185';groupDialog185.setAttribute('aria-labelledby','coldApprovalTitle185');
 groupDialog185.style.maxHeight='85dvh';
 const groupTitle185=make('h2','','Подтверждение хранения · холодные роллы');groupTitle185.id='coldApprovalTitle185';
 const groupIntro185=make('p','','Отметьте только роллы, для которых один документ подтверждает указанные срок, температуру и условия. Новые карты в группу автоматически не добавляются.');
 const groupList185=make('fieldset','');groupList185.style.cssText='max-height:38dvh;overflow:auto;margin:8px 0;padding:8px 12px;min-width:0';
 const groupBasis185=make('input','');groupBasis185.type='text';groupBasis185.maxLength=220;groupBasis185.setAttribute('aria-label','Общий документ-основание');
 const groupLabel185=make('label','','Общий документ-основание (название, номер или дата)');groupLabel185.append(groupBasis185);
 const groupCheck185=make('input','');groupCheck185.type='checkbox';
 const groupAttest185=make('label','');groupAttest185.append(groupCheck185,document.createTextNode(' Я сверил данные всех отмеченных карт с этим документом.'));
 const groupStatus185=make('p','');groupStatus185.setAttribute('role','status');groupStatus185.style.color='var(--text)';
 const groupApply185=button('primary','Подтвердить выбранные карты'),groupClose185=button('secondary','Закрыть');
 const groupActions185=make('div','row');groupActions185.append(groupClose185,groupApply185);
 groupDialog185.append(groupTitle185,groupIntro185,groupList185,groupLabel185,groupAttest185,groupStatus185,groupActions185);document.body.append(groupDialog185);
 let groupOriginal185=null,groupCards185=new Map();
 function selectable185(d){
  const f=d.fields;if(typeOf30(d)!=='dish'||String(f?.category||'').trim()!==groupCategory185||!f.title||/тест|контрольная проработка|не для реализации/iu.test(f.title+' '+(f.sale||'')))return null;
  if(d.storageConfirmed&&handling.canShowStorage(f,true))return null;
  const checked=effective184({...f,life:String(f.life??''),temp:String(f.temp??''),storage:String(f.storage??'')});
  if(handling.missing(checked,handling.mode(d.readyDispatchMode179))||!handling.canShowStorage(checked,true))return null;
  const life=handling.compactLife(checked.life,checked.temp),temp=handling.first(checked.temp),cond=handling.first(checked.storage);
  const duration=life.match(/\b(\d+(?:[.,]\d+)?)\s*(?:час(?:а|ов)?|ч\.)(?=$|[\s.,;])/iu);
  const range=temp.match(/\+\s*(\d+)\s*(?:…|\.\.\.|[–—-]|до)\s*\+\s*(\d+)\s*°\s*[CС]/iu);
  if(!duration||!range||!cond||/не хранить|не оставлять/iu.test(life+' '+cond))return null;
  // Keep exact terms grouped; descriptions can differ and must each be covered by the user's document.
  const term=life.toLowerCase().replace(/[.]+$/,'').replace(/\s+/g,' ').trim();
  return {checked,life,temp,cond,group:term+'|'+range[1]+'|'+range[2]};
 }
 function updateGroup185(){
  const selected=[...groupCards185.values()].filter(x=>x.select.checked);
  const same=new Set(selected.map(x=>x.data.group)).size<=1;
  groupApply185.disabled=!(selected.length&&same&&groupBasis185.value.trim().length>=4&&groupCheck185.checked);
  groupStatus185.textContent=!same?'Выберите карты с одинаковым сроком и температурой. Разные режимы подтверждайте отдельно.':selected.length?'Выбрано: '+selected.length+'.':'Отметьте карты, которые покрывает документ.';
 }
 function showGroup185(){
  if(docsReadError65||ed.classList.contains('active')){groupResult185.textContent='Сначала закройте редактор и проверьте, что база доступна.';return}
  groupOriginal185=docs;groupCards185.clear();
  groupBasis185.value='';groupCheck185.checked=false;groupList185.replaceChildren(make('legend','','Карты для проверки'));
  for(const d of docs){
   const data=selectable185(d);if(!data)continue;
   const select=make('input','');select.type='checkbox';
   const line=make('label','');line.style.cssText='display:flex;gap:10px;align-items:flex-start;margin:0;padding:9px 0;border-bottom:1px solid var(--line, #8599ad)';
   const words=make('span','');words.append(make('strong','',d.fields.title+' · '+(d.fields.code||'')),make('span','',' '+data.life+' · '+data.temp),make('span','',' Условия: '+data.cond));
   line.append(select,words);groupList185.append(line);
   select.onchange=()=>{groupCheck185.checked=false;updateGroup185()};
   groupCards185.set(d.id,{select,data});
  }
  if(!groupCards185.size)groupList185.append(make('p','','Нет неподтверждённых карт с заполненным режимом хранения.'));
  updateGroup185();groupDialog185.showModal();
 }
 groupButton185.onclick=showGroup185;groupClose185.onclick=()=>groupDialog185.close();
 groupBasis185.oninput=()=>{groupCheck185.checked=false;updateGroup185()};groupCheck185.onchange=updateGroup185;
 groupApply185.onclick=()=>{
  if(groupApply185.disabled||!groupCheck185.checked||groupBasis185.value.trim().length<4)return;
  if(docs!==groupOriginal185||docsReadError65){groupStatus185.textContent='База изменилась. Закройте окно и откройте список заново.';groupApply185.disabled=true;return}
  const chosen=new Map([...groupCards185].filter(([,x])=>x.select.checked));
  if(!chosen.size||new Set([...chosen.values()].map(x=>x.data.group)).size!==1)return;
  try{
   const next=docs.map(d=>{
    const choice=chosen.get(d.id);if(!choice)return d;
    const item=selectable185(d);
    if(!item||JSON.stringify(item)!==JSON.stringify(choice.data))throw Error('Одна из карт изменилась. Откройте список заново.');
    return {...d,fields:item.checked,storageConfirmed:true,storageBasis184:groupBasis185.value.trim()};
   });
   writeDocs65(next);docs=next;groupDialog185.close();render();dashboard32();
   groupResult185.textContent='✓ Подтверждено и сохранено: '+chosen.size+'.';
  }catch(e){groupStatus185.textContent=e.message||'Не удалось сохранить карты.'}
 };
 const previousCategories185=renderCategories37;renderCategories37=function(...args){
  const result=previousCategories185.apply(this,args);groupBar185.hidden=selectedCategory37!==groupCategory185;return result;
 };
 state('recipe');
})();
