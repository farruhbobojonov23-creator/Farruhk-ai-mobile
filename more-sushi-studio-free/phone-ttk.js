/* Phone layout for the existing TTK editor. No parallel form, data or print model. */
(()=>{
 'use strict';
 const media=matchMedia('screen and (max-width: 600px)');
 const editor=$('editor'), paper=$('paper'), rows=$('rows'), tabs=$('editorTabs34');
 const scroller=editor.querySelector('.editor-scroll41');
 const add=$('ingredients28'), all=tabs.querySelector('[data-tab="all"]');
 const make=(tag,cls,label)=>{const e=document.createElement(tag);e.className=cls;if(label)e.textContent=label;return e};
 const button=(label,cls='phone-ttk-only phone-mini')=>{const b=make('button',cls,label);b.type='button';return b};
 const active=()=>media.matches;
 const allLabel=all.textContent;
 const addLabel=add.textContent;
 const review=make('section','screen-only phone-ttk-only phone-review');
 review.setAttribute('aria-label','Проверка заполнения');
 const top=make('div','phone-review-head');
 top.append(make('h2','','Проверка ТТК'));
 const total=make('p','');top.append(total);
 const list=make('div','phone-review-list');
 const allFields=button('Открыть все поля');const confirm=button('Проверить и подтвердить аллергены');
 review.append(top,list,allFields,confirm);scroller.prepend(review);
 const groups=[
  ['recipe',()=>field('title').value.trim()?field('category'):field('title')],
  ['recipe',()=>{
   for(const r of rows.querySelectorAll('.phone-filled')){
    const [name,gross,net]=r.querySelectorAll('input');
    if(!name.value.trim())return name;
    if(!gross.value.trim()||Number(gross.value)<0)return gross;
    if(Number(net.value)<=0||Number(net.value)>Number(gross.value))return net;
   }
   return $('ingredients28');
  }],
  ['recipe',()=>field('yield')],
  ['technology',()=>[0,1,2,3].map(i=>field('step'+i)).find(e=>!e.value.trim())||(![0,1,2,3].every(i=>field('organ'+i).value.trim())?field('organ0'):field('step0'))],
  ['nutrition',()=>['kcal','p','f','c'].map(field).find(e=>!e.value.trim())||field('kcal')],
  ['nutrition',()=>$('phoneAllergens')],
  ['control',()=>['temp','life','storage','sale','transport'].map(field).find(e=>!e.value.trim())||field('temp')],
  ['all',()=>['author','approver','date'].map(field).find(e=>!e.value.trim())||field('author')]
 ];
 let full=false, allergyOpen=false, stepOpen=-1, last=null;
 const oldTab=tab34;
 function navigate(tab,target){
  if(tab==='technology'&&target?.dataset.f?.startsWith('organ'))tab='control';
  full=tab==='all';tab34(tab);
  requestAnimationFrame(()=>{
   if(!target?.isConnected)return;
   const step=steps.findIndex(s=>s.text===target);
   if(step>=0){stepOpen=step;refreshSteps()}
   if(target===$('phoneAllergens')){allergyOpen=true;refreshPanels()}
   target.scrollIntoView({block:'center',behavior:'auto'});
   // Highlight instead of opening the Android keyboard without a direct tap.
   target.classList.remove('phone-target');requestAnimationFrame(()=>target.classList.add('phone-target'));
  });
 }
 function updateReview(){
  if(!active()||!editor.classList.contains('phone-review-mode'))return;
  const checks=readiness28(), ok=checks.filter(x=>x[1]==='ok').length;
  total.textContent='Без замечаний: '+ok+' из '+checks.length+' разделов. Это не утверждение карты.';
  list.replaceChildren(...checks.map(([label,state,hint],i)=>{
   const b=button('', 'phone-review-item '+state);
   const icon=make('span','phone-check-icon',{ok:'✓',warn:'!',error:'×'}[state]);icon.setAttribute('aria-hidden','true');
   const words=make('span','');words.append(make('b','',label),make('small','',state==='ok'?'Заполнено':hint));
   b.append(icon,words,make('span','phone-review-arrow','›'));
   b.onclick=()=>{const [tab,target]=groups[i];navigate(tab,target())};
   return b;
  }));
 }
 allFields.onclick=()=>{navigate('all');scroller.scrollTop=0};
 confirm.onclick=()=>$('check28').click();
 const checklist=document.querySelector('#readyList28')?.closest('dialog');
 checklist?.addEventListener('close',updateReview);
 tab34=function(tab){
  const result=oldTab(tab);
  editor.classList.toggle('phone-review-mode',active()&&tab==='all'&&!full);
  if(tab!=='all')full=false;
  if(tab!==last&&active()){
   scroller.scrollTop=0;
   if(tab==='technology')stepOpen=-1;
  }
  last=tab;
  refreshPanels();updateReview();return result;
 };
 all.addEventListener('click',()=>{full=false;if(active()&&last==='all')scroller.scrollTop=0});
 const steps=[...$('steps').querySelectorAll('.step')].map((row,i)=>{
  const text=row.querySelector('textarea'), title=row.querySelector('b');
  const toggle=button('','phone-ttk-only screen-only phone-step');
  const number=make('span','phone-step-no',String(i+1)), copy=make('span','phone-step-copy'), label=make('b','phone-step-label',title.textContent.trim()), sub=make('small','phone-step-sub');
  const arrow=make('span','phone-step-arrow','▾');arrow.setAttribute('aria-hidden','true');
  copy.append(label,sub);toggle.append(number,copy,arrow);title.before(toggle);
  text.id||=(`phoneTtkStep${i}`);toggle.setAttribute('aria-controls',text.id);
  toggle.onclick=()=>{stepOpen=stepOpen===i?-2:i;refreshSteps()};
  return {row,text,toggle,sub,title,label};
 });
 function refreshSteps(){
  const first=steps.findIndex(s=>!s.text.value.trim());
  for(const [i,s] of steps.entries()){
   const opened=stepOpen===i||(stepOpen===-1&&i===first);
   const title=s.title.textContent.trim();if(s.label.textContent!==title)s.label.textContent=title;
   const description=s.text.value.trim().replace(/\s+/g,' ');
   const line=description||'Не заполнено';if(s.sub.textContent!==line)s.sub.textContent=line;
   s.row.classList.toggle('phone-step-open',opened);s.toggle.setAttribute('aria-expanded',String(opened));
  }
 }
 const allergyBody=$('allergyEditor');
 const allergyBlock=allergyBody.closest('.block');
 const allergyToggle=button('Проверить / изменить');allergyToggle.id='phoneAllergens';
 allergyBody.before(allergyToggle);allergyToggle.setAttribute('aria-controls',allergyBody.id);
 // The existing data and trace inputs stay in their original editor.
 allergyToggle.onclick=()=>{allergyOpen=!allergyOpen;refreshPanels()};
 function refreshPanels(){
  refreshSteps();
  allergyBlock.classList.toggle('phone-allergy-open',allergyOpen);
  allergyToggle.setAttribute('aria-expanded',String(allergyOpen));
  allergyToggle.textContent=allergyOpen?'Свернуть аллергены':'Проверить / изменить';
 }
 function refreshRows(){
  for(const r of rows.rows){
   const inputs=[...r.querySelectorAll('input')];
   if(!r.cells[4]||inputs.length<3)continue;
   r.classList.toggle('phone-filled',inputs.some(e=>e.value.trim()));
   if(r.dataset.phoneDecorated)continue;
   r.dataset.phoneDecorated='1';
   for(const [col,label,index] of [[2,'Брутто, г',1],[4,'Нетто, г',2]]){
    r.cells[col].prepend(make('span','phone-ttk-only screen-only phone-field-cap',label));
    inputs[index].setAttribute('aria-label',label);
   }
   const loss=button('Потери');
   loss.setAttribute('aria-expanded','false');
   loss.onclick=()=>{const open=r.classList.toggle('phone-loss-open');loss.setAttribute('aria-expanded',String(open))};
   r.cells[0].prepend(loss);
   const remove=r.querySelector('.row-delete42');
   remove?.addEventListener('click',()=>{if(active()&&rows.rows.length===1)addrow()},true);
  }
 }
 const oldCalc=calc;
 calc=function(...args){const result=oldCalc.apply(this,args);if(active()){refreshRows();refreshPanels()}return result};
 const oldFresh=fresh,oldOpen=openDoc;
 fresh=function(...args){full=false;allergyOpen=false;stepOpen=-1;return oldFresh.apply(this,args)};
 openDoc=function(...args){full=false;allergyOpen=false;stepOpen=-1;return oldOpen.apply(this,args)};
 new MutationObserver(()=>{if(active())refreshRows()}).observe(rows,{childList:true});
 paper.addEventListener('input',e=>{if(active()&&e.target.closest('#steps'))refreshSteps()});
 function viewport(){
  all.textContent=active()?'Проверка':allLabel;add.textContent=active()?'＋ Добавить ингредиент':addLabel;
  editor.classList.toggle('phone-ttk',active());
  editor.classList.toggle('phone-review-mode',active()&&last==='all'&&!full);
  if(active()){refreshRows();refreshPanels();updateReview()}
 }
 media.addEventListener('change',viewport);
 last=paper.dataset.tab34||'recipe';viewport();
})();
