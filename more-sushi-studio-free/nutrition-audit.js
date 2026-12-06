/* Applies an audited data patch to named raw products and existing TTKs. */
(()=>{
 const panel=document.createElement('div');panel.className='row';
 function button(text){const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=text;return b}
 const pick=button('Импорт сверки КБЖУ и аллергенов'),apply=button('Применить сверку');
 pick.id='nutritionAuditPick';apply.id='nutritionAuditApply';apply.style.display='none';
 const upload=document.createElement('input');upload.type='file';upload.accept='.json,application/json';upload.hidden=true;
 const status=document.createElement('small');status.id='nutritionAuditStatus';status.setAttribute('role','status');
 panel.append(pick,upload,apply,status);settings32.append(panel);
 const copy=x=>JSON.parse(JSON.stringify(x)), same=(a,b)=>hash31(a)===hash31(b), areas=['yield','kcal','p','f','c','traces','quality'];
 const rawFields=new Set(['kcal','p','f','c','source','allergens','verified','allergyReviewed','offAllergyEvidence84']);
 const signatures=d=>({rows:d.rows,fields:Object.fromEntries(areas.map(k=>[k,d.fields[k]??''])),allergens:d.allergens||[],nutritionPreliminary86:d.nutritionPreliminary86??null,allergyReviewed28:!!d.allergyReviewed28});
 function plan(payload){
  if(payload?.format!=='mss-nutrition-audit-v1'||!Array.isArray(payload.raw)||!Array.isArray(payload.docs)||payload.raw.length>250||payload.docs.length>250)throw Error('Неверный формат сверки');
  const nextRaw=copy(catalog28),nextDocs=copy(docs), known=new Set(allergyNames),changedRaw=new Set(),changedDocs=new Set(), ids=new Set();
  const checks=d=>{if(!Array.isArray(d)||d.some(x=>!known.has(x)))throw Error('Неизвестная отметка аллергена')};
  const nutrients=(d)=>{for(const k of ['kcal','p','f','c'])if(k in d&&d[k]!==''&&(!Number.isFinite(Number(d[k]))||Number(d[k])<0||Number(d[k])>(k==='kcal'?950:100)))throw Error('КБЖУ вне диапазона')};
  for(const e of payload.raw){
   const key=key28(e.name),r=nextRaw[key];if(!r||changedRaw.has(key)||!same(e.before,r.data))throw Error('Сырьё изменилось: '+e.name);
   if(!e.after||Object.keys(e.after).some(x=>!rawFields.has(x)))throw Error('Неверные поля сырья');
   if('allergens' in e.after)checks(e.after.allergens);nutrients(e.after);
   r.data={...r.data,...e.after};if(e.after.offAllergyEvidence84===null)delete r.data.offAllergyEvidence84;
   changedRaw.add(key);
  }
  for(const e of payload.docs){
   const d=nextDocs.find(x=>x.id===e.id&&x.fields.code===e.code);
   if(!d||ids.has(d.id)||!same(e.before,signatures(d)))throw Error('Карта изменилась: '+e.code);
   ids.add(d.id);
   if(e.fields){if(Object.keys(e.fields).some(k=>!areas.includes(k)||k==='yield'))throw Error('Недопустимое поле ТТК');nutrients(e.fields);Object.assign(d.fields,e.fields)}
   if(e.allergens){checks(e.allergens);d.allergens=e.allergens;d.allergyReviewed28=false}
   if(e.preliminary===true){d.nutritionPreliminary86=true;if(d.meta30)d.meta30.verified=false}
   if(e.addOil===true){
    const product='Масло рафинированное для фритюра';
    if(typeOf30(d)!=='dish'||d.fields.category!=='Темпура'||d.rows.some(r=>key28(r.name)===key28(product))||!nextRaw[key28(product)])throw Error('Проверьте фритюр: '+e.code);
    d.rows.push({name:product,gross:'',net:'',sourceData:copy(nextRaw[key28(product)].data)});d.nutritionPreliminary86=true;
   }
   changedDocs.add(d.id);
  }
  // Update the same named raw products, then refresh existing PФ references upstream-first.
  const byId=new Map(nextDocs.map(d=>[d.id,d])),visited=new Set(),stack=new Set();
  function refresh(d){
   if(visited.has(d.id))return;if(stack.has(d.id))throw Error('Цикл ссылок: '+d.fields.code);stack.add(d.id);
   for(const row of d.rows){
    if(row.pfRef30){
     const upstream=byId.get(row.pfRef30.split('/')[0]);if(!upstream)throw Error('Нет ПФ: '+row.name);
     refresh(upstream);
     const p=cardOutputs30(upstream).find(x=>x.ref===row.pfRef30);if(!p)throw Error('Нет выхода ПФ: '+row.name);
     const stamp=stamp31(row.pfRef30,nextDocs);
     if(stamp!==row.pfStamp31||!same(row.sourceData||{},p.data)){
      row.pfStamp31=stamp;row.pfName30=p.name;row.sourceData=copy(p.data);changedDocs.add(d.id);
     }
    }else if(changedRaw.has(key28(row.name))&&!same(row.sourceData||{},nextRaw[key28(row.name)].data)){
     row.sourceData=copy(nextRaw[key28(row.name)].data);changedDocs.add(d.id);
    }
   }
   stack.delete(d.id);visited.add(d.id);
  }
  nextDocs.forEach(refresh);
  if(nextDocs.some(d=>linkIssues31(d,nextDocs).length))throw Error('Остались неактуальные связи');
  return {nextRaw,nextDocs,raw:changedRaw.size,docs:changedDocs.size};
 }
 let staged=null;
 pick.onclick=()=>upload.click();
 upload.onchange=async()=>{
  const f=upload.files?.[0];upload.value='';if(!f)return;
  staged=null;apply.style.display='none';
  try{
   if(f.size>4*1024*1024)throw Error('Файл больше 4 МБ');
   const p=JSON.parse(await f.text()),r=plan(p);staged=p;apply.style.display='';
   status.textContent='К применению: сырьё '+r.raw+', карты '+r.docs+'. Массы и сроки хранения сохраняются.';
  }catch(e){status.textContent='Не применено: '+e.message}
 };
 apply.onclick=()=>{
  if(!staged||apply.disabled)return;apply.disabled=pick.disabled=true;
  try{
   if(typeof dirty28!=='undefined'&&dirty28)throw Error('Сначала сохраните изменения открытой карты');
   const before=copy(catalog28),r=plan(staged);
   if(!storeCatalog29(r.nextRaw,hiddenSet29))throw Error('Не удалось сохранить сырьё');
   try{writeDocs65(r.nextDocs)}catch(e){storeCatalog29(before,hiddenSet29);throw e}
   docs=r.nextDocs;staged=null;apply.style.display='none';
   render();renderCatalog29();renderPf30();dashboard32();
   if(typeof scheduleShared72==='function')scheduleShared72();
   status.textContent='✓ Сырьё: '+r.raw+' · карты: '+r.docs+' · устаревших связей: 0';
  }catch(e){status.textContent='Не применено: '+e.message}
  finally{apply.disabled=pick.disabled=false}
 };
})();
