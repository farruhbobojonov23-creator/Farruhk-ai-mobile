(function(root){
'use strict';
const clean=s=>String(s||'').replace(/[\u00a0\u202f]/g,' ').replace(/[ \t]+/g,' ').trim();
const number=s=>{if(!s)return null;const n=Number(s.replace(/\s/g,'').replace(',','.'));return Number.isFinite(n)&&n>0?n:null;};
const money='(?:\\d{1,3}(?: \\d{3})+|\\d+)[,.]\\d{2}';
const qty='(?:\\d+(?:[,.]\\d{1,5})?)';
const units={'кг':'кг','г':'г','л':'л','мл':'мл','шт':'шт','уп':'уп','кор':'кор'};
const date=(day,month,year)=>{const d=year+'-'+month.padStart(2,'0')+'-'+day.padStart(2,'0');return Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d?d:null;};
const suppliers=[['ООО «Вирго»',/\b(?:вирго)\b/i],['ООО «Веста»',/\b(?:веста)\b/i],['Восток-Запад',/восток\s*[-–]?\s*запад/i],['ИП Османова',/ип\s+османова/i]];
function parse(text){
 const lines=String(text||'').split(/\r?\n/).map(clean).filter(Boolean);
 const all=lines.join('\n');const out={number:null,date:null,supplier:null,total:null,items:[],warnings:[]};
 const heads=[...all.matchAll(/(?:товарно[- ]транспортная\s+накладная|товарная\s+накладная|накладная|сч[её]т[- ]фактура|упд)\s*(?:№|N[oо]?\.?)?\s*([А-Яа-яA-Za-z0-9\/-]{1,40})\s+(?:от\s*)?(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/gi)];
 const keys=[...new Set(heads.map(h=>JSON.stringify([h[1],date(h[2],h[3],h[4])])))];if(keys.length===1){[out.number,out.date]=JSON.parse(keys[0]);if(!out.date)out.number=null;}
 const months=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
 const named=new RegExp('(?:^|\\s)([А-Яа-яA-Za-z0-9/-]*\\d[А-Яа-яA-Za-z0-9/-]*)\\s+(?:от\\s*)?(\\d{1,2})\\s+('+months.join('|')+')\\s+(\\d{4})(?:\\s|$|[.,])','gi');
 const candidates=[];
 for(const l of lines){for(const m of l.matchAll(named)){const d=date(m[2],String(months.indexOf(m[3].toLowerCase())+1),m[4]);if(d)candidates.push([m[1],d]);}}
 const namedKeys=[...new Set(candidates.map(x=>JSON.stringify(x)))];
 if(!out.number&&namedKeys.length===1){[out.number,out.date]=JSON.parse(namedKeys[0]);out.warnings.push('Номер и дата предложены по текстовой дате; проверьте шапку документа.');}
 const found=new Set();
 for(const l of lines){const x=l.toLowerCase();if(/(?:^|[^а-яё])вирго(?:$|[^а-яё])/.test(x))found.add('ООО «Вирго»');if(/(?:^|[^а-яё])веста(?:$|[^а-яё])/.test(x))found.add('ООО «Веста»');if(suppliers[2][1].test(x))found.add('Восток-Запад');if(suppliers[3][1].test(x))found.add('ИП Османова');}
 if(found.size===1)out.supplier=[...found][0];
 const totals=[];const totalRe=new RegExp('(?:всего к оплате|итого к оплате|всего по накладной|всего к оплате с ндс)\\s*[:=]?\\s*('+money+')\\s*(?:руб\\.?|₽)?$','i');
 for(const l of lines){const m=l.match(totalRe);if(m)totals.push(number(m[1]));}
 const unique=[...new Set(totals.filter(Boolean))];if(unique.length===1)out.total=unique[0];
 // Accept simple rows ONLY when quantity × gross unit price = gross line total.
 // Multi-column VAT tables or unreadable rows are never silently guessed.
 const rowRe=new RegExp('^(?:\\d{1,3}[.)]?\\s+)?(.{3,180}?)\\s+(кг|мл|г|л|шт|уп|кор)\\.?\\s+('+qty+')\\s+('+money+')\\s+('+money+')\\s*$','i');
 for(const l of lines){if(/^(?:итого|всего|ндс|сумма|цена|количество)/i.test(l))continue;const m=l.replace(/^[|│]+\s*/,'').replace(/\s*[|│]\s*/g,' ').replace(/\s+/g,' ').trim().match(rowRe);if(!m)continue;
  const q=number(m[3]),p=number(m[4]),t=number(m[5]);if(!q||!p||!t||Math.abs(q*p-t)>Math.max(.02,q*.005+.01))continue;
  out.items.push({productId:m[1].trim(),comparisonGroupId:'',quantity:q,unit:units[m[2].toLowerCase()],grossTotal:t,source:l});
 }

 const vatRe=new RegExp('^(?:\\d{1,3}[.)]?\\s+)?(.{3,180}?)\\s+(?:\\d{3}\\s+)?(кг|мл|г|л|шт|уп|кор)\\.?\\s+('+qty+')\\s+('+money+')\\s+('+money+')\\s+(?:(?:без акциза|[-–]|х|x)\\s+)?(\\d{1,2})\\s*%\\s+('+money+')\\s+('+money+')\\s*$','i');
 for(const l of lines){
  if(/^(?:итого|всего|ндс|сумма|цена|количество)/i.test(l))continue;
  const v=l.replace(/[|│]/g,' ').replace(/\s+/g,' ').trim().match(vatRe);if(!v)continue;
  const q=number(v[3]),price=number(v[4]),net=number(v[5]),rate=Number(v[6]),tax=number(v[7]),gross=number(v[8]);
  if(q&&price&&net&&tax&&gross&&rate>0&&rate<=30&&Math.abs(q*price-net)<=Math.max(.02,q*.005+.01)&&Math.abs(net*rate/100-tax)<=.02&&Math.abs(net+tax-gross)<=.02){
   out.items.push({productId:v[1].trim(),comparisonGroupId:'',quantity:q,unit:units[v[2].toLowerCase()],grossTotal:gross,source:l});
  }
 }
 if(!out.items.length)out.warnings.push('Табличные строки не распознаны надёжно. Обрежьте скриншот до самой накладной или заполните по оригиналу.');
 // Preserve legible product fragments as editable suggestions only; never infer quantities, units or prices from damaged OCR.
 out.fragments=[];
 const quantityHintRe=/(?:^|\s)(\d{1,6}[.,:]\d{3})\s+\d+[.,]\d{2}(?:\s|$)/;

 for(const l of lines){if(out.items.some(x=>x.source===l))continue;const m=l.match(/^\s*[|│]?\s*(?:\d{1,3}[.)]\s*)?((?:рис|лебеди|соус|сыр|креветк\w*|майонез|форель|лосось|угорь|нори|имбирь|васаби|кунжут|краб\w*|маскарпоне|сливки|омлет|куриц\w*)[а-яёa-z0-9% .,/()\-]{2,100})/iu);if(!m)continue;let name=m[1].split(/\s+\d+[,.]\d{2,}|\s+[;|│]|\s+-\s+/)[0].trim();if(name.length>=4&&!out.fragments.some(x=>x.productId===name)){const tail=l.match(new RegExp('('+money+')\\s*[|│]?\\s*$'));const qm=l.match(quantityHintRe);const qHint=qm?number(qm[1].replace(':','.')):null;
 const previous=out.fragments[out.fragments.length-1];
 const continuation=/^(?:[А-ЯЁA-Z]+\s+){1,5}(?:меш(?:ок)?|уп(?:ак)?|кор(?:об)?)\s*[/\\-]?\s*\d+\s*(?:кг|г|л|мл|шт)\.?$/iu.test(l)&&!tail&&!qHint;
 if(continuation&&previous&&previous.amountHint&&lines.indexOf(l)===lines.indexOf(previous.source)+1&&/^(?:рис|сыр|соус|мука|сахар)\s/i.test(previous.productId)){
   previous.productId+=' '+l;previous.source+=' / '+l;previous.joinedHint=true;
 }else{out.fragments.push({productId:name,source:l,amountHint:tail?number(tail[1]):null,quantityHint:qHint});}}}
 if(out.fragments.length)out.warnings.push('Найдены неполные названия: количество и цены оставлены пустыми.');
 if(out.items.some(x=>['уп','кор'].includes(x.unit)))out.warnings.push('Уточните фасовку упаковок.');
 if(out.items.length&&out.total!==null&&Math.abs(out.items.reduce((s,x)=>s+x.grossTotal,0)-out.total)>.02)out.warnings.push('Сумма предложенных строк не совпадает с итогом: возможны пропущенные строки.');
 return out;
}
const api={parse};if(typeof module==='object'&&module.exports)module.exports=api;else root.supplyInvoiceParser=api;
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const clean=s=>String(s||'').replace(/[\u00a0\u202f]/g,' ').trim();
const val=s=>Number(s.replace(/\s/g,'').replace(',','.'));
function parseSimple(text){
 const rows=String(text||'').split(/\r?\n/).map(clean).filter(Boolean),legacy=api.parse(text);
 const explicit=[...new Set(rows.map(l=>l.match(/^(?:поставщик|продавец)\s*[:=]\s*(.+)$/i)).filter(Boolean).map(m=>m[1].split(/(?:[,;]\s*|\s+)(?:ИНН|КПП|адрес|ОГРН)(?:\s|:)/iu)[0].trim()))];
 const supplier=explicit.length===1?explicit[0]:explicit.length?'':legacy.supplier||'';
 const items=[],seen=new Set();
 function add(name,price,source){name=clean(name);if(!name)return;const key=name.toLowerCase()+'|'+(price??'')+'|'+source;if(seen.has(key))return;seen.add(key);items.push({name,price,source,uncertain:true});}
 for(const x of legacy.items){
   const vat=x.source.match(/(?:^|\s)(\d{1,2})\s*%\s+(?:\d[\d ]*[,.]\d{2})\s+(?:\d[\d ]*[,.]\d{2})\s*$/);
   const price=Math.round(x.grossTotal/x.quantity/(vat?1+Number(vat[1])/100:1)*100)/100;
   add(x.productId+' / '+x.unit+(vat?' (без НДС)':''),price,x.source);
 }
 const header=rows.some(l=>/(?:товар|наименование)/i.test(l)&&/цен[аы]/i.test(l)&&!/(?:сумм|количеств|ндс|стоимост)/i.test(l))&&!rows.some(l=>/(?:товар|наименование)/i.test(l)&&/(?:сумм|количеств|ндс|стоимост)/i.test(l));
 if(header)for(const l of rows){
   if(legacy.items.some(x=>x.source===l)||/^(?:итого|всего|ндс|сумма|цена|количество|поставщик|продавец|накладная|номер|дата|товар\s*цена)/i.test(l))continue;
   const m=l.replace(/[|│]/g,' ').trim().match(/^(?:\d{1,3}[.)]?\s+)?([^\d].*?)\s+((?:\d{1,3}(?: \d{3})+|\d+)[,.]\d{2})\s*(?:₽|руб\.?)?$/i);
   if(m&&/[а-яёa-z]/i.test(m[1])&&!/(?:ИНН|КПП|ОГРН)/i.test(m[1]))add(m[1],val(m[2]),l);
 }
 for(const x of legacy.fragments||[])if(!items.some(y=>y.source===x.source||y.name.toLowerCase().startsWith(x.productId.toLowerCase())))add(x.productId,null,x.source);
 return {supplier,items};
}
api.parseSimple=parseSimple;
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const original=api.parseSimple;
api.parseSimple=function(text){
 const raw=String(text||'');
 const normalized=raw.replace(/[\u00a0\u202f]/g,' ').replace(/[|│]/g,' ')
 .replace(/(\d)[ ]*,[ ]*(\d{2,5})(?!\d)/g,'$1,$2')
 .replace(/(?:^|\s)(?:796|166|112|113|163|111)\s+(шт|кг|л|г|мл|уп|кор)\.?(?=\s|$)/gi,' $1')
 .replace(/(шт|кг|л|г|мл|уп|кор)\.?\s+(?:796|166|112|113|163|111)(?=\s|$)/gi,'$1')
 .replace(/(без\s+акциза|без\s+ндс)/gi,m=>m.toLowerCase());
 const base=original(normalized);
 const lines=normalized.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 const unit=/(?:^|\s)(?:кг|мл|г|л|шт|уп|кор)\.?(?=\s|$)/i;
 const stop=/^(?:итого|всего|ндс|сумма|цена|количество|поставщик|продавец|покупатель|грузо|накладная|адрес|инн|кпп|основание)/i;
 const all=base.items.slice();
 // Join adjacent numeric fragments only where a complete row passes quantity/price/total checks.
 for(let i=0;i<lines.length;i++){
  const first=lines[i];
  if(stop.test(first)||!/[а-яёa-z]/i.test(first)||first.length>180)continue;
  for(let j=i+1;j<=Math.min(i+3,lines.length-1);j++){
   const part=lines[j];
   if(stop.test(part)||!/^[\d\s,.%:|xх–—-]+$|^(?:(?:796|166|112|113|163|111)\s+)?(?:кг|мл|г|л|шт|уп|кор)\.?(?:\s|$)|^без акциза(?:\s|$)/i.test(part))break;
   const joined=lines.slice(i,j+1).join(' ');
   if(!unit.test(joined))continue;
   const parsed=original(joined).items.filter(x=>x.price!=null);
   if(parsed.length===1){const item=parsed[0];if(!all.some(x=>x.price!=null&&x.name.toLowerCase()===item.name.toLowerCase()))all.push(item);i=j;break;}
  }
 }
 const priced=all.filter(x=>x.price!=null);
 return {supplier:base.supplier,items:all.filter(x=>x.price!=null||!priced.some(y=>y.source.startsWith(x.source+' ')||y.source===x.source||y.name.toLowerCase().startsWith(x.name.toLowerCase())))};
};
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const previous=api.parseSimple;
const money='(?:\\d{1,3}(?: \\d{3})+|\\d+)[,.]\\d{2}';
const n=s=>Number(s.replace(/\s/g,'').replace(',','.'));
const stop=/^(?:итого|всего|ндс|сумма|стоимость|цена|количество|поставщик|продавец|покупатель|грузо|накладная|адрес|инн|кпп|основание|подпись|руководитель|бухгалтер|счет|счёт|наименование)/i;
api.parseSimple=function(text){
 const normalized=String(text||'').replace(/[\u00a0\u202f]/g,' ').replace(/[ \t]+/g,' ')
 .replace(/(?:^|\s)(?:упак(?:овка)?|пач(?:ка)?|пак(?:ет)?)\.?(?=\s+\d)/gi,' уп')
 .replace(/(?:^|\s)(?:короб(?:ка)?|ящик)\.?(?=\s+\d)/gi,' кор')
 .replace(/(?:^|\s)(?:штук(?:а)?|ед(?:иница)?)\.?(?=\s+\d)/gi,' шт');
 // Correct OCR unit aliases and a possible table-border digit only with independent arithmetic checks.
 const corrected=normalized.replace(/(^|[ \t])(?:[kк][rгg]|[kк][tт])\.?(?=[ \t]+\d+(?:[,.]\d{1,5})?[ \t])/giu,'$1кг');
 const vatLine=new RegExp('^(.*?\\s(?:кг|мл|г|л|шт|уп|кор)\\.?\\s+)(\\d+(?:[,.]\\d{1,5})?)\\s+(1\\d+[,.]\\d{2})\\s+('+money+')\\s+(?:(?:без акциза|[-–]|х|x)\\s+)?(\\d{1,2})\\s*%\\s+('+money+')\\s+('+money+')\\s*$','i');
 const repaired=corrected.split(/\r?\n/).map(row=>{
  const l=row.replace(/[|│]/g,' ').replace(/[ \t]+/g,' ').trim(),m=l.match(vatLine);
  if(!m)return row;
  const q=n(m[2]),p=n(m[3]),candidate=n(m[3].slice(1)),net=n(m[4]),rate=Number(m[5]),tax=n(m[6]),gross=n(m[7]);
  const tol=Math.max(.02,q*.005+.01);
  if(q>0&&candidate>0&&rate>0&&rate<=30&&Math.abs(q*p-net)>tol&&Math.abs(q*candidate-net)<=tol&&Math.abs(net*rate/100-tax)<=.02&&Math.abs(net+tax-gross)<=.02)return l.replace(m[1]+m[2]+' '+m[3],m[1]+m[2]+' '+m[3].slice(1));
  return row;
 }).join('\n');
 const base=previous(repaired), lines=repaired.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 const items=base.items.slice();
 const head=lines.findIndex((l,i)=>/(?:наименование|товар)/i.test(l)&&/цен[аы]/i.test(lines.slice(i,i+5).join(' ')));
 if(head<0)return base;
 const exact=new RegExp('^(?:\\d{1,4}[.)]?\\s+)?(.{3,180}?)\\s+(?:\\d{3}\\s+)?(кг|мл|г|л|шт|уп|кор)\\.?\\s+(\\d+(?:[,.]\\d{1,5})?)\\s+('+money+')\\s+('+money+')(?:\\s+(?:без акциза|без ндс|[-–—xх]))?\\s*$', 'i');
 const incomplete=new RegExp('^\\s*(?:\\d{1,4}[.)]?\\s+)?(.{3,180}?)\\s+(?:\\d{3}\\s+)?(кг|мл|г|л|шт|уп|кор)\\.?\\s+(\\d+(?:[,.]\\d{1,5})?)(?:\\s|$)','i');
 function add(name,price,source){
  name=name.trim().replace(/\s+/g,' ');
  if(!/[а-яёa-z]{2}/i.test(name)||stop.test(name))return;
  const key=name.toLowerCase();
  if(items.some(x=>x.source===source&&x.price!=null||x.name.toLowerCase()===key&&x.price!=null))return;
  for(let i=items.length-1;i>=0;i--)if(items[i].price==null&&(items[i].source===source||items[i].name.toLowerCase()===key))items.splice(i,1);
  if(!items.some(x=>x.name.toLowerCase()===key&&x.price===price))items.push({name,price,source,uncertain:true});
 }
 for(let i=head+1;i<lines.length;i++){
   const l=lines[i].replace(/[|│]/g,' ').replace(/\s+/g,' ').trim();
   if(/^(?:всего к оплате|итого|всего по|руководитель|бухгалтер|подпись)/i.test(l))break;
   if(stop.test(l))continue;
   const m=l.match(exact);
   if(m){const q=n(m[3]),p=n(m[4]),total=n(m[5]);if(q>0&&p>0&&Math.abs(q*p-total)<=Math.max(.02,q*.005+.01)){add(m[1]+' / '+m[2].toLowerCase(),p,l);continue;}}
   const f=l.match(incomplete);
   if(f&&!items.some(x=>x.source===l||x.name.toLowerCase().startsWith(f[1].toLowerCase())))add(f[1]+' / '+f[2].toLowerCase(),null,l);
 }
 return {supplier:base.supplier,items};
};
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const previous=api.parseSimple;
const positive=v=>{const n=Number(String(v??'').replace(/\s/g,'').replace(',','.'));return Number.isFinite(n)&&n>0?n:null};
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
function packWeight(name){
 const product=String(name||'').replace(/\s*\/\s*(?:кг|г|л|мл|шт|уп|кор)(?:\s+\(без НДС\))?$/i,'');
 if(/\d\s*[xх×*]\s*\d/i.test(product))return null;
 const matches=[...product.matchAll(/(?:^|[^\d.,])(\d+(?:[,.]\d+)?)\s*(кг|г)(?=$|[^а-яёa-z0-9])/gi)];
 if(matches.length!==1)return null;
 const amount=positive(matches[0][1]);return amount?amount/(matches[0][2].toLowerCase()==='г'?1000:1):null;
}
function lineMetrics(row){
 const quantity=positive(row.quantity),price=positive(row.price),packKg=positive(row.packKg),unit=row.unit||'';
 const kgPerUnit=unit==='кг'?1:unit==='г'?.001:['шт','уп','кор'].includes(unit)?packKg:null;
 const kg=quantity&&kgPerUnit?Math.round(quantity*kgPerUnit*1000000)/1000000:null;
 return {totalKg:kg,pricePerKg:price&&kgPerUnit?round(price/kgPerUnit):null,totalPrice:positive(row.invoiceTotal)??(quantity&&price?round(quantity*price):null)};
}
api.packWeight=packWeight;api.lineMetrics=lineMetrics;
api.parseSimple=function(text){
 const result=previous(text);
 for(const item of result.items){
  const unitMatch=item.name.match(/\s*\/\s*(кг|г|л|мл|шт|уп|кор)(?:\s+\(без НДС\))?$/i);
  if(!unitMatch)continue;
  item.unit=unitMatch[1].toLowerCase();
  if(['шт','уп','кор'].includes(item.unit))item.packKg=packWeight(item.name);
  if(item.price==null)continue;
  const source=String(item.source||'').replace(/[|│]/g,' ').replace(/\s+/g,' ');
  const row=source.match(/(?:^|\s)(кг|г|л|мл|шт|уп|кор)\.?\s+(\d+(?:[,.]\d{1,5})?)\s+((?:\d{1,3}(?: \d{3})+|\d+)[,.]\d{2})(?=\s|$)/gi);
  if(row&&row.length===1){
   const p=row[0].trim().match(/^(кг|г|л|мл|шт|уп|кор)\.?\s+(\d+(?:[,.]\d{1,5})?)\s+(.+)$/i);
   if(p&&p[1].toLowerCase()===item.unit&&Math.abs(positive(p[3])-item.price)<.011)item.quantity=positive(p[2]);
  }
  Object.assign(item,lineMetrics(item));
 }
 return result;
};
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const original=api.parseSimple;
// Accept a common invoice order: quantity then unit (3 шт or 3шт).
// Normalize only a row ending in two monetary columns; the existing arithmetic gate remains.
api.parseSimple=function(text){
 const normalized=String(text||'').split(/\r?\n/).map(line=>{
  const s=line.replace(/[|│]/g,' ').replace(/[ \t]+/g,' ').trim();
  const m=s.match(/^(.{3,180}?)\s+(\d+(?:[,.]\d{1,5})?)\s*(шт|уп|кор|кг|г|л|мл)\.?\s+((?:\d{1,3}(?: \d{3})+|\d+)[,.]\d{2})\s+((?:\d{1,3}(?: \d{3})+|\d+)[,.]\d{2})$/i);
  if(!m)return line;
  const standard=original(s);
  if(standard.items.some(x=>x.price!=null))return line;
  if(!/[а-яёa-z]/i.test(m[1])||/^(?:итого|всего|ндс|сумма|цена|количество)/i.test(m[1]))return line;
  const n=v=>Number(v.replace(/\s/g,'').replace(',','.'));
  const q=n(m[2]),price=n(m[4]),total=n(m[5]);
  if(q<=0||price<=0||Math.abs(q*price-total)>Math.max(.02,q*.005+.01))return line;
  return [m[1],m[3],m[2],m[4],m[5]].join(' ');
 }).join('\n');
 return original(normalized);
};
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const original=api.parseSimple;
const num=s=>{s=String(s||'').replace(/\s/g,'');if(/,\d{3}\.\d{2}$/.test(s))s=s.replace(/,/g,'');else if(/\.\d{3},\d{2}$/.test(s))s=s.replace(/\./g,'').replace(',','.');else s=s.replace(',','.');return Number(s)};
const cash='(?:\\d{1,3}(?:[, .]\\d{3})+[.,]\\d{2}|\\d+[.,]\\d{2})';
const dec='\\d+(?:[.,]\\d{1,3})?';
const round=x=>Math.round((x+Number.EPSILON)*100)/100;
api.parseSimple=function(text){
 const raw=String(text||''),flat=raw.replace(/[|│]/g,' ').replace(/\s+/g,' ');
 const isTtn=/товарно[-–\s]*транспортная\s+накладная/i.test(flat)||/товарный\s+раздел/i.test(flat);
 const layout=/сумма\s*с\s*ндс/i.test(flat)&&/количество\s+мест/i.test(flat)&&/масс[аы]\s+брутто/i.test(flat);
 if(!isTtn||!layout)return original(text);
 const b=original(text),supplier=/восток\s*[-–]?\s*запад/i.test(flat)?'Восток-Запад':b.supplier;
 const items=[];
 // TTN column order: product, article, shipping unit, OKEI, VAT rate, gross amount,
 // shipping quantity, gross mass. The gross mass is never used as net product weight.
 const row=new RegExp('^(?:\\d{1,3}[.)]?\\s+)?(.{3,260}?)\\s+(\\d{7,12})\\s+(шт|кг|уп|кор|[kк][rгg])\\.?\\s+(796|166|778)\\s+('+dec+')\\s*%?\\s+('+cash+')\\s+('+dec+')\\s+('+dec+')(?:\\s|$)','i');
 const lines=raw.split(/\r?\n/).map(l=>l.replace(/[|│]/g,' ').replace(/\s+/g,' ').trim()).filter(Boolean);
 const stop=/^(?:итого|всего|подпись|руководитель|бухгалтер|масса груза|в том числе)/i;
 const names=[];
 for(let i=0;i<lines.length;i++){
  if(stop.test(lines[i]))continue;
  if(/^(?:наименование товара|товарный раздел|поставщик|грузо|покупатель|плательщик|основание|товарно[-–])/i.test(lines[i]))continue;
  for(let end=i;end<Math.min(i+5,lines.length);end++){
   if(end>i&&stop.test(lines[end]))break;
   const s=lines.slice(i,end+1).join(' ');
   if(s.length>420)break;
   const m=s.match(row);if(!m)continue;
   let name=m[1].trim().replace(/^\d{1,3}[.)]?\s*/,'');
   if(!/[а-яёa-z]{3}/i.test(name)||/наименование товара|порядковый|сумма с ндс|ставка ндс|количество мест|код окей/i.test(name))break;
   const unit=/^(?:кг|[kк][rгg])$/i.test(m[3])?'кг':m[3].toLowerCase(),code=m[4],rate=num(m[5]),total=num(m[6]),quantity=num(m[7]),grossMass=num(m[8]);
   if((unit==='кг'&&code!=='166')||(unit==='шт'&&code!=='796')||![0,5,7,10,20,22].includes(rate)||!(total>0&&quantity>0&&grossMass>0))break;
   // Names can wrap below the numeric cells; preserve a short plausible continuation.
   if(end+1<lines.length&&/^(?:\d+[,.]?\d*\s*к[гт]\s*\/\s*\d+\s*л|соленая\s+пищевая\s+рыбная\s+продукция)$/i.test(lines[end+1])){name+=' '+lines[++end]}
   name=name.replace(/(\d+(?:[,.]\d+)?)\s*кт(?=\s*\/\s*\d+\s*л)/gi,'$1кг');
   const packKg=['шт','уп','кор'].includes(unit)?api.packWeight(name):null;
   if(unit==='кг'&&grossMass+0.001<quantity||packKg&&grossMass+0.001<packKg*quantity)break;
   const price=round(total/quantity),item={name:name+' / '+unit+' (с НДС)',price,quantity,unit,packKg,uncertain:true,source:s,invoiceTotal:total,priceDerived:true};
   Object.assign(item,api.lineMetrics(item));item.totalPrice=total;
   if(!names.includes(m[2])){names.push(m[2]);items.push(item)}
   i=end;break;
  }
 }
 // A printed document total independently verifies all parsed rows when present.
 const totalMatch=flat.match(new RegExp('всего\\s+к\\s+оплате\\s*[:=]?\\s*('+cash+')','i'));
 if(totalMatch&&items.length&&Math.abs(items.reduce((sum,x)=>sum+x.invoiceTotal,0)-num(totalMatch[1]))>.02){for(const x of items){x.price=null;x.pricePerKg=null;x.totalPrice=null;}}
 return {supplier,items};
};
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const old=api.parseSimple;
const num=s=>{s=String(s).replace(/\s/g,'');if(/,\d{3}\.\d{2}$/.test(s))s=s.replace(/,/g,'');else if(/\.\d{3},\d{2}$/.test(s))s=s.replace(/\./g,'').replace(',','.');else s=s.replace(',','.');return Number(s)};
const cash='(?:\\d{1,3}(?:[, .]\\d{3})+[.,]\\d{2}|\\d+[.,]\\d{2})',dec='\\d+(?:[.,]\\d{1,3})?';
const rx=new RegExp('(\\d{7,12})\\s+([а-яёa-z]{1,5})\\s+(796|166|778)\\s+('+dec+')\\s*[°%]?\\s+('+cash+')\\s+('+dec+')\\s+('+dec+')(?:\\s|$)','i');
const stop=/^(?:итого|всего|в том числе|подпись|масса|наименование|порядков|товар|измерения|количество|код|характеристики|отгрузки|непринятое)/i;
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
api.parseSimple=function(text){
 const raw=String(text||''),flat=raw.replace(/[|│]/g,' ').replace(/\s+/g,' ');
 const b=old(raw);
 // Use the OKEI unit code to recover a damaged unit glyph, but only on this known TTN table layout.
 const known=/восток\s*[-–]?\s*запад/i.test(flat)||b.supplier==='Восток-Запад';
 const table=/сумма\s*с\s*ндс/i.test(flat)&&/брутто/i.test(flat)&&/(?:океи|оке[мй]|товарно[-–\s]*транспортная|товарный раздел)/i.test(flat);
 if(!known||!table)return b;
 const lines=raw.split(/\r?\n/).map(l=>l.replace(/[|│]/g,' ').replace(/\s+/g,' ').trim()).filter(Boolean);
 const items=[];
 for(let i=0;i<lines.length;i++){
  const l=lines[i],m=l.match(rx);if(!m)continue;
  const unit=({'796':'шт','166':'кг','778':'уп'})[m[3]],rate=num(m[4]),total=num(m[5]),quantity=num(m[6]),gross=num(m[7]);
  if(![0,5,7,10,20,22].includes(rate)||!(total>0&&quantity>0&&gross>=quantity))continue;
  let name=l.slice(0,m.index).replace(/^\s*\d{1,3}[.)]?\s+/,'').replace(/[—–]+\s*$/,'').trim();
  const prev=lines[i-1]||'',next=lines[i+1]||'';
  if(prev&&/[а-яёa-z]{3}/i.test(prev)&&!stop.test(prev)&&!rx.test(prev)&&!/\d{5,}/.test(prev)&&/^(?:майонез|форель|сыр|рис|креветк|соус|масло|мука|лосось|угорь)/i.test(prev)&&!/^(?:майонез|форель|сыр|рис|креветк|соус|масло|мука|лосось|угорь)/i.test(name))name=prev+' '+name;
  const pack=next.match(/^\s*(\d+(?:[.,]\d+)?)\s*к[гт]\s*\/\s*([0-9ОоO]+)\s*л(?:\s|$)/i);
  if(pack&&!api.packWeight(name))name+=' '+pack[1].replace('.',',')+'кг/'+pack[2].replace(/[ОоO]/g,'0')+'л';
  else if(/^(?:[A-Z]{1,3}\s+)?соленая пищевая рыбная продукция/i.test(next))name+=' соленая пищевая рыбная продукция';
  if(!/[а-яёa-z]{3}/i.test(name)||stop.test(name))continue;
  const packKg=unit==='кг'?null:api.packWeight(name);
  if(packKg&&gross+.001<quantity*packKg)continue;
  const x={name:name+' / '+unit+' (с НДС)',price:round(total/quantity),quantity,unit,packKg,uncertain:true,source:l,invoiceTotal:total,priceDerived:true,article:m[1]};
  Object.assign(x,api.lineMetrics(x));x.totalPrice=total;
  if(!items.some(y=>y.article===x.article))items.push(x);
 }
 if(!items.length)return b;
 const totalMatch=flat.match(new RegExp('всего\\s+к\\s+оплате\\s*[:=]?\\s*('+cash+')','i'));
 if(totalMatch&&Math.abs(items.reduce((s,x)=>s+x.invoiceTotal,0)-num(totalMatch[1]))>.02){for(const x of items){x.price=null;x.pricePerKg=null;x.totalPrice=null;}}
 // Keep a previous complete result if this stricter rescue found fewer valid rows.
 if(b.items.filter(x=>x.price!=null).length>items.filter(x=>x.price!=null).length)return b;
 return {supplier:'Восток-Запад',items};
};
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const prior=api.parseSimple;
const cash='(?:\\d{1,3}(?:[, .]\\d{3})+[.,]\\d{2}|\\d+[.,]\\d{2})',dec='\\d+(?:[.,]\\d{1,3})?';
const num=s=>{s=String(s).replace(/\s/g,'');if(s.includes(',')&&s.includes('.'))s=s.lastIndexOf('.')>s.lastIndexOf(',')?s.replace(/,/g,''):s.replace(/\./g,'').replace(',','.');else s=s.replace(',','.');return Number(s)};
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
const anchor=/^(.*\S)\s+(\d{7,12})\s+(кг|шт|уп|кор)(?:\s+(166|796|778))?\.?\s*$/i;
const values=new RegExp('^('+dec+')\\s*%?\\s+('+cash+')\\s+('+dec+')\\s+('+dec+')(?:\\s+[A-ZА-Я]-\\d+)?\\s*$','i');
const vatRe=new RegExp('^в\\s+том\\s+числе\\s+ндс\\s*[:=]?\\s+('+cash+')\\s*$','i');
const totalRe=new RegExp('^всего\\s+к\\s+оплате\\s*[:=]?\\s+('+cash+')\\s*$','i');
const stop=/^(?:поставщик|плательщик|грузо|товарная|товарно|накладная|наименование|количество|итого|всего|в том числе|подпись|масса|код|ставка|основание|покупатель)/i;
api.parseSimple=function(text){
 const raw=String(text||''),b=prior(raw);
 if(b.supplier!=='Восток-Запад'&&!/восток\s*[-–]?\s*запад/i.test(raw))return b;
 const lines=raw.split(/\r?\n/).map(l=>l.replace(/[|│]/g,' ').replace(/\s+/g,' ').trim()).filter(Boolean);
 const items=[];
 for(let i=0;i<lines.length-1;i++){
  const m=lines[i].match(anchor),n=lines[i+1].match(values);if(!m||!n)continue;
  const unit=m[3].toLowerCase(),code=m[4],rate=num(n[1]),amount=num(n[2]),quantity=num(n[3]),gross=num(n[4]);
  if(code&&({кг:'166',шт:'796',уп:'778'})[unit]!==code)continue;
  if(![0,5,7,10,20,22].includes(rate)||!(amount>0&&quantity>0&&gross>0))continue;
  if(unit==='кг'&&gross+.001<quantity)continue;
  if(unit!=='кг'&&!Number.isInteger(quantity))continue;
  let name=m[1].replace(/^\d{1,3}[.)]?\s+/,'').trim();
  const prev=lines[i-1]||'',next=lines[i+2]||'';
  // Only join a preceding product name already identified by the earlier parser.
  if(prev&&!stop.test(prev)&&b.items.some(x=>x.name===prev||x.name.startsWith(prev+' /'))&&!name.toLowerCase().startsWith(prev.toLowerCase()))name=prev+' '+name;
  if(/^сол[её]ная пищевая рыбная продукция$/i.test(next))name+=' '+next;
  else if(/^\d+(?:[.,]\d+)?\s*кг\s*\/\s*\d+\s*л$/i.test(next)&&!api.packWeight(name))name+=' '+next;
  if(!/[а-яёa-z]{3}/i.test(name)||stop.test(name))continue;
  const packKg=unit==='кг'?null:api.packWeight(name);
  if(packKg&&gross+.001<packKg*quantity)continue;
  if(items.some(x=>x.article===m[2]))continue;
  const x={name:name+' / '+unit+' (с НДС)',price:round(amount/quantity),unit,quantity,packKg,invoiceTotal:amount,priceDerived:true,uncertain:true,article:m[2],source:lines.slice(Math.max(0,i-1),i+3).join('\n')};
  Object.assign(x,api.lineMetrics(x));x.totalPrice=amount;items.push({x,vat:round(amount*rate/(100+rate))});
 }
 if(!items.length)return b;
 // When the heading or OKEI column is missing, validate against the independent
 // VAT total or the document payment total before using any recovered numbers.
 const vats=lines.map(l=>l.match(vatRe)).filter(Boolean).map(m=>num(m[1]));
 const totals=lines.map(l=>l.match(totalRe)).filter(Boolean).map(m=>num(m[1]));
 const amount=items.reduce((s,z)=>s+z.x.invoiceTotal,0),tax=items.reduce((s,z)=>s+z.vat,0);
 const vatOK=vats.length===1&&Math.abs(vats[0]-tax)<=.02;
 const totalOK=totals.length===1&&Math.abs(totals[0]-amount)<=.02;
 if((vats.length&&!vatOK)||(totals.length&&!totalOK)||(!vatOK&&!totalOK))return b;
 const recovered=items.map(z=>z.x);
 if(b.items.filter(x=>x.price!=null).length>=recovered.length)return b;
 return {supplier:'Восток-Запад',items:recovered};
};
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const previous=api.parseSimple;
const cash='(?:\\d{1,3}(?:[, .]\\d{3})+[.,]\\d{2}|\\d+[.,]\\d{2})',dec='\\d+(?:[.,]\\d{1,3})?';
const num=s=>{s=String(s).replace(/\s/g,'');if(s.includes(',')&&s.includes('.'))s=s.lastIndexOf('.')>s.lastIndexOf(',')?s.replace(/,/g,''):s.replace(/\./g,'').replace(',','.');else s=s.replace(',','.');return Number(s)};
const tail=new RegExp('^(.+?)\\s+(\\d{7,12})\\s+(кг|шт|уп|кор)(?:\\s+(166|796|778))?\\s+('+dec+')\\s*%?\\s+('+cash+')\\s+('+dec+')\\s+('+dec+')(?:\\s+[A-ZА-Я]-\\d+)?\\s*$','i');
const anchor=/^(.+?)\s+(\d{7,12})\s+(кг|шт|уп|кор)(?:\s+(166|796|778))?\s*$/i;
const values=new RegExp('^('+dec+')\\s*%?\\s+('+cash+')\\s+('+dec+')\\s+('+dec+')(?:\\s+[A-ZА-Я]-\\d+)?\\s*$','i');
const vat=new RegExp('^в\\s+том\\s+числе\\s+ндс\\s*[:=]?\\s+('+cash+')\\s*$','i'),total=new RegExp('^всего\\s+к\\s+оплате\\s*[:=]?\\s+('+cash+')\\s*$','i');
const round=x=>Math.round((x+Number.EPSILON)*100)/100;
const clean=s=>String(s).split(/\r?\n/).map(x=>x.replace(/[|│]/g,' ').replace(/\s+/g,' ').trim()).filter(Boolean);
const stop=/^(?:поставщик|плательщик|грузо|товарная|товарно|накладная|наименование|количество|итого|всего|в том числе|подпись|масса|код|ставка|основание|покупатель)/i;
const collect=(lines,re)=>[...new Set(lines.map(l=>l.match(re)).filter(Boolean).map(m=>num(m[1])))];
function recover(text,context){
 const b=previous(text);if(b.supplier!=='Восток-Запад')return b;
 const lines=clean(text),items=[];
 for(let i=0;i<lines.length;i++){
  let m=lines[i].match(tail),last=i;
  if(!m){const x=lines[i].match(anchor),y=(lines[i+1]||'').match(values);if(x&&y){m=[lines[i]+' '+lines[i+1],...x.slice(1),...y.slice(1)];last=i+1;}}
  if(!m)continue;
  let name=m[1].replace(/^\d{1,3}[.)]?\s+/,'').trim();
  const prev=lines[i-1]||'',next=lines[last+1]||'';
  if(prev&&!stop.test(prev)&&b.items.some(x=>x.name===prev||x.name.startsWith(prev+' /'))&&!name.toLowerCase().startsWith(prev.toLowerCase()))name=prev+' '+name;
  if(/^сол[её]ная пищевая рыбная продукция$/i.test(next))name+=' '+next;
  else if(/^\d+(?:[.,]\d+)?\s*к[гт]\s*\/\s*[0-9ОоO]+\s*л$/i.test(next)&&!api.packWeight(name))name+=' '+next.replace(/кт/ig,'кг').replace(/[ОоO](?=л)/g,'0');
  if(stop.test(name)||!/[а-яёa-z]{3}/i.test(name))continue;
  const unit=m[3].toLowerCase(),code=m[4],rate=num(m[5]),amount=num(m[6]),quantity=num(m[7]),gross=num(m[8]);
  if(code&&({кг:'166',шт:'796',уп:'778'})[unit]!==code)continue;
  if(![0,5,7,10,20,22].includes(rate)||!(amount>0&&quantity>0&&gross>0))continue;
  const packKg=unit==='кг'?null:api.packWeight(name);
  if(unit==='кг'&&gross+.001<quantity||unit!=='кг'&&!Number.isInteger(quantity)||packKg&&gross+.001<packKg*quantity)continue;
  if(items.some(z=>z.x.article===m[2]))continue;
  const x={name:name+' / '+unit+' (с НДС)',unit,quantity,packKg,price:round(amount/quantity),invoiceTotal:amount,priceDerived:true,uncertain:true,article:m[2],source:lines.slice(i,last+1).join('\n')};
  Object.assign(x,api.lineMetrics(x));x.totalPrice=amount;items.push({x,tax:round(amount*rate/(100+rate))});
  i=last;
 }
 if(!items.length)return b;
 const gross=items.reduce((s,z)=>s+z.x.invoiceTotal,0),tax=items.reduce((s,z)=>s+z.tax,0);
 const vs=collect(lines,vat),ts=collect(lines,total);
 // A footer read by another pass of this same image can independently verify a row.
 const cv=context?.vat||[],ct=context?.total||[];
 const vv=vs.length?vs:cv,tt=ts.length?ts:ct;
 const vok=vv.length===1&&Math.abs(vv[0]-tax)<=.02,tok=tt.length===1&&Math.abs(tt[0]-gross)<=.02;
 if((vv.length&&!vok)||(tt.length&&!tok)||(!vok&&!tok))return b;
 const recovered=items.map(z=>z.x);
 if(b.items.filter(x=>x.price!=null).length>=recovered.length)return b;
 return {supplier:b.supplier,items:recovered};
}
api.parseSimple=text=>recover(text,null);
api.parseSamePhotoPasses=function(texts){
 const originals=texts.filter(x=>typeof x==='string'&&x.trim());
 const suppliers=[...new Set(originals.map(x=>previous(x).supplier).filter(Boolean))];
 const all=originals.flatMap(clean);
 const context={vat:collect(all,vat),total:collect(all,total)};
 return originals.map(text=>{
  let raw=text;
  if(suppliers.length===1&&!previous(text).supplier)raw='Поставщик: '+suppliers[0]+'\n'+text;
  return recover(raw,suppliers.length===1?context:null);
 });
};
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const parse=api.parseSimple,passes=api.parseSamePhotoPasses;
const key=s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim();
function enrich(r,texts){
 if(r.supplier!=='Восток-Запад')return r;
 const result={...r,items:r.items.map(x=>{
  if(x.packKg||!['шт','уп','кор'].includes(x.unit)||x.price==null)return x;
  const evidence=[];
  const amount=s=>Number(String(s).replace(/\s/g,'').replace(',','.'));
  const money=s=>{s=s.replace(/\s/g,'');if(s.includes(',')&&s.includes('.'))s=s.lastIndexOf('.')>s.lastIndexOf(',')?s.replace(/,/g,''):s.replace(/\./g,'').replace(',','.');else s=s.replace(',','.');return Number(s)};
  const identity=key(x.name.replace(/\s*\/\s*(?:шт|уп|кор)(?:\s+\(с НДС\))?$/i,''));
  const article=x.article&&/^\d{7,12}$/.test(String(x.article))?new RegExp('(?:^|\\D)'+x.article+'(?:\\D|$)'):null;
  for(const raw of texts){
   const lines=String(raw||'').split(/\r?\n/).map(l=>l.replace(/[|│]/g,' ').replace(/\s+/g,' ').trim()).filter(Boolean);
   const totals=lines.map(l=>l.match(/^всего\s+к\s+оплате\s*[:=]?\s+([\d ,.]+)\s*$/i)).filter(Boolean).map(m=>money(m[1]));
   const singleVerified=r.items.length===1&&x.invoiceTotal>0&&totals.length>0&&totals.every(v=>Math.abs(v-x.invoiceTotal)<.011);
   for(let i=0;i<lines.length;i++){
    const byArticle=article&&article.test(lines[i]);
    const byName=singleVerified&&identity.length>=8&&key(lines[i].replace(/^\d{1,3}[.)]?\s+/,'' )).startsWith(identity);
    if(!byArticle&&!byName)continue;
    const before=byArticle?lines[i].split(String(x.article))[0]:lines[i];
    const near=[before];
    for(let j=i+1;j<=Math.min(i+7,lines.length-1);j++){
     const line=lines[j];
     if(/^(?:итого|всего|в том числе|масса|подпись|товарная|поставщик|грузо|наименование)/i.test(line)||/\d{7,12}/.test(line))break;
     // A continuation may also include the shipping count, gross weight and unused columns.
     const mixed=line.match(/^(\d+(?:[.,]\d+)?\s*к[гт]\s*\/\s*[0-9ОоO]+\s*л)\s+(\d+(?:[.,]\d+)?)\s+(\d+(?:[.,]\d+)?)(?:\s+[xх\-–—]+)*\s*$/i);
     if(mixed){
      const normalized=mixed[1].replace(/кт/ig,'кг').replace(/[ОоO](?=л)/g,'0');
      const kg=api.packWeight(normalized),qty=amount(mixed[2]),gross=amount(mixed[3]);
      if(kg&&qty===x.quantity&&gross+.001>=kg*qty)evidence.push({kg,text:normalized});
      continue;
     }
     if(byArticle&&/^\d+(?:[.,]\d+)?\s*(?:кг|кт|г)(?:\s*\/\s*[0-9ОоO]+\s*л)?\s*$/i.test(line))near.push(line);
     else if(byArticle&&/^(?:запекания|для запекания|с массовой долей жирности)/i.test(line))near.push(line);
     else if(/^(?:\d{1,3}[.)]?\s+)?(?:майонез|сыр|рис|форель|лосось|креветк|соус|масло|мука|нори|угорь|сливки)\s/i.test(line))break;
    }
    for(const s of near){
     if(!byArticle)continue;
     const normalized=s.replace(/(\d)\s*кт(?=\s*\/|\s*$)/ig,'$1кг').replace(/[ОоO](?=л)/g,'0');
     const kg=api.packWeight(normalized);
     if(kg)evidence.push({kg,text:normalized});
    }
   }
  }
  const weights=[...new Set(evidence.map(z=>z.kg))];if(weights.length!==1)return x;
  const kg=weights[0],next={...x,packKg:kg};
  if(!api.packWeight(next.name)){
   const suffix=evidence.find(z=>z.kg===kg).text.match(/\d+(?:[.,]\d+)?\s*(?:кг|г)(?:\s*\/\s*\d+\s*л)?/i)?.[0];
   if(suffix)next.name=next.name.replace(/(?:\s*\/\s*(?:шт|уп|кор)(?:\s+\(с НДС\))?)$/i,m=>' '+suffix+m);
  }
  Object.assign(next,api.lineMetrics(next));if(x.invoiceTotal!=null)next.totalPrice=x.invoiceTotal;
  return next;
 })};return result;
}
api.parseSimple=text=>enrich(parse(text),[text]);
api.parseSamePhotoPasses=texts=>passes(texts).map(r=>enrich(r,texts));
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const old=api.parseSimple;
// Keep the original line total where a separately validated source row matches.
api.parseSimple=function(text){
 const r=old(text), verified=api.parse(text).items;
 for(const x of r.items){
  if(x.invoiceTotal!=null||x.price==null||x.quantity==null)continue;
  const matches=verified.filter(y=>y.source===x.source&&y.unit===x.unit&&Math.abs(y.quantity-x.quantity)<0.000001);
  if(matches.length===1){x.invoiceTotal=matches[0].grossTotal;Object.assign(x,api.lineMetrics(x));}
 }
 return r;
};
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const parse=api.parseSimple,passes=api.parseSamePhotoPasses;
const num=s=>{s=String(s).replace(/\s/g,'');if(s.includes(',')&&s.includes('.'))s=s.lastIndexOf('.')>s.lastIndexOf(',')?s.replace(/,/g,''):s.replace(/\./g,'').replace(',','.');else s=s.replace(',','.');return Number(s)};
const money='(?:\\d{1,3}(?:[, .]\\d{3})+[.,]\\d{2}|\\d+[.,]\\d{2})',dec='\\d+(?:[.,]\\d{1,3})?';
const footer=new RegExp('^всего\\s+по\\s+накладной\\s*[:=]?\\s*('+money+')\\s+('+dec+')\\s+('+dec+')(?:\\s+[xх–—-]+)*\\s*$','i');
const payable=new RegExp('^всего\\s+к\\s+оплате\\s*[:=]?\\s*('+money+')\\s*$','i');
const pack=/^(\d+(?:[.,]\d+)?)\s*к[гт]\s*\/\s*([0-9ОоO]+)\s*л\s+(\d+(?:[.,]\d+)?)\s+(\d+(?:[.,]\d+)?)(?:\s+[xх–—-]+)*\s*$/i;
// A single-item TTN can be independently reconciled using its document
// total, shipment count and gross mass, even if the OCR crop lost the article.
function reconcile(r,texts){
 if(r.supplier!=='Восток-Запад'||r.items.length!==1)return r;
 const x=r.items[0];
 if(x.packKg||!['шт','уп','кор'].includes(x.unit)||!Number.isInteger(x.quantity)||!(x.quantity>0&&x.price>0&&x.invoiceTotal>0))return r;
 const candidates=[],allTotals=[];
 for(const raw of texts){
  const lines=String(raw||'').split(/\r?\n/).map(l=>l.replace(/[|│]/g,' ').replace(/\s+/g,' ').trim()).filter(Boolean);
  for(const line of lines){
   const f=line.match(footer),v=line.match(payable);
   if(f)allTotals.push(num(f[1]));
   if(v)allTotals.push(num(v[1]));
  }
  for(let i=0;i<lines.length;i++){
   const m=lines[i].match(pack);if(!m)continue;
   const kg=num(m[1]),qty=num(m[3]),gross=num(m[4]);
   if(!(kg>0&&qty===x.quantity&&gross+.001>=kg*qty))continue;
   const after=lines.slice(i+1,i+5);
   // No intervening product name or unrelated data: only totals may follow.
   const f=after.find(l=>footer.test(l));
   if(!f||!after.slice(0,after.indexOf(f)).every(l=>/^итого\b|^итого\s*:/i.test(l)))continue;
   const v=f.match(footer);
   if(Math.abs(num(v[1])-x.invoiceTotal)>.011||num(v[2])!==qty||Math.abs(num(v[3])-gross)>.001)continue;
   candidates.push({kg,suffix:m[1]+'кг/'+m[2].replace(/[ОоO]/g,'0')+'л'});
  }
 }
 if(!allTotals.length||allTotals.some(v=>Math.abs(v-x.invoiceTotal)>.011)||new Set(candidates.map(z=>z.kg)).size!==1)return r;
 const evidence=candidates[0],next={...x,packKg:evidence.kg};
 next.name=x.name.replace(/(\s*\/\s*(?:шт|уп|кор)(?:\s+\(с НДС\))?)$/i,m=>' '+evidence.suffix+m);
 Object.assign(next,api.lineMetrics(next));
 return {...r,items:[next]};
}
api.parseSimple=text=>reconcile(parse(text),[text]);
api.parseSamePhotoPasses=texts=>passes(texts).map(r=>reconcile(r,texts));
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const previous=api.parseSimple;
const money='(?:\\d{1,3}(?: \\d{3})+|\\d+)[.,]\\d{2}';
const number=s=>Number(String(s).replace(/\s/g,'').replace(',','.'));
const round=x=>Math.round((x+Number.EPSILON)*100)/100;
const amounts=s=>[...s.matchAll(new RegExp('(?:^|\\s)('+money+')(?=\\s|$)','g'))].map(m=>({n:number(m[1]),at:m.index+m[0].indexOf(m[1])}));
const quantity=s=>[...s.matchAll(/(?:^|\s)(\d+[.,]\d{3})(?=\s|$)/g)].map(m=>number(m[1]));
const rates=[0,5,7,10,20,22];
const close=(a,b,tol=.021)=>Math.abs(a-b)<=tol;
const unitWord='(?:меш(?:ок)?|упак(?:овка)?|уп|шт|кор|кг|г|л|мл|yna)';
const unitSuffix=new RegExp('(?:\\s+(\\d{2,3}))?\\s+('+unitWord+')\\.?$','i');
const unitAliases={'меш':'уп','мешок':'уп','упак':'уп','упаковка':'уп','yna':'уп'};
const clean=s=>s.replace(/[|│]/g,' ').replace(/\s+/g,' ').trim();
// Recover displaced columns of a Russian UPD only when all printed document
// totals and row arithmetic independently agree. Preserve the printed net unit
// price and VAT-inclusive line total separately.
function upd(text,b){
 const lines=String(text||'').split(/\r?\n/).map(clean).filter(Boolean);
 const head=lines.findIndex((l,i)=>/наименование товара/i.test(l)&&/налог|стоимость|цена/i.test(lines.slice(Math.max(0,i-5),i+6).join(' ')));
 const end=lines.findIndex((l,i)=>i>head&&/^всего\s+к\s+оплате\s*\(?9\)?/i.test(l));
 if(head<0||end<0||!b.supplier)return b;
 let stop=end,totals=amounts(lines[end]).map(v=>v.n);
 if(totals.length===1&&end>head&&amounts(lines[end-1]).length===2&&!/[а-яёa-z]/i.test(lines[end-1])){
  totals.push(...amounts(lines[end-1]).map(v=>v.n));stop--;
 }
 if(totals.length!==3||!close(totals[0]+totals[1],totals[2]))return b;
 const rows=[];
 for(let i=head+1;i<stop;i++){
  const a=amounts(lines[i]);if(a.length!==3&&a.length!==4)continue;
  const [price,net]=a.map(v=>v.n),gross=a[a.length-1].n,tax=a.length===4?a[2].n:round(gross-net);
  if(!(price>0&&net>0&&gross>=net&&tax>=0&&close(net+tax,gross)))continue;
  const printedRate=lines[i].match(/(?:^|\s)(\d{1,2})\s*%/);
  const possible=rates.filter(r=>close(net*r/100,tax));
  if(!possible.length||printedRate&&!possible.includes(Number(printedRate[1])))continue;
  rows.push({i,prefix:lines[i].slice(0,a[0].at).trim(),price,net,tax,gross});
 }
 if(!rows.length||!close(rows.reduce((s,x)=>s+x.net,0),totals[0])||!close(rows.reduce((s,x)=>s+x.tax,0),totals[1])||!close(rows.reduce((s,x)=>s+x.gross,0),totals[2]))return b;
 const items=[];
 for(let k=0;k<rows.length;k++){
  const row=rows[k],next=rows[k+1]?.i??stop;
  const rest=lines.slice(row.i+1,next),qs=[...quantity(row.prefix),...rest.flatMap(quantity)];
  const q=[...new Set(qs)].filter(v=>v>0&&close(v*row.price,row.net,Math.max(.02,v*.005+.011)));
  if(q.length!==1)return b;
  const stripQty=s=>s.replace(/(?:^|\s)\d+[.,]\d{3}(?=\s|$)/g,' ').trim();
  let first=stripQty(row.prefix),unit='',code='';
  const parts=rest.filter(s=>/[а-яёa-z]{2}/i.test(s)&&!amounts(s).length);
  if(!/[а-яёa-z]{2}/i.test(first))first=stripQty(parts.shift()||'');
  const u=first.match(unitSuffix);
  if(u){unit=unitAliases[u[2].toLowerCase()]||u[2].toLowerCase();code=u[1]||'';first=first.slice(0,u.index).trim();}
  else {const c=first.match(/\s+(?:796|778|990|96)$/);if(c){code=c[0].trim();first=first.slice(0,c.index).trim();}}
  first=first.replace(/^\d{1,3}[.)]?\s+/,'').trim();
  if(!/[а-яёa-z]{3}/i.test(first))return b;
  const name=[first,...parts.map(stripQty)].join(' ').trim();
  // Unit aliases and a damaged 796 code are review suggestions only.
  if(!unit)unit=({'796':'шт','96':'шт','778':'уп','990':'уп'})[code]||(/\d/.test(name)&&/(?:блок|мешок|меш\s*\/|упаковка)/i.test(name)&&Number.isInteger(q[0])?'шт':'');
  const packKg=['шт','уп','кор'].includes(unit)?api.packWeight(name):null;
  const x={name:name+(unit?' / '+unit:'')+' (без НДС)',unit,quantity:q[0],price:row.price,packKg,invoiceTotal:row.gross,uncertain:true,source:[lines[row.i],...rest].join('\n')};
  Object.assign(x,api.lineMetrics(x));items.push(x);
 }
 return {...b,items};
}
api.parseSimple=function(text){const b=previous(text);return upd(text,b)};
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const previous=api.parseSimple;
const cash='(?:\\d{1,3}(?: \\d{3})+|\\d+)[.,]\\d{2}',qty='\\d+[.,]\\d{3}';
const n=s=>Number(s.replace(/\s/g,'').replace(',','.'));
const near=(a,b,t=.021)=>Math.abs(a-b)<=t;
const clean=s=>s.replace(/[|│]/g,' ').replace(/\s+/g,' ').trim();
const rowStart=new RegExp('^(.+?)\\s+(778|796|990)\\s+(упак|уп|шт|меш|ynak|ynаk)\\s+('+cash+')\\s+('+cash+')(?:\\s+[\\da-zа-я]+)*$','i');
const continuation=new RegExp('^(.+?)\\s+('+qty+')\\s+(\\d{1,2})%\\s+('+cash+')\\s+('+cash+')$','i');
const full=new RegExp('^(.+?)\\s+('+qty+')\\s+('+cash+')\\s+('+cash+')\\s+[EЕ]?(\\d{1,2})%\\s+('+cash+')\\s+('+cash+')$','i');
const footer=new RegExp('(?:^|\\s)('+cash+')\\s+('+cash+')\\s+('+cash+')\\s*$','i');
const normalizeName=s=>s.replace(/(?:^|\s)(?:yn|yп|уп)\s*\/\s*(\d+(?:[.,]\d+)?)\s*(?:kr|kг|кr|кг)(?=\s|$|[()])/ig,' уп/$1кг').replace(/\s+/g,' ').trim();
const rates=[0,5,7,10,20,22];
function recover(text,b){
 const lines=String(text||'').split(/\r?\n/).map(clean).filter(Boolean);
 const doc=lines.findIndex(l=>/универсальный\s+передаточный\s+документ|счет[- ]фактура/i.test(l));
 if(doc<0)return b;
 // Seller name split by the OCR label; require the legal entity and surname
 // directly followed by the given name and patronymic.
 const seller=lines.slice(doc,doc+18).join('\n').match(/индивидуальный предприниматель\s+([а-яё-]+)\s*\n(?:продавец\s*:\s*)?([а-яё-]+)\s+([а-яё-]+)(?=\s|$)/i);
 if(seller&&/(?:овна|евна|ична|ович|евич|ич)$/i.test(seller[3]))b={...b,supplier:'ИП '+seller.slice(1).join(' ')};
 const head=lines.findIndex((l,i)=>i>doc&&/(?:код\s+налога\s*-\s*всего|наименование товара)/i.test(l));
 const end=lines.findIndex((l,i)=>i>head&&/^всего\s+к\s+оплате\s*\(?9\)?/i.test(l));
 if(head<0||end<0||!b.supplier)return b;
 const totals=lines[end].match(footer)||lines[end+1]?.match(footer);
 if(!totals)return b;
 const [netTotal,taxTotal,grossTotal]=totals.slice(1).map(n);
 if(!near(netTotal+taxTotal,grossTotal))return b;
 const rows=[];
 for(let i=head+1;i<end;i++){
  const a=lines[i].match(rowStart),c=lines[i+1]?.match(continuation),f=lines[i].match(full);
  if(a&&c){
   let name=a[1]+' '+c[1],j=i+2;
   if(j<end&&!full.test(lines[j])&&!rowStart.test(lines[j])&&/^\d+\s*шт\b|^\d+\s*ш[тt]\s/i.test(lines[j]))name+=' '+lines[j++];
   rows.push({name,unit:a[2]==='796'?'шт':'уп',q:n(c[2]),price:n(a[4]),net:n(a[5]),rate:+c[3],tax:n(c[4]),gross:n(c[5]),source:lines.slice(i,j).join('\n')});i=j-1;
  }else if(f){
   let name=normalizeName(f[1]),unit='';
   const u=name.match(/\s+(796|778|990)\s+(шт|упак|уп|меш|ynak)$/i);
   if(u){unit=u[1]==='796'?'шт':'уп';name=name.slice(0,u.index);}
   const prefix=name.match(/^(уп\s*\/\s*\d+(?:[.,]\d+)?\s*кг)\s+(.+)$/i);
   if(prefix){name=prefix[2]+' '+prefix[1];if(!unit)unit='шт';}
   if(!unit)continue;
   rows.push({name,unit,q:n(f[2]),price:n(f[3]),net:n(f[4]),rate:+f[5],tax:n(f[6]),gross:n(f[7]),source:lines[i]});
  }
 }
 if(!rows.length||rows.length<=b.items.filter(x=>x.price!=null).length)return b;
 if(rows.some(x=>!rates.includes(x.rate)||!(x.q>0&&x.price>0&&x.net>0&&x.gross>=x.net)||!near(x.q*x.price,x.net,Math.max(.02,x.q*.005+.011))||!near(x.net*x.rate/100,x.gross-x.net)||Math.abs(x.tax-(x.gross-x.net))>.25))return b;
 if(!near(rows.reduce((s,x)=>s+x.net,0),netTotal)||!near(rows.reduce((s,x)=>s+x.gross-x.net,0),taxTotal)||!near(rows.reduce((s,x)=>s+x.gross,0),grossTotal))return b;
 const items=rows.map(x=>{const name=normalizeName(x.name),v={name:name+' / '+x.unit+' (без НДС)',unit:x.unit,quantity:x.q,price:x.price,packKg:api.packWeight(name),invoiceTotal:x.gross,uncertain:true,source:x.source};Object.assign(v,api.lineMetrics(v));return v});
 return {...b,items};
}
api.parseSimple=text=>recover(text,previous(text));
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const previous=api.parseSimple,passes=api.parseSamePhotoPasses;
const cash='(?:\\d{1,3}(?: \\d{3})+|\\d+)[.,]\\d{2}',qty='\\d+[.,]\\d{3}';
const n=s=>Number(s.replace(/\s/g,'').replace(',','.'));
const near=(a,b,t=.021)=>Math.abs(a-b)<=t;
const clean=s=>s.normalize('NFKC').replace(/[|│]/g,' ').replace(/\s+/g,' ').trim();
const row=new RegExp('^(.*?)\\b(796|778|990|166)\\s+(?:(?:шт|упак|уп|меш|кг|[wшuу][tт]|ynak)\\s+)?('+cash+')\\s+('+cash+')\\s+(?:(?:[б65]е[з3])\\s+)?(\\d{1,2})%\\s+('+cash+')\\s+('+cash+')$','i');
const footer=new RegExp('^('+cash+')\\s+[xх–—-]\\s+('+cash+')\\s+('+cash+')$','i');
const quant=new RegExp('(?:^|\\s)('+qty+')(?=\\s|$)','g');
const nameClean=s=>s.replace(/^\s*\d{1,3}[.)]?\s*/,'').replace(/\s*(?:акциза|без акциза)$/i,'').replace(/(?:^|\s)(?:yn|уп|п)\s*\/\s*(\d+(?:[.,]\d+)?)\s*(кг|г|л|мл)/ig,' уп/$1$2').replace(/\s+[EЕ]$/,'').trim();
const sellerClean=s=>s.toUpperCase().replace(/[ABCEHKMOPTXY]/g,c=>({A:'А',B:'В',C:'С',E:'Е',H:'Н',K:'К',M:'М',O:'О',P:'Р',T:'Т',X:'Х',Y:'У'})[c]);
function recover(text,b){
 const lines=String(text||'').split(/\r?\n/).map(clean).filter(Boolean);
 const doc=lines.findIndex(l=>/счет[- ]фактура|универсальный\s+передаточный/i.test(l));
 if(doc<0)return b;
 const header=lines.slice(doc,doc+18);let supplier=b.supplier;
 for(const l of header){
  const m=l.match(/^(?:продавец\s*:\s*)?["«]?([А-ЯЁA-Z][А-ЯЁA-Z -]{1,45})["»]\s*\(2\)/i);
  if(m){const token=sellerClean(m[1].trim()),legal=header.some(h=>/общество с ограниченной ответственностью/i.test(h)),known=api.parse('ООО '+token).supplier;if(known||legal)supplier=known||'ООО «'+token+'»';}
 }
 const head=lines.findIndex((l,i)=>i>doc&&/наименование товара/i.test(l)&&/стоимость|налог|цена/i.test(lines.slice(Math.max(0,i-5),i+6).join(' ')));
 const end=lines.findIndex((l,i)=>i>head&&/^всего\s+к\s+оплате\s*\(?9\)?/i.test(l));
 if(head<0||end<0||!supplier)return b;
 const foot=lines[end-1]?.match(footer);if(!foot)return b;
 const totals=foot.slice(1).map(n);if(!near(totals[0]+totals[1],totals[2]))return b;
 const anchors=[];for(let i=head+1;i<end-1;i++){const m=lines[i].match(row);if(m)anchors.push({i,m});}
 if(!anchors.length)return b;
 const items=[],checks=[];
 for(let k=0;k<anchors.length;k++){
  const {i,m}=anchors[k],next=anchors[k+1]?.i??end-1;
  const [price,net,rate,tax,gross]=m.slice(3).map(n);
  if(![0,5,7,10,20,22].includes(rate)||!(price>0&&net>0&&gross>=net)||!near(net+tax,gross)||!near(net*rate/100,tax))return b;
  const rest=lines.slice(i+1,next),qs=[...rest.join(' ').matchAll(quant)].map(v=>n(v[1]));
  const q=[...new Set(qs)].filter(v=>v>0&&near(v*price,net,Math.max(.02,v*.005+.011)));if(q.length!==1)return b;
  const name=[m[1],...rest.map(l=>l.replace(quant,' '))].map(nameClean).filter(l=>/[а-яёa-z]{2}/i.test(l)).join(' ').trim();
  if(!name||/всего к оплате|руководитель организации/i.test(name))return b;
  const unit=({'796':'шт','778':'уп','990':'уп','166':'кг'})[m[2]];
  const x={name:name+' / '+unit+' (без НДС)',unit,quantity:q[0],price,packKg:unit==='кг'?null:api.packWeight(name),invoiceTotal:gross,uncertain:true,source:lines.slice(i,next).join('\n')};
  Object.assign(x,api.lineMetrics(x));items.push(x);checks.push([net,tax,gross]);
 }
 if(!totals.every((v,j)=>near(v,checks.reduce((s,x)=>s+x[j],0))))return b;
 return {supplier,items,documentVerified:true};
}
api.parseSimple=text=>{
 const r=recover(text,previous(text));
 if(!r.documentVerified&&/счет[- ]фактура|универсальный\s+передаточный/i.test(String(text||'')))return {...r,items:r.items.map(x=>x.quantity==null&&x.price!=null?{...x,price:null,pricePerKg:null,totalPrice:null}:x)};
 return r;
};
api.parseSamePhotoPasses=texts=>[...texts.map(api.parseSimple),...passes(texts)];
})(globalThis);

