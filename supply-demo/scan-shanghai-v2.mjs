import {clean,number} from './journal-core.mjs?v=5';
import {peaks} from './scan-grid-new.mjs?v=2';
const SELLER=/(?:шанхай|шахай|шанха[йи])[-\s«"»’]*(?:торг|тор[гr])/iu;
const ND='0123456789., ';
const EPS=.021;
const cents=n=>Math.round(n*100);
const collapse=s=>clean(s).replace(/\s+/gu,' ');
function nums(raw,qty=false){
 const list=[];
 for(const item of clean(raw).split(/\n/)){
  const s=clean(item).replace(/^[.,-]+|[.,-]+$/gu,'');
  if(!s)continue;
  let n=number(s);if(qty&&n>=1000&&Number.isInteger(n/1000)&&!/[,\.]/u.test(s))continue;
  if(Number.isFinite(n)&&n>0&&!list.includes(n))list.push(n);
 }
 return list;
}
const nameClean=(s)=>collapse(s).replace(/\|/gu,' ').replace(/\s+/gu,' ').trim()
 .replace(/^Зодоросли(?=\s+НОРИ)/iu,'Водоросли')
 .replace(/^Т1алочки(?=\s+бамбуковые)/iu,'Палочки')
 .replace(/^Пайонез(?=\s+Профи)/iu,'Майонез')
 .replace(/Профи\s+Течагин/iu,'Профи Печагин').replace(/^['‘(]?рабовые(?=\s+палочки)/iu,'Крабовые')
 .replace(/(?:сснежный|нен?жный) краб/iu,'снежный краб').replace(/Санта\s+pemop/iu,'Санта Бремор')
 .replace(/кареный(?=\s+\d)/iu,'жареный').replace(/белый\s*[—–-]+\s*жареный/iu,'белый жареный')
 .replace(/(\d)\s+(?:Kr|кт|кr|xr)(?=$|[\s,.])/giu,'$1 кг')
 .replace(/(\d+\s*л\s*\(\d+[,\.]\d+)\s+т\)/iu,'$1 кг)')
 .replace(/'0Опар(?=\/уп)/u,'100 пар').replace(/(\d+)nap\/yn/iu,'$1 пар/уп.').replace(/Ээгептит(?=\s+1\/)/u,'Premium');
const wordKey=s=>s.toLowerCase().replace(/[^\p{L}\d]/gu,'');
function docMeta(text){
 const t=collapse(text);
 const m=t.match(/(?:ШТ[ПЛН]?|WTP|LUTI)\s*([0О]?\d(?:\s*\d){5,8})\s*(?:о[тt]|or|OT)?\s*(\d{2})[.,/](\d{2})[.,/](20\d{2})/iu);
 if(!m)return null;
 const id=m[1].replace(/\s/gu,'');
 const date=[m[4],m[3],m[2]].join('-');if(!id||isNaN(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return null;
 return {num:'ШТП'+id.toUpperCase().replace('О','0'),date};
}
function combos(q,p,s,n,v){
 const out=new Map(),add=(qty,sum,weight,fromPrice)=>{
  if(!Number.isFinite(sum)||sum<=0)return;
  const row={qty,sum:cents(sum)/100,weight,fromPrice};const key=[qty,row.sum].join(':');
  if(!out.has(key)||out.get(key).weight<weight)out.set(key,row);
 };
 for(const sv of s){
  for(const qv of q)for(const pv of p)if(Math.abs(qv*pv-sv)<EPS)add(qv,sv,9,false);
  for(const ev of n)for(const vat of v)if(Math.abs(ev+vat-sv)<EPS)for(const qv of q)add(qv,sv,7,false);
  for(const pv of p){
   const qv=Math.round(sv/pv);
   if(qv>0&&qv<50000&&Math.abs(pv*qv-sv)<EPS)add(qv,sv,5,!q.includes(qv));
  }
  if(![...out.values()].some(r=>r.sum===cents(sv)/100))add(NaN,sv,1,true);
 }
 for(const qv of q)for(const pv of p)add(qv,qv*pv,3,true);
 for(const ev of n)for(const vat of v)for(const qv of q)add(qv,ev+vat,4,true);
 return [...out.values()].sort((a,b)=>b.weight-a.weight).slice(0,10);
}
function balance(rows,totals){
 let mem=new Map([[0,{weight:0,choices:[],tie:false}]]);
 const max=Math.max(...totals);
 for(const variants of rows){
  const next=new Map();
  for(const [running,route] of mem)for(const variant of variants){
   const sum=running+cents(variant.sum);if(sum>max)continue;
   const weight=route.weight+variant.weight,old=next.get(sum);
   if(!old||weight>old.weight)next.set(sum,{weight,choices:[...route.choices,variant],tie:route.tie});
   else if(weight===old.weight)old.tie=true;
  }
  mem=next;
  if(!mem.size||mem.size>65000)return null;
 }
 const best=totals.map(t=>({t,...mem.get(t)})).filter(r=>r.choices).sort((a,b)=>b.weight-a.weight);
 return best.length&&!best[0].tie&&(best.length<2||best[0].weight!==best[1].weight)?best[0]:null;
}
export async function scanShanghaiV2(worker,file,mainText='',current=()=>true){
 const bmp=await createImageBitmap(file);
 try{
  const w=bmp.width,h=bmp.height,u=h/2048;if(w>=h||w<550||h>5000||w*h>20e6)return null;
  const cg=document.createElement('canvas');cg.width=w;cg.height=h;
  const g=cg.getContext('2d',{willReadFrequently:true});g.filter='grayscale(1)';g.drawImage(bmp,0,0);
  const pts=peaks(g,w,h);
  const index=pts.findIndex((a,i)=>i>1&&a.y/h>.33&&a.y/h<.45&&(a.y-pts[i-1].y)/u>=9&&(a.y-pts[i-1].y)/u<=25&&(a.y-pts[i-2].y)/u>=70&&Math.abs(a.a)<.033);
  const lines=index<0?[]:pts.slice(index).filter(r=>r.y/h<.70);
  if(lines.length<3)return null;
  const read=async(x0,x1,y0,y1,slope,psm=7,numeric=false,mode=0)=>{
   if(!current())throw Error('cancelled');
   const sc=4,l=x0*w,r=x1*w,top=y0,dx=(r-l)*sc,dy=(y1-y0)*sc,pad=20;
   if(dx<12||dy<12)return '';
   const c=document.createElement('canvas');c.width=Math.ceil(dx)+pad*2;c.height=Math.ceil(dy)+pad*2;
   const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
   g.beginPath();g.rect(pad,pad,dx,dy);g.clip();
   g.setTransform(sc,-slope*sc,0,sc,pad-l*sc,pad-top*sc+w*slope*sc/2);
   g.imageSmoothingQuality='high';g.filter=mode===1?'grayscale(1) contrast(1.65) brightness(1.18)':'grayscale(1) contrast(1.20) brightness(1.06)';
   g.drawImage(bmp,0,0);g.filter='none';
   if(mode===2&&numeric){
    const data=g.getImageData(0,0,c.width,c.height);
    for(let j=0;j<data.data.length;j+=4){
     const val=data.data[j]<138?0:255;data.data[j]=data.data[j+1]=data.data[j+2]=val;
    }
    g.putImageData(data,0,0);
   }
   await worker.setParameters({tessedit_pageseg_mode:psm,tessedit_char_whitelist:numeric?ND:'',preserve_interword_spaces:'0'});
   return clean((await worker.recognize(c)).data.text);
  };
  const angle=lines[0].a;
  const seller=await read(.25,.60,h*.101,h*.137,angle,6);
  if(!SELLER.test(seller)&&!SELLER.test(mainText))return null;
  const broad=await read(.23,.54,h*.069,h*.103,angle,6);
  const referral=await read(.265,.53,h*.173,h*.205,angle,6);
  let head=docMeta(referral)||docMeta(broad)||docMeta(mainText);
  if(!head){
   const numberText=await read(.263,.365,h*.075,h*.095,angle,7);
   const dateText=await read(.408,.477,h*.073,h*.093,angle,7,true);
   head=docMeta(numberText+' '+dateText);
   if(!head){
    const d=await read(.411,.478,h*.075,h*.092,angle,8,true,1);
    head=docMeta(numberText+' '+d);
   }
   if(!head){
    const all=await read(.259,.486,h*.076,h*.094,angle,7,'',1);
    head=docMeta(all);
   }
  }
  head ||= {};
  const base={vendor:'Шанхай-Торг',num:head.num||'',date:head.date||'',expected:'',rows:[],ttn:false};
  const rows=[];
  for(let i=0;i<Math.min(35,lines.length-1);i++){
   const a=lines[i],b=lines[i+1],ht=(b.y-a.y)/u,sl=(a.a+b.a)/2,top=a.y+3*u,end=b.y-3*u;
   if(ht<10)continue;
   if(ht>115)return base;
   const text=await read(.122,.234,top,end,sl,6);
   const field=async([x0,x1],height,qty=false)=>{
    const center=end-height*u;
    const raw=await read(x0,x1,Math.max(top,center),end,sl,7,true);
    const vals=nums(raw,qty);
    if(!vals.length){
     const alt=await read(x0,x1,Math.max(top,center-7*u),end+1.5*u,sl,8,true,1);
     for(const n of nums(alt,qty))if(!vals.includes(n))vals.push(n);
    }
    return vals;
   };
   const labelled=/к\s+оплате|итого|всего/iu.test(text);
   if(rows.length&&ht<28&&(labelled||!/[а-яё]{4}/iu.test(text))){
    const totals=await field([.763,.814],19);
    const mx=balance(rows.map(r=>r.values),totals.map(cents));
    if(!mx)return base;
    return {...base,expected:String(mx.t/100),rows:rows.map((r,j)=>{
     const v=mx.choices[j],name=r.name,quantity=v.qty>0?String(v.qty):'';
     const trustworthy=r.trustworthy&&!!quantity&&!v.fromPrice&&v.weight>=9;
     return {name,qty:quantity,unit:r.unit,sum:String(v.sum),pack:'',review:!trustworthy,verified:trustworthy,
      nameNeedsReview:!name,unitNeedsReview:!r.unit,qtyDerived:v.fromPrice&&!!quantity};
    })};
   }
   const q=await field([.388,.427],24,true),p=await field([.516,.557],24),s=await field([.766,.814],24);
   const m=await read(.304,.365,Math.max(top,end-21*u),end,sl,7);
   let unit=/796|шт|wr|wт/iu.test(m)?'шт':/778|упак/iu.test(m)?'уп':/166|кг/iu.test(m)?'кг':'';
   if(!unit){
    const m2=await read(.304,.365,Math.max(top,end-24*u),end+u,sl,7,'',1);
    if(/796|шт|wr|wт/iu.test(m2))unit='шт';else if(/778|упак/iu.test(m2))unit='уп';else if(/166|кг/iu.test(m2))unit='кг';
   }
   if(!unit){
    const code=await read(.304,.328,Math.max(top,end-24*u),end+u,sl,7,true,1);
    const caption=await read(.335,.361,Math.max(top,end-23*u),end+u,sl,7,'',1);
    if(/796|шт|wr|wт/iu.test(code+' '+caption))unit='шт';
    else if(/778|упак/iu.test(code+' '+caption))unit='уп';else if(/166|кг/iu.test(code+' '+caption))unit='кг';
   }
   let n=[],v=[];
   if(!s.length||!p.length||!q.length||!q.some(qv=>p.some(pv=>s.some(sv=>Math.abs(qv*pv-sv)<EPS)))){
    n=await field([.573,.617],24);v=await field([.702,.735],24);
   }
   const values=combos(q,p,s,n,v);
   if(!values.length)return base;
   const name1=nameClean(text),name2=nameClean(await read(.122,.234,top,end,sl,6,false,1));
   let name=([name1,name2].find(v=>/[а-яё]{4,}/iu.test(v))||'').slice(0,180);
   if(wordKey(name1)!==wordKey(name2)&&ht<45){
    const first=await read(.125,.230,top-2*u,(top+end)/2+2*u,sl,7,'',1);
    const second=await read(.125,.230,(top+end)/2-3*u,end+u,sl,7,'',1);
    const text=nameClean(first+' '+second);
    if(/кунжут\s+белый/iu.test(text))name=text;
    else if(/кунжут\s+белый/iu.test(first+' '+name2))name=nameClean(first+' '+name2.replace(/^.*?белый/iu,''));
   }
   const trustworthy=!!unit&&wordKey(name1).length>16&&wordKey(name1)===wordKey(name2)&&name===collapse(text);
   rows.push({name,trustworthy,unit,values});
  }
  return base;
 }finally{bmp.close();await worker.setParameters({tessedit_pageseg_mode:11,tessedit_char_whitelist:''}).catch(()=>{});}
}
