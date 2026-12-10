/* One compact assistant; ordinary card fields remain the source for A4 and exports. */
(() => {
'use strict';
const keys=['kcal','p','f','c'], labels={kcal:'Ккал',p:'Белки, г',f:'Жиры, г',c:'Углеводы, г',
 step0:'Подготовка',step1:'Основной этап',step2:'Доведение',step3:'Оформление и отпуск',
 quality:'Производственный контроль',safety:'Безопасность',organ0:'Внешний вид',organ1:'Цвет',
 organ2:'Консистенция',organ3:'Вкус и запах',sale:'Отпуск',pack:'Упаковка',transport:'Перевозка'};
const technology=['step0','step1','step2','step3'], quality=['quality','safety'], sensory=['organ0','organ1','organ2','organ3'];
const clean=s=>String(s??'').trim(), fmt=n=>Number(n).toLocaleString('ru-RU',{maximumFractionDigits:2});
function styleOf(category,type,isSet){
 const c=clean(category).toLowerCase().replace(/ё/g,'е');
 if(isSet||c==='сеты')return 'set';
 if(/соус/.test(c))return 'sauce';
 if(type==='pf')return 'pf';
 if(/темпур|жарен/.test(c))return 'fry';
 if(/запеч/.test(c))return 'bake';
 if(/вок/.test(c))return 'wok';
 if(/маки|ролл/.test(c))return 'roll';
 if(/суши|гункан|онигири/.test(c))return 'hand';
 if(/десерт/.test(c))return 'sweet';
 return 'base';
}
const types={
 set:{process:'Собрать комплект из блюд по рецептуре сета.',finish:'Сверить число штук по каждой позиции. Горячие и охлаждённые позиции упаковать раздельно.',look:'Позиции целые, выложены по схеме укладки.',texture:'Каждая позиция сохраняет форму и свойственную ей текстуру.',qc:'Сверить комплектность, количество по позициям и массу сета без упаковки.',safe:'Сверить сроки и режимы каждого блюда. Разделить горячие и охлаждённые позиции.'},
 sauce:{process:'Соединить ингредиенты в порядке, указанном в рецептуре.',finish:'Довести до заданной консистенции, взвесить выход и промаркировать.',look:'Поверхность однородная; включения соответствуют составу.',texture:'Консистенция соответствует рецептуре; без нехарактерного расслоения.',qc:'Проверить однородность, массу выхода и маркировку ёмкости.',safe:'Проверить срок компонентов, чистоту инвентаря и соблюдение режима по ТТК.'},
 pf:{process:'Обработать сырьё по технологии этого полуфабриката.',finish:'Взвесить выход, разложить в чистую пищевую тару и промаркировать.',look:'Степень обработки и форма соответствуют назначению заготовки.',texture:'Текстура соответствует виду сырья и способу обработки.',qc:'Сверить размер нарезки или степень обработки, массу выхода и маркировку.',safe:'Разделять сырьё и готовую продукцию. Проверить режим обработки и хранения по ТТК.'},
 fry:{process:'Сформовать изделие и нанести покрытие по рецептуре.',finish:'Обжарить по установленному режиму, дать стечь лишнему маслу и порционировать.',look:'Покрытие равномерное, без разрывов и подгорания.',texture:'Оболочка хрустящая, начинка сохраняет структуру.',qc:'Проверить качество покрытия, готовность по техкарте и выход порции.',safe:'Контролировать режим жарки и состояние масла по правилам производства.'},
 bake:{process:'Собрать ролл и нанести предусмотренный рецептурой топинг.',finish:'Запечь по установленному режиму и оформить перед выдачей.',look:'Кусочки сохраняют форму; поверхность без подгорания.',texture:'Основа держит форму, топинг соответствует степени запекания.',qc:'Проверить форму, степень запекания, массу и количество штук.',safe:'Сверить фактический режим запекания и способ отпуска с ТТК.'},
 wok:{process:'Подготовить компоненты отдельно и соединить по рецептуре.',finish:'Довести до готовности по утверждённому режиму, проверить выход и порционировать.',look:'Компоненты распределены равномерно, без подгорания.',texture:'Компоненты сохраняют структуру, соответствующую степени готовности.',qc:'Проверить готовность компонентов, равномерность соуса и массу порции.',safe:'Не допускать контакта готового блюда с сырым инвентарём; соблюдать режим по ТТК.'},
 roll:{process:'Распределить рис и начинку по рецептуре, сформовать ролл.',finish:'Нарезать на нужное количество штук и оформить по техкарте.',look:'Кусочки ровные, срез чистый, начинка распределена равномерно.',texture:'Ролл сохраняет форму, рис мягкий, структура начинки сохранена.',qc:'Проверить массу порции, количество штук и равномерность нарезки.',safe:'Проверить маркировку компонентов и соблюдение режима работы с охлаждённой продукцией.'},
 hand:{process:'Сформовать основу, распределить начинку и собрать изделие по рецептуре.',finish:'Сверить выход и аккуратно оформить каждую порцию.',look:'Порции целые, начинка удерживается в основе.',texture:'Основа держит форму, текстура начинки соответствует составу.',qc:'Проверить массу, форму и устойчивость каждой порции.',safe:'Использовать чистый инвентарь. Сверить сроки компонентов и режим отпуска.'},
 sweet:{process:'Отвесить и соединить компоненты по технологии десерта.',finish:'Сформовать, порционировать и оформить по рецептуре.',look:'Форма и декор соответствуют образцу подачи.',texture:'Текстура характерна для состава десерта.',qc:'Сверить форму, оформление и массу порции.',safe:'Проверить сроки компонентов и соблюдать режим обработки и хранения по ТТК.'},
 base:{process:'Собрать или обработать компоненты в порядке, указанном в рецептуре.',finish:'Проверить готовность по ТТК, взвесить и порционировать.',look:'Форма и оформление соответствуют образцу подачи.',texture:'Консистенция соответствует рецептуре и способу приготовления.',qc:'Сверить технологию, комплектацию и массу порции.',safe:'Проверить маркировку сырья и соблюдение режимов обработки и отпуска по ТТК.'}
};
function textOptions(section,ctx){
 const t=types[styleOf(ctx.category,ctx.type,ctx.isSet)];
 const names=ctx.names.map(clean).filter(Boolean).slice(0,3).join(', ');
 const color=names?'Цвет характерный для компонентов ('+names+'), без нехарактерных изменений.':'Цвет характерный для состава, без нехарактерных изменений.';
 if(section==='technology')return [
  ['По этапам',{step0:names?'Проверить подготовку и отвесить по рецептуре: '+names+'.':'Проверить сырьё и отвесить компоненты по рецептуре.',step1:t.process,step2:t.finish,step3:'Сверить выход и оформить согласно схеме подачи.'}],
  ['Коротко для смены',{step0:'Подготовить и взвесить компоненты.',step1:t.process,step2:t.finish,step3:'Проверить выход перед отпуском.'}]
 ];
 if(section==='quality')return [
  ['Перед выдачей',{quality:t.qc,safety:t.safe}],
  ['При контроле партии',{quality:t.qc+' Записать результат замера.',safety:t.safe+' При отклонении не выдавать партию до решения ответственного.'}]
 ];
 if(section==='sensory')return [
  ['По рецептуре',{organ0:t.look,organ1:color,organ2:t.texture,organ3:'Характерные для компонентов, без постороннего вкуса и запаха.'}],
  ['При выпуске',{organ0:t.look+' Оформление соответствует образцу.',organ1:color,organ2:t.texture,organ3:'Свойственные изделию после приготовления, без посторонних оттенков.'}]
 ];
 return [
  ['Стандартный отпуск',{sale:'Готовится под заказ. Отпускается сразу после приготовления или сборки.'},''],
  ['Навынос',{sale:'Готовится под заказ. Отпускается навынос сразу после приготовления или сборки.',pack:'Закрытая пищевая упаковка.'},'takeaway'],
  ['Самовывоз',{sale:'Готовится к согласованному времени. Передаётся гостю при самовывозе.',pack:'Закрытая пищевая упаковка.'},'takeaway'],
  ['Доставка',{sale:'Готовится под заказ. Передаётся на доставку сразу после упаковки.',pack:'Закрытая пищевая упаковка.',transport:'Перевозить в условиях, установленных для блюда. Горячие и охлаждённые позиции размещать раздельно.'},'delivery']
 ];
}
if(typeof document==='undefined'){globalThis.TtkAssist205={textOptions,styleOf};return}
const editor=$('editor'),paper=$('paper'),rows=$('rows');
const make=(tag,txt='',cls='')=>Object.assign(document.createElement(tag),{className:cls,textContent:txt});
const button=(txt,fn,cls='secondary')=>Object.assign(make('button',txt,cls),{type:'button',onclick:fn});
const setActive=()=>editor.classList.contains('sets-active202');
const context=()=>({category:field('category').value,type:type30.value,isSet:setActive(),names:[...rows.rows].map(r=>r.querySelector('input').value)});
const input=(e,v)=>{if(!e)return;e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))};
const head=(selector)=>paper.querySelector(selector)?.closest('.block')?.querySelector('h3');
const dialog=make('dialog','','data-dialog ttk-assistant205');dialog.id='ttkAssistant205';
const title=make('h2');title.id='ttkAssistantTitle205';dialog.setAttribute('aria-labelledby',title.id);
const body=make('div'), actions=make('div','','ttk-actions205');
const close=button('Закрыть',()=>dialog.close()), apply=button('Применить',()=>{},'primary');
actions.append(close,apply);dialog.append(title,body,actions);document.body.append(dialog);
let currentEpoch=0;
function open(label){currentEpoch++;title.textContent=label;body.replaceChildren();apply.hidden=true;apply.onclick=null;if(!dialog.open)dialog.showModal();}
function attach(h,text,fn,id){
 if(!h)return;
 const b=button(text,fn,'ttk-assist205 screen-only');b.id=id;b.setAttribute('aria-haspopup','dialog');h.append(b);
}
function suggestions(section,label){
 open(label);
 const options=textOptions(section,context());
 const choices=make('div','','ttk-choices205'), details=make('dl','','ttk-preview205');
 const replacement=make('label','','ttk-replace205'), checkbox=document.createElement('input');
 checkbox.type='checkbox';replacement.append(checkbox,document.createTextNode(' Заменить уже заполненные поля'));
 // An explicit dispatch selection changes the dispatch fields, not storage/expiry or other text.
 replacement.hidden=section==='storage';let current=0;
 function draw(){
  details.replaceChildren();
  for(const [key,val] of Object.entries(options[current][1]))details.append(make('dt',labels[key]),make('dd',val));
  for(const [i,b] of [...choices.children].entries())b.setAttribute('aria-pressed',String(i===current));
 }
 for(const [i,[name]] of options.entries())choices.append(button(name,()=>{current=i;draw()}));
 draw();body.append(choices,details,replacement);
 if(section==='storage')body.append(make('p','Срок и температура не меняются. Для них используйте отдельное подтверждение.'));
 apply.hidden=false;apply.textContent='Применить';
 const epoch=currentEpoch,id=active||draftId28;
 apply.onclick=()=>{
  if(epoch!==currentEpoch||id!==(active||draftId28))return;
  const [,values,mode]=options[current];
  if(section==='storage'){
   const m=$('ttkDispatch179');
   if(m?.isConnected&&type30.value==='dish'){m.value=mode;m.dispatchEvent(new Event('change',{bubbles:true}))}
  }
  for(const [k,v] of Object.entries(values)){
   const e=k==='pack'?$('ttkPackaging179'):field(k);
   if(e&&(section==='storage'||checkbox.checked||!clean(e.value)))input(e,v);
  }
  resizeText();calc();dirtyMark28();dialog.close();
 };
}
attach(head('#steps'),'Подсказки',()=>suggestions('technology','Технология приготовления'),'ttkTech205');
attach(head('.quality-table'),'Подсказки',()=>suggestions('quality','Контроль качества и безопасности'),'ttkQuality205');
attach(head('#organ'),'Подсказки',()=>suggestions('sensory','Органолептические показатели'),'ttkSensory205');
// The storage heading can be re-labelled by the existing ready-dish editor; keep actions outside it.
const storage=paper.querySelector('.storage-table');
const storageActions=make('div','','screen-only ttk-storage-actions205');
const storageButton=button('Варианты отпуска',()=>suggestions('storage','Подача и отпуск'));storageButton.id='ttkDispatchSuggest205';storageButton.setAttribute('aria-haspopup','dialog');storageActions.append(storageButton);storage.before(storageActions);

