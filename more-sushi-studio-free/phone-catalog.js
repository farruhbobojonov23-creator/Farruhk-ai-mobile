/* Compact on phones; keep the original tablet/desktop catalogs and TTK actions. */
(() => {
 'use strict';
 const phone=matchMedia('(max-width:600px)'), library=$('library'), saved=$('saved'), search=$('search');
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
 let detailId=0;
 const catalogOpen=new WeakMap();
 function catalog(root){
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
  }
 }
 function docsGrid(){
  for(const row of saved.querySelectorAll('.ttkCard19')){
   const info=row.querySelector('.ttkInfo19'),name=info?.querySelector(':scope > b'),open=row.querySelector('.table-actions35 button');
   if(!name||!open||info.querySelector('.mss-tile-name'))continue;
   const title=button('mss-tile-name',name.textContent,()=>open.click());
   title.setAttribute('aria-label',open.getAttribute('aria-label'));name.after(title);
   [...info.querySelectorAll('.table-cell35')].find(e=>e.firstElementChild?.textContent==='Выход')?.classList.add('mss-show-yield');
  }
 }
 const raw=renderCatalog29,pf=renderPf30,prior=render,nav=go;
 renderCatalog29=function(){const v=raw();if(phone.matches)catalog($('catalogList29'));return v};
 renderPf30=function(){const v=pf();if(phone.matches)catalog($('pfList30'));return v};
 render=function(){const v=prior();if(phone.matches&&library.classList.contains('active')){if(libraryFilter30!=='links')docsGrid();syncChain()}return v};
 // Older debounced handlers captured the previous render before this module loaded.
 search.oninput=debounce31(()=>render());
 go=function(id){const v=nav(id);if(id==='library'&&phone.matches){docsGrid();syncChain()}return v};
 function resize(){
  if(phone.matches){catalog($('catalogList29'));catalog($('pfList30'));docsGrid()}
  syncChain();
 }
 phone.addEventListener('change',resize);resize();
})();
