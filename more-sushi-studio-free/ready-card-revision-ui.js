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
 const rollButton=el('button','Пересчитать выход роллов');rollButton.className='secondary';rollButton.type='button';row.append(rollButton);
 let rollTools;
 import('./ready-card-revision.mjs?v=161').then(m=>{rollTools=m;if($('editor').classList.contains('active'))calc()}).catch(()=>{});
 const previousMass=updateMass27;
 updateMass27=function(){
   if(!rollTools||resetting27||!autoY.checked)return previousMass();
   const rows=[...$('rows').rows].map(r=>{const i=r.querySelectorAll('input');return {name:i[0].value,net:i[2].value}});
   if(!rollTools.usesRollYield($('docType30')?.value,field('category')?.value,rows))return previousMass();
   const result=rollTools.rollYield(rows);
   field('yield').value=result??'';
   estimated27=true;
   $('yieldHint').textContent=result===null?'Введите нетто всех ингредиентов':'Расчётный выход: без нори и минус 10 г обрезков';
 };
 rollButton.onclick=async()=>{
   rollButton.disabled=true;
   try{
    if(docsReadError65||$('editor').classList.contains('active'))throw Error('Сохраните открытый документ и вернитесь в «Мои ТТК».');
    const m=rollTools||await import('./ready-card-revision.mjs?v=161');
    const original=docs,result=m.planRollYieldRevision(original);
    if(result.skipped.length)throw Error('Не заполнен вес в картах: '+result.skipped.join(', ')+'. Изменения не сохранены.');
    if(!result.total){status.textContent='✓ Правило уже применено. Проверено карт: '+result.scoped;return}
    if(!confirm('Пересчитать '+result.total+' из '+result.scoped+' карт роллов? Вес нори не входит в выход, норма обрезков — 10 г. Состав и полуфабрикаты не меняются. Выход будет расчётным.'))return;
    if(docs!==original)throw Error('База изменилась во время проверки. Повторите пересчёт.');
    writeDocs65(result.docs);docs=result.docs;
    render();dashboard32();status.textContent='✓ Пересчитано: '+result.total+'; проверено всего: '+result.scoped;
   }catch(error){status.textContent=error.message||'Не удалось пересчитать выход.'}
   finally{rollButton.disabled=false}
 };
 const prevGet=get;get=function(...args){const d=prevGet.apply(this,args);if(docs.find(x=>x.id===d.id)?.readyProcedureRevision===1)d.readyProcedureRevision=1;return d;};
 button.onclick=()=>select.click();
 select.onchange=async()=>{
  const file=select.files[0];select.value='';if(!file)return;
  button.disabled=true;
  try{
   if(docsReadError65||file.size>3000000)throw Error('Файл не подходит для этой базы.');
   const patch=JSON.parse(await file.text());
   const {planReadyCardRevision}=await import('./ready-card-revision.mjs?v=161');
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