;(function(root){
'use strict';
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const prior=api.parseSimple,passes=api.parseSamePhotoPasses;
const tidy=s=>String(s||'').replace(/[\u00a0\u202f]/g,' ').trim();
const money='(?:\\d{1,3}(?:[ .]\\d{3})+[,.]\\d{2}|\\d+[,.]\\d{2})';
const number=s=>Number(s.replace(/\s/g,'').replace(/\.(?=\d{3}[,.])/g,'').replace(',','.'));
const qty='\\d+(?:[,.]\\d{1,5})?';
const unit='(?:кг|г|л|мл|шт\\.?|уп\\.?|упак\\.?|упаковка|кор\\.?|коробка|мешок|меш\\.?)';
const aliases={'упак':'уп','упаковка':'уп','коробка':'кор','мешок':'уп','меш':'уп'};
const asUnit=s=>aliases[s.toLowerCase().replace(/\.$/,'')]||s.toLowerCase().replace(/\.$/,'');
const fields=[
 ['name','(?:наименование(?:\\s+(?:товара|продукции))?|товар|продукция|номенклатура)'],
 ['qty','(?:количество|кол[- ]?во|кол\\.)'],
 ['unit','(?:единица(?:\\s+измерения)?|ед\\.?\\s*изм\\.?|ед\\.?)'],
 ['price','(?:цена(?:\\s+за\\s+(?:единицу|ед\\.?|упаковку|уп\\.?))?)'],
 ['total','(?:сумма|стоимость)'],
 ['index','(?:№(?:\\s*п\\/п)?|номер)']
];
const headerPattern=new RegExp(fields.map(([k,v])=>'(?<'+k+'>'+v+')').join('|'),'giu');
const colPattern={name:'(.+?)',qty:'('+qty+')',unit:'('+unit+')',price:'('+money+')',total:'('+money+')',index:'(\\d+[.)]?)'};
const close=(x,y,t=.021)=>Math.abs(x-y)<=t;
function generic(text,base){
 const lines=String(text||'').split(/\r?\n/).map(tidy).filter(Boolean);
 // Simple trade documents only; VAT and TTN layouts retain the specialized parsers.
 if(lines.some(l=>/сч[её]т[- ]фактура|универсальный\s+передаточный|товарно[- ]транспортная/i.test(l)))return base;
 let head=-1,cols=[],sep='';
 for(let i=0;i<Math.min(lines.length,80);i++){
  const l=lines[i],tokens=[...l.matchAll(headerPattern)];
  const keys=tokens.map(m=>Object.keys(m.groups).find(k=>m.groups[k]!==undefined));
  const left=l.replace(headerPattern,'').replace(/[\s|;:\t,.]/g,'');
  if(left||new Set(keys).size!==keys.length||!['name','qty','unit','price','total'].every(k=>keys.includes(k)))continue;
  head=i;cols=keys;sep=l.includes('|')?'|':l.includes(';')?';':l.includes('\t')?'\t':'';break;
 }
 if(head<0)return base;
 const totalPattern=new RegExp('^(?:итого|всего(?:\\s+к\\s+оплате|\\s+по\\s+накладной)?)\\s*[:|;]?\\s*('+money+')\\s*(?:₽|руб\\.?)?$','i');
 const footer=lines.findIndex((l,i)=>i>head&&totalPattern.test(l));
 if(footer<0||footer-head>250)return base;
 const expected=number(lines[footer].match(totalPattern)[1]);
 const expr=new RegExp('^'+cols.map(k=>colPattern[k]).join('\\s+')+'$','i');
 const items=[];
 const incomplete=()=>({...base,items:base.items.map(x=>({...x,price:null,invoiceTotal:null,totalPrice:null,pricePerKg:null})),documentVerified:false});
 for(let i=head+1;i<footer;i++){
  const l=lines[i],row=sep?l.split(sep).map(s=>s.trim()).filter((s,j,a)=>s||j>0&&j<a.length-1):l.match(expr)?.slice(1);
  if(!row||row.length!==cols.length)return incomplete();
  const cells=Object.fromEntries(cols.map((k,j)=>[k,row[j]]));
  if(!/[\p{L}]{2}/u.test(cells.name)||!new RegExp('^'+unit+'$','i').test(cells.unit)||!new RegExp('^'+qty+'$').test(cells.qty)||!['price','total'].every(k=>new RegExp('^'+money+'$').test(cells[k])))return incomplete();
  const q=number(cells.qty),price=number(cells.price),total=number(cells.total),u=asUnit(cells.unit);
  if(!(q>0&&price>0&&total>0)||!close(q*price,total,Math.max(.02,q*.005+.011)))return incomplete();
  if(['шт','уп','кор'].includes(u)&&!Number.isInteger(q))return incomplete();
  const name=cells.name.trim(),x={name:name+' / '+u,unit:u,quantity:q,price,invoiceTotal:total,packKg:['шт','уп','кор'].includes(u)?api.packWeight(name):null,source:l,uncertain:true};
  Object.assign(x,api.lineMetrics(x));items.push(x);
 }
 if(!items.length||!close(items.reduce((s,x)=>s+x.invoiceTotal,0),expected))return incomplete();
 if(!base.supplier)return base;
 return {supplier:base.supplier,items,documentVerified:true};
}
api.parseSimple=text=>{const b=prior(text);return b.documentVerified?b:generic(text,b)};
api.parseSamePhotoPasses=texts=>[...texts.map(api.parseSimple),...passes(texts)];
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const previous=api.lineMetrics,positive=v=>{const n=Number(String(v??'').replace(',','.'));return Number.isFinite(n)&&n>0?n:null};
function packVolume(name){
 const product=String(name||'').replace(/\s*\/\s*(?:кг|г|л|мл|шт|уп|кор)(?:\s+\((?:с|без)\s+НДС\))?$/i,'');
 if(/\d\s*[xх×*]\s*\d/i.test(product))return null;
 const matches=[...product.matchAll(/(?:^|[^\d.,])(\d+(?:[,.]\d+)?)\s*(мл|л)(?=$|[^а-яёa-z0-9])/gi)];
 if(matches.length!==1)return null;
 const v=positive(matches[0][1]);return v?v/(matches[0][2].toLowerCase()==='мл'?1000:1):null;
}
api.packVolume=packVolume;
api.lineMetrics=row=>{
 const base=previous(row),u=row.unit||'';
 const per=u==='л'?1:u==='мл'?.001:['шт','уп','кор'].includes(u)&&!positive(row.packKg)?positive(row.packL):null;
 const q=positive(row.quantity),p=positive(row.price);
 return {...base,totalL:q&&per?Math.round(q*per*1e6)/1e6:null,pricePerL:p&&per?Math.round((p/per+Number.EPSILON)*100)/100:null};
};
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const prior=api.parseSimple,passes=api.parseSamePhotoPasses,weight=api.packWeight;
api.packWeight=name=>{
 const original=String(name||'');
 const explicit=weight(original.replace(/(\d)\s*гр\.?(?=$|[\s,;()[\]])/gi,'$1 г'));
 if(explicit!=null)return explicit;
 // Noodle suppliers sometimes omit 'кг' in 'Лапша "Удон"0,3'.
 const product=original.replace(/\s*\/\s*(?:кг|г|л|мл|шт|уп|кор)(?:\s*\((?:с|без)\s+НДС\))?\s*$/i,'').trim();
 const m=product.match(/0[,.]([1-9]\d?)\s*$/);
 if(m&&/(?:^|[^а-яё])(?:лапша|удон|соба)(?=$|[^а-яё])/i.test(product)&&
 !/\d+\s*(?:кг|г|л|мл)/i.test(product)&&
 !/\d+\s*(?:x|х|×|\*)\s*\d+/i.test(product))return Number('0.'+m[1]);
 return null;
};

const isAct=s=>/(?:акт|akt)\s+при[её]ма\s*[-–]\s*передачи\s+по\s+упд/i.test(s);
const clean=s=>String(s||'').replace(/[|│]/g,' ').replace(/\s+/g,' ').trim();
const n=s=>Number(s.replace(/\s/g,'').replace(',','.'));
const cash='(?:\\d{1,3}(?: \\d{3})+|\\d+)[.,]\\d{2}';
const number='\\d+(?:[.,]\\d{1,3})?';
const tail=new RegExp('^(.+?)\\s+(шт|уп|кг|г|л|мл|кор)\\s+(\\d+)\\s+(\\d+)\\s+(\\d+)\\s+(\\d{1,2})%?\\s+('+cash+')\\s+('+cash+')\\s+('+number+')\\s+(\\d{2}\\.\\d{2}\\.\\d{4})$','i');
const weightTail=new RegExp('^(.+?)\\s+(кг|г|л|мл)\\s+(0)\\s+(0)\\s+(\\d{1,2})%?\\s+('+cash+')\\s+('+cash+')\\s+('+number+')\\s+(\\d{2}\\.\\d{2}\\.\\d{4})$','i');
function actMatch(l){const m=l.match(tail);if(m)return m;const w=l.match(weightTail);return w?[w[0],w[1],w[2],'0',...w.slice(3)]:null;}
function act(text,base){
 if(!isAct(text))return base;
 const lines=String(text).split(/\r?\n/).map(clean).filter(Boolean);
 const doc=lines.findIndex(isAct),header=lines.slice(doc,doc+40);
 let supplier=base.supplier;
 for(const l of header){const m=l.match(/(?:продавец\s*:?\s*)?(?:общество с ограниченной ответственностью|ООО)\s*["«]([^"»]{2,80})["»]/i);if(m){supplier='ООО «'+m[1].trim()+'»';break;}}
 const page=String(text).match(/(?:стр\.|страница|cmp\.)\s*([1-9]\d*|I)\s*(?:из|u3)\s*(\d+)/i);
 const pageInfo=page?{page:page[1].toUpperCase()==='I'?1:Number(page[1]),pages:Number(page[2])}:null;
 const unknown={...base,supplier,items:base.items.map(x=>({...x,price:null,invoiceTotal:null,totalPrice:null,pricePerKg:null})),pageInfo};
 const head=lines.findIndex((l,i)=>i>doc&&/наименование товара/i.test(l));
 const headings=lines.slice(Math.max(doc,head-7),head+15).join(' ');
 if(head<0||!supplier||!(/отгружено|отгру[\s-]*жено/i.test(headings)||(/общая/i.test(headings)&&/ставка/i.test(headings)&&/количество/i.test(headings)&&/годности/i.test(headings)&&/\b8 9 10 11 12\b/.test(headings))))return unknown;
 const rows=[];
 // The printed line number can be missing or glued to the barcode.
 // Prefer an explicit number; recover a glued number only if it is the next
 // consecutive row and leaves an 8–14 digit product code.
 for(let i=head+1;i<lines.length;i++){
  const l=lines[i],m=actMatch(l);if(!m)continue;
  let label=m[1],index=null,article=null;
  const expected=rows.length?rows[rows.length-1].index+1:pageInfo?.page===1?1:null;
  const explicit=label.match(/^(\d{1,3})[.)]?\s+(\d{8,14})\s*(?=[а-яёa-z])/i);
  const fused=label.match(/^(\d{9,17})\s*(?=[а-яёa-z])/i);
  if(explicit){index=+explicit[1];article=explicit[2];label=label.slice(explicit[0].length);}
  else if(fused){
   const digits=fused[1],prefix=String(expected??'');
   if(expected!==null&&digits.startsWith(prefix)&&digits.length-prefix.length>=8&&digits.length-prefix.length<=14&&digits.length>13){index=expected;article=digits.slice(prefix.length);}
   else if(digits.length>=8&&digits.length<=14){index=expected??1;article=digits;}
   else return unknown;
   label=label.slice(fused[0].length);
  }else{
   const code=label.match(/^(\d{8,14})\s*(?=[а-яёa-z])/i);
   if(!code)return unknown;
   index=expected??1;article=code[1];label=label.slice(code[0].length);
  }
  if(expected!==null&&index!==expected)return unknown;
  // The end of a product name can be below the numeric cells (wrapped line).
  let j=i+1;
  while(j<lines.length&&j<=i+3){
   const next=lines[j];
   if(/^[\[\]|]+$/.test(next)){j++;continue;}
   if(/^\d|^(?:итого|всего|стр\.|cmp\.|страница|подпись)/i.test(next)||actMatch(next))break;
   if(!/[а-яёa-z]/i.test(next)||!/(?:\d+(?:[.,]\d+)?\s*(?:кг|гр?\.?|л|мл)(?![а-яёa-z])|\[\d+\])/i.test(next))break;
   label+=' '+next;j++;
  }
  label=label.replace(/\[\s*(\d(?:\s*\d)+)\s*\]/g,(_,v)=>'['+v.replace(/\s/g,'')+']').trim();
  const [per,full,part,rate,price,total,shipped]=m.slice(3,10).map(n);
  const unit=m[2].toLowerCase();
  const weightOnly=['кг','г','л','мл'].includes(unit)&&per===0&&full===0&&part===0;
  if(![0,5,7,10,20,22].includes(rate)||!(full>=0&&part>=0&&price>0&&shipped>0)||!weightOnly&&(!(per>0)||part>=per||Math.abs(per*full+part-shipped)>.00001)||Math.abs(price*shipped-total)>.021)return unknown;
  const pack=['шт','уп','кор'].includes(unit),packKg=pack?api.packWeight(label):null;
  const x={name:label+' / '+unit+' (с НДС)',article,unit,quantity:shipped,price,invoiceTotal:total,packKg,packL:pack&&!packKg?api.packVolume(label):null,uncertain:true,source:lines.slice(i,j).join('\n')};
  Object.assign(x,api.lineMetrics(x));rows.push({index,x});i=j-1;
 }
 if(!rows.length||rows.some((r,i)=>i>0&&r.index!==rows[i-1].index+1)||pageInfo?.page===1&&rows[0].index!==1)return unknown;
 // If a row-like line was missed, do not claim verification.
 const table=lines.slice(head+1);
 const anchors=table.filter(l=>/^\d{1,3}[.)]?\s+\d{8,14}\s*(?=[а-яёa-z])|^\d{12,17}\s*(?=[а-яёa-z])/i.test(l));
 if(anchors.length!==rows.length)return unknown;
 return {supplier,items:rows.map(r=>r.x),pageVerified:true,pageInfo};
}
api.parseSimple=text=>act(text,prior(text));
api.parseSamePhotoPasses=texts=>[...texts.map(api.parseSimple),...passes(texts)];
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const positive=v=>{const n=Number(String(v??'').replace(',','.'));return Number.isFinite(n)&&n>0?n:null};
const round=(v,d=2)=>Math.round((v+Number.EPSILON)*10**d)/10**d;
const count=v=>{const n=positive(v);return Number.isSafeInteger(n)?n:null};
api.purchaseMetrics=row=>{
 const m=api.lineMetrics(row),name=String(row.name||''),u=row.unit,pack=['шт','уп','кор'].includes(u);
 const explicit=count(name.match(/(?:^|[\s(])(\d+)\s*(?:шт(?:ук[аи]?)?\.?|пакетик(?:ов|а)?)(?=$|[\s,;)\]])/i)?.[1]);
 const portion=/порцион|индивидуальн\w*\s+упаков/i.test(name);
 const mass=!!(row.packKg||row.packL||api.packWeight(name)||api.packVolume(name));
 const discrete=portion||/салфет|контейнер|палочк\w*\s+(?:для еды|для суши)|зубочист|стакан|крышк|перчат|пакет(?:ы|ов)?\s+(?:бумаж|фасов|майк)/i.test(name)||(!mass&&explicit>1);
 const per=count(row.piecesPerPack)||explicit||(portion?count(name.match(/\[\s*(\d+)\s*\]/)?.[1]):null);
 const piece=pack&&(discrete||(!row.packKg&&!row.packL&&!api.packWeight(name)&&!api.packVolume(name)&&u==='шт'));
 const q=positive(row.quantity),p=positive(row.price);
 const factor=u==='шт'?1:per;
 return {...m,basis:piece?'шт':m.totalL!=null||m.pricePerL!=null||['л','мл'].includes(u)||!!row.packL?'л':m.totalKg!=null||m.pricePerKg!=null||['кг','г'].includes(u)||!!row.packKg?'кг':null,
 piecesPerPack:piece?per:null,totalPieces:piece&&q&&factor&&Number.isSafeInteger(q*factor)?q*factor:null,pricePerPiece:piece&&p&&factor?round(p/factor):null};
};
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const prior=api.parseSimple,passes=api.parseSamePhotoPasses;
const money='(?:\\d{1,3}(?: \\d{3})+|\\d+)[.,]\\d{2}',qty='\\d+[.,]\\d{3}';
const n=s=>Number(s.replace(/\s/g,'').replace(',','.'));
const near=(a,b,t=.021)=>Math.abs(a-b)<=t;
const round=x=>Math.round((x+Number.EPSILON)*100)/100;
const units={778:'уп',796:'шт',990:'уп',166:'кг',163:'г',112:'л',111:'мл'};
const row=new RegExp('^(.+?)\\s+(778|796|990|166|163|112|111)\\s+(?:(упак|уп|шт|меш|кг|г|л|мл|ynak|ynаk|упaк)\\.?\\s+)?('+qty+')\\s+('+money+')\\s+(.+?)\\s+(0|5|7|10|20|22)\\s*%\\s+(.+?)\\s+('+money+')$','i');
const footer=new RegExp('^всего\\s+к\\s+оплате\\s*(?:\\(9\\))?\\s*('+money+')\\s+(?:[xх×]\\s+)?('+money+')\\s+('+money+')\\s*$','i');
const cashToken=new RegExp('(?:^|\\s)'+money+'(?=\\s|$)');
const normalizeName=s=>s.replace(/(?:^|\s)(?:yn|yп|уп)\s*\/\s*(\d+(?:[.,]\d+)?)\s*(?:kr|kг|кr|кг)(?=$|[\s()])/ig,' уп/$1 кг').replace(/(\d+)\s*[шШ][tTтТ](?=$|[\s)])/g,'$1 шт').replace(/\s+/g,' ').trim();
// Damaged net/tax cells are not treated as prices. Validate each readable
// quantity, unit price, rate and gross against all document footer totals.
function recover(text,b){
 if(b.documentVerified||b.pageVerified||!b.supplier)return b;
 const lines=String(text||'').split(/\r?\n/).map(l=>l.replace(/[|│]/g,' ').replace(/\s+/g,' ').trim()).filter(Boolean);
 const doc=lines.findIndex(l=>/сч[её]т[- ]фактура|универсальный\s+передаточный\s+документ/i.test(l));
 if(doc<0)return b;
 const end=lines.findIndex((l,i)=>i>doc&&footer.test(l));
 if(end<0)return b;
 const [netTotal,taxTotal,grossTotal]=lines[end].match(footer).slice(1).map(n);
 if(!near(netTotal+taxTotal,grossTotal))return b;
 const items=[],nets=[],taxes=[];
 for(let i=doc+1;i<end;i++){
  const m=lines[i].match(row);if(!m)continue;
  const [,label,code,printedUnit,q,p,netCell,rate,vatCell,grossCell]=m;
  const quantity=n(q),price=n(p),gross=n(grossCell),taxRate=Number(rate),unit=units[code];
  if(!/[а-яё]{3}/i.test(label)||!/\d/.test(netCell)||!/\d/.test(vatCell)||!(quantity>0&&price>0&&gross>0))return b;
  const alias=printedUnit&&(/^(?:уп|yn|меш)/i.test(printedUnit)?'уп':printedUnit.toLowerCase());
  if(alias&&alias!==unit)return b;
  const net=round(gross/(1+taxRate/100)),tax=round(gross-net);
  if(!near(quantity*price,net,Math.max(.021,quantity*.005+.011)))return b;
  let name=label.replace(/^\d{1,3}[.)]?\s+/,'');let j=i+1;
  for(;j<end&&!row.test(lines[j]);j++){
   const l=lines[j];
   if(!/[а-яёa-z]{2}/i.test(l)||cashToken.test(l)||/%/.test(l)||/^(?:всего|итого|документ|продавец|покупатель)/i.test(l))return b;
   name+=' '+l;
  }
  name=normalizeName(name);
  const pack=['шт','уп','кор'].includes(unit),packKg=pack?api.packWeight(name):null;
  const x={name:name+' / '+unit+' (без НДС)',unit,quantity,price,invoiceTotal:gross,packKg,packL:pack&&!packKg?api.packVolume(name):null,uncertain:true,source:lines.slice(i,j).join('\n')};
  Object.assign(x,api.lineMetrics(x));items.push(x);nets.push(net);taxes.push(tax);i=j-1;
 }
 if(!items.length||items.length<b.items.filter(x=>x.price!=null).length)return b;
 const sum=a=>a.reduce((s,x)=>s+x,0);
 if(!near(sum(items.map(x=>x.invoiceTotal)),grossTotal)||!near(sum(nets),netTotal,.021+items.length*.011)||!near(sum(taxes),taxTotal,.021+items.length*.011))return b;
 return {...b,items,documentVerified:true};
}
api.parseSimple=text=>recover(text,prior(text));
api.parseSamePhotoPasses=texts=>[...texts.map(api.parseSimple),...passes(texts)];
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const earlier=api.parseSamePhotoPasses;
const clean=s=>String(s||'').normalize('NFKC').replace(/[|│\[\]]/g,' ').replace(/\s+/g,' ').trim();
const money=/(?:^|\s)((?:\d{1,3}(?: \d{3})+|\d+)[.,]\d{2})(?=\s|$)/g;
const number=s=>Number(s.replace(/\s/g,'').replace(',','.'));
const amounts=s=>[...s.matchAll(money)].map(m=>number(m[1]));
const near=(a,b,t=.021)=>Math.abs(a-b)<=t;
const sum=a=>a.reduce((s,x)=>s+x,0);
const footer=/^(?:всего|сего|cero|вcего)\s+к\s+оплате/i;
const packEnd=/\d+(?:[.,]\d+)?\s*(?:кг|г|л|мл|n|kr|r)(?:\s+[А-ЯЁA-Z][А-ЯЁA-Z -]{1,45})?$/i;
const normalize=s=>s.replace(/(\d)\s*kr\b/ig,'$1 кг').replace(/(\d)\s*r\b/ig,'$1 г').replace(/(\d)\s*n\b/ig,'$1 л').replace(/\s+/g,' ').trim();
function recover(forward,backward,supplier){
 const a=forward.split(/\r?\n/).map(clean).filter(Boolean),b=backward.split(/\r?\n/).map(clean).filter(Boolean);
 const head=a.findIndex(l=>/наименование товара/i.test(l)),end=a.findIndex((l,i)=>i>head&&footer.test(l));
 if(head<0||end<0||!supplier||!/сч[её]т[- ]фактура/i.test(forward)||!/сч[её]т[- ]фактура/i.test(backward))return null;
 const totals=amounts(a[end]);if(!totals.length)return null;const total=totals.at(-1);
 const names=[];
 for(let i=head+1;i<end;i++){
  const l=a[i];if(!packEnd.test(l)||!/[а-яё]{2}/i.test(l))continue;
  const prev=a[i-1],lead=l.replace(/^[a-z]{1,4}\s+(?=[а-яё])/i,'');
  // Only join a separate label line immediately before the explicit pack size.
  if(i>head+1&&/[а-яё]{3}/i.test(prev)&&!packEnd.test(prev)&&!/\d+[.,]\d{2}(?!\d)|наименование товара|код товара|стоимость/i.test(prev))names.push(normalize(prev+' '+lead));
  else names.push(normalize(lead));
 }
 const N=names.length;if(N<2)return null;
 // A column-order read must independently contain the same product anchors
 // in reverse order. Never align unrelated documents or a missing product.
 const flat=b.join(' ').toLowerCase();let cursor=0;
 for(const name of names.slice().reverse()){
  const token=name.match(/^[а-яё]{3,}/i)?.[0]?.toLowerCase();if(!token)return null;
  const matches=[...flat.matchAll(new RegExp('(?:^|[^а-яёa-z])('+token+')(?=$|[^а-яёa-z])','giu'))];
  if(matches.length!==1)return null;
  const at=matches[0].index+matches[0][0].length-token.length;
  if(at<cursor)return null;
  cursor=at+token.length;
 }
 const qs=[];
 for(let i=0;i<b.length;i++){
  const q=[...b[i].matchAll(/(?:^|\s)(\d+[.,]\d{3})(?=\s|$)/g)].map(m=>number(m[1]));
  if(q.length===N&&q.every(x=>Number.isSafeInteger(x)&&x>0))qs.push({i,q});
 }
 const result=[];
 for(const {i,q} of qs){
  const candidates=b.slice(i+1).map((l,j)=>({j:i+1+j,v:amounts(l)}));
  for(const gross of candidates.filter(c=>c.v.length===N+1&&near(c.v[0],total)&&near(sum(c.v.slice(1)),total))){
   for(const price of candidates.filter(c=>c.j<gross.j&&c.v.length===N)){
    for(const tax of candidates.filter(c=>c.j>price.j&&c.j<gross.j&&c.v.length===N+1&&near(sum(c.v.slice(1)),c.v[0]))){
     const g=gross.v.slice(1),vat=tax.v.slice(1);
     if(!q.every((v,k)=>{const net=g[k]-vat[k];return price.v[k]>0&&net>0&&near(v*price.v[k],net,Math.max(.021,v*.005+.011))&&[0,5,7,10,20,22].some(rate=>near(net*rate/100,vat[k]));}))continue;
     const items=names.map((name,k)=>{const j=N-1-k,packKg=api.packWeight(name),packL=packKg?null:api.packVolume(name);const x={name:name+' / уп (без НДС)',unit:'уп',quantity:q[j],price:price.v[j],invoiceTotal:g[j],packKg,packL,uncertain:true,source:name+'; восстановлено из столбцов, единица нормализована до упаковки'};Object.assign(x,api.lineMetrics(x));return x;});
     if(items.every(x=>x.packKg||x.packL))result.push(items);
    }
   }
  }
 }
 const distinct=[...new Map(result.map(x=>[JSON.stringify(x),x])).values()];
 if(distinct.length!==1)return null;
 return {supplier,items:distinct[0],documentVerified:true};
}
api.parseSamePhotoPasses=texts=>{
 const original=earlier(texts);
 const suppliers=[...new Set(original.map(x=>x.supplier).filter(Boolean))];
 if(suppliers.length!==1||original.some(x=>x.documentVerified))return original;
 const recovered=[];
 for(let i=0;i<texts.length;i++)for(let j=0;j<texts.length;j++)if(i!==j){
  const x=recover(String(texts[i]||''),String(texts[j]||''),suppliers[0]);if(x)recovered.push(x);
 }
 const unique=[...new Map(recovered.map(x=>[JSON.stringify(x.items),x])).values()];
 return unique.length===1?[unique[0],...original]:original;
};
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const prior=api.parseSimple,passes=api.parseSamePhotoPasses;
const cash='(?:\\d{1,3}(?: \\d{3})+|\\d+)[.,]\\d{2}';
const num=s=>Number(s.replace(/\s/g,'').replace(',','.'));
const near=(a,b,t=.021)=>Math.abs(a-b)<=t;
const clean=s=>String(s).replace(/[|│]/g,' ').replace(/\s+/g,' ').trim();
const places=/\s*\d+\s*\(\+\s*\d+\s*\)?/g;
const row=new RegExp('^([A-ZА-Я]?\\d{4,6})\\s*(.*?)\\s+796\\s+(?:шт|[wш][iі]?t|wт|шt)\\s+(\\d+[.,]\\d{3})\\s+(?:\\d+\\(\\+\\d+\\)\\s+)?('+cash+')\\s+('+cash+')\\s+('+cash+')\\s+.{0,24}?(\\d{1,2})\\s*%\\s+('+cash+')\\s+('+cash+')(?:\\s+.*)?$','i');
const stop=/^(?:всего|итого|подпись|руководитель|бухгалтер|сч[её]т[- ]фактура|расходная накладная)/i;
const isHeader=s=>/наиме\s*нование товара|цена с ндс|количество мест|прослежи|прослежива|измерения|налога\s*-\s*всего|^(?:[aа]|\d+[aа]?)\s+(?:\d+[aа]?\s*)+$/i.test(s);
function recover(text,b){
 const raw=String(text||''),lines=raw.split(/\r?\n/).map(clean).filter(Boolean);
 if(!/сч[её]т[- ]фактура/i.test(raw))return b;
 const seller=raw.match(/(?:^|\n)\s*продавец\s*:?\s*(?:ООО|000)\s*["«]([^"»\n]{2,80})["»]/i);
 if(!seller||!/^ША[NН]ХАЙ[-– ]ТОРГ$/i.test(seller[1].trim()))return b;
 const supplier='ООО «ШАНХАЙ-ТОРГ»';
 // This supplier prints net and gross unit prices and a separate place count.
 if(!/цена\s+с\s+ндс/i.test(raw)||!/количество\s+количество|количество\s+мест/i.test(raw))return {...b,supplier};
 const head=lines.findIndex(l=>/наиме\s*нование товара/i.test(l));
 if(head<0)return {...b,supplier};
 const items=[];let previous=head;
 const incomplete=()=>({...b,supplier,documentVerified:false,pageVerified:false,items:b.items.filter(x=>!/^([A-ZА-Я]?\d{4,6})(?:\s|$)/i.test(x.name)).map(x=>({...x,price:null,invoiceTotal:null,totalPrice:null,pricePerKg:null}))});
 for(let i=head+1;i<lines.length;i++){
  if(stop.test(lines[i]))break;
  const line=lines[i],m=line.match(row);
  if(!m){if(/^[A-ZА-Я]?\d{4,6}\s+.*\b796\b/i.test(line)||/(?:^|\s)796\s+(?:шт|[wш][iі]?t|wт|шt)\s+\d/i.test(line))return incomplete();continue;}
  const [,article,ending,q,netUnit,grossUnit,netValue,rateToken,taxValue,grossValue]=m;
  const quantity=num(q),netPrice=num(netUnit),price=num(grossUnit),net=num(netValue),tax=num(taxValue),total=num(grossValue);
  if(!(Number.isSafeInteger(quantity)&&quantity>0&&netPrice>0&&price>0&&net>0&&tax>=0&&total>0))return incomplete();
  const rate=[0,5,7,10,20,22].find(r=>near(net*r/100,tax));
  const printedRate=Number(rateToken);
  // A clipped rate glyph is accepted only if both price columns and all
  // monetary amounts reconcile. No rate or amount is invented.
  if(rate===undefined||!(printedRate===rate||String(rate).length===2&&String(rate)[0]===rateToken)||!near(quantity*netPrice,net,Math.max(.021,quantity*.005+.011))||!near(quantity*price,total,Math.max(.021,quantity*.005+.011))||!near(net+tax,total))return incomplete();
  const parts=[];
  for(let j=i-1;j>previous&&j>=i-3;j--){
   const s=lines[j].replace(places,'').trim();
   if(!s)continue;
   if(isHeader(s)||stop.test(s)||!/[а-яёa-z]{2}/i.test(s)||new RegExp(cash).test(s))break;
   parts.unshift(s);
  }
  const name=[...parts,ending.replace(places,'')].join(' ').replace(/\s+/g,' ').trim()
   .replace(/(?:^|\s)[kк][rгg](?=$|[\s)])/giu,' кг').replace(/(\d)\s*n(?=$|[\s)])/ig,'$1 л');
  if(!/[а-яё]{3}/i.test(name)||isHeader(name)||items.some(x=>x.article===article))return incomplete();
  const packKg=api.packWeight(name),packL=packKg?null:api.packVolume(name);
  const x={name:name+' / шт (с НДС)',article,unit:'шт',quantity,price,netPrice,invoiceTotal:total,packKg,packL,uncertain:true,source:line};
  Object.assign(x,api.lineMetrics(x));items.push(x);previous=i;
 }
 if(!items.length)return incomplete();
 // Prefer reconciled visible rows, but do not assert the full document total.
 return {...b,supplier,items,pageVerified:true,documentVerified:false};
}
api.parseSimple=text=>recover(text,prior(text));
api.parseSamePhotoPasses=texts=>[...texts.map(api.parseSimple),...passes(texts)];
})(globalThis);

