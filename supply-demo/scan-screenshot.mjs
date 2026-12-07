// Local reader for a straight warehouse receipt screenshot. No account or web
// access. The interface anchors, printed units, and total must be in the image.
const clean=s=>String(s??'').replace(/\s+/gu,' ').trim();
const money=v=>Number.isFinite(v)?v.toFixed(2):'';
const cents=x=>Math.round(x*100);
const matchText=(s,p)=>p.test(clean(s));
const numeric='0123456789., ';
const warehouseFields=s=>/филиал/iu.test(s)&&/поставщи[кх]/iu.test(s)&&/примечани[ея]/iu.test(s);
export const looksWarehouseShot=s=>warehouseFields(s)||/накладн/iu.test(s)&&(
 /(?:копировать|закрыть)/iu.test(s)&&/(?:номер|сохранить|филиал)/iu.test(s)||
 /филиал/iu.test(s)&&/поставщи[кх]/iu.test(s)&&/(?:примечани|добавить.{0,12}(?:сыр[ьъ]|товар))/isu.test(s));
const confirmedWarehouseShot=s=>warehouseFields(s)||/(?:филиал|добавить.{0,12}сыр[ьъ])/isu.test(s)&&/поставщи[кх]/iu.test(s)&&/(?:примечани|добавить.{0,12}товар)/isu.test(s);
function day(s){
 const m=s.match(/(?:^|\D)([0-3]\d)[.,\-\/ ]{0,2}([01]\d)[.,\-\/ ]{0,2}(20\d{2})\s+\d{1,2}:\d{2}:\d{2}/u);
 if(!m)return '';
 const d=m[3]+'-'+m[2]+'-'+m[1],v=new Date(d+'T00:00:00Z');
 return Number.isFinite(+v)&&v.toISOString().slice(0,10)===d?d:'';
}
export function invoiceNumberFromNote(note){
 const m=clean(note).replace(/[\s,;:]+$/u,'').match(/^(?:(?:накладная|упд)\s*[:№]?\s*|№\s*)?(\d{1,24}(?:\s*\/\s*\d{1,10})?)(?!\d)(?:$|\s*[,;:]\s*[^\d]*$)/iu);
 return m?.[1]?.replace(/\s/gu,'')||'';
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
 // The warehouse UI omits trailing fractional zeroes. Compare the digits of
 // that printed representation too, but only if OCR saw every digit.
 const printed=full.replace(/0+$/u,'').replace(/\.$/u,'');
 if(!t.includes('.')&&printed.includes('.')&&seen===printed.replace('.',''))return true;
 return seen.length===digits.length&&[...seen].filter((x,i)=>x!==digits[i]).length<=1;
}
function rawLines(data){
 if(data.coalesced)return data.coalesced;
 const lines=(data.blocks||[]).flatMap(b=>(b.paragraphs||[]).flatMap(p=>p.lines||[]));
 return lines.filter(l=>l.bbox&&l.words?.length).sort((a,b)=>a.bbox.y0-b.bbox.y0);
}
export async function scanWarehouseShot(worker,file,{head='',current=()=>true,update=()=>{},variant='normal'}={}){
 let img=await createImageBitmap(file);
 if(variant==='normalized'&&img.width!==1280&&img.width>600&&img.width>img.height*1.08&&img.width<1550){
  img.close();
  img=await createImageBitmap(file,{resizeWidth:1280,resizeQuality:'high'});
 }
 try{
  if(img.width<450||img.height<450)return null;
  const w=img.width,h=img.height;
  // Smaller images still use the established normalize-and-retry path.
  if(variant==='mobile')variant=w>=1100?'portable':'normal';
  // Android and desktop GPUs can render Canvas filters/scaling differently.
  // Portable mode reads the original pixels once and applies identical grayscale,
  // contrast and resampling in JavaScript. No device filter is used.
  let graySource;
  function stableCrop(l,t,r,b,z,pad){
   if(!graySource){
    const raw=document.createElement('canvas');raw.width=w;raw.height=h;
    const ctx=raw.getContext('2d',{willReadFrequently:true});
    ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(img,0,0);
    const rgba=ctx.getImageData(0,0,w,h).data;graySource=new Uint8Array(w*h);
    for(let p=0,i=0;p<graySource.length;p++,i+=4)graySource[p]=(54*rgba[i]+183*rgba[i+1]+19*rgba[i+2]+128)>>8;
   }
   const width=Math.ceil((r-l)*z),height=Math.ceil((b-t)*z);
   const c=document.createElement('canvas');c.width=width+2*pad;c.height=height+2*pad;
   const g=c.getContext('2d'),o=g.createImageData(c.width,c.height);
   o.data.fill(255);
   const x0=new Int32Array(width),x1=new Int32Array(width),fx=new Uint16Array(width);
   for(let x=0;x<width;x++){
    const f=Math.min(w-1,Math.max(0,l+(x+.5)/z-.5));x0[x]=Math.floor(f);x1[x]=Math.min(w-1,x0[x]+1);fx[x]=Math.round((f-x0[x])*256);
   }
   for(let y=0;y<height;y++){
    const sy=Math.min(h-1,Math.max(0,t+(y+.5)/z-.5)),y0=Math.floor(sy),fy=Math.round((sy-y0)*256),a=y0*w,b=Math.min(h-1,y0+1)*w;
    for(let x=0;x<width;x++){
     const top=graySource[a+x0[x]]*(256-fx[x])+graySource[a+x1[x]]*fx[x];
     const bot=graySource[b+x0[x]]*(256-fx[x])+graySource[b+x1[x]]*fx[x];
     const v=((top*(256-fy)+bot*fy+32768)>>16);
     const val=Math.min(255,Math.max(0,Math.round(((v-127.5)*1.24+127.5)*1.04)));
     const j=4*((pad+y)*c.width+pad+x);o.data[j]=o.data[j+1]=o.data[j+2]=val;
    }
   }
   g.putImageData(o,0,0);return c;
  }
  const draw=(l,t,r,b,z=1)=>{
   l=Math.max(0,l);t=Math.max(0,t);r=Math.min(w,r);b=Math.min(h,b);
   if(r-l<2||b-t<2)return null;
   const p=z>1?14:0;if(variant==='portable')return stableCrop(l,t,r,b,z,p);
   const c=document.createElement('canvas');c.width=Math.ceil((r-l)*z)+2*p;c.height=Math.ceil((b-t)*z)+2*p;
   const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';
   if(variant==='crisp')g.imageSmoothingEnabled=false;
   g.filter=variant==='crisp'?'grayscale(1) contrast(1.42) brightness(1.02)':'grayscale(1) contrast(1.24) brightness(1.04)';
   g.drawImage(img,l,t,r-l,b-t,p,p,(r-l)*z,(b-t)*z);
   return c;
  };
  // Read digits from a deterministic integer-scaled pixel crop. Canvas
  // interpolation/filtering differs between desktop Chrome, Android and tests.
  function ink(l,t,r,b,scale=4,threshold=183){
   l=Math.max(0,Math.floor(l));t=Math.max(0,Math.floor(t));
   r=Math.min(w,Math.ceil(r));b=Math.min(h,Math.ceil(b));
   if(r-l<2||b-t<2)return null;
   const source=document.createElement('canvas');source.width=r-l;source.height=b-t;
   const src=source.getContext('2d',{willReadFrequently:true});
   src.drawImage(img,l,t,source.width,source.height,0,0,source.width,source.height);
   const pixels=src.getImageData(0,0,source.width,source.height).data;
   const c=document.createElement('canvas'),pad=16;
   c.width=source.width*scale+pad*2;c.height=source.height*scale+pad*2;
   const ctx=c.getContext('2d'),out=ctx.createImageData(c.width,c.height);out.data.fill(255);
   for(let y=0;y<source.height;y++)for(let x=0;x<source.width;x++){
    const i=4*(y*source.width+x),grey=(77*pixels[i]+150*pixels[i+1]+29*pixels[i+2]+128)>>8;
    if(grey>=threshold)continue;
    for(let v=0;v<scale;v++)for(let u=0;u<scale;u++){
     const n=4*((pad+y*scale+v)*c.width+pad+x*scale+u);out.data[n]=out.data[n+1]=out.data[n+2]=0;
    }
   }
   ctx.putImageData(out,0,0);
   return c;
  }
  // The decimal point is a small connected mark near the baseline, unlike a
  // full-height digit. Read its position from the pixels, not from a total.
  function decimalAt(l,t,r,b){
   const c=draw(l,t,r,b,4);
   if(!c)return null;
   const ctx=c.getContext('2d'),data=ctx.getImageData(0,0,c.width,c.height).data,groups=[];
   let active=null;
   for(let x=14;x<c.width-14;x++){
    let top=c.height,bottom=-1;
    for(let y=14;y<c.height-14;y++)if(data[(y*c.width+x)*4]<145){top=Math.min(top,y);bottom=y;}
    if(bottom>=0){
     if(!active){active={x0:x,x1:x,top,bottom};groups.push(active);}
     else{active.x1=x;active.top=Math.min(active.top,top);active.bottom=Math.max(active.bottom,bottom);}
    }else active=null;
   }
   const max=Math.max(0,...groups.map(g=>g.bottom-g.top+1));
   if(max<16||groups.length<3||groups.length>12)return null;
   const top=Math.min(...groups.map(g=>g.top)),base=Math.max(...groups.map(g=>g.bottom));
   const dots=groups.map((g,i)=>(g.bottom-g.top+1<=max*.39&&g.x1-g.x0+1<=max*.40&&
    g.top>=top+max*.53&&g.bottom>=base-max*.30)?i:-1).filter(i=>i>=0);
   if(dots.length!==1||dots[0]===0||dots[0]===groups.length-1)return null;
   if(groups.some((g,i)=>i!==dots[0]&&(g.bottom-g.top+1<max*.58||g.bottom<base-max*.25)))return null;
   return {index:dots[0],digits:groups.length-1};
  }
  function preciseValues(reads,hint){
   const direct=[...new Set(reads.map(plainNum).filter(v=>v>0))];
   if(!hint)return direct;
   const rebuilt=[...new Set(reads.map(raw=>clean(raw).replace(/[\s.,]/gu,'')).filter(d=>/^\d+$/u.test(d)&&d.length===hint.digits)
    .map(d=>Number(d.slice(0,hint.index)+'.'+d.slice(hint.index))).filter(v=>v>0))];
   return rebuilt.length?rebuilt:direct;
  }
  let state='';
  const read=async(c,mode,only='',blocks=false)=>{
   if(!c||!current())return {text:''};
   const key=mode+'|'+only;
   if(state!==key){await worker.setParameters({tessedit_pageseg_mode:mode,tessedit_char_whitelist:only,preserve_interword_spaces:'1'});state=key;}
   return (await worker.recognize(c,{}, {text:true,blocks})).data;
  };
  const layout=data=>{
   const lines=rawLines(data);
   const table=lines.find(l=>matchText(l.text,/наименова/iu)&&matchText(l.text,/цен/iu)&&matchText(l.text,/сумм/iu));
   const footer=lines.find(l=>l.bbox.y0>(table?.bbox.y1??h)&&matchText(l.text,/итог[оo]/iu));
   return {lines,table,footer};
  };
  const scaledBody=async(height,z,top=0,mode=6)=>{
   const d=await read(draw(0,top,w,height,z),mode,'',true);
   if(z<=1&&!top)return d;
   const p=z>1?14:0,back=b=>{
    for(const k of ['x0','x1','y0','y1'])b[k]=(b[k]-p)/z+(k.startsWith('y')?top:0);
   };
   for(const l of rawLines(d)){back(l.bbox);for(const word of l.words)back(word.bbox);}
   if(mode!==11)return d;
   // Sparse layout sees small labels and numbers separately. Rejoin only items
   // whose text baselines occupy the same horizontal line.
   const merged=[];
   const middle=b=>(b.y0+b.y1)/2;
   const words=rawLines(d).flatMap(l=>l.words).sort((a,b)=>middle(a.bbox)-middle(b.bbox));
   for(const word of words){
    const center=middle(word.bbox),prev=merged.at(-1);
    if(prev&&Math.abs(center-prev.center)<=w*.0075)prev.words.push(word);
    else merged.push({center,words:[word]});
   }
   d.coalesced=merged.map(({words})=>{
    words.sort((a,b)=>a.bbox.x0-b.bbox.x0);
    const text=words.map(w=>w.text).join(' '),bbox={};
    for(const k of ['x0','y0','x1','y1'])bbox[k]=Math[k.endsWith('0')?'min':'max'](...words.map(w=>w.bbox[k]));
    return {words,text,bbox};
   });
   d.text=d.coalesced.map(l=>l.text).join('\n');
   return d;
  };
  let extent=Math.min(h,w*1.26),body=await scaledBody(extent,1);
  if(!current())return null;
  if(h>extent&&confirmedWarehouseShot(body.text+'\n'+head)&&!/итог[оo]/iu.test(body.text)){
   extent=h;body=await scaledBody(h,1);
  }
  let geometry=layout(body);
  // Small Android screenshots often lose the decimal dots in the overview.
  // Use an enlarged pass when the overview is incomplete, retaining coordinates.
  if((!confirmedWarehouseShot(body.text+'\n'+head)||!geometry.table||!geometry.footer)&&w<875){
   const better=await scaledBody(extent,Math.min(1.65,1000/w)),altLayout=layout(better);
   if(confirmedWarehouseShot(better.text+'\n'+body.text+'\n'+head)&&
    ((altLayout.table&&altLayout.footer)||(!geometry.table&&altLayout.table))){
    better.text+='\n'+body.text;body=better;geometry=altLayout;
   }
  }
  if(!geometry.table||!geometry.footer){
   // Inspect the invoice panel itself, excluding the browser chrome.
   const sparse=await scaledBody(Math.min(h,w*1.17),Math.min(1.95,1260/w),h>w*1.45?w*.17:0,11);
   const found=layout(sparse);
   if(found.table&&found.footer||!geometry.table&&found.table){
    sparse.text+='\n'+body.text;body=sparse;geometry=found;
   }
  }
  if(!confirmedWarehouseShot(body.text+'\n'+head)||!current())return null;
  const {lines,table,footer}=geometry;
  const meta=fields(body.text);
  const alt=fields(head);for(const k of Object.keys(meta))if(!meta[k]&&alt[k])meta[k]=alt[k];
  const readField=(l,t,r,b,mode=7,filter=numeric,z=3.25)=>read(draw(l,t,r,b,z),mode,filter).then(v=>v.text);
  const seller=lines.find(l=>/^\s*поставщи[кх]/iu.test(l.text)&&l.bbox.y1<(table?.bbox.y0??w*.57));
  const sellerBox=seller?.words.find(x=>/поставщи[кх]/iu.test(x.text))?.bbox;
  if(sellerBox&&(/\s+(?:[a-z]{1,3}|[а-яё])$/iu.test(meta.vendor)||!meta.vendor)){
   const text=clean(await readField(sellerBox.x1+w*.011,sellerBox.y0-4,sellerBox.x1+w*.157,sellerBox.y1+4,7,'',4.6));
   if(/^[ООO0]{3}\s+[а-яё]{3,}(?:[\s«»а-яё.-]*)$/iu.test(text))meta.vendor=text.replace(/^[ООO0]{3}\s+/iu,'ООО ');
  }
  // The warehouse UI's internal "Номер" is not the supplier invoice number.
  // Only take an unambiguous number from the note, keeping leading zeroes.
  const notes=[meta.note,alt.note].map(invoiceNumberFromNote).filter(Boolean);
  const noteLine=lines.find(l=>/^\s*примечани[ея]/iu.test(l.text)&&l.bbox.y1<(table?.bbox.y0??w*.56));
  if(noteLine){
   const anchor=noteLine.words.find(x=>/примечани/iu.test(x.text))?.bbox;
   if(anchor){
    const left=anchor.x1+w*.008,right=anchor.x1+w*.17;
    const cropped=[await readField(left,anchor.y0-4,right,anchor.y1+4,7,'0123456789/.,;: ',4.6),
     await readField(left,anchor.y0-6,right,anchor.y1+6,13,'0123456789/.,;: ',5.6)].map(invoiceNumberFromNote).filter(Boolean);
    if(cropped.length===2&&cropped[0]===cropped[1])meta.num=cropped[0];
    else notes.push(...cropped);
   }
  }
  if(!meta.num)meta.num=new Set(notes).size===1?notes[0]:'';
  if(meta.num){
   const normalized=meta.note.replace(/\s*\/\s*/gu,'/'),tail=normalized.startsWith(meta.num)?normalized.slice(meta.num.length).trim():null;
   if(tail!==null&&/^[,‚;:.\s]*(?:[a-zа-яё]{1,2})?$/iu.test(tail))meta.note='';
  }
  meta.warehouseShot=true;
  meta.canNormalize=w!==1280&&w>600&&w>h*1.08&&w<1550;
  const fail=(notice,rows=[],expected='')=>({...meta,notice,rows,expected,incomplete:true});
  if(!table||!footer)return fail('На скрине не виден заголовок таблицы или строка «Итого». Нужна вся накладная.');
  const qw=table.words.find(w=>/кол/iu.test(w.text)),pw=table.words.find(w=>/цен/iu.test(w.text)),sw=table.words.find(w=>/сумм/iu.test(w.text)),nw=table.words.find(w=>/наименова/iu.test(w.text));
  if(!qw||!pw||!sw||!nw)return fail('Не удалось отделить количество, цену и сумму на скрине.');
  const mid=a=>(a.bbox.x0+a.bbox.x1)/2;
  const qx=mid(qw),px=mid(pw),sx=mid(sw),g=px-qx,j=sx-px;
  if(g<w*.035||j<w*.034||nw.bbox.x0>=qx||g>j*1.6||j>g*1.6)return fail('Не удалось выровнять колонки скрина.');
  let records=lines.filter(l=>l.bbox.y0>=table.bbox.y1+2&&l.bbox.y1<footer.bbox.y0+1&&
   l.words.some(a=>a.bbox.x0<nw.bbox.x0+w*.19&&/[а-яё]{2,}/iu.test(a.text))&&
   l.words.some(a=>a.bbox.x0>qx-g*.57&&/\d/u.test(a.text)));
  // The app draws separators across the warehouse table. A regular sequence
  // recovers rows even when OCR misses an entire line (especially mobile/WebView).
  function rowBands(){
   const x0=Math.max(0,Math.round(nw.bbox.x0-w*.034)),x1=Math.round(qx-.62*g);
   const y0=Math.max(0,Math.floor(table.bbox.y1-4)),y1=Math.ceil(footer.bbox.y0-1);
   if(x1-x0<w*.12||y1-y0<26)return null;
   const c=document.createElement('canvas');c.width=x1-x0;c.height=y1-y0;
   const cx=c.getContext('2d',{willReadFrequently:true});cx.drawImage(img,x0,y0,c.width,c.height,0,0,c.width,c.height);
   const pixels=cx.getImageData(0,0,c.width,c.height).data,edges=[];
   for(let y=0;y<c.height;y++){
    let hits=0;
    for(let x=0;x<c.width;x+=2){
     const i=4*(y*c.width+x),v=(pixels[i]+pixels[i+1]+pixels[i+2])/3;
     if(v>=90&&v<=231)hits++;
    }
    if(hits>c.width*.42){
     const previous=edges.at(-1);if(previous&&y-previous.end<=2)previous.end=y;
     else edges.push({start:y,end:y});
    }
   }
   const ys=edges.filter(v=>v.end-v.start<=Math.max(4,w*.005)).map(v=>y0+(v.start+v.end)/2);
   if(ys.length<4||ys.length>71)return null;
   const gaps=ys.slice(1).map((y,i)=>y-ys[i]),regular=[...gaps].sort((a,b)=>a-b)[Math.floor(gaps.length/2)];
   if(regular<w*.015||regular>w*.065||gaps.some(d=>Math.abs(d/regular-1)>.20))return null;
   if(ys[0]-table.bbox.y1>regular*.65||footer.bbox.y0-ys.at(-1)>regular*.65)return null;
   return ys.slice(1).map((y,i)=>{
    const prev=ys[i],mid=(prev+y)/2;
    const match=records.filter(v=>Math.abs((v.bbox.y0+v.bbox.y1)/2-mid)<regular*.33);
    if(match.length===1)return match[0];
    return {bbox:{y0:Math.round(mid-regular*.28),y1:Math.round(mid+regular*.28)},words:[],fromBand:true};
   });
  }
  const lattice=rowBands();if(lattice&&lattice.length>=records.length)records=lattice;
  if(!records.length||records.length>70)return fail('Таблица на скрине не прочиталась.');
  // A gap in printed row numbers means a visually present row was skipped.
  const rowIndex=l=>Number(l.words.find(t=>t.bbox.x1<nw.bbox.x0-w*.009&&/^\d{1,2}$/u.test(clean(t.text)))?.text);
  const indexed=records.map(rowIndex);
  if(indexed[0]===1&&indexed.every((n,i)=>Number.isInteger(n)&&(!i||n-indexed[i-1]>=1&&n-indexed[i-1]<=3))){
   for(let i=indexed.length-1;i>0;i--){
    const gap=indexed[i]-indexed[i-1];
    const a=records[i-1].bbox,b=records[i].bbox;
    for(let n=gap-1;n>0;n--){
     const y0=Math.round(a.y0+(b.y0-a.y0)*n/gap),y1=Math.round(a.y1+(b.y1-a.y1)*n/gap);
     records.splice(i,0,{bbox:{y0,y1},words:[]});
    }
   }
  }
  const sumBounds=[sx-.39*j,sx+.18*j];
  const footerStart=footer.text.replace(/^.*?итог[оo][!:.]?\s*/iu,'').match(/\d[\d . ,]*/u)?.[0];
  const expectedRaw=[footerStart,await readField(sumBounds[0],footer.bbox.y0-4,sx+.30*j,footer.bbox.y1+4),
   (await read(ink(sx-.52*j,footer.bbox.y0-5,sx+.24*j,footer.bbox.y1+5,4,181),7,numeric)).text];
  if(new Set(expectedRaw.map(plainNum).filter(v=>v>0)).size!==1){
   expectedRaw.push(await readField(sumBounds[0]-w*.01,footer.bbox.y0-7,sx+.40*j,footer.bbox.y1+7,13,numeric,5.0));
   expectedRaw.push((await read(ink(sx-.51*j,footer.bbox.y0-5,sx+.40*j,footer.bbox.y1+6,5,205),13,numeric)).text);
  }
  const fullTotals=expectedRaw.filter(x=>/[,.]\d{1,2}$/u.test(clean(x)));
  const totalValues=(fullTotals.length?fullTotals:expectedRaw).map(plainNum).filter(v=>v>0);
  // A repeated misread does not overrule a different reading corroborated
  // by a complete, independently read table of line totals.
  const expectedOptions=[...new Set(totalValues)];
  const footerVisible=totalValues.length>0;
  const votes=x=>totalValues.filter(v=>v===x).length;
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
   const textColumns=bounds.map(([l,r])=>row.words.filter(t=>mid(t)>=l&&mid(t)<=r&&/^[\d.,]+$/u.test(clean(t.text))).map(t=>t.text).join(' '));
   const textUnit=await readField(qx+.085*g,top,qx+.36*g,bottom,7,'',4.2);
   let u=unit(textUnit)||unit(await readField(qx+.09*g,top-1,qx+.35*g,bottom+1,8,'КкГгЛлШшТтУуПпxrkg',5))||
    unit(await readField(qx+.082*g,top-2,qx+.39*g,bottom+2,13,'КкГгЛлШшТтУуПпxrkg',5.7));
   const extracted=row.words.filter(t=>t.bbox.x0>=nw.bbox.x0-6&&t.bbox.x1<qx-.32*g).map(t=>t.text).join(' ');
   const readName=await readField(nw.bbox.x0-2,top,qx-.40*g,bottom,7,'',2.4);
   const aName=clean(readName).replace(/^[\s|—–-]+/u,'');
   const name=/[а-яё]{2,}/iu.test(aName)&&aName.length>=clean(extracted).length*.73?aName:clean(extracted).replace(/^[\s|—–-]+/u,'');
   if(!u)u=unit(await readField(qx+.048*g,top-2,qx+.31*g,bottom+2,8,'КкГгЛлLlШшТтУуПпxrkg.',6.1))||
    name.match(/,\s*(кг|л|шт|уп)\.?$/iu)?.[1]?.toLowerCase()||'';
   const normalizedName=u==='л'?name.replace(/,\s*[nл]\.?$/iu,', л'):name;
   sourceRows.push({name:normalizedName,u,reads,bounds,top,bottom,textColumns,hints:bounds.map(([l,r])=>decimalAt(l,top,r,bottom))});
  }
  function candidates(entry,extra=false){
   const {name,u,reads,hints}=entry;
   const directQty=reads[0].map(plainNum).filter(v=>v>0);
   const qtyBase=preciseValues(reads[0],hints[0]);
   const qtys=extra?[...new Set([...qtyBase,...directQty,...((u==='кг'||u==='л')&&hints[0]?reads[0].flatMap(x=>raws(x,'qty')):[])])]:qtyBase;
   const prices=[...new Set(reads[1].flatMap(x=>raws(x,'price')))];
   const cap=expectedOptions.length?Math.max(...expectedOptions):50000000;
   const directAmounts=reads[2].map(plainNum).filter(v=>v>0);
   const amountBase=preciseValues(reads[2],hints[2]);
   const sums=(extra?[...new Set([...amountBase,...directAmounts,...reads[2].flatMap(x=>raws(x,'sum'))])]:amountBase).filter(v=>v<=cap&&cents(v)/100===v);
   const support=(col,v)=>reads[col].filter(x=>plainNum(x)===v).length;
   const digitSupport=v=>{
    // A complete amount with a lost decimal mark is still pixel evidence.
    // Rank it below an exact literal read; row arithmetic and footer still apply.
    if(Number.isInteger(v))return 0;
    const digits=v.toFixed(2).replace(/0+$/u,'').replace('.','');
    return Math.min(4,reads[2].filter(x=>clean(x).replace(/\s/gu,'')===digits).length);
   };
   const seen=new Map();
   for(const q of qtys)for(const price of prices)for(const amount of sums){
    if(q>100000||price>10000000||amount>50000000||Math.abs(cents(q*price)-cents(amount))>Math.max(1,Math.ceil(q*.5)+1))continue;
    const candidate={q,s:amount,price,score:4*support(0,q)+3*support(1,price)+3*support(2,amount)+4*digitSupport(amount)+
     (cents(q*price)===cents(amount)&&support(0,q)>0?14:0)};
    seen.set(q+'|'+price+'|'+amount,candidate);
   }
   // Recover a clipped trailing cent only if both quantity and price were read
   // directly and agree with the independent document total.
   if(footerVisible)for(const q of qtys)for(const price of prices){
    if(!support(1,price)||!support(0,q)&&!hints[0])continue;
    const predicted=cents(q*price)/100,key=q+'|'+price+'|'+predicted;
    if(predicted>0&&predicted<=cap&&!seen.has(key)&&reads[2].some(t=>nearbyPrintedSum(predicted,t)))
     seen.set(key,{q,s:predicted,price,calculated:true,score:4*support(0,q)+3*support(1,price)+13});
   }
   // Keep an independently repeated quantity and line cost when only the
   // printed unit price is unreadable. Never fill that printed price from OCR.
   if(extra&&footerVisible&&directQty.length>=3){
    const byVotes=[...new Set(directQty)].sort((a,b)=>support(0,b)-support(0,a)),q=byVotes[0];
    if(support(0,q)>=3&&support(0,q)>=support(0,byVotes[1])+2){
     for(const amount of new Set(directAmounts)){
      if(amount>cap||support(2,amount)<2||!prices.some(p=>p*q>=amount*.5&&p*q<=amount*2))continue;
      if([...seen.values()].some(r=>r.q===q&&r.s===amount))continue;
      seen.set(q+'||'+amount,{q,s:amount,price:null,calculated:true,score:4*support(0,q)+3*support(2,amount)-12});
     }
    }
   }
   const exact=[...seen.values()].sort((a,b)=>b.score-a.score), best=exact[0];
   const row={name,qty:String(best?.q??''),unit:u,sum:money(best?.s),printedPrice:money(best?.price),pack:'',review:true,unitNeedsReview:!u};
   return {row,exact,hasDirect:exact.some(x=>!x.calculated)};
  }
  function reconcile(options){
   let jobs=0,solution=null,tied=false;
   const min=[0],max=[0];
   for(const a of [...options].reverse()){
    if(!a.exact.length)return null;
    const values=a.exact.map(c=>cents(c.s));min.unshift(min[0]+Math.min(...values));max.unshift(max[0]+Math.max(...values));
   }
   const walk=(expected,i,total,score,choices)=>{
    if(++jobs>35000||total+min[i]>expected||total+max[i]<expected)return;
    if(i===options.length){
     if(total===expected){
      if(!solution||score>solution.score){solution={expected,choices,score};tied=false;}
      else if(score===solution.score)tied=true;
     }
     return;
    }
    for(const o of options[i].exact)walk(expected,i+1,total+cents(o.s),score+o.score,[...choices,o]);
   };
   for(const x of expectedOptions)walk(cents(x),0,0,Math.min(3,votes(x)),[]);
   if(tied||jobs>35000||!solution)return null;
   // A shifted point can leave the product identical. If the OCR still has
   // competing weights on the same amount, require strong independent evidence.
   const ambiguous=solution.choices.some((best,i)=>options[i].exact.some(x=>x.s===best.s&&
    (x.q>5*best.q||best.q>5*x.q)&&best.score-x.score<7));
   return ambiguous?null:solution;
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
  const reviewedCells=new Set();
  const scaleRisk=(q,price)=>!Number.isInteger(q)||!Number.isInteger(price)||q>=1000;
  const completeDirect=(sol,list)=>sol&&sol.choices.every((x,i)=>!x.calculated&&
   (!scaleRisk(x.q,x.price)||reviewedCells.has(i)))&&list.every(r=>r.row.unit&&r.row.name);
  let options=[],solution=null,primaryReads=new Set();
  const primary=async indices=>{
   for(const [k,i] of indices.entries()){
    if(!current())return;
    update('Уточняю цифры: '+(k+1)+' из '+indices.length+'…');
    const {bounds,top,bottom,reads}=sourceRows[i];
    for(const [j,[l,r]] of bounds.entries())reads[j].unshift(await readField(l,top,r,bottom));
    primaryReads.add(i);
   }
   options=sourceRows.map(r=>candidates(r));solution=reconcile(options);
  };
  if(sourceRows.length>=4&&sourceRows.length<=50){
   update('Сверяю количество, цену и сумму…');
   for(let col=0;col<3;col++){
    if(!current())return null;
    const values=await quickColumn(col);
    for(const [i,value] of values.entries())sourceRows[i].reads[col]=[value];
   }
   options=sourceRows.map(r=>candidates(r));solution=reconcile(options);
  }
  if(!completeDirect(solution,options)&&options.length){
   // Isolate missed fields and rows with fractional weight before a full reread.
   const unusual=options.flatMap((x,i)=>{
    const q=plainNum(sourceRows[i].reads[0][0]);
    return !x.hasDirect||scaleRisk(q,plainNum(sourceRows[i].reads[1][0]))?[i]:[];
   });
   if(unusual.length&&unusual.length<sourceRows.length)await primary(unusual);
  }
  if(!completeDirect(solution,options)){
   await primary(sourceRows.flatMap((_,i)=>primaryReads.has(i)?[]:[i]));
  }
  if(!completeDirect(solution,options)){
   const readAgain=async(indices)=>{
    for(const [k,i] of indices.entries()){
     if(!current())return;
     update('Перепроверяю цифры: '+(k+1)+' из '+indices.length+'…');
     const {bounds,top,bottom,reads,textColumns}=sourceRows[i];
     for(const [j,[l,r]] of bounds.entries()){
      reads[j].push(await readField(l,top-1,r,bottom+1,8,numeric,3.8));
      // Read a separate wider and taller crop: dot and final cent can touch borders.
      reads[j].push(await readField(l-(j===2?.075:.025)*g,top-2,r+(j===2?.070:.015)*g,bottom+2,13,numeric,5.2),textColumns[j]);
     }
     reviewedCells.add(i);
     options[i]=candidates(sourceRows[i]);
    }
    solution=reconcile(options);
   };
   const focus=sourceRows.flatMap((e,i)=>!options[i].hasDirect||e.reads[0].some(v=>scaleRisk(plainNum(v),plainNum(e.reads[1][0])))?[i]:[]);
   await readAgain(focus);
   if(!solution||!completeDirect(solution,options)&&solution.choices.some((x,i)=>x.calculated&&!reviewedCells.has(i))){
    await readAgain(sourceRows.flatMap((_,i)=>reviewedCells.has(i)?[]:[i]));
   }
  }
  if(!current())return null;
  if(!solution&&footerVisible&&current()){
   update('Перечитываю цифры отдельно от подписей столбцов…');
   for(const [i,entry] of sourceRows.entries()){
    if(!current())return null;
    const {bounds,top,bottom,reads}=entry;
    const tight=[qx+.067*g,px+.075*g,sx+.163*j];
    for(const [col,[l,r]] of bounds.entries()){
     const end=Math.min(r,tight[col]);
     reads[col].push((await read(ink(l,top-1,end,bottom+1,4,187),7,numeric)).text);
     if(!current())return null;
     reads[col].push((await read(ink(l,top-1,end+w*.005,bottom+2,5,207),13,numeric)).text);
    }
    options[i]=candidates(entry);
   }
   solution=reconcile(options);
  }
  if(!solution||solution.choices.some(x=>x.price&&cents(x.q*x.price)!==cents(x.s))){
   const expanded=sourceRows.map(r=>candidates(r,true)),resolved=reconcile(expanded);
   if(resolved&&(!solution||resolved.score>solution.score)){solution=resolved;options=expanded;}
  }
  const rows=options.map(o=>o.row);
  if(!solution){
   const expected=expectedOptions.length===1&&fullTotals.length?money(expectedOptions[0]):'';
   return {...fail('Цифры не удалось сверить. Сверьте выделенные позиции и укажите итог по фото.',rows,expected),warehouseProof:'',manualTotal:footerVisible,
    rows:rows.map((r,i)=>{
     const c=options[i],best=c.exact[0];
     const wider=candidates(sourceRows[i],true);
     const conflicting=best&&wider.exact.some(x=>
      (x.s===best.s&&(x.q>5*best.q||best.q>5*x.q))||
      (x.q===best.q&&(x.s>5*best.s||best.s>5*x.s)));
     const suspect=!c.hasDirect||conflicting||!best||best.q>=1000&&!sourceRows[i].hints[0];
     if(suspect)return {...r,qty:'',sum:'',printedPrice:'',scanIssue:'Сверьте количество, цену и сумму с фото.'};
     return r.unit?r:{...r,scanIssue:'Уточните единицу измерения по фото.'};
    })};

  }
  solution.choices.forEach(({q,s,price,calculated},i)=>{
   const printedCents=cents(s),productCents=price?cents(q*price):null;
   // Two lines can offset cent errors while the document still balances.
   // Keep such rows out of bulk confirmation if the amount could be the
   // exact product and the OCR saw both where the last digits are clipped.
   const exactReads=sourceRows[i].reads[2].filter(raw=>/[.,]\d{2}$/u.test(clean(raw))&&plainNum(raw)===s).length;
   const possible=w>h*1.08&&!Number.isInteger(s)&&exactReads<2&&price&&productCents!==printedCents&&Math.abs(productCents-printedCents)<=6&&
    sourceRows[i].reads[2].some(raw=>nearbyPrintedSum(productCents/100,raw));
   Object.assign(rows[i],{qty:String(q),sum:money(s),printedPrice:money(price),mismatch:calculated===true,
    ...(possible?{scanIssue:'Сверьте копейки по этой строке: общий итог может скрыть встречные расхождения.'}:{})});
  });
  return {...meta,rows,expected:money(solution.expected/100),warehouseProof:money(solution.expected/100),incomplete:false,notice:'Данные взяты со скрина складской накладной.'};
 }finally{img.close();}
}
