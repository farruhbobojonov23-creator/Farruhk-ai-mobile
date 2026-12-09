/* Ruby Lacquer PF: independent print layout and supplemental fields for PF only. */
(() => {
 'use strict';
 const KEY='rubyLacquerPf', ed=$('editor'), paper=$('paper'), scroll=ed?.querySelector('.editor-scroll41');
 if(!ed||!paper||!scroll) return;
 const make=(tag,cls,label)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(label)e.textContent=label;return e};
 const addStyle=css=>{const s=make('style');s.textContent=css;document.head.append(s)};
 const spell={
  facility:['Предприятие, цех или филиал','Например: Море Суши, холодный цех'],
  rawDocs:['Маркировка и документы на сырьё','Этикетка, спецификация, ГОСТ или ТУ'],
  party:['Номер партии','Номер партии'],partyDate:['Дата партии',''],partyTime:['Время изготовления',''],
  author:['ФИО разработчика','Фамилия, имя, отчество'],authorRole:['Должность разработчика','Например: шеф-повар'],
  approver:['ФИО утверждающего','Фамилия, имя, отчество'],approverRole:['Должность утверждающего','Например: руководитель'],
  outputFact:['Фактический выход, г','Заполнить после взвешивания'],outputUse:['Назначение выхода','Например: для холодных роллов'],
  micro:['Микробиологические критерии / документ','Укажите применимый документ или критерии'],
  safetyBasis:['Показатели безопасности / контроль ХАССП','По программе контроля предприятия'],
  nutritionSource:['Источник КБЖУ','Этикетка, расчёт или протокол'],
  allergenSource:['Источник аллергенов / следов','Этикетка или спецификация поставщика']
 };
 const clean=(v,max=400)=>typeof v==='string'?v.slice(0,max):'';
 const stageBlank=()=>({label:'',action:'',equipment:'',param:'',fact:''});
 function normalize(v){
  const source=v&&typeof v==='object'?v:{};
  const data={enabled:source.enabled!==false,stages:[],outputs:Object.create(null)};
  for(const k of Object.keys(spell))data[k]=clean(source[k]);
  const originals=Array.isArray(source.stages)?source.stages.slice(0,12):[];
  for(let i=0;i<Math.max(4,originals.length);i++){
   const x=originals[i]||{},r=stageBlank();
   for(const k of Object.keys(r))r[k]=clean(x[k],k==='action'?1000:240);
   data.stages.push(r);
  }
  if(source.outputs&&typeof source.outputs==='object')for(const [id,d] of Object.entries(source.outputs).slice(0,40)){
   if(/^[a-z0-9-]{1,60}$/i.test(id)&&d&&typeof d==='object')data.outputs[id]={fact:clean(d.fact,35),use:clean(d.use,160)};
  }
  return data;
 }
 let data=normalize(),opening=false;
 const sheet=paper.closest('.sheetwrap');
 const sheetOrigin=document.createComment('PF editor sheet position');
 sheet.before(sheetOrigin);
 const panel=make('details','ruby-pf-panel screen-only');
 panel.id='rubyPfPanel';panel.hidden=true;panel.setAttribute('aria-label','Дополнительно по полуфабрикату');
 const extrasSummary=make('summary','ruby-pf-extras-summary','Дополнительно');
 panel.append(extrasSummary);
 const top=make('div','ruby-pf-top');
 const heading=make('div','ruby-pf-heading');
 heading.append(make('strong','','Сапфировый паспорт ПФ'),make('span','','Реквизиты, замеры, источники и подписи.'));
 const toggle=make('button','ruby-pf-toggle','');toggle.type='button';toggle.hidden=true;
 top.append(heading,toggle);panel.append(top);
 // Keep functional controls intact, but behind a collapsed drawer below the editable sheet.
 const areas=make('div','ruby-pf-cards');panel.append(areas);scroll.append(panel);
 const allergy=$('allergyAssistant85'),helper=scroll.querySelector('.pf-tech87');
 const allergyGroup=make('details','ruby-pf-card ruby-pf-extra-helper');
 allergyGroup.append(make('summary','','Помощник по аллергенам'));
 if(allergy){allergyGroup.append(allergy);panel.append(allergyGroup);}
 if(helper)panel.append(helper);
 const editors=new Map();
 function input(host,title,placeholder,value,change,opt={}){
  const label=make('label','ruby-pf-label'),caption=make('span','',title);
  const el=make(opt.lines?'textarea':'input');
  if(opt.lines)el.rows=2;else el.type=opt.type||'text';
  if(opt.number){el.min='0';el.step='0.1';el.inputMode='decimal'}
  if(placeholder)el.placeholder=placeholder;
  el.maxLength=opt.max||400;el.value=value||'';
  el.addEventListener('input',()=>{change(el.value);dirtyMark28()});
  label.append(caption,el);host.append(label);return el;
 }
 function card(name,desc){
  const p=make('details','ruby-pf-card');
  const summary=make('summary');summary.append(make('strong','',name),make('span','',desc));
  const inner=make('div','ruby-pf-card-body');p.append(summary,inner);areas.append(p);return inner;
 }
 function makeFields(area,keys){
  const grid=make('div','ruby-pf-grid');area.append(grid);
  for(const key of keys){
   const [label,placeholder]=spell[key];
   editors.set(key,input(grid,label,placeholder,data[key],v=>{data[key]=v},{
    type:key==='partyDate'?'date':key==='partyTime'?'time':key==='outputFact'?'number':'text',
    number:key==='outputFact',lines:['micro','safetyBasis','rawDocs'].includes(key)
   }));
  }
 }
 const docArea=card('Документ и партия','Дата ТТК, площадка и реквизиты партии');
 makeFields(docArea,['facility','rawDocs','party','partyDate','partyTime']);
 const nativeDate=field('date'),docGrid=docArea.querySelector('.ruby-pf-grid');
 const docDate=input(docGrid,'Дата ТТК','',nativeDate.value,v=>{
  if(nativeDate.value!==v){nativeDate.value=v;nativeDate.dispatchEvent(new Event('input',{bubbles:true}));}
 },{type:'date'});
 docGrid.prepend(docDate.closest('label'));
 nativeDate.addEventListener('input',()=>{docDate.value=nativeDate.value;});
 const stageArea=card('Технология и фактические замеры','Свободные этапы, параметры и оборудование');
 const stageNotice=make('p','ruby-pf-note','Первые четыре описания берутся из раздела «Технология». Здесь можно назвать этапы и указать параметры; дополнительные операции заполняются ниже.');
 const stageList=make('div','ruby-pf-stages');
 const add=make('button','ruby-pf-action','＋ Добавить этап');add.type='button';
 add.onclick=()=>{if(data.stages.length>=12)return;data.stages.push(stageBlank());refreshStages();dirtyMark28();stageList.lastElementChild?.querySelector('input')?.focus()};
 stageArea.append(stageNotice,stageList,add);
 const outArea=card('Выход и применение','Фактический вес и назначение');
 const byOutput=make('div','ruby-pf-byoutput');
 const single=make('div','ruby-pf-single');makeFields(single,['outputFact','outputUse']);
 outArea.append(single,byOutput);
 makeFields(card('Безопасность и источники','Критерии, КБЖУ, аллергены и следы'),['micro','safetyBasis','nutritionSource','allergenSource']);
 makeFields(card('Подписи на А4','ФИО и должность печатаются, подписи от руки'),['author','authorRole','approver','approverRole']);
 toggle.onclick=()=>{data.enabled=!data.enabled;sync();dirtyMark28()};
 function refreshStages(){
  stageList.replaceChildren();
  data.stages.forEach((v,i)=>{
   const box=make('div','ruby-pf-stage');
   const bar=make('div','ruby-pf-stagebar');bar.append(make('b','',String(i+1)+' / Этап'));
   if(i>=4){
    const remove=make('button','ruby-pf-action','Убрать этап');remove.type='button';
    remove.onclick=()=>{if(Object.values(v).some(Boolean)&&!confirm('Убрать этот дополнительный этап из карты?'))return;data.stages.splice(i,1);refreshStages();dirtyMark28()};
    bar.append(remove);
   }
   const grid=make('div','ruby-pf-grid');
   const cols=[['label','Название этапа','Например: фасовка'],['equipment','Оборудование',''],['param','Параметр / критерий',''],['fact','Факт / замер','']];
   if(i>=4)cols.splice(1,0,['action','Что делаем','Описание операции']);
   for(const [k,l,p] of cols)input(grid,l,p,v[k],x=>{v[k]=x;if(k==='action'||k==='param'||k==='equipment')invalidateStorage28()},{lines:k==='action',max:k==='action'?1000:240});
   box.append(bar,grid);stageList.append(box);
  });
  add.disabled=data.stages.length>=12;
 }
 let outputKey='';
 function refreshOutputs(){
  const m=multi30();single.hidden=m;byOutput.hidden=!m;
  if(!m){outputKey='';byOutput.replaceChildren();return;}
  const rows=outputRows30(), key=JSON.stringify(rows.map(o=>[o.id,o.name]));
  if(key===outputKey)return;
  outputKey=key;byOutput.replaceChildren();
  rows.forEach((o,i)=>{
   const box=make('div','ruby-pf-stage'),grid=make('div','ruby-pf-grid');
   const saved=data.outputs[o.id]||(data.outputs[o.id]={fact:'',use:''});
   box.append(make('b','',o.name||'Выход № '+(i+1)));
   input(grid,'Фактический выход, г','',''+saved.fact,v=>saved.fact=v,{number:true,type:'number',max:35});
   input(grid,'Применение','',''+saved.use,v=>saved.use=v,{max:160});
   box.append(grid);byOutput.append(box);
  });
 }
 let queue=0;
 $('pfRows30').addEventListener('input',()=>{cancelAnimationFrame(queue);queue=requestAnimationFrame(refreshOutputs)});
 new MutationObserver(()=>{if(!panel.hidden)refreshOutputs()}).observe($('pfRows30'),{childList:true});
 const isPf=()=>type30.value==='pf';
 function sync(){
  const active=isPf(),on=active;
  panel.hidden=!active;areas.hidden=!on;ed.classList.toggle('ruby-pf-editor',on);
  if(active){if(scroll.firstElementChild!==sheet)scroll.prepend(sheet);}
  else if(sheetOrigin.nextSibling!==sheet)sheetOrigin.after(sheet);
  toggle.textContent=on?'Шаблон: Ruby Lacquer':'Шаблон: стандартный А4';
  toggle.setAttribute('aria-pressed',String(on));
  nativeDate.readOnly=!on;docDate.value=nativeDate.value;
  if(active)refreshOutputs();
 }
 function hydrate(){
  for(const [key,e] of editors)e.value=data[key]||'';
  panel.open=false;allergyGroup.open=false;
  for(const section of areas.querySelectorAll('details'))section.open=false;
  outputKey='';refreshStages();sync();
 }
 const oldGet=get;get=function(){
  const d=oldGet();
  if(d.docType30==='pf')d[KEY]=normalize(data);
  return d;
 };
 const oldFresh=fresh;fresh=function(...args){
  const result=oldFresh.apply(this,args);
  if(!opening){data=normalize();hydrate();}
  return result;
 };
 const oldOpen=openDoc;openDoc=function(d){
  opening=true;
  let result;try{result=oldOpen.call(this,d)}finally{opening=false;}
  data=normalize(d?.[KEY]);hydrate();
  return result;
 };
 const oldGo=go;go=function(...args){const result=oldGo.apply(this,args);if(args[0]==='editor')sync();return result};
 type30.addEventListener('change',sync);mode30.addEventListener('change',refreshOutputs);
 hydrate();

 const E=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
 const P=v=>String(v??'').trim()?E(v):'—';
 // Emphasize only existing measurements and whole control instructions; never rewrite recipe text.
 const keyPattern=/(?<![\p{L}\p{N}])(?:[+−-]?\d+(?:[ \u00a0\u202f]\d{3})*(?:[.,]\d+)?(?:\s*(?:…|–|—|\.\.\.|-)\s*[+−-]?\d+(?:[.,]\d+)?)?\s*(?:°\s*[CС]|кг|мл|мин(?:ут(?:а|ы)?)?|час(?:а|ов)?|сек(?:унд(?:а|ы)?)?|г|л|ч|с|%)|не\s+(?:кипятить|использовать|добавлять|размораживать|замораживать|сливать)|требуется\s+(?:(?:повторное\s+)?подтверждение|сверка)|не\s+подтвержден[оы]?|взвесить\s+без\s+тары|после\s+взвешивания|без\s+кристаллов|по\s+этикетк[а-яё]*|до\s+полного\s+растворения)(?![\p{L}\p{N}])/giu;
 const printText=v=>{
  const raw=String(v??'');if(!raw.trim())return '—';
  let html='',end=0;
  for(const match of raw.matchAll(keyPattern)){
   html+=E(raw.slice(end,match.index))+'<strong class="rl-key">'+E(match[0])+'</strong>';
   end=match.index+match[0].length;
  }
  return html+E(raw.slice(end));
 };
 const printDate=v=>{const parts=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');return parts?E(parts.slice(1).reverse().join('.')):P(v);};
 const nameLine=(full,role,title,kind)=>'<section class="rl-box rl-sign '+kind+'"><h2>'+E(title)+'</h2><table><colgroup><col style="width:52%"><col style="width:27%"><col style="width:21%"></colgroup><thead><tr><th scope="col">ФИО / должность</th><th scope="col">Подпись</th><th scope="col">Дата</th></tr></thead><tbody><tr><td><strong>'+P(full)+'</strong>'+(role?'<small>'+P(role)+'</small>':'')+'</td><td class="rl-sign-cell"><span></span></td><td class="rl-date-cell"><span></span></td></tr></tbody></table></section>';
 const grid=(title,headers,rows,cls='',note='',footer='')=>'<section class="rl-box '+cls+'"><h2>'+E(title)+'</h2><table><thead><tr>'+headers.map(x=>'<th scope="col">'+E(x)+'</th>').join('')+'</tr></thead><tbody>'+((rows.length?rows:[headers.map(()=>null)]).map(row=>'<tr>'+row.map(x=>'<td>'+P(x)+'</td>').join('')+'</tr>').join(''))+'</tbody>'+footer+'</table>'+note+'</section>';
 const nutritionTable=rows=>{
  const heads=[['Позиция',''],['Энергия','ккал'],['Белки','г'],['Жиры','г'],['Углеводы','г']];
  const cols=[35,16,15,15,19].map(w=>'<col style="width:'+w+'%">').join('');
  const tableHeads=heads.map(([name,unit])=>'<th scope="col">'+E(name)+(unit?'<small>'+E(unit)+'</small>':'')+'</th>').join('');
  const values=(rows.length?rows:[heads.map(()=>null)]).map(row=>'<tr><th scope="row">'+P(row[0])+'</th>'+row.slice(1).map(v=>'<td>'+P(v)+'</td>').join('')+'</tr>').join('');
  return '<section class="rl-box rl-nut"><h2>Пищевая ценность на 100 г</h2><table><colgroup>'+cols+'</colgroup><thead><tr>'+tableHeads+'</tr></thead><tbody>'+values+'</tbody></table></section>';
 };
 const stageLabel=value=>String(value||'').trim()
  .replace(/^(?:этап\s*(?:№\s*)?\d{1,2}(?=$|[\s.):—–-])|(?:№\s*)?\d{1,2}[.):—–-])[\s.:—–-]*/iu,'')||'Этап';
 const labelGrid=(title,rows,cls)=>'<section class="rl-box '+cls+'"><h2>'+E(title)+'</h2><table class="rl-label-grid"><tbody>'+rows.map(([label,value,ink],i)=>'<tr><th scope="row"'+(ink?' class="rl-ink-'+E(ink)+'"':'')+'>'+E(label)+'</th><td>'+(cls==='rl-all'&&i===0?'<strong class="rl-key">'+P(value)+'</strong>':printText(value))+'</td></tr>').join('')+'</tbody></table></section>';
 const keyVal=(title,key,ink)=>'<p class="rl-kv"><b'+(ink?' class="rl-ink-'+E(ink)+'"':'')+'>'+E(title)+'</b> '+printText(key)+'</p>';
 const brandRgb=c=>c.slice(1).match(/../g).map(x=>parseInt(x,16));
 const brandLight=c=>{
  const rgb=brandRgb(c).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.42;
 };
 const brandPalette=colors=>{
  const accent=[...colors].reverse().find(c=>!brandLight(c))||'#28548b',rgb=brandRgb(accent);
  const mix=(target,part)=>'rgb('+rgb.map((x,i)=>Math.round(x*part+target[i]*(1-part))).join(', ')+')';
  return {'--brand-edge':mix([38,33,57],.72),'--brand-wash':mix([255,255,255],.075),'--brand-fill':mix([34,27,47],.66)};
 };
 function render(d){
  const f=d.fields||{},r=normalize(d[KEY]),multi=d.outputMode30==='multi';
  const weights=window.recipeWeights197,base=weights.listed(d.rows);
  const {gross,net}=weights.totals(base);
  const recipeFooter='<tfoot><tr class="recipe-totals197"><th scope="row">Итого</th><td>'+weights.format(gross)+'</td><td>'+weights.format(net)+'</td></tr></tfoot>';
  const steps=r.stages.map((s,i)=>[s.label||('Этап '+(i+1)),[i<4?f['step'+i]:s.action,s.equipment&&'Оборудование: '+s.equipment].filter(Boolean).join('\n'),s.param,s.fact]).filter((s,i)=>r.stages[i].label||s.slice(1).some(Boolean));
  const out=multi?(d.outputs30||[]).filter(x=>x.name||x.mass).map(x=>[x.name,x.mass,r.outputs[x.id]?.fact,r.outputs[x.id]?.use]):[[f.title,f.yield,r.outputFact,r.outputUse]];
  const signedStorage=!!d.storageConfirmed;
  const temp=String(f.temp||'').trim(), life=String(f.life||'').trim();
  const numericTemp188=/(?:[+−-]?\d)\s*°\s*[CС]/iu.test(temp);
  const numericShelf=/\d+(?:[.,]\d+)?\s*(?:ч(?:ас(?:а|ов)?)?\.?|сут(?:ок|ки)?\.?|д(?:ней|ня)\.?|мин(?:ут(?:а|ы)?)?\.?)(?=\s|[.;,)]|$)/iu;
  const editorialOnly=/^(?:срок(?: годности)?\s+)?не (?:утвержд[её]н|установлен|подтвержд[её]н)(?=\s|[.;]|$)/iu.test(life);
  const shelfLife=!editorialOnly&&(signedStorage||!numericShelf.test(life))?life:'';
  const pending188=v=>/^На проверку(?:[,:]|\s|$)/iu.test(v);
  const storageTemp=!pending188(temp)&&(signedStorage||!numericTemp188)?temp:'';
  const checkedShelf188=pending188(life)?'':shelfLife;
  const condition=String(f.storage||'').trim();
  const storageCondition=condition&&!pending188(condition)&&(signedStorage||(!/(?:[+−-]?\d)\s*°\s*[CС]/iu.test(condition)&&!numericShelf.test(condition)&&!/(?:до конца|в день) (?:смены|приготовления)|сутки/iu.test(condition)))?condition:'По утверждённой документации предприятия.';
  const shelfLine=checkedShelf188?keyVal('Срок годности:',checkedShelf188,'sapphire'):'<p class="rl-kv"><b class="rl-ink-sapphire">Срок годности:</b> <span class="rl-shelf-line" aria-label="Место для срока годности"></span></p>';

  const positive=num=>{
   const raw=String(num??'').trim().replace(/\s+/g,'').replace(',','.');
   return raw&&Number.isFinite(+raw)&&+raw>0?+raw:null;
  };
  const percent=value=>gross>0&&value!==null?Math.round((1-value/gross)*1000)/10:null;
  const planned=positive(f.yield),loss=percent(planned);
  const measured=out.map(row=>positive(row[2]));
  const actual=measured.length&&measured.every(v=>v!==null)?measured.reduce((a,b)=>a+b,0):null;
  const actualLoss=percent(actual);
  const percentText=number=>number===null?'—':Math.abs(number).toLocaleString('ru-RU')+' %';
  const party=[r.party,r.partyDate,r.partyTime].filter(Boolean).join(' · ');
  const mass=num=>positive(num)!==null?positive(num).toLocaleString('ru-RU')+' г':'—';
  const actualText=actual!==null?mass(actual):(multi?'По строкам выхода':'<span class="rl-measure-line" aria-hidden="true"></span> г');
  const actualNote=actualLoss!==null?((actualLoss<0?'Прирост по замеру: ':'Потери по замеру: ')+percentText(actualLoss)):actual===null&&!multi?'Взвесить без тары':'';
  const nutrientsOrigin=String(f.quality||'').match(/(?:^|\n)Источник КБЖУ:\s*([^\n]+)/u);
  const kitchenQuality=nutrientsOrigin?String(f.quality).replace(nutrientsOrigin[0],'').trim():f.quality;
  const allergenList=[...new Set((d.allergens||[]).map(v=>String(v||'').trim()).filter(Boolean))];
  const declaredTraces=String(f.traces||'').match(/(?:^|\n)\s*(?:Может содержать следы|Заявленные следы)\s*:\s*([^\n]+)/iu)?.[1]?.trim();
  const nutrition=multi?(d.outputs30||[]).filter(x=>x.name||x.mass).map(x=>[x.name,x.data?.kcal,x.data?.p,x.data?.f,x.data?.c]):[[f.title,f.kcal,f.p,f.f,f.c]];
  const cards=(steps.length?steps:[[null,null,null,null]]).map(([label,action,param,fact],i)=>'<section class="rl-stage rl-stage-tone-'+(i%4+1)+'"><h3><span>'+String(i+1)+'</span>'+E(stageLabel(label))+'</h3><p class="rl-stage-action">'+printText(action)+'</p>'+((param||fact)?'<div class="rl-stage-notes">'+(param?keyVal('Параметр:',param,'sapphire'):'')+(fact?keyVal('Факт / замер:',fact,'jade'):'')+'</div>':'')+'</section>');
  const stack=items=>'<div class="rl-stage-stack">'+items.join('')+'</div>';
  const main=cards.length<3?cards.map(c=>stack([c])).join(''):stack(cards.slice(0,2))+stack(cards.slice(2,4));
  const stages='<section class="rl-process"><h2>Технология и контроль</h2><div class="rl-stage-grid'+(cards.length===1?' rl-stage-single':'')+'">'+main+(cards.length>4?'<div class="rl-stage-extra">'+cards.slice(4).join('')+'</div>':'')+'</div></section>';
  const brand=String(f.brand||'').trim()||'Море Суши',duo=f.brandLayout==='duo';
  const ink=(v,fallback='')=>/^#[0-9a-f]{6}$/i.test(String(v||'').trim())?String(v).trim():fallback;
  const color=ink(f.brandColor),brandColor=!duo&&color?' style="color:'+color+'"':'';
  const tail=String(f.brandTail||'').trim(), tokens=brand.match(/^(\S+)\s+([\s\S]+)$/u);
  const parts=tail&&brand===tail?['',tail]:tail&&brand.endsWith(' '+tail)?[brand.slice(0,-tail.length).trim(),tail]:tokens?[tokens[1],tokens[2]]:[brand,''];
  const colors=[ink(f.brandColor1,'#ffffff'),ink(f.brandColor2,'#ff596b')];
  const vars=duo?Object.entries(brandPalette(colors)).map(([key,val])=>key+':'+val).join(';'):'';
  const brandMark=duo?'<span class="a4-brand-duo" style="'+vars+'">'+parts.map((part,i)=>part?'<span'+(brandLight(colors[i])?' class="a4-brand-invert"':'')+' style="color:'+colors[i]+'">'+E(part)+'</span>':'').filter(Boolean).join(' ')+'</span>':'';
  const headingBrand=brandMark||(brand==='Море Суши'&&!brandColor?'Море <em>Суши</em>':E(brand));
  return '<article class="rl-sheet"><div class="rl-mast"><div class="rl-brand"'+brandColor+'>'+headingBrand+'</div><div class="rl-meta"><strong>'+P(f.code)+'</strong><span class="rl-doc-date">Дата ТТК <strong>'+printDate(f.date)+'</strong></span></div></div><div class="rl-passport"><header class="rl-head"><div class="rl-passport-orbit" aria-hidden="true"><i></i><i></i><i></i></div><div class="rl-over">ТЕХНИКО-ТЕХНОЛОГИЧЕСКАЯ КАРТА · ПОЛУФАБРИКАТ</div><h1>'+P(f.title)+'</h1></header>'+
   '<div class="rl-kpis"><div class="rl-weight rl-ink-sapphire"><small>Брутто</small><strong>'+mass(gross)+'</strong></div><div class="rl-weight rl-ink-jade"><small>Нетто</small><strong>'+mass(net)+'</strong></div><div><small>РАСЧЁТНЫЙ ВЫХОД</small><strong>'+mass(f.yield)+'</strong><span>'+(loss!=null&&loss<0?'Прирост: ':'Потери расчётные: ')+percentText(loss)+'</span></div><div class="rl-measured"><small>ФАКТИЧЕСКИЙ ВЫХОД</small><strong'+(multi&&actual===null?' class="rl-note-value"':'')+'>'+actualText+'</strong>'+(actualNote?'<span>'+E(actualNote)+'</span>':'')+'</div></div>'+
   '<section class="rl-info">'+keyVal('Область применения:',f.scope,'sapphire')+keyVal('Предприятие / площадка:',r.facility,'plum')+keyVal('Требования к сырью:',f.raw,'jade')+keyVal('Маркировка и документы:',r.rawDocs,'ochre')+'</section></div>'+
   '<div class="rl-pair rl-production">'+
   grid('Рецептура',['Компонент','Брутто, г','Нетто, г'],base.map(x=>[x.name,x.gross,x.net]),'rl-recipe','',recipeFooter)+
   (multi?grid('Выход и применение',['Продукт','Норма, г','Факт, г','Применение'],out,'rl-outputs'):labelGrid('Выход и применение',['Продукт','Норма, г','Факт, г','Применение'].map((label,i)=>[label,out[0][i],['plum','sapphire','jade','ochre'][i]]),'rl-outputs'))+
   '</div>'+stages+
   '<div class="rl-pair rl-care"><section class="rl-box rl-storage"><h2>Оформление, отпуск и хранение</h2>'+keyVal('Упаковка и хранение:',storageCondition,'jade')+keyVal('Температура:',storageTemp,'sapphire')+shelfLine+keyVal('Подача и реализация:',f.sale,'plum')+keyVal('Транспортировка:',f.transport,'ochre')+'</section>'+
   '<section class="rl-box rl-safety"><h2>Качество и безопасность</h2>'+keyVal('Органолептика:',[f.organ0,f.organ1,f.organ2,f.organ3].filter(Boolean).join(' · '),'jade')+keyVal('Микробиология:',r.micro,'plum')+keyVal('Контроль:',[kitchenQuality,f.safety,r.safetyBasis].filter(Boolean).join(' · '),'burgundy')+'</section></div>'+
   '<div class="rl-pair rl-facts">'+
   nutritionTable(nutrition)+
   '<section class="rl-box rl-all"><h2>Аллергены</h2><div class="rl-all-content">'+
    (allergenList.length?'<strong>Содержит</strong><ul>'+allergenList.map(x=>'<li>'+E(x)+'</li>').join('')+'</ul>':'')+
    (declaredTraces?keyVal('Может содержать следы:',declaredTraces,'ochre'):'')+'</div></section></div>'+
   '<div class="rl-pair rl-signs">'+nameLine(r.author||f.author,r.authorRole,'Разработал','rl-author')+nameLine(r.approver||f.approver,r.approverRole,'Утверждаю','rl-approver')+'</div>'+
   '<footer><span><b class="rl-footer-brand"'+brandColor+'>'+(brandMark||E(brand))+'</b> · ГОСТ 31987-2012, § 5.3 · СанПиН 2.3/2.4.4282-26</span>'+(party?'<span class="rl-party-record"><b>Партия:</b> '+E(party)+'</span>':'')+'</footer></article>';
 }
 /* Subset of Lato Black used for print headings and step numbers.
Copyright: (c) 2010-2011, Łukasz Dziedzic
License: OFL-1.1
 PREAMBLE
  The goals of the Open Font License (OFL) are to stimulate worldwide
 development of collaborative font projects, to support the font creation
 efforts of academic and linguistic communities, and to provide a free and
 open framework in which fonts may be shared and improved in partnership
 with others.
 .
 The OFL allows the licensed fonts to be used, studied, modified and
 redistributed freely as long as they are not sold by themselves. The
 fonts, including any derivative works, can be bundled, embedded,
 redistributed and/or sold with any software provided that any reserved
 names are not used by derivative works. The fonts and derivatives,
 however, cannot be released under any other type of license. The
 requirement for fonts to remain under this license does not apply
 to any document created using the fonts or their derivatives.
 .
 DEFINITIONS
 "Font Software" refers to the set of files released by the Copyright
 Holder(s) under this license and clearly marked as such. This may
 include source files, build scripts and documentation.
 .
 "Reserved Font Name" refers to any names specified as such after the
 copyright statement(s).
 .
 "Original Version" refers to the collection of Font Software components as
 distributed by the Copyright Holder(s).
 .
 "Modified Version" refers to any derivative made by adding to, deleting,
 or substituting -- in part or in whole -- any of the components of the
 Original Version, by changing formats or by porting the Font Software to a
 new environment.
 .
 "Author" refers to any designer, engineer, programmer, technical
 writer or other person who contributed to the Font Software.
 .
 PERMISSION & CONDITIONS
  Permission is hereby granted, free of charge, to any person obtaining
 a copy of the Font Software, to use, study, copy, merge, embed, modify,
 redistribute, and sell modified and unmodified copies of the Font
 Software, subject to the following conditions:
 .
 1) Neither the Font Software nor any of its individual components,
    in Original or Modified Versions, may be sold by itself.
 .
 2) Original or Modified Versions of the Font Software may be bundled,
    redistributed and/or sold with any software, provided that each copy
    contains the above copyright notice and this license. These can be
    included either as stand-alone text files, human-readable headers or
    in the appropriate machine-readable metadata fields within text or
    binary files as long as those fields can be easily viewed by the user.
 .
 3) No Modified Version of the Font Software may use the Reserved Font
    Name(s) unless explicit written permission is granted by the corresponding
    Copyright Holder. This restriction only applies to the primary font
    name as presented to the users.
 .
 4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
    Software shall not be used to promote, endorse or advertise any
    Modified Version, except to acknowledge the contribution(s) of the
    Copyright Holder(s) and the Author(s) or with their explicit written
    permission.
 .
 5) The Font Software, modified or unmodified, in part or in whole,
    must be distributed entirely under this license, and must not be
    distributed under any other license. The requirement for fonts to
    remain under this license does not apply to any document created
    using the Font Software.
 .
 TERMINATION
  This license becomes null and void if any of the above conditions are
 not met.
 .
 DISCLAIMER
  THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
 EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
 MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
 OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
 COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
 INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
 DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
 FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
 OTHER DEALINGS IN THE FONT SOFTWARE.
 */
 const printCss=`
 @font-face{font-family:PF-Black;src:url(data:font/woff;base64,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) format("woff");font-weight:900;font-display:block}
 *{box-sizing:border-box} @page{size:A4;margin:0} html,body{margin:0;padding:0;background:#fff;color:#111111}
 body{font:12px/1.22 system-ui,Arial,sans-serif;overflow-wrap:anywhere;-webkit-print-color-adjust:exact;print-color-adjust:exact}
 .rl-sheet{width:210mm;min-height:296mm;margin:0 auto;padding:7mm 8mm 6mm;display:flex;flex-direction:column;gap:7px}
 .rl-mast{display:flex;justify-content:space-between;align-items:center;gap:8px}
 .rl-head,.rl-sign{position:relative;background:#f1f5ff;border:1.25px solid #6e82af;border-radius:12px}
 .rl-head{grid-column:2;grid-row:1;overflow:hidden;padding:7px 12px 8px;border-radius:12px 30px 12px 12px}
 .rl-over,.rl-head h1{position:relative;z-index:1}.rl-passport-orbit{position:absolute;top:-112px;right:-16px;width:210px;height:210px;opacity:.72;pointer-events:none}.rl-passport-orbit i{position:absolute;display:block;border:1.6px solid #859cdb;border-radius:50%;inset:0}.rl-passport-orbit i:nth-child(2){inset:14px}.rl-passport-orbit i:nth-child(3){inset:29px}
 .rl-brand{min-width:0;overflow-wrap:anywhere;color:#111111;font-size:23px;font-weight:850}.rl-brand em{color:#3859a0;font-style:normal}
 .rl-over{font-size:9.6px;letter-spacing:.07em;font-weight:800;color:#22315b}.rl-head h1{font:700 31px/1.06 Georgia,serif;color:#203b78;margin:3px 0 0}
 .a4-brand-duo{display:inline-block;max-width:100%;box-sizing:border-box;padding:0 6px;border:3px double var(--brand-edge,#315989);border-radius:999px;background:var(--brand-wash,#f3f7fc);line-height:1.15;overflow-wrap:anywhere;print-color-adjust:exact;-webkit-print-color-adjust:exact}
 .a4-brand-duo > .a4-brand-invert{display:inline-block;border-radius:999px;padding:0 .26em .025em;background:var(--brand-fill,#264570);print-color-adjust:exact;-webkit-print-color-adjust:exact}
 .rl-footer-brand .a4-brand-duo{padding:0 3px;border-width:2px;line-height:1.1}
 .rl-meta{flex:none;display:flex;align-items:center;gap:6px;color:#22315b;font-size:10px}.rl-meta>strong{font-size:12px}
 .rl-doc-date{display:inline-flex;align-items:center;gap:4px;padding:3px 6px;border:1.35px solid #405379;border-radius:6px;font-size:9.5px;font-weight:700;white-space:nowrap}.rl-doc-date strong{font-size:11.5px;color:#142747;font-variant-numeric:tabular-nums}
 .rl-kpis,.rl-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;align-items:start}.rl-kpis{grid-template-columns:repeat(4,minmax(0,1fr))}
 .rl-passport{display:grid;grid-template-columns:168px minmax(0,1fr);grid-template-rows:auto 1fr;gap:5px 7px}.rl-kpis{grid-column:1;grid-row:1/3;align-items:stretch;grid-template-columns:minmax(0,1fr);gap:2px;background:#f1f5ff;border:1.25px solid #6e82af;border-radius:16px;padding:3px}.rl-passport>section.rl-info{grid-row:2;grid-column:2;border-radius:11px 25px 11px 11px;padding:3px 7px}
 .rl-kpis div{padding:2px 6px;border:0;border-bottom:1px solid #6e82af;border-radius:10px;background:#f1f5ff;display:grid;grid-template-columns:minmax(0,1fr) auto;align-content:center;align-items:baseline;gap:0 4px;min-width:0}.rl-kpis div:last-child{border-bottom:0}
 .rl-kpis div:nth-child(3){background:#dbe3f8;border-color:#3859a0}
 .rl-kpis small{color:#22315b;font-size:8px;font-weight:850}.rl-kpis strong{font-size:15px;line-height:1.08;color:#111111;text-align:right}.rl-kpis span{grid-column:1/-1;color:#22315b;font-size:7.7px;font-weight:650;margin-top:1px}.rl-kpis .rl-note-value{font-size:11px;margin-top:1px}
 .rl-production{align-items:stretch}
 .rl-info{padding:4px 7px;border:1.2px solid #526185;border-radius:10px;background:#fff}
 .rl-box,.rl-process{--ink:#203b78;--line:#4668aa;--wash:#e5edfc;min-width:0}
 .rl-outputs,.rl-author{--ink:#4e2e68;--line:#784e91;--wash:#f0e9f8}
 .rl-process{--ink:#1d3568;--line:#4668aa;--wash:#e5edfc}
 .rl-storage{--ink:#204b5a;--line:#397489;--wash:#e7f2f6}
 .rl-safety,.rl-all{--ink:#722e36;--line:#9a4149;--wash:#f8e9eb}
 .rl-nut,.rl-approver{--ink:#175145;--line:#367263;--wash:#e6f4ee}
 .rl-box{border:1.5px solid var(--line);border-radius:11px;overflow:hidden;background:#fff}
 .rl-box h2,.rl-process h2{margin:0;padding:4px 7px;background:var(--wash);color:var(--ink);border-bottom:1.25px solid var(--line);border-left:4px solid var(--line);font-family:PF-Black,system-ui,Arial,sans-serif;font-size:15px;font-weight:900;letter-spacing:.008em;line-height:1.15}
 .rl-box table{border-collapse:collapse;width:100%;table-layout:fixed;font-size:11.5px}
 .rl-box th,.rl-box td{text-align:left;vertical-align:top;padding:3px 5px;border-right:2px solid #383d46;border-bottom:2px solid #383d46;white-space:pre-line}
 .rl-box th{background:#f3f5f8;color:#161616;font-weight:800}.rl-box td:last-child,.rl-box th:last-child{border-right:0}.rl-box tr:last-child td,.rl-box tr:last-child th[scope=row]{border-bottom:0}
 .rl-box .rl-label-grid th{width:30%;border-right:2px solid #383d46}
 .rl-all{display:flex;flex-direction:column}.rl-all-content{display:grid;align-content:center;flex:1;text-align:center;padding:1.2mm 2mm}
 .rl-all-content>strong{font-size:8pt;color:var(--ink);letter-spacing:.08em;text-transform:uppercase}
 .rl-all-content ul{display:flex;justify-content:center;flex-wrap:wrap;gap:.5mm .7mm;list-style:none;margin:.65mm 0 0;padding:0}
 .rl-all-content li{padding:.26mm 1.4mm;border:1px solid #b37781;border-radius:15px;background:#fff2f4;color:#722e36;font-size:8.5pt;font-weight:700;overflow-wrap:anywhere;min-width:0}
 .rl-nut :is(th,td):not(:first-child){font-size:8.7pt;padding-inline:.65mm;white-space:normal;overflow-wrap:anywhere}
 .rl-recipe tfoot .recipe-totals197>*{background:#eaf1ff;border-top:1px solid #23457c;color:#23457c;font-weight:800;font-variant-numeric:tabular-nums}
 .rl-recipe th:first-child{width:49%}.rl-nut th:first-child{width:39%}
 .rl-recipe td:not(:first-child),.rl-nut td:not(:first-child){font-variant-numeric:tabular-nums;font-weight:700}
 .rl-process h2{border:1.25px solid var(--line);border-left-width:4px;border-radius:10px;margin-bottom:5px;font-size:15px}
 .rl-stage-grid,.rl-stage-extra{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 7px;align-items:start}
 .rl-stage-single{grid-template-columns:minmax(0,1fr)}.rl-stage-stack{display:grid;min-width:0;gap:5px}
 .rl-stage-extra{grid-column:1/-1}.rl-stage-extra>.rl-stage:last-child:nth-child(odd){grid-column:1/-1}
 .rl-stage{--s-ink:#244a91;--s-line:#4b6ca8;--s-wash:#edf3ff;border:1.2px solid var(--s-line);border-left:3px solid var(--s-line);border-radius:8px 18px 8px 18px;background:#fff;padding:4px 7px;break-inside:avoid}
 .rl-stage-tone-2{--s-ink:#165c50;--s-line:#388578;--s-wash:#e9f7f3}
 .rl-stage-tone-3{--s-ink:#754909;--s-line:#936421;--s-wash:#fff4dc}
 .rl-stage-tone-4{--s-ink:#623475;--s-line:#815399;--s-wash:#f5ecfa}
 .rl-stage h3{margin:0 0 2px;color:var(--s-ink);font-size:12px;font-weight:850;display:flex;align-items:center;gap:6px}
 .rl-stage h3 span{color:var(--s-ink);font-family:PF-Black,system-ui,Arial,sans-serif;font-size:15px;font-weight:900;font-variant-numeric:tabular-nums;border:1.3px solid var(--s-line);display:inline-grid;place-items:center;flex:none;width:24px;height:24px;border-radius:50%;background:var(--s-wash);line-height:1}
 .rl-stage-action{margin:0;font-size:11.3px;white-space:pre-line}
 .rl-stage-notes{margin-top:3px;padding-top:1px;border-top:1.35px solid #454d5b;color:#1b2334}.rl-stage-notes .rl-kv{font-size:10.7px}
 .rl-outputs thead th:first-child{width:26%}.rl-outputs thead th:nth-child(2),.rl-outputs thead th:nth-child(3){width:18%}
 .rl-kv{margin:2px 0;font-size:11px;white-space:pre-line}.rl-pair .rl-kv{margin:3px 6px}
 .rl-facts,.rl-signs{align-items:stretch}.rl-table-note{border-top:2px solid #383d46}
 .rl-sign{background:#fff;display:flex;flex-direction:column}.rl-sign table{flex:1}.rl-sign strong{font-size:12px;color:#111;display:block}.rl-sign small{font-size:10.5px;color:#242424;display:block;margin-top:1px}
 .rl-sign tbody td{height:28px}.rl-sign th:not(:first-child){text-align:center}
 footer{margin-top:auto;padding-top:4px;border-top:1.35px solid #434951;color:#30353d;font-size:8px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}.rl-party-record{font-size:9px;color:#202936}
 .compact .rl-sheet{gap:3px;padding-top:4mm;padding-bottom:4mm}.compact .rl-head{padding-top:5px;padding-bottom:5px}
 .dense .rl-sheet{line-height:1.16}.dense .rl-passport .rl-info .rl-kv{margin-block:1px}
 .compact .rl-head h1{font-size:28px}.compact .rl-stage-grid,.compact .rl-stage-stack,.compact .rl-stage-extra{row-gap:3px}
 .compact .rl-stage{padding:2px 6px}.compact .rl-stage-action,.compact .rl-stage-notes .rl-kv{font-size:10.4px}.compact .rl-stage h3{font-size:11.2px}.compact .rl-stage h3 span{width:21px;height:21px}
 .compact .rl-box h2,.compact .rl-process h2{padding:2px 5px}.compact .rl-box th,.compact .rl-box td{padding:2px 4px}
 .compact .rl-kv,.compact .rl-box table{font-size:10.5px}.compact .rl-kpis div{padding:1px 5px}.compact .rl-info,.compact .rl-party{padding-top:2px;padding-bottom:2px}.compact .rl-stage-notes{margin-top:2px}.compact .rl-sign tbody td{height:24px}
 .rl-ink-sapphire{--field-ink:#23457c;--field-wash:#eaf1ff}
 .rl-ink-jade{--field-ink:#155646;--field-wash:#e7f4ed}
 .rl-ink-plum{--field-ink:#58316f;--field-wash:#f1eafa}
 .rl-ink-ochre{--field-ink:#704509;--field-wash:#faf0df}
 .rl-ink-burgundy{--field-ink:#7a2c3b;--field-wash:#f8e9ed}
 .rl-kv b[class*="rl-ink-"],.rl-label-grid th[class*="rl-ink-"]{color:var(--field-ink);font-weight:800}
 .rl-label-grid th[class*="rl-ink-"]{background:var(--field-wash)}
 .rl-kpis .rl-weight{background:var(--field-wash);border-color:var(--field-ink)}
 .rl-kpis .rl-weight small,.rl-kpis .rl-weight strong{color:var(--field-ink)}
 .rl-kpis .rl-weight small{font-size:10px;font-weight:850}
 .rl-kpis strong{font-variant-numeric:tabular-nums}
 .rl-shelf-line{display:inline-block;min-width:56px;border-bottom:1px solid #6e82af}
 .rl-kpis .rl-measure-line{display:inline-block;vertical-align:.16em;width:29px;border-bottom:1px solid #6e82af}
 .rl-care h2,.rl-process h2{font-size:16px}
 .rl-stage h3{font-size:13px;line-height:1.13}
 .compact .rl-stage h3{font-size:12px}
 .rl-box>h2,.rl-process>h2{text-align:center}
 .rl-stage h3{justify-content:flex-start;text-align:left}
 .rl-recipe th,.rl-recipe td,.rl-outputs th,.rl-outputs td,.rl-all th,.rl-all td{text-align:center;vertical-align:middle}
 .rl-recipe thead th:nth-child(2),.rl-outputs thead th:nth-child(2){color:#23457c;background:#eaf1ff}
 .rl-recipe thead th:nth-child(3),.rl-outputs thead th:nth-child(3){color:#155646;background:#e7f4ed}
 .rl-outputs .rl-label-grid tr:last-child td,.rl-outputs table:not(.rl-label-grid) tbody td:last-child,.rl-all td{text-align:left}
 .rl-key{font-weight:800;color:#17233a}
 .dense .rl-sheet{gap:2px}.dense .rl-stage-notes .rl-kv{margin-block:1px}.dense .rl-care .rl-kv{margin-block:2px}
 .dense .rl-box th,.dense .rl-box td,.dense .rl-table-note{border-width:1px}
 .rl-nut table{font-variant-numeric:tabular-nums}
 .rl-nut thead th{background:#ecf7f1;vertical-align:middle;line-height:1.13;color:#24574a}
 .rl-nut thead th:first-child,.rl-nut thead th:not(:first-child){width:auto;text-align:center;font-size:9.6px;padding:3px 2px;overflow-wrap:anywhere}
 .rl-nut thead small{display:block;margin-top:1px;font-size:8px;color:#4c625a;font-weight:650}
 .rl-nut tbody th{background:#f7fbf9;overflow-wrap:anywhere;vertical-align:middle}
 .rl-nut tbody td{color:#175145;font-size:11.2px;line-height:1.2;padding:4px 2px;vertical-align:middle;text-align:center}
 .rl-nut tbody tr:nth-child(even) td{background:#f4faf7}
 .rl-sign thead th{color:var(--ink);background:var(--wash);text-align:center;vertical-align:middle}
 .rl-sign tbody td{vertical-align:middle}
 .rl-sign .rl-sign-cell,.rl-sign .rl-date-cell{background:#fafbfd}
 .rl-sign-cell span,.rl-date-cell span{display:block;margin:4px 5px 0;border-bottom:1px solid var(--line)}
 .compact .rl-nut :is(thead th,tbody td){padding-block:2px}
 .compact .rl-sign-cell span,.compact .rl-date-cell span{margin-top:3px}
 @media print{body{overflow:visible}.rl-sheet{margin:0}}
 `;
 addStyle(`
 .ruby-pf-panel[hidden],.ruby-pf-panel [hidden]{display:none!important}.ruby-pf-panel{margin:8px 0 12px;color:#462631}
 .ruby-pf-extras-summary{display:list-item;cursor:pointer;min-height:44px;box-sizing:border-box;padding:12px 14px;border:1px solid var(--edge,#d5c2cc);border-radius:11px;background:var(--panel,#fffafa);color:var(--text,#462631);font-weight:730;font-size:14px}
 .ruby-pf-panel[open]>.ruby-pf-extras-summary{margin-bottom:8px}
 .ruby-pf-extra-helper{margin-top:7px}
 .ruby-pf-extra-helper:has(>#allergyAssistant85[hidden]){display:none!important}
 .ruby-pf-top{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;background:linear-gradient(140deg,#551a32,#943553);color:#fff;border-radius:13px;box-shadow:0 8px 20px #45122822}
 .ruby-pf-heading{display:grid;gap:2px}.ruby-pf-heading small{font-size:9px;letter-spacing:.08em;color:#ffd2da;font-weight:750}.ruby-pf-heading strong{font:700 20px Georgia,serif}.ruby-pf-heading span{font-size:11px;color:#fff4f6}
 .ruby-pf-toggle,.ruby-pf-action{padding:8px 10px;border:1px solid #e9c2ce;border-radius:8px;background:#fff5f6;color:#70203f;font-weight:740;font-size:12px;min-height:36px}
 .ruby-pf-cards{display:grid;gap:7px;margin-top:8px}.ruby-pf-card,.ruby-pf-stage{background:#fffafa;border:1px solid #ebccd3;border-radius:12px;overflow:hidden}
 .ruby-pf-card summary{cursor:pointer;padding:9px 11px;background:linear-gradient(135deg,#fff8f8,#f8e7ed);color:#731e41}.ruby-pf-card summary strong{font-size:13px}.ruby-pf-card summary span{display:inline;padding-left:9px;color:#6b4655;font-size:10.5px}
 .ruby-pf-card-body,.ruby-pf-stage{padding:8px}.ruby-pf-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.ruby-pf-label{display:grid;gap:2px;font-size:11px;font-weight:650;color:#5d2740;min-width:0}
 .ruby-pf-label input,.ruby-pf-label textarea{border:1px solid #ead0d9;background:#fff;border-radius:7px;padding:7px 8px;width:100%;min-width:0;color:#422237;font-size:13px}
 .ruby-pf-label textarea{resize:vertical}.ruby-pf-label input,.ruby-pf-label textarea{scroll-margin-block:14px 28px}.ruby-pf-label input:focus-visible,.ruby-pf-label textarea:focus-visible{outline:2px solid #a93c66}
 .ruby-pf-stagebar{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}.ruby-pf-stage{margin-bottom:6px}.ruby-pf-note{font-size:11px;margin:0 0 7px;color:#624658}
 #editor.ruby-pf-editor #paper input[data-f=date]{cursor:pointer}
 #editor.ruby-pf-editor #paper .block{border:1px solid #e4c2cc!important;border-radius:10px!important;box-shadow:0 4px 15px #77133913}
 #editor.ruby-pf-editor #paper .block>h3{background:linear-gradient(120deg,#7f2146,#a73961)!important;color:#fff7fa!important}
 #editor.ruby-pf-editor #paper .fields label,#editor.ruby-pf-editor #paper .facts label{border-color:#e3bac8!important;border-radius:8px!important;background:#fff7f9!important;color:#612440!important}
 #rubyPfPreview{max-width:95vw;width:min(820px,95vw);max-height:92vh;padding:12px;overflow:auto;background:#fffafa;color:#462631;border:1px solid #e9c9d2;border-radius:12px}
 #rubyPfPreview::backdrop{background:#35222daa} #rubyPfPreview h2{font-size:18px;margin:0 0 5px} #rubyPfPreview [role=status]{font-size:12px;margin:3px 0 8px}
 #rubyPfView{position:relative;width:100%;overflow:hidden;background:#f3e5e9} #rubyPfView iframe{width:794px;height:1123px;display:block;border:0;transform-origin:top left;background:#fff;pointer-events:none}
 @media(max-width:520px){.ruby-pf-top{align-items:flex-start}.ruby-pf-toggle{max-width:110px}.ruby-pf-card summary span{display:block;padding:2px 0 0 16px}.ruby-pf-grid{grid-template-columns:1fr}.ruby-pf-label input,.ruby-pf-label textarea{font-size:16px}}
 `);
 const dlg=make('dialog');dlg.id='rubyPfPreview';dlg.setAttribute('aria-labelledby','rubyPfPreviewTitle');
 const hd=make('h2','','Предпросмотр А4 · Сапфировый паспорт');hd.id='rubyPfPreviewTitle';
 const stat=make('p');stat.setAttribute('role','status');
 const btns=make('div','row'),bp=make('button','primary','PDF / печать'),bc=make('button','secondary','Вернуться к редактированию');
 bp.type=bc.type='button';btns.append(bp,bc);
 const view=make('div');view.id='rubyPfView';
 const fr=make('iframe');fr.title='Сапфировый паспорт · печатный лист А4';fr.setAttribute('sandbox','allow-same-origin allow-modals');view.append(fr);
 dlg.append(hd,stat,btns,view);document.body.append(dlg);
  function resize(){const w=view.clientWidth;if(!w)return;const s=Math.min(1,w/794),h=Math.max(1123,fr.contentDocument?.querySelector('.rl-sheet')?.scrollHeight||0);fr.style.transform='scale('+s+')';fr.style.height=h+'px';view.style.height=h*s+'px'}
 new ResizeObserver(resize).observe(view);
 function printNow(){if(!bp.disabled&&fr.contentWindow)fr.contentWindow.print()}
 bp.onclick=printNow;bc.onclick=()=>dlg.close();
 fr.addEventListener('load',async()=>{
  const doc=fr.contentDocument,sheet=doc?.querySelector('.rl-sheet');if(!sheet)return;
  await doc.fonts.ready;
  if(fr.contentDocument!==doc)return;
  const height=()=>sheet.getBoundingClientRect().height;
  const pageBudget=296.5*96/25.4;
  if(height()>pageBudget)doc.documentElement.classList.add('compact');
  if(height()>pageBudget)doc.documentElement.classList.add('dense');
  const ok=height()<=pageBudget;
  bp.disabled=!ok;resize();
  stat.textContent=ok?'✓ 1 лист А4 · '+(doc.documentElement.classList.contains('compact')?'компактный':'обычный'):'⚠ Текст не помещается на один А4. Сократите длинные поля или лишние строки.';
 });
 const openPreview=()=>{
  const d=get();
  bp.disabled=true;stat.textContent='Проверяю размер листа…';
  fr.srcdoc='<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>'+E(String(d.fields?.brand||'').trim()||'Море Суши')+' · ТТК полуфабриката</title><style>'+printCss+'</style></head><body>'+render(d)+'</body></html>';
  if(!dlg.open)dlg.showModal();resize();
 };
 const prevPreview=$('preview28').onclick;
 $('preview28').onclick=function(...args){if(isPf())return openPreview();return prevPreview.apply(this,args)};
 const oldPrint=printDoc;
 printDoc=function(...args){if(isPf())return openPreview();return oldPrint.apply(this,args)};
})();