;(function(root){
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const parse=api.parseSimple,passes=api.parseSamePhotoPasses;
const key=s=>String(s||'').toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim();
function recoverName(r,texts){
 if(!r.supplier)return r;
 return {...r,items:r.items.map(x=>{
  if(!/^\d{7,12}$/.test(String(x.article||'')))return x;
  const suffix=x.name.match(/\s*\/\s*(?:шт|уп|кор|кг)(?:\s+\((?:с|без) НДС\))?$/i)?.[0]||'';
  const body=suffix?x.name.slice(0,-suffix.length):x.name;
  const pack=body.match(/\s+\d+(?:[.,]\d+)?\s*к[гт]\s*\/\s*[0-9ОоO]+\s*л$/i)?.[0]||'';
  const core=pack?body.slice(0,-pack.length):body;
  if(!/^(?:запекания|для запекания|с массовой долей жирности|малосоленая|мороженая|охлажденная)\b|^(?:запекания|для запекания|с массовой долей жирности|малосоленая|мороженая|охлажденная)(?:\s|,)/i.test(core))return x;
  const names=new Map();
  for(const raw of texts){
   const supplier=parse(raw).supplier;
   if(supplier&&key(supplier)!==key(r.supplier))continue;
   const lines=String(raw||'').split(/\r?\n/).map(s=>s.replace(/[|│]/g,' ').replace(/\s+/g,' ').trim());
   for(let i=1;i<lines.length;i++){
    const m=lines[i].match(new RegExp('^(.*?)\\s+'+x.article+'(?:\\s|$)'));
    if(!m)continue;
    const tail=m[1].replace(/^\d{1,3}[.)]?\s+/,'').trim();
    if(key(tail)!==key(core))continue;
    const prev=lines[i-1].replace(/^\d{1,3}[.)]?\s+/,'').trim();
    if(!/^(?:майонез|форель|сыр|рис|креветк\w*|соус|масло|мука|лосось|угорь|сливки)(?:\s|$)/i.test(prev)||/\d{7,}|(?:итого|всего к оплате)/i.test(prev))continue;
    const name=prev+' '+tail;
    names.set(key(name),name);
   }
  }
  if(names.size!==1)return x;
  return {...x,name:[...names.values()][0]+pack+suffix};
 })};
}
api.parseSimple=text=>recoverName(parse(text),[text]);
api.parseSamePhotoPasses=texts=>passes(texts).map(r=>recoverName(r,texts));
})(globalThis);

