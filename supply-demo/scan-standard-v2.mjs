// OCR for the classic UPD grid. Monetary checks use printed values in kopecks.
import {standardSeller} from './scan-virgo.mjs';
const months='января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ');
const digits='0123456789., ';
const profile={
 'ВИРГО': [.138,.327,.372,.394,.433,.481,.547,.617,.648,.701,.759,.831],
 'ВЕСТА': [.141,.320,.360,.381,.421,.462,.525,.590,.622,.670,.725,.793]
};
const asDate=s=>{
 const found=String(s).match(/(?:^|[^\d])(\d{3,10})\s*[^\d\n]{0,8}(\d{1,2})\s+([а-яё]+)\s+(20\d\d)(?:\D|$)/iu);
 if(!found)return null;
 const m=months.indexOf(found[3].toLowerCase())+1;
 const date=[found[4],String(m).padStart(2,'0'),found[2].padStart(2,'0')].join('-');
 return m>0&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date?{num:found[1],date}:null;
};
const label=s=>/к\W{0,3}оплате|всего\s*к/iu.test(s);
const unitOf=s=>/\b166\b|кг|kr/iu.test(s)?'кг':/\b796\b|шт|ш[тг]/iu.test(s)?'шт':/\b(?:778|990)\b|упак|меш/iu.test(s)?'уп':/\b112\b|^л$/iu.test(s.trim())?'л':'';
function parsed(s,decimals){
 // Printed cells on these forms use fixed precision. A failed or ambiguous OCR read never becomes a zero.
 const out=[];
 for(const line of String(s).split(/\n/gu)){
  const x=line.trim().replace(/[.,]+$/gu,'');
  if(!/^\d[\d .,]{0,23}$/u.test(x))continue;
  const last=x.match(new RegExp('[.,](\\d{'+decimals+'})$','u'));
  const all=x.replace(/\D/gu,'');
  if(all.length<=decimals||all.length>10)continue;
  if(last)out.push(+all);
  else if(!/[.,]/u.test(x))out.push(+all);
 }
 return [...new Set(out)].filter(x=>x>0);
}
function horizontal(gray,w,h){
 const data=gray.getImageData(0,0,w,h).data,u=h/2048;
 const at=(x,y)=>data[(y*w+x)*4];
 const xp=Array.from({length:112},(_,i)=>Math.round(w*(.085+.795*i/111))),p=[];
 for(let j=-15;j<=15;j++){
  const a=j*.0025,dx=xp.map(x=>Math.round((x-w/2)*a));
  for(let y=Math.floor(h*.18);y<h*.58;y++){
   let hits=0;
   for(let n=0;n<xp.length;n++){const x=xp[n],yy=y+dx[n],v=at(x,yy);if(v<188&&Math.max(at(x,yy-4),at(x,yy+4))-v>25)hits++;}
   if(hits>=68)p.push({y,a,hits});
  }
 }
 const peaks=[];
 for(const t of p.sort((a,b)=>b.hits-a.hits))if(!peaks.some(x=>Math.abs(x.y-t.y)<6*u))peaks.push(t);
 peaks.sort((a,b)=>a.y-b.y);
 const i=peaks.findIndex((q,i)=>i>1&&q.y/h>.214&&q.y/h<.355&&(q.y-peaks[i-1].y)/u>=10&&(q.y-peaks[i-1].y)/u<=25&&(q.y-peaks[i-2].y)/u>=77&&Math.abs(q.a-peaks[i-1].a)<.015);
 return i<0?null:{lines:peaks.slice(i).filter((q,j,a)=>j===0||(q.y-a[j-1].y)/u>=13),u,at};
}
function columns(geometry,w,standard){
 const {u,at,lines}=geometry,y=lines[0].y, sl=lines[0].a;
 // Snap each nominal edge to a long vertical grid line rather than transplanting fixed pixel crops.
 const out=[];
 for(let i=0;i<standard.length;i++){
  const n=standard[i]*w,range=w*.014;
  let best=null;
  for(let x=Math.round(n-range);x<=n+range;x++)for(let j=-5;j<=5;j++){
   const k=j*.009;let count=0;
   for(let z=-92*u;z<74*u;z+=2*u){
    const xx=Math.round(x+k*z),yy=Math.round(y+z+sl*(xx-w/2)),v=at(xx,yy);
    if(v<174&&Math.max(at(xx-4,yy),at(xx+4,yy))-v>25)count++;
   }
   const score=count-Math.abs(x-n)*.24-Math.abs(j)*.1;
   if(!best||score>best.score)best={x,k,score,count};
  }
  out.push(best?.count>=41?best:{x:n,k:0});
 }
 if(out.some((b,i)=>i&&b.x-out[i-1].x<13*u))return standard.map(x=>({x:x*w,k:0}));
 return out;
}
const formatAmount=c=>(c/100).toFixed(2);
const distinct=a=>[...new Set(a)];
function resolveAmounts(lines,total){
 let options=new Map([[0,{count:1,chosen:[]}]]);
 for(const line of lines){
  const next=new Map();
  for(const [sub,route] of options)for(const value of line.values){
   if(sub+value>total)continue;
   const old=next.get(sub+value);
   if(!old)next.set(sub+value,{count:route.count,chosen:[...route.chosen,value]});
   else old.count+=route.count;
  }
  if(next.size>4096)return null;
  options=next;
 }
 const got=options.get(total);
 return got?.count===1?got.chosen:null;
}
export async function scanStandardV2(worker,file,mainText='',current=()=>true){
 const img=await createImageBitmap(file);
 try{
  const w=Math.min(img.width,1600),h=Math.round(img.height*w/img.width),u=h/2048;
  if(w<650||w>=h||h/w>2.3)return null;
  const page=document.createElement('canvas');page.width=w;page.height=h;
  const g=page.getContext('2d',{willReadFrequently:true});g.filter='grayscale(1)';g.drawImage(img,0,0,w,h);
  const grid=horizontal(g,w,h);if(!grid||grid.lines.length<3)return null;
  const {lines}=grid;
  const read=async(l,r,t,b,a,flags={})=>{
   if(!current())throw Error('cancelled');
   const k=flags.k??4, pad=24,dx=Math.max(8,r-l),dy=Math.max(8,b-t);
   const c=document.createElement('canvas');c.width=Math.ceil(dx*k)+2*pad;c.height=Math.ceil(dy*k)+2*pad;
   const ctx=c.getContext('2d',{willReadFrequently:true});
   ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
   ctx.beginPath();ctx.rect(pad,pad,dx*k,dy*k);ctx.clip();
   ctx.setTransform(k,-k*a,0,k,pad-l*k,pad-t*k+k*a*w/2);ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,w,h);
   const px=ctx.getImageData(0,0,c.width,c.height),q=px.data,ww=c.width,hh=c.height;
   for(let y=pad;y<hh-pad;y++)for(let x=pad;x<ww-pad;x++){
    const i=(y*ww+x)*4,R=q[i],G=q[i+1],B=q[i+2];
    const gray=flags.num ? Math.min(255,R+Math.max(0,B-R-(flags.alt?3:7))*(flags.alt?10:6)):.26*R+.62*G+.12*B;
    const v=flags.num ? Math.min(255,Math.max(0,(gray-(flags.alt?88:70))*(flags.alt?2.28:2))):Math.min(255,Math.max(0,1.45*gray-40));
    q[i]=q[i+1]=q[i+2]=v;
   }
   if(flags.num&&flags.alt){
    for(let y=pad;y<hh-pad;y++){
     let n=0;for(let x=pad;x<ww-pad;x++)n+=q[(y*ww+x)*4]<140;
     if(n>(ww-2*pad)*.56)for(let x=pad;x<ww-pad;x++){const i=(y*ww+x)*4;q[i]=q[i+1]=q[i+2]=255;}
    }
    for(let x=pad;x<ww-pad;x++){
     let n=0;for(let y=pad;y<hh-pad;y++)n+=q[(y*ww+x)*4]<140;
     if(n>(hh-2*pad)*.68)for(let y=pad;y<hh-pad;y++){const i=(y*ww+x)*4;q[i]=q[i+1]=q[i+2]=255;}
    }
   }
   ctx.putImageData(px,0,0);
   await worker.setParameters({tessedit_pageseg_mode:flags.psm??7,tessedit_char_whitelist:flags.num?digits:'',preserve_interword_spaces:'0'});
   return (await worker.recognize(c)).data.text.trim();
  };
  const slope=lines[0].a;
  const vendor=standardSeller(await read(w*.247,w*.60,h*.057,h*.132,slope,{psm:6,k:3}))||standardSeller(mainText);
  if(!profile[vendor])return null;
  const narrow=await read(w*.232,w*.466,h*.031,h*.080,slope,{psm:6,k:4});
  const wide=await read(w*.228,w*.485,h*.030,h*.095,slope,{psm:6,k:3});
  const header=asDate(narrow)||asDate(wide)||asDate(mainText);
  const base={vendor,num:header?.num||'',date:header?.date||'',expected:'',rows:[],ttn:false};
  const col=columns(grid,w,profile[vendor]),rows=[];
  const yref=lines[0].y;
  for(let i=0;i+1<Math.min(25,lines.length);i++){
   const a=lines[i],b=lines[i+1],height=(b.y-a.y)/u,tilt=(a.a+b.a)/2;
   if(height>105)return base;
   const x=(j)=>col[j].x+col[j].k*(a.y-yref);
   const cropped=(l,r,flags={})=>read(x(l)+(flags.left??(flags.num?4:1))*u,x(r)-(flags.right??(flags.num?4:2))*u,
    a.y+(flags.start??1)*u,Math.min(b.y-1.8*u,a.y+(flags.end??23)*u),tilt,flags);
   let name=(await cropped(0,1,{psm:6,end:height,k:3})).replace(/[|_]+/gu,' ').replace(/\s+/gu,' ').trim().replace(/^\d+\s+(?=[а-яё])/iu,'');
   name=name.replace(/(?:yn|yп)\//giu,'уп/').replace(/(уп\s*\/\s*\d+(?:[.,]\d+)?)n(?=\W|$)/giu,'$1 л');
   // The footer has its own amount and no line-item quantity. Never save a subtotal as a product.
   const footer=height<35&&rows.length?await read(w*.105,w*.273,a.y+1*u,b.y-1*u,tilt,{psm:7,k:3}):'';
   let gross=parsed(await cropped(10,11,{num:true}),2);
   if(!gross.length||label(footer))gross=distinct([...gross,...parsed(await cropped(10,11,{num:true,alt:true,psm:8}),2)]);
   if(rows.length&&(label(footer)||label(name)||height<29&&!/[а-яё]{3}/iu.test(name))){
    const matched=gross.map(x=>({x,selected:resolveAmounts(rows,x)})).filter(r=>r.selected);
    if(matched.length===1){
     const {x,selected}=matched[0];
     return {...base,expected:formatAmount(x),rows:rows.map(({name,unit,quantity},j)=>{
      const {qty,derived}=quantity(selected[j]);
      return {name,qty,unit,sum:formatAmount(selected[j]),pack:'',review:true,qtyDerived:derived,unitNeedsReview:!unit};
     })};
    }
    return {...base,notice:'Суммы строк не совпали с итогом УПД. Проверьте цифры перед сохранением.'};
   }
   if(!/[а-яё]{3}/iu.test(name))return base;
   const price=parsed(await cropped(5,6,{num:true}),2),nets=parsed(await cropped(6,7,{num:true}),2),vats=parsed(await cropped(9,10,{num:true}),2);
   const q=parsed(await cropped(4,5,{num:true}),3);
   let unit=unitOf(await cropped(2,4,{psm:7,end:21,k:4}));
   if(!unit)unit=unitOf(await cropped(2,3,{psm:7,end:20,k:4,num:true,right:1}));
   if(!unit)unit=unitOf(await cropped(3,4,{psm:7,end:21,k:4}));
   if(!unit&&/(?:^|\s)(?:меш|упак)[.\/ ]/iu.test(name))unit='уп';
   const plausible=(n,v)=>v>0&&v/n<.27&&n+v>0;
   const pairGross=()=>nets.flatMap(n=>vats.filter(v=>plausible(n,v)).map(v=>n+v));
   if(!gross.some(g=>pairGross().includes(g))||!price.length){
    gross=distinct([...gross,...parsed(await cropped(10,11,{num:true,alt:true,psm:8}),2)]);
    price.push(...parsed(await cropped(5,6,{num:true,alt:true,psm:7,start:2,end:21}),2));
    nets.push(...parsed(await cropped(6,7,{num:true,alt:true,psm:7,start:2,end:21}),2));
    vats.push(...parsed(await cropped(9,10,{num:true,alt:true,psm:7,start:2,end:21}),2));
   }
   let values=distinct([...gross,...pairGross()]).filter(v=>v>0);
   if(!values.length)return base;
   const quantity=(selected)=>{
    const coherent=distinct([...nets,...vats.map(v=>selected-v)]).filter(n=>n>0&&n<=selected&&selected/n<1.28);
    const exact=new Set(),soft=new Set();
    for(const p of distinct(price))for(const n of coherent){
     const ratio=n/p,nearest=Math.round(ratio);
     if(unit!=='кг'&&unit!=='л'&&nearest>0&&nearest<100000&&Math.abs(p*nearest-n)<=Math.max(6,Math.ceil(nearest/2)+2))exact.add(nearest);
     for(const direct of q.map(v=>v/1000))if(direct>0&&Math.abs(direct*p-n)<=Math.max(5,Math.ceil(direct/2)+2))exact.add(direct);
     if(unit!=='кг'&&unit!=='л'&&nearest>0&&nearest<100000&&Math.abs(nearest-ratio)<=.0025&&p>=1000)soft.add(nearest);
    }
    const options=exact.size?exact:soft;
    const [result]=options;
    if(options.size===1)return {qty:String(result),derived:!q.some(x=>x===result*1000)};
    // Direct OCR alone is not safe when a handwritten check obscures this column.
    return {qty:'',derived:false};
   };
   // A retry of unit price aids a clean quantity deduction when sum/net are already correct.
   if(values.length&&quantity(values[0]).qty===''){
    price.push(...parsed(await cropped(5,6,{num:true,psm:7,left:36,right:1,start:2,end:22,k:3}),2));
    if(quantity(values[0]).qty==='')price.push(...parsed(await cropped(5,6,{num:true,psm:7,right:1,start:1,end:19,k:5}),2));
    price.push(...parsed(await cropped(5,6,{num:true,alt:true,psm:8,start:1,end:22}),2));
    q.push(...parsed(await cropped(4,5,{num:true,alt:true,psm:7,start:2,end:23}),3));
   }
   rows.push({name,unit,quantity,values});
  }
  return base;
 }finally{
  img.close();
  await worker.setParameters({tessedit_pageseg_mode:11,tessedit_char_whitelist:''}).catch(()=>{});
 }
}
