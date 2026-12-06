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
 const step4=field('step3'),mirror=make('textarea','ttk-formatting178'),formatRow=make('tr','screen-only');
 const formatTh=make('th','','Оформление'),formatTd=make('td');
 formatTh.scope='row';mirror.id='ttkFormatting178';mirror.rows=2;mirror.setAttribute('aria-label','Оформление');mirror.title='Тот же текст, что в шаге 4 вкладки «Технология»';
 formatTd.append(mirror);formatRow.append(formatTh,formatTd);
 const syncMirror=()=>{if(mirror.value!==step4.value)mirror.value=step4.value};
 step4.addEventListener('input',syncMirror);
 mirror.addEventListener('input',()=>{
  if(step4.value===mirror.value)return;
  step4.value=mirror.value;
  step4.dispatchEvent(new Event('input',{bubbles:true}));
 });
 let storageView;
 function storageLayout(dish){
  const schema=window.readyStorageSchema178;
  if(!schema||!storageBody||storageView===dish)return;
  storageView=dish;
  if(headingText)headingText.textContent=dish?schema.heading:originalHeading;
  if(!dish){
   formatRow.remove();
   for(const row of originalRows){row.cells[0].textContent=originalLabels.get(row);row.querySelector('textarea')?.removeAttribute('aria-label');storageBody.append(row)}
   return;
  }
  for(const [key,label] of schema.fields){
   const row=key==='step3'?formatRow:storageRows.get(key);
   if(!row)continue;
   row.cells[0].textContent=label;
   const input=row.querySelector('textarea');if(input)input.setAttribute('aria-label',label);
   storageBody.append(row);
  }
 }
 const allergyBlock=$('allergyEditor')?.closest('.block');
 const allergyConfirm=button('secondary ttk-confirm177','Подтвердить состав и аллергены');allergyConfirm.id='ttkAllergyConfirm177';
 if(allergyBlock)allergyBlock.querySelector('.inner').append(allergyConfirm);
 allergyConfirm.onclick=()=>{$('allergyChecked28').click();calc();refresh()};

 let chosen='recipe',lastTab='',pending=0;
 const oldTab=tab34;
 const baseTab=v=>v==='storage'?'control':v==='document'?'all':v;
 function refresh(){
  if(!isDish()||!ed.classList.contains('active'))return;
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
  if(isDish()&&tab==='storage')syncMirror();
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
  'Условия хранения':()=>['storage',missing(['temp','life','storage','sale','transport'])||$('storageStatus').querySelector('button')||field('life')],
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
 state('recipe');
})();