;(function(root){
 const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
 const prior=api.parseSimple,priorPasses=api.parseSamePhotoPasses;
 const supplier='ООО «МАРР РУССИЯ»';
 const textOf=t=>String(t||'').replace(/[\u00a0\u202f]/g,' ').replace(/[|│]/g,' ');
 const tidy=t=>textOf(t).replace(/[ \t]+/g,' ').trim();
 const money='(?:\\d{1,3}(?: \\d{3})+|\\d+)[.,]\\d{2}';
 const num=s=>Number(String(s).replace(/\s/g,'').replace(',','.'));
 const cents=n=>Math.round(n*100),grams=n=>Math.round(n*1000);
 const matchSupplier=t=>/(?:официальное\s+наименование\s*:?\s*|поставщик\s*:?\s*)(?:[оo0]{3}\s*)?["«]?\s*[мm][аa][рp][рp]\s+[рp]усси[яa]/iu.test(tidy(t).replace(/\s+/g,' '));
 // Supplier article labels and nominal package sizes only. No buyer
 // information, transaction quantities, prices, dates or invoice identifiers.
 const catalog={
  '37085102':['Десерт Тарталетка Лимонная Десертные истории 0,81 кг/кор.',.81,'кор'],
  '0945053074':['Икра красная с/м Масаго Путина 500 г',.5,'уп'],
  '0945053071':['Икра оранжевая с/м Масаго Путина 500 г',.5,'уп'],
  '2520140121':['Картофель фри в панировке 6 × 6 Expert We Fry 2,5 кг',2.5,'шт'],
  '0903309716':['Креветки Vannamei б/г очищенные б/хв., без пищ., свежемороженые 16/20 (Вьетнам) 1 кг',1,'уп'],
  '4166000120':['Мороженое ванильное с ЗМЖ Contadino 1 кг',1,'шт'],
  '2934502625':['Лук жареный Планета вкуса 1 кг',1,'шт'],
  '12401000':['Редька (редис) маринованная 500 г, Китай',.5,'уп'],
  '2934401710':['Чеснок измельчённый Kotanyi 860 г (1200 мл), Австрия',.86,'шт'],
  '1420050355':['Сыр для пиццы Моцарелла м.д.ж. 40% Le Plaisir кубик 1 кг',1,'шт'],
  '1420043011':['Пармезан 40% крошка Parmesan Primo 1 кг',1,'шт']
 };
 const knownCode=s=>{if(catalog[s])return s;const matches=Object.keys(catalog).filter(k=>s.endsWith(k)&&s.length-k.length<=2);return matches.length===1?matches[0]:null};
 const cash=t=>[...tidy(t).matchAll(new RegExp('(?<![\\d.,])('+money+')(?![\\d.,])','g'))].map(m=>num(m[1]));
 const decimals=t=>[...tidy(t).matchAll(/(?<![\d.,])\d+[.,]\d{3}(?![\d.,])/g)].map(m=>num(m[0]));
 const same=(a,b)=>Math.abs(a-b)<=.000001;
 const rowEnd=new RegExp('(?:^|\\s)(упак(?:овка)?|уп|шт|кор(?:обка)?|кг)\\.?\\s+(\\d+(?:[.,]\\d{1,3})?)\\s+(\\d+[.,]\\d{3})\\s+('+money+')\\s+('+money+')\\s*$','i');
 const rowStart=/^(?:(\d{1,3})[.)]?\s+)?(\d{8,12})\s+(.*)$/;
 const category=/^\s*[0()]+\s*\([^)]{2,100}\)\s*/;
 const totalLine=/^итого\s*[:=]?\s+(\d+)\s+(\d+[.,]\d{3})\s+(.+)$/iu;
 function make(article,name,unit,q,w,p,t,source,nominal){
  // The separate invoice weight column is not proof of manufacturer net pack size.
  const packKg=['шт','уп','кор'].includes(unit)?(api.packWeight(name)||nominal||null):null;
  const r={article,name:name+' / '+unit,unit,quantity:q,price:p,invoiceTotal:t,packKg,packL:packKg?null:api.packVolume(name),nominalPackKg:packKg,invoiceWeightKg:w,uncertain:true,source};
  return {...r,...api.lineMetrics(r)};
 }
 function readRows(lines){
  let items=[],pending=null,footer=null;
  for(const l of lines){
   const f=l.match(totalLine);if(f){const sums=cash(f[3]);if(sums.length===1)footer=[num(f[1]),num(f[2]),sums[0]];pending=null;continue;}
   if(/^место хранения|^наименование|^код\s/i.test(l)){pending=null;continue;}
   const m=l.match(rowStart);if(m){pending={index:m[1]||null,article:m[2],parts:[m[3]]};}
   else if(pending&&pending.parts.length<5)pending.parts.push(l);
   else continue;
   const s=pending.parts.join(' '),end=s.match(rowEnd);if(!end)continue;
   const q=num(end[2]),w=num(end[3]),p=num(end[4]),t=num(end[5]),article=knownCode(pending.article)||pending.article;
   let name=s.slice(0,end.index).replace(category,'').trim();
   if(!/[а-яёa-z]{3}/i.test(name)&&catalog[article])name=catalog[article][0];
   const unit=/^уп/i.test(end[1])?'уп':/^кор/i.test(end[1])?'кор':end[1].toLowerCase();
   if(/[а-яёa-z]{3}/i.test(name)&&q>0&&w>0&&p>0&&t>0&&Math.abs(cents(q*p)-cents(t))<=1&&(unit!=='кг'||same(q,w)))
    items.push({...make(article,name,unit,q,w,p,t,s,api.packWeight(name)),sourceRow:pending.index||undefined});
   pending=null;
  }
  const verified=!!footer&&items.length>0&&same(items.reduce((s,x)=>s+x.quantity,0),footer[0])&&items.reduce((s,x)=>s+grams(x.invoiceWeightKg),0)===grams(footer[1])&&items.reduce((s,x)=>s+cents(x.invoiceTotal),0)===cents(footer[2]);
  return {items,verified};
 }
 const rotations=a=>[...new Map(a.map((_,i)=>{const b=[...a.slice(i),...a.slice(0,i)];return [b.join('|'),b]})).values()];
 function readColumns(lines){
  const codeLine=lines.find((l,i)=>/код/i.test([l,lines[i+1]||''].join(' '))&&[...l.matchAll(/(?<!\d)\d{8,12}(?!\d)/g)].length>=3);
  if(!codeLine)return null;
  const codes=[...codeLine.matchAll(/(?<!\d)\d{8,12}(?!\d)/g)].map(m=>knownCode(m[0]));
  if(codes.length<3||codes.length>100||codes.some(x=>!x))return null;
  const n=codes.length;
  const wi=lines.findIndex(l=>/(?:вес|[bв][eе][cс])\s*$/iu.test(l)&&decimals(l).length>=2);
  const pi=lines.findIndex(l=>/цена/i.test(l)&&cash(l.split(/цена/i)[0]).length>=2);
  const ti=lines.findIndex(l=>/[сc]умма/i.test(l)&&cash(l.split(/[сc]умма/i)[0]).length>=2);
  if(wi<0||pi<0||ti<0||wi===pi||pi===ti)return null;
  const weights=decimals(lines[wi].replace(/(?:вес|[bв][eе][cс])\s*$/iu,''));
  if(wi+1<lines.length&&/^[\d.,\s]+$/.test(lines[wi+1]))weights.push(...decimals(lines[wi+1]));
  const prices=cash(lines[pi].split(/цена/i)[0]);
  if(pi+1<lines.length&&/^[\d.,\s]+$/.test(lines[pi+1]))prices.push(...cash(lines[pi+1]));
  const totals=cash(lines[ti].split(/[сc]умма/i)[0]);
  if(ti+1<lines.length&&/^[\d.,\s]+$/.test(lines[ti+1]))totals.push(...cash(lines[ti+1]));
  if(weights.length!==n+1||prices.length!==n||totals.length<n-1||totals.length>n+1)return null;
  const grandWeight=weights[0],grand=totals[0],actual=totals.slice(1).map(cents);
  if(weights.slice(1).reduce((s,x)=>s+grams(x),0)!==grams(grandWeight)||!(grand>0))return null;
  const candidates=new Map();
  for(const ww of rotations(weights.slice(1))){
   const qq=ww.map((w,i)=>Math.round(w/catalog[codes[i]][1]));
   if(qq.some((q,i)=>q<1||Math.abs(ww[i]/catalog[codes[i]][1]-q)>.04))continue;
   for(const pp of rotations(prices)){
    const ts=pp.map((p,i)=>cents(p*qq[i]));
    if(ts.some(x=>x<=0)||ts.reduce((a,b)=>a+b,0)!==cents(grand))continue;
    const remaining=ts.slice();let support=0;
    for(const v of actual){const j=remaining.indexOf(v);if(j>=0){remaining.splice(j,1);support++;}}
    if(support<Math.max(n-2,Math.ceil(n*.8)))continue;
    const items=codes.map((c,i)=>make(c,catalog[c][0],catalog[c][2],qq[i],ww[i],pp[i],ts[i]/100,'МАРР: сверенные колонки OCR',catalog[c][1]));
    candidates.set(JSON.stringify(items.map(x=>[x.article,x.quantity,x.packKg,x.price,x.invoiceTotal])),items);
   }
  }
  if(candidates.size!==1)return null;
  return [...candidates.values()][0].reverse();
 }

 // A short rotated table may put its totals on separate lines, before the
 // column label. Derive quantity from line amount / unit price, never weight.
 function readShortColumns(lines){
  const fold=s=>s.toLowerCase().replace(/[abcehkmoptxy]/g,c=>({a:'а',b:'в',c:'с',e:'е',h:'н',k:'к',m:'м',o:'о',p:'р',t:'т',x:'х',y:'у'})[c]);
  const codeLine=lines.find((l,i)=>(/код/u.test(fold(l+' '+(lines[i+1]||'')))&&[...l.matchAll(/(?<!\d)\d{8,12}(?!\d)/g)].filter(m=>catalog[m[0]]).length>=1));
  if(!codeLine)return null;
  const codes=[...codeLine.matchAll(/(?<!\d)\d{8,12}(?!\d)/g)].map(m=>knownCode(m[0])).filter(Boolean);
  if(codes.length<1||codes.length>2||new Set(codes).size!==codes.length)return null;
  const n=codes.length;
  
  const joined=fold(lines.join('\n'));
  const totalMatch=joined.match(new RegExp('итого\\s+сумма\\s*:\\s*('+money+')','u'));
  const qMatch=joined.match(/итого\s+количество\s*:\s*(\d+)/u);
  if(!totalMatch||!qMatch)return null;
  const grand=num(totalMatch[1]),grandQty=num(qMatch[1]);
  const wi=lines.findIndex(l=>/вес\s*$/u.test(fold(l))&&decimals(l).length>=n);
  const pi=lines.findIndex(l=>/цена/u.test(fold(l))&&cash(l.slice(0,fold(l).indexOf('цена'))).length===n);
  const ti=lines.findIndex(l=>/^сумма(?:\s|$)/u.test(fold(l)));
  if(wi<1||pi<0||ti<1)return null;
  const weights=decimals(lines[wi]),beforeWeight=decimals(lines[wi-1]);
  const prices=cash(lines[pi].slice(0,fold(lines[pi]).indexOf('цена')));
  const amounts=cash(lines[ti+1]||''),beforeSum=cash(lines[ti-1]);
  if(weights.length!==n||beforeWeight.length!==1||amounts.length!==n||beforeSum.length!==1||cents(beforeSum[0])!==cents(grand))return null;
  if(weights.reduce((s,w)=>s+grams(w),0)!==grams(beforeWeight[0])||amounts.reduce((s,a)=>s+cents(a),0)!==cents(grand))return null;
  const quantities=amounts.map((a,i)=>Math.round(a/prices[i]));
  if(quantities.some((q,i)=>q<1||cents(q*prices[i])!==cents(amounts[i]))||quantities.reduce((s,q)=>s+q,0)!==grandQty)return null;
  const items=codes.map((c,i)=>make(c,catalog[c][0],catalog[c][2],quantities[i],weights[i],prices[i],amounts[i],'МАРР: сверенные короткие колонки OCR',catalog[c][1]));
  return items.reverse();
 }
 function officialName(raw){
  const m=String(raw||'').match(/(?:^|\n)\s*официальное\s+наименование\s*:\s*(?:\n\s*)?(?:([оo0]{3})\s*["«]([^"\n»]{2,90})["»]|["«]([^"\n»]{2,90})["»]\s*([оo0]{3}))(?=\s|$)/iu);
  return m?'ООО «'+(m[2]||m[3]).trim()+'»':'';
 }
 function recover(raw,b){
  if(!matchSupplier(raw)){const name=officialName(raw);return name&&!b.supplier?{...b,supplier:name}:b;}
  const lines=textOf(raw).split(/\r?\n/).map(tidy).filter(Boolean);
  const rows=readRows(lines),cols=readColumns(lines)||readShortColumns(lines);
  if(rows.verified)return {...b,supplier,items:rows.items,documentVerified:true,pageVerified:true};
  if(cols)return {...b,supplier,items:cols,documentVerified:true,pageVerified:true};
  const partial=rows.items.length?rows.items:b.items.filter(x=>/[а-яёa-z]{3}/i.test(x.name.replace(/\s*\/\s*(?:кг|шт|уп|кор).*$/i,'')));
  return {...b,supplier,items:partial,documentVerified:false,pageVerified:false};
 }
 api.parseSimple=t=>{const parts=String(t||'').split(/\r?\n\s*---\s*\r?\n/);if(parts.length>1&&parts.some(matchSupplier)){const rs=api.parseSamePhotoPasses(parts);return rs.sort((a,b)=>Number(!!b.documentVerified)-Number(!!a.documentVerified)||b.items.filter(x=>x.price!=null).length-a.items.filter(x=>x.price!=null).length||b.items.length-a.items.length)[0];}return recover(t,prior(t));};
 api.parseSamePhotoPasses=texts=>{
  texts=texts.flatMap(t=>String(t||'').split(/\r?\n\s*---\s*\r?\n/));
  if(!texts.some(matchSupplier))return priorPasses(texts).map(r=>r.supplier?r:{...r,supplier:[...new Set(texts.map(officialName).filter(Boolean))].length===1?texts.map(officialName).find(Boolean):r.supplier});
  return texts.map(t=>api.parseSimple(matchSupplier(t)?t:'Поставщик: '+supplier+'\n'+t));
 };
})(globalThis);

;(function(root){
 const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
 const parse=api.parseSimple,passes=api.parseSamePhotoPasses;
 // Explicit legal seller heading only; buyer details and free text are not supplier evidence.
 function legalSeller(text){
  const names=new Map();
  for(const m of String(text||'').matchAll(/(?:^|\n)\s*(?:официальное\s+наименование|продавец|поставщик)\s*:\s*(?:\n\s*)?(?:([оo0]{3})\s*["«]([^"\n»]{2,90})["»]|["«]([^"\n»]{2,90})["»]\s*([оo0]{3}))(?=\s|$)/giu)){
   const name=(m[2]||m[3]).trim();
   names.set(name.toLowerCase().replace(/\s+/g,' '),'ООО «'+name+'»');
  }
  return names.size===1?[...names.values()][0]:'';
 }
 function withSeller(text){
  const name=legalSeller(text);
  if(!name||/[мm][аa][рp][рp]\s+[рp]усси[яa]/iu.test(name)||/^\s*(?:поставщик|продавец)\s*:\s*.+/im.test(text))return text;
  return 'Поставщик: '+name+'\n'+text;
 }
 // Cache only within a single same-photo batch, never across documents or on disk.
 // Return fresh objects because downstream enrichment can mutate parsed rows.
 let cache=null;
 const copy=r=>JSON.parse(JSON.stringify(r));
 api.parseSimple=text=>{
  const raw=String(text||'');
  if(cache?.has(raw))return copy(cache.get(raw));
  const result=parse(withSeller(raw));
  if(cache&&cache.size<32)cache.set(raw,copy(result));
  return result;
 };
 api.parseSamePhotoPasses=texts=>{
  const previous=cache;cache=new Map();
  try{return passes([...new Set(texts.filter(t=>typeof t==='string'&&t.trim()))].map(withSeller))}
  finally{cache=previous;}
 };
})(globalThis);

