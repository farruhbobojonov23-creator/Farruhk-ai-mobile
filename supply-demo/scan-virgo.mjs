import {clean,number} from './journal-core.mjs?v=5';

const suppliers=[
 [/(?:^|[^\p{L}])в[ие]рго(?!\p{L})/iu,'ВИРГО'],
 [/(?:^|[«"\s])веста(?=[»"\s.,]|$)/iu,'ВЕСТА'],
 [/чистякова\s+ирина(?:\s+юрьевна)?/iu,'ИП Чистякова И. Ю.'],
];
export const standardSeller=(s)=>suppliers.find(([m])=>m.test(String(s??'')))?.[1]||'';
export const isVirgo=s=>!!standardSeller(s);
const cents = n=>Math.round(n*100);
const printed = s=>number(clean(s).replace(/\s/gu,''));
const months = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
function header(s) {
 const m=String(s??'').match(/(?:^|[^\d])(\d{2,12})\s*(?:[оo](?:[тt])?\s*|[„,.:|«»]\s*)?\s*(\d{1,2})\s+([а-яё]+)\s+(20\d\d)/iu);
 if(!m)return null;
 const month=months.indexOf(m[3].toLowerCase())+1;
 const date=[m[4],String(month).padStart(2,'0'),m[2].padStart(2,'0')].join('-');
 return month&&!isNaN(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date?{num:m[1],date}:null;
}
const suffix = s => {
 const m=clean(s).toLowerCase().replace(/\s/g,'');
 if(/кг|кr|kr|166/u.test(m))return 'кг';
 if(/шт|796/u.test(m))return 'шт';
 if(/уп|ме[шщ]|990|778/u.test(m))return 'уп';
 if(/^(?:л|112)$/u.test(m))return 'л';
 return '';
};
const tidy = s=>clean(s).replace(/\s+/gu,' ').replace(/^[^\p{L}\d]+|[|_]+$/gu,'').trim();
function pageGrid(g,w,h) {
 const pixels=g.getImageData(0,0,w,h).data;
 const v=(x,y)=>pixels[(Math.round(y)*w+Math.round(x))*4];
 const sy=h/2048;
 const scored=[];
 const y0=Math.round(h*.20),y1=Math.round(h*.55);
 const xs=Array.from({length:125},(_,i)=>Math.round(w*(.1+.77*i/124)));
 for(let t=-16;t<=16;t++){
  const slope=t*.0015;
  const dy=xs.map(x=>(x-w/2)*slope);
  for(let y=y0;y<y1;y++){
   let n=0;
   for(let i=0;i<xs.length;i++){
    const x=xs[i],at=y+dy[i],a=v(x,at);
    if(a<155&&Math.max(v(x,at-4*sy),v(x,at+4*sy))-a>25)n++;
   }
   if(n>=90)scored.push({y,slope,n});
  }
 }
 const peaks=[];
 for(const point of scored.sort((a,b)=>b.n-a.n)){
  if(!peaks.some(p=>Math.abs(p.y-point.y)<5*sy))peaks.push(point);
 }
 peaks.sort((a,b)=>a.y-b.y);
 const pair=peaks.findIndex((b,i)=>{
  const a=peaks[i-1],pre=peaks[i-2];
  return a&&pre&&b.y>h*.22&&b.y<h*.36&&b.y-a.y>=10*sy&&b.y-a.y<=24*sy&&a.y-pre.y>70*sy&&Math.abs(b.slope-a.slope)<.007;
 });
 if(pair<0)return null;
 const {slope,y}=peaks[pair];
 const edge=(lo,hi)=>{
  let best=0,loc=0;
  for(let x=Math.round(lo*w);x<=hi*w;x++)for(let k=-10;k<=10;k++){
   let n=0;
   for(let z=-85*sy;z<30*sy;z+=2*sy){
    const at=y+z+(x-w/2)*slope,xx=x+z*k*.005,a=v(xx,at);
    if(a<160&&Math.max(v(xx-4,at),v(xx+4,at))-a>22)n++;
   }
   if(n>best){best=n;loc=x;}
  }
  return best>=28?loc:null;
 };
 const left=edge(.018,.092);
 if(left===null)return null;
 let right=edge(.92,.998);
 if(right===null){
  const amountEnd=edge(.784,.855);
  if(amountEnd!==null)right=left+(amountEnd-left)/.817;
 }
 if(right===null||right-left<.77*w)return null;
 return {left,right,slope,lines:peaks.slice(pair).filter((a,i,all)=>i===0||a.y-all[i-1].y>13*sy).map(p=>p.y),sy};
}
export async function scanVirgo(worker,image,source,valid=()=>true){
 const bmp=await createImageBitmap(image);
 try{
  const w=Math.min(bmp.width,1500),h=Math.round(w*bmp.height/bmp.width);
  if(w<600||h/w<1.15||h/w>2.2)return null;
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const g=canvas.getContext('2d',{willReadFrequently:true});g.filter='grayscale(1)';g.drawImage(bmp,0,0,w,h);
  const grid=pageGrid(g,w,h);
  if(!grid)return null;
  const {left,right,slope,lines,sy}=grid,t=right-left;
  const read=async(x0,x1,y0,y1,psm=7,only='',binary=false)=>{
   if(!valid())throw Error('cancelled');
   const dx=x1-x0,dy=y1-y0,k=3,pad=20;
   const c=document.createElement('canvas');c.width=Math.ceil(dx*k)+pad*2;c.height=Math.ceil(dy*k)+pad*2;
   const a=c.getContext('2d');a.fillStyle='white';a.fillRect(0,0,c.width,c.height);
   a.beginPath();a.rect(pad,pad,dx*k,dy*k);a.clip();
   a.setTransform(k,-k*slope,0,k,pad-x0*k,pad-y0*k+k*slope*w/2);
   // y' = y - slope * (x - w/2) after subtracting the cell origin.
   a.imageSmoothingQuality='high';a.filter='grayscale(1) contrast(1.24) brightness(1.04)';
   a.drawImage(bmp,0,0,w,h);
   const px=a.getImageData(0,0,c.width,c.height);
   for(let x=pad;x<c.width-pad;x++){
    let ink=0;
    for(let y=pad;y<c.height-pad;y++)if(px.data[(y*c.width+x)*4]<125)ink++;
    if(ink>(c.height-2*pad)*.78){
     for(let y=pad;y<c.height-pad;y++){const j=(y*c.width+x)*4;px.data[j]=px.data[j+1]=px.data[j+2]=255;}
    }
   }
   if(binary){
    for(let y=pad;y<c.height-pad;y++){
     let ink=0;for(let x=pad;x<c.width-pad;x++)if(px.data[(y*c.width+x)*4]<140)ink++;
     for(let x=pad;x<c.width-pad;x++){
      const j=(y*c.width+x)*4,v=ink>(c.width-2*pad)*.62||px.data[j]>=145?255:0;
      px.data[j]=px.data[j+1]=px.data[j+2]=v;
     }
    }
   }
   a.putImageData(px,0,0);
   let source=c;
   if(binary){
    // Tighten around the printed code after wiping the cell border.
    const axis=(n,count,at)=>{
     let first=-1,last=-1;
     for(let i=0;i<n;i++){
      let ink=0;for(let j=0;j<count;j++)ink+=at(i,j);
      if(ink>=3){if(first<0)first=i;last=i;}
     }
     return [first,last];
    };
    const at=(x,y)=>px.data[(y*c.width+x)*4]<110;
    const [l,r]=axis(c.width,c.height,at);
    const [u,d]=axis(c.height,c.width,(y,x)=>at(x,y));
    if(l>=0&&u>=0&&r-l>=14&&d-u>=8){
     source=document.createElement('canvas');source.width=2*(r-l+1)+48;source.height=2*(d-u+1)+48;
     const out=source.getContext('2d');out.fillStyle='#fff';out.fillRect(0,0,source.width,source.height);
     out.drawImage(c,l,u,r-l+1,d-u+1,24,24,source.width-48,source.height-48);
    }
   }
   await worker.setParameters({tessedit_pageseg_mode:psm,tessedit_char_whitelist:only});
   return clean((await worker.recognize(source)).data.text);
  };
  const fixed=(a,b,y,z,psm,only,binary)=>read(left+t*a,left+t*b,y,z,psm,only,binary);
  const seller=standardSeller(await fixed(.194,.63,h*.061,h*.135,6))||standardSeller(source);
  if(!seller)return null;
  const head=header(await fixed(.174,.438,h*.031,h*.087,6))||header(String(source).split('\n').filter(s=>/сч[её]т|передаточный документ/iu.test(s)).join('\n'));
  const base={vendor:seller,num:head?.num??'',date:head?.date??'',expected:'',rows:[],ttn:false};
  const rows=[];
  const nums='0123456789., ';
  for(let i=0;i<Math.min(24,lines.length-1);i++){
   const top=lines[i],bottom=lines[i+1];
   if((bottom-top)/sy>112||top>h*.54)return base;
   const isFooterBody=(bottom-top)/sy<35;
   if(isFooterBody&&rows.length){
    const footer=await fixed(.058,.18,top+2*sy,bottom-.5*sy,7);
    const total=printed(await fixed(.747,.816,top+2*sy,bottom-2*sy,7,nums));
    const matches=total>0&&rows.reduce((s,r)=>s+cents(number(r.sum)),0)===cents(total);
    const labelled=/всего\s+к\s+оплате|к\s+оплате/iu.test(footer);
    if(labelled&&!matches)return base;
    // The UPD total sits in the same VAT-inclusive column as the rows, with an empty quantity cell.
    if(matches&&(labelled||!clean(await fixed(.402,.449,top+2*sy,bottom-2*sy,7,nums))))
     return {...base,expected:String(total),rows};
   }
   let name=tidy(await fixed(.086,.283,top+2*sy,bottom-2*sy,6));
   if(/^рис шлифованный/iu.test(name))name=name.replace(/ПЕБЕДИ(?=\s+СУШИ)/iu,'ЛЕБЕДИ');
   if(!/[а-яё]{3,}/iu.test(name))return base;
   name=name.replace(/[|_]+/g,' ').replace(/\s+/gu,' ').trim()
    .replace(/^рабовые(?=\s+палочки)/iu,'Крабовые')
    .replace(/‹раб(?=["»])/iu,'краб')
    .replace(/золеной(?=\s+карамели)/iu,'солёной')
    .replace(/зо(?=\s+льду)/iu,'во');
   const end=Math.min(bottom-2*sy,top+25*sy);
   let qty=printed(await fixed(.402,.449,top+2*sy,end,7,nums));
   if(!(qty>0))qty=printed(await fixed(.402,.448,top+1*sy,end,8,nums));
   const sum=printed(await fixed(.747,.817,top+2*sy,end,7,nums));
   let unit=suffix(await fixed(.331,.351,top+1.5*sy,Math.min(end,top+16*sy),7,'0123456789',true));
   if(!unit)unit=suffix(await fixed(.331,.352,top-.9*sy,Math.min(end,top+16*sy),13,'0123456789'));
   if(!unit)unit=suffix(await fixed(.350,.395,top-.9*sy,Math.min(end,top+18*sy),13));
   if(!unit&&/(?:^|\s)(?:меш|упак)[.\/ ]/iu.test(name))unit='уп';
   if(!unit&&/(?:^|[,\s])вес(?=\s|\(|$)/iu.test(name))unit='кг';
   let weightedGuess=false;
   if(sum>0&&(!(qty>0)||/\p{L}/u.test(name))){
    const exUnit=printed(await fixed(.453,.510,top+.5*sy,end,7,nums));
    const exSum=printed(await fixed(.522,.592,top+.5*sy,end,7,nums));
    if(exUnit>0&&exSum>0){
     const v=Math.round(exSum/exUnit);
     if(v>0&&v<10000&&unit!=='кг'&&Math.abs(v*exUnit-exSum)<=Math.max(.04,.0051*v)&&
      (!(qty>0)||!Number.isInteger(qty)||Math.abs(qty-v)>=1)){
      qty=v;weightedGuess=true;
     }
    }
   }
   if(!(qty>0)||!(sum>0))return base;
   rows.push({name,qty:String(qty),unit,sum:String(sum),pack:'',review:true,qtyDerived:weightedGuess,unitNeedsReview:!unit});
  }
  return base;
 }finally{
  bmp.close();
  await worker.setParameters({tessedit_pageseg_mode:11,tessedit_char_whitelist:''}).catch(()=>{});
 }
}
