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
 const panel=make('section','ruby-pf-panel');
 panel.id='rubyPfPanel';panel.hidden=true;panel.setAttribute('aria-label','Редактор Ruby Lacquer для полуфабриката');
 const top=make('div','ruby-pf-top');
 const heading=make('div','ruby-pf-heading');
 heading.append(make('small','','МОРЕ СУШИ  /  ПОЛУФАБРИКАТЫ'),make('strong','','Ruby Lacquer PF'),make('span','','Заполняйте карточки здесь, поля попадут в предпросмотр А4.'));
 const toggle=make('button','ruby-pf-toggle','');toggle.type='button';
 top.append(heading,toggle);panel.append(top);
 // Keep expanded PF sections inside the editor's scrolling area, below the fixed action bar and tabs.
 const areas=make('div','ruby-pf-cards');panel.append(areas);scroll.prepend(panel);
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
 makeFields(card('Документ и партия','Площадка, этикетки, дата и время'),['facility','rawDocs','party','partyDate','partyTime']);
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
   const bar=make('div','ruby-pf-stagebar');bar.append(make('b','',String(i+1).padStart(2,'0')+' / Этап'));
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
  const active=isPf(),on=active&&data.enabled;
  panel.hidden=!active;areas.hidden=!on;ed.classList.toggle('ruby-pf-editor',on);
  toggle.textContent=on?'Шаблон: Ruby Lacquer':'Шаблон: стандартный А4';
  toggle.setAttribute('aria-pressed',String(on));
  if(active)refreshOutputs();
 }
 function hydrate(){
  for(const [key,e] of editors)e.value=data[key]||'';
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
 const nameLine=(full,role,title)=>'<section class="rl-sign"><b>'+E(title)+'</b><strong>'+P(full)+'</strong><span>'+P(role)+'</span><div><i>Подпись</i><em></em><i>Дата</i><em></em></div></section>';
 const grid=(title,headers,rows,cls='')=>'<section class="rl-box '+cls+'"><h2>'+E(title)+'</h2><table><thead><tr>'+headers.map(x=>'<th scope="col">'+E(x)+'</th>').join('')+'</tr></thead><tbody>'+((rows.length?rows:[headers.map(()=>null)]).map(row=>'<tr>'+row.map(x=>'<td>'+P(x)+'</td>').join('')+'</tr>').join(''))+'</tbody></table></section>';
 const keyVal=(title,key)=>'<p class="rl-kv"><b>'+E(title)+'</b> '+P(key)+'</p>';
 function render(d){
  const f=d.fields||{},r=normalize(d[KEY]),multi=d.outputMode30==='multi';
  const base=(d.rows||[]).filter(x=>x.name||x.gross||x.net), sum=base.reduce((acc,x)=>acc+(+x.gross||0),0);
  const net=base.length&&base.every(x=>String(x.net??'').trim()!==''&&Number.isFinite(+x.net))?base.reduce((acc,x)=>acc+(+x.net||0),0):'';
  const steps=r.stages.map((s,i)=>[s.label||('Этап '+(i+1)),[i<4?f['step'+i]:s.action,s.equipment&&'Оборудование: '+s.equipment].filter(Boolean).join('\n'),s.param,s.fact]).filter((s,i)=>r.stages[i].label||s.slice(1).some(Boolean));
  const out=multi?(d.outputs30||[]).filter(x=>x.name||x.mass).map(x=>[x.name,x.mass,r.outputs[x.id]?.fact,r.outputs[x.id]?.use]):[[f.title,f.yield,r.outputFact,r.outputUse]];
  const signedStorage=!!d.storageConfirmed;
  const temp=String(f.temp||'').trim(), life=String(f.life||'').trim();
  const tempPreset=/^\+2\s*[.…–-]+\s*\+6\s*°\s*[CС]$/i.test(temp);
  const lifePreset=/^12\s*час(?:а|ов)?(?:\s+с момента приготовления)?$/i.test(life);
  const storageText=(signedStorage?[temp,life]:[tempPreset?'':temp,lifePreset?'':life]).filter(Boolean).join(' / ');
  const storageLine=signedStorage?storageText:[storageText,'Не подтверждено для этого ПФ'].filter(Boolean).join(' · ');
  const planned=Number(f.yield);
  const loss=sum>0&&planned>0?Math.round((1-planned/sum)*1000)/10:null;
  const lossText=loss===null?'—':Math.abs(loss).toLocaleString('ru-RU')+' %';
  const mass=num=>Number.isFinite(+num)&&num!==''&&num!=null?Number(num).toLocaleString('ru-RU')+' г':'—';
  const nutrition=multi?(d.outputs30||[]).filter(x=>x.name||x.mass).map(x=>[x.name,x.data?.kcal,x.data?.p,x.data?.f,x.data?.c]):[[f.title,f.kcal,f.p,f.f,f.c]];
  const stages='<section class="rl-process"><h2>Технология и контроль</h2><div class="rl-stage-grid">'+(steps.length?steps:[[null,null,null,null]]).map(([label,action,param,fact],i)=>'<section class="rl-stage"><h3><span>'+String(i+1).padStart(2,'0')+'</span>'+P(label)+'</h3><p class="rl-stage-action">'+P(action)+'</p>'+((param||fact)?'<div class="rl-stage-notes">'+(param?keyVal('Параметр:',param):'')+(fact?keyVal('Факт / замер:',fact):'')+'</div>':'')+'</section>').join('')+'</div></section>';
  return '<article class="rl-sheet"><div class="rl-mast"><div class="rl-brand">Море <em>Суши</em></div><div class="rl-meta"><strong>'+P(f.code)+'</strong><span>Дата '+P(f.date)+'</span></div></div><div class="rl-passport"><header class="rl-head"><div class="rl-passport-orbit" aria-hidden="true"><i></i><i></i><i></i></div><div class="rl-over">ТЕХНИКО-ТЕХНОЛОГИЧЕСКАЯ КАРТА · ПОЛУФАБРИКАТ</div><h1>'+P(f.title)+'</h1></header>'+
   '<div class="rl-kpis"><div><small>БРУТТО</small><strong>'+mass(sum||'')+'</strong></div><div><small>НЕТТО</small><strong>'+mass(net)+'</strong></div><div><small>РАСЧЁТНЫЙ ВЫХОД</small><strong>'+mass(f.yield)+'</strong><span>'+(loss!=null&&loss<0?'Прирост: ':'Потери расчётные: ')+lossText+'</span></div><div><small>ФАКТИЧЕСКИЙ ВЫХОД</small><strong'+(multi?' class="rl-note-value"':'')+'>'+(multi?'По строкам выхода':mass(r.outputFact))+'</strong></div></div>'+
   '<section class="rl-info">'+keyVal('Область применения:',f.scope)+keyVal('Предприятие / площадка:',r.facility)+keyVal('Требования к сырью:',f.raw)+keyVal('Маркировка и документы:',r.rawDocs)+'</section></div>'+
   grid('Рецептура',['Компонент','Брутто, г','Нетто, г'],base.map(x=>[x.name,x.gross,x.net]),'rl-recipe')+
   stages+
   grid('Выходы полуфабриката',['Продукт','Норма, г','Факт, г','Применение'],out,'rl-outputs')+
   '<div class="rl-pair"><section class="rl-box"><h2>Оформление, отпуск и хранение</h2>'+keyVal('Упаковка и хранение:',f.storage)+keyVal('Температура / срок:',storageLine)+keyVal('Подача и реализация:',f.sale)+keyVal('Транспорт:',f.transport)+'</section>'+
   '<section class="rl-box"><h2>Качество и безопасность</h2>'+keyVal('Органолептика:',[f.organ0,f.organ1,f.organ2,f.organ3].filter(Boolean).join(' · '))+keyVal('Микробиология:',r.micro)+keyVal('Контроль:',[f.quality,f.safety,r.safetyBasis].filter(Boolean).join(' · '))+'</section></div>'+
   grid('Пищевая ценность на 100 г',['Продукт','ккал','Б, г','Ж, г','У, г'],nutrition,'rl-nut')+
   '<div class="rl-info rl-sub">'+keyVal('Источник КБЖУ:',r.nutritionSource)+'</div><div class="rl-all">'+keyVal('Аллергены:',(d.allergens||[]).join(', ')||'Не указаны; требуется сверка')+keyVal('Следы / источник:',[f.traces,r.allergenSource].filter(Boolean).join(' · '))+'</div>'+
   '<div class="rl-party">'+keyVal('Партия:',[r.party,r.partyDate,r.partyTime].filter(Boolean).join(' · '))+'</div><div class="rl-pair rl-signs">'+nameLine(r.author||f.author,r.authorRole,'Разработал')+nameLine(r.approver||f.approver,r.approverRole,'Утверждаю')+'</div>'+
   '<footer>Море Суши · ГОСТ 31987-2012, § 5.3 · СанПиН 2.3/2.4.4282-26</footer></article>';
 }
 const printCss=`
 *{box-sizing:border-box} @page{size:A4;margin:0} html,body{margin:0;padding:0;background:#fff;color:#111111}
 body{font:12px/1.22 system-ui,Arial,sans-serif;overflow-wrap:anywhere;-webkit-print-color-adjust:exact;print-color-adjust:exact}
 .rl-sheet{width:210mm;min-height:296mm;margin:0 auto;padding:7mm 8mm 6mm;display:flex;flex-direction:column;gap:7px}
 .rl-mast{display:flex;justify-content:space-between;align-items:center;gap:8px}
 .rl-head,.rl-sign{position:relative;background:#f1f5ff;border:1.25px solid #6e82af;border-radius:12px}
 .rl-head{grid-column:2;grid-row:1;overflow:hidden;padding:7px 12px 8px;border-radius:12px 30px 12px 12px}
 .rl-over,.rl-head h1{position:relative;z-index:1}.rl-passport-orbit{position:absolute;top:-112px;right:-16px;width:210px;height:210px;opacity:.72;pointer-events:none}.rl-passport-orbit i{position:absolute;display:block;border:1.6px solid #859cdb;border-radius:50%;inset:0}.rl-passport-orbit i:nth-child(2){inset:14px}.rl-passport-orbit i:nth-child(3){inset:29px}
 .rl-brand{color:#111111;font-size:23px;font-weight:850}.rl-brand em{color:#3859a0;font-style:normal}
 .rl-over{font-size:9.6px;letter-spacing:.07em;font-weight:800;color:#22315b}.rl-head h1{font:700 31px/1.06 Georgia,serif;color:#172447;margin:3px 0 0}
 .rl-meta{display:grid;text-align:right;gap:1px;color:#22315b;font-size:10px}.rl-meta strong{font-size:12px}
 .rl-kpis,.rl-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;align-items:start}.rl-kpis{grid-template-columns:repeat(4,minmax(0,1fr))}
 .rl-passport{display:grid;grid-template-columns:168px minmax(0,1fr);grid-template-rows:auto 1fr;gap:5px 7px}.rl-kpis{grid-column:1;grid-row:1/3;align-items:stretch;grid-template-columns:minmax(0,1fr);gap:2px;background:#f1f5ff;border:1.25px solid #6e82af;border-radius:16px;padding:3px}.rl-passport>section.rl-info{grid-row:2;grid-column:2;border-radius:11px 25px 11px 11px;padding:3px 7px}
 .rl-kpis div{padding:2px 6px;border:0;border-bottom:1px solid #6e82af;border-radius:10px;background:#f1f5ff;display:grid;grid-template-columns:minmax(0,1fr) auto;align-content:center;align-items:baseline;gap:0 4px;min-width:0}.rl-kpis div:last-child{border-bottom:0}
 .rl-kpis div:nth-child(3){background:#dbe3f8;border-color:#3859a0}
 .rl-kpis small{color:#22315b;font-size:8px;font-weight:850}.rl-kpis strong{font-size:15px;line-height:1.08;color:#111111;text-align:right}.rl-kpis span{grid-column:1/-1;color:#22315b;font-size:7.7px;font-weight:650;margin-top:1px}.rl-kpis .rl-note-value{font-size:11px;margin-top:1px}
 .rl-info,.rl-all,.rl-party{padding:4px 7px;border:1.2px solid #526185;border-radius:10px;background:#fff}.rl-sub{padding:2px 6px}
 .rl-box{border:1.25px solid #39486c;border-radius:10px;overflow:hidden}.rl-box h2{margin:0;padding:4px 7px;background:#dbe3f8;color:#22315b;border-bottom:1.25px solid #3859a0;border-left:3px solid #3859a0;font-size:12px;letter-spacing:.01em}
 .rl-box table{border-collapse:collapse;width:100%;table-layout:fixed;font-size:11px}.rl-box th,.rl-box td{text-align:left;vertical-align:top;padding:3px 5px;border-right:1.2px solid #626262;border-bottom:1.2px solid #626262;white-space:pre-line}
 .rl-box th{background:#f1f5ff;color:#111111;font-weight:800}.rl-box td:last-child,.rl-box th:last-child{border-right:0}.rl-box tr:last-child td{border-bottom:0}
 .rl-recipe th:first-child,.rl-nut th:first-child{width:48%}
 .rl-process h2{color:#22315b;font-size:14px;margin:0 0 4px;line-height:1.15}.rl-process h2:before,.rl-box h2:before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:#3859a0;margin-right:5px;vertical-align:1px}
 .rl-stage-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
 .rl-stage{border:1.25px solid #526185;border-left:3px solid #3859a0;border-radius:6px 22px 6px 22px;background:#f1f5ff;padding:5px 7px;break-inside:avoid}
 .rl-stage:last-child:nth-child(odd){grid-column:1/-1}
 .rl-stage h3{margin:0 0 2px;color:#22315b;font-size:11.5px}.rl-stage h3 span{color:#22315b;font-size:8.5px;letter-spacing:.02em;margin-right:5px;border:1px solid #6e82af;display:inline-grid;place-items:center;min-width:16px;height:16px;border-radius:50%;background:#dbe3f8}
 .rl-stage-action{margin:0;font-size:10.8px;white-space:pre-line}.rl-stage-notes{margin-top:3px;padding-top:2px;border-top:1.2px solid #676767;color:#22315b}.rl-stage-notes .rl-kv{font-size:10px}
 .rl-outputs th:first-child{width:35%}.rl-outputs th:nth-child(2),.rl-outputs th:nth-child(3){width:15%}
 .rl-kv{margin:2px 0;font-size:10.9px;white-space:pre-line}.rl-pair .rl-kv{margin:3px 6px}.rl-all{background:#f1f5ff;color:#22315b}.rl-party{background:#ffffff}
 .rl-signs{align-items:stretch}.rl-sign{padding:6px 9px;display:flex;flex-direction:column;min-width:0;min-height:66px}
 .rl-sign>b{font-size:10px;color:#3859a0}.rl-sign strong{font-size:13px;color:#111111}.rl-sign span{font-size:10px;color:#222222}.rl-sign div{margin-top:auto;padding-top:3px;display:grid;grid-template-columns:auto 1fr auto minmax(38px,.55fr);align-items:end;gap:5px}
 .rl-sign i{font-style:normal;font-weight:650;font-size:9.5px}.rl-sign em{height:11px;border-bottom:1.25px solid #414141}
 footer{margin-top:auto;padding-top:4px;border-top:1px solid #686868;color:#333333;font-size:8px}
 .compact .rl-sheet{gap:2.5px;padding-top:4mm;padding-bottom:4mm}.compact .rl-head{padding-top:5px;padding-bottom:5px}
 .compact .rl-head h1{font-size:28px}.compact .rl-stage{padding:3px 5px}.compact .rl-stage-grid{gap:3px}.compact .rl-stage-action,.compact .rl-stage-notes .rl-kv{font-size:9.6px}.compact .rl-stage h3{font-size:10.5px}.compact .rl-stage h3 span{height:14px;min-width:14px}.compact .rl-kpis strong:not(.rl-note-value){font-size:15px}.compact .rl-box h2{padding:2px 5px}.compact .rl-box th,.compact .rl-box td{padding:1.7px 4px}
 .compact .rl-kv,.compact .rl-box table{font-size:10px}.compact .rl-sign{min-height:58px}.compact .rl-kpis div{padding:1px 5px}.compact .rl-info:not(.rl-sub),.compact .rl-all,.compact .rl-party{padding-top:2.5px;padding-bottom:2.5px}.compact .rl-stage-notes{margin-top:2px}
 @media print{body{overflow:visible}.rl-sheet{margin:0}}
 `;
 addStyle(`
 .ruby-pf-panel[hidden],.ruby-pf-panel [hidden]{display:none!important}.ruby-pf-panel{margin:8px 0 12px;color:#462631}
 .ruby-pf-top{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;background:linear-gradient(140deg,#551a32,#943553);color:#fff;border-radius:13px;box-shadow:0 8px 20px #45122822}
 .ruby-pf-heading{display:grid;gap:2px}.ruby-pf-heading small{font-size:9px;letter-spacing:.08em;color:#ffd2da;font-weight:750}.ruby-pf-heading strong{font:700 20px Georgia,serif}.ruby-pf-heading span{font-size:11px;color:#fff4f6}
 .ruby-pf-toggle,.ruby-pf-action{padding:8px 10px;border:1px solid #e9c2ce;border-radius:8px;background:#fff5f6;color:#70203f;font-weight:740;font-size:12px;min-height:36px}
 .ruby-pf-cards{display:grid;gap:7px;margin-top:8px}.ruby-pf-card,.ruby-pf-stage{background:#fffafa;border:1px solid #ebccd3;border-radius:12px;overflow:hidden}
 .ruby-pf-card summary{cursor:pointer;padding:9px 11px;background:linear-gradient(135deg,#fff8f8,#f8e7ed);color:#731e41}.ruby-pf-card summary strong{font-size:13px}.ruby-pf-card summary span{display:inline;padding-left:9px;color:#6b4655;font-size:10.5px}
 .ruby-pf-card-body,.ruby-pf-stage{padding:8px}.ruby-pf-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.ruby-pf-label{display:grid;gap:2px;font-size:11px;font-weight:650;color:#5d2740;min-width:0}
 .ruby-pf-label input,.ruby-pf-label textarea{border:1px solid #ead0d9;background:#fff;border-radius:7px;padding:7px 8px;width:100%;min-width:0;color:#422237;font-size:13px}
 .ruby-pf-label textarea{resize:vertical}.ruby-pf-label input,.ruby-pf-label textarea{scroll-margin-block:14px 28px}.ruby-pf-label input:focus-visible,.ruby-pf-label textarea:focus-visible{outline:2px solid #a93c66}
 .ruby-pf-stagebar{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}.ruby-pf-stage{margin-bottom:6px}.ruby-pf-note{font-size:11px;margin:0 0 7px;color:#624658}
 #editor.ruby-pf-editor #paper .block{border:1px solid #e4c2cc!important;border-radius:10px!important;box-shadow:0 4px 15px #77133913}
 #editor.ruby-pf-editor #paper .block>h3{background:linear-gradient(120deg,#7f2146,#a73961)!important;color:#fff7fa!important}
 #editor.ruby-pf-editor #paper .fields label,#editor.ruby-pf-editor #paper .facts label{border-color:#e3bac8!important;border-radius:8px!important;background:#fff7f9!important;color:#612440!important}
 #rubyPfPreview{max-width:95vw;width:min(820px,95vw);max-height:92vh;padding:12px;overflow:auto;background:#fffafa;color:#462631;border:1px solid #e9c9d2;border-radius:12px}
 #rubyPfPreview::backdrop{background:#35222daa} #rubyPfPreview h2{font-size:18px;margin:0 0 5px} #rubyPfPreview [role=status]{font-size:12px;margin:3px 0 8px}
 #rubyPfView{position:relative;width:100%;overflow:hidden;background:#f3e5e9} #rubyPfView iframe{width:794px;height:1123px;display:block;border:0;transform-origin:top left;background:#fff;pointer-events:none}
 @media(max-width:520px){.ruby-pf-top{align-items:flex-start}.ruby-pf-toggle{max-width:110px}.ruby-pf-card summary span{display:block;padding:2px 0 0 16px}.ruby-pf-grid{grid-template-columns:1fr}.ruby-pf-label input,.ruby-pf-label textarea{font-size:16px}}
 `);
 const dlg=make('dialog');dlg.id='rubyPfPreview';dlg.setAttribute('aria-labelledby','rubyPfPreviewTitle');
 const hd=make('h2','','Предпросмотр А4 · Ruby Lacquer PF');hd.id='rubyPfPreviewTitle';
 const stat=make('p');stat.setAttribute('role','status');
 const btns=make('div','row'),bp=make('button','primary','PDF / печать'),bc=make('button','secondary','Вернуться к редактированию');
 bp.type=bc.type='button';btns.append(bp,bc);
 const view=make('div');view.id='rubyPfView';
 const fr=make('iframe');fr.title='Ruby Lacquer · печатный лист А4';fr.setAttribute('sandbox','allow-same-origin allow-modals');view.append(fr);
 dlg.append(hd,stat,btns,view);document.body.append(dlg);
  function resize(){const w=view.clientWidth;if(!w)return;const s=Math.min(1,w/794);fr.style.transform='scale('+s+')';view.style.height=1123*s+'px'}
 new ResizeObserver(resize).observe(view);
 function printNow(){if(!bp.disabled&&fr.contentWindow)fr.contentWindow.print()}
 bp.onclick=printNow;bc.onclick=()=>dlg.close();
 fr.addEventListener('load',()=>{
  const doc=fr.contentDocument,sheet=doc?.querySelector('.rl-sheet');if(!sheet)return;
  const height=()=>sheet.getBoundingClientRect().height;
  const pageBudget=296.5*96/25.4;
  if(height()>pageBudget)doc.documentElement.classList.add('compact');
  const ok=height()<=pageBudget;bp.disabled=!ok;resize();
  stat.textContent=ok?'✓ 1 лист А4 · '+(doc.documentElement.classList.contains('compact')?'компактный':'обычный'):'⚠ Текст не помещается на один А4. Сократите длинные поля или лишние строки.';
 });
 const openPreview=()=>{
  const d=get();
  bp.disabled=true;stat.textContent='Проверяю размер листа…';
  fr.srcdoc='<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Ruby Lacquer · ТТК</title><style>'+printCss+'</style></head><body>'+render(d)+'</body></html>';
  if(!dlg.open)dlg.showModal();resize();
 };
 const prevPreview=$('preview28').onclick;
 $('preview28').onclick=function(...args){if(isPf()&&data.enabled)return openPreview();return prevPreview.apply(this,args)};
 const oldPrint=printDoc;
 printDoc=function(...args){if(isPf()&&data.enabled)return openPreview();return oldPrint.apply(this,args)};
})();
