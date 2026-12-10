(() => {
 'use strict';
 const C=window.moreSushiSetCore202,editor=$('editor'),rowBody=$('rows'),cat=field('category');
 if(!C||!editor||!rowBody||!cat)return;
 if(![...cat.options].some(o=>o.value==='Сеты'))cat.add(new Option('Сеты','Сеты'));
 const make=(tag,label='',css='')=>Object.assign(document.createElement(tag),{className:css,textContent:label});
 const btn=(label,action,cls='secondary')=>{const b=make('button',label,cls);b.type='button';b.onclick=action;return b};
 const section=make('section','','sets-panel202 screen-only');section.hidden=true;section.id='setPanel202';
 const bar=make('div','','sets-bar202');bar.append(make('h3','Рецептура на набор'),btn('Добавить готовое блюдо',()=>openPicker(),'primary'));section.append(bar);
 const desc=make('p','Добавляйте порциями. Число штук в позиции и её вес можно уточнить вручную. Выход равен сумме нетто.','sets-hint202');
 const roster=make('div','','sets-roster202'), totals=make('div','','sets-totals202'), facts=make('div','','sets-hint202');
 totals.setAttribute('aria-live','polite');section.append(desc,roster,totals,facts);
 const wrap=editor.querySelector('.sheetwrap');wrap.before(section);
 rowBody.closest('.block')?.classList.add('sets-legacy202');
 const lib=$('libraryNew33');if(lib){
  const libNew=btn('Создать сет',()=>{newSet();openPicker()});libNew.id='setNew202';
  lib.after(libNew,btn('Сеты',()=>showDishes32('Сеты')));
 }
 const create=$('newDoc32');if(create)create.after(btn('Создать сет',()=>{newSet();openPicker()}));
 const dialog=make('dialog','','data-dialog sets-picker202');dialog.id='setPicker202';
 const heading=make('h2','Готовые блюда');heading.id='setPickHeading202';dialog.setAttribute('aria-labelledby',heading.id);
 const search=make('input');search.type='search';search.placeholder='Поиск по названию или номеру ТТК';search.setAttribute('aria-label',search.placeholder);
 const list=make('div','','sets-pick-list202');dialog.append(heading,search,list,btn('Готово',()=>dialog.close()));document.body.append(dialog);
 let state=null,transition=false;
 const fmt=x=>x==null?'—':Number(x).toLocaleString('ru-RU',{maximumFractionDigits:3});
 const totalsText=t=>t.valid?('Брутто '+fmt(t.gross)+' г · Нетто / выход '+fmt(t.net)+' г · '+fmt(t.pieces)+' шт.'):'Заполните число штук и вес. Нетто не должно превышать брутто.';
 const note=t=>[t.incomplete.length?'Нет КБЖУ в ТТК: '+t.incomplete.join(', ')+'.':t.preliminary?'КБЖУ рассчитано по справочным данным исходных ТТК.':'',t.unreviewed.length?'Сверьте аллергены: '+t.unreviewed.join(', ')+'.':''].filter(Boolean).join(' ');
 const set=(k,v)=>{const e=field(k);if(e)e.value=v};
 const rowsFor=()=>state.lines.map(r=>({name:r.source.name,gross:r.gross===''?'':r.gross,net:r.net===''?'':r.net,manualNet28:true,pieces202:r.pieces,portion202:C.units(r)}));
 const setStage=()=>{const old=field('step1').value;if(!old||old===state.autoStage){state.autoStage=state.lines.map(r=>r.source.name+' — '+C.units(r)+' ('+fmt(r.pieces)+' шт.)').join('; ');set('step1',state.autoStage)}};
 function syncDOM(rebuild=false){
  if(!state)return;const t=C.calculate(state.lines);
  if(rebuild){rowBody.replaceChildren();rowsFor().forEach(addrow);}
  else rowsFor().forEach((r,i)=>{const cell=rowBody.rows[i],inputs=cell?.querySelectorAll('input');if(inputs?.length>=3){inputs[0].value=r.name;inputs[1].value=r.gross;inputs[2].value=r.net;}});
  set('yield',t.net??'');set('qty',t.pieces??'');C.keys.forEach(k=>set(k,t.per100?Number(t.per100[k].toFixed(8)):''));
  for(const a of $('allergy').querySelectorAll('input'))a.checked=t.allergens.includes(a.value);
  setStage();calc();resizeText();totals.textContent=totalsText(t);
  facts.textContent=(t.per100?'КБЖУ на 100 г: '+C.keys.map(k=>Number(t.per100[k].toFixed(2)).toLocaleString('ru-RU')).join(' / ')+'. ':'')+
   (t.allergens.length?'Аллергены: '+t.allergens.join(', ')+'. ':'')+note(t);
 }
 function changed(rebuild=false){allergyReviewed28=false;invalidateStorage28();syncDOM(rebuild);dirtyMark28()}
 function redraw(){
  section.hidden=!state;editor.classList.toggle('sets-active202',!!state);
  for(const k of ['yield','qty','kcal','p','f','c']){const el=field(k);if(!el)continue;
   if(state&&!el.readOnly){el.readOnly=true;el.dataset.fromSet202='1'}
   if(!state&&el.dataset.fromSet202){el.readOnly=false;delete el.dataset.fromSet202}
  }
  if(!state)return;roster.replaceChildren();if(!state.lines.length){roster.append(make('p','Добавьте роллы или другие готовые блюда из «Мои ТТК».'));return}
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
   const s=C.source(d),row=make('div','','sets-pick-row202'), copy=make('div');copy.append(make('strong',d.fields.title),make('small',s?s.code+' · '+s.basePieces+' шт. / '+fmt(s.baseWeight)+' г в порции':'Укажите в ТТК число штук и выход порции.'));
   const add=btn('+ 1 порция',()=>{appendSource(s);add.textContent='Добавлено ✓';setTimeout(()=>{add.textContent='+ 1 порция'},650)});add.disabled=!s;row.append(copy,add);list.append(row);
  }
 }
 function appendSource(s){if(!s||!state)return;const old=state.lines.find(r=>r.source.id===s.id);if(old)C.resize(old,+old.pieces+s.basePieces);else state.lines.push(C.add(s));redraw();changed(true);}
 function openPicker(){search.value='';catalog();if(!dialog.open)dialog.showModal()}
 search.oninput=catalog;
 function newSet(){
  fresh('gold');state={version:1,lines:[],autoStage:''};
  cat.value='Сеты';cat.dispatchEvent(new Event('change',{bubbles:true}));
  set('scope','Комплект из готовых блюд для отпуска одним набором.');
  set('raw','Готовые блюда по указанным исходным ТТК.');
  set('step0','Сверить готовые позиции по ТТК. Подготовить чистую пищевую упаковку.');
  set('step2','Проверить количество штук по рецептуре. Дополнительно не нарезать, если это не предусмотрено ТТК.');
  set('step3','Разместить позиции по схеме укладки, упаковать и передать на выдачу.');
  set('organ0','Роллы целые, аккуратно уложены.');
  set('quality','Проверить комплектность, число штук и массу без упаковки.');
  set('safety','Не смешивать горячие и охлаждённые позиции в одной таре. Сверить аллергены.');
  set('sale','Собрать под заказ и отпустить сразу после сборки.');
  if($('ttkDispatch179')){$('ttkDispatch179').value='takeaway';$('ttkDispatch179').dispatchEvent(new Event('change'));}
  if($('ttkPackaging179')){$('ttkPackaging179').value='Закрытая пищевая упаковка.';$('ttkPackaging179').dispatchEvent(new Event('input'));}
  storageConfirmed=false;updateStorage();redraw();syncDOM(true);field('title').focus();
 }
 const oldFresh=fresh;fresh=function(...args){if(!transition){flushDraft28();state=null;redraw()}return oldFresh.apply(this,args)};
 const oldOpen=openDoc;openDoc=function(doc,...args){flushDraft28();state=null;redraw();transition=true;let res;try{res=oldOpen.call(this,doc,...args)}finally{transition=false}state=C.normalized(doc?.setBuilder202);redraw();if(state)syncDOM(true);return res};
 const oldGet=get;get=function(...args){
  const d=oldGet.apply(this,args);if(!state)return d;
  const t=C.calculate(state.lines);d.setBuilder202=JSON.parse(JSON.stringify(state));d.docType30='dish';d.fields.category='Сеты';d.rows=rowsFor();d.autoYield27=true;
  d.fields.yield=t.net==null?'':String(t.net);d.fields.qty=t.pieces==null?'':String(t.pieces);d.fields.unit=t.valid?String(Number((t.net/t.pieces).toFixed(2))):'';
  for(const k of C.keys)d.fields[k]=t.per100?String(Number(t.per100[k].toFixed(8))):'';
  d.nutritionPreliminary86=t.preliminary||!t.per100;d.allergens=t.allergens;
  d.fields.traces=t.traces.length?'Заявленные следы: '+t.traces.join('; '):'';
  d.setNotes202=note(t);
  return d;
 };
 const oldRemember=rememberIngredients28;rememberIngredients28=function(...args){return state?true:oldRemember.apply(this,args)};
 const oldSave=save;save=function(...args){if(state&&!C.calculate(state.lines).valid){$('status').textContent='Сначала заполните рецептуру сета.';return}return oldSave.apply(this,args)};
 const target=make('dialog','','data-dialog sets-picker202');target.id='setTarget202';
 function fromDish(d){
  const s=C.source(d);if(!s)return;
  const available=docs.filter(x=>C.normalized(x.setBuilder202));
  if(!available.length){newSet();appendSource(s);openPicker();return}
  target.replaceChildren(make('h2','Куда добавить «'+s.name+'»?'),
   btn('В новый сет',()=>{target.close();newSet();appendSource(s);openPicker()},'primary'));
  for(const x of available.slice(0,50))target.append(btn(x.fields.title,()=>{target.close();openDoc(x);appendSource(s)}));
  target.append(btn('Отмена',()=>target.close()));target.showModal();
 }
 document.body.append(target);
 window.moreSushiSets202={fromDish,eligible:d=>!!C.source(d),newSet};
 redraw();
})();
