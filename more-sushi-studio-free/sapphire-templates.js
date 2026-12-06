/* Ruby on White, template 3, is the only active ready-dish A4 layout. PF keeps its own renderer. */
(() => {
 'use strict';
 // Shared editor/PDF decisions. An old card without a channel keeps its written delivery instructions.
 const readyStorageHeading='Подача, реализация и хранение';
 const text179=v=>String(v??'').trim();
 const mode179=v=>['hall','takeaway','delivery','both'].includes(v)?v:'';
 const first183=v=>text179(v).split(/\n+\s*Отдельно о компонентах:\s*/iu)[0].trim();
 const separate183=v=>text179(v).split(/\n+\s*Отдельно о компонентах:\s*/iu).slice(1).join(' ').trim();
 const pending183=f=>['life','temp','storage'].find(k=>/^На проверку(?:[,:]|\s|$)/iu.test(text179(f[k])))||'';
 const range183=v=>first183(v).match(/\+\s*(\d+)\s*(?:…|\.\.\.|[–—-]|до)\s*\+\s*(\d+)\s*°\s*[CС]/iu)?.slice(1).join(':')||'';
 const compactLife183=(life,temp)=>{
  const value=first183(life), range=range183(temp);
  return range&&range===range183(life)?value.replace(/\s+при (?:температуре\s+)?\+\s*\d+\s*(?:…|\.\.\.|[–—-]|до)\s*\+\s*\d+\s*°\s*[CС](\s*\.?\s*)$/iu,'.'):value;
 };
 const normal179=s=>text179(s).toLowerCase().replace(/[.!]+$/,'').replace(/\s+/g,' ');
 const repeatsSale179=(life,sale)=>{
  const l=normal179(life),r=normal179(sale);
  if(!l||!r)return false;
  if(l===r&&!/\d|не хранить|час|минут|сут/u.test(l))return true;
  return /^(?:реализация|отпуск|подача) (?:непосредственно|сразу) после (?:сборки|приготовления)$/u.test(l)&&/сразу|непосредственно|под заказ/u.test(r);
 };
 const packagingOnly179=v=>/^(?:закрытая пищевая тара|закрытая пищевая упаковка|пищевая упаковка для доставки)\.?$/iu.test(text179(v));
 const componentTemp179=v=>/для (?:охлажд[её]нных )?(?:компонентов|сырья|полуфабрикатов)(?:\s*[.!])?$/iu.test(text179(v))&&!/готового|готовую|ролл|блюдо/iu.test(text179(v));
 const componentStorage179=v=>/^(?:охлажд[её]нные )?(?:компоненты|сырь[её]|полуфабрикаты)\s+хранить(?:\s|$)/iu.test(text179(v))&&!/готов(?!ить)|ролл|блюдо/iu.test(text179(v));
 const showPack179=(mode,value)=>mode==='takeaway'||mode==='delivery'||mode==='both'||!mode&&!!text179(value);
 const showTransport179=(mode,value)=>mode==='delivery'||mode==='both'||!mode&&!!text179(value);
 const missing179=(f,mode)=>{
  const notStored=/^(?:готов(?:ую|ый|ое) (?:порцию|ролл|блюдо) )?не хранить\.?$/iu.test(text179(f.life));
  if(!text179(f.sale))return 'sale';
  if(pending183(f))return pending183(f);
  if(!notStored){
   if(!text179(f.life)||repeatsSale179(f.life,f.sale))return 'life';
   if(!text179(f.temp)||componentTemp179(f.temp))return 'temp';
   if(!text179(f.storage)||componentStorage179(f.storage)||packagingOnly179(f.storage))return 'storage';
  }
  return (mode==='delivery'||mode==='both')&&!text179(f.transport)?'transport':'';
 };
 const coldRoll181=category=>/^холодные\s+роллы$/iu.test(text179(category));
 const coldImmediate181='Собрать под заказ и отпустить сразу. Соблюдать холодовую цепь.';
 const coldRelease181='Реализовать в пределах срока годности с соблюдением холодовой цепи.';
 const coldTransport181='Закрытая пищевая упаковка и изотермическая тара по процедуре предприятия.';
 function coldSale181(f,confirmed){
  const existing=text179(f.sale);
  if(!confirmed||!text179(f.life)||missing179(f,'hall'))return coldImmediate181;
  if(/не хранить/iu.test(f.life)||repeatsSale179(f.life,existing))return coldImmediate181;
  if(!existing||normal179(existing)===normal179(coldRelease181))return coldRelease181;
  // The standard language never erases a more restrictive instruction already written on the card.
  const extra=existing.replace(/реализовать в пределах (?:установленного )?срока годности с соблюдением холодовой цепи[.!]?/giu,'').trim();
  if(/собрать под заказ и отпустить сразу|отпускать сразу после сборки/iu.test(extra))return extra;
  const unique=extra.replace(/(?:^|(?<=\s))соблюдать холодовую цепь[.!]?\s*/giu,'').trim();
  return [coldRelease181,unique].filter(Boolean).join(' ');
 }
 const heated182=category=>/^(?:запеч[её]нные\s+роллы|темпура|горячие\s+роллы|роллы\s+темпура)$/iu.test(text179(category));
 const gunkan182=category=>/^гунканы$/iu.test(text179(category));
 const hotRelease182='Отпускать горячим сразу после приготовления.';
 const hotTransport182='Перевозить в закрытой пищевой таре по установленному режиму. Горячую и охлаждённую продукцию перевозить раздельно.';
 function profile182(f){
  if(coldRoll181(f.category))return 'cold';
  const sale=text179(f.sale);
  const chilled=/^(?:отпуск(?:ать|ается)?|реализ(?:овать|уется)|пода(?:вать|ётся))\s+(?:[а-яё]+\s+){0,2}(?:охлажд[её]нн|холодн)|^(?:отпуск(?:ать|ается)?|реализ(?:овать|уется)|пода(?:вать|ётся))\s+(?:[а-яё]+\s+){0,2}в охлажд[её]нном виде/iu.test(sale);
  if(heated182(f.category))return chilled?'cold':'hot';
  if(gunkan182(f.category))return !chilled&&(/горяч(?:им|ими)\s+(?:сразу|после|под заказ)|^(?:отпускать|подавать)\s+горяч/iu.test(sale)||/запеч[её]нн|темпур/iu.test(text179(f.title)))?'hot':'cold';
  return '';
 }
 function canShowStorage182(f,confirmed){
  if(!confirmed||missing179(f,'hall'))return false;
  if(profile182(f)!=='hot')return true;
  const temp=text179(f.temp),cond=text179(f.storage);
  if(!/охлажд|охладить/iu.test(temp+' '+cond)||/горяч/iu.test(text179(f.life)))return false;
  const values=(temp.match(/[+−-]?\d+(?:[.,]\d+)?/g)||[]).map(x=>Number(x.replace('−','-').replace(',','.')));
  return values.length>0&&values.every(x=>x>=0&&x<=6)&&!/мармит|хранить в горячем виде/iu.test(cond);
 }
 function displaySale181(f,confirmed){
  const profile=profile182(f);
  if(profile==='cold')return coldSale181(f,confirmed);
  if(profile!=='hot')return text179(f.sale);
  const saved=text179(f.sale),extra=saved.replace(/^отпускать горячим сразу(?: после приготовления)?[.!]?/iu,'').trim();
  return extra&&/^(?:не |проверьте|проверить|пода(?:вать|ть) отдельно)/iu.test(extra)?hotRelease182+' '+extra:hotRelease182;
 }
 window.readyHandling179=Object.freeze({first:first183,separate:separate183,pending:pending183,compactLife:compactLife183,heading:readyStorageHeading,mode:mode179,repeatsSale:repeatsSale179,packagingOnly:packagingOnly179,componentTemp:componentTemp179,componentStorage:componentStorage179,isCold:coldRoll181,profile:profile182,canShowStorage:canShowStorage182,displaySale:displaySale181,coldTransport:coldTransport181,showPack:showPack179,showTransport:showTransport179,missing:missing179});
 const theme=$('theme'), editor=$('editor'), tiles=$('tiles');
 if(!theme||!editor||!tiles)return;
 const picker=()=>document.querySelector('.template-picker48');
 const e=(tag,cls,s)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(s!==undefined)n.textContent=s;return n};
 const dishTemplate='Рубин на белом', pfTemplate='Сапфировый паспорт ПФ';
 const options=[
  ['ruby',dishTemplate,'Готовое блюдо · эталон № 3'],
  ['pf',pfTemplate,'Полуфабрикат · партия, замеры и выход']
 ];
 const mini='<span class="sapp-mini" aria-hidden="true"><i></i><b></b><div><em></em><em></em><em></em></div><div><span></span><span></span></div><div><span></span><span></span></div><div><em></em><em></em></div></span>';
 function tile([type,title,sub]){
  const b=e('button','tile sapp-tile');b.type='button';b.dataset.sapphireTemplate=type;
  b.innerHTML='<div class="thumb sapp-thumb">'+mini+'</div>';
  b.append(e('h3','',title),e('small','',sub));
  b.append(e('div','pick','Выбрать →'));
  b.onclick=()=>{
   picker()?.close();
   if(type==='pf')$('newPf30').click();
   else{fresh('gold');go('editor');field('title').focus({preventScroll:true});}
  };
  return b;
 }
 tiles.replaceChildren(...options.map(tile));
 theme.hidden=true;theme.setAttribute('aria-hidden','true');
 for(const id of ['ttkDesign50','ttkDesignQuick50'])if($(id)){$(id).hidden=true;$(id).setAttribute('aria-hidden','true');}
 const badge=e('span','sapp-active-template');
 badge.id='sappCurrentTemplate';
 theme.after(badge);
 const updateLabel=()=>{badge.textContent=type30.value==='pf'?pfTemplate:'Шаблон А4 · № 3 '+dishTemplate;};
 const onTypeChange=type30.onchange;type30.onchange=function(...args){const r=onTypeChange?.apply(this,args);updateLabel();return r};
 const priorGo=go;go=function(...args){const r=priorGo.apply(this,args);updateLabel();return r};
 const sheetLink=new URL('./ready-dish-print.css?v=179',document.baseURI);
 let printCss;
 const css=()=>printCss??=(fetch(sheetLink).then(r=>{if(!r.ok)throw Error('Не удалось загрузить оформление А4.');return r.text()}).catch(err=>{printCss=null;throw err}));
 const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 const given=v=>String(v??'').trim();
 const safeBrandColor=v=>/^#[0-9a-f]{6}$/i.test(given(v))?given(v):'';
 const colorAttr=v=>safeBrandColor(v)?' style="color:'+safeBrandColor(v)+'"':'';
 const brandName=v=>given(v)||'Море Суши';
 const brandParts=(value,suffix)=>{
  const full=given(value),tail=given(suffix);
  if(tail&&full===tail)return ['',tail];
  if(tail&&full.endsWith(' '+tail))return [full.slice(0,-tail.length).trim(),tail];
  const m=full.match(/^(\S+)\s+([\s\S]+)$/u);
  return m?[m[1],m[2]]:[full,''];
 };
 const duoInk=(v,fallback)=>safeBrandColor(v)||fallback;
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
 const brandDuoMarkup=(parts,c1,c2)=>{
  const colors=[c1,c2],vars=Object.entries(brandPalette(colors)).map(([key,val])=>key+':'+val).join(';');
  return '<span class="a4-brand-duo" style="'+vars+'">'+parts.map((part,i)=>part?'<span'+(brandLight(colors[i])?' class="a4-brand-invert"':'')+' style="color:'+colors[i]+'">'+esc(part)+'</span>':'').filter(Boolean).join(' ')+'</span>';
 };
 const brandControl=e('dialog','data-dialog sapp-brand-dialog');
 brandControl.id='sappBrandDialog';brandControl.setAttribute('aria-labelledby','sappBrandDialogTitle');
 const brandTitle=e('h2','','Бренд на листе А4');brandTitle.id='sappBrandDialogTitle';
 const toggle=e('input');toggle.type='checkbox';toggle.id='sappBrandDuo';
 const toggleLabel=e('label','sapp-brand-toggle');toggleLabel.append(toggle,e('span','','Два цвета'));
 const nameLabel=e('label','','Название бренда');
 const brandInput=e('input');brandInput.type='text';brandInput.id='sappBrandName';nameLabel.htmlFor=brandInput.id;
 const secondLabel=e('label','','Вторая часть');secondLabel.htmlFor='sappBrandSecond';
 const secondName=e('input');secondName.type='text';secondName.id='sappBrandSecond';
 const brandPicker=e('input');brandPicker.type='color';brandPicker.id='sappBrandColor';
 const secondColor=e('input');secondColor.type='color';secondColor.id='sappBrandColorTwo';
 const secondColorLabel=e('label','','Цвет второй части');secondColorLabel.htmlFor=secondColor.id;
 const brandColorField=field('brandColor'),brandNameField=field('brand'),split=field('brandLayout'),tail=field('brandTail');
 const colorOne=field('brandColor1'),colorTwo=field('brandColor2');
 const brandReset=e('button','sapp-brand-reset','Сбросить');brandReset.type='button';brandReset.setAttribute('aria-label','Сбросить цвет бренда');
 const colorRow=e('div','sapp-brand-controls');
 const brandLabel=e('label','','Цвет бренда');brandLabel.htmlFor=brandPicker.id;
 colorRow.append(brandLabel,brandPicker,secondColorLabel,secondColor,brandReset);
 const sample=e('p','sapp-brand-preview');sample.setAttribute('aria-label','Предпросмотр бренда');
 const brandDone=e('button','primary','Готово');brandDone.type='button';brandDone.onclick=()=>brandControl.close();
 brandControl.append(brandTitle,toggleLabel,nameLabel,brandInput,secondLabel,secondName,colorRow,sample,brandDone);document.body.append(brandControl);
 const isDuo=()=>split.value==='duo';
 function paintBrand(){
  const duo=isDuo(), color=safeBrandColor(brandColorField.value);
  sample.replaceChildren();
  if(duo){
   const chip=e('span','a4-brand-duo'),parts=[given(brandInput.value),given(secondName.value)];
   if(!parts.some(Boolean))parts.splice(0,2,...brandParts('Море Суши',''));
   const colors=[brandPicker.value,secondColor.value];
   for(const [key,val] of Object.entries(brandPalette(colors)))chip.style.setProperty(key,val);
   for(const [i,v] of parts.entries()){if(!v)continue;if(chip.childNodes.length)chip.append(' ');const item=e('span',brandLight(colors[i])?'a4-brand-invert':'',v);item.style.color=colors[i];chip.append(item);}
   sample.append(chip);
  }else{
   const item=e('span','',brandName(brandInput.value));item.style.color=color||'#172032';sample.append(item);
  }
  brandReset.disabled=!(duo?safeBrandColor(colorOne.value)||safeBrandColor(colorTwo.value):color);
 }
 const refreshBrandPicker=()=>{
  const duo=isDuo();toggle.checked=duo;
  nameLabel.textContent=duo?'Первая часть':'Название бренда';
  brandLabel.textContent=duo?'Цвет первой части':'Цвет бренда';
  for(const item of [secondName,secondLabel,secondColor,secondColorLabel])item.hidden=!duo;
  const parts=duo?brandParts(brandNameField.value,tail.value):[brandNameField.value,''];
  brandInput.value=parts[0];secondName.value=parts[1];
  brandPicker.value=duo?duoInk(colorOne.value,'#ffffff'):duoInk(brandColorField.value,'#172032');
  secondColor.value=duoInk(colorTwo.value,'#ff596b');
  paintBrand();
 };
 const showBrand=()=>{
  refreshBrandPicker();
  if(!brandControl.open)brandControl.showModal();
  brandInput.focus();
 };
 const brandTrigger=editor.querySelector('button[onclick*="#brandname"]');
 if(brandTrigger){brandTrigger.onclick=showBrand;brandTrigger.setAttribute('aria-haspopup','dialog')}
 toggle.onchange=()=>{
  split.value=toggle.checked?'duo':'';
  refreshBrandPicker();dirtyMark28();
 };
 const saveName=()=>{
  if(isDuo()){
   tail.value=given(secondName.value);
   brandNameField.value=[given(brandInput.value),tail.value].filter(Boolean).join(' ');
  }else brandNameField.value=brandInput.value;
  paintBrand();dirtyMark28();
 };
 brandInput.oninput=secondName.oninput=saveName;
 for(const event of ['input','change']){
  brandPicker.addEventListener(event,()=>{
   (isDuo()?colorOne:brandColorField).value=safeBrandColor(brandPicker.value);paintBrand();dirtyMark28();
  });
  secondColor.addEventListener(event,()=>{colorTwo.value=safeBrandColor(secondColor.value);paintBrand();dirtyMark28()});
 }
 brandReset.onclick=()=>{
  if(isDuo())colorOne.value=colorTwo.value='';else brandColorField.value='';
  refreshBrandPicker();dirtyMark28();
 };
 refreshBrandPicker();

 function txt(v,empty='—'){return esc(given(v)||empty)}
 const val=v=>given(v)&&Number.isFinite(Number(String(v).replace(',','.')))?Number(String(v).replace(',','.')):null;
 const ru=v=>v===null?'—':v.toLocaleString('ru-RU',{maximumFractionDigits:3});
 const fmt=(v,u)=>val(v)===null?'—':ru(val(v))+(u?' '+u:'');
 const dateRu=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||'')?v.split('-').reverse().join('.'):v;
 const decorate=v=>String(v??'').split(/(\d+(?:[.,]\d+)?\s*(?:г|кг|шт\.?|°[СC]|мин\.?|час(?:а|ов)?)(?=\s|[.,;)]|$))/u).map((s,i)=>i%2?'<b>'+esc(s)+'</b>':esc(s)).join('');
 const safeDecor=v=>decorate(given(v)||'—');
 const para=(k,v,empty='—')=>'<p><strong>'+esc(k)+':</strong> '+(given(v)?safeDecor(v):esc(empty))+'</p>';
 const box=(title,color,body)=>'<section class="box '+color+'"><h2>'+esc(title)+'</h2>'+body+'</section>';
 const inner=body=>'<div class="in">'+body+'</div>';
 function table(head,rows,cols=[]){
  return '<table><colgroup>'+cols.map(w=>'<col style="width:'+w+'%">').join('')+'</colgroup><thead><tr>'+head.map((x,i)=>'<th scope="col" class="'+(i?'num':'')+'">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table>';
 }
 const markup=(row,cls='')=>'<tr class="'+cls+'">'+row.map((x,i)=>'<td class="'+(i?'num':'')+'">'+x+'</td>').join('')+'</tr>';
 const sign=(label,name,date,color)=>box(label,color,table(['ФИО / должность','Подпись','Дата'],['<tr><td>'+txt(name)+'</td><td></td><td class="num date-field">'+esc(dateRu(date)||'')+'</td></tr>'],[57,22,21]));
 const nutrientKeys=['kcal','p','f','c'];
 const nutrientTable=(rows)=>'<table class="nutrient-grid"><colgroup><col style="width:29%">'+[17,17,17,20].map(w=>'<col style="width:'+w+'%">').join('')+'</colgroup><thead><tr>'+
  ['Основа','Энергия','Белки','Жиры','Углеводы'].map((h,i)=>'<th scope="col">'+esc(h)+(i?'<small>'+esc(i===1?'ккал':'г')+'</small>':'')+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table>';
 const allergenPanel=(items,traces)=>inner('<div class="allergen-medallion">'+(items.length?'<strong class="allergen-eyebrow">Содержит</strong><ul class="allergen-pills">'+items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+
  (traces?para('Может содержать следы',traces):'')+'</div>');
 const portion=(values,y)=>{
  const m=val(y);
  return values.map(x=>m!==null&&m>0&&val(x)!==null&&val(x)>=0?ru(Math.round((val(x)*m/100+Number.EPSILON)*100)/100):'—');
 };
 const explicitlyDeclaredTraces=v=>(String(v??'').match(/(?:^|\n)\s*(?:Может содержать следы|Заявленные следы)\s*:\s*([^\n]+)/iu)?.[1]||'').trim();
 const kitchenQuality=q=>String(q??'').replace(/(?:^|\n)Источник КБЖУ:[^\n]*/gu,'').trim();
 const editorKcal=field('kcal')?.closest('.nutrition');
 if(editorKcal){
  const summary=e('div','inner sapp-nutrient-portion');
  summary.setAttribute('aria-label','Пищевая ценность на порцию');
  editorKcal.after(summary);
  const updatePortion=()=>{
   const y=field('yield')?.value, values=nutrientKeys.map(k=>field(k)?.value);
   summary.hidden=type30.value==='pf'||!(val(y)>0);
   if(summary.hidden)return;
   const content=nutrientTable([markup(['Порция · '+esc(fmt(y,'г')),...portion(values,y).map(esc)])]);
   if(summary.innerHTML!==content)summary.innerHTML=content;
  };
  const oldCalc=calc;
  calc=function(...args){const result=oldCalc.apply(this,args);updatePortion();return result;};
  type30.addEventListener('change',updatePortion);
  updatePortion();
 }
 const normalizeDates=o=>({developed:iso(o?.developed),approved:iso(o?.approved)});
 function iso(s){return /^\d{4}-\d{2}-\d{2}$/.test(s||'')?s:''}
 let dates=normalizeDates();
 const prevFresh=fresh;
 fresh=function(...args){const r=prevFresh.apply(this,args);dates=normalizeDates();refreshBrandPicker();return r};
 const prevOpen=openDoc;
 openDoc=function(d,...args){const r=prevOpen.call(this,d,...args);dates=normalizeDates(d?.sapphireDishDates);refreshBrandPicker();updateLabel();return r};
 const prevGet=get;
 get=function(...args){
  const d=prevGet.apply(this,args);
  if(d.docType30!=='pf'){
   if(dates.developed||dates.approved||docs.find(x=>x.id===d.id)?.sapphireDishDates)d.sapphireDishDates={...dates};
   d.readyDishPrintDesign='ruby';
  }
  return d;
 };
 const rubyField=(label,value)=>'<div class="rb-field"><small>'+esc(label)+'</small><b>'+value+'</b></div>';
 function rubyHeader(f,headingBrand,brandColor,output,count,estimated){
  return '<header class="rb-head"><div class="rb-row">'+
   '<div class="rb-brand"><span'+brandColor+'>'+headingBrand+'</span><small>'+txt(f.legal)+'</small></div>'+
   '<div class="rb-kicker">Технико-технологическая карта</div>'+
   '<div class="rb-doc">'+rubyField('№ ТТК',txt(given(f.code).replace(/^ТТК[-–— ]+(?=[0-9])/iu,'')))+rubyField('Дата ТТК',txt(dateRu(f.date)))+'</div></div>'+
   '<div class="rb-row rb-bottom"><div class="rb-facts">'+rubyField(estimated?'Расчётный выход':'Выход порции',esc(output).replace(' г','&nbsp;г'))+rubyField('Количество',esc(count).replace(' шт.','&nbsp;шт.'))+'</div>'+
   '<div class="rb-name"><small>Наименование блюда</small><h1>'+txt(f.title,'Без названия')+'</h1></div>'+
   '<div class="rb-cat">'+rubyField('Категория',coldRoll181(f.category)?'Холодные роллы':txt(f.category))+'</div></div></header>';
 }
 const rubyTile=(label,value,empty='—')=>'<div class="rb-tile"><strong>'+esc(label)+'</strong><p>'+(given(value)?safeDecor(value):esc(empty))+'</p></div>';
 const printModes191=`<style>
 .rb-review188{background:#fff8e7;border-color:#946620}.rb-print188,.rb-proof-banner191{display:none}
 .rb-proof-banner191{margin:0 0 3px;text-align:center;font-size:10px;line-height:1.2;font-weight:850;color:#671631;border:1px solid #ad5265;padding:2px}
 body.rb-proof191 .rb-proof-banner191{display:block}body.rb-proof191 .rb-sheet>.sign{visibility:hidden}
 @media print{
  body:not(.rb-proof191) .rb-review188{display:none!important}
  body:not(.rb-proof191) .rb-print188{display:block!important}
  body.rb-proof191 .rb-review188{display:block!important}
  body.rb-proof191 .rb-print188{display:none!important}
 }</style>`;
 const proofBanner191='<p class="rb-proof-banner191">КОПИЯ ДЛЯ СОГЛАСОВАНИЯ · НЕ ДЛЯ ПРОИЗВОДСТВА</p>';
 const previewValue188=v=>first183(v).replace(/^На проверку(?:, только для охлаждённой продукции)?\s*:\s*/iu,'').trim();
 function rubyStorage(d){
  const f=d.fields||{},confirmed=canShowStorage182(f,d.storageConfirmed===true), mode=mode179(d.readyDispatchMode179);
  const life=compactLife183(f.life,f.temp),noStorage=/^(?:готов(?:ую|ый|ое) (?:порцию|ролл|блюдо) )?не хранить\.?$/iu.test(life);
  const printableTerm=!repeatsSale179(life,f.sale)&&(confirmed||noStorage)?life:'';
  const profile=profile182(f),term=profile==='hot'&&confirmed&&printableTerm&&!noStorage?'Для охлаждённой продукции: '+printableTerm:printableTerm;
  const temp=confirmed&&!noStorage&&!componentTemp179(f.temp)?first183(f.temp):'';
  const conditions=confirmed&&!noStorage&&!componentStorage179(f.storage)&&!packagingOnly179(f.storage)?first183(f.storage):'';
  const storage=[
   term?para('Срок годности',term):'',
   temp?para('Температура',temp):'',
   conditions?para('Условия',conditions):''
  ].filter(Boolean).join('');
  const pack=Object.hasOwn(d,'readyPackaging179')?given(d.readyPackaging179):packagingOnly179(f.storage)?first183(f.storage):'';
  const fallback=profile==='hot'?hotTransport182:profile==='cold'?coldTransport181:'';
  const packaging=showPack179(mode,pack)?pack:'', transport=showTransport179(mode,f.transport)?given(f.transport)||fallback:'';
  const group=(title,body,extra='')=>'<div class="rb-tile rb-handling179'+extra+'"><strong>'+esc(title)+'</strong>'+body+'</div>';
  const reviewTerm=!term&&!repeatsSale179(life,f.sale)?previewValue188(life):'';
  const reviewTemp=!temp&&!componentTemp179(f.temp)?previewValue188(f.temp):'';
  const reviewStorage=!conditions&&!componentStorage179(f.storage)&&!packagingOnly179(f.storage)?previewValue188(f.storage):'';
  const review=[['Срок годности',reviewTerm],['Температура',reviewTemp],['Условия',reviewStorage],
   ['Температура компонентов',componentTemp179(f.temp)?first183(f.temp):''],
   ['Хранение компонентов',componentStorage179(f.storage)?first183(f.storage):'']
  ].filter(([,v])=>v).map(([k,v])=>para(k,v)).join('');
  const working=storage||'<p>Срок и условия хранения — по утверждённой документации предприятия.</p>';
  const visibleStorage=review?
   group('Хранение и срок годности',working,' rb-print188')+
   group('Хранение и срок годности',storage+review,' rb-review188'):
   group('Хранение и срок годности',working);
  return inner('<div class="rb-grid rb-stack rb-service179">'+rubyTile('Отпуск',displaySale181(f,confirmed))+
   visibleStorage+
   (packaging&&transport?group('Упаковка и перевозка',para('Упаковка',packaging)+para('Перевозка',transport)):packaging?rubyTile('Упаковка',packaging):transport?rubyTile('Перевозка',transport):'')+'</div>');
 }
 function rubySafety(f){
  return inner('<div class="rb-grid rb-stack">'+rubyTile('Органолептика',[f.organ0,f.organ1,f.organ2,f.organ3].filter(given).join(' · '))+
   rubyTile('Контроль',kitchenQuality(f.quality))+rubyTile('Безопасность',f.safety,'Контроль по программе предприятия и применимым требованиям ТР ТС 021/2011.')+'</div>');
 }
 function renderDish(d){
  const f=d.fields||{},stamp=d.sapphireDishDates||{},list=(d.rows||[]).filter(x=>x&&(given(x.name)||given(x.gross)||given(x.net)));
  const weights=list.map(r=>val(r.net)),net=weights.length&&weights.every(x=>x!==null)?weights.reduce((a,b)=>a+b,0):null;
  const y=val(f.yield),q=val(f.qty);
  const output=y!==null&&y>0?ru(y)+' г':'—',count=q!==null&&q>0?ru(q)+' шт.':'—';
  const gap=net!==null&&y!==null&&y>0?Math.round((net-y)*1000)/1000:null;
  const gapNote=gap?((gap>0?'Разница между закладкой и выходом: ':'Выход больше закладки на ')+ru(Math.abs(gap))+' г. '):'';
  const warning=d.autoYield27?'Фактический выход проверить взвешиванием.':'';
  const roster=list.length?list.map(x=>markup([txt(x.name),esc(fmt(x.gross)),esc(fmt(x.net))])):[markup(['—','—','—'])];
  const section1=box('Рецептура на порцию','blue',table(['Компонент','Брутто, г','Нетто, г'],roster,[58,21,21]));
  const section2=box('Применение, сырьё и выход','violet',inner(para('Область применения',f.scope,[f.category,f.legal].filter(Boolean).join(' · ')||'Область применения не указана.')+para('Сырьё и ПФ',f.raw,'Проверять маркировку, сроки, документы и условия приёмки.')+para(d.autoYield27?'Расчётный выход':'Выход',[output,count].filter(x=>x!=='—').join(' / ')+(gapNote||warning?' · '+gapNote+warning:''),'Не указан.')));
  const headings=['Подготовка','Приготовление и сборка','Формовка и нарезка','Оформление и подача'];
  const blocks=[0,2,1,3].map(i=>'<section class="step '+['blue','green','gold','violet'][i]+'"><h3><i>'+String(i+1)+'</i>'+headings[i]+'</h3><p>'+safeDecor(f['step'+i])+'</p></section>').join('');
  const keep=box(readyStorageHeading,'teal',rubyStorage(d));
  const safety=box('Качество и безопасность','red',rubySafety(f));
  const values=nutrientKeys.map(k=>f[k]);
  const nutritionRows=[markup(['На 100 г',...values.map(v=>esc(fmt(v)))],'nutri basis-100')];
  if(y!==null&&y>0)nutritionRows.push(markup(['На порцию ('+esc(output)+')',...portion(values,y).map(esc)],'nutri basis-portion'));
  const kcal=box('Пищевая ценность','green nutrition',nutrientTable(nutritionRows));
  const allergens=[...new Set((d.allergens||[]).map(given).filter(Boolean))];
  const all=box('Аллергены','red allergens',allergenPanel(allergens,explicitlyDeclaredTraces(f.traces)));
  const brand=brandName(f.brand), duo=f.brandLayout==='duo', brandColor=duo?'':colorAttr(f.brandColor);
  const brandMark=duo?brandDuoMarkup(brandParts(brand,f.brandTail),duoInk(f.brandColor1,'#ffffff'),duoInk(f.brandColor2,'#ff596b')):'';
  const headingBrand=brandMark||(brand==='Море Суши'&&!brandColor?'Море <span>Суши</span>':esc(brand));
  const rbBrand=!duo&&!brandColor&&/^суши бери$/iu.test(brand)?'Суши <span class="rb-brand-accent">Бери</span>':headingBrand;
  return '<main class="sheet rb-sheet">'+proofBanner191+rubyHeader(f,rbBrand,brandColor,output,count,!!d.autoYield27)+
   '<div class="pair wide">'+section1+section2+'</div><h2 class="bar blue">Технология и контроль</h2><div class="pair tech">'+blocks+'</div>'+
   '<div class="pair rb-summary">'+keep+safety+'</div><div class="pair facts">'+kcal+all+'</div><div class="pair sign">'+sign('Разработал',f.author,stamp.developed,'violet')+sign('Утверждаю',f.approver,stamp.approved,'green')+'</div>'+
   '<footer class="footer"><span><b class="footer-brand"'+brandColor+'>'+ (brandMark||esc(brand))+'</b> · ГОСТ 31987-2012, разд. 5.3 · СанПиН 2.3/2.4.4282-26</span><span>'+txt(f.code)+' · Лист 1 / 1</span></footer></main>';
 }
 const dlg=e('dialog','data-dialog sapp-print');dlg.id='sapphireDishPreview';dlg.setAttribute('aria-labelledby','sapphireDishTitle');
 const heading=e('h2','','Предпросмотр А4 · '+dishTemplate);heading.id='sapphireDishTitle';
 const status=e('p','sapp-print-status');status.setAttribute('role','status');
 const actions=e('div','row');const print=e('button','primary','PDF / печать'),close=e('button','secondary','Вернуться к редактированию');print.type=close.type='button';print.disabled=true;
 const proof=e('button','secondary','Печать для согласования');proof.type='button';proof.hidden=true;proof.disabled=true;
 const dateControls=e('details','sapp-date-menu');dateControls.append(e('summary','','Даты документа и подписей'));const dateFields=e('div','sapp-date-fields');dateControls.append(dateFields);
 const dateInputs={};for(const [key,title] of [['doc','Дата ТТК'],['developed','Дата разработки'],['approved','Дата утверждения']]){
  const label=e('label','',title),input=e('input');input.type='date';dateInputs[key]=input;
  label.append(input);dateFields.append(label);
  input.onchange=()=>{
   if(key==='doc'){field('date').value=input.value;field('date').dispatchEvent(new Event('input',{bubbles:true}));}
   else{dates[key]=iso(input.value);dirtyMark28();}
   update();
  };
 }
 const viewer=e('div','sapp-print-view'),frame=e('iframe');frame.title=dishTemplate+' · печатный лист А4';
 frame.setAttribute('sandbox','allow-same-origin allow-modals');viewer.append(frame);actions.append(print,proof,close);
 dlg.append(heading,status,actions,dateControls,viewer);document.body.append(dlg);
 const fitWidth=()=>{const w=viewer.clientWidth;if(!w)return;const scale=Math.min(1,w/794);frame.style.transform='scale('+scale+')';const h=Math.max(1123,frame.contentDocument?.querySelector('.sheet')?.scrollHeight||0);frame.style.height=h+'px';viewer.style.height=h*scale+'px'};
 new ResizeObserver(fitWidth).observe(viewer);
 function printMode191(review){
  const win=frame.contentWindow,body=frame.contentDocument?.body;
  if(!win||!body||(review?proof.disabled:print.disabled))return;
  body.classList.toggle('rb-proof191',review);
  if(review)win.addEventListener('afterprint',()=>body.classList.remove('rb-proof191'),{once:true});
  win.print();
 }
 print.onclick=()=>printMode191(false);proof.onclick=()=>printMode191(true);
 close.onclick=()=>dlg.close();
 let revision=0;
 async function update(){
  const run=++revision;
  print.disabled=true;proof.disabled=true;proof.hidden=true;status.textContent='Проверяю размер листа…';
  const d=get();
  try{
   const styles=await css();if(run!==revision||!dlg.open)return;
   frame.srcdoc='<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>'+esc(brandName(d.fields?.brand))+' · ТТК готового блюда</title><style>'+styles+'</style>'+printModes191+'</head><body data-sapp-version="'+run+'">'+renderDish(d)+'</body></html>';
  }catch(err){if(run===revision)status.textContent='Не удалось загрузить оформление А4. Закройте окно и попробуйте ещё раз.'}
 }
 frame.addEventListener('load',async()=>{
  const doc=frame.contentDocument,body=doc?.body,sheet=body?.querySelector('.sheet');if(!sheet)return;
  const run=Number(body.dataset.sappVersion);
  await doc.fonts.ready;
  if(!dlg.open||frame.contentDocument!==doc||run!==revision)return;
  const height=()=>sheet.getBoundingClientRect().height;
  const budget=296.5*96/25.4;
  let mode='обычный';
  for(const [cls,label] of [['compact-facts','компактные КБЖУ и аллергены'],['compact','компактный'],['dense','плотный']]){
   if(height()<=budget)break;
   doc.documentElement.classList.add(cls);mode=label;
  }
  const hasReview=!!sheet.querySelector('.rb-review188');
  const proofHeight=()=>{
   if(!hasReview)return Infinity;
   body.classList.add('rb-proof191');
   const h=height();body.classList.remove('rb-proof191');return h;
  };
  if(hasReview&&proofHeight()>budget){
   for(const cls of ['compact-facts','compact','dense']){
    if(proofHeight()<=budget)break;
    doc.documentElement.classList.add(cls);
   }
  }
  const proofFits=proofHeight()<=budget;
  if(hasReview){sheet.querySelectorAll('.rb-review188').forEach(n=>{n.style.display='none'});sheet.querySelectorAll('.rb-print188').forEach(n=>{n.style.display='block'});}
  const ok=height()<=budget;
  if(hasReview)sheet.querySelectorAll('.rb-review188,.rb-print188').forEach(n=>{n.style.removeProperty('display')});
  print.disabled=!ok;proof.hidden=!hasReview;proof.disabled=!proofFits;fitWidth();
  status.textContent=ok?'✓ 1 лист А4 · '+mode+(hasReview?(proofFits?' · значения из предпросмотра доступны в копии для согласования':' · копия для согласования не помещается на А4'):''):'⚠ Карта не помещается на один А4. Сократите длинные поля, не убирая обязательные сведения.';
 });
 function preview(){
  dateInputs.doc.value=iso(field('date').value);
  dateInputs.developed.value=dates.developed;dateInputs.approved.value=dates.approved;
  if(!dlg.open)dlg.showModal();fitWidth();return update();
 }
 const oldPreview=$('preview28').onclick;
 $('preview28').onclick=function(...args){return type30.value==='pf'?oldPreview.apply(this,args):preview()};
 const oldPrint=printDoc;
 printDoc=function(...args){return type30.value==='pf'?oldPrint.apply(this,args):preview()};
 updateLabel();
})();