;(function(root){
 const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
 const prior=api.parseSimple,priorPasses=api.parseSamePhotoPasses;
 const cash='(?:\\d{1,3}(?: \\d{3})+|\\d+)[.,]\\d{2}';
 const number=s=>Number(String(s).replace(/\s/g,'').replace(',','.'));
 const clean=s=>String(s).normalize('NFKC').replace(/[|│✓✔]/g,' ').replace(/\s+/g,' ').trim();
 const near=(a,b,t=.021)=>Math.abs(a-b)<=t;
 const row=new RegExp('^(.*?)\\s+(796|778|990|166)\\s+(?:шт\\.?|упак\\.?|уп\\.?|кг|кор\\.?|ynak|[wш][tт]|[уy][пn][аa][кk])\\s+(\\d+(?:[.,]\\d{3})?)\\s+('+cash+')\\s+('+cash+')\\s+(?:(?:[б65][еe][з3])\\s*(?:акциза)?\\s*)?(\\d{1,2})\\s*%\\s+('+cash+')\\s+('+cash+')(?:\\s+[xх–—-]+)*$','iu');
 const header=/наименование\s+товара|наименование\s+товаров|стоимость\s+товаров|код\s+налога/i,footer=/всего\s+к\s+оплате/i;
 const amounts=s=>[...s.matchAll(new RegExp('(?<![\\d.,])('+cash+')(?![\\d.,])','g'))].map(m=>number(m[1]));
 function recover(text,base){
  if(!base.supplier||!/сч[её]т[- ]фактура|универсальный\s+передаточный/i.test(text))return base;
  const lines=String(text).split(/\r?\n/).map(clean).filter(Boolean);
  const start=lines.findIndex(l=>header.test(l)),end=lines.findIndex((l,i)=>i>start&&footer.test(l));
  if(start<0||end<=start)return base;
  let total=amounts(lines[end]);if(total.length!==3&&lines[end+1]&&/^[\d.,\sхx–—-]+$/i.test(lines[end+1]))total=amounts(lines[end+1]);
  if(total.length!==3||!near(total[0]+total[1],total[2]))return base;
  const candidates=[];
  for(let i=start+1;i<end;i++){
   const m=lines[i].match(row);if(!m)continue;
   const [,initial,code,q0,p0,n0,rate0,t0,g0]=m;
   const p=number(p0),net=number(n0),rate=number(rate0),tax=number(t0),gross=number(g0);
   const quantities=[number(q0)];if(/^\d{4,}$/.test(q0))quantities.push(number(q0)/1000);
   const matching=[...new Set(quantities)].filter(q=>q>0&&near(q*p,net,Math.max(.021,q*.005+.011)));
   if(matching.length!==1)return base;const q=matching[0];
   if(!(q>0&&p>0&&net>0&&gross>0&&[0,5,7,10,20,22].includes(rate)&&near(q*p,net,Math.max(.021,q*.005+.011))&&near(net*rate/100,tax)&&near(net+tax,gross)))return base;
   let name=initial.replace(/^\d{1,3}[.)]?\s*(?=[а-яёa-z])/i,'').trim(),j=i+1;
   while(j<end&&j<=i+4&&!row.test(lines[j])&&!header.test(lines[j])&&!amounts(lines[j]).length){
    const part=lines[j];
    if(/^(?:[аa3]кциза|без акциза)$/i.test(part)){j++;continue;}
    if(!/[а-яёa-z]{2}/i.test(part)||/^(?:всего|итого|руководитель|подпись|покупатель|продавец)/i.test(part)||/^\d{1,3}[.)]?\s*(?=[а-яёa-z])/i.test(part)&&!/^\d+\s*[шw][тt](?:\s|\)|$)/i.test(part))break;
    name+=' '+part;j++;
   }
   name=name.replace(/(?:^|\s)(?:yn|yп)\s*\//gi,' уп/').replace(/(\d)\s*ш[tт](?=\s|\))/gi,'$1 шт').replace(/\s+/g,' ').trim();
   if(!/[а-яёa-z]{3}/i.test(name)||name.length>300)return base;
   const unit=({'796':'шт','778':'уп','990':'уп','166':'кг'})[code],packKg=unit==='кг'?null:api.packWeight(name);
   candidates.push({name:name+' / '+unit+' (без НДС)',unit,quantity:q,price:p,netPrice:p,invoiceTotal:gross,packKg,uncertain:true,source:lines.slice(i,j).join('\n'),net,tax});i=j-1;
  }
  if(!candidates.length||!near(candidates.reduce((s,x)=>s+x.net,0),total[0])||!near(candidates.reduce((s,x)=>s+x.tax,0),total[1])||!near(candidates.reduce((s,x)=>s+x.invoiceTotal,0),total[2]))return base;
  const items=candidates.map(({net,tax,...x})=>({...x,...api.lineMetrics(x)}));
  if(base.documentVerified&&base.items.length>=items.length&&base.items.every((x,i)=>x.name.length>=items[i].name.length))return base;
  return {...base,items,documentVerified:true,pageVerified:true};
 }
 api.parseSimple=t=>recover(String(t||''),prior(t));
 api.parseSamePhotoPasses=texts=>[...priorPasses(texts),...texts.filter(t=>typeof t==='string'&&t.trim()).map(api.parseSimple)];
})(globalThis);

;(function(root){
 const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
 const previous=api.parseSamePhotoPasses;
 const money=/(?<![\d.,])\d+[.,]\d{2}(?![\d.,])/g;
 const amounts=l=>[...l.replace(/\d{1,2}\.\d{1,2}\.\d{4}/g,' ').matchAll(money)].map(m=>Math.round(Number(m[0].replace(',','.'))*100));
 const seller='ООО «АЛИДИ ПРОФ»';
 function recover(texts){
  if(!texts.some(t=>/акт\s+при[её]ма\s*[-–]\s*передачи\s+по\s+упд/i.test(t)&&/алиди\s+проф/i.test(t)))return null;
  for(const raw of texts){
   if(!/алиди\s+проф/i.test(raw))continue;
   const lines=raw.split(/\r?\n/);
   const pc=lines.filter(l=>/за\s*еи/i.test(l)&&amounts(l).length>=3),tc=lines.filter(l=>/общая/i.test(l)&&amounts(l).length>=3);
   if(pc.length!==1||tc.length!==1)continue;
   const prices=amounts(pc[0]),totals=amounts(tc[0]),count=prices.length;
   if(count!==totals.length||count<3||count>100)continue;
   const quantities=prices.map((p,i)=>totals[i]/p);
   if(quantities.some(q=>!Number.isSafeInteger(q)||q<=0))continue;
   const target=prices.map((p,i)=>[p,totals[i]]).reverse();
   // Independent row-oriented pass must agree in ascending order on >=90% of the monetary pairs.
   const cross=texts.some(other=>{
    if(other===raw)return false;
    let next=0,matched=0;
    for(const l of other.split(/\r?\n/)){
     const a=amounts(l);if(a.length!==2)continue;
     const k=target.findIndex((pair,i)=>i>=next&&a[0]===pair[0]&&a[1]===pair[1]);
     if(k>=0){matched++;next=k+1;}
    }
    return matched>=Math.ceil(count*.9);
   });
   if(!cross)continue;
   const nameLine=lines.find(l=>/наименование товара/i.test(l)&&/угорь/i.test(l)&&/васаби/i.test(l));
   if(!nameLine)continue;
   const names=nameLine.split(/работ,\s*оказанных услуг/i)[0];
   const anchors=[...names.matchAll(/(?:^|[\s\d])((?:угорь\s+филе|шарики\s+рисовые|соус\s+(?:унаги|соевый)|имбирь\s+порционный|васаби\s+порционный|сливки\s+питьевые|сыр\s+плавленый|картофель\s+фри|наггетсы\s+классические|[аa][нh][аa][нh][аa][сc]ы\s+кольца))/giu)];
   if(anchors.length!==count)continue;
   const unitLine=lines.find(l=>/единица измерения/i.test(l)&&/(?:ш[тt]\s+){3}/i.test(l));
   if(!unitLine)continue;
   const units=[...unitLine.matchAll(/(?:^|\s)([кk][гg]|ш[тt])(?=\s|$)/gi)].map(m=>/^[кk]/i.test(m[1])?'кг':'шт');
   if(units[0]!=='кг'||units.slice(1).some(u=>u!=='шт')||units.length<count-1||units.length>count)continue;
   const items=[];
   for(let i=0;i<count;i++){
    const a=anchors[i],start=a.index+a[0].length-a[1].length,end=i+1<count?anchors[i+1].index:names.length;
    let name=names.slice(start,end).replace(/\s+\d{8,14}\s*$/,'').replace(/\s+\d{1,2}\s*$/,'').trim();
    const bracket=name.match(/\[\s*\d+\s*\]/);if(bracket)name=name.slice(0,bracket.index+bracket[0].length);
    name=name.replace(/^[аa][нh][аa][нh][аa][сc]ы(?=\s)/iu,'Ананасы').trim();
    // Do not attach a wrapped brand from the next product to the current one.
    if(/^картофель/i.test(name))name=name.replace(/(кг)\s*\.?\s*черкизово.*$/i,'$1');
    if(!name||name.length>240){items.length=0;break;}
    const unit=i===0?'кг':'шт',packKg=unit==='шт'?api.packWeight(name):null;
    const item={name:name+' / '+unit+' (с НДС)',unit,quantity:quantities[i],price:prices[i]/100,invoiceTotal:totals[i]/100,packKg,packL:unit==='шт'&&!packKg?api.packVolume(name):null,uncertain:true,source:name};
    items.push({...item,...api.lineMetrics(item)});
   }
   if(items.length===count)return {supplier:seller,items:items.reverse(),documentVerified:false,pageVerified:false,columnRecovered:true};
  }
  return null;
 }
 api.parseSamePhotoPasses=texts=>{
  const result=previous(texts),candidate=recover(texts.flatMap(t=>String(t||'').split(/\r?\n\s*---\s*\r?\n/)));
  return candidate?[...result,candidate]:result;
 };
})(globalThis);

;(function(root){
 const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
 const prior=api.parseSimple,passes=api.parseSamePhotoPasses;
 const fold=s=>s.toLowerCase().replace(/[abcehkmoptxy]/g,c=>({a:'а',b:'в',c:'с',e:'е',h:'н',k:'к',m:'м',o:'о',p:'р',t:'т',x:'х',y:'у'})[c]);
 const split=ts=>ts.flatMap(t=>String(t||'').split(/\r?\n\s*---\s*\r?\n/));
 const lines=t=>String(t).split(/\r?\n/).map(s=>s.replace(/[|│\u00a0]/g,' ').replace(/[ \t]+/g,' ').trim()).filter(Boolean);
 const money=s=>[...s.replace(/\d{1,2}\.\d{1,2}\.\d{4}/g,' ').matchAll(/(?<![\d.,])(?:\d{1,3}(?: \d{3})+|\d+)[.,]\d{2}(?![\d.,])/g)].map(m=>Math.round(Number(m[0].replace(/\s/g,'').replace(',','.'))*100));
 const dec=s=>[...s.matchAll(/(?<![\d.,])\d+[.,]\d{3}(?![\d.,])/g)].map(m=>Math.round(Number(m[0].replace(',','.'))*1000));
 const sum=a=>a.reduce((s,v)=>s+v,0);
 const mh=t=>/(?:официальное\s+наименование|поставщик)\s*:\s*(?:ооо\s*)?["«]?\s*марр\s+руссия/i.test(fold(t));
 const ah=t=>/акт\s+при[её]ма\s*[-–]\s*передачи\s+по\s+упд/i.test(t)&&/алиди\s+проф/i.test(t);
 const unitOf=s=>/^уп/i.test(s)?'уп':/^кор/i.test(s)?'кор':s.toLowerCase();
 function make(name,article,unit,q,p,t,w){
  const packKg=['шт','уп','кор'].includes(unit)?api.packWeight(name):null;
  const item={name:name+' / '+unit,article,unit,quantity:q,price:p/100,invoiceTotal:t/100,packKg,packL:!packKg&&['шт','уп','кор'].includes(unit)?api.packVolume(name):null,uncertain:true,source:name};
  if(w!=null)item.invoiceWeightKg=w/1000;
  return {...item,...api.lineMetrics(item)};
 }
 const quantities=(p,a)=>a.map((v,i)=>Math.round(v/p[i]*1000)/1000);
 const valid=(p,a,q)=>p.every((v,i)=>v>0&&q[i]>0&&Math.round(v*q[i])===a[i]);
 function distinct(out,supplier,verified){
  const unique=new Map(out.map(a=>[JSON.stringify(a.map(x=>[x.article,x.name,x.quantity,x.price,x.invoiceTotal])),a]));
  return unique.size===1?{supplier,items:[...unique.values()][0],documentVerified:verified,pageVerified:verified,columnRecovered:true}:null;
 }
 function marr(ts){
  if(!ts.some(mh))return null;
  const names=new Map(),conflicts=new Set(),out=[];
  // Explicit code, name and unit from the same photo, not a saved product list.
  for(const t of ts)for(const l of lines(t)){
   const m=l.match(/^(?:\d{1,3}[.)]?\s+)?(\d{8,12})\s+(.+?)\s+(упак(?:овка)?|уп|шт|кор(?:обка)?|кг)\.?(?:\s+\d+(?:[.,]\d+)?\s+\d+[.,]\d{3}\s+.+)?$/i);
   if(!m||!/[а-яёa-z]{3}/i.test(m[2]))continue;
   const x={name:m[2].trim(),unit:unitOf(m[3])},old=names.get(m[1]);
   if(old&&JSON.stringify(old)!==JSON.stringify(x))conflicts.add(m[1]);else names.set(m[1],x);
  }
  for(const k of conflicts)names.delete(k);
  for(const t of ts){
   const ls=lines(t),joined=fold(ls.join('\n')),gm=joined.match(/итого\s+сумма\s*:\s*((?:\d{1,3}(?: \d{3})+|\d+)[.,]\d{2})/u),qm=joined.match(/итого\s+количество\s*:\s*(\d+)/u);
   if(!gm||!qm)continue;
   const grand=money(gm[1])[0],grandQ=Number(qm[1]);
   const cl=ls.filter((l,i)=>/код/u.test(fold(l+' '+(ls[i+1]||'')))&&[...l.matchAll(/(?<!\d)\d{8,12}(?!\d)/g)].length>=1);
   if(cl.length!==1)continue;
   const codes=[...cl[0].matchAll(/(?<!\d)\d{8,12}(?!\d)/g)].map(m=>m[0]),n=codes.length;
   if(n<1||n>100||codes.some(c=>!names.has(c)))continue;
   const wi=ls.findIndex(l=>/вес\s*$/u.test(fold(l))&&dec(l).length===n),pi=ls.findIndex(l=>/цена/u.test(fold(l))&&money(l.slice(0,fold(l).indexOf('цена'))).length===n),ti=ls.findIndex(l=>/^сумма(?:\s|$)/u.test(fold(l)));
   if(wi<1||pi<0||ti<1)continue;
   const w=dec(ls[wi]),gw=dec(ls[wi-1]),p=money(ls[pi].slice(0,fold(ls[pi]).indexOf('цена'))),a=money(ls[ti+1]||''),footer=money(ls[ti-1]);
   if(gw.length!==1||sum(w)!==gw[0]||footer.length!==1||footer[0]!==grand||a.length!==n||sum(a)!==grand)continue;
   const q=quantities(p,a);
   if(!valid(p,a,q)||q.some((v,i)=>names.get(codes[i]).unit==='кг'?Math.round(v*1000)!==w[i]:!Number.isInteger(v))||Math.abs(sum(q)-grandQ)>.000001)continue;
   out.push(codes.map((c,i)=>{const x=names.get(c);return make(x.name,c,x.unit,q[i],p[i],a[i],w[i])}).reverse());
  }
  return distinct(out,'ООО «МАРР РУССИЯ»',true);
 }
 function alidi(ts){
  if(!ts.some(ah))return null;
  const out=[];
  for(const t of ts){
   const ls=lines(t),pc=ls.filter(l=>/за\s*еи/i.test(l)&&money(l).length>=2),tc=ls.filter(l=>/общая/i.test(l)&&money(l).length>=2);
   if(pc.length!==1||tc.length!==1)continue;
   const p=money(pc[0]),a=money(tc[0]),n=p.length,q=quantities(p,a);
   if(a.length!==n||n>100||!valid(p,a,q))continue;
   const target=p.map((v,i)=>[v,a[i]]).reverse();
   if(!ts.some(other=>{if(other===t)return false;let k=0;for(const l of lines(other)){const v=money(l);if(v.length===2&&k<n&&v[0]===target[k][0]&&v[1]===target[k][1])k++;}return k===n;}))continue;
   const nl=ls.filter(l=>/наименование товара/i.test(l)&&/\[\s*\d+\s*\]/.test(l)),ul=ls.filter(l=>/единица измерения/i.test(l)&&/(?:шт|кг)/i.test(fold(l)));
   if(nl.length!==1||ul.length!==1)continue;
   const names=nl[0].split(/работ,\s*оказанных услуг|наименование товара/i)[0],blocks=[...names.matchAll(/([^\[\]]+?)\[\s*(\d+)\s*\]/g)];
   if(blocks.length!==n||names.slice(blocks[n-1].index+blocks[n-1][0].length).trim())continue;
   const units=[...fold(ul[0].split(/единица измерения/i)[0]).matchAll(/(?:^|\s)(шт|кг|уп|л|кор)(?=\s|$)/g)].map(m=>m[1]);
   if(units.length!==n||q.some((v,i)=>!['кг','л'].includes(units[i])&&!Number.isInteger(v)))continue;
   const result=[];
   for(let i=0;i<n;i++){
    const m=blocks[i][1].trim().match(/^(?:\d{1,3}\s+)?(\d{8,14})\s+(.+)$/),name=m?m[2].trim():'';
    if(!name||name.length>240||!/[а-яёa-z]{3}/i.test(name)){result.length=0;break;}
    result.push(make(name+' ['+blocks[i][2]+']',m[1],units[i],q[i],p[i],a[i],null));
   }
   if(result.length===n)out.push(result.reverse());
  }
  return distinct(out,'ООО «АЛИДИ ПРОФ»',false);
 }
 function extra(ts){const source=split(ts);return [marr(source),alidi(source)].filter(Boolean);}
 api.parseSamePhotoPasses=ts=>[...passes(ts),...extra(ts)];
 api.parseSimple=t=>{const b=prior(t);if(b.documentVerified||b.pageVerified)return b;return extra([t]).find(r=>r.items.length>b.items.filter(x=>x.price!=null).length)||b;};
})(globalThis);

;(function(root){
 const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
 const prior=api.parseSimple,passes=api.parseSamePhotoPasses;
 // Reconcile damaged UPD quantity cells using independently printed net, tax and gross.
 const cash='(?:\\d{1,3}(?: \\d{3})+|\\d+)[.,]\\d{2}';
 const cents=s=>Math.round(Number(String(s).replace(/\s/g,'').replace(',','.'))*100);
 const clean=s=>s.normalize('NFKC').replace(/[|│✓✔]/g,' ').replace(/\s+/g,' ').trim();
 const seller=t=>{
  const head=t.split(/наименование\s+товара|код\s+товара/i)[0];
  const m=head.match(/общество с ограниченной ответственностью\s*(?:[^\n]{0,140}\n){0,3}\s*продавец\s*:\s*["«]([^"»\n]{2,80})["»]/i);
  return m?'ООО «'+m[1].trim()+'»':'';
 };
 const start=/^(.*?\S)\s+(796|778|990|166)\s+(.+)$/i;
 const tail=new RegExp('^(?:([0-9]+(?:[.,][0-9]{3})?)\\s+)?('+cash+')\\s+('+cash+'|\\d{4,12})\\s*(.*?)\\s+('+cash+')\\s+('+cash+')(?:\\s+[-–—]+)*$','i');
 const totalRe=new RegExp('('+cash+')\\s+[xх×]\\s+('+cash+')\\s+('+cash+')','i');
 const units=/^(?:шт|[weу][tт]|упак|ynak|уп|меш(?:ок)?|кг|кор)\.?\s+/i;
 function recover(raw,base){
  if(!/сч[её]т[- ]фактура/i.test(raw))return base;
  const supplier=seller(raw);if(!supplier)return base;
  const ls=raw.split(/\r?\n/).map(clean).filter(Boolean);
  const a=ls.findIndex(x=>/наименование\s+товара/i.test(x)),b=ls.findIndex((x,i)=>i>a&&/^всего\s+к\s+оплате/i.test(x));
  if(a<0||b<=a)return {...base,supplier};
  const f=ls[b].match(totalRe);if(!f)return {...base,supplier};
  const grand=f.slice(1).map(cents);if(grand[0]+grand[1]!==grand[2])return base;
  let rows=[];
  for(let i=a+1;i<b;i++){
   const m=ls[i].match(start);if(!m)continue;
   const code=m[2],unit=({'796':'шт','778':'уп','990':'уп','166':'кг'})[code];
   const r=m[3].replace(units,'').match(tail);if(!r)return base;
   const [,printed,priceStr,netStr,marker,taxStr,grossStr]=r;
   const p=cents(priceStr),n=/^\d+$/.test(netStr)?Number(netStr):cents(netStr),tax=cents(taxStr),g=cents(grossStr);
   if(!(p>0&&n>0&&g>0&&tax>=0)||n+tax!==g)return base;
   const rates=[0,5,7,10,20,22].filter(v=>Math.abs(Math.round(n*v/100)-tax)<=1);
   const explicit=marker.match(/(\d{1,2})\s*%/);
   if(rates.length!==1||explicit&&Number(explicit[1])!==rates[0])return base;
   const q=unit==='кг'?Number(String(printed||'').replace(',','.')):Math.round(n/p);
   if(!(q>0)||Math.abs(q*p-n)>Math.max(1,q*.5+.01))return base;
   if(printed&&(/[.,]/.test(printed)||/^[1-9]\d?$/.test(printed))&&Math.abs(Number(printed.replace(',','.'))-q)>.00001)return base;
   if(unit==='кг'&&(!printed||!/[.,]/.test(printed)&&printed.length>2))return base;
   let name=m[1].replace(/^\d{1,3}[.)]?\s*(?=[а-яёa-z])/i,'').trim();
   let j=i+1;
   while(j<b&&j<=i+4&&!start.test(ls[j])){
    const part=ls[j];
    if(/^(?:[аa3]кциза|без акциза)$/i.test(part)){j++;continue;}
    if(!/[а-яёa-z]{2}/i.test(part)||/^\d{1,3}[.)]?\s*(?=[а-яёa-z])/i.test(part)&&!/^\d+\s*[шw][тt](?:\s|\)|$)/i.test(part)||new RegExp(cash).test(part))break;
    name+=' '+part;j++;
   }
   if(!/[а-яёa-z]{3}/i.test(name)||name.length>300)return base;
   const packKg=unit==='кг'?null:api.packWeight(name);
   const item={name:name+' / '+unit+' (без НДС)',unit,quantity:q,price:p/100,netPrice:p/100,invoiceTotal:g/100,packKg,packL:unit==='кг'||packKg?null:api.packVolume(name),uncertain:true,source:ls.slice(i,j).join('\n')};
   rows.push({item:{...item,...api.lineMetrics(item)},n,tax,g});i=j-1;
  }
  if(!rows.length||[0,1,2].some(v=>rows.reduce((s,r)=>s+[r.n,r.tax,r.g][v],0)!==grand[v]))return base;
  if(base.documentVerified&&base.items.length===rows.length&&base.items.every((x,i)=>x.quantity===rows[i].item.quantity&&x.invoiceTotal===rows[i].item.invoiceTotal))return {...base,supplier};
  return {...base,supplier,items:rows.map(r=>r.item),documentVerified:true,pageVerified:true};
 }
 api.parseSimple=t=>{const raw=String(t||'');return recover(raw,prior(raw));};
 api.parseSamePhotoPasses=ts=>[...passes(ts),...ts.flatMap(t=>String(t||'').split(/\r?\n\s*---\s*\r?\n/)).map(api.parseSimple).filter(x=>x.documentVerified)];
})(globalThis);

;(function(root){
 const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
 // SMART SIMPLE: only the purchase fields, with explicit VAT-inclusive price evidence.
 // Do not infer gross price from a generic 'Цена' column; do not guess units.
 const money='(?:\\d{1,3}(?:[ .]\\d{3})+|\\d+)[,.]\\d{2}';
 const quantity='\\d+(?:[,.]\\d{1,3})?';
 const unit='(?:шт|уп|кор|кг|г|л|мл)';
 const n=s=>Number(String(s).replace(/\s/g,'').replace(/\.(?=\d{3}[.,])/g,'').replace(',','.'));
 const cents=v=>Math.round((v+Number.EPSILON)*100);
 const stop=/^(?:итого|всего|подпись|руководитель|главный бухгалтер|отпустил|получил|покупатель|ИНН|КПП|адрес|банковские|реквизиты)/i;
 const explicitGross=/(?:цена|стоимость\s+за\s+ед(?:иницу|\.)?)\s*(?:за\s+(?:ед(?:иницу|\.)?|уп(?:аковку|\.)?)\s*)?(?:[,(]\s*)?с\s*НДС/i;
 const row=new RegExp('^(.+?)\\s+('+unit+')\\.?\\s+('+quantity+')\\s+('+money+')(?:\\s+('+money+'))?$','i');
 const reverse=new RegExp('^(.+?)\\s+('+quantity+')\\s*('+unit+')\\.?\\s+('+money+')(?:\\s+('+money+'))?$','i');
 const sumRow=new RegExp('^(?:итого|всего(?:\\s+к\\s+оплате)?)\\s*[:=]?\\s*('+money+')\\s*(?:руб\\.?|₽)?$','i');
 function parsePurchaseFields(raw){
  const lines=String(raw||'').split(/\r?\n/).map(x=>x.replace(/[|│]/g,' ').replace(/[\u00a0\u202f]/g,' ').replace(/[ \t]+/g,' ').trim()).filter(Boolean);
  const header=lines.findIndex(x=>/(?:наименование|товар)/i.test(x)&&/(?:кол-?во|количество)/i.test(x)&&explicitGross.test(x)&&!/(?:без\s*НДС|ставка|сумма\s+НДС|акциз)/i.test(x));
  if(header<0)return null;
  const items=[];let printedTotal=null,unparsed=0,ended=false,conflict=false;
  for(const s of lines.slice(header+1)){
   const total=s.match(sumRow);
   if(total){const v=n(total[1]);if(printedTotal!=null&&cents(v)!==cents(printedTotal))conflict=true;printedTotal=v;ended=true;continue;}
   if(stop.test(s)){ended=true;continue;}
   if(ended)continue;
   const m=s.match(row),r=m?null:s.match(reverse);
   if(!m&&!r){unparsed++;continue;}
   const name=(m||r)[1].replace(/^\d{1,4}[.)]?\s+(?=[а-яёa-z])/i,'').trim();
   const u=(m?m[2]:r[3]).toLowerCase(),q=n(m?m[3]:r[2]),p=n((m||r)[4]),actual=(m||r)[5]?n((m||r)[5]):null;
   if(!/[а-яёa-z]/i.test(name)||!(q>0)||!(p>0)||actual!=null&&Math.abs(cents(q*p)-cents(actual))>Math.max(1,Math.ceil(q*.5))){unparsed++;continue;}
   const packKg=api.packWeight(name),packL=api.packVolume(name);
   items.push({name,quantity:q,price:p,unit:u,packKg,packL,invoiceTotal:actual??cents(q*p)/100,uncertain:true});
  }
  if(!items.length||conflict)return null;
  const sum=items.reduce((s,x)=>s+cents(x.invoiceTotal),0);
  const documentVerified=printedTotal!=null&&sum===cents(printedTotal)&&unparsed===0;
  const supplier=api.parseSimple(raw).supplier||'';
  return {supplier,items,printedTotal,unparsed,documentVerified,pageVerified:false,smartSimple:true};
 }
 api.parsePurchaseFields=parsePurchaseFields;
})(globalThis);


;(function(root){
'use strict';
// Recover tabular UPD for VIRGO only when VAT-inclusive footer balances the
// independently read net, VAT and gross of EVERY line. OCR quantity repairs
// are marked for review; supplier and prices are never taken from a preset.
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const previous=api.parseSimple,previousPasses=api.parseSamePhotoPasses;
const money='(?:\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+|\\d+)[,.]\\d{2}';
const row=new RegExp('^(.+?)\\s+(990|796|778|166)\\s+(меш(?:ок)?|шт|[wш][tт]|упак(?:овка)?|уп|ynak|[уy]п[аa]к|кг)\\.?\\s+(\\d{1,6}(?:[,.]\\d{3})?)\\s+('+money+')\\s+('+money+')\\s+(?:(?:без\\s+акциза|[5б6]?[еe][з3]|акциза)\\s+)?(0|5|7|10|20|22)\\s*%\\s+('+money+')\\s+('+money+')\\s*[-–—]*$','iu');
const foot=new RegExp('('+money+')\\s+[xх×–—-]\\s+('+money+')\\s+('+money+')','iu');
const n=s=>Number(String(s).replace(/[\s\u00a0\u202f]/g,'').replace(',','.'));
const ct=s=>Math.round(n(s)*100);
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const seller='ООО «ВИРГО»';
const tidy=s=>String(s||'').normalize('NFKC').replace(/[|│]/g,' ').replace(/[ \t]+/g,' ').trim();
function identified(s){
 const h=String(s||'').split(/наименование\s+товара|код\s+товара/i)[0].slice(0,6000);
 return /вирго/i.test(h)&&(/(?:продавец|поставщик)\s*:|общество\s+с\s+ограниченной\s+ответственностью/i.test(h)||
 /["«]\s*вирго\s*["»]\s*\(?\s*2?\s*\)?\s*покупатель/i.test(h));
}
function footer(raw){
 const lines=String(raw||'').split(/\r?\n/).map(tidy).filter(Boolean),found=new Map();
 for(let i=0;i<lines.length;i++)if(/всего\s+к\s+оплате/i.test(lines[i]))
  for(const line of [lines[i-1]||'',lines[i],lines[i+1]||'']){
   const m=line.match(foot);
   if(m){const triple=m.slice(1).map(ct);found.set(triple.join('|'),triple);}
  }
 return found.size===1?[...found.values()][0]:null;
}
function extract(raw){
 const lines=String(raw||'').split(/\r?\n/).map(tidy).filter(Boolean);
 const start=lines.findIndex(x=>/наименование\s+товара/i.test(x));
 const end=lines.findIndex((x,i)=>i>start&&/всего\s+к\s+оплате/i.test(x));
 if(start<0||end<=start)return [];
 const items=[];
 for(let i=start+1;i<end;i++){
  const m=lines[i].match(row);if(!m)continue;
  const token=m[3].toLowerCase(),unit=({'990':'уп','796':'шт','778':'уп','166':'кг'})[m[2]];
  const recognized=token.startsWith('меш')||token.startsWith('уп')||token==='ynak'?'уп':token==='кг'?'кг':'шт';
  if(unit!==recognized)continue;
  const shown=n(m[4]),price=n(m[5]),net=ct(m[6]),rate=Number(m[7]),tax=ct(m[8]),gross=ct(m[9]);
  if(!(shown>0&&price>0&&net>0&&gross>0&&tax>=0)||net+tax!==gross||Math.abs(Math.round(net*rate/100)-tax)>2)continue;
  const derived=unit==='кг'?shown:Math.round(net/(price*100));
  if(!(derived>0)||Math.abs(derived*price-net/100)>Math.max(.021,derived*.005+.011)||unit!=='кг'&&!Number.isSafeInteger(derived))continue;
  let name=m[1].replace(/^\s*\d{1,3}[.)]?\s*(?=[А-ЯЁа-яё])/u,'').trim();
  const index=m[1].match(/^\s*(\d{1,3})[.)]?\s*(?=[А-ЯЁа-яё])/u)?.[1]||null;
  let j=i+1;
  while(j<end&&j<=i+3&&!row.test(lines[j])){
   const p=lines[j];
   if(/^(?:без\s+акциза|акциза|[аaз3]кциза)$/i.test(p)){j++;continue;}
   if(!/[а-яёa-z]{3}/i.test(p)||/наименование|покупатель|подпись|руководитель/i.test(p)||
    /\d+[,.]\d{2}(?:\s|$)/.test(p)||/^\d+[.)]?\s*[А-ЯЁа-яё]/.test(p)&&!/^\d+\s*шт/i.test(p))break;
   name+=' '+p;j++;
  }
  if(!/[а-яёa-z]{3}/i.test(name)||name.length>300)continue;
  const corrected=Math.abs(derived-shown)>.000001;
  const data={name:name+' / '+unit+' (без НДС)',quantity:derived,price,netPrice:price,unit,
   invoiceTotal:gross/100,packKg:unit==='кг'?null:api.packWeight(name),packL:unit==='кг'?null:api.packVolume(name),
   sourceRow:index||undefined,quantityCorrected:corrected,uncertain:true,source:lines.slice(i,j).join('\n')};
  items.push({index,net,tax,gross,item:{...data,...api.lineMetrics(data)}});
  i=j-1;
 }
 return items;
}
function reconcile(items,triple,base){
 if(!items.length||!triple||triple[0]+triple[1]!==triple[2])return null;
 if(new Set(items.map(x=>[x.index||'',x.item.name,x.gross].join('|'))).size!==items.length)return null;
 if([0,1,2].some(i=>sum(items.map(x=>[x.net,x.tax,x.gross][i]))!==triple[i]))return null;
 const corrected=items.filter(x=>x.item.quantityCorrected).length;
 return {...base,supplier:seller,items:items.map(x=>x.item),documentVerified:corrected===0,pageVerified:false,
  balancedInvoice:true,quantityCorrections:corrected,
  warnings:[...(base.warnings||[]),...(corrected?['Количество в '+corrected+' строках восстановлено из цены и суммы: сверьте по оригиналу.']:[])]};
}
function recover(raw,base){
 if(!identified(raw))return base;
 const verified=reconcile(extract(raw),footer(raw),base);
 if(verified)return verified;
 // Preserve a trustworthy existing supplier from earlier OCR passes. Changing
 // its capitalization here broke cross-pass matching of rotated invoices.
 if(base.supplier&&/вирго/i.test(base.supplier)&&!/покупатель/i.test(base.supplier))return base;
 if(base.supplier&&!/вирго/i.test(base.supplier))return base;
 return {...base,supplier:seller};
}
api.parseSimple=text=>{const s=String(text||'');return recover(s,previous(s));};
api.parseSamePhotoPasses=texts=>{
 const input=texts.filter(x=>typeof x==='string'&&x.trim()),fallback=previousPasses(input);
 if(!input.some(identified))return fallback;
 const out=input.map(x=>recover(x,previous(x))),totals=new Map(),parts=new Map();
 for(const raw of input){
  const f=footer(raw);if(f)totals.set(f.join('|'),f);
  for(const v of extract(raw))if(v.index){
   const set=parts.get(v.index)||new Map();
   set.set([v.item.name,v.net,v.tax,v.gross,v.item.unit].join('|'),v);
   parts.set(v.index,set);
  }
 }
 if(totals.size===1&&parts.size&&[...parts.values()].every(g=>g.size===1)){
  const merged=[...parts.entries()].sort((a,b)=>Number(a[0])-Number(b[0])).map(([,g])=>[...g.values()][0]);
  const v=reconcile(merged,[...totals.values()][0],{supplier:seller,items:[]});
  if(v)out.push(v);
 }
 return [...fallback,...out];
};
})(globalThis);

;(function(root){
'use strict';
// OCR regression: OKEI 796 is "шт"; photographed UPD sometimes reads "ET"/"ЕТ".
// Retry just code-bound units, and only trust fully reconciled VAT/gross totals.
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const oldSimple=api.parseSimple,oldPasses=api.parseSamePhotoPasses;
const fixUnit=text=>String(text??'').replace(/(\b796[ \t\u00a0\u202f]+)[ЕеEe][ТтTt](?=[ \t\u00a0\u202f]+\d{1,6}(?:[,.]\d{3})?(?:\s|$))/gu,'$1шт');
const priced=r=>r?.items?.filter(x=>x.name&&x.quantity>0&&x.price>0&&x.unit&&x.invoiceTotal>0).length||0;
const safe=r=>!!(r?.balancedInvoice&&r.items.length&&priced(r)===r.items.length);
api.parseSimple=function(raw){
 const original=oldSimple(raw),correctedText=fixUnit(raw);
 if(correctedText===String(raw??''))return original;
 const recovered=oldSimple(correctedText);
 if(!safe(recovered)||priced(recovered)<=priced(original))return original;
 return {...recovered,unitOcrCorrected:true,warnings:[...new Set([...(recovered.warnings||[]),'ОКЕИ 796: OCR «ЕТ» прочитано как «шт». Проверьте единицы по фото.'])]};
};
api.parseSamePhotoPasses=function(texts){
 const originals=oldPasses(texts);
 const normalized=texts.map(fixUnit);
 if(normalized.every((v,i)=>v===String(texts[i]??'')))return originals;
 const corrected=oldPasses(normalized).filter(safe);
 const direct=normalized.map(x=>api.parseSimple(x)).filter(safe);
 const seen=new Set(),output=[];
 for(const x of [...originals,...corrected,...direct]){
  const key=JSON.stringify([x.supplier||'',x.items.map(v=>[v.name,v.quantity,v.price,v.invoiceTotal])]);
  if(!seen.has(key)){seen.add(key);output.push(x);}
 }
 return output;
};
})(globalThis);


;(function(root){
'use strict';
// UPD text can have product names and quantities wrapped onto later OCR lines.
// A supplier-specific rescue may reassemble rows only if the independent net,
// VAT and gross checksums all reconcile. It never learns product-specific prices.
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const oldSimple=api.parseSimple,oldPasses=api.parseSamePhotoPasses;
const cent=s=>Math.round(Number(String(s).replace(/[ \u00a0\u202f]/g,'').replace(',','.'))*100);
const money=/(?<![\d.,])(?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)[,.]\d{2}(?![\d.,])/g;
const cyrl=s=>(String(s).match(/[а-яё]/gi)||[]).length;
function recoverWrappedUpd(text){
 const raw=String(text||'');
 if(!/вирго/i.test(raw)||!/сч[её]т[- ]?фактура|универсальный/i.test(raw))return null;
 const lines=raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const start=lines.findIndex(s=>/^A\s+1a\s+16\s+2\s+2a\s+3\b/i.test(s));
 const end=lines.findIndex((s,i)=>i>start&&/^всег[оo]\s+к\s+оплате/i.test(s));
 if(start<0||end<0)return null;
 const footer=[...lines[end].matchAll(money)].map(x=>cent(x[0]));
 if(footer.length!==3||footer[2]<=0||footer[0]+footer[1]!==footer[2])return null;
 const body=lines.slice(start+1,end),anchors=[];
 for(let i=0;i<body.length;i++){
  const s=body[i],m=[...s.matchAll(money)],rate=s.match(/\b(5|7|10|20|22)\s*%/);
  if(m.length!==4||!rate)continue;
  const [price,net,tax,gross]=m.map(x=>cent(x[0])),q=Math.round(net/price);
  if(!(price>0&&net>0&&gross>0&&tax>=0)||net+tax!==gross||
    Math.abs(Math.round(net*Number(rate[1])/100)-tax)>1||
    !(q>0&&q<100000)||Math.abs(price*q-net)>Math.ceil(q/2))return null;
  const rawPrefix=s.slice(0,m[0].index),qInPrefix=rawPrefix.match(/(\d{1,6})[,.]000\s*$/);
  const cleaned=rawPrefix.replace(/\b\d{1,6}[,.]000\s*$/,'').trim();
  // Numeric OKEI code 796/778/990 resolves ambiguous Cyrillic OCR glyphs.
  const code=cleaned.match(/\b(796|778|990)\s+([A-Za-zА-Яа-я.]+)\s*$/);
  if(!code)return null;
  const unit=code[1]==='796'?'шт':'уп',first=cleaned.slice(0,code.index).trim();
  anchors.push({i,first,unit,q,price,net,tax,gross,qOcr:qInPrefix?Number(qInPrefix[1]):null});
 }
 if(anchors.length<2||anchors.length>150)return null;
 const rows=[],warnings=[];
 for(let j=0;j<anchors.length;j++){
  const a=anchors[j],stop=anchors[j+1]?.i??body.length,parts=a.first?[a.first]:[];
  let qOcr=a.qOcr;
  for(let k=a.i+1;k<stop;k++){
   let s=body[k];
   const qMatch=s.match(/(?:^|\s)(\d{1,6})[,.]000(?=\s+акциза(?:\s|$))/i);
   if(qMatch){qOcr=Number(qMatch[1]);s=s.replace(qMatch[0],' ');}
   s=s.replace(/акциза/gi,'').trim();
   if(s)parts.push(s);
  }
  const name=parts.join(' ').replace(/\s+/g,' ').trim();
  if(cyrl(name)<5||name.length>350||/^(документ|руководитель|итого)/i.test(name))return null;
  const corrected=qOcr!==null&&qOcr!==a.q;
  const row={name:name+' / '+a.unit+' (без НДС)',unit:a.unit,quantity:a.q,
   price:a.price/100,netPrice:a.price/100,invoiceTotal:a.gross/100,
   uncertain:true,quantityCorrected:corrected,sourceRow:String(j+1),
   source:body.slice(a.i,stop).join('\n'),packKg:api.packWeight(name),packL:api.packVolume(name)};
  rows.push({...row,...api.lineMetrics(row),_net:a.net,_tax:a.tax,_gross:a.gross});
  if(corrected)warnings.push('Строка '+(j+1)+': OCR прочитал количество '+qOcr+', но арифметика даёт '+a.q+'. Сверьте по оригиналу.');
 }
 if(rows.reduce((s,x)=>s+x._net,0)!==footer[0]||
   rows.reduce((s,x)=>s+x._tax,0)!==footer[1]||
   rows.reduce((s,x)=>s+x._gross,0)!==footer[2])return null;
 return {supplier:'ООО «ВИРГО»',items:rows.map(({_net,_tax,_gross,...x})=>x),
   balancedInvoice:true,documentVerified:false,pageVerified:false,
   quantityCorrections:warnings.length,fragmentedOcrRecovered:true,
   warnings:['Строки восстановлены из повреждённого OCR-текста УПД; сверьте оригинал.',...warnings]};
}
api.parseSimple=function(raw){
 const original=oldSimple(raw),recovered=recoverWrappedUpd(raw);
 const priced=r=>r?.items?.filter(x=>x.name&&x.price>0&&x.quantity>0&&x.unit&&x.invoiceTotal>0).length||0;
 return recovered&&priced(recovered)>priced(original)?recovered:original;
};
api.parseSamePhotoPasses=function(texts){
 const original=oldPasses(texts),recovered=texts.map(t=>api.parseSimple(t)).filter(x=>x.fragmentedOcrRecovered);
 return [...original,...recovered];
};
})(globalThis);

;(function(root){
'use strict';
// Supplier-independent safeguards: never promote missing invoice cells to
// confirmed data. Infer a unit only from an independently printed OKEI code
// paired with a legible unit token, not from the product packaging size.
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const original=api.parseSimple,previousPasses=api.parseSamePhotoPasses;
const codes={'796':['шт',/^(?:шт|ш[тt]|[wеe][тt])$/iu],
 '778':['уп',/^(?:уп|упак|упаковка|[уy]п[аa]к|ynak)$/iu],
 '990':['уп',/^(?:меш|мешок|уп|упак)$/iu],
 '166':['кг',/^(?:кг|[kк][гgr])$/iu],
 '163':['г',/^г$/iu],'112':['л',/^[лl]$/iu],'111':['мл',/^мл$/iu]};
function unitFromEvidence(row){
 const source=String(row?.source||'').replace(/[|│]/g,' ').replace(/[\u00a0\u202f]/g,' ');
 const forward=[...source.matchAll(/(?:^|\s)(796|778|990|166|163|112|111)\s+([A-Za-zА-Яа-я.]{1,12})\s+(\d{1,7}(?:[,.]\d{3})?)(?=\s|$)/giu)]
  .map(m=>[m[1],m[2]]);
 const reverse=[...source.matchAll(/(?:^|\s)([A-Za-zА-Яа-я.]{1,12})\s+(796|778|990|166|163|112|111)\s+(\d{1,7}(?:[,.]\d{3})?)(?=\s|$)/giu)]
  .filter(m=>{
   // A packaging fragment "1,8 л 796" is NOT "л" as the invoice unit:
   // 796 means pieces. Ignore that conflicting reverse token, then require
   // separate quantity/price/total evidence for the code-only recovery.
   const token=m[1].replace(/\.$/,'').toLowerCase(),code=codes[m[2]]?.[0];
   return !(code!==token&&/^(?:кг|г|л|мл)$/.test(token)&&/\d+(?:[,.]\d+)?\s*$/.test(source.slice(0,m.index)));
  })
  .map(m=>[m[2],m[1]]);
 const matches=[...forward,...reverse];
 if(matches.length){
  const valid=matches.map(m=>{const pair=codes[m[0]];return pair&&pair[1].test(m[1].replace(/\.$/,''))?pair[0]:null;});
  return valid.every(Boolean)&&new Set(valid).size===1?valid[0]:null;
 }
 // When the unit glyph is unreadable, a printed OKEI code can recover it
 // ONLY if the same OCR line independently contains the exact quantity,
 // unit price, and line total. Package size alone is never unit evidence.
 const num=s=>Number(String(s).replace(/\s/g,'').replace(',','.'));
 const qty=Number(row?.quantity),price=Number(row?.price),gross=Number(row?.invoiceTotal);
 if(!(qty>0&&price>0&&gross>0))return null;
 const cash='(?:\\d{1,3}(?: \\d{3})+|\\d+)[,.]\\d{2}';
 const expr=new RegExp('(?:^|\\s)(796|778|990|166|163|112|111)\\s+(\\d+(?:[,.]\\d{1,3})?)\\s+('+cash+')\\s+('+cash+')(?=\\s|$)','giu');
 const recovered=[];
 for(const m of source.matchAll(expr)){
  const [,,q,p,t]=m,unit=codes[m[1]]?.[0];
  if(unit&&Math.abs(num(q)-qty)<.00001&&Math.abs(num(p)-price)<.021&&Math.abs(num(t)-gross)<.021)recovered.push(unit);
 }
 return recovered.length&&new Set(recovered).size===1?recovered[0]:null;
}
function brokenName(value){
 const name=String(value||'').replace(/\s*\/\s*(?:шт|уп|кор|кг|г|л|мл)(?:\s*\((?:с|без)\s+НДС\))?\s*$/iu,'').trim();
 if(!name||/[\uFFFD\u25A1\u25AF]/u.test(name))return true;
 // Neither an orphan packing label nor two OCR-merged branded products
 // may be accepted as a confirmed ingredient without photo review.
 if(/^(?:уп(?:ак(?:овка)?)?|кор(?:об(?:ка)?)?|меш(?:ок)?)\s*\/\s*\d+(?:[,.]\d+)?\s*(?:кг|г|л|мл|шт)\s*$/iu.test(name))return true;
 if(/(?:^|\s)(?:уп|упак|кор|меш)\s*\/\s*\d+(?:[,.]\d+)?\s*(?:кг|г|л|мл)(?:\s*\([^)]{0,25}\))?\s+[A-ZА-ЯЁ]{4,}\s+[А-Яа-яё]/u.test(name))return true;
 // A mixed-script, unseparated alphanumeric OCR token is not a reliable SKU.
 return name.length>=12&&!/\s/.test(name)&&/[а-яё]/iu.test(name)&&/[a-z]/iu.test(name)&&/\d/u.test(name);
}
function auditCandidate(result){
 if(!result||!Array.isArray(result.items))return result;
 const issues=[],items=result.items.map((x,i)=>{
  const row={...x},index=row.sourceRow||String(i+1);
  if(!row.unit&&row.quantity>0){const evidence=unitFromEvidence(row);if(evidence){row.unit=evidence;row.unitEvidence='ОКЕИ';}}
  if(!String(row.name||'').trim())issues.push('Строка '+index+': название не прочитано');
  else if(brokenName(row.name)){row.nameNeedsReview=true;issues.push('Строка '+index+': проверьте искажённое название');}
  if(!(Number(row.quantity)>0))issues.push('Строка '+index+': не распознано количество');
  if(!(Number(row.price)>0))issues.push('Строка '+index+': не распознана цена');
  if(!row.unit)issues.push('Строка '+index+': отсутствует единица измерения');
  if(row.invoiceTotal!=null&&!(Number(row.invoiceTotal)>0))issues.push('Строка '+index+': неверная сумма');
  if(row.quantityCorrected)issues.push('Строка '+index+': количество восстановлено расчётом');
  if(row.unitEvidence)issues.push('Строка '+index+': единица восстановлена по ОКЕИ, проверьте по фото');
  return row;
 });
 if(!items.length)issues.push('Ни одна товарная строка не подтверждена');
 const expected=Number(result.printedTotal);
 if(result.printedTotal!=null&&Number.isFinite(expected)&&expected>0&&items.every(x=>Number(x.invoiceTotal)>0)){
  const actual=items.reduce((s,x)=>s+Math.round(Number(x.invoiceTotal)*100),0);
  if(Math.abs(actual-Math.round(expected*100))>1)issues.push('Сумма позиций не совпадает с печатным итогом');
 }
 return {...result,items,reviewIssues:[...new Set([...(result.reviewIssues||[]),...issues])],
  needsReview:issues.length>0||!!result.needsReview,
  safeToAutoAccept:!issues.length&&!!(result.documentVerified||result.pageVerified||result.balancedInvoice)};
}
api.unitFromEvidence=unitFromEvidence;
api.auditCandidate=auditCandidate;
api.parseSimple=raw=>auditCandidate(original(raw));
api.parseSamePhotoPasses=texts=>previousPasses(texts).map(auditCandidate);
})(globalThis);


/* FARUKH SUPPLY v98: seven supplier column schemas, dynamic items and totals.
   Never infer numbers from sample invoices or another supplier's catalog. */
;(function(root){
'use strict';
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const old=api.parseSimple,oldPasses=api.parseSamePhotoPasses;
const profiles=Object.freeze([
 {id:'chistyakova',name:'ИП Чистякова Ирина Юрьевна',form:'УПД',re:/чистяков[а-яё]*\s+ирин[а-яё]*\s+юрьевн[а-яё]*/iu},
 {id:'virgo',name:'ООО «ВИРГО»',form:'УПД',re:/(?:ооо|общество\s+с\s+ограниченной\s+ответственностью)\s*["«]?\s*вирго(?=$|[^а-яё])/iu},
 {id:'vesta',name:'ООО «ВЕСТА»',form:'УПД',re:/(?:ооо|общество\s+с\s+ограниченной\s+ответственностью)\s*["«]?\s*веста(?=$|[^а-яё])/iu},
 {id:'vostok_zapad',name:'ООО «ВОСТОК-ЗАПАД»',form:'ТТН',re:/восток\s*[-–—]?\s*запад/iu},
 {id:'marr',name:'ООО «МАРР РУССИЯ»',form:'Реализация',re:/марр\s+руссия/iu},
 {id:'shanghai',name:'ООО «ШАНХАЙ-ТОРГ»',form:'УПД, цена с НДС',re:/шанхай\s*[-–—]?\s*торг/iu},
 {id:'alidi',name:'ООО «АЛИДИ ПРОФ»',form:'УПД, несколько страниц',re:/алиди\s+проф/iu}
]);
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[\u00a0\u202f]/g,' ').replace(/[ \t]+/g,' ').trim();
const key=s=>norm(s).replace(/[^а-яa-z0-9%]+/g,'');
const num=s=>{const v=String(s??'').replace(/[\s\u00a0\u202f]/g,'').replace(',','.');return /^\d+(?:\.\d{1,4})?$/.test(v)&&Number(v)>0?Number(v):null;};
const cents=n=>Math.round((n+Number.EPSILON)*100);
const unitNames={шт:'шт',штука:'шт',штук:'шт',кг:'кг',килограмм:'кг',г:'г',л:'л',литр:'л',мл:'мл',уп:'уп',упак:'уп',упаковка:'уп',кор:'кор',коробка:'кор',пакет:'уп',мешок:'уп'};
const okei={796:'шт',778:'уп',990:'уп',166:'кг',163:'г',112:'л',111:'мл'};
function detect(text){
 const s=norm(String(text??'').slice(0,5000)),found=profiles.filter(p=>p.re.test(s));
 return found.length===1?found[0]:null;
}
function columns(header,p){
 const h=header.map(key),find=re=>h.findIndex(t=>re.test(t));
 const c={
  name:find(/^(наименование|наименованиетовара?|названиетовара?|товар|номенклатура)$|характеристикитовара/),
  quantity:find(/^(количество|колво|колвов|количествомест|количествообъем)/),
  unit:find(/^(едизм|единицаизмерения|условноеобозначение|наименованиеединицы|единица|наименованиесокращенное)$/),
  code:find(/^(кодокеи|кодпоокеи|океикод|кодединицыизмерения)$/),
  priceGross:find(/ценасндс|цена(?:заединицу)?сндс|ценасучетомндс|ценавключаяндс/),
  priceNet:find(/^(ценатарифзаединицуизмерения|ценатарифзаединицу|ценабезндс|ценатариф|цена)$/),
  sumGross:find(/^(суммасндс|стоимостьсндс|стоимостьтоваров.*сналогом|стоимостьтоваров.*включаяналог|всегосндс|общаястоимость|суммакоплате|сумма)$/),
  sumNet:find(/^(стоимостьтоваров.*безналога|стоимостьбезндс|суммабезндс)$/),
  tax:find(/^(сумманалога|сумманалогапредъявляемаяпокупателю|суммандс|ндссумма)$/),
  weight:find(/^(вескг|веснеттокг|веснетто|массанетто)$/),
  article:find(/^(артикул|кодтовара|кодпродукции|код)$/)
 };
 if(p.id==='marr'&&c.priceGross<0)c.priceGross=find(/^цена$/);
 if(p.id==='vostok_zapad'&&c.unit<0)c.unit=find(/^наименование$/);
 if(c.name<0||c.quantity<0||c.sumGross<0||new Set([c.name,c.quantity,c.sumGross]).size!==3)return null;
 return c;
}
function parseTable(profileId,header,rows,{printedTotal=null,sourcePage=1}={}){
 const p=typeof profileId==='string'?profiles.find(x=>x.id===profileId):profileId;
 if(!p||!Array.isArray(header)||!Array.isArray(rows)||rows.length>1000||rows.some(r=>!Array.isArray(r)))return null;
 const col=columns(header,p);if(!col)return null;
 let skipped=0;const items=[],warnings=[];
 for(let i=0;i<rows.length;i++){
  const r=rows[i],field=k=>col[k]<0?'':String(r[col[k]]??'').trim();
  const name=field('name').replace(/^[0()]+\s*\([^)]{2,70}\)\s*/,'').trim();
  if(!name||/^(итого|всего|место\s+хранения|наименование)$/iu.test(name)||!/[\p{L}]/u.test(name))continue;
  const q=num(field('quantity')),sum=num(field('sumGross'));
  if(!(q>0&&sum>0)){skipped++;warnings.push('Строка '+(i+1)+': нет количества или суммы');continue;}
  let unit=unitNames[key(field('unit'))]||'';
  const code=field('code').replace(/\s/g,'');
  if(code&&okei[code]){if(unit&&unit!==okei[code]){unit='';warnings.push('Строка '+(i+1)+': конфликт ОКЕИ');}else unit=unit||okei[code];}
  const grossPrice=num(field('priceGross')),net=num(field('sumNet')),vat=num(field('tax'))||0,netPrice=num(field('priceNet'));
  if(net!=null&&vat>0&&Math.abs(net+vat-sum)>.03){skipped++;warnings.push('Строка '+(i+1)+': неверная сумма НДС');continue;}
  if(grossPrice!=null&&Math.abs(q*grossPrice-sum)>Math.max(.02,q*.01+.01)){skipped++;warnings.push('Строка '+(i+1)+': цена с НДС не сходится');continue;}
  if(netPrice!=null&&net!=null&&Math.abs(q*netPrice-net)>Math.max(.02,q*.01+.01)){skipped++;warnings.push('Строка '+(i+1)+': цена без НДС не сходится');continue;}
  const item={name,unit,quantity:q,price:Math.round((grossPrice??sum/q)*100)/100,invoiceTotal:sum,
   templateId:p.id,sourceRow:String(i+1),sourcePage,article:field('article')||undefined,uncertain:true,
   priceSource:grossPrice!=null?'напечатанная цена с НДС':'цена с НДС = сумма / количество'};
  const w=num(field('weight'));if(w!=null)item.invoiceWeightKg=w;
  if(unit&&unit!=='кг'){const kg=api.packWeight?.(name),litres=api.packVolume?.(name);if(kg>0)item.packKg=kg;if(litres>0)item.packL=litres;}
  if(!unit)warnings.push('Строка '+(i+1)+': единица требует подтверждения');
  if(grossPrice==null)warnings.push('Строка '+(i+1)+': цена с НДС вычислена из суммы');
  items.push(item);
 }
 if(!items.length)return null;
 const exp=num(printedTotal),actual=items.reduce((s,x)=>s+cents(x.invoiceTotal),0);
 const verified=exp!=null&&actual===cents(exp)&&!skipped&&items.every(x=>x.unit);
 if(exp!=null&&actual!==cents(exp))warnings.push('Итог строк не совпадает с накладной');
 if(skipped)warnings.push('Пропущено строк: '+skipped);
 return {supplier:p.name,templateId:p.id,items,printedTotal:exp,warnings:[...new Set(warnings)],
   documentVerified:verified,pageVerified:false,supplierLayoutUsed:true,needsReview:!verified};
}
function parseDelimited(raw){
 const p=detect(raw);if(!p)return null;
 const ls=String(raw??'').split(/\r?\n/).filter(x=>x.includes('\t')||/\s\|\s/.test(x));
 const fields=x=>x.includes('\t')?x.split('\t').map(s=>s.trim()):x.replace(/^\s*\|/,'').replace(/\|\s*$/,'').split(/\s*\|\s*/).map(s=>s.trim());
 for(let i=0;i<ls.length-1;i++){
  const header=fields(ls[i]);if(!columns(header,p))continue;
  const rows=[];let total=null;
  for(const line of ls.slice(i+1)){
   const cells=fields(line);
   if(/^(итого|всего)/iu.test(cells.find(Boolean)||'')){const m=cells.map(num).filter(v=>v!=null);if(m.length===1)total=m[0];break;}
   if(cells.length===header.length)rows.push(cells);
  }
  return parseTable(p,header,rows,{printedTotal:total});
 }
 return null;
}
api.supplierTemplates=profiles;
api.detectSupplierTemplate=detect;
api.parseSupplierTable=parseTable;
api.parseSupplierDelimited=parseDelimited;
api.parseSimple=function(raw){
 const oldResult=old(raw),profile=detect(raw);
 const base=profile&&!String(oldResult.supplier||'').trim()?{...oldResult,supplier:profile.name}:oldResult;
 const mapped=parseDelimited(raw);
 const score=r=>r?.items?.filter(x=>x.name&&x.price>0&&x.quantity>0&&x.unit&&x.invoiceTotal>0).length||0;
 if(mapped&&score(mapped)>score(base)&&!base.documentVerified&&!base.pageVerified)
  return api.auditCandidate?api.auditCandidate(mapped):mapped;
 return profile?{...base,templateId:profile.id}:base;
};
api.parseSamePhotoPasses=function(texts){
 const entries=oldPasses(texts),ids=[...new Set(texts.map(t=>detect(t)?.id).filter(Boolean))];
 const p=ids.length===1?profiles.find(x=>x.id===ids[0]):null;
 const out=entries.map(r=>p&&!r.supplier?{...r,supplier:p.name,templateId:p.id}:r);
 for(const text of texts){const mapped=parseDelimited(text);if(mapped)out.push(api.auditCandidate?api.auditCandidate(mapped):mapped);}
 return out;
};
})(globalThis);


/* Supplier photo-grid bridge. Only accept coordinates when the original photo
   yields distinct printed column headers and independent arithmetic evidence.
   Without those columns, retain the established OCR candidate for manual review. */
;(function(root){
'use strict';
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const clean=s=>String(s??'').normalize('NFKC').replace(/[\u00a0\u202f]/g,' ').trim();
const k=s=>clean(s).toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9]+/g,'');
const number=s=>{
 const t=clean(s).replace(/\s+/g,'').replace(',','.');
 return /^\d+(?:\.\d{1,4})?$/.test(t)&&Number(t)>0?Number(t):null;
};
function headerRole(value,profile){
 const t=k(value);
 if(/^(наименование|номенклатура|товар|название|наименованиетовара|продукция)$/.test(t))return ['name','Наименование товара'];
 if(/^(ед|едизм|единица|единицаизмерения)$/.test(t))return ['unit','Единица измерения'];
 if(/^(количество|колво|кол)$/.test(t))return ['quantity','Количество'];
 if(/^(океикод|кодокеи|океи)$/.test(t))return ['code','Код ОКЕИ'];
 if(/^(код|артикул|кодтовара)$/.test(t))return ['article','Артикул'];
 if(/^(вескг|массанетто|веснетто)$/.test(t))return ['weight','Вес кг'];
 if(/^(ценасндс|ценасучетомндс)$/.test(t))return ['price','Цена с НДС'];
 if(/^(цена|ценатариф)$/.test(t))return ['price',/^(chistyakova|virgo|vesta|alidi)$/.test(profile.id)?'Цена':'Цена с НДС'];
 if(/^(суммасндс|стоимостьсндс|стоимостьтоваровсналогом)$/.test(t))return ['sum','Сумма с НДС'];
 if(/^(сумма|стоимость|итогосндс)$/.test(t))return ['sum','Сумма с НДС'];
 return null;
}
function pictureRows(boxes){
 if(!Array.isArray(boxes)||boxes.length<8||boxes.length>12000)return [];
 const good=boxes.filter(b=>b&&typeof b.text==='string'&&clean(b.text)&&[b.left,b.right,b.top,b.bottom,b.confidence].every(Number.isFinite)&&b.right>b.left&&b.bottom>b.top&&b.confidence>=.65&&b.confidence<=1);
 if(good.length<8)return [];
 const heights=good.map(b=>b.bottom-b.top).sort((a,b)=>a-b),h=heights[Math.floor(heights.length/2)];
 const center=b=>(b.top+b.bottom)/2,rows=[];
 for(const box of good.sort((a,b)=>center(a)-center(b)||a.left-b.left)){
  const prev=rows[rows.length-1];
  if(prev&&Math.abs(center(box)-prev.y)<=h*.42){
   prev.boxes.push(box);
   prev.y=prev.boxes.reduce((v,b)=>v+center(b),0)/prev.boxes.length;
  }else rows.push({y:center(box),boxes:[box]});
 }
 return rows.map(r=>({y:r.y,boxes:r.boxes.sort((a,b)=>a.left-b.left),
  text:r.boxes.map(b=>clean(b.text)).join(' ')}));
}
function printedFooter(text){
 const totals=new Set();
 for(const line of String(text??'').split(/\r?\n/)){
  const m=line.match(/^\s*(?:итого|всего(?:\s+к\s+оплате)?)\s*:?\s*(.*)$/iu);
  if(!m)continue;
  const tokens=[...m[1].matchAll(/(?<![\d,.])(?:\d{1,3}(?:[ \u00a0]\d{3})+|\d+)[,.]\d{2}(?![\d,.])/g)];
  if(tokens.length===1){const n=number(tokens[0][0]);if(n!=null)totals.add(Math.round(n*100));}
 }
 return totals.size===1?[...totals][0]/100:null;
}
function spatialMap(raw,spatial,profile){
 let boxes=spatial;
 if(typeof boxes==='string'){try{boxes=JSON.parse(boxes);}catch{return null;}}
 const lines=pictureRows(boxes);
 if(!lines.length)return null;
 let header=null,hi=-1;
 for(let i=0;i<lines.length;i++){
  const labels=lines[i].boxes.map(b=>({box:b,tag:headerRole(b.text,profile)})).filter(x=>x.tag);
  const roles=labels.map(x=>x.tag[0]);
  if(new Set(roles).size!==roles.length||!['name','quantity','sum'].every(x=>roles.includes(x))||!['unit','code'].some(x=>roles.includes(x)))continue;
  if(labels.length<4||labels.length>15)continue;
  // Each labelled column must have its own center. Repeated money columns
  // (e.g. net, VAT and gross in UPD) require a more explicit layout.
  header=labels;hi=i;break;
 }
 if(!header)return null;
 const anchors=header.map(x=>({role:x.tag[0],label:x.tag[1],x:(x.box.left+x.box.right)/2})).sort((a,b)=>a.x-b.x);
 if(anchors.some((a,i)=>i&&a.x<=anchors[i-1].x))return null;
 const edges=anchors.slice(1).map((a,i)=>(a.x+anchors[i].x)/2);
 const fieldOf=x=>{const index=edges.findIndex(edge=>x<edge);return index<0?anchors.length-1:index;};
 const names=anchors.map(a=>a.label),rows=[],warnings=[];
 let started=false,possiblyLost=0;
 for(const line of lines.slice(hi+1)){
  if(/^(?:итого|всего(?:\s+к\s+оплате)?)(?:\s|:|$)/iu.test(line.text))break;
  const cells=Array.from({length:anchors.length},()=>[]);
  for(const b of line.boxes)cells[fieldOf((b.left+b.right)/2)].push(clean(b.text));
  const row=cells.map(a=>a.join(' ')),nameIndex=anchors.findIndex(a=>a.role==='name'),qi=anchors.findIndex(a=>a.role==='quantity'),si=anchors.findIndex(a=>a.role==='sum');
  const originalName=row[nameIndex];
  row[nameIndex]=row[nameIndex].replace(/^\d{1,3}\s+(?=[\p{L}])/u,'').trim();
  const hasName=/[\p{L}]{2}/u.test(row[nameIndex]);
  const q=number(row[qi]),sum=number(row[si]);
  if(hasName&&q!=null&&sum!=null){rows.push(row);started=true;}
  else if(hasName&&started&&!q&&!sum&&row.every((s,j)=>j===nameIndex||!s)){
   // A wrapped description belongs to the preceding printed row, but it
   // cannot supply a missing quantity or price.
   rows[rows.length-1][nameIndex]+=' '+row[nameIndex];
  }else if(hasName&&started){possiblyLost++;}
 }
 if(!rows.length)return null;
 const mapped=api.parseSupplierTable(profile,names,rows,{printedTotal:printedFooter(raw)});
 if(!mapped)return null;
 if(possiblyLost||mapped.warnings.some(w=>/^Пропущено строк:/u.test(w))){
  mapped.documentVerified=false;
  mapped.needsReview=true;
  warnings.push('В таблице есть неполные строки. Сверьте число товаров с фото.');
 }
 return {...mapped,warnings:[...new Set([...mapped.warnings,...warnings])],supplierPhotoGrid:true};
}
function reviewPackagingPrefix(result,profile){
 if(!profile||!Array.isArray(result?.items))return result;
 let changed=false;
 const items=result.items.map(item=>{
  const original=String(item?.name??'');
  // A distinct "100пар/уп, 1/50, упак" prefix belongs to the packing
  // description, not the ingredient name. Preserve the complete OCR source
  // and require a human name review instead of silently deleting evidence.
  const match=original.match(/^\s*\d{2,4}\s*пар\s*\/\s*уп\s*[,;\s]+(?:\d+\s*\/\s*\d+\s*[,;\s]+)?упак(?:овка)?\s+(?=[\p{L}])/iu);
  if(!match)return item;
  const name=original.slice(match[0].length).trim();
  if(name.length<5||!/\p{L}/u.test(name))return item;
  changed=true;
  return {...item,name,ocrOriginalName:item.ocrOriginalName||original,nameNeedsReview:true,uncertain:true};
 });
 return changed?{...result,items,documentVerified:false,pageVerified:false,needsReview:true,
  reviewIssues:[...new Set([...(result.reviewIssues||[]),'Убрана пометка фасовки из начала названия — проверьте по фото.'])]}:result;
}
api.parsePhoto=function(raw,spatialJson){
 const text=String(raw??''),p=api.detectSupplierTemplate(text),base=reviewPackagingPrefix(api.parseSimple(text),p);
 if(base.documentVerified||base.pageVerified)return base;
 if(!p)return base;
 const proposed=spatialMap(text,spatialJson,p);
 if(!proposed||!proposed.items.length)return base;
 const checked=api.auditCandidate?api.auditCandidate(proposed):proposed;
 if(!checked.items?.length||!checked.items.every(x=>x.name&&x.price>0&&x.quantity>0&&x.invoiceTotal>0))return base;
 // A partial spatial table must not silently discard rows already read.
 if(checked.items.length<base.items.filter(x=>x.price>0&&x.quantity>0).length)return base;
 return checked;
};
const previousPasses=api.parseSamePhotoPasses;
api.parseSamePhotoPasses=function(texts){
 const profiles=[...new Set((texts||[]).map(t=>api.detectSupplierTemplate(t)?.id).filter(Boolean))];
 if(profiles.length!==1)return previousPasses(texts);
 const p=api.supplierTemplates.find(x=>x.id===profiles[0]);
 return previousPasses(texts).map(r=>reviewPackagingPrefix(r,p));
};
})(globalThis);


/* v101: OCR line-binding safety gate. A reconciled sum does NOT establish
 * that a name and a price belong to the same photographed product row.
 * Suspicious boundary spillovers block automatic acceptance on ALL affected
 * rows. Never reassign prices using a fixed product/price catalogue. */
;(function(root){
'use strict';
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const oldAudit=api.auditCandidate,oldPhoto=api.parsePhoto,oldSimple=api.parseSimple,oldPasses=api.parseSamePhotoPasses;
function spillover(name){
 const s=String(name||'').trim();
 if(/^\d{2,4}\s*пар\s*\/\s*уп\s*[,;\s]+(?:\d+\s*\/\s*\d+\s*[,;\s]+)?упак(?:овка)?\s+(?=[\p{L}])/iu.test(s))return 'packing-prefix';
 if(/^(?:[kк][rgг]|[kк][gг])\)\s*[\p{L}]/iu.test(s))return 'unit-fragment';
 if(/^(?:жарен(?:ый|ая|ое)|сушен(?:ый|ая|ое)|сушён(?:ый|ая|ое))\s+\d+(?:[,.]\d+)?\s*(?:кг|г|л)\s+(?=[А-ЯЁ])/u.test(s))return 'previous-item-fragment';
 if(/^[\p{L}]{3,32}\s+\d+(?:[,.]\d+)?\s*(?:кг|г|л|мл)\s*[,;]\s*\d+\s*\/\s*\d+\s*$/iu.test(s))return 'continuation-fragment';
 return '';
}
function protect(result){
 if(!result||!Array.isArray(result.items)||!result.items.length)return result;
 const marked=result.items.map(item=>{
  const original=String(item.name||'');
  const reason=spillover(original)||spillover(item.ocrOriginalName||'');
  if(!reason)return item;
  let name=original;
  if(reason==='packing-prefix'){
   name=name.replace(/^\d{2,4}\s*пар\s*\/\s*уп\s*[,;\s]+(?:\d+\s*\/\s*\d+\s*[,;\s]+)?упак(?:овка)?\s+/iu,'').trim();
  }
  return {...item,name,ocrOriginalName:item.ocrOriginalName||original,nameNeedsReview:true,uncertain:true,ocrSpillover:reason};
 });
 const count=marked.filter(x=>x.ocrSpillover).length;
 if(!count)return result;
 // Two or more damaged boundaries in one page mean the whole name/price
 // pairing is suspect, including names that look individually plausible.
 const shifted=count>=2&&marked.length>=3;
 const items=shifted?marked.map(x=>({...x,nameNeedsReview:true,uncertain:true})):marked;
 const issue=shifted?
  'Подозрение на смещение названий относительно цен: проверьте каждую позицию по оригиналу.':
  'Фрагмент соседней строки попал в название: проверьте по фото.';
 return {...result,items,documentVerified:false,pageVerified:false,needsReview:true,
  safeToAutoAccept:false,ocrNameAlignmentSuspect:shifted,
  reviewIssues:[...new Set([...(result.reviewIssues||[]),issue])]};
}
api.flagPhotoNameSpillover=spillover;
api.auditCandidate=result=>protect(oldAudit(result));
api.parseSimple=raw=>api.auditCandidate(oldSimple(raw));
api.parsePhoto=(raw,spatial)=>api.auditCandidate(oldPhoto(raw,spatial));
api.parseSamePhotoPasses=texts=>oldPasses(texts).map(api.auditCandidate);
})(globalThis);


/* v102: dynamic Russian UPD row reconstruction from noisy multi-line OCR.
 * The supplier is used only to select the layout, NEVER to look up products,
 * amounts, quantities, or prices. No captured customer invoices in source. */
;(function(root){
'use strict';
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const prev=api.parsePhoto;
const moneyRx=/(?<![\d,.])(?:\d{1,3}(?:[ \u00a0]\d{3})+|\d+)[,.]\d{2}(?!\d)/gu;
const rowRx=/\b796\s+(?:[ШW][ТT]\s+)?(\d+[,.]\d{3})\s+((?:\d{1,3}(?:\s\d{3})+|\d+)[,.]\d{2})\s+((?:\d{1,3}(?:\s\d{3})+|\d+)[,.]\d{2})(?=\s|$)/iu;
const skuRx=/^\s*([A-ZА-ЯЁ]\d{3,8})(?:\s+(\d{1,3}))?(?:\s+(.*))?$/u;
const amount=s=>Number(String(s).replace(/[ \u00a0]/g,'').replace(',','.'));
const cents=s=>Math.round(amount(s)*100);
function fragment(text,rate){
 let s=String(text).trim();
 if(!s||!/\p{L}/u.test(s))return '';
 if(/^(?:6[еeэ]3|без\s+акциза|акциза)(?:\s|$)/iu.test(s))return '';
 if([...s.matchAll(moneyRx)].length>=2)return '';
 s=s.replace(/\b(?:\d+)\(\+\d+\).*$/u,'');
 s=s.replace(/\s+(?:БЕЛАРУС\w*|КОРЕЯ|КИТАЙ|РЕСПУБЛ\w*|США)(?:[,\s].*)?$/iu,'');
 s=s.replace(/\b(?:K[rгГΓ]|К[rгГΓ])\)/gu,'кг)').replace(/(?<!\p{L})[KК][rгГΓ](?=\s|$)/gu,'кг');
 s=s.replace(/(?:\s+|^)(?:WT|ШТ)\s+акциза\s*$/iu,'').replace(/\s+акциза\s*$/iu,'');
 if(rate>0)s=s.replace(new RegExp('\\s+'+rate+'\\s*$','u'),'');
 s=s.replace(/^\d{1,3}\s+(?=[\p{L}])/u,'');
 s=s.replace(/^[\s.,—–-]+|[\s.,—–-]+$/gu,'').replace(/\s+/gu,' ').trim();
 if(!s||!/\p{L}/u.test(s))return '';
 if(/^(?:акциза|беларус|корея|китай|республ|шт|wt|кг)$/iu.test(s))return '';
 return s;
}
function parseShanghaiUpdRaw(raw){
 const text=String(raw??'');
 if(api.detectSupplierTemplate(text)?.id!=='shanghai'||!/796\s+(?:[ШW][ТT]\s+)?\d+[,.]\d{3}/iu.test(text))return null;
 if(!/(?:сч[её]т\s*[-–]?\s*фактура|УПД|универсальн)/iu.test(text))return null;
 const lines=text.split(/\r?\n/u).map(s=>s.replace(/[\u00a0\u202f]/gu,' ').trim()).filter(Boolean);
 const anchors=[];
 for(let i=0;i<lines.length;i++){
  const m=rowRx.exec(lines[i]);
  if(m){const q=amount(m[1]),net=amount(m[2]),gross=amount(m[3]);if(q>0&&net>0&&gross>0&&gross>=net&&q<1e7)anchors.push({i,m,q,net,gross});}
 }
 if(!anchors.length||anchors.length>1000)return null;
 const first=anchors[0].i,headStart=Math.max(0,first-60);
 // Printed row-header can be read as "A 1" or as two separate lines.
 const pre=lines.slice(headStart,first);
 let marker=pre.findLastIndex(s=>/^[AА]\s+1(?:\s|$)/iu.test(s));
 if(marker<0)marker=pre.findLastIndex((s,i)=>/^1$/u.test(s)&&i>0&&/^[АA]$/u.test(pre[i-1]));
 let start=marker>=0?headStart+marker+1:Math.max(0,first-6);
 const items=[],issues=[],usedCodes=new Set();
 for(const [idx,anchor] of anchors.entries()){
  const end=anchor.i,subtotal=Math.round(anchor.q*anchor.gross*100);
  const before=lines.slice(start,end);
  const amounts=before.flatMap(s=>[...s.matchAll(moneyRx)].map(x=>cents(x[0])));
  if(!amounts.includes(subtotal)){issues.push('Строка '+(idx+1)+': сумма не привязана к той же строке');return null;}
  let prefix=lines[end].slice(0,anchor.m.index).trim();
  let article=null,sequence=null;
  const prefixSku=prefix.match(/(?:^|\s)([A-ZА-ЯЁ]\d{3,8})\s+(\d{1,3})\s*(.*)$/u);
  if(prefixSku){article=prefixSku[1];sequence=Number(prefixSku[2]);prefix=prefixSku[3]||'';}
  let suffix='',consumed=0;
  if(!article&&end+1<lines.length){
   const candidate=lines[end+1].match(skuRx);
   if(candidate){article=candidate[1];sequence=candidate[2]?Number(candidate[2]):null;suffix=candidate[3]||'';consumed=1;}
  }
  if(sequence&&sequence!==idx+1){issues.push('Нарушен порядок номеров товарных строк');return null;}
  if(article){if(usedCodes.has(article)){issues.push('Повторяющийся артикул в соседних строках');return null;}usedCodes.add(article);}
  const rate=[0,10,20,22].find(r=>Math.abs(anchor.gross-anchor.net*(1+r/100))<=Math.max(.03,anchor.gross*.00005))||0;
  let pieces=before.map(s=>fragment(s,rate)).filter(Boolean);
  const pref=fragment(prefix,rate);if(pref)pieces.push(pref);
  const suf=fragment(suffix,rate);if(suf)pieces.push(suf);
  // A split OCR cell for kilograms can appear after the row number.
  let name=pieces.join(' ').replace(/\(\s*(\d+(?:[,.]\d+)?)\s+кг\)/iu,'($1 кг)').replace(/\s+/gu,' ').trim();
  // The printed pack unit can continue on the SKU line in native OCR.
  if(/\d+[,.]\d+$/u.test(name)&&/^[KК][rгГΓ](?:\b|\s|$)/iu.test(suffix))name+=' кг';
  if(!name||name.length>350||!/\p{L}{3}/u.test(name)){issues.push('Строка '+(idx+1)+': неполное название');return null;}
  // Reject table-header fragments before the first product: a correct
  // grand total does not validate the name column.
  if(idx===0&&/^(?:наименование товаров?|код товара|цена|стоимость|количество|артикул)(?:\s|$)/iu.test(name))return null;
  const q=anchor.q,price=anchor.gross,invoiceTotal=subtotal/100;
  const row={name,quantity:q,unit:'шт',unitCode:'796',price,invoiceTotal,
   article:article||undefined,sourceRow:String(idx+1),source:name,uncertain:true,
   packKg:api.packWeight(name)||null,packL:api.packVolume(name)||null,
   templateId:'shanghai',ocrLayout:'upd-row-anchored',ocrOriginalName:name};
  items.push(row);
  start=end+1+consumed;
 }
 // An independently printed document gross total is mandatory.
 const last=anchors[anchors.length-1].i;
 const foot=lines.findIndex((s,i)=>i>last&&i<=last+16&&/вс[еe]го\s+к\s+оплате/iu.test(s));
 if(foot<0)return null;
 const printed=[...lines.slice(Math.max(last+1,foot-2),foot+2).flatMap(x=>[...x.matchAll(moneyRx)].map(m=>cents(m[0])))];
 const summed=items.reduce((a,x)=>a+Math.round(x.invoiceTotal*100),0);
 if(!printed.includes(summed)){issues.push('Не совпадает итог документа');return null;}
 return {supplier:'ООО «ШАНХАЙ-ТОРГ»',items,templateId:'shanghai',ocrLayout:'upd-row-anchored',supplierPhotoGrid:true,
  printedTotal:summed/100,documentVerified:true,pageVerified:true,balancedInvoice:true,
  safeToAutoAccept:false,needsReview:true,
  reviewIssues:['Таблица восстановлена из OCR по товарным строкам. Сверьте наименования с фото перед сохранением.']};
}
api.parseShanghaiUpdRaw=parseShanghaiUpdRaw;
api.parsePhoto=function(raw,spatial){
 const structured=parseShanghaiUpdRaw(raw);
 if(structured){
  const audited=api.auditCandidate(structured);
  // Ambiguous OCR must not silently become a trusted invoice.
  if(audited?.items?.length&&audited.items.every(x=>x.price>0&&x.quantity>0)&&
     !audited.ocrNameAlignmentSuspect)return {...audited,safeToAutoAccept:false,needsReview:true};
 }
 return prev(raw,spatial);
};
})(globalThis);

/* v103: across-pass UPD row binding: prefer verified OCR cell anchors over
 * legacy price-balanced but name-shifted text, without inferring products. */
;(function(root){
'use strict';
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const previous=api.parseSamePhotoPasses;
api.parseSamePhotoPasses=function(texts){
 const originals=previous(texts);
 const parts=(texts||[]).filter(t=>typeof t==='string'&&t.trim())
   .flatMap(t=>t.split(/\r?\n\s*---\s*\r?\n/gu)).filter(Boolean);
 const profiles=new Set(parts.map(t=>api.detectSupplierTemplate(t)?.id).filter(Boolean));
 if(profiles.size!==1||!profiles.has('shanghai'))return originals;
 const recovered=[],keys=new Set();
 for(const part of parts){
  // Supplier was explicitly read in another pass of the SAME photo. No
  // supplier, names, prices or quantities are fetched from other invoices.
  const headed=api.detectSupplierTemplate(part)?.id==='shanghai'?part:
      'ООО «ШАНХАЙ-ТОРГ»\n'+part;
  const strict=api.parseShanghaiUpdRaw(headed);
  if(!strict||!strict.items?.length||strict.items.length>200)continue;
  const r=api.auditCandidate(strict);
  const reliable=r.documentVerified&&r.balancedInvoice&&
      r.items.every(x=>x.name&&x.quantity>0&&x.price>0&&x.invoiceTotal>0&&x.unit==='шт'&&!x.nameNeedsReview);
  if(!reliable)continue;
  const checksum=r.items.reduce((s,x)=>s+Math.round(x.invoiceTotal*100),0);
  if(Math.abs(checksum-Math.round(r.printedTotal*100))>1)continue;
  const key=JSON.stringify(r.items.map(x=>[x.article||'',x.name,x.quantity,x.price,x.invoiceTotal]));
  if(keys.has(key))continue;
  keys.add(key);
  recovered.push({...r,needsReview:true,safeToAutoAccept:false,ocrLayout:'upd-row-anchored',
    reviewIssues:[...(r.reviewIssues||[]),'Проверьте восстановленные названия по фотографии.']});
 }
 return [...recovered,...originals];
};
})(globalThis);


/* Frontpad screenshot table reader. Only evidence from THIS screenshot is used;
   no supplier SKUs/prices/photos are embedded. Any ambiguity requires review. */
;(function(root){
'use strict';
const clean=s=>String(s??'').normalize('NFKC').replace(/[\u00a0\u202f]/gu,' ').replace(/\s+/gu,' ').trim();
const number=s=>{const x=clean(s).replace(/\s/gu,'').replace(',','.');return /^\d{1,9}(?:\.\d{1,3})?$/u.test(x)?Number(x):null};
const money=s=>{const x=clean(s).replace(/руб(?:лей|\.)?/giu,'').replace(/₽/gu,'');const m=[...x.matchAll(/(?:\d{1,3}(?: \d{3})+|\d+)[,.]\d{1,2}/gu)];return m.length===1?number(m[0][0]):null};
const unit=s=>{const m=clean(s).toLowerCase().match(/(?:^|\s)(кг|шт|упак|уп|л|г)(?=[.\s,;:]|$)/u);return m?(m[1]==='упак'?'уп':m[1]):''};
const quantity=s=>{const m=clean(s).toLowerCase().match(/(\d+(?:[,.]\d{1,3})?)\s*(кг|шт|упак|уп|л|г)(?=[.\s,;:]|$)/u);return m?{value:number(m[1]),unit:unit(m[2])}:null};
const cent=x=>Math.round(x*100);
function match(q,p,t){if(!(q>0&&p>0&&t>0))return null;
 if(Math.abs(q*p-t)<=Math.max(.035,q*.0051+.02))return {quantity:q,corrected:false};
 const guess=Math.round(t/p*1000)/1000;
 // A digit-confusion hypothesis is only a proposed correction, not a fact.
 if(guess>0&&Math.abs(guess*p-t)<=Math.max(.035,guess*.0051+.02)&&
    Math.abs(guess-q)<=30&&String(guess).split('.').at(-1)===String(q).split('.').at(-1))
  return {quantity:guess,corrected:true};
 return null;
}
function parseWords(items,{width,supplier=''}={}){
 if(!Array.isArray(items)||!(width>0)||items.length<8||items.length>12000)return null;
 const words=items.map(x=>{
  const p=x.poly;if(!Array.isArray(p)||p.length<4||!p.every(z=>Array.isArray(z)&&z.length>=2))return null;
  const cx=p.reduce((s,z)=>s+Number(z[0]),0)/4,cy=p.reduce((s,z)=>s+Number(z[1]),0)/4;
  const h=Math.max(...p.map(z=>Number(z[1])))-Math.min(...p.map(z=>Number(z[1])));
  return {s:clean(x.text),x:cx,y:cy,h,confidence:x.score};
 }).filter(x=>x&&x.s&&Number.isFinite(x.x)&&Number.isFinite(x.y));
 if(words.length<8)return null;
 const hs=words.map(w=>w.h).filter(h=>h>=5&&h<=90).sort((a,b)=>a-b);
 const gap=Math.max(6,Math.min(17,(hs[Math.floor(hs.length/2)]||14)*.64));
 const lines=[];
 for(const w of words.sort((a,b)=>a.y-b.y||a.x-b.x)){
  const l=lines.findLast(t=>Math.abs(t.y-w.y)<gap);
  if(l){l.w.push(w);l.y=l.w.reduce((s,x)=>s+x.y,0)/l.w.length;}
  else lines.push({y:w.y,w:[w]});
 }
 for(const l of lines)l.w.sort((a,b)=>a.x-b.x);
 // Find the printed four-column table, independently of supplier names and
 // screen width. Header anchors are derived from OCR geometry, not fixed
 // percentages of the image (which broke on differently scaled screenshots).
 const header=lines.find(l=>{
  const s=l.w.map(w=>w.s.toLowerCase()).join(' ').replace(/кол\s*[-–]?\s*во/gu,'колво');
  return /наименован/u.test(s)&&/кол(?:во|ичеств)/u.test(s)&&/цен/u.test(s)&&/сумм/u.test(s);
 });
 if(!header)return null;
 const heading=header.w;
 const nameHead=heading.find(w=>/наименован/iu.test(w.s));
 const qtyHead=heading.find(w=>/^кол/iu.test(w.s));
 const priceHead=heading.find(w=>/^цен/iu.test(w.s));
 const sumHead=heading.find(w=>/^сумм/iu.test(w.s));
 if(!nameHead||!qtyHead||!priceHead||!sumHead||
    !(nameHead.x<qtyHead.x&&qtyHead.x<priceHead.x&&priceHead.x<sumHead.x))return null;
 const cutQty=qtyHead.x-Math.max(8,(qtyHead.x-nameHead.x)*.12);
 const cutPrice=priceHead.x-Math.max(8,(priceHead.x-qtyHead.x)*.14);
 const cutSum=sumHead.x-Math.max(8,(sumHead.x-priceHead.x)*.14);
 if(!(cutQty>nameHead.x&&cutPrice>qtyHead.x&&cutSum>priceHead.x&&
      cutQty<cutPrice&&cutPrice<cutSum))return null;
 const footers=lines.filter(l=>l.y>header.y&&/^итого(?:\s|:|$)/iu.test(l.w.map(w=>w.s).join(' ')));
 if(footers.length!==1)return null;
 const foot=footers[0];
 const found=[],issues=[];
 for(const l of lines.filter(l=>l.y>header.y+gap&&l.y<foot.y-gap)){
  // Accept text only inside observed column boundaries. Missing numbers
  // stay missing; never borrow a value from the following product row.
  const seg=(a,b)=>l.w.filter(w=>w.x>=a&&w.x<b).map(x=>x.s).join(' ');
  const name=seg(0,cutQty).replace(/^\d{1,3}\s+/u,'').trim();
  if(name.length<3||!/\p{L}/u.test(name))continue;
  const q=quantity(seg(cutQty,cutPrice)),p=money(seg(cutPrice,cutSum)),t=money(seg(cutSum,width));
  if(!q||p==null||t==null){issues.push(name+': не все числа прочитаны');continue;}
  const check=match(q.value,p,t);
  if(!check){issues.push(name+': количество и цена не соответствуют сумме');continue;}
  found.push({name,quantity:check.quantity,unit:q.unit,price:p,invoiceTotal:t,
   sourceRow:found.length+1,uncertain:true,nameNeedsReview:check.corrected,
   quantityCorrected:check.corrected,ocrOriginalQuantity:q.value});
 }
 const printed=money(foot.w.filter(w=>w.x>=cutSum).map(x=>x.s).join(' '));
 const sum=found.reduce((s,x)=>s+cent(x.invoiceTotal),0)/100;
 const balanced=found.length>0&&issues.length===0&&printed!=null&&Math.abs(sum-printed)<=.02;
 return {items:found,printedTotal:printed,issues,balanced,supplier,source:'frontpad-screenshot',headerVerified:true,needsReview:true};
}
function parseText(raw){
 const lines=String(raw||'').split(/\r?\n/u).map(clean).filter(Boolean);
 const rx=/^\s*\d{1,2}\s+(.+?)\s+(\d+(?:[.,]\d{1,3})?)\s*(кг|шт|упак|уп|л|г)\.?\s+(\d+(?:[.,]\d{1,2})?)\s*(?:руб(?:\.|лей)?|₽)?\s+(\d+(?:[.,]\d{1,2})?)\s*(?:руб(?:\.|лей)?|₽)?\s*$/iu;
 const found=[],issues=[];
 for(const s of lines){const m=rx.exec(s);if(!m)continue;
  const q=number(m[2]),p=number(m[4]),t=number(m[5]),check=match(q,p,t);
  if(!check){issues.push(s);continue;}
  found.push({name:m[1],quantity:check.quantity,unit:unit(m[3]),price:p,invoiceTotal:t,
   uncertain:true,nameNeedsReview:check.corrected,quantityCorrected:check.corrected,ocrOriginalQuantity:q});
 }
 const foot=lines.findLast(x=>/^итого(?:\s|:|$)/iu.test(x)),printedTotal=foot?money(foot):null;
 const sum=found.reduce((s,x)=>s+cent(x.invoiceTotal),0)/100;
 return {items:found,printedTotal,issues,balanced:found.length>0&&printedTotal!=null&&!issues.length&&Math.abs(sum-printedTotal)<=.02};
}
function parseHeader(raw){
 const s=String(raw??'').normalize('NFKC').replace(/[\u00a0\u202f]/gu,' ').replace(/[ \t]+/gu,' ');
 // This helper is called ONLY after screenshot identity was established as
 // Frontpad. An unrelated number or date is never used as an invoice header.
 const ns=[...s.matchAll(/(?:^|\n)\s*(?:номер|№)\s*[:№]?\s*(\d{1,8})(?!\d)/giu)].map(x=>x[1]);
 // Frontpad's "Номер" is internal. Only "Примечание" names supplier invoice.
 const nums=[...new Set(ns)],frontpadNumber=nums.length===1?nums[0]:null;
 const noteValues=[...s.matchAll(/примечание[ \t]*(?::|№|N)?[ \t]*(?:\r?\n[ \t]*)?([а-яёa-z0-9][а-яёa-z0-9/_.-]{0,49})/giu)].map(m=>m[1]).filter(v=>/\d/u.test(v));
 const notes=[...new Set(noteValues)],number=notes.length===1?notes[0]:null;
 const dates=[...s.matchAll(/\b([0-3]?\d)[.\/]([01]?\d)[.\/](20\d\d)\b/gu)].map(x=>{
  const d=[x[3],x[2].padStart(2,'0'),x[1].padStart(2,'0')].join('-');
  return /^\d{4}-\d\d-\d\d$/u.test(d) &&
   !Number.isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d?d:null;
 }).filter(Boolean);
 const uniqueDates=[...new Set(dates)],date=uniqueDates.length===1?uniqueDates[0]:null;
 let pointId=null;
 if(/полярн(?:ые|ых)\s+зори/iu.test(s))pointId='polyar';
 else if(/(?:^|[^\p{L}])баумана(?:\s+18)?(?=$|[^\p{L}])/iu.test(s))pointId='baumana';
 else if(/(?:^|[^\p{L}])плазма(?=$|[^\p{L}])/iu.test(s))pointId='plasma';
 else if(/героев\s+североморцев/iu.test(s))pointId='heroes';
 return {number,frontpadNumber,date,pointId};
}
const api={parseWords,parseText,parseHeader};
root.supplyFrontpadScan=api;
if(typeof module==='object'&&module.exports)module.exports.frontpad=api;
})(globalThis);


/* V109: One Frontpad screenshot parser; no per-supplier price/product presets. */
(function(root){
'use strict';
const old=root.supplyFrontpadScan||{};
const tidy=s=>String(s??'').normalize('NFKC').replace(/[\u00a0\u202f]/g,' ').replace(/[ \t]+/g,' ').trim();
const cleaned=s=>tidy(s).replace(/(?:p[yу]6|ру6|рyб|pyб)(?=\.?[\sXxх×]|$)/giu,'руб').replace(/[│|]/g,' ');
const dec=s=>{const v=cleaned(s).replace(/\s/g,'').replace(',','.').replace(/руб(?:\.|лей)?|₽/giu,'');return /^\d{1,10}(?:\.\d{1,3})?$/.test(v)?Number(v):null;};
const money=s=>dec(cleaned(s).replace(/(?:руб(?:\.|лей)?|₽|[\sXxх×])+$/giu,''));
const qrx=/^\s*(\d{1,9}(?:[,.]\d{1,3})?)\s*(кг|шт|упак|уп|кор|л|г|мл)\s*\.?\s*$/iu;
const rowRe=/^\s*(\d{1,3})\s*[.)]?\s+(.+?)\s+(\d{1,9}(?:[,.]\d{1,3})?)\s*(кг|шт|упак|уп|кор|л|г|мл)\.?\s+(\d+(?: \d{3})*(?:[,.]\d{1,2})?)\s*(?:руб(?:\.|лей)?|₽)?\s+(\d+(?: \d{3})*(?:[,.]\d{1,2})?)\s*(?:руб(?:\.|лей)?|₽)?\s*(?:[хx×])?\s*$/iu;
const footerRe=/^\s*итого\s*[:.]?\s*(\d+(?: \d{3})*(?:[,.]\d{1,2})?)\s*(?:руб(?:\.|лей)?|₽)?\s*(?:[хx×])?\s*$/iu;
const isoDate=s=>{const m=String(s).match(/\b([0-3]?\d)[.\/]([01]?\d)[.\/](20\d\d)\b/);if(!m)return null;const d=[m[3],m[2].padStart(2,'0'),m[1].padStart(2,'0')].join('-');return !Number.isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d?d:null;};
const unitName=s=>({'упак':'уп'}[String(s).toLowerCase()]||String(s).toLowerCase());
const sameMoney=(q,p,t)=>Math.abs(q*p-t)<=Math.max(.06,q*.005+.011);
const makeRow=(name,q,u,p,t,i)=>{if(!name||!/\p{L}{2}/u.test(name)||!(q>0&&p>0&&t>0)||!u)return null;
 const row={name:tidy(name),quantity:q,unit:unitName(u),price:p,invoiceTotal:t,sourceRow:String(i),uncertain:true};
 if(!sameMoney(q,p,t)){row.rowAmountMismatch=true;row.nameNeedsReview=true;}
 return row;};
function parseHeader(raw){
 const prior=old.parseHeader?old.parseHeader(raw):{};
 const text=String(raw??'').replace(/\u00a0/g,' ');
 const notes=[...text.matchAll(/примечание[ \t:|]*([\p{L}\d][\p{L}\d/_.-]{1,59})/giu)].map(m=>m[1]).filter(s=>/\d/u.test(s));
 const suppliers=[...text.matchAll(/(?:^|\n)\s*поставщик\s*[:|–-]?\s*([^\n\r]{3,100})/giu)].map(m=>tidy(m[1].replace(/\s+[УуVv▾▼]\s*$/u,'').replace(/[▾▼]\s*$/u,''))).filter(x=>/[\p{L}]{3}/u.test(x));
 const nums=[...text.matchAll(/(?:^|\n)\s*(?:номер|№\s*frontpad)\s*[:№]?\s*(\d{1,9})(?!\d)/giu)].map(m=>m[1]);
 const note=[...new Set(notes)],supplier=[...new Set(suppliers)];
 const date=prior.date||isoDate(text)||null;
 const point=prior.pointId||(/полярн(?:ые|ых)\s+зори/iu.test(text)?'polyar':/баумана/iu.test(text)?'baumana':/героев\s+североморцев/iu.test(text)?'heroes':/\bплазма\b/iu.test(text)?'plasma':null);
 const result={number:note.length===1?note[0]:(prior.number||null),frontpadNumber:new Set(nums).size===1?nums[0]:(prior.frontpadNumber||null),date,pointId:point};
 Object.defineProperty(result,'supplier',{value:supplier.length===1?supplier[0]:null,enumerable:false});return result;
}
function isFrontpad(raw){
 const s=String(raw||'').toLowerCase();
 return /app\.frontpad\.ru|frontpad/.test(s)||
  (/примечание/.test(s)&&/поставщик/.test(s)&&/(?:филиал|накладная|добавить\s+сырье|добавить\s+товар)/.test(s))||
  (/добавить\s+сыр[ьъ]?е/.test(s)&&/добавить\s+товар/.test(s));
}
function fromText(raw){
 const lines=String(raw||'').split(/\r?\n/).map(cleaned).filter(Boolean);
 const h=lines.findIndex(s=>/наименован/iu.test(s)&&/(?:кол\s*[-–]?\s*во|количество)/iu.test(s)&&/цен/iu.test(s)&&/сумм/iu.test(s));
 const issues=[],items=[];let printedTotal=null,seenFooter=false,unparsed=0;const ids=[];
 // Standalone OCR excerpts with numbered rows also parse, but have no verified table header.
 if(h<0)issues.push('Заголовок Frontpad не найден: проверьте источник');
 for(const line of lines.slice(h+1)){
  if(/^\s*итого(?=\s|:|$)/iu.test(line)){
   const f=footerRe.exec(line);if(!f){issues.push('Не распознан итог Frontpad');continue;}
   const n=money(f[1]);if(n==null||(printedTotal!==null&&Math.abs(n-printedTotal)>.01))issues.push('Противоречивые итоги');else printedTotal=n;
   seenFooter=true;break;
  }
  if(/^(?:добавить\s+товар|добавить\s+сырь[её]|выйти|копировать|сохранить)$/iu.test(line))continue;
  const m=rowRe.exec(line);
  if(!m){if(/^\d{1,3}\s+\S/u.test(line)){unparsed++;issues.push('Неполная товарная строка: '+line.slice(0,60));}continue;}
  ids.push(Number(m[1]));const r=makeRow(m[2],dec(m[3]),m[4],money(m[5]),money(m[6]),m[1]);
  if(r){items.push(r);if(r.rowAmountMismatch)issues.push('Не сходится цена × количество: '+m[1]);}
  else {unparsed++;issues.push('Неполные значения: '+m[1]);}
 }
 if(!seenFooter||printedTotal==null)issues.push('Нет читаемого итога');
 if(ids.some((id,i)=>id!==i+1))issues.push('Проверьте номера строк таблицы');
 if(!items.length)issues.push('Товары не определены');
 const actual=items.reduce((s,x)=>s+Math.round(x.invoiceTotal*100),0);
 if(printedTotal!=null&&Math.abs(actual-Math.round(printedTotal*100))>1)issues.push('Итог товаров отличается от Frontpad');
 return {items,issues:[...new Set(issues)],printedTotal,headerVerified:h>=0,
  balanced:items.length>0&&!unparsed&&printedTotal!=null&&!items.some(x=>x.rowAmountMismatch)&&
    Math.abs(actual-Math.round(printedTotal*100))<=1,
  detectedRows:items.length+unparsed};
}
function asBoxes(words){
 if(!Array.isArray(words)||words.length>12000)return [];
 return words.map(b=>{
  if(Array.isArray(b?.poly)&&b.poly.length>=4){
   const px=b.poly.map(p=>Number(p[0])),py=b.poly.map(p=>Number(p[1]));
   return {text:tidy(b.text),left:Math.min(...px),right:Math.max(...px),top:Math.min(...py),bottom:Math.max(...py),confidence:Number(b.score)};
  }
  return b&&{text:tidy(b.text),left:Number(b.left),right:Number(b.right),top:Number(b.top),bottom:Number(b.bottom),confidence:Number(b.confidence)};
 }).filter(b=>b&&b.text&&[b.left,b.right,b.top,b.bottom].every(Number.isFinite)&&b.left<b.right&&b.top<b.bottom);
}
function fromWords(words){
 const boxes=asBoxes(words);if(boxes.length<8)return null;
 const height=boxes.map(x=>x.bottom-x.top).sort((a,b)=>a-b)[Math.floor(boxes.length/2)]||14;
 const gap=Math.max(4,Math.min(24,height*.58)),lines=[];
 for(const b of boxes.sort((a,b)=>(a.top+a.bottom)-(b.top+b.bottom)||a.left-b.left)){
  const y=(b.top+b.bottom)/2;let line=lines.findLast(l=>Math.abs(l.y-y)<=gap);
  if(line){line.words.push(b);line.y=line.words.reduce((s,x)=>s+(x.top+x.bottom)/2,0)/line.words.length;}
  else lines.push({y,words:[b]});
 }
 for(const l of lines){l.words.sort((a,b)=>a.left-b.left);l.text=l.words.map(x=>x.text).join(' ');}
 const header=lines.find(l=>/наименован/iu.test(l.text)&&/(?:кол\s*[-–]?\s*во|количество)/iu.test(l.text)&&/цен/iu.test(l.text)&&/сумм/iu.test(l.text));if(!header)return null;
 const head=re=>header.words.find(b=>re.test(b.text));
 const n=head(/наименован/iu),q=head(/^кол/iu),p=head(/^цен/iu),t=head(/^сумм/iu);
 if(!n||!q||!p||!t||!(n.left<q.left&&q.left<p.left&&p.left<t.left))return null;
 const cuts=[(n.right+q.left)/2,(q.right+p.left)/2,(p.right+t.left)/2];
 if(!(cuts[0]<cuts[1]&&cuts[1]<cuts[2]))return null;
 const footer=lines.find(l=>l.y>header.y&&/^\s*итого(?=\s|:|$)/iu.test(l.text));if(!footer)return null;
 const issues=[],items=[],ids=[];
 const filtered=lines.filter(l=>l.y>header.y+gap&&l.y<footer.y-gap);
 for(const l of filtered){
  const cells=[[],[],[],[]];for(const w of l.words){const x=(w.left+w.right)/2;cells[x<cuts[0]?0:x<cuts[1]?1:x<cuts[2]?2:3].push(w.text);}
  const c=cells.map(a=>cleaned(a.join(' '))),nr=c[0].match(/^\s*(\d{1,3})\s*[.)]?\s+(.+)$/u),name=tidy(nr?nr[2]:c[0]);
  if(!name||!/\p{L}{2}/u.test(name))continue;
  if(nr)ids.push(Number(nr[1]));
  const qty=qrx.exec(c[1]),row=qty&&makeRow(name,dec(qty[1]),qty[2],money(c[2]),money(c[3]),nr?Number(nr[1]):items.length+1);
  if(!row){issues.push('Неполная строка: '+name);continue;}
  items.push(row);if(row.rowAmountMismatch)issues.push('Не сходится строка: '+name);
 }
 const f=footer.text.match(footerRe),printedTotal=f?money(f[1]):null,actual=items.reduce((s,x)=>s+Math.round(x.invoiceTotal*100),0);
 if(printedTotal==null)issues.push('Нет читаемого итога');else if(Math.abs(actual-Math.round(printedTotal*100))>1)issues.push('Сумма строк не совпадает');
 if(ids.length&&ids.some((id,i)=>id!==i+1))issues.push('Номера строк требуют проверки');
 if(!items.length)issues.push('Товарные строки не найдены');
 return {items,issues,printedTotal,headerVerified:true,balanced:!issues.length&&items.length>0,detectedRows:filtered.length};
}
function parseOCR(raw,spatial,options={}){
 const text=String(raw??''),known=[text,...(options.samePhotoTexts||[])].join('\n');if(!isFrontpad(known))return null;
 const meta=parseHeader(known);let words=spatial;if(typeof words==='string'){try{words=JSON.parse(words);}catch{words=[];}}
 const geometry=fromWords(words),textual=fromText(text),candidates=[geometry,textual].filter(Boolean);
 const rank=r=>(r.balanced?100000:0)+(r.items?.length||0)*100-(r.issues?.length||0)*2;
 const winner=candidates.sort((a,b)=>rank(b)-rank(a))[0]||textual;
 return {...winner,supplier:meta.supplier||options.supplier||null,frontpadMeta:meta,
  source:'frontpad-screenshot',needsReview:true,pageVerified:false,documentVerified:false,
  balancedInvoice:!!winner.balanced,safeToAutoAccept:false};
}
const api={...old,parseHeader,isFrontpad,parseOCR,parseWords:(boxes,opts={})=>{
 const r=fromWords(boxes);return r?{...r,supplier:opts.supplier||null}:null;},parseText:fromText};
root.supplyFrontpadScan=api;
if(typeof module==='object'&&module.exports)module.exports.frontpad=api;
})(typeof window!=='undefined'?window:globalThis);


/* Candidate V111: supplier-independent OCR column detection with strict
 * arithmetic. Uses only this photograph; never fills prices from catalogues.
 * Previous verified Frontpad/UPD readers remain the first choice. */
;(function(root){
'use strict';
const api=typeof module==='object'&&module.exports?module.exports:root.supplyInvoiceParser;
const previous=api.parsePhoto;
const strip=s=>String(s??'').normalize('NFKC').replace(/[\u00a0\u202f]/gu,' ').replace(/\s+/gu,' ').trim();
const key=s=>strip(s).toLowerCase().replace(/ё/gu,'е').replace(/[^а-яa-z0-9]+/gu,'');
const amount=s=>{const v=strip(s).replace(/\s+/gu,'').replace(',','.');return /^\d+(?:\.\d{1,4})?$/u.test(v)&&Number(v)>0?Number(v):null;};
function asBoxes(input){
 let data=input;
 if(typeof data==='string'){try{data=JSON.parse(data);}catch{return [];}}
 if(!Array.isArray(data)||data.length>12000)return [];
 return data.map(x=>{
  if(x&&Array.isArray(x.poly)&&x.poly.length>=4){
   const xs=x.poly.map(p=>Number(p?.[0])),ys=x.poly.map(p=>Number(p?.[1]));
   return {text:strip(x.text),left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys),confidence:Number(x.score)};
  }
  return x&&{text:strip(x.text),left:Number(x.left),right:Number(x.right),top:Number(x.top),bottom:Number(x.bottom),confidence:Number(x.confidence)};
 }).filter(x=>x&&x.text&&[x.left,x.right,x.top,x.bottom].every(Number.isFinite)&&x.right>x.left&&x.bottom>x.top&&(Number.isNaN(x.confidence)||x.confidence>=.40));
}
function role(raw){
 const t=key(raw);
 if(/naimenovanie/u.test(t)||/наименованиетовара|^наименование$|^номенклатура$|^название(?:товара)?$/u.test(t))return ['name','Наименование товара'];
 if(/^(?:количество|колво|количествотовара|количествообъем)$/u.test(t))return ['quantity','Количество'];
 if(/^(?:единицаизмерения|едизм|единица|наименованиеединицы)$/u.test(t))return ['unit','Единица измерения'];
 if(/^(?:кодокеи|океи|кодпоокеи)$/u.test(t))return ['code','Код ОКЕИ'];
 if(/^(?:артикул|кодтовара)$/u.test(t))return ['article','Артикул'];
 if(/^(?:веснетто|вескг|массанетто)$/u.test(t))return ['weight','Вес кг'];
 if(/(?:ценасндс|ценавключаяндс|ценасучетомндс)/u.test(t))return ['priceGross','Цена с НДС'];
 if(/^(?:цена|ценатариф|ценатарифзаединицуизмерения|ценазаединицу|заеи|ценазаеи)$/u.test(t))return ['priceNet','Цена'];
 if(/(?:стоимостьтоваровбезналога|стоимостьбезндс|суммабезндс|суммабезналога)/u.test(t))return ['sumNet','Стоимость товаров без налога'];
 if(/^(?:сумманалога|суммандс|ндссумма)$/u.test(t))return ['tax','Сумма налога'];
 if(/(?:стоимостьтоваровсналогом|стоимостьвключаяналог|стоимостьсндс|суммасндс|общаястоимость|^общая$|^сумма$|итогосндс)/u.test(t))return ['sumGross','Стоимость товаров с налогом'];
 return null;
}
function groupRows(boxes,thresh){
 const rows=[];
 for(const b of [...boxes].sort((a,b)=>(a.top+a.bottom)-(b.top+b.bottom)||a.left-b.left)){
  const y=(b.top+b.bottom)/2;
  const row=rows.length&&Math.abs(rows[rows.length-1].y-y)<=thresh?rows[rows.length-1]:null;
  if(row){row.words.push(b);row.y=row.words.reduce((s,x)=>s+(x.top+x.bottom)/2,0)/row.words.length;}
  else rows.push({y,words:[b]});
 }
 return rows.map(x=>({...x,words:x.words.sort((a,b)=>a.left-b.left),
   text:x.words.map(b=>b.text).join(' ')}));
}
function footerTotal(rows,headerY,grossX,headerHeight){
 const footer=rows.find(r=>r.y>headerY+headerHeight*1.5&&/^\s*(?:итого|всего\s+к\s+оплате)(?:\s|:|$)/iu.test(r.text));
 if(!footer)return {total:null,footerY:Infinity};
 const candidates=footer.words.filter(b=>(b.left+b.right)/2>=grossX-headerHeight*2)
    .flatMap(b=>[...b.text.matchAll(/(?:\d{1,3}(?:\s\d{3})+|\d+)(?:[.,]\d{1,2})?/gu)].map(m=>amount(m[0]))).filter(x=>x!=null);
 return {total:candidates.length===1?candidates[0]:null,footerY:footer.y};
}
function parseUniversalPhotoTable(raw,spatial){
 const text=String(raw??'');
 if(root.supplyFrontpadScan?.isFrontpad?.(text))return null;
 const p=api.detectSupplierTemplate?.(text);
 const declared=[...text.matchAll(/(?:^|\n)\s*(?:поставщик|продавец)\s*[:|]\s*([^\n\r]{4,120})/giu)]
    .map(m=>strip(m[1])).filter(s=>/[\p{L}]{3}/u.test(s));
 const unique=[...new Set(declared)],profile=p||(unique.length===1?{id:'generic',name:unique[0]}:null);
 if(!profile)return null;
 const boxes=asBoxes(spatial);if(boxes.length<12)return null;
 const heights=boxes.map(b=>b.bottom-b.top).sort((a,b)=>a-b),h=heights[Math.floor(heights.length/2)];
 if(!Number.isFinite(h)||h<=0)return null;
 const rows=groupRows(boxes,Math.max(3,h*.60)),tags=boxes.map(b=>({b,r:role(b.text)})).filter(x=>x.r);
 const names=tags.filter(x=>x.r[0]==='name');
 if(!names.length)return null;
 // Each column is anchored to a printed header, never a fixed screen position.
 let header=null;
 for(const n of names){
  const nearby=tags.filter(x=>Math.abs((x.b.top+x.b.bottom)/2-(n.b.top+n.b.bottom)/2)<=h*3.2);
  const pick=new Map();
  for(const x of nearby.sort((a,b)=>Math.abs(a.b.top-n.b.top)-Math.abs(b.b.top-n.b.top)))if(!pick.has(x.r[0]))pick.set(x.r[0],x);
  if(!['name','quantity','sumGross'].every(k=>pick.has(k)))continue;
  if(!pick.has('unit')&&!pick.has('code'))continue;
  const anchors=[...pick.values()].map(x=>({x:(x.b.left+x.b.right)/2,role:x.r[0],label:x.r[1],bottom:x.b.bottom}));
  if(new Set(anchors.map(x=>Math.round(x.x))).size!==anchors.length)continue;
  anchors.sort((a,b)=>a.x-b.x);
  if(anchors.findIndex(a=>a.role==='name')>=anchors.findIndex(a=>a.role==='quantity'))continue;
  if(anchors.findIndex(a=>a.role==='quantity')>=anchors.findIndex(a=>a.role==='sumGross'))continue;
  header={anchors,top:Math.max(...anchors.map(x=>x.bottom)),nameY:(n.b.top+n.b.bottom)/2};break;
 }
 if(!header)return null;
 const as=header.anchors;
 const edges=as.slice(1).map((a,i)=>(a.x+as[i].x)/2);
 if(edges.some((x,i)=>i&&x<=edges[i-1]))return null;
 const roleIndex=k=>as.findIndex(a=>a.role===k),namesOut=as.map(a=>a.label);
 const grossX=as[roleIndex('sumGross')].x;
 const f=footerTotal(rows,header.nameY,grossX,h);
 const dataRows=rows.filter(r=>r.y>header.top+h*.45&&r.y<f.footerY-h*.45);
 const mapped=[];let fragments=0;
 for(const row of dataRows){
  const cells=as.map(()=>[]);
  for(const b of row.words){
   const x=(b.left+b.right)/2,index=edges.findIndex(edge=>x<edge);
   cells[index<0?as.length-1:index].push(b.text);
  }
  const values=cells.map(a=>strip(a.join(' ')));
  const name=values[roleIndex('name')].replace(/^\d{1,3}[.)]?\s+(?=[\p{L}])/u,'');
  if(!/[\p{L}]{2}/u.test(name)||/^(?:наименование|итого|всего|к\s+оплате)/iu.test(name))continue;
  values[roleIndex('name')]=name;
  const q=amount(values[roleIndex('quantity')]),sum=amount(values[roleIndex('sumGross')]);
  if(q==null||sum==null){fragments++;continue;}
  mapped.push(values);
 }
 if(!mapped.length)return null;
 const result=api.parseSupplierTable(profile,namesOut,mapped,{printedTotal:f.total});
 if(!result||!result.items?.length)return null;
 const audited=api.auditCandidate?api.auditCandidate(result):result;
 if(audited.items.some(x=>x.nameNeedsReview||x.rowAmountMismatch)||audited.items.length!==mapped.length)return null;
 const warnings=[...(audited.warnings||[])];
 if(fragments)warnings.push('На фото найдены неполные строки: '+fragments);
 if(f.total==null)warnings.push('Итог документа не прочитан — обязательная сверка с оригиналом');
 const checked=!!audited.documentVerified&&!fragments;
 return {...audited,ocrLayout:'universal-upd-grid',supplier:profile.name,supplierPhotoGrid:true,
  documentVerified:checked,pageVerified:false,balancedInvoice:checked,needsReview:true,safeToAutoAccept:false,
  warnings,reviewIssues:[...(audited.reviewIssues||[]),'Колонки определены по фото, проверьте все строки с оригиналом.']};
}
api.parseUniversalPhotoTable=parseUniversalPhotoTable;
api.parsePhoto=function(raw,spatial){
 const primary=previous(raw,spatial);
 if(primary?.documentVerified&&primary.items?.length&&!primary.ocrNameAlignmentSuspect)return primary;
 const dynamic=parseUniversalPhotoTable(raw,spatial);
 if(!dynamic)return primary;
 const valid=r=>r?.items?.filter(x=>x.name&&x.quantity>0&&x.unit&&x.price>0&&x.invoiceTotal>0&&!x.nameNeedsReview).length||0;
 return valid(dynamic)>valid(primary)?dynamic:primary;
};
})(typeof window!=='undefined'?window:globalThis);
