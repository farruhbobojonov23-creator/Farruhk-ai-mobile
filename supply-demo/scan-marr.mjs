// OCR for the dated MARR "Реализация" goods table. Everything runs on the device.
const norm=s=>String(s??'').trim().replace(/\s+/gu,' ');
const vendor=/[«"„']?м[аa]р[рp]\s*р[оу]сси[яи]|\bwms\s*new\b.{0,18}м[аa]р[рp]/iu;
const nd='0123456789., ';
const good=v=>Number.isFinite(v)&&v>0;
const near=(a,b)=>Math.abs(a-b)<.01;
function amount(text){
 const s=norm(text).replace(/\s/gu,'');
 // Monetary fields must include cents; don't mistake a cropped quantity for money.
 return /^\d{1,9}[,.]\d{2}$/u.test(s)?Math.round(+s.replace(',','.')*100):NaN;
}
function integer(text){
 const s=norm(text).replace(/\s/gu,'');return /^\d{1,5}$/u.test(s)?Number(s):NaN;
}
function header(text){
 const s=norm(text);
 const m=s.match(/(\d{2})\s*[PР][RРP]{1,2}\s*(\d{5,9})(?=\b)/iu);
 const d=m? s.slice(m.index+m[0].length).match(/(\d{2})[.,/](\d{2})[.,/](20\d{2})/u):null;
 const v=d?[d[3],d[2],d[1]].join('-'):'';
 const dt=v?new Date(v+'T00:00:00Z'):null;
 return {num:m?m[1]+'PRR'+m[2]:'',date:dt&&Number.isFinite(+dt)&&dt.toISOString().slice(0,10)===v?v:''};
}
function makeCanvas(w,h){
 const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);
 return c;
}
function geometry(image,w,h){
 const a=(x,y)=>(y<0||y>=h||x<0||x>=w)?255:image[(y*w+x)*4];
 const sc=h/2048;
 const xs=Array.from({length:120},(_,i)=>Math.round(w*(.08+.86*i/119)));
 const best=[];
 for(let k=-34;k<=34;k++){
  const slope=k*.0025;const dy=xs.map(x=>Math.round((x-w/2)*slope));
  const border=Math.max(2,Math.round(4*sc));
  for(let y=Math.floor(h*.235);y<Math.floor(h*.99);y++){
   let count=0;for(let i=0;i<xs.length;i++){
    const x=xs[i],z=y+dy[i],p=a(x,z);
    if(p<194&&Math.max(a(x,z-border),a(x,z+border))-p>24)count++;
   }
   if(count>=73&&(!best[y]||count>best[y].n))best[y]={y,slope,n:count};
  }
 }
 const lines=[];
 for(const p of best.filter(Boolean).sort((a,b)=>b.n-a.n)){
  if(!lines.some(q=>Math.abs(p.y-q.y)<9*sc))lines.push(p);
 }
 lines.sort((a,b)=>a.y-b.y);
 const first=lines.findIndex((p,i)=>i>=2&&p.y/h>.26&&p.y/h<.44&&(p.y-lines[i-1].y)/sc>=16&&
   (p.y-lines[i-1].y)/sc<=38&&(lines[i-1].y-lines[i-2].y)/sc>=29&&(lines[i-1].y-lines[i-2].y)/sc<=88);
 if(first<0)return null;
 const pairs=lines.slice(first).slice(0,43);
 // Find straight separators using samples that pass through the interior of a single goods row.
 const edge=(r1,r2,lo,hi,expected)=>{
  let peak=-Infinity,which=NaN;
  for(let x=Math.max(4,Math.round(lo*w));x<=Math.min(w-5,Math.round(hi*w));x++){
   let strength=0;
   for(let j=0;j<20;j++){
    const f=.14+j*.72/19,l=r1.y+(r2.y-r1.y)*f,tilt=(1-f)*r1.slope+f*r2.slope;
    const yy=Math.round(l+(x-w/2)*tilt),p=a(x,yy);
    if(p<205&&Math.max(a(x-3,yy),a(x+3,yy))-p>12)strength++;
   }
   const score=strength-Math.abs(x/w-expected)*29;
   if(strength>=9&&score>peak){peak=score;which=x;}
  }
  return which;
 };
 const rows=[];let footer;
 for(let i=1;i<pairs.length;i++){
  const from=pairs[i-1],to=pairs[i],dy=(to.y-from.y)/sc;
  if(dy>43&&dy<205){
   const l=edge(from,to,.012,.16,.055),r=edge(from,to,.87,.997,.96);
   if(!Number.isFinite(l)||!Number.isFinite(r)||r-l<w*.69)return null;
   const guesses=[.164,.421,.485,.565,.651,.748,.835];
   const xs=guesses.map(f=>{
    const predict=(l+f*(r-l))/w;
    const xx=edge(from,to,predict-.015,predict+.015,predict);
    return Number.isFinite(xx)?xx:predict*w;
   });
   rows.push({from,to,l,r,xs});continue;
  }
  if(dy>=15&&dy<=41&&i>=pairs.length-2&&rows.length>=1)footer={from,to};
  if(dy>207)return null;
 }
 if(!rows.length||!footer)return null;
 return {rows,footer,sc};
}
function isolateDigits(canvas,scale){
 const x=canvas.getContext('2d',{willReadFrequently:true}),w=canvas.width,h=canvas.height;
 const raw=x.getImageData(0,0,w,h);
 const pixels=new Uint8Array(w*h);
 for(let i=0;i<pixels.length;i++)pixels[i]=Math.round(.24*raw.data[4*i]+.57*raw.data[4*i+1]+.19*raw.data[4*i+2]);
 const isum=new Uint32Array((w+1)*(h+1)),st=w+1;
 for(let y=0;y<h;y++){
  let sum=0;for(let x=0;x<w;x++){sum+=pixels[y*w+x];isum[(y+1)*st+x+1]=isum[y*st+x+1]+sum;}
 }
 const radius=Math.max(9,Math.round(19*scale)),mask=new Uint8Array(w*h),labels=new Int32Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const l=Math.max(0,x-radius),r=Math.min(w,x+radius+1),t=Math.max(0,y-radius),b=Math.min(h,y+radius+1);
  const m=(isum[b*st+r]-isum[t*st+r]-isum[b*st+l]+isum[t*st+l])/((b-t)*(r-l));
  if(m-pixels[y*w+x]>18&&pixels[y*w+x]<206)mask[y*w+x]=1;
 }
 const pieces=[],stack=new Int32Array(w*h);
 for(let idx=0;idx<mask.length;idx++){
  if(!mask[idx]||labels[idx])continue;
  const id=pieces.length+1;let n=1,hits=0;stack[0]=idx;labels[idx]=id;
  let left=w,right=0,top=h,bottom=0;
  while(n){
   const p=stack[--n],yy=Math.floor(p/w),xx=p%w;
   left=Math.min(left,xx);right=Math.max(right,xx);top=Math.min(top,yy);bottom=Math.max(bottom,yy);hits++;
   for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++){
    if(xx+u<0||xx+u>=w||yy+v<0||yy+v>=h)continue;
    const q=p+v*w+u;if(mask[q]&&!labels[q]){labels[q]=id;stack[n++]=q;}
   }
  }
  pieces.push({id,left,right,top,bottom,h:bottom-top+1,w:right-left+1,hits});
 }
 const opts=pieces.filter(p=>p.h>=17*scale&&p.h<=68*scale&&p.w>=5*scale&&p.w<=64*scale&&p.w/p.h>.15&&p.hits>55*scale*scale);
 if(!opts.length)return null;
 const group=p=>opts.filter(q=>Math.abs(q.top-p.top)<=13*scale);
 const picked=opts.reduce((a,b)=>group(a).length>=group(b).length?a:b),core=group(picked);
 const l=Math.min(...core.map(p=>p.left)),r=Math.max(...core.map(p=>p.right));
 const t=Math.min(...core.map(p=>p.top)),b=Math.max(...core.map(p=>p.bottom));
 const chosen=new Set(pieces.filter(p=>p.left>=l-3*scale&&p.right<=r+3*scale&&p.top>=t-6*scale&&p.bottom<=b+14*scale&&p.h<=70*scale&&p.w<=65*scale).map(p=>p.id));
 const out=makeCanvas(r-l+37,b-t+43);
 const g=out.getContext('2d'),outPixels=g.createImageData(out.width,out.height);outPixels.data.fill(255);
 for(let y=Math.max(0,t-5);y<=Math.min(h-1,b+12);y++)for(let xx=Math.max(0,l-3);xx<=Math.min(w-1,r+3);xx++){
  if(!chosen.has(labels[y*w+xx]))continue;const q=((y-t+17)*out.width+xx-l+17)*4;
  outPixels.data[q]=outPixels.data[q+1]=outPixels.data[q+2]=0;
 }
 g.putImageData(outPixels,0,0);return out;
}
function normName(text){
 const t=norm(text).replace(/^[\s|(]*\)?\s*\([^)]{4,80}\)\s*/u,'')
  .replace(/\|/gu,' ').replace(/(\d)\s+(?:kr|кr|kг)(?=$|[\s,.;])/giu,'$1 кг')
  .replace(/([\p{L}\d])\s+[!*]+$/u,'$1').replace(/\s+/gu,' ').trim();
 return /[\p{L}]{3}/u.test(t)?t:'';
}
export async function scanMarr(worker,file,mainText='',current=()=>true){
 const img=await createImageBitmap(file);
 try{
  if(img.width>img.height)return null;
  const ratio=Math.min(1,2100/img.height),w=Math.round(img.width*ratio),h=Math.round(img.height*ratio),sc=h/2048;
  const canvas=makeCanvas(w,h),g=canvas.getContext('2d',{willReadFrequently:true});
  g.filter='grayscale(1)';g.drawImage(img,0,0,w,h);
  const map=geometry(g.getImageData(0,0,w,h).data,w,h);
  if(!map)return null;
  const crop=(l,r,from,to,zoom=2.8)=>{
   const c=makeCanvas((r-l)*zoom+32,(to.y-from.y)*zoom+32),u=c.getContext('2d',{willReadFrequently:true});
   u.fillStyle='#fff';u.fillRect(0,0,c.width,c.height);u.beginPath();u.rect(16,16,c.width-32,c.height-32);u.clip();
   const tilt=(from.slope+to.slope)/2;
   u.setTransform(zoom,-zoom*tilt,0,zoom,16-l*zoom,16-from.y*zoom+w*zoom*tilt/2);
   u.drawImage(img,0,0,w,h);return c;
  };
  const recognize=async(c,mode,only='')=>{
   if(!current())throw new Error('cancelled');
   await worker.setParameters({tessedit_pageseg_mode:mode,tessedit_char_whitelist:only});
   return (await worker.recognize(c)).data;
  };
  const read=async(...args)=>(await recognize(...args)).text;
  const headerCrop=crop(.53*w,.975*w,{y:.034*h,slope:-.06},{y:.108*h,slope:-.06},2.4);
  const headText=await read(headerCrop,6), p=header(headText),q=header(mainText);
  const head={num:p.num||q.num,date:p.date||q.date||''};
  if(!head.num||!head.date)return null;
  // Verify the supplier marker separately; headers from other suppliers need not use these columns.
  if(!vendor.test(norm(mainText))){
   const m=await read(crop(.24*w,.66*w,{y:.125*h,slope:-.05},{y:.182*h,slope:-.05},2.2),6);
   if(!vendor.test(norm(m)))return null;
  }
  const base={...head,vendor:'МАРР РУССИЯ',expected:'',rows:[]};
  const last=map.rows.at(-1),f=map.footer;
  const footCrop=crop(last.xs[6]+1.5*sc,last.r-4*sc,{...f.from,y:f.from.y+1*sc},{...f.to,y:f.to.y-2*sc},3);
  const footAmount=amount(await read(isolateDigits(footCrop,sc)||footCrop,7,nd));
  if(!good(footAmount))return base;
  const label=await read(crop(last.l+.462*(last.r-last.l),last.xs[3]-8*sc,{...f.from,y:f.from.y+2*sc},{...f.to,y:f.to.y-2*sc},3),7);
  const footerLabel=/(?:и|n|u|v)то[гr][оo]|итого/iu.test(norm(label));
  const footerQuantity=crop(last.xs[3]+1*sc,last.xs[4]-4*sc,{...f.from,y:f.from.y+1*sc},{...f.to,y:f.to.y-2*sc},3);
  const footQty=integer(await read(isolateDigits(footerQuantity,sc)||footerQuantity,7,nd));
  if(!footerLabel&&!good(footQty))return base;
  const rows=[],allChoices=[];
  for(const cell of map.rows){
   const [n0,n1,u1,q0,q1,p0,p1]=cell.xs;
   const from={...cell.from,y:cell.from.y+4.5*sc},to={...cell.to,y:cell.to.y-4.5*sc};
   const readDigit=async(l,r)=>{
    const c=crop(l,r,from,to,3),trim=isolateDigits(c,sc);
    return read(trim||c,7,nd);
   };
   const nameRead=await recognize(crop(n0+2.5*sc,n1-2.4*sc,from,to,2.6),6);
   const name=normName(nameRead.text);
   const nameClear=Boolean(name)&&nameRead.confidence>=91&&!/[|*!]|\b(?:[a-z]{1,2})\s+\d|\d\s+\d$/iu.test(name);
   const uc=crop(u1-66*sc,u1+3.0*sc,from,to,3);
   const rawUnit=norm(await read(isolateDigits(uc,sc)||uc,7,'кгКГупакУПАКштШТлЛупwtynaKkWTYM'));
   const unit=/упак|уп[аa]|yn[аa]|уп\b/iu.test(rawUnit)?'уп':/[шщ][тr]|\bw[tт]\b/iu.test(rawUnit)?'шт':/кг/iu.test(rawUnit)?'кг':/^(?:л|l)$/iu.test(rawUnit)?'л':'';
   const n=integer(await readDigit(q1-44*sc,q1+3*sc));
   const price=amount(await readDigit(p0+2.5*sc,p1+3.5*sc));
   const total=amount(await readDigit(p1+1.5*sc,cell.r+7.0*sc));
   let opts=[];
   if(good(total))opts.push({cents:total,qty:good(n)&&(!good(price)||near(price*n,total))?n:
     good(price)&&Number.isInteger(total/price)&&total/price>=1?total/price:NaN,derived:!(good(n)&&(!good(price)||near(price*n,total)))});
   if(good(n)&&good(price)&&n*price!==total)opts.push({cents:n*price,qty:n,derived:true});
   if(!opts.length)return base;
   allChoices.push(opts);
   rows.push({name,qty:'',unit,sum:'',pack:'',review:true,nameNeedsReview:!nameClear,unitNeedsReview:!unit,numberConfirmed:good(n)&&good(price)&&total===n*price});
  }
  let match=null,ambiguous=false;
  const walk=(i,cents,qty,hasQty,path)=>{
   if(ambiguous||cents>footAmount)return;
   if(i===allChoices.length){
    if(cents===footAmount&&(!good(footQty)||!hasQty||qty===footQty)){
     if(match)ambiguous=true;else match=path;
    }
    return;
   }
   for(const x of allChoices[i])walk(i+1,cents+x.cents,qty+(good(x.qty)?x.qty:0),hasQty&&good(x.qty),[...path,x]);
  };
  if(allChoices.filter(v=>v.length>1).length>12)return base;
  walk(0,0,0,true,[]);
  if(!match||ambiguous)return base;
  rows.forEach((r,i)=>{
   const n=match[i].qty;r.qty=good(n)?String(n):'';
   r.sum=(match[i].cents/100).toFixed(2);r.qtyDerived=good(n)&&match[i].derived;
   r.verified=Boolean(r.name&&r.unit&&!r.nameNeedsReview&&r.numberConfirmed&&!r.qtyDerived);delete r.numberConfirmed;
  });
  return {...base,expected:(footAmount/100).toFixed(2),rows};
 }finally{img.close();await worker.setParameters({tessedit_pageseg_mode:11,tessedit_char_whitelist:''}).catch(()=>{});}
}
