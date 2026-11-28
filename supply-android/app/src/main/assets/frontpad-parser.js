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
 return {number:note.length===1?note[0]:(prior.number||null),frontpadNumber:new Set(nums).size===1?nums[0]:(prior.frontpadNumber||null),date,pointId:point,supplier:supplier.length===1?supplier[0]:null};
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
 if(h<0)return {items,issues:['Заголовок таблицы Frontpad не прочитан'],printedTotal:null,headerVerified:false,balanced:false};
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
 return {items,issues:[...new Set(issues)],printedTotal,headerVerified:true,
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
if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);