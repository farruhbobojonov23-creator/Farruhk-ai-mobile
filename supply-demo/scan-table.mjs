import {clean, key, number, parseScan} from './journal-core.mjs?v=5';

const knownUnit=/^(кг|kg|kг|л|шт|ш[тt]|уп|упак)\.?$/iu;
function unit(v){
 const n=key(v).replace(/\.$/,'');
 return ['kg','kг'].includes(n)?'кг':n==='шt'?'шт':n==='упак'?'уп':n;
}
const sane=v=>Number.isFinite(v)&&v>=0;
const cents=(a,b)=>Math.abs(a-b)<=Math.max(.045,Math.abs(a)*.00001);
// OCR often emits a different text line per column. Reassemble by baseline before parsing.
export function boxesToRows(blocks){
 const words=[];
 for(const b of blocks||[])for(const p of b.paragraphs||[])
  for(const l of p.lines||[])for(const w of l.words||[]){
   if(!w.bbox||!clean(w.text))continue;
   const {x0,y0,x1,y1}=w.bbox,h=y1-y0;
   if(h<3||x1<=x0)continue;
   words.push({s:clean(w.text),x0,x1,y0,y1,h,mid:(y0+y1)/2});
  }
 if(!words.length)return [];
 const sizes=words.map(x=>x.h).sort((a,b)=>a-b),median=sizes[Math.floor(sizes.length/2)],out=[];
 for(const w of words.sort((a,b)=>a.mid-b.mid||a.x0-b.x0)){
  let col=null;
  for(let i=out.length-1;i>=Math.max(0,out.length-3);i--){
   const q=out[i],d=Math.abs(q.y-w.mid);
   if(d<Math.max(4,Math.min(median,w.h)*.62)&&(!col||Math.abs(col.y-w.mid)>d))col=q;
  }
  if(!col){col={y:w.mid,w:[]};out.push(col);}
  col.w.push(w);col.y=col.w.reduce((x,y)=>x+y.mid,0)/col.w.length;
 }
 return out.sort((a,b)=>a.y-b.y).map(r=>{
  const split=[];let last=null;
  for(const w of r.w.sort((a,b)=>a.x0-b.x0)){
   if(!last||w.x0-last.x1>Math.max(13,median*1.05))split.push(w.s);
   else split[split.length-1]+=' '+w.s;
   last=w;
  }
  return {line:split.join(' | '),cells:split};
 });
}
const skip=/^(?:поставщик|продавец|грузо|покупатель|итого|всего|накладн|наименование|характеристики|товарная накладная|дата|универсальный|упд|единица|количество|цена|сумма|адрес|инн|основание|счет|сч[её]т|страница|подпис|внимание)/iu;
const label=s=>clean(s).replace(/^\d{1,2}[.)]?\s+(?=[\p{L}])/u,'').replace(/[|]+/g,' ').trim();
function fromCells(cells){
 if(cells.length<4)return null;
 const u=cells.findIndex(v=>knownUnit.test(clean(v)));if(u<1||u>5)return null;
 const pre=cells.slice(0,u),post=cells.slice(u+1),n0=number(pre.at(-1));
 let qty=number(post[0]),rest=post.slice(1);
 if(!(qty>0)&&n0>0){qty=n0;rest=post;pre.pop();}
 const name=label(pre.filter(x=>/\p{L}{2}/u.test(x)).join(' '));
 if(!name||skip.test(name)||!(qty>0)||rest.length<2)return null;
 const cost=number(rest[0]),extras=rest.slice(1).map(number),total=extras.at(-1),subtotal=extras[0];
 if(!sane(cost)||!sane(total))return null;
 // Three numbers is the standard layout. For an extended VAT table, only accept when
 // the first amount equals qty × price and a separate VAT cell reconciles the final total.
 const regular=rest.length===2&&cents(qty*cost,total);
 const extended=rest.length>=3&&cents(qty*cost,subtotal)&&
  (cents(subtotal,total)||extras.slice(1,-1).some(t=>sane(t)&&cents(subtotal+t,total)));
 if(!regular&&!extended)return null;
 return {name,qty:String(qty),unit:unit(cells[u]),sum:String(total),pack:'',review:true,mismatch:false};
}
const sig=r=>JSON.stringify([key(r.name),number(r.qty),unit(r.unit),number(r.sum)]);
const candidateSig=s=>key(s).replace(/[|\s]+/g,' ').trim();
const tripletMoney=/^\d{1,3}(?:[, .\u00a0]\d{3})+[.,]\d{2}$|^\d{2,}[.,]\d{2}$/u;
const tripleWeight=/^\d+[.,]\d{3}$/u;
const docNumber=/(?:№|N[o°]?)[\s|_\[\]]*([\p{L}\p{N}][\p{L}\p{N}/.-]{2,36})/iu;
export function isEastWest(data){
 const t=clean(data?.text).toLowerCase();
 return /восток.{0,4}запад/iu.test(t)&&/товарный\s+раздел|товарно.{0,4}транспортная|форма ттн/iu.test(t)&&/брутто/iu.test(t);
}
function eastWest(data,geometry,extra={}){
 const raw=clean(data.text),rows=geometry;
 const section=rows.findIndex(r=>/товарный\s+раздел/iu.test(r.line));
 if(section<0)return null;
 const hi=rows.slice(0,section),near=hi.findIndex(r=>/накладная(?=[^\p{L}]|$)|форма ТТН/iu.test(r.line.replace(/НАKЛАДНАЯ/giu,'НАКЛАДНАЯ')));
 const header=near>=0?hi.slice(Math.max(0,near-1),near+5).map(r=>r.line).join(' '):hi.slice(0,6).map(r=>r.line).join(' ');
 const num=extra.num||header.match(docNumber)?.[1]||header.match(/\d{8,14}\/\d{1,3}/u)?.[0]||raw.match(/\d{8,14}\/\d{1,3}/u)?.[0]||'';
 const headDate=header.match(/(?:^|[\s|])(\d{1,2})[./-](\d{1,2})[./-](20\d{2})(?=[\s|]|$)/u);
 const date=extra.date||(headDate?[headDate[3],headDate[2].padStart(2,'0'),headDate[1].padStart(2,'0')].join('-'):'');
 const table=rows.slice(section+1).filter(r=>!/^\s*(?:[|]+\s*)?(?:всего по накладной|в том числе ндс)/iu.test(r.line));
 const stop=table.findIndex(r=>/накладная имеет продолжение|всего наименований/iu.test(r.line));
 const slice=table.slice(0,stop<0?40:stop);
 if(!/сумма с/iu.test(slice.map(r=>r.line).join(' '))||!/количество/iu.test(slice.map(r=>r.line).join(' ')))return {rows:[],num,date,vendor:'Восток-Запад'};
 const results=[];
 for(let i=0;i<slice.length;i++){
  const r=slice[i],chunks=r.cells.map(x=>clean(x).replace(/^[|_]+|[|_]+$/g,''));
  for(let j=0;j<chunks.length-2;j++){
   const [moneyCell,qtyCell,grossCell]=chunks.slice(j,j+3);
   if(!tripletMoney.test(moneyCell)||!tripleWeight.test(qtyCell)||!tripleWeight.test(grossCell))continue;
   const [sum,qty,gross]=[moneyCell,qtyCell,grossCell].map(number);
   if(!(sum>0&&qty>0&&gross>=qty&&gross<qty*3))continue;
   const items=chunks.slice(0,j).filter(v=>/[а-яё]{3,}/iu.test(v)&&!knownUnit.test(v)&&!skip.test(v));
   if(!items.length)continue;
   let name=label(items.join(' '));
   // Wrapped descriptions continue in the item-name cell, not in columns with prices or VAT.
   for(const next of slice.slice(i+1,i+4)){
    const first=clean(next.cells[0]);
    if(!/^(?:Trim|Трим|морожен|солен|пищевая|рыбная продукция|филе|вакуум)/iu.test(first))break;
    name+=' '+first.replace(/\s+\d{7,}\s*$/u,'');
   }
   const adjacent=[r.line,...slice.slice(Math.max(0,i-1),i+3).map(x=>x.line)].join(' ');
   const u=extra.unit||(/(?:^|[\s|])(?:КГ|166)(?=[\s|]|$)/iu.test(adjacent)?'кг':'');
   results.push({name,qty:String(qty),unit:u,sum:String(sum),pack:'',review:true,mismatch:false,ttnGross:gross});
   break;
  }
 }
 if(!results.length&&tripletMoney.test(extra.sum||'')&&tripletMoney.test(extra.total||'')&&tripleWeight.test(extra.qty||'')&&tripleWeight.test(extra.gross||'')){
  const [sum,qty,gross,total]=[extra.sum,extra.qty,extra.gross,extra.total].map(number);
  const items=slice.map((r,i)=>[i,clean(r.cells.find(c=>/^[\p{L}]\S+\s+.{4,}/u.test(c)&&/\p{L}{3}/u.test(c)))]).filter(([i,txt])=>txt&&!skip.test(txt)&&/(?<!\p{L})(?:филе|кревет|форель|рыб|мякоть|кальмар|угорь|лосось|икра|сыр|соус|масло|рис)/iu.test(txt)&&!(/^(?:Trim|Трим|морожен|солен|пищевая|рыбная продукция|вакуум)/iu.test(txt)));
  if(items.length===1&&cents(total,sum)&&qty>0&&gross>=qty&&gross<qty*3){
   const [i,first]=items[0];let name=label(first).replace(/,?\s+\d{7,}\s*$/u,',');
   for(const next of slice.slice(i+1,i+4)){
    const text=clean(next.cells[0]);
    if(!/^(?:Trim|Трим|морожен|солен|пищевая|рыбная продукция|филе|вакуум)/iu.test(text))break;
    name+=' '+text.replace(/\s+\d{7,}\s*$/u,'');
   }
   results.push({name,qty:String(qty),unit:extra.unit||'',sum:String(sum),pack:'',review:true,mismatch:false,ttnGross:gross});
  }
 }
 return {vendor:'Восток-Запад',num:/^\d{6,}(?:\/\d+)?$/u.test(num)?num:'',date,rows:results,total:extra.total&&sane(number(extra.total))?String(number(extra.total)):''};
}
export function parseInvoiceOcr(data, extra={}){
 const parsed=parseScan(data?.text||''), geometry=boxesToRows(data?.blocks);
 const lines=geometry.map(r=>r.line), form=lines.join('\n');
 const adjusted=parseScan(form.replace(/\s*\|\s*/g,' '));
 const src=parsed.source||adjusted.source;
 const parsedVendor=parsed.vendor||adjusted.vendor||
  (src.match(/(?:^|\n)\s*Продавец\s*:\s*([^\n|]+)/iu)?.[1]||'').trim();
 const vendor=parsedVendor.replace(/\s+(?:ИНН|КПП|Адрес)\b.*$/iu,'').trim();
 const groups=new Map();
 for(const r of [...geometry.map(x=>fromCells(x.cells)).filter(Boolean),...parsed.rows,...adjusted.rows]){
  const k=sig(r),old=groups.get(k);
  if(!old||old.mismatch&&!r.mismatch)groups.set(k,r);
 }
 // Multiple geometry and plain-text paths can represent the same line differently.
 // Only use the stronger exact geometry match for that product and base quantity.
 const strong=new Set(geometry.map(g=>fromCells(g.cells)).filter(Boolean).map(r=>JSON.stringify([key(r.name),number(r.qty),unit(r.unit)])));
 if(strong.size)for(const [k,r] of groups)if(r.mismatch&&strong.has(JSON.stringify([key(r.name),number(r.qty),unit(r.unit)])))groups.delete(k);
 const distinct=[...groups.values()];
 const ttn=isEastWest(data)?eastWest(data,geometry,extra):null;
 const picked=ttn?.rows?.length?ttn.rows:distinct;
 const probable=[],seen=new Set();
 for(const row of [...lines,...src.split(/\n/u)]){
  const s=clean(row),flat=label(s),k=candidateSig(s);
  if(!s||skip.test(flat)||seen.has(k)||!/[а-яё]{3}/iu.test(s)||s.length<8||s.length>180)continue;
  if(/(?:инн|кпп|бик|банке|адрес|покупател|поставщик|плательщик|отправител|получател|договор|товарный раздел|в том числе|прописью|постановлен|правительств|документ|транспортная|штрихкод|наименование|код по океи|код товара|регистрацион)/iu.test(s))continue;
  const amounts=s.match(/(?<![\p{L}\d])\d+(?:[ ,.]\d{3})*[.,]\d{2}(?!\d)/gu)||[];
  if(amounts.length<2&&!/\d+(?:[.,]\d+)?\s*(?:кг|шт|уп)\.?(?=[\s|]|$)/iu.test(s))continue;
  if(picked.some(r=>key(flat).includes(key(r.name))))continue;
  seen.add(k);probable.push(s);
  if(probable.length===14)break;
 }
 return {vendor:ttn?.vendor||vendor,num:ttn?ttn.num:parsed.num||adjusted.num,date:ttn?ttn.date:parsed.date||adjusted.date,expected:ttn?.total||parsed.expected||adjusted.expected,rows:picked,source:src,candidates:probable,ttn:!!ttn};
}
// Use only the name and adjacent unit/quantity when the total could not be verified.
export function previewCandidate(line){
 const s=label(line),m=s.match(/^(.+?)[\s|]+(\d+(?:[.,]\d+)?)\s*(кг|kg|л|шт\.?|уп\.?)(?:[\s|]|$)/iu);
 if(m)return {name:label(m[1]),qty:m[2],unit:unit(m[3]),sum:'',pack:'',review:true};
 return {name:s,qty:'',unit:'кг',sum:'',pack:'',review:true};
}
export function wipeGrid(canvas){
 const w=canvas.width,h=canvas.height,g=canvas.getContext('2d',{willReadFrequently:true}),im=g.getImageData(0,0,w,h),a=im.data;
 const mask=new Uint8Array(w*h);
 const scan=(length,total,dx,dy,min)=>{
  for(let j=0;j<total;j++){
   let start=-1,prev=-1;
   function close(){
    if(start>=0&&prev-start>=min)
     for(let i=start;i<=prev;i++)mask[j*dy+i*dx]=1;
    start=-1;
   }
   for(let i=0;i<length;i++){
    const p=(j*dy+i*dx)*4,dark=a[p]+a[p+1]+a[p+2]<320;
    if(dark){if(start<0)start=i;prev=i;}
    else if(start>=0&&i-prev>2)close();
   }
   close();
  }
 };
 scan(w,h,1,w,Math.max(75,Math.round(w*.28)));
 scan(h,w,w,1,Math.max(108,Math.round(h*.23)));
 for(let i=0;i<mask.length;i++)if(mask[i]){const p=i*4;a[p]=a[p+1]=a[p+2]=255;}
 g.putImageData(im,0,0);
 return canvas;
}

export function deskew(input){
 const canvas=document.createElement('canvas'), factor=Math.min(1,550/input.width);
 canvas.width=Math.round(input.width*factor);canvas.height=Math.round(input.height*factor);
 const g=canvas.getContext('2d',{willReadFrequently:true});g.drawImage(input,0,0,canvas.width,canvas.height);
 const w=canvas.width,h=canvas.height,px=g.getImageData(0,0,w,h).data,points=[];
 const x0=Math.floor(w*.075),x1=Math.floor(w*.93);
 for(let y=Math.floor(h*.16);y<h*.87;y++)for(let x=x0;x<x1;x+=2){
  const p=(y*w+x)*4;
  if(px[p]+px[p+1]+px[p+2]<320)points.push([x,y]);
 }
 if(points.length<115||points.length>h*w*.29)return input;
 const score=s=>{
  const bins=new Int32Array(h+90);for(const [x,y] of points)bins[Math.round(y-s*(x-w/2))+45]++;
  const peaks=[];let peak=0;
  for(let i=1;i<bins.length-1;i++){
   const v=bins[i];if(v>=(x1-x0)*.14&&v>bins[i-1]&&v>=bins[i+1]){peaks.push(v);if(v>peak)peak=v;}
  }
  return {score:peaks.sort((a,b)=>b-a).slice(0,12).reduce((a,b)=>a+b*b,0),peak};
 };
 const zero=score(0);let best={...zero,s:0};
 for(let k=-18;k<=18;k++)if(k){
  const s=k*.004,now=score(s);
  if(now.score>best.score)best={...now,s};
 }
 if(!best.s||best.score<zero.score*1.16||best.peak<(x1-x0)*.225)return input;
 const angle=-Math.atan(best.s),out=document.createElement('canvas'),sw=input.width,sh=input.height;
 out.width=Math.ceil(Math.abs(sw*Math.cos(angle))+Math.abs(sh*Math.sin(angle)));
 out.height=Math.ceil(Math.abs(sw*Math.sin(angle))+Math.abs(sh*Math.cos(angle)));
 const c=out.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,out.width,out.height);c.translate(out.width/2,out.height/2);
 c.rotate(angle);c.drawImage(input,-sw/2,-sh/2);return out;
}