function openNutrition(){
 open('Предложить КБЖУ');
 const result=currentNutrition86(), epoch=currentEpoch,id=active||draftId28;
 if(multi30()){
  body.append(make('p','Для нескольких выходов у каждого полуфабриката своя пищевая ценность.'));
  body.append(button('Данные выходных ПФ',()=>{dialog.close();$('pfData30').click()}));return;
 }
 if(result.complete){
  body.append(make('p',result.confirmed?'На 100 г по рецептуре и фактическому выходу.':'Расчёт на 100 г по имеющимся данным. Перед маркировкой сверьте источники и выход.'));
  const details=make('dl','','ttk-preview205');
  keys.forEach(k=>details.append(make('dt',labels[k]),make('dd',fmt(result.per100[k]))));body.append(details);
  const replace=make('label','','ttk-replace205'), ck=document.createElement('input');ck.type='checkbox';
  replace.append(ck,document.createTextNode(' Заменить уже заполненные значения'));if(!setActive())body.append(replace);
  apply.hidden=setActive();apply.textContent='Применить КБЖУ';
  apply.onclick=()=>{
   if(epoch!==currentEpoch||id!==(active||draftId28))return;
   const next=currentNutrition86();if(!next.complete)return;
   for(const k of keys)if(ck.checked||field(k).value===''){field(k).value=String(Number(next.per100[k].toFixed(2)));lastNutritionAuto[k]=field(k).value}
   calc();dirtyMark28();dialog.close();
  };return;
 }
 body.append(make('p',result.missing.length?'Для расчёта нужны данные ниже. Без них общий итог будет неточным.':result.count?'Укажите выход в рецептуре.':'Добавьте ингредиенты и их массу нетто в рецептуру.'));
 if(!result.missing.length)return;
 for(const missing of [...new Set(result.missing)]){
  const line=make('div','','ttk-missing205');line.append(make('strong',missing));
  const component=[...rows.rows].find(r=>key28(r.querySelector('input').value)===key28(missing));
  const raw=component&&!component.dataset.pfRef30&&!setActive();
  if(raw){
   const name=component.querySelector('input').value.trim();
   const net=component.querySelectorAll('input')[2].value;
   if(!(Number(net)>0))line.append(button('Указать нетто',()=>{dialog.close();tab34('recipe');component.querySelectorAll('input')[2].focus()}));
   else line.append(button('КБЖУ сырья',()=>{
    if(!name)return;dialog.close();
    const before=catalog28[key28(name)]?.data;
    // The existing raw-material dialogue can fetch branded suggestions. Recalculate after save.
    catDialog29.addEventListener('close',()=>{
     if(id===(active||draftId28)&&before!==catalog28[key28(name)]?.data){
      calc();dirtyMark28();openNutrition();
     }
    },{once:true});
    openCatalog29(catalogEntries28().find(item=>key28(item.name)===key28(name))||{name});
   }));
  }else if(component?.dataset.pfRef30)line.append(make('small','Заполните КБЖУ в ТТК этого полуфабриката.'));
  body.append(line);
 }
}
attach(head('.nutrition'),'Предложить КБЖУ',openNutrition,'ttkNutritionSuggest205');

