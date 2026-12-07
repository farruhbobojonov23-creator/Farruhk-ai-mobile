// Local reader for a straight warehouse receipt screenshot. No account or web
// access. The interface anchors, printed units, and total must be in the image.
const clean=s=>String(s??'').replace(/\s+/gu,' ').trim();
const money=v=>Number.isFinite(v)?v.toFixed(2):'';
const cents=x=>Math.round(x*100);
const matchText=(s,p)=>p.test(clean(s));
const numeric='0123456789., ';
export const looksWarehouseShot=s=>/накладн/iu.test(s)&&(
 /(?:копировать|закрыть)/iu.test(s)&&/(?:номер|сохранить|филиал)/iu.test(s)||
 /филиал/iu.test(s)&&/поставщи[кх]/iu.test(s)&&/(?:примечани|добавить.{0,12}(?:сыр[ьъ]|товар))/isu.test(s));
const confirmedWarehouseShot=s=>/(?:филиал|добавить.{0,12}сыр[ьъ])/isu.test(s)&&/поставщи[кх]/iu.test(s)&&/(?:примечани|добавить.{0,12}товар)/isu.test(s);
function day(s){
 const m=s.match(/(?:^|\D)([0-3]\d)[.,\-\/ ]{0,2}([01]\d)[.,\-\/ ]{0,2}(20\d{2})\s+\d{1,2}:\d{2}:\d{2}/u);
 if(!m)return '';
 const d=m[3]+'-'+m[2]+'-'+m[1],v=new Date(d+'T00:00:00Z');
 return Number.isFinite(+v)&&v.toISOString().slice(0,10)===d?d:'';
}
export function invoiceNumberFromNote(note){
 const m=clean(note).match(/^(?:(?:накладная|упд)\s*[:№]?\s*|№\s*)?(\d{1,24})(?!\d)(?:$|\s*[,;:]\s*[^\d]*$)/iu);
 return m?.[1]||'';
}
function fields(s){
 const next='(?:Копировать|Закрыть|Филиал|Примечание|Добавить|[<>\\n])';
 const vendor=s.match(new RegExp('поставщи[кх][:\\s|~—_]*([А-ЯЁа-яёA-Za-z0-9«» .\\-]{3,70}?)(?='+next+'|$)','iu'))?.[1];
 const note=s.match(/примечани[ея][. :|~—_\t]*([^\n+<>]{1,72})/iu)?.[1];
 return {vendor:clean(vendor).replace(/^[0OО]{3}\s+/iu,'ООО ').replace(/[-—]+$/u,'').trim(),date:day(s),note:clean(note).replace(/\s+\p{L}$/u,'')};
}
function unit(raw){
 const s=clean(raw).toLowerCase().replace(/[^\p{L}]/gu,'');
 if(/^(?:кг|кr|kr|kg|к|xr|хг|кгг)$/u.test(s))return 'кг';
 if(/^(?:л|l|лl)$/u.test(s))return 'л';
 if(/^(?:шт|шt|wt|шг)$/u.test(s))return 'шт';
 if(/^(?:уп|упак|уn|yn)$/u.test(s))return 'уп';
 return '';
}
function plainNum(s){
 const p=clean(s).replace(/\s/gu,'').replace(/^[.,]+|[.,]+$/gu,'');
 return /^\d{1,9}(?:[.,]\d{1,3})?$/u.test(p)?Number(p.replace(',','.')):NaN;
}
function raws(s,type){
 const z=plainNum(s);if(!Number.isFinite(z)||z<=0)return [];
 if(/[.,]/u.test(clean(s))||!['qty','price','sum'].includes(type))return [z];
 const power=type==='qty'?3:2;
 return Array.from({length:power+1},(_,k)=>z/10**k).filter(v=>v>0);
}
function nearbyPrintedSum(value,raw){
 const t=clean(raw).replace(/\s/gu,'').replace(',','.');
 const full=value.toFixed(2),digits=full.replace('.','');
 if(!/^\d{2,9}(?:\.\d{0,2})?$/.test(t))return false;
 if(full.startsWith(t)&&(t.length>=full.length-2))return true;
 const seen=t.replace('.','');
 return seen.length===digits.length&&[...seen].filter((x,i)=>x!==digits[i]).length===1;
}
function rawLines(data){
 const lines=(data.blocks||[]).flatMap(b=>(b.paragraphs||[]).flatMap(p=>p.lines||[]));
 return lines.filter(l=>l.bbox&&l.words?.length).sort((a,b)=>a.bbox.y0-b.bbox.y0);
}
export async function scanWarehouseShot(worker,file,{head='',current=()=>true,update=()=>{}}={}){
 const img=await createImageBitmap(file);
 try{
  if(img.width<450||img.height<450)return null;
  const w=img.width,h=img.height;
  const draw=(l,t,r,b,z=1)=>{
   l=Math.max(0,l);t=Math.max(0,t);r=Math.min(w,r);b=Math.min(h,b);
   if(r-l<2||b-t<2)return null;
   const c=document.createElement('canvas'),p=z>1?14:0;c.width=Math.ceil((r-l)*z)+2*p;c.height=Math.ceil((b-t)*z)+2*p;
   const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';
   g.filter='grayscale(1) contrast(1.24) brightness(1.04)';
   g.drawImage(img,l,t,r-l,b-t,p,p,(r-l)*z,(b-t)*z);
   return c;
  };
  let state='';
  const read=async(c,mode,only='',blocks=false)=>{
   if(!c||!current())return {text:''};
   const key=mode+'|'+only;
   if(state!==key){await worker.setParameters({tessedit_pageseg_mode:mode,tessedit_char_whitelist:only,preserve_interword_spaces:'1'});state=key;}
   return (await worker.recognize(c,{}, {text:true,blocks})).data;
  };
  let body=await read(draw(0,0,w,Math.min(h,w*1.26)),6,'',true);
  if(!confirmedWarehouseShot(body.text+'\n'+head)||!current())return null;
  if(h>w*1.26&&!/итог[оo]/iu.test(body.text))body=await read(draw(0,0,w,h),6,'',true);
  if(!current())return null;
  const lines=rawLines(body);
  const table=lines.find(l=>matchText(l.text,/наименова/iu)&&matchText(l.text,/цен/iu)&&matchText(l.text,/сумм/iu));
  const footer=lines.find(l=>l.bbox.y0>(table?.bbox.y1??h)&&matchText(l.text,/итог[оo]/iu));
  const meta=fields(body.text);
  const alt=fields(head);for(const k of Object.keys(meta))if(!meta[k]&&alt[k])meta[k]=alt[k];
  const readField=(l,t,r,b,mode=7,filter=numeric,z=3.25)=>read(draw(l,t,r,b,z),mode,filter).then(v=>v.text);
  // The warehouse UI's internal "Номер" is not the supplier invoice number.
  // Only take an unambiguous number from the note, keeping leading zeroes.
  const notes=[meta.note,alt.note].map(invoiceNumberFromNote).filter(Boolean);
  meta.num=new Set(notes).size===1?notes[0]:'';
  if(meta.num===meta.note)meta.note='';
  meta.warehouseShot=true;
  const fail=(notice,rows=[],expected='')=>({...meta,notice,rows,expected,incomplete:true});
  if(!table||!footer)return fail('На скрине не виден заголовок таблицы или строка «Итого». Нужна вся накладная.');
  const qw=table.words.find(w=>/кол/iu.test(w.text)),pw=table.words.find(w=>/цен/iu.test(w.text)),sw=table.words.find(w=>/сумм/iu.test(w.text)),nw=table.words.find(w=>/наименова/iu.test(w.text));
  if(!qw||!pw||!sw||!nw)return fail('Не удалось отделить количество, цену и сумму на скрине.');
  const mid=a=>(a.bbox.x0+a.bbox.x1)/2;
  const qx=mid(qw),px=mid(pw),sx=mid(sw),g=px-qx,j=sx-px;
  if(g<w*.035||j<w*.034||nw.bbox.x0>=qx||g>j*1.6||j>g*1.6)return fail('Не удалось выровнять колонки скрина.');
  const records=lines.filter(l=>l.bbox.y0>=table.bbox.y1+2&&l.bbox.y1<footer.bbox.y0+1&&l.words.some(a=>a.bbox.x0<nw.bbox.x0+w*.14&&/[а-яё]{2,}/iu.test(a.text))&&l.words.some(a=>a.bbox.x0>px-g*.5&&/\d{2,}/u.test(a.text)));
  if(!records.length||records.length>70)return fail('Таблица на скрине не прочиталась.');
  const sumBounds=[sx-.39*j,sx+.18*j];
  const expectedRaw=[footer.text.replace(/^.*?итог[оo][!:.]?\s*/iu,'').match(/\d[\d . ,]*/u)?.[0],
   await readField(sumBounds[0],footer.bbox.y0-4,sx+.30*j,footer.bbox.y1+4)];
  const fullTotals=expectedRaw.filter(x=>/[,.]\d{2}$/u.test(clean(x)));
  const expectedOptions=[...new Set((fullTotals.length?fullTotals:expectedRaw).map(plainNum).filter(v=>v>0))];
  const sourceRows=[];
  for(let i=0;i<records.length;i++){
   if(!current())return null;
   update('Читаю строки: '+(i+1)+' из '+records.length+'…');
   const row=records[i], p=records[i-1],n=records[i+1];
   const rowT=p?(p.bbox.y1+row.bbox.y0)/2:Math.max(table.bbox.y1+1,row.bbox.y0-7);
   const rowB=n?(row.bbox.y1+n.bbox.y0)/2:Math.min(footer.bbox.y0-2,row.bbox.y1+8);
   const top=Math.max(rowT,row.bbox.y0-5),bottom=Math.min(rowB,row.bbox.y1+6);
   const bounds=[[qx-.46*g,qx+.12*g],[px-.46*g,px+.14*g],[sumBounds[0],sx+.285*j]];
   const reads=bounds.map(()=>[]);
   const textUnit=await readField(qx+.085*g,top,qx+.36*g,bottom,7,'',4.2);
   const u=unit(textUnit)||unit(await readField(qx+.09*g,top-1,qx+.35*g,bottom+1,8,'КкГгЛлШшТтУуПпxrkg',5));
   const extracted=row.words.filter(t=>t.bbox.x0>=nw.bbox.x0-6&&t.bbox.x1<qx-.32*g).map(t=>t.text).join(' ');
   const readName=await readField(nw.bbox.x0-2,top,qx-.40*g,bottom,7,'',2.4);
   const aName=clean(readName).replace(/^[\s|—–-]+/u,'');
   const name=/[а-яё]{2,}/iu.test(aName)&&aName.length>=clean(extracted).length*.73?aName:clean(extracted).replace(/^[\s|—–-]+/u,'');
   sourceRows.push({name,u,reads,bounds,top,bottom});
  }
  function candidates(entry){
   const {name,u,reads}=entry;
   const qtys=[...new Set(reads[0].flatMap(x=>raws(x,'qty')))], prices=[...new Set(reads[1].flatMap(x=>raws(x,'price')))], sums=[...new Set(reads[2].flatMap(x=>raws(x,'sum')))];
   const pairs=[];
   for(const q of qtys)for(const p of prices)for(const a of sums){
    if(q>100000||p>10000000||a>50000000||Math.abs(cents(q*p)-cents(a))>Math.max(2,Math.ceil(q*.5)+1))continue;
    if(!pairs.some(x=>x.q===q&&x.s===a))pairs.push({q,s:a,price:p});
   }
   const found=[...pairs];
   const observedQty=[...new Set(reads[0].map(plainNum).filter(v=>v>0))];
   if(expectedOptions.length===1)for(const q of observedQty)for(const price of prices){
    const predicted=cents(q*price)/100;
    if(predicted>0&&!found.some(x=>x.q===q&&x.s===predicted)&&reads[2].some(t=>nearbyPrintedSum(predicted,t)))
     found.push({q,s:predicted,price,calculated:true});
   }
   const direct=found.filter(x=>observedQty.includes(x.q));
   const safe=direct.length?direct:found;
   const a=safe[0];
   const row={name,qty:String(a?.q??reads[0].map(plainNum).find(v=>v>0)??''),unit:u,sum:money(a?.s??reads[2].map(plainNum).find(v=>v>0)),pack:'',review:true,unitNeedsReview:!u};
   return {row,exact:safe,hasDirect:safe.some(x=>!x.calculated&&observedQty.includes(x.q))};
  }
  function reconcile(options){
   let jobs=0;
   const solutions=[];
   const walk=(expected,i,total,choices)=>{
    if(++jobs>18000||solutions.length>1||total>expected)return;
    if(i===options.length){if(total===expected)solutions.push({expected,choices});return;}
    for(const o of options[i].exact)walk(expected,i+1,total+cents(o.s),[...choices,o]);
   };
   for(const x of expectedOptions)walk(cents(x),0,0,[]);
   return solutions.length===1&&jobs<=18000?solutions[0]:null;
  }
  // Read rows as evenly spaced numeric strips first. A slot without a
  // single OCR line never supplies a number; use the existing cell pass.
  async function quickColumn(col){
   const step=100, c=document.createElement('canvas');
   c.width=320;c.height=step*sourceRows.length;
   const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
   for(const [i,{bounds,top,bottom}] of sourceRows.entries()){
    const [l,r]=bounds[col];
    const cell=draw(l,top,r,bottom,3.25);
    if(cell){const scale=Math.min(1,(step-12)/cell.height,(c.width-12)/cell.width);
     ctx.drawImage(cell,6,i*step+(step-cell.height*scale)/2,cell.width*scale,cell.height*scale);}
   }
   const d=await read(c,6,numeric,true),got=sourceRows.map(()=>[]);
   for(const line of rawLines(d)){
    const i=Math.floor((line.bbox.y0+line.bbox.y1)/2/step);
    if(got[i]&&line.bbox.y0>=i*step&&line.bbox.y1<=(i+1)*step)got[i].push(line.text);
   }
   return got.map(rows=>rows.length===1?rows[0]:'');
  }
  const completeDirect=(sol,list)=>sol&&sol.choices.every(x=>!x.calculated)&&list.every(r=>r.row.unit);
  let options=[],solution=null,primaryReads=new Set();
  const primary=async indices=>{
   for(const [k,i] of indices.entries()){
    if(!current())return;
    update('Уточняю цифры: '+(k+1)+' из '+indices.length+'…');
    const {bounds,top,bottom,reads}=sourceRows[i];
    for(const [j,[l,r]] of bounds.entries())reads[j]=[await readField(l,top,r,bottom)];
    primaryReads.add(i);
   }
   options=sourceRows.map(candidates);solution=reconcile(options);
  };
  if(sourceRows.length>=4&&sourceRows.length<=50){
   update('Сверяю количество, цену и сумму…');
   for(let col=0;col<3;col++){
    if(!current())return null;
    const values=await quickColumn(col);
    for(const [i,value] of values.entries())sourceRows[i].reads[col]=[value];
   }
   options=sourceRows.map(candidates);solution=reconcile(options);
  }
  if(!completeDirect(solution,options)&&options.length){
   // Isolate missed fields and rows with fractional weight before a full reread.
   const unusual=options.flatMap((x,i)=>{
    const q=plainNum(sourceRows[i].reads[0][0]);
    return !x.hasDirect||!Number.isInteger(q)?[i]:[];
   });
   if(unusual.length&&unusual.length<sourceRows.length)await primary(unusual);
  }
  if(!completeDirect(solution,options)){
   await primary(sourceRows.flatMap((_,i)=>primaryReads.has(i)?[]:[i]));
  }
  if(!completeDirect(solution,options)){
   const uncertain=options.flatMap((x,i)=>x.hasDirect?[]:[i]);
   const readAgain=async(indices)=>{
    for(const [k,i] of indices.entries()){
     if(!current())return;
     update('Перепроверяю суммы: '+(k+1)+' из '+indices.length+'…');
     const {bounds,top,bottom,reads}=sourceRows[i];
     for(const [j,[l,r]] of bounds.entries())reads[j].push(await readField(l,top-1,r,bottom+1,8,numeric,3.8));
     options[i]=candidates(sourceRows[i]);
    }
   };
   if(uncertain.length){await readAgain(uncertain);solution=reconcile(options);}
   if(!completeDirect(solution,options)){
    await readAgain(options.flatMap((_,i)=>uncertain.includes(i)?[]:[i]));
    solution=reconcile(options);
   }
  }
  if(!current())return null;
  const rows=options.map(o=>o.row);
  if(!solution){
   return fail('Скрин прочитан не полностью. Сверьте суммы и единицы с оригиналом; без подтверждённого итога поставка не сохранится.',rows,expectedOptions.length===1?money(expectedOptions[0]):'');
  }
  solution.choices.forEach(({q,s,price,calculated},i)=>Object.assign(rows[i],{qty:String(q),sum:money(s),printedPrice:money(price),mismatch:calculated===true}));
  return {...meta,rows,expected:money(solution.expected/100),incomplete:false,notice:'Данные взяты со скрина складской накладной.'};
 }finally{img.close();}
}
