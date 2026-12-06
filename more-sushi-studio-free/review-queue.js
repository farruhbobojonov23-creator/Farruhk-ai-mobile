/* Dashboard review queue: derives tasks from saved TTKs; navigation never confirms a value. */
(() => {
 'use strict';
 const home=$('home'), actions=home?.querySelector('.iceActions29');
 if(!actions)return;
 const el=(tag,cls,label)=>{
  const n=document.createElement(tag);if(cls)n.className=cls;if(label!==undefined)n.textContent=label;return n;
 };
 const has=v=>v!=null&&String(v).trim()!=='';
 const num=v=>has(v)&&Number.isFinite(+v)&&+v>=0;
 const named=f=>String(f.title||'').trim();
 const isExample=d=>/^(?:test|demo|тест(?:овая|овый)?|демо)(?=$|[^a-zа-яё])/iu.test(named(d.fields));
 const storageKeys=['temp','life','storage','sale','transport'];
 const nutritionKeys=['kcal','p','f','c'];
 const techKeys=['step0','step1','step2','step3','organ0','organ1','organ2','organ3'];
 const fieldSel=k=>'[data-f="'+k+'"]';
 const issueTitle='Что проверить сегодня';
 const queue=el('section','mss-review'),bar=el('div','mss-review-head'),icon=el('span','mss-review-icon');
 queue.id='mssReviewQueue';queue.setAttribute('aria-labelledby','mssReviewTitle');
 icon.setAttribute('aria-hidden','true');
 icon.innerHTML='<svg viewBox="0 0 24 24"><path d="M9 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1H9V5zM8 13l2 2 5-5"/></svg>';
 const head=el('div','mss-review-heading'),title=el('h2','',issueTitle),hint=el('p','','Нажми, чтобы открыть нужное поле');
 title.id='mssReviewTitle';head.append(title,hint);
 const count=el('span','mss-review-count'),all=el('button','mss-review-all','Все задачи');
 all.type='button';all.setAttribute('aria-haspopup','dialog');
 bar.append(icon,head,count,all);
 const preview=el('div','mss-review-preview'),empty=el('p','mss-review-empty');
 queue.append(bar,preview,empty);actions.after(queue);
 const dialog=el('dialog','data-dialog mss-review-dialog'),dialogTitle=el('h2','','Все задачи по ТТК');
 dialog.id='mssReviewDialog';dialogTitle.id='mssReviewDialogTitle';dialog.setAttribute('aria-labelledby',dialogTitle.id);
 const list=el('div','mss-review-list'),close=el('button','mss-review-all','Закрыть');
 close.type='button';close.onclick=()=>dialog.close();dialog.append(dialogTitle,list,close);document.body.append(dialog);

 function collect(){
  const tasks=[],memo=new Map();
  for(const d of docs){
   const f=d.fields;if(isExample(d))continue;
   const name=named(f)||f.code||'Без названия',multi=typeOf30(d)==='pf'&&d.outputMode30==='multi';
   const pf=typeOf30(d)==='pf',ruby=d.rubyLacquerPf,custom=pf&&ruby?.enabled!==false;
   const add=(rank,key,text,tab,selector,critical=false)=>tasks.push({id:d.id,name,rank,key,text,tab,selector,critical});
   const rows=d.rows.filter(r=>r&&(has(r.name)||has(r.gross)||has(r.net)));
   const links=linkIssues31(d,docs,memo);
   if(links.length){
    const missing=links.some(i=>i.status==='missing');
    add(missing?0:35,'links',missing?'Восстановить связь с ПФ':'Проверить связи с ПФ','recipe','#linkReview31',missing);
   }
   const missingStorage=!pf&&window.readyHandling179?window.readyHandling179.missing(f,d.readyDispatchMode179):storageKeys.find(k=>!has(f[k]));
   if(missingStorage)add(pf?13:23,'storage','Указать условия хранения','control',fieldSel(missingStorage),pf);
   else if(!d.storageConfirmed)add(pf?10:21,'storage','Проверить срок хранения','control',fieldSel('life'),pf);

   if(!has(f.title)||!has(f.category))add(45,'identity','Заполнить название и категорию','recipe',fieldSel(has(f.title)?'category':'title'));
   if(!rows.length||rows.some(r=>!has(r.name)||!num(r.gross)||!num(r.net)||+r.net<=0||+r.net>+r.gross))
    add(36,'recipe','Проверить брутто и нетто','recipe','#rows input');
   const missingNutrition=nutritionKeys.find(k=>!num(f[k]));
   if(multi?!(d.outputs30?.length&&d.outputs30.every(o=>validNutrients30(o.data))):missingNutrition)
    add(18,'nutrition','Заполнить КБЖУ','nutrition',multi?'#pfData30':fieldSel(missingNutrition));
   else if(!multi&&d.nutritionPreliminary86===true)
    add(19,'nutrition','Сверить КБЖУ по сырью','nutrition','#ingredientData');
   else if(custom&&(!has(ruby?.nutritionSource)||/не\s+(?:подтвержден|проверен)|требует\s+(?:сверки|проверки)/iu.test(ruby.nutritionSource)))
    add(20,'nutrition','Сверить источник КБЖУ','nutrition','#rubyPfPanel input[placeholder="Этикетка, расчёт или протокол"]');
   const labels=rows.map(r=>r.name).join(' ');
   if(!d.allergyReviewed28||patterns.some(([n,re])=>re.test(labels)&&!d.allergens.includes(n)))
    add(30,'allergens','Сверить аллергены и следы','nutrition','#allergy input');
   const mass=multi?totals30(rows,d.outputs30||[]).valid:num(f.yield)&&+f.yield>0;
   if(!mass||(multi?!d.outputConfirmed30:d.autoYield27))
    add(40,'yield',mass?'Проверить фактический выход':'Указать выход','recipe',multi?'#pfRows30 input[type=number]':fieldSel('yield'));
   const missingTech=techKeys.find(k=>!has(f[k]));
   if(missingTech)add(50,'technology','Заполнить технологию и контроль',missingTech.startsWith('organ')?'control':'technology',fieldSel(missingTech));
   const signature=['author','approver','date'].find(k=>!has(f[k]));
   if(signature)add(60,'sign','Указать ответственных и дату','all',fieldSel(signature));
  }
  return tasks.sort((a,b)=>a.rank-b.rank||a.name.localeCompare(b.name,'ru'));
 }

 function openTask(task){
  const doc=docs.find(d=>d.id===task.id);if(!doc){renderQueue();return;}
  if(dialog.open)dialog.close();
  openDoc(doc);
  if(active!==doc.id||!$('editor').classList.contains('active'))return;
  tab34(typeOf30(doc)==='dish'&&task.key==='storage'?'storage':task.tab);
  // Let the editor finish showing its tab and recalculate field heights.
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   const editor=$('editor');if(active!==doc.id||!editor.classList.contains('active'))return;
   const candidates=[...editor.querySelectorAll(task.selector)].map(n=>window.readyEditorTarget179?.(n)||n);
   if(typeOf30(doc)==='dish'&&candidates[0])window.revealTtkField177?.(candidates[0]);
   for(let detail=candidates[0]?.closest('details');detail;detail=detail.parentElement?.closest('details'))detail.open=true;
   const target=candidates.find(n=>n.getClientRects().length&&!n.disabled);
   if(target){
    target.scrollIntoView({block:'center',inline:'nearest'});
    // Keep the keyboard closed on phones until the cook taps the field.
    if(!matchMedia('(pointer:coarse)').matches)target.focus({preventScroll:true});
    target.classList.add('mss-review-target');
    setTimeout(()=>target.classList.remove('mss-review-target'),2500);
   }else $('editorTabs34')?.scrollIntoView({block:'nearest'});
  }));
 }
 function card(task){
  const b=el('button','mss-review-card');b.type='button';
  b.dataset.issue=task.key;b.dataset.tone=task.critical?'critical':'pending';
  const dot=el('span','mss-review-dot'),copy=el('span','mss-review-copy'),arrow=el('span','mss-review-arrow','›');
  dot.setAttribute('aria-hidden','true');arrow.setAttribute('aria-hidden','true');
  copy.append(el('strong','',task.name),el('small','',task.text));
  b.append(dot,copy,arrow);b.onclick=()=>openTask(task);return b;
 }
 const taskWord=n=>n%100>=11&&n%100<=14?'задач':n%10===1?'задача':n%10>=2&&n%10<=4?'задачи':'задач';
 let current=[],signature='';
 function renderQueue(){
  current=collect();
  const total=current.length;
  const message=docsReadError65?'Не удалось прочитать базу ТТК.':docs.some(d=>!isExample(d))?'По сохранённым ТТК нет открытых задач.':'Задачи появятся после сохранения рабочей ТТК.';
  const signatureNext=JSON.stringify([message,current]);
  if(signature===signatureNext)return;
  signature=signatureNext;
  count.textContent=total+' '+taskWord(total);count.dataset.tone=total?'pending':'ok';
  empty.textContent=message;empty.hidden=total>0;
  const seen=new Set(),top=[];
  for(const t of current){if(seen.has(t.id))continue;seen.add(t.id);top.push(t);if(top.length===3)break;}
  preview.replaceChildren(...top.map(card));
  all.hidden=total<=2&&top.length===total;
  if(dialog.open)list.replaceChildren(...current.map(card));
 }
 all.onclick=()=>{list.replaceChildren(...current.map(card));if(current.length)dialog.showModal()};
 let pending=false;
 const updateExisting=render;
 render=function(){
  const result=updateExisting();
  if(home.classList.contains('active')&&!pending){
   pending=true;requestAnimationFrame(()=>{pending=false;if(home.classList.contains('active'))renderQueue()});
  }
  return result;
 };
 renderQueue();
 // Retain the legacy nodes for the existing dashboard updater, but no longer show redundant controls.
 home.classList.add('mss-review-enabled');
})();
