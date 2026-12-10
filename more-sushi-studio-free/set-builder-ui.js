(() => {
 'use strict';
 const C=window.moreSushiSetCore202,editor=$('editor'),rowBody=$('rows'),cat=field('category');
 if(!C||!editor||!rowBody||!cat)return;
 if(![...cat.options].some(o=>o.value==='Сеты'))cat.add(new Option('Сеты','Сеты'));
 const make=(tag,label='',css='')=>Object.assign(document.createElement(tag),{className:css,textContent:label});
 const btn=(label,action,cls='secondary')=>{const b=make('button',label,cls);b.type='button';b.onclick=action;return b};
 const section=make('section','','sets-panel202 screen-only');section.hidden=true;section.id='setPanel202';
 const bar=make('div','','sets-bar202');bar.append(make('h3','Рецептура на набор'),btn('Добавить готовое блюдо',()=>openPicker(),'primary'));section.append(bar);
 const desc=make('p','Добавляйте блюда порциями. Вес и количество можно изменить по строкам или задать итог набора.','sets-hint202');
 const roster=make('div','','sets-roster202'), totals=make('div','','sets-totals202'), facts=make('div','','sets-hint202');
 totals.setAttribute('aria-live','polite');section.append(desc,roster,totals,facts);
 const wrap=editor.querySelector('.sheetwrap');wrap.before(section);
 rowBody.closest('.block')?.classList.add('sets-legacy202');
 const lib=$('libraryNew33');
 const libNew=btn('＋ Создать сет',()=>{newSet();openPicker()},'hero-action32');libNew.id='setNew203';
 if(lib)lib.after(libNew);
 const metric=btn('',openSets,'metric32');metric.id='setsMetric203';
 const metricArt=make('span','','metric-icon33'),metricCount=make('b','0');
 // Reuse the catalog's photorealistic roll artwork and existing metric styling.
 const metricImg=make('img');metricImg.src='photos/starter-roll.webp';metricImg.alt='';metricArt.append(metricImg);
 const metricSummary=make('span','','metricSummary121');metricSummary.append(make('span','Сеты','metricName40'),metricCount);
 metric.classList.add('metricPhoto121');metric.append(metricArt,metricSummary);
 const metricDetail=make('small','Наборы','metricDetail40');metric.append(metricDetail);
 function openSets(){
  deferLibraryRender64=true;
  try{go('library')}finally{deferLibraryRender64=false}
  $('search').value='';$('libraryTabs30').querySelector('[data-filter=sets]').click();
 }
 function syncSection(){
  const metrics=$('metrics32');if(!metric.isConnected&&metrics.children.length===4)metrics.children[3].before(metric);
  metricCount.textContent=String(docs.filter(isSet203).length);
  const sets=libraryFilter30==='sets';
  $('library').classList.toggle('sets-library203',sets);
  if(sets)$('libraryCount33').textContent='Технологические карты наборов';
 }
 const beforeDashboard=dashboard32;dashboard32=function(...args){const r=beforeDashboard.apply(this,args);syncSection();return r};
 const beforeRender=render;render=function(...args){const r=beforeRender.apply(this,args);syncSection();return r};
 const beforeGo=go;go=function(...args){const r=beforeGo.apply(this,args);syncSection();return r};
 const dialog=make('dialog','','data-dialog sets-picker202');dialog.id='setPicker202';
 const heading=make('h2','Готовые блюда');heading.id='setPickHeading202';dialog.setAttribute('aria-labelledby',heading.id);
 const search=make('input');search.type='search';search.placeholder='Поиск по названию или номеру ТТК';search.setAttribute('aria-label',search.placeholder);
 const list=make('div','','sets-pick-list202');dialog.append(heading,search,list,btn('Готово',()=>dialog.close()));document.body.append(dialog);
 let state=null,transition=false;
 const fmt=x=>x==null?'—':Number(x).toLocaleString('ru-RU',{maximumFractionDigits:3});
 const totalsText=t=>t.valid?('По рецептуре: '+fmt(t.gross)+' г брутто · '+fmt(t.net)+' г нетто · '+fmt(t.pieces)+' шт.'):'Заполните число штук и вес. Нетто не должно превышать брутто.';
 const set=(k,v)=>{const e=field(k);if(e)e.value=v};
 function sourceFacts(doc){
  const saved=C.source(doc);
  if(!saved||C.complete(saved.nutrition))return {source:saved,missing:[]};
  const refs=new Map();
  const rows=(doc.rows||[]).map(r=>{
   if(!r.pfRef30)return r;
   if(!refs.has(r.pfRef30)){
    const pf=docs.find(d=>d.id===r.pfRef30.split('/')[0]);
    refs.set(r.pfRef30,pf?cardOutputs30(pf).find(o=>o.ref===r.pfRef30)?.data:null);
   }
   return {...r,pf:true,data:refs.get(r.pfRef30),name:r.name};
  });
  const result=estimateNutrition86(rows,saved.baseWeight,true, name=>{
   const k=key28(name);
   return !hiddenSet29.has(k)&&Object.hasOwn(catalog28,k)?catalog28[k].data:null;
  });
  return {source:C.source(doc,result.per100),missing:result.missing};
 }
 function calculate(){
  const missing=[];
  for(const r of state.lines){
   if(C.complete(r.source.nutrition))continue;
   const d=docs.find(d=>d.id===r.source.id), info=sourceFacts(d);
   r.source=C.recover(r.source,info.source);
   if(!C.complete(r.source.nutrition))missing.push(r.source.name+(info.missing.length?' ('+info.missing.join(', ')+')':''));
  }
  return {...C.calculate(state.lines,state.final),missing};
 }
 const nutritionNote=make('p','','screen-only sets-hint202');nutritionNote.hidden=true;
 nutritionNote.setAttribute('role','status');
 $('paper').querySelector('.nutrition').after(nutritionNote);
 const getSetNote=t=>t.per100?(t.preliminary?'КБЖУ рассчитаны по картам блюд.':'КБЖУ рассчитаны.'):(t.missing.length?'Нет КБЖУ в исходных картах: '+t.missing.join('; ')+'. После заполнения итог пересчитается.':'Для расчёта укажите состав и вес сета.');
 const prevMass=updateMass27;updateMass27=function(...args){if(!state)return prevMass.apply(this,args)};
 const prevEstimate=currentNutrition86;currentNutrition86=function(...args){
  if(!state)return prevEstimate.apply(this,args);
  const t=calculate();return {complete:!!t.per100,per100:t.per100,missing:t.missing,confirmed:!!t.per100&&!t.preliminary,count:state.lines.length,unverified:[]};
 };
 const prevStatus=nutritionStatus86;nutritionStatus86=function(r){
  if(!state)return prevStatus(r);
  return {state:r.confirmed?'ok':'warn',message:getSetNote({...r,preliminary:!r.confirmed})};
 };
 const prevRecompute=recomputeVerified;recomputeVerified=function(...args){
  if(!state)return prevRecompute.apply(this,args);
  const t=calculate(), note=getSetNote(t);
  for(const k of C.keys)set(k,t.per100?Number(t.per100[k].toFixed(2)):'');
  $('autoStatus').textContent=note;nutritionNote.textContent=note;
 };

 const finalPanel=make('div','','sets-final203'),finalInputs={};
 for(const [key,label,step] of [['output','Итоговый вес, г','0.001'],['count','Итоговое количество, шт.','1']]){
  const l=make('label',label),input=make('input');input.type='number';input.min=step;input.step=step;input.inputMode=key==='count'?'numeric':'decimal';
  input.max=key==='count'?'9999':'1000000';input.id='setFinal203-'+key;input.setAttribute('aria-label',label);
  input.oninput=()=>{
   if(!state)return;
   if(!input.validity.valid){input.setAttribute('aria-invalid','true');return}
   input.removeAttribute('aria-invalid');
   state.final[key]=input.value===''?null:(key==='count'?C.qty(input.value):C.n(input.value));
   syncDOM();dirtyMark28();
  };
  input.onblur=()=>{input.removeAttribute('aria-invalid');if(state)input.value=state.final[key]??''};
  finalInputs[key]=input;l.append(input);finalPanel.append(l);
 }
 finalPanel.append(btn('По рецептуре',()=>{state.final={output:null,count:null};Object.values(finalInputs).forEach(e=>{e.value='';e.removeAttribute('aria-invalid')});syncDOM();dirtyMark28()}));
 totals.after(finalPanel);
 const storagePreset203={...standardStorage196,life:'12 часов с момента приготовления.',sale:'Готовится под заказ. Отпускается сразу после сборки.'};
 const presetDialog=make('dialog','','data-dialog sets-picker202');presetDialog.id='setStorage203';
 const presetTitle=make('h2','Хранение охлаждённого сета');presetTitle.id='setStorageTitle203';presetDialog.setAttribute('aria-labelledby',presetTitle.id);
 const presetStatus=make('p');presetStatus.setAttribute('role','status');
 function applySetStorage(){
  if(!state)return;
  const prior=Object.fromEntries(Object.keys(storagePreset203).map(k=>[k,field(k).value])),wasConfirmed=storageConfirmed;
  const id=active||draftId28;
  if(!field('title').value.trim()||!calculate().valid){presetStatus.textContent='Сначала укажите название и состав сета.';return}
  for(const [k,v] of Object.entries(storagePreset203))set(k,v);
  storageConfirmed=true;updateStorage();resizeText();syncDOM();save();
  const saved=docs.find(d=>d.id===id);
  if(saved?.storageConfirmed&&Object.entries(storagePreset203).every(([k,v])=>saved.fields[k]===v)){
   presetDialog.close();return;
  }
  for(const [k,v] of Object.entries(prior))set(k,v);
  storageConfirmed=wasConfirmed;updateStorage();resizeText();syncDOM();dirtyMark28();
  presetStatus.textContent='Не удалось сохранить ТТК. '+$('status').textContent;
 }
 presetDialog.append(presetTitle,make('p',storagePreset203.life+' '+storagePreset203.temp+'. '+storagePreset203.sale),
  presetStatus,btn('Отмена',()=>presetDialog.close()),btn('Подтвердить',applySetStorage,'primary'));document.body.append(presetDialog);
 const oldStorage=updateStorage;updateStorage=function(...args){
  const r=oldStorage.apply(this,args);if(!state)return r;
  const box=$('storageStatus');box.querySelector('#ttkStorageStandard196')?.remove();
  const launch=box.querySelector('#ttkStorageApprove195');if(launch&&!storageConfirmed)launch.textContent='Подтвердить свой режим';
  const note=box.querySelector('[role=status]');if(note)note.textContent=storageConfirmed?'Режим сохранён':'';
  const preset=btn('12 ч · +2…+6 °C',()=>{presetStatus.textContent='';presetDialog.showModal()});preset.setAttribute('aria-haspopup','dialog');box.append(preset);
  return r;
 };
 const rowsFor=()=>state.lines.map(r=>({name:r.source.name,gross:r.gross===''?'':r.gross,net:r.net===''?'':r.net,manualNet28:true,pieces202:r.pieces,portion202:C.units(r)}));
 const setStage=()=>{const old=field('step1').value;if(!old||old===state.autoStage){state.autoStage=state.lines.map(r=>r.source.name+' — '+C.units(r)+' ('+fmt(r.pieces)+' шт.)').join('; ');set('step1',state.autoStage)}};
 function syncDOM(rebuild=false){
  if(!state)return;const t=calculate();
  if(rebuild){rowBody.replaceChildren();rowsFor().forEach(addrow);}
  else rowsFor().forEach((r,i)=>{const cell=rowBody.rows[i],inputs=cell?.querySelectorAll('input');if(inputs?.length>=3){inputs[0].value=r.name;inputs[1].value=r.gross;inputs[2].value=r.net;}});
  set('yield',t.output??'');set('qty',t.count??'');C.keys.forEach(k=>set(k,t.per100?Number(t.per100[k].toFixed(2)):''));
  for(const a of $('allergy').querySelectorAll('input'))a.checked=t.allergens.includes(a.value);
  set('traces',t.traces.length?'Заявленные следы: '+t.traces.join('; '):'');
  if($('allergySummary'))$('allergySummary').textContent=t.allergens.length?'Содержит: '+t.allergens.join(', '):'';
  allergyReviewed28=!!state.lines.length&&!t.unreviewed.length;
  setStage();calc();resizeText();totals.textContent=totalsText(t);
  finalInputs.output.placeholder=t.net==null?'':'По рецептуре: '+fmt(t.net);
  finalInputs.count.placeholder=t.pieces==null?'':'По рецептуре: '+fmt(t.pieces);
  facts.textContent=(t.per100?'КБЖУ на 100 г: '+C.keys.map(k=>Number(t.per100[k].toFixed(2)).toLocaleString('ru-RU')).join(' / ')+'. ':getSetNote(t)+' ')+
   (t.allergens.length?'Аллергены: '+t.allergens.join(', ')+'. ':'');
 }
 function changed(rebuild=false){invalidateStorage28();syncDOM(rebuild);dirtyMark28()}
 function redraw(){
  section.hidden=!state;nutritionNote.hidden=!state;editor.classList.toggle('sets-active202',!!state);
  for(const k of ['yield','qty','kcal','p','f','c']){const el=field(k);if(!el)continue;
   if(state&&!el.readOnly){el.readOnly=true;el.dataset.fromSet202='1'}
   if(!state&&el.dataset.fromSet202){el.readOnly=false;delete el.dataset.fromSet202}
  }
  if(!state)return;for(const [k,e] of Object.entries(finalInputs)){e.value=state.final[k]??'';e.removeAttribute('aria-invalid')}roster.replaceChildren();if(!state.lines.length){roster.append(make('p','Добавьте роллы или другие готовые блюда из «Мои ТТК».'));return}
  for(const r of state.lines){
   const card=make('article','','sets-row202'), name=make('strong',r.source.name), pieces=make('small',C.units(r));
   const controls=make('div','','sets-inputs202'),inputs={};
   const renderInput=(key,label,step)=>{
    const l=make('label',label), e=make('input');e.type='number';e.inputMode=key==='pieces'?'numeric':'decimal';e.min=step;e.max=key==='pieces'?'9999':'1000000';e.step=step;e.value=r[key]??'';e.setAttribute('aria-label',r.source.name+' · '+label);
    e.oninput=()=>{
     if(key==='pieces'){if(!C.qty(e.value))return;C.resize(r,e.value);inputs.gross.value=r.gross;inputs.net.value=r.net;pieces.textContent=C.units(r)}
     else r[key]=e.value===''?'':(C.n(e.value)??'');
     changed();
    };
    if(key==='pieces')e.onblur=()=>{e.value=r.pieces};
    inputs[key]=e;l.append(e);controls.append(l);
   };
   renderInput('pieces','Шт.','1');renderInput('gross','Брутто, г','0.001');renderInput('net','Нетто, г','0.001');
   const remove=btn('Убрать',()=>{state.lines=state.lines.filter(v=>v!==r);redraw();changed(true)});remove.setAttribute('aria-label','Убрать '+r.source.name);
   const portionBar=make('div','','sets-portion202');
   const adjust=delta=>{const value=+r.pieces+delta*r.source.basePieces;if(value<1)return;C.resize(r,value);redraw();changed()};
   const minus=btn('− порция',()=>adjust(-1));minus.disabled=+r.pieces<=r.source.basePieces;
   portionBar.append(minus,btn('+ порция',()=>adjust(1)));
   card.append(name,pieces,controls,remove,portionBar);roster.append(card);
  }
 }
 function catalog(){
  const q=search.value.toLocaleLowerCase('ru');list.replaceChildren();
  const items=docs.filter(d=>d?.docType30!=='pf'&&!d?.setBuilder202&&d.fields?.category!=='Сеты'&&d.fields?.title&&d.id!==(active||draftId28)).filter(d=>(d.fields.title+' '+d.fields.code).toLocaleLowerCase('ru').includes(q));
  if(!items.length){list.append(make('p','В «Мои ТТК» не найдено готовых блюд.'));return}
  for(const d of items.slice(0,120)){
   const s=sourceFacts(d).source,row=make('div','','sets-pick-row202'), copy=make('div');copy.append(make('strong',d.fields.title),make('small',s?s.code+' · '+s.basePieces+' шт. / '+fmt(s.baseWeight)+' г в порции':'Укажите в ТТК число штук и выход порции.'));
   const add=btn('+ 1 порция',()=>{appendSource(s);add.textContent='Добавлено ✓';setTimeout(()=>{add.textContent='+ 1 порция'},650)});add.disabled=!s;row.append(copy,add);list.append(row);
  }
 }
 function appendSource(s){if(!s||!state)return;const old=state.lines.find(r=>r.source.id===s.id);if(old)C.resize(old,+old.pieces+s.basePieces);else state.lines.push(C.add(s));redraw();changed(true);}
 function openPicker(){search.value='';catalog();if(!dialog.open)dialog.showModal()}
 search.oninput=catalog;
 function newSet(){
  fresh('gold');state={version:1,lines:[],autoStage:'',final:{output:null,count:null}};
  cat.value='Сеты';cat.dispatchEvent(new Event('change',{bubbles:true}));
  set('scope','Комплект из готовых блюд для отпуска одним набором.');
  set('raw','Готовые блюда по указанным исходным ТТК.');
  set('step0','Сверить готовые позиции по ТТК. Подготовить чистую пищевую упаковку.');
  set('step2','Проверить количество штук по рецептуре. Дополнительно не нарезать, если это не предусмотрено ТТК.');
  set('step3','Разместить позиции по схеме укладки, упаковать и передать на выдачу.');
  set('organ0','Роллы целые, аккуратно уложены.');
  set('quality','Проверить комплектность, число штук и массу без упаковки.');
  set('safety','Горячие и охлаждённые позиции упаковывать раздельно.');
  set('sale',storagePreset203.sale);
  if($('ttkDispatch179')){$('ttkDispatch179').value='takeaway';$('ttkDispatch179').dispatchEvent(new Event('change'));}
  if($('ttkPackaging179')){$('ttkPackaging179').value='Закрытая пищевая упаковка.';$('ttkPackaging179').dispatchEvent(new Event('input'));}
  storageConfirmed=false;updateStorage();redraw();syncDOM(true);field('title').focus();
 }
 const oldFresh=fresh;fresh=function(...args){if(!transition){flushDraft28();state=null;redraw()}return oldFresh.apply(this,args)};
 const oldOpen=openDoc;openDoc=function(doc,...args){flushDraft28();state=null;redraw();transition=true;let res;try{res=oldOpen.call(this,doc,...args)}finally{transition=false}state=C.normalized(doc?.setBuilder202);redraw();updateStorage();if(state)syncDOM(true);return res};
 const oldGet=get;get=function(...args){
  const d=oldGet.apply(this,args);if(!state)return d;
  const t=calculate();d.setBuilder202=JSON.parse(JSON.stringify(state));d.docType30='dish';d.fields.category='Сеты';d.rows=rowsFor();d.autoYield27=true;
  d.fields.yield=t.output==null?'':String(t.output);d.fields.qty=t.count==null?'':String(t.count);d.fields.unit=t.valid?String(Number((t.output/t.count).toFixed(2))):'';
  for(const k of C.keys)d.fields[k]=t.per100?String(Number(t.per100[k].toFixed(2))):'';
  d.nutritionPreliminary86=t.preliminary||!t.per100;d.allergens=t.allergens;
  d.fields.traces=t.traces.length?'Заявленные следы: '+t.traces.join('; '):'';
  delete d.setNotes202;
  return d;
 };
 const oldRemember=rememberIngredients28;rememberIngredients28=function(...args){return state?true:oldRemember.apply(this,args)};
 const oldSave=save;save=function(...args){
  if(state&&(!calculate().valid||Object.values(finalInputs).some(e=>e.getAttribute('aria-invalid')==='true'))){$('status').textContent='Укажите корректные вес и количество в рецептуре сета.';return}
  const r=oldSave.apply(this,args);
  if(state&&active&&$('status').textContent.includes('сохранён локально'))$('status').textContent='✓ Сет сохранён';
  return r;
 };
 const target=make('dialog','','data-dialog sets-picker202');target.id='setTarget202';
 function fromDish(d){
  const s=sourceFacts(d).source;if(!s)return;
  const available=docs.filter(x=>C.normalized(x.setBuilder202));
  if(!available.length){openSets();return}
  target.replaceChildren(make('h2','Куда добавить «'+s.name+'»?'));
  for(const x of available.slice(0,50))target.append(btn(x.fields.title,()=>{target.close();openDoc(x);appendSource(s)}));
  target.append(btn('Отмена',()=>target.close()));target.showModal();
 }
 document.body.append(target);
 window.moreSushiSets202={fromDish,eligible:d=>!!C.source(d),newSet};
 redraw();syncSection();
})();
