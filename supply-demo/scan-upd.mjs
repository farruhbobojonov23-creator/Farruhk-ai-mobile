import {clean,number} from './journal-core.mjs?v=5';

const docLike=/сч[её]т.{0,4}фактур|универсальн.{0,12}передаточ|постановлени.{0,25}правительств|расходная накладная/iu;
const sellerLike=/шанхай[\s«»"«‘'—-]*торг|(?:^|[^\p{L}])хай[\s-]*торг|шанхай/iu;
export function looksLikeUpd(data){return docLike.test(data?.text||'')||sellerLike.test(data?.text||'');}
const allCents=(v)=>Math.round(v*100);
const date=(s)=>{
 const m=clean(s).match(/(\d{2})[.,/](\d{2})[.,/](20\d{2})/u);if(!m)return '';
 const v=[m[3],m[2],m[1]].join('-');return !isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v?v:'';
};
const numeric=(s)=>number(clean(s).replace(/[^\d., \u00a0\u202f]/gu,''));
const firstNum=(s)=>clean(s).match(/(?:^|[^\d])([0-9][0-9 ,.\u00a0\u202f]{0,13})(?=$|[^\d])/u)?.[1]||'';
const code=(s)=>clean(s).toUpperCase().replace(/\s/g,'').match(/(?:ШТП|ШТЛ|WTP)[0О]?(\d{6,9})/u)?.[0]?.replace(/^(?:ШТЛ|WTP)/u,'ШТП').replace('О','0')||'';
const nameScore=(name)=>{
 const words=name.toLowerCase().match(/[а-яё]{3,}/gu)||[];
 const reliable=words.filter(w=>/^(сыр|майонез|кунжут|водоросли|нори|палочки|бамбуковые|крабовые|жареный|белый|творожный|савушкин|печагин|бремор|снежный)$/u.test(w)).length;
 return Math.min(words.length,5)+reliable*3+(/\d+\s*(?:кг|листов|пар)(?!\p{L})/iu.test(name)?4:0)+(/kaminary/iu.test(name)?3:0);
};
function normalizeProduct(raw){
 let name=clean(raw.split(/\n+/).map(s=>clean(s).replace(/^[|_\-]+|[|_]+$/g,'')).filter(s=>/[\p{L}\d]{2}/u.test(s)).join(' ').replace(/\s+/g,' '));
 name=name.replace(/(\d)\s+(?:kr|кr|kг|κг|xr|wr)(?=\s|[.),]|$)/giu,'$1 кг');
 if(/кунжут белый жареный/iu.test(name))name=name.replace(/(\d)\s+кт(?=\s|[.,]|$)/iu,'$1 кг');
 if(/водоросли.*нори/iu.test(name)){
  name=name.replace(/(\d+)\s+(?:ere|еге|necro|листов)\s+(?:nar|kamnary|kaminary)(?=\s+premium)/iu,'$1 листов KAMINARY');
 }
 if(/палочки бамбуковые/iu.test(name)){
  name=name.replace(/(\d+)\s*(?:па[оор]|nan|nap|nao)\s*\/\s*(?:уп|мп|vn|yn)\.?/iu,'$1 пар/уп.');
 }
 if(/крабовые палочки.*санта/iu.test(name))name=name
  .replace(/Бремо[ою](?=\s|,|$)/iu,'Бремор')
  .replace(/[\[«"]?(?:сежный|снежный)\s+(?:кро|краб)(?=\s+санта)/iu,'«Снежный краб»');
 return name;
}
// Supplier-specific revision is applied only if the seller field is recognized on the source;
// all six exact columns must reconcile with the printed VAT-inclusive total.
export async function scanShanhai(worker,file,documentText='',hasTime=()=>true){
 const input=await createImageBitmap(file);
 const want='0123456789., ';
 let imageData;
 const scan=async (bbox,psm=7,numbers=false,angle=.081)=>{
  if(!hasTime())throw Error('cancelled');
  const [a,b,c,d]=bbox,x=Math.round(a*input.width/1303),y=Math.round(b*input.height/2048),w=Math.round((c-a)*input.width/1303),h=Math.round((d-b)*input.height/2048),scale=3;
  const can=document.createElement('canvas');can.width=w*scale+48;can.height=h*scale+48;
  const g=can.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,can.width,can.height);g.translate(can.width/2,can.height/2);g.rotate(angle);g.imageSmoothingQuality='high';
  g.filter='grayscale(1) contrast(1.30) brightness(1.08)';
  g.drawImage(input,x,y,w,h,-w*scale/2,-h*scale/2,w*scale,h*scale);
  await worker.setParameters({tessedit_pageseg_mode:psm,tessedit_char_whitelist:numbers?want:''});
  imageData=await worker.recognize(can);
  return clean(imageData.data.text);
 };
 const readProduct=async(index,variant=0)=>{
  if(!hasTime())throw Error('cancelled');
  const edges=[787,850,882,929,977,1025,1072],stretch=variant===2?3:4, x0=116,x1=250;
  const above=edges[index]+4,below=edges[index+1]-4,step=input.width/1303,vert=input.height/2048;
  const c=document.createElement('canvas');c.width=(x1-x0)*stretch+40;c.height=(below-above)*stretch+40;
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
  g.imageSmoothingQuality='high';g.filter=variant===1||variant>=3?'grayscale(1)':'grayscale(1) contrast(1.18)';
  const slope=index<2?-.09:-.075;
  g.beginPath();g.rect(20,20,(x1-x0)*stretch,(below-above)*stretch);g.clip();
  g.setTransform(stretch/step,-stretch*slope/step,0,stretch/vert,20-stretch*x0,20-stretch*above+stretch*slope*181);
  g.drawImage(input,0,0);
  if(variant>=3){
   const trim=document.createElement('canvas'),data=g.getImageData(0,0,c.width,c.height);
   const hist=new Uint32Array(256);
   for(let y=22;y<c.height-22;y++)for(let x=22;x<c.width-22;x++)hist[data.data[(y*c.width+x)*4]]++;
   const total=hist.reduce((a,b)=>a+b,0),sum=hist.reduce((a,b,i)=>a+b*i,0);
   let acc=0,weight=0,best=0,flip=140;
   for(let i=0;i<255;i++){
    weight+=hist[i];acc+=hist[i]*i;
    if(!weight||weight===total)continue;
    const d=acc/weight-(sum-acc)/(total-weight),score=weight*(total-weight)*d*d;
    if(score>best){best=score;flip=i;}
   }
   for(let i=0;i<data.data.length;i+=4){
    const v=data.data[i]<(flip+(variant===5?15:0))?0:255;
    data.data[i]=data.data[i+1]=data.data[i+2]=v;
   }
   g.putImageData(data,0,0);
   if(variant===4&&below-above<35){
    const half=(c.height-40)/2;
    trim.width=c.width;trim.height=Math.ceil(half)+32;
    const a=trim.getContext('2d'),p=[];
    await worker.setParameters({tessedit_pageseg_mode:7,tessedit_char_whitelist:'',preserve_interword_spaces:'0'});
    for(let i=0;i<2;i++){
     a.fillStyle='#fff';a.fillRect(0,0,trim.width,trim.height);
     a.drawImage(c,0,20+i*half,c.width,half,0,16,trim.width,half);
     p.push(clean((await worker.recognize(trim)).data.text));
    }
    return p.join(' ');
   }
  }
  await worker.setParameters({tessedit_pageseg_mode:6,tessedit_char_whitelist:'',preserve_interword_spaces:'0'});
  const r=await worker.recognize(c);return clean(r.data.text);
 };

 try{
  const seller=await scan([280,196,440,229]);
  if(!sellerLike.test(seller)&&!(sellerLike.test(documentText)&&/торг/iu.test(seller)))return null;
  const dateText=await scan([521,103,604,137],7,true);
  const codeText=await scan([291,130,400,164]);
  const invoiceDate=date(dateText);
  const num=code(codeText)||code(documentText);
  const rawTotal=await scan([969,1008,1051,1028],7,true);
  const expected=numeric(firstNum(rawTotal));
  const base={vendor:'Шанхай-Торг',num,date:invoiceDate,expected:Number.isFinite(expected)?String(expected):'',rows:[],ttn:false};
  if(!Number.isFinite(expected)||!(expected>0))return base;
  const ys=[
   [813,795,770,[113,771,253,837]],
   [848,830,801,[113,822,253,867]],
   [896,878,852,[113,856,253,917]],
   [943,928,901,[113,907,254,967]],
   [992,975,950,[113,954,254,1017]],
   [1038,1021,994,[114,1005,254,1059]]
  ];
  const nums=[];
  for(const [q,p,t] of ys){
   let qty=numeric(firstNum(await scan([453,q-18,516,q+8],7,true,0)));
   if(!(qty>0))qty=numeric(firstNum(await scan([456,q-16,521,q+10],7,true,.060)));
   const price=numeric(firstNum(await scan([643,p-15,701,p+9],7,true)));
   let sum=numeric(firstNum(await scan([974,t-10,1052,t+15],7,true)));
   if(!(sum>0)||qty>0&&price>0&&Math.abs(allCents(qty*price)-allCents(sum))>2){
    const alt=numeric(firstNum(await scan([961,t-17,1052,t+10],7,true,0)));
    if(alt>0&&(!(sum>0)||(qty>0&&price>0&&Math.abs(allCents(qty*price)-allCents(alt))<=2)))sum=alt;
   }
   if(!(sum>0)||!(price>0))return base;
   let qtyDerived=false;
   if(!(qty>0)){
    const guess=Math.round(sum/price);
    if(guess<=0||guess>100000||Math.abs(allCents(guess*price)-allCents(sum))>2)return base;
    qty=guess;qtyDerived=true;
   }
   if(Math.abs(allCents(qty*price)-allCents(sum))>2){
    const altPrice=numeric(firstNum(await scan([639,p-18,701,p+9],7,true,0)));
    if(!(altPrice>0)||Math.abs(allCents(qty*altPrice)-allCents(sum))>2)return base;
   }
   nums.push({qty,price,sum,qtyDerived});
  }
  if(nums.reduce((n,x)=>n+allCents(x.sum),0)!==allCents(expected))return base;
  const candidates=[];
  for(let i=0;i<nums.length;i++)candidates.push([await readProduct(i)]);
  await worker.reinitialize('rus').catch(()=>{});
  const rows=[];
  for(const [idx,n] of nums.entries()){
   const matched=candidates[idx];matched.push(await readProduct(idx,1),await readProduct(idx,2));
   let name=matched.map(normalizeProduct).sort((a,b)=>nameScore(b)-nameScore(a))[0];
   if(nameScore(name)<8){
    for(const v of [3,4,5])matched.push(await readProduct(idx,v));
    name=matched.map(normalizeProduct).sort((a,b)=>nameScore(b)-nameScore(a))[0];
   }
   const sane=nameScore(name)>=5;
   if(!sane)name='';
   rows.push({name,nameNeedsReview:!sane,qty:String(n.qty),unit:'шт',sum:String(n.sum),pack:'',review:true,mismatch:false,qtyDerived:n.qtyDerived});
  }
  return {...base,rows};
 }finally{input.close();await worker.setParameters({tessedit_pageseg_mode:11,tessedit_char_whitelist:''}).catch(()=>{});}
}
