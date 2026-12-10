/* Shared screen catalog, with original list and TTK actions retained. */
(() => {
 'use strict';
 const phone=matchMedia('(max-width:600px)'), catalogGrid=matchMedia('screen'), compactEditor=matchMedia('(max-width:1049px), (pointer:coarse) and (max-width:1366px)'), library=$('library'), saved=$('saved'), search=$('search');
 function make(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n}
 function button(cls,text,fn){const b=make('button',cls,text);b.type='button';b.onclick=fn;return b}
 const gridSwitch=make('div','mss-phone-bar mss-layout-switch');
 gridSwitch.setAttribute('role','group');gridSwitch.setAttribute('aria-label','Вид карточек');
 let layout='grid';
 try{if(localStorage.getItem('mss-phone-library-layout')==='list')layout='list'}catch{}
 function setLayout(mode){
  layout=mode;library.dataset.phoneLayout=mode;
  grid.setAttribute('aria-pressed',String(mode==='grid'));list.setAttribute('aria-pressed',String(mode==='list'));
  try{localStorage.setItem('mss-phone-library-layout',mode)}catch{}
  requestAnimationFrame(retryVisibleTitles);
 }
 const grid=button('secondary','Сетка',()=>setLayout('grid')),list=button('secondary','Список',()=>setLayout('list'));
 gridSwitch.append(grid,list);$('librarySummary37').before(gridSwitch);setLayout(layout);

 const chain=make('section','mss-phone-chain'),bar=make('div','mss-phone-bar'),results=make('div','mss-chain-results'),counter=make('p','mss-chain-count');
 chain.setAttribute('aria-label','Цепочки продукции');counter.setAttribute('role','status');
 let reviewOnly=false,lastDocs,lastLookup,lastQuery,lastReview,expanded='';
 const allBtn=button('secondary','Все связи',()=>select(false)),reviewBtn=button('secondary','Только на проверку',()=>select(true));
 function select(review){reviewOnly=review;expanded='';syncChain()}
 bar.setAttribute('role','group');bar.setAttribute('aria-label','Фильтр связей');bar.append(allBtn,reviewBtn);
 chain.append(bar,counter,results);saved.parentElement.after(chain);
 const linkTab=$('libraryTabs30').querySelector('[data-filter=links]');
 // The dashboard's programmatic click retains its original review-only destination.
 $('libraryTabs30').addEventListener('click',e=>{if(linkTab.contains(e.target)){reviewOnly=!e.isTrusted;expanded='';lastQuery=null}},true);

 function collect(){
  if(lastDocs===docs&&lastLookup)return lastLookup;
  lastDocs=docs;const byRef=new Map(),memo=new Map(),items=[];
  for(const d of docs)for(const out of cardOutputs30(d))byRef.set(out.ref,{name:out.name,doc:d});
  for(const d of docs){
   const count=(d.rows||[]).filter(r=>r.pfRef30).length;if(!count)continue;
   items.push({d,count,issues:linkIssues31(d,docs,memo)});
  }
  const lookup={byRef,items,review:items.filter(x=>x.issues.length).length};
  for(const item of items){
   const visited=new Set();
   const names=d=>{
    if(visited.has(d.id))return [];visited.add(d.id);
    return (d.rows||[]).flatMap(r=>{const source=byRef.get(r.pfRef30);return source?[r.name,source.name,...names(source.doc)]:[r.name]});
   };
   item.hay=[item.d.fields.title,item.d.fields.code,item.d.fields.category,...names(item.d)].map(normalized37).join(' ');
  }
  lastLookup=lookup;return lookup;
 }
 function docButton(d,label,onOpen){return button('mss-chain-open',label,()=>{openDoc(d);if(active===d.id&&$('editor').classList.contains('active'))onOpen?.()})}
 function lines(d,byRef,path){
  const ul=make('ul','mss-chain-tree');
  for(const r of d.rows||[]){
   if(!r.pfRef30&&!r.name?.trim())continue;
   const li=make('li',''),amount=Number(r.net)>0?' · '+r.net+' г':'',source=byRef.get(r.pfRef30);
   if(!r.pfRef30)li.append(make('span','',(r.name||'Без названия')+amount),make('small','','Сырьё'));
   else if(!source||path.has(source.doc.id))li.append(make('span','',(r.name||'Без названия')+amount),make('small','mss-chain-warn',source?'Циклическая связь':'ПФ не найден'));
   else {
    const nest=make('details','mss-chain-nest');
    nest.append(make('summary','',(source.name||r.name)+amount+' · ПФ'));
    nest.addEventListener('toggle',()=>{if(nest.open&&nest.children.length===1)nest.append(lines(source.doc,byRef,new Set([...path,source.doc.id])),docButton(source.doc,'Открыть ТТК ПФ'))});
    li.append(nest);
   }
   ul.append(li);
  }
  return ul;
 }
 function entry(item,byRef){
  const {d,count,issues}=item,f=d.fields,node=make('details','mss-chain-entry');
  const head=make('summary',''),copy=make('span','mss-chain-title');
  copy.append(make('b','',f.title||f.code||'Без названия'),make('small','',[f.code,count+' ПФ',issues.length?'На проверку: '+issues.length:'Без замечаний'].filter(Boolean).join(' · ')));
  head.append(copy,make('span','mss-chain-chevron','›'));node.append(head);
  node.dataset.status=issues.some(i=>i.status==='missing')?'error':issues.length?'warn':'ok';
  function fill(){
   if(node.children.length!==1)return;
   const body=make('div','mss-chain-body');
   body.append(lines(d,byRef,new Set([d.id])));
   body.append(docButton(d,issues.length?'Открыть ТТК и проверить':'Открыть ТТК',issues.length?()=>{tab34('recipe');$('linkReview31').click()}:null));
   node.append(body);
  }
  node.open=expanded===d.id;if(node.open)fill();
  node.addEventListener('toggle',()=>{
   if(!node.isConnected)return;
   if(node.open){expanded=d.id;fill();for(const other of results.children)if(other!==node&&other.open)other.open=false}
   else if(expanded===d.id)expanded='';
  });
  return node;
 }
 function syncChain(){
  const visible=phone.matches&&libraryFilter30==='links';
  library.classList.toggle('mss-show-phone-chain',visible);
  library.classList.toggle('mss-link-filter',libraryFilter30==='links');
  search.placeholder=visible?'Название, номер, ПФ или сырьё':'Название, номер или ингредиент';
  if(!visible)return;
  const sameData=lastDocs===docs, lookup=collect(),q=normalized37(search.value);
  if(sameData&&q===lastQuery&&reviewOnly===lastReview)return;
  lastQuery=q;lastReview=reviewOnly;
  allBtn.textContent='Все связи · '+lookup.items.length;reviewBtn.textContent='Только на проверку · '+lookup.review;
  allBtn.setAttribute('aria-pressed',String(!reviewOnly));reviewBtn.setAttribute('aria-pressed',String(reviewOnly));
  const words=q.split(/\s+/).filter(Boolean);
  const hits=lookup.items.filter(x=>(!reviewOnly||x.issues.length)&&words.every(word=>x.hay.includes(word)));
  counter.textContent=q?'Найдено ТТК: '+hits.length:'ТТК в списке: '+hits.length;
  results.replaceChildren(...(hits.length?hits.map(x=>entry(x,lookup.byRef)):[make('p','mss-chain-empty',q?'По запросу ничего не найдено.':reviewOnly?'Связей, требующих проверки, нет.':'В сохранённых ТТК пока нет связей с ПФ.')]));
 }
 const moreDialog=make('dialog','data-dialog mss-pro-dialog');
 const moreHeading=make('h2',''),moreItems=make('div','mss-pro-menu');
 moreHeading.id='mssProMenuTitle';moreDialog.setAttribute('aria-labelledby',moreHeading.id);
 moreDialog.append(moreHeading,moreItems,button('secondary','Закрыть',()=>moreDialog.close()));document.body.append(moreDialog);
 moreDialog.addEventListener('click',e=>{if(e.target===moreDialog)moreDialog.close()});
 const shown=v=>v!=null&&String(v).trim()!=='';
 const exact=(arr,k)=>arr.find(b=>b.title===k);
 function cal(value,approx=false){return shown(value)&&Number.isFinite(+value)&&+value>=0?(approx?'≈ ':'')+Math.round(+value)+' ккал':'Не заполнено'}
 function grams(value){return shown(value)&&Number(value)>0?Number(value).toLocaleString('ru')+' г':'Не заполнено'}
 const reducedMotion=matchMedia('(prefers-reduced-motion:reduce)');
 const editor=$('editor'),editorBadge=make('div','mss-pro-entry-status');
 editorBadge.hidden=true;$('editorCategory35').after(editorBadge);
 function clearEntry(){editorBadge.hidden=true;editorBadge.replaceChildren()}
 editor.addEventListener('input',clearEntry);
 function statusModel(old,metrics){
  if(old?.classList.contains('error'))return {tone:'error',label:'Ошибка в данных'};
  if(metrics.some(([,value])=>value==='Не заполнено'))return {tone:'error',label:'Не заполнено'};
  if(old?.classList.contains('ok'))return {tone:'ok',label:'Данные проверены'};
  return {tone:'warn',label:'Требует внимания'};
 }
 function typeStatus(label){
  if(reducedMotion.matches)return;
  label.classList.remove('mss-type-on');
  void label.offsetWidth;
  label.classList.add('mss-type-on');
 }
 function chip(model,tappable){
  const n=tappable?button('mss-pro-status','',()=>typeStatus(s)):make('span','mss-pro-status');
  const s=make('span','mss-type-label',model.label);
  s.style.setProperty('--mss-letters',Math.min(24,model.label.length));
  n.dataset.tone=model.tone;
  if(tappable)n.setAttribute('aria-label',model.label+' · повторить эффект');
  s.addEventListener('animationend',()=>s.classList.remove('mss-type-on'));
  n.append(make('span','mss-pro-dot'),s);
  n.firstChild.setAttribute('aria-hidden','true');
  return n;
 }
 function showEntry(model){
  if(!editor.classList.contains('active'))return;
  const n=chip(model,false);editorBadge.replaceChildren(n);editorBadge.hidden=false;
  typeStatus(n.querySelector('.mss-type-label'));
 }
 function renderPro(row,info,kind,name,metrics,allergens,reviewed,open,print){
  const native=[...row.querySelectorAll('.table-actions35 button')],photo=row.querySelector('.table-icon35');
  const status=info.querySelector('.table-status35'),model=statusModel(status.querySelector('.status35'),metrics);
  const badge=chip(model,true);
  if(kind==='set')status.hidden=true;else status.append(badge);
  row._mssOpenPro=()=>{
   open();
   if(kind!=='raw'&&kind!=='set'&&compactEditor.matches&&editor.classList.contains('active'))showEntry(model);
   else if(kind==='raw')typeStatus(badge.querySelector('.mss-type-label'));
  };
  const tag=make('span','mss-pro-tag',kind==='raw'?'Сырьё':kind==='pf'?'Полуфабрикат':kind==='set'?'Сет':'Готовое блюдо');
  tag.dataset.kind=kind;
  const summary=make('div','mss-pro-summary'),stats=make('dl','mss-pro-stats');
  for(const [label,value] of metrics){
   const group=make('div','');group.append(make('dt','',label),make('dd','',value));stats.append(group);
  }
  const found=Array.isArray(allergens)?allergens.filter(Boolean):[];
  const allergy=make('p','mss-pro-allergy',found.length?'Аллергены: '+found.join(', '):reviewed?'По составу не указаны':'Аллергены не подтверждены');
  summary.append(stats);if(kind!=='set'||found.length)summary.append(allergy);
  const actions=make('div','mss-pro-actions'),primary=button('mss-pro-primary',kind==='raw'?'Открыть':'Открыть ТТК',()=>row._mssOpenPro());
  primary.setAttribute('aria-label',(kind==='raw'?'Открыть сырьё: ':'Открыть ТТК: ')+name);
  actions.append(primary);
  if(print){
   const paper=button('mss-pro-icon','А4',print);paper.setAttribute('aria-label','Печать А4: '+name);actions.append(paper);
  }
  const menu=button('mss-pro-icon mss-pro-more','⋯',()=>{
   moreHeading.textContent=name;moreItems.replaceChildren();
   const add=(label,fn)=>moreItems.append(button('secondary',label,()=>{moreDialog.close();fn()}));
   if(photo&&kind==='raw')add('Фото',()=>photo.click());
   const order=['Фото','Изменить','ТТК ПФ','Копировать','Копия','Удалить'];
   for(const b of native.slice().sort((a,b)=>order.indexOf(a.title)-order.indexOf(b.title))){
    const label=b.title||b.textContent.trim();
    if(label==='Открыть'||label==='Открыть ТТК'||label==='А4')continue;
    add(label,()=>b.click());
   }
   moreDialog.showModal();
  });
  menu.setAttribute('aria-haspopup','dialog');menu.setAttribute('aria-label','Действия: '+name);actions.append(menu);
  row.classList.add('mss-pro-card');row.dataset.mssCatalogKind=kind;row.prepend(tag);
  status.before(summary);info.append(actions);
 }
 // Browse motion is triggered by geometry, not by opening a TTK or tapping a status.
 const titleRoot=document.querySelector('body>main'),titleKeys=new WeakMap(),titleRows=new Set(),titlePlayed=new Set(),pendingPhotos=new WeakSet();
 const gridRow=row=>row.closest('#ingredients.active')||(layout==='grid'&&row.closest('#library.active'));
 const titleObserver=typeof IntersectionObserver==='function'&&titleRoot?new IntersectionObserver(entries=>{
  for(const entry of entries){
   const row=entry.target,key=titleKeys.get(row);
   if(!row.isConnected||!key||titlePlayed.has(key)){titleObserver.unobserve(row);titleRows.delete(row);continue}
   if(!catalogGrid.matches||reducedMotion.matches||!gridRow(row)||!entry.isIntersecting||entry.intersectionRatio<.99)continue;
   const img=row.querySelector('.table-icon35>img');
   if(img&&!img.complete){
    if(!pendingPhotos.has(img)){
     pendingPhotos.add(img);
     const retry=()=>{if(titleRows.has(row)&&row.isConnected){titleObserver.unobserve(row);titleObserver.observe(row)}};
     img.addEventListener('load',retry,{once:true});img.addEventListener('error',retry,{once:true});
    }
    continue;
   }
   titleObserver.unobserve(row);titleRows.delete(row);titlePlayed.add(key);
   const label=row.querySelector('.mss-tile-name');if(label)animateName(label);
  }
 },{root:titleRoot,threshold:[0,.99,1]}):null;
 function animateName(label){
  const value=label.textContent,parts=Array.from(value);if(parts.length<2)return;
  const run=parts.map(c=>{const node=make('span','mss-title-letter',c);node.dataset.pending='';return node});
  label.replaceChildren(...run);label.dataset.mssTyping='true';
  const start=performance.now(),interval=Math.max(24,Math.min(47,1100/run.length));let shown=0;
  function finish(){label.textContent=value;delete label.dataset.mssTyping}
  function step(now){
   if(!label.isConnected||reducedMotion.matches||!gridRow(label)){finish();return}
   const target=Math.min(run.length,Math.floor((now-start)/interval)+1);
   while(shown<target)delete run[shown++].dataset.pending;
   if(shown<run.length)requestAnimationFrame(step);else finish();
  }
  requestAnimationFrame(step);
 }
 function sweepTitleRows(){
  for(const row of titleRows)if(!row.isConnected){titleObserver.unobserve(row);titleRows.delete(row)}
 }
 function observeTitle(row,key){
  if(!titleObserver||titlePlayed.has(key))return;
  titleKeys.set(row,key);titleRows.add(row);titleObserver.observe(row);
 }
 function retryVisibleTitles(){
  if(!titleObserver)return;
  sweepTitleRows();
  for(const row of titleRows)if(gridRow(row)){titleObserver.unobserve(row);titleObserver.observe(row)}
 }
 reducedMotion.addEventListener('change',retryVisibleTitles);
 let detailId=0;
 const catalogOpen=new WeakMap();
 function catalog(root){
  sweepTitleRows();
  const isRaw=root.id==='catalogList29',items=isRaw?catalogEntries28():pfCatalog30();
  for(const row of root.querySelectorAll('.agxCompact17')){
   const info=row.querySelector('.agxInfo17'),name=info?.querySelector(':scope > b'),detail=row.querySelector('.table-details35');
   if(!name||!detail||info.querySelector('.mss-tile-name'))continue;
   detail.id='mssPhoneDetail'+(++detailId);
   const key=name.textContent+'|'+(info.querySelector(':scope > small')?.textContent||'');
   const title=button('mss-tile-name',name.textContent,()=>{
    if(detail.open){catalogOpen.delete(root);detail.open=false}
    else{catalogOpen.set(root,key);for(const other of root.querySelectorAll('.table-details35[open]'))other.open=false;detail.open=true}
    sync();
   });
   if(catalogOpen.get(root)===key)detail.open=true;
   const sync=()=>title.setAttribute('aria-expanded',String(detail.open));
   title.setAttribute('aria-controls',detail.id);title.setAttribute('aria-label','Состав и параметры: '+name.textContent);
   detail.addEventListener('toggle',sync);sync();name.after(title);
   const label=name.textContent,sub=info.querySelector(':scope > small')?.textContent||'';
   const item=items.find(i=>i.name===label&&(isRaw||sub.startsWith(i.code+' · ')));
   const data=item?.data||{},loss=shown(data.loss)?data.loss+'%':'Не указаны';
   const direct=exact([...row.querySelectorAll('.table-actions35 button')],'Открыть ТТК');
   const open=()=>direct?direct.click():title.click();
   const print=direct&&item?()=>{direct.click();if(active===item.docId&&$('editor').classList.contains('active'))$('preview28').click()}:null;
   const metrics=isRaw?[['На 100 г',cal(data.kcal,data.verified!==true)],['Потери',loss]]:
    [['Выход партии',grams(item?.mass)],['Хранение',item?.storageConfirmed?([item.temp,item.life].filter(Boolean).join(' · ')||'Не указано'):'Срок не подтверждён']];
   renderPro(row,info,isRaw?'raw':'pf',label,metrics,isRaw?data.allergens:item?.allergens,isRaw?!!data.verified:!!data.allergyReviewed,open,print);
   observeTitle(row,root.id+':'+(item?.ref||key));
  }
 }
 function docsGrid(){
  sweepTitleRows();
  const list=filteredDocs37(search.value.toLowerCase());
  for(const [i,row] of [...saved.querySelectorAll('.ttkCard19')].entries()){
   const info=row.querySelector('.ttkInfo19'),name=info?.querySelector(':scope > b'),open=row.querySelector('.table-actions35 button');
   if(!name||!open||info.querySelector('.mss-tile-name'))continue;
   const title=button('mss-tile-name',name.textContent,()=>row._mssOpenPro?row._mssOpenPro():open.click());
   title.setAttribute('aria-label',open.getAttribute('aria-label'));name.after(title);
   [...info.querySelectorAll('.table-cell35')].find(e=>e.firstElementChild?.textContent==='Выход')?.classList.add('mss-show-yield');
   const d=list[i],f=d?.fields||{},pf=d&&typeOf30(d)==='pf',isSet=typeof isSet203==='function'&&isSet203(d),native=[...row.querySelectorAll('.table-actions35 button')],print=exact(native,'А4');
   const outputs=pf&&d.outputMode30==='multi'?cardOutputs30(d):null;
   const output=outputs?(outputs.length?outputs.length+' выхода':'Не заполнено'):grams(f.yield);
   const metrics=[[pf?'Выход партии':'Выход',isSet&&Number(f.qty)>0?output+' · '+Number(f.qty).toLocaleString('ru')+' шт.':output],pf?['Хранение',d.storageConfirmed?(f.life||'Не указано'):'Срок не подтверждён']:['На 100 г',cal(f.kcal,d?.nutritionPreliminary86===true)]];
   renderPro(row,info,pf?'pf':isSet?'set':'dish',name.textContent,metrics,d?.allergens,!!d?.allergyReviewed28,()=>open.click(),print?()=>print.click():null);
   observeTitle(row,'saved:'+(d?.id||name.textContent));
  }
 }
 const raw=renderCatalog29,pf=renderPf30,prior=render,nav=go;
 renderCatalog29=function(){const v=raw();if(catalogGrid.matches)catalog($('catalogList29'));return v};
 renderPf30=function(){const v=pf();if(catalogGrid.matches)catalog($('pfList30'));return v};
 render=function(){const v=prior();if(library.classList.contains('active')){if(catalogGrid.matches&&libraryFilter30!=='links')docsGrid();syncChain()}return v};
 // Older debounced handlers captured the previous render before this module loaded.
 search.oninput=debounce31(()=>render());
 go=function(id){clearEntry();const v=nav(id);if(id==='library'){if(catalogGrid.matches)docsGrid();syncChain()}return v};
 function resize(){
  if(catalogGrid.matches){catalog($('catalogList29'));catalog($('pfList30'));docsGrid()}
  syncChain();retryVisibleTitles();
 }
 phone.addEventListener('change',resize);catalogGrid.addEventListener('change',resize);resize();
})();
