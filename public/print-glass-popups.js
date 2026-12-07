/* Owner workspace only. The original form controls and handlers keep their
   values/validation; Android's white select popup is never opened by our UI. */
const wired=new WeakMap();
let nextModal=0;
const panelNames={summary:'Сводка',catalog:'Товары',custom:'Мои этикетки',staff:'Команда',cloud:'Облако',backup:'Копии'};
const editorNames={ready:'Готовая продукция',prep:'Полуфабрикаты',photo:'Фото товара',guide:'Нормы и хранение'};
const node=(tag,cls,text)=>{
 const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;
};
function control(label,cls,run){
 const b=node('button',cls,label);b.type='button';b.addEventListener('click',run);return b;
}
function sheet(root,{title,kicker='FARUKH PRINT',fallback=null,kind='choice'},fill){
 if(!root?.classList?.contains('pg-root')||typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)return null;
 return new Promise(resolve=>{
  const before=document.activeElement;
  const dialog=node('dialog','pg-sheet');
  dialog.dataset.pgPopup=kind;
  const context=before?.closest?.('dialog[data-pg-editor]')?.dataset.pgEditor;
  if(context)dialog.dataset.pgEditor=context;
  const sectionName=editorNames[context]||panelNames[root.dataset.pgTone];
  const caption=sectionName?sectionName+' / '+(kicker==='FARUKH PRINT'?'Действие':kicker):kicker;
  const titleId='pg-sheet-title-'+(++nextModal);
  const bar=node('header','pg-sheet-head'),wrap=node('div');
  const heading=node('h2','',title);heading.id=titleId;
  wrap.append(node('small','pg-sheet-kicker',caption),heading);
  dialog.setAttribute('aria-labelledby',titleId);
  let value=fallback;
  const finish=(result=fallback)=>{value=result;if(dialog.open)dialog.close();};
  const cross=control('×','pg-sheet-close',()=>finish());cross.setAttribute('aria-label','Закрыть окно');
  bar.append(wrap,cross);dialog.append(bar);
  const part=fill(dialog,finish);root.append(dialog);
  dialog.addEventListener('cancel',e=>{e.preventDefault();finish()});
  dialog.addEventListener('close',()=>{
   dialog.remove();if(before?.isConnected)before.focus({preventScroll:true});resolve(value);
  },{once:true});
  try{dialog.showModal();(part||cross).focus({preventScroll:true});}
  catch{dialog.remove();resolve(fallback);}
 });
}
export function confirmGlass(root,message){
 const text=String(message);
 const danger=/удалить|отключить|заменить|пароль|публикац|опубликовать/i.test(text);
 const modal=sheet(root,{title:'Подтвердить действие',fallback:false,kind:danger?'warning':'confirm'},(dialog,finish)=>{
  dialog.classList.toggle('pg-sheet-warning',danger);dialog.append(node('p','pg-sheet-message',text));
  const choices=node('div','pg-sheet-actions');
  const cancel=control('Отмена','pg-sheet-secondary',()=>finish(false));
  choices.append(cancel,control('Подтвердить','pg-sheet-primary',()=>finish(true)));
  dialog.append(choices);return cancel;
 });
 return modal??Promise.resolve(window.confirm(text));
}
export function promptGlass(root,message,value='',{readonly=false}={}){
 const modal=sheet(root,{title:readonly?'Ссылка для сотрудников':'Название точки',kind:'prompt'},(dialog,finish)=>{
  const title=node('label','pg-sheet-label',String(message)),input=node('input','pg-sheet-input');
  input.type='text';input.value=String(value);input.readOnly=readonly;input.maxLength=readonly?1000:60;
  title.append(input);dialog.append(title);
  const actions=node('div','pg-sheet-actions');
  if(readonly){
   const copy=control('Скопировать','pg-sheet-primary',async()=>{
    try{await navigator.clipboard.writeText(input.value);finish(input.value);}
    catch{input.focus();input.select();}
   });
   actions.append(control('Закрыть','pg-sheet-secondary',()=>finish()),copy);
  }else{
   actions.append(control('Отмена','pg-sheet-secondary',()=>finish()),control('Продолжить','pg-sheet-primary',()=>finish(input.value)));
   input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();finish(input.value);}});
  }
  dialog.append(actions);return input;
 });
 return modal??Promise.resolve(window.prompt(message,value));
}
function optionLabel(select){
 if(select.getAttribute('aria-label'))return select.getAttribute('aria-label');
 const parent=select.labels?.[0]||select.closest('label');
 const caption=[...(parent?.childNodes||[])].filter(x=>x!==select&&!x.classList?.contains('pg-select')).map(x=>x.textContent.trim()).filter(Boolean).join(' ');
 return caption||'Выбрать значение';
}
function bind(root,select){
 if(wired.has(select)||select.multiple||select.size>1||select.hidden)return;
 if(typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)return;
 const label=optionLabel(select);
 const trigger=control('','pg-select',()=>{
  const used=select.selectedIndex;
  const modal=sheet(root,{title:label,kicker:'ВЫБОР ВАРИАНТА'},(dialog,finish)=>{
   const list=node('div','pg-sheet-options');
   const choices=[];
   for(const [index,opt] of Array.from(select.options).entries()){
    const heading=opt.parentElement?.tagName==='OPTGROUP'?opt.parentElement.label:null;
    if(heading&&opt===opt.parentElement.children[0])list.append(node('small','pg-group-title',heading));
    const item=control(opt.label||opt.text,'pg-option',()=>finish(opt));
    item.disabled=opt.disabled||opt.parentElement?.disabled===true;
    item.setAttribute('aria-pressed',String(index===used));
    if(index===used)item.classList.add('is-selected');
    choices.push(item);list.append(item);
   }
   list.addEventListener('keydown',event=>{
    const keys=['ArrowDown','ArrowUp','Home','End'];
    if(!keys.includes(event.key))return;
    const active=choices.filter(el=>!el.disabled),index=active.indexOf(document.activeElement);
    if(!active.length)return;
    event.preventDefault();
    const target=event.key==='Home'?0:event.key==='End'?active.length-1:event.key==='ArrowDown'?(index+1)%active.length:(index+active.length-1)%active.length;
    active[target].focus();
   });
   dialog.append(list);
   const foot=node('div','pg-sheet-actions pg-sheet-one');
   const cancel=control('Готово','pg-sheet-secondary',()=>finish());foot.append(cancel);dialog.append(foot);
   return choices[used]?.disabled?choices.find(c=>!c.disabled)||cancel:choices[used]||cancel;
  });
  void modal?.then(opt=>{
   if(!opt||!select.isConnected||select.disabled||(opt.disabled||opt.parentElement?.disabled===true)||!Array.from(select.options).includes(opt)||select.options[select.selectedIndex]===opt)return;
   select.selectedIndex=Array.from(select.options).indexOf(opt);refresh();
   select.dispatchEvent(new Event('input',{bubbles:true}));
   select.dispatchEvent(new Event('change',{bubbles:true}));
  });
 });
 const value=node('span','pg-select-value'),chevron=node('span','pg-select-arrow','⌄');
 chevron.setAttribute('aria-hidden','true');trigger.append(value,chevron);trigger.setAttribute('aria-haspopup','dialog');
 function refresh(){
  const labelText=select.options[select.selectedIndex]?.label||select.options[select.selectedIndex]?.text||'Выбрать';
  if(value.textContent!==labelText)value.textContent=labelText;
  const desc=label+': '+labelText;
  if(trigger.getAttribute('aria-label')!==desc)trigger.setAttribute('aria-label',desc);
  if(trigger.disabled!==select.disabled)trigger.disabled=select.disabled;
 }
 wired.set(select,refresh);select.classList.add('pg-select-source');select.tabIndex=-1;select.setAttribute('aria-hidden','true');
 select.insertAdjacentElement('afterend',trigger);
 // Original programmatic focus (such as missing upload category) must focus
 // the visible trigger; setters still call the browser's native machinery.
 select.focus=(options)=>trigger.focus(options);
 for(const key of ['value','selectedIndex']){
  const d=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,key);
  if(d?.set&&d?.get)Object.defineProperty(select,key,{configurable:true,get(){return d.get.call(this)},set(v){d.set.call(this,v);refresh();}});
 }
 select.addEventListener('change',refresh);
 select.addEventListener('invalid',event=>{
  event.preventDefault();trigger.setAttribute('aria-invalid','true');trigger.focus();
 });
 select.addEventListener('change',()=>trigger.removeAttribute('aria-invalid'));
 refresh();
}
const months=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
function dateParts(v){
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');
 return match?match.slice(1).map(Number):null;
}
function bindDate(root,input){
 if(wired.has(input)||typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)return;
 const label=input.getAttribute('aria-label')||'Выбрать дату';
 const display=node('span','pg-select-value');
 const trigger=control('','pg-select pg-date',()=>{
  const old=input.value;
  const current=new Date();
  const selected=dateParts(old)||[current.getFullYear(),current.getMonth()+1,current.getDate()];
  let [year,month]=selected;month--;
  const modal=sheet(root,{title:label,kicker:'КАЛЕНДАРЬ',kind:'calendar'},(dialog,finish)=>{
   const calendar=node('div','pg-calendar'),head=node('div','pg-calendar-head'),caption=node('strong');
   caption.setAttribute('aria-live','polite');
   const shift=n=>{let cursor=new Date(Date.UTC(year,month+n,1));year=cursor.getUTCFullYear();month=cursor.getUTCMonth();draw();};
   const prev=control('‹','pg-calendar-nav',()=>shift(-1)),next=control('›','pg-calendar-nav',()=>shift(1));
   prev.setAttribute('aria-label','Предыдущий месяц');next.setAttribute('aria-label','Следующий месяц');
   head.append(prev,caption,next);
   const rows=node('div','pg-calendar-grid');
   calendar.append(head,rows);dialog.append(calendar);
   const iso=(yy,mm,dd)=>[String(yy).padStart(4,'0'),String(mm).padStart(2,'0'),String(dd).padStart(2,'0')].join('-');
   const valid=d=>(!input.min||d>=input.min)&&(!input.max||d<=input.max);
   const today=iso(current.getFullYear(),current.getMonth()+1,current.getDate());
   function draw(){
    caption.textContent=months[month]+' '+year;
    rows.replaceChildren(...['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(x=>node('small','',x)));
    const offset=(new Date(Date.UTC(year,month,1)).getUTCDay()+6)%7;
    for(let k=0;k<offset;k++)rows.append(node('span'));
    const last=new Date(Date.UTC(year,month+1,0)).getUTCDate();
    for(let day=1;day<=last;day++){
     const value=iso(year,month+1,day);
     const b=control(String(day),'pg-day',()=>finish(value));
     b.disabled=!valid(value);b.setAttribute('aria-pressed',String(value===old));
     if(value===today)b.setAttribute('aria-current','date');
     rows.append(b);
    }
   }
   const actions=node('div','pg-sheet-actions');
   const clear=control('Очистить','pg-sheet-secondary',()=>finish(''));
   const goToday=control('Сегодня','pg-sheet-primary',()=>finish(today));goToday.disabled=!valid(today);
   actions.append(clear,goToday);dialog.append(actions);draw();return prev;
  });
  void modal?.then(result=>{
   if(result===null||typeof result!=='string'||input.disabled||!input.isConnected||input.value===result)return;
   input.value=result;refresh();input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));
  });
 });
 trigger.append(display,node('span','pg-select-arrow','⌄'));trigger.setAttribute('aria-haspopup','dialog');
 function refresh(){
  const p=dateParts(input.value),value=p?[p[2],p[1],p[0]].map(v=>String(v).padStart(2,'0')).join('.'):'Выбрать дату';
  if(display.textContent!==value)display.textContent=value;
  const desc=label+': '+value;if(trigger.getAttribute('aria-label')!==desc)trigger.setAttribute('aria-label',desc);
  if(trigger.disabled!==input.disabled)trigger.disabled=input.disabled;
 }
 input.classList.add('pg-select-source');input.tabIndex=-1;input.setAttribute('aria-hidden','true');
 input.insertAdjacentElement('afterend',trigger);input.focus=opts=>trigger.focus(opts);
 const d=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
 if(d?.get&&d?.set)Object.defineProperty(input,'value',{configurable:true,get(){return d.get.call(this)},set(v){d.set.call(this,v);refresh();}});
 wired.set(input,refresh);refresh();
}
function bindSuggestions(root,input){
 if(wired.has(input)||typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)return;
 const list=input.list;if(!list)return;
 const caption=input.closest('label')?.querySelector('span')?.textContent||'Подсказки';
 input.removeAttribute('list');input.classList.add('pg-has-suggestions');
 const trigger=control('Варианты','pg-suggestions',()=>{
  const modal=sheet(root,{title:caption,kicker:'ПОДСКАЗКИ'},(dialog,finish)=>{
   const choices=node('div','pg-sheet-options');
   for(const o of Array.from(list.options).filter(o=>!o.disabled&&o.value)){
    const option=control(o.label||o.value,'pg-option',()=>finish(o.value));choices.append(option);
   }
   dialog.append(choices);return choices.firstChild;
  });
  void modal?.then(value=>{
   if(!value||input.disabled||!input.isConnected)return;
   input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));input.focus();
  });
 });
 trigger.setAttribute('aria-label','Варианты: '+caption);trigger.setAttribute('aria-haspopup','dialog');
 input.insertAdjacentElement('afterend',trigger);
 const refresh=()=>{if(trigger.disabled!==input.disabled)trigger.disabled=input.disabled;};
 wired.set(input,refresh);refresh();
}
export function installGlassPickers(root){
 let queued=false;
 const scan=()=>{
  queued=false;
  for(const el of root.querySelectorAll('select,input[type=date],input[list],input.pg-select-source,input.pg-has-suggestions')){
   if(el.tagName==='SELECT')bind(root,el);else if(el.type==='date')bindDate(root,el);else if(el.hasAttribute('list'))bindSuggestions(root,el);
   wired.get(el)?.();
  }
 };
 scan();
 new MutationObserver(records=>{
  if(!queued&&records.some(m=>{
   if(m.type==='attributes')return m.target.matches('select,option,optgroup,input[type=date],input.pg-has-suggestions');
   if(m.target.closest?.('select'))return true;
   return [...m.addedNodes].some(n=>n.nodeType===1&&(n.matches('select,input[type=date],input[list]')||n.querySelector('select,input[type=date],input[list]')));
  })){queued=true;queueMicrotask(scan);}
 }).observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled','selected','label','value','hidden']});
}
