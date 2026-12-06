/* Owner elects a local change-set; controls never fetch or transmit its contents separately. */
(()=>{
 'use strict';
 const settings=$('settingsDialog32');
 if(!settings)return;
 const el=(tag,label)=>{const n=document.createElement(tag);if(label)n.textContent=label;return n};
 const row=el('div');row.className='row';
 const button=el('button','Импорт правок готовых ТТК');button.className='secondary';button.type='button';
 const select=el('input');select.hidden=true;select.type='file';select.accept='.json,application/json';
 const status=el('small');status.setAttribute('role','status');
 row.append(button,select,status);
 const base=settings.querySelector('.settings-section76:has(button[id="showTemplates33"])');
 if(base)base.append(row);else settings.append(row);
 const yieldButton=el('button','Пересчитать выход готовых блюд');yieldButton.className='secondary';yieldButton.type='button';row.append(yieldButton);
 const toolsPromise=import('./ready-card-revision.mjs?v=175');
 let yieldTools;
 toolsPromise.then(m=>{yieldTools=m;calc()}).catch(()=>{});
 const previousMass=updateMass27;
 updateMass27=function(){
   if(resetting27)return;
   const dish=$('docType30')?.value==='dish';
   const output=field('yield');
   output.readOnly=dish||multi30();
   autoY.closest('label').hidden=dish;
   lossY.closest('label').hidden=dish;
   $('useNet').hidden=dish;
   if(!dish)return previousMass();
   autoY.checked=true;lossY.value='0';estimated27=true;
   const rows=[...$('rows').rows].map(r=>{const i=r.querySelectorAll('input');return {name:i[0].value,gross:i[1].value,net:i[2].value}});
   const result=yieldTools?.readyYield(rows)??null;
   output.value=result??'';
   $('yieldHint').textContent=!yieldTools?'Загружается формула выхода':result===null?'Укажите нетто ингредиентов. Выход должен быть больше 0 г.':'Расчётный выход: нетто без нори, минус 10 г, до целого грамма';
 };
 yieldButton.onclick=async()=>{
   yieldButton.disabled=true;
   try{
    if(docsReadError65||$('editor').classList.contains('active'))throw Error('Сохраните открытую ТТК и вернитесь в «Мои ТТК».');
    const m=yieldTools||await toolsPromise;
    const original=docs,result=m.planReadyYieldRevision(original);
    const skipped=result.skipped.length?' Не пересчитаны (проверьте нетто): '+result.skipped.join(', ')+'.':'';
    if(!result.total){status.textContent='Проверено готовых ТТК: '+result.scoped+'. Правки не нужны.'+skipped;return}
    if(!confirm('Пересчитать '+result.total+' из '+result.scoped+' ТТК готовых блюд? Нетто без нори, минус 10 г, округление до целого грамма. Рецептуры и полуфабрикаты не меняются.'))return;
    if(docs!==original)throw Error('База изменилась во время проверки. Повторите пересчёт.');
    writeDocs65(result.docs);docs=result.docs;
    render();dashboard32();status.textContent='✓ Пересчитано: '+result.total+'; проверено всего: '+result.scoped+'.'+skipped;
   }catch(error){status.textContent=error.message||'Не удалось пересчитать выход.'}
   finally{yieldButton.disabled=false}
 };
 const prevOpen=openDoc;openDoc=function(d,...args){
   const normalized=yieldTools?.planReadyYieldRevision([d]).docs[0]||d;
   return prevOpen.call(this,normalized,...args);
 };
 const prevGet=get;get=function(...args){
   const d=prevGet.apply(this,args),saved=docs.find(x=>x.id===d.id);
   if(saved?.readyProcedureRevision===1)d.readyProcedureRevision=1;
   if(d.docType30!=='pf'){
    const previous=saved?.previousReadyYield??(saved&&saved.autoYield27!==true?saved.fields.yield:'');
    if(previous)d.previousReadyYield=previous;
   }
   return d;
 };
 button.onclick=()=>select.click();
 select.onchange=async()=>{
  const file=select.files[0];select.value='';if(!file)return;
  button.disabled=true;
  try{
   if(docsReadError65||file.size>3000000)throw Error('Файл не подходит для этой базы.');
   const patch=JSON.parse(await file.text());
   const {planReadyCardRevision}=await toolsPromise;
   if($('editor').classList.contains('active'))throw Error('Сначала сохраните открытый документ и вернитесь в «Мои ТТК».');
   const result=planReadyCardRevision(docs,patch);
   if(!result.total){status.textContent='Эти правки уже применены.';return;}
   if(!confirm('Применить правки готовых ТТК: '+result.total+'? Рецептуры, КБЖУ, подписи и полуфабрикаты не изменятся.'))return;
   writeDocs65(result.docs);docs=result.docs;
   render();dashboard32();status.textContent='✓ Обновлено готовых ТТК: '+result.total;
  }catch(error){status.textContent=error.message||'Не удалось импортировать правки.'}
  finally{button.disabled=false;}
 };
})();