const manual=make('section','','screen-only ttk-output205 sets-final203');manual.id='ttkManualOutput205';
const label=make('label','Итоговый вес, г'), v=document.createElement('input');
v.type='number';v.min='0.01';v.step='0.01';v.max='1000000';v.inputMode='decimal';v.setAttribute('aria-label','Итоговый вес блюда, г');
const note=make('small','','ttk-output-note205');
const reset=button('По рецептуре',()=>{window.setReadyOutput205(null);syncWeight()});
label.append(v);manual.append(label,reset,note);
const recipePair=paper.querySelector('.recipe-block')?.closest('.pair');recipePair?.after(manual);
function syncWeight(){
 const visible=type30.value==='dish'&&!setActive();
 manual.hidden=!visible;
 if(!visible)return;
 const y=field('yield').value;
 if(document.activeElement!==v)v.value=autoY.checked?'':y;
 v.placeholder=autoY.checked&&y?'По рецептуре: '+fmt(y):'';
 note.textContent=autoY.checked?'Авторасчёт включён. Можно указать вес вручную.':'Этот вес используется в ТТК, А4 и расчёте КБЖУ.';
 reset.disabled=autoY.checked;
}
v.addEventListener('input',()=>{
 if(!v.value||!v.validity.valid)return;
 window.setReadyOutput205(v.value);
});
v.addEventListener('blur',()=>{v.value=autoY.checked?'':field('yield').value});
let lastAuto='';
function fillNew(){
 if(active||switching28||resetting27||!editor.classList.contains('active')||!field('title').value.trim())return;
 const ctx=context(), group=ctx.names.filter(x=>clean(x)).join('|'), signature=JSON.stringify([draftId28,ctx.category,ctx.type,group]);
 if(!ctx.category||!group||signature===lastAuto)return;
 lastAuto=signature;
 let changed=false;
 for(const section of ['technology','quality','sensory']){
  for(const [k,v] of Object.entries(textOptions(section,ctx)[0][1])){
   const f=field(k);if(f&&!clean(f.value)){f.value=v;autoValues[k]=v;changed=true}
  }
 }
 if(changed){resizeText();dirtyMark28()}
}
const calcBefore=calc;calc=function(...a){const r=calcBefore.apply(this,a);syncWeight();fillNew();return r};
const tabBefore=tab34;tab34=function(...a){const r=tabBefore.apply(this,a);syncWeight();return r};
const titleInput=field('title');titleInput.addEventListener('input',fillNew);
const openBefore=openDoc;openDoc=function(...a){const r=openBefore.apply(this,a);syncWeight();return r};
syncWeight();
})();
