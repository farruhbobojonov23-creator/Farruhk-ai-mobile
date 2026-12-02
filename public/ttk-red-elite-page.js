import {recipeAllergenMatrix,validAllergenOverrides} from './ttk-allergens.js?v=2';
import {redFieldId,storageTerms} from './ttk-red-elite-fields.js';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const fmt=v=>v==null||v===''||!Number.isFinite(Number(v))?'':Number(v).toLocaleString('ru-RU',{maximumFractionDigits:2});
export function mountRedElitePage(editor){
 const get=id=>editor.querySelector('#'+id),emit=(n,type='input')=>n.dispatchEvent(new Event(type,{bubbles:true}));
 const page=el('div','ttk-live-page red-elite-page');page.id='ttk-live-page';page.dataset.ttkLayout='teal-matrix';
 const links=[];let timer=null,ingredientSource=[],expandedAllergens=false;
 function proxy(id,label,area=true){
  const source=get(id);if(!source)throw Error('RED ELITE: отсутствует поле '+id);
  const input=el(source.tagName==='SELECT'?'select':area?'textarea':'input','re-input');
  input.setAttribute('aria-label',label);input.dataset.source=id;
  if(input.tagName==='INPUT'){input.type=source.type||'text';if(input.type==='number'){input.step='any';input.min='0'}}
  if(input.tagName==='TEXTAREA'){input.rows=1;input.maxLength=source.maxLength>0?source.maxLength:10000}
  function push(){source.value=input.value;emit(source,input.tagName==='SELECT'?'change':'input');schedule()}
  input.addEventListener(input.tagName==='SELECT'?'change':'input',push);
  if(input.tagName!=='SELECT')input.addEventListener('change',()=>{source.value=input.value;emit(source,'change');schedule()});
  links.push({source,input});return input;
 }
 const extra=(key,label)=>proxy(redFieldId(key),label);
 const table=(heads,widths)=>{
  const t=el('table','re-table'),cols=el('colgroup');
  widths.forEach(w=>{const c=el('col');c.style.width=w+'%';cols.append(c)});t.append(cols);
  if(heads.length){const h=el('thead'),r=el('tr');heads.forEach(x=>r.append(el('th','',x)));h.append(r);t.append(h)}
  const body=el('tbody');t.append(body);return {t,body};
 };
 function row(body,...cells){const tr=el('tr');for(const item of cells){const td=el('td');if(item instanceof Node)td.append(item);else td.textContent=String(item??'');tr.append(td)}body.append(tr);return tr}
 function block(n,title,heads,widths){
  const section=el('section','re-section');section.dataset.reSection=n;
  const head=el('h3','re-heading');head.append(el('b','',String(n)),el('span','',title));
  const {t,body}=table(heads,widths);section.append(head,t);return {section,body,t};
 }
 const mast=el('header','re-mast');
 const logo=el('div','re-logo');logo.innerHTML='<svg viewBox="0 0 42 42" aria-hidden="true"><path fill="white" d="M2 12 21 3 40 12 21 21ZM2 28 21 19 40 28 21 37Z"/></svg><div><strong>FARRUH AI</strong><small>КУЛИНАРНЫЕ СТАНДАРТЫ</small></div>';
 mast.append(logo,el('strong','re-mast-title','ТЕХНИКО-ТЕХНОЛОГИЧЕСКАЯ КАРТА (ТТК)'),el('i','re-stripes'));
 const meta=el('div','re-meta');
 const left=el('div','re-meta-left'),line=el('div','re-meta-line');
 function labeled(label,control){const l=el('label','re-labeled');l.append(el('b','',label),control);return l}
 line.append(labeled('№ ТТК:',proxy('card-number','Номер карты',false)),labeled('Дата разработки:',proxy('card-date','Дата разработки',false)));
 left.append(line,labeled('Наименование блюда:',proxy('recipe-name','Наименование блюда',false)),labeled('Предприятие:',proxy('recipe-project','Предприятие',false)));
 const approval=el('div','re-approval');approval.append(el('b','','УТВЕРЖДАЮ'),labeled('Должность / Ф.И.О.',proxy('card-approver','Утверждаю',false)),el('span','re-sign-line','Подпись / дата __________________'));
 meta.append(left,approval);
 const scope=block(1,'ОБЛАСТЬ ПРИМЕНЕНИЯ',['Параметр','Сведения'],[48,52]);
 const enterprise=el('span','re-derived');row(scope.body,'Предприятие',enterprise);row(scope.body,'Подразделение',extra('subdivision','Подразделение'));row(scope.body,'Область реализации',proxy('card-scope','Область реализации'));
 const raw=block(2,'ТРЕБОВАНИЯ К КАЧЕСТВУ СЫРЬЯ',['Показатель','Требование'],[48,52]);
 row(raw.body,'ГОСТ / ТУ / ТР ТС',extra('rawStandards','ГОСТ / ТУ / ТР ТС'));row(raw.body,'Документы качества',extra('rawDocuments','Документы качества'));row(raw.body,'Условия приёмки',proxy('card-raw','Условия приёмки'));
 const upper=el('div','re-upper');upper.append(scope.section,raw.section);
 const formula=block(3,'РЕЦЕПТУРА',['№','Наименование сырья','Брутто, г','Нетто, г'],[9,51,20,20]);formula.t.classList.add('re-formula-table');
 const yieldRow=el('tfoot'),yieldTr=el('tr'),yieldLabel=el('th','','Выход готового блюда (нетто), г');yieldLabel.colSpan=3;const yieldCell=el('td');yieldCell.append(proxy('card-yield','Выход блюда, г',false));yieldTr.append(yieldLabel,yieldCell);yieldRow.append(yieldTr);formula.t.append(yieldRow);
 const tech=block(4,'ТЕХНОЛОГИЧЕСКИЙ ПРОЦЕСС',['Этап','Операция','Режим'],[16,57,27]);
 ['card-prep','technology','card-serving',redFieldId('processStep4'),redFieldId('processStep5'),redFieldId('processStep6')].forEach((id,i)=>row(tech.body,i+1,proxy(id,'Операция '+(i+1)),extra('processRegime'+(i+1),'Режим '+(i+1))));
 const storage=block(5,'ОФОРМЛЕНИЕ, ПОДАЧА, РЕАЛИЗАЦИЯ И ХРАНЕНИЕ',['Параметр','Требование'],[49,51]);
 const temp=el('span','re-derived'),expiry=el('span','re-derived');
 row(storage.body,'Оформление и подача','См. раздел 4');row(storage.body,'Реализация',proxy('card-storage','Реализация и хранение'));row(storage.body,'Температура хранения',temp);row(storage.body,'Срок годности',expiry);row(storage.body,'Транспортирование',extra('transport','Транспортирование'));
 const middle=el('div','re-middle'),right=el('div','re-right');right.append(tech.section,storage.section);middle.append(formula.section,right);
 const quality=block(6,'ПОКАЗАТЕЛИ КАЧЕСТВА И БЕЗОПАСНОСТИ',['Показатель','Характеристика'],[47,53]);
 for(const [label,id] of [['Внешний вид','card-appearance'],['Консистенция',redFieldId('consistency')],['Цвет',redFieldId('color')],['Вкус','card-taste'],['Запах',redFieldId('smell')],['Микробиология',redFieldId('microbiology')],['Иные показатели','card-safety']])row(quality.body,label,proxy(id,label));
 const nutrition=block(7,'ПИЩЕВАЯ ЦЕННОСТЬ',['Показатель','На 100 г','На порцию'],[46,27,27]);
 const perPortion=[],kj=el('span','re-derived'),kjPer=el('span','re-derived');
 for(const [label,key] of [['Энергия, ккал','kcal'],['Энергия, кДж','kj'],['Белки, г','protein'],['Жиры, г','fat'],['Углеводы, г','carbs']]){
  const p=key==='kj'?kjPer:el('span','re-derived');if(key!=='kj')perPortion.push([key,p]);
  row(nutrition.body,label,key==='kj'?kj:proxy('card-'+key,label,false),p);
 }
 const allergens=block(8,'АЛЛЕРГЕНЫ',['Аллерген','Наличие'],[58,42]);
 const triple=el('div','re-triple');triple.append(quality.section,nutrition.section,allergens.section);
 const equipment=block(9,'ОБОРУДОВАНИЕ И КОНТРОЛЬ',['Оборудование / инвентарь','Контрольный параметр / допустимое значение'],[46,54]);
 for(const suffix of ['', '2','3'])row(equipment.body,extra('equipment'+suffix,'Оборудование'),extra('controlParameters'+suffix,'Контрольный параметр'));
 const footer=el('footer','re-footer');footer.append(labeled('Разработал:',proxy('card-chef','Разработал',false)),el('span','','Подпись: __________'),el('span','','Дата: __________'),el('b','','FARRUH AI'));
 page.append(mast,meta,upper,middle,triple,equipment.section,footer);
 const shell=el('div','ttk-live-shell');const actions=el('div','ttk-live-actions');
 const save=el('button','ttk-live-save','✓ Сохранить ТТК'),download=el('button','ttk-live-download','↓ Сохранить и скачать PDF');
 save.type=download.type='button';save.addEventListener('click',()=>editor.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true})));download.addEventListener('click',()=>get('sheet-download').click());actions.append(save,download);
 const editControls=el('div','re-edit-controls');
 editControls.append(labeled('Категория',proxy('recipe-category','Категория',false)),labeled('Количество',proxy('card-pieces','Количество',false)),labeled('Статус',proxy('recipe-status','Статус',false)));
 const auto=el('label','re-auto'),autoInput=el('input');autoInput.type='checkbox';auto.append(autoInput,el('span','','КБЖУ автоматически'));autoInput.addEventListener('change',()=>{get('nutrition-auto').checked=autoInput.checked;emit(get('nutrition-auto'),'change');schedule()});editControls.append(auto);
 const add=el('button','re-add','＋ Ингредиент');add.type='button';add.addEventListener('click',()=>addIngredient());editControls.append(add);
 const allergenToggle=el('button','re-add','Уточнить аллергены');allergenToggle.type='button';allergenToggle.addEventListener('click',()=>{expandedAllergens=!expandedAllergens;if(expandedAllergens&&editor.querySelector('.ttk-onepage-zoom')?.getAttribute('aria-pressed')!=='true')editor.querySelector('.ttk-onepage-zoom')?.click();allergenToggle.textContent=expandedAllergens?'✓ Свернуть аллергены':'Уточнить аллергены';refreshComputed()});editControls.append(allergenToggle);
 shell.append(actions,editControls,page);
 function addIngredient(){get('addingredient').click();renderIngredients();refreshComputed();formula.body.querySelector('tr[data-index="'+(ingredientSource.length-1)+'"] input')?.focus()}
 function ingredientInput(source,key,label){
  const canonical=source.querySelector('[data-key="'+key+'"]');const input=el('input','re-input re-ingredient-input');input.type=key==='name'?'text':'number';input.step='any';input.min='0';input.value=canonical?.value||'';input.setAttribute('aria-label',label);input.dataset.ingredientKey=key;
  if(key==='name')input.setAttribute('list','ttk-known-ingredients');
  input.addEventListener('input',()=>{
   if(key==='grossGrams'){
    const n=source.querySelector('[data-key="grams"]'),loss=source.querySelector('[data-key="lossPercent"]');
    const gross=Number(input.value),net=Number(n.value);
    if(gross>0&&net>0&&gross>=net){loss.value=String(Math.min(99.99,(1-net/gross)*100));emit(loss)}
    else if(gross>0&&!net){n.value=String(gross);loss.value='0';emit(n)}
    else if(gross>0&&gross<net){input.setCustomValidity('Брутто не может быть меньше нетто');return}
    input.setCustomValidity('');
   }else{canonical.value=input.value;emit(canonical)}
   schedule();
  });
  input.addEventListener('blur',()=>{input.setCustomValidity('');refreshComputed()});
  return input;
 }
 function renderIngredients(){
  ingredientSource=[...get('ingredients').querySelectorAll('.ingredient')];formula.body.replaceChildren();
  const count=Math.max(12,ingredientSource.length);
  for(let i=0;i<count;i++){
   const source=ingredientSource[i];
   if(!source){const b=el('button','re-empty-row','');b.type='button';b.setAttribute('aria-label','Добавить ингредиент');b.addEventListener('click',addIngredient);row(formula.body,i+1,b,'','');continue}
   const name=ingredientInput(source,'name','Ингредиент '+(i+1)),gross=ingredientInput(source,'grossGrams','Брутто, г'),net=ingredientInput(source,'grams','Нетто, г');
   const wrap=el('div','re-ingredient-name');const remove=el('button','re-remove','×');remove.type='button';remove.setAttribute('aria-label','Удалить ингредиент '+(i+1));remove.addEventListener('click',()=>{source.querySelector('button')?.click();renderIngredients();refreshComputed()});wrap.append(name,remove);
   const tr=row(formula.body,i+1,wrap,gross,net);tr.dataset.index=i;
  }
 }
 function refreshComputed(){
  const active=document.activeElement;
  for(const {source,input} of links){if(input===active)continue;if(source.tagName==='SELECT'){
   const options=[...source.options];if(options.map(o=>o.value+'|'+o.text).join('~')!==[...input.options].map(o=>o.value+'|'+o.text).join('~'))input.replaceChildren(...options.map(o=>new Option(o.text,o.value)))
   }input.value=source.value;input.readOnly=!!source.readOnly}
  const project=get('recipe-project');enterprise.textContent=project?.value?project.selectedOptions[0]?.textContent||'':'';
  const terms=storageTerms(get('card-storage').value);temp.textContent=terms.temperature||'Уточнить';expiry.textContent=terms.expiry||'Подтвердить';
  const factor=Number(get('card-yield').value)/100;
  for(const [key,p] of perPortion){const v=get('card-'+key).value;p.textContent=v!==''&&factor>0?fmt(Number(v)*factor):''}
  const kcal=get('card-kcal').value;kj.textContent=kcal===''?'':fmt(Number(kcal)*4.184);kjPer.textContent=kcal!==''&&factor>0?fmt(Number(kcal)*4.184*factor):'';
  autoInput.checked=get('nutrition-auto').checked;
  const sources=[...get('ingredients').querySelectorAll('.ingredient')];if(sources.length!==ingredientSource.length||sources.some((s,i)=>s!==ingredientSource[i]))renderIngredients();
  for(const [i,source] of ingredientSource.entries())for(const input of formula.body.querySelectorAll('tr[data-index="'+i+'"] [data-ingredient-key]'))if(input!==active)input.value=source.querySelector('[data-key="'+input.dataset.ingredientKey+'"]').value;
  let overrides={};try{overrides=JSON.parse(editor.dataset.allergenOverrides||'{}')}catch{}
  const matrix=recipeAllergenMatrix({allergenOverrides:overrides,ingredients:ingredientSource.map(r=>({name:r.querySelector('[data-key="name"]').value}))});
  if(!allergens.body.contains(active)){
   allergens.body.replaceChildren();
   if(expandedAllergens){
    for(const g of matrix.groups){const cb=el('input','');cb.type='checkbox';cb.checked=g.checked;cb.setAttribute('aria-label',g.name);cb.addEventListener('change',()=>{let o={};try{o=validAllergenOverrides(JSON.parse(editor.dataset.allergenOverrides||'{}'))}catch{}o[g.id]=cb.checked;editor.dataset.allergenOverrides=JSON.stringify(o);emit(editor)});row(allergens.body,g.name,cb)}
   }else{
    const found=matrix.groups.filter(g=>g.checked||g.possible||g.manual);
    for(const g of found)row(allergens.body,g.name,g.checked?(g.confirmed?'Маркировка':'По составу'):g.possible?'Уточнить':'Отметка: нет');
    if(!found.length)row(allergens.body,'Не выявлены','Сверить состав');
    row(allergens.body,'Остальные','Не подтверждено');while(allergens.body.rows.length<6)row(allergens.body,'','');
   }
  }
 }
 function schedule(){clearTimeout(timer);timer=setTimeout(refreshComputed,280)}
 editor.addEventListener('input',schedule);editor.addEventListener('change',schedule);
 function refresh(){renderIngredients();refreshComputed();schedule()}
 refresh();return {page,shell,refresh,refreshComputed,setLayout:refresh};
}
