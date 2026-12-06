/*
 * Local OCR for the landscape ALIDI transfer act: one item sheet and one
 * totals-only sheet. Both independently printed totals must agree before the
 * sheets can be treated as one delivery. Other acts/invoices fail closed.
 */
const trim=s=>String(s??'').replace(/\s+/gu,' ').trim();
const supplier='АЛИДИ ПРОФ';
const digitWhitelist='0123456789., ';
const alidiPattern=/[аa][лl][иi1][дd][иi1]\s*пр[оo][фf]/iu;
const actPattern=/а[кk][тt]\s+при[еёe]м[аa]\s*[-—–]?\s*пере[дd]а[ч4]и/iu;
const totalLabel=/вс[еe]г[оo]\s+п[еe]р[еe][дd]ан[оo]/iu;
const fail=(notice,meta={})=>({vendor:supplier,num:'',date:'',expected:'',rows:[],...meta,notice,incomplete:true});
const rgba=(width,height)=>{
 const c=document.createElement('canvas');c.width=width;c.height=height;return c;
};
function meta(s){
 const a=trim(s).match(/(\d{7,15})\s*\/\s*(\d{1,6})\D{1,12}(\d{2})[.,](\d{2})[.,](20\d\d)/u);
 if(!a)return {};
 const date=a[5]+'-'+a[4]+'-'+a[3],d=new Date(date);
 if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==date)return {};
 return {num:a[1]+'/'+a[2],date};
}
function numeric(s,mode){
 const t=trim(s);
 if(!t||!/^[\d\s,.]+$/u.test(t))return NaN;
 const m=t.replace(/\s+/gu,'').replace(/[.,]$/u,'');
 if(mode==='amount'){
  if(!/^\d+[.,]\d{1,2}$/u.test(m))return NaN;
  return Math.round(Number(m.replace(',','.'))*100);
 }
 if(!/^\d+(?:[.,]\d{1,3})?$/u.test(m))return NaN;
 return Number(m.replace(',','.'));
}
function convertUnit(s){
 const t=trim(s).replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu,'').toLowerCase();
 if(/кг|kg|\b166\b/iu.test(s))return 'кг';
 if(/шт|ш[тr]|[wш]t|\b796\b/iu.test(s))return 'шт';
 if(/упак|уп\.|\b778\b/iu.test(s))return 'уп';
 if(t==='л'||t==='l'||/\b112\b/u.test(s))return 'л';
 return '';
}
function locateLines(image,w,h,l,r,ystart,yend,min){
 const xs=Array.from({length:105},(_,i)=>Math.round((l+(r-l)*i/104)*w));
 const data=image.data, out=[], center=w/2;
 for(let q=-28;q<=28;q++){
  const a=q*.0014,dx=xs.map(x=>Math.round((x-center)*a));
  for(let y=Math.round(ystart*h);y<Math.round(yend*h);y++){
   let hit=0;
   for(let j=0;j<xs.length;j++){
    const x=xs[j],yy=y+dx[j];if(yy<7||yy>=h-7)continue;
    const p=(yy*w+x)*4,g=data[p];
    if(g<188&&Math.max(data[p-24*w],data[p+24*w])-g>18)hit++;
   }
   if(hit>=min)out.push({y,a,hit});
  }
 }
 const peaks=[];
 for(const m of out.sort((a,b)=>b.hit-a.hit))
  if(peaks.every(t=>Math.abs(t.y-m.y)>=5*w/2048))peaks.push(m);
 return peaks.sort((a,b)=>a.y-b.y);
}
function bodyRows(lines,w,h){
 const u=w/2048;
 // The narrow index strip underneath the tall column headers identifies the
 // beginning, regardless of the number or height of data rows underneath.
 for(let k=2;k+1<lines.length;k++){
  const m=lines[k],gap=(m.y-lines[k-1].y)/u;
  if(m.y<h*.43||m.y>h*.62||gap<15||gap>38||(lines[k-1].y-lines[k-2].y)/u<98)continue;
  const p=lines.slice(k),out=[];
  for(let i=0;i<p.length-1;i++){
   const a=p[i],b=p[i+1],dy=(b.y-a.y)/u;
   if(dy>105||Math.abs(a.a-b.a)>.016)break;
   if(dy<13)continue;
   out.push({t:a.y+u*2.5,b:b.y-u*1.9,a:(a.a+b.a)/2});
  }
  if(out.length>=1)return out;
 }
 return [];
}
function cell(w,bmp,[l,r],top,bottom,slope,sharp){
 const dx=(r-l)*w,h=bottom-top,k=2.8,pad=17;
 const c=rgba(Math.max(1,Math.round(dx*k)+2*pad),Math.max(1,Math.round(h*k)+2*pad)),g=c.getContext('2d',{willReadFrequently:true});
 g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
 g.beginPath();g.rect(pad,pad,dx*k,h*k);g.clip();
 g.setTransform(k,-slope*k,0,k,pad-k*l*w,pad-k*top+slope*k*w/2);
 g.imageSmoothingQuality='high';g.drawImage(bmp,0,0,w,Math.round(w*bmp.height/bmp.width));
 const im=g.getImageData(0,0,c.width,c.height),p=im.data;
 for(let i=0;i<p.length;i+=4){
  const avg=.25*p[i]+.55*p[i+1]+.2*p[i+2], blue=p[i+2]-p[i]>18;
  const x=blue?255:Math.min(255,Math.max(0,avg*(sharp?1.54:1.24)-(sharp?58:25)));
  p[i]=p[i+1]=p[i+2]=x;
 }
 // Remove rules without cropping off right-aligned figures.
 for(let x=pad;x<c.width-pad;x++){
  let run=0;for(let y=pad;y<c.height-pad;y++)run+=p[(y*c.width+x)*4]<161;
  if(run>(c.height-2*pad)*.71)for(let y=pad;y<c.height-pad;y++){const i=(y*c.width+x)*4;p[i]=p[i+1]=p[i+2]=255;}
 }
 for(let y=pad;y<c.height-pad;y++){
  let run=0;for(let x=pad;x<c.width-pad;x++)run+=p[(y*c.width+x)*4]<140;
  if(run>(c.width-2*pad)*.68)for(let x=pad;x<c.width-pad;x++){const i=(y*c.width+x)*4;p[i]=p[i+1]=p[i+2]=255;}
 }
 g.putImageData(im,0,0);return c;
}
const actColumns={name:[.121,.360],unit:[.363,.390],amount:[.578,.636],qty:[.639,.681],price:[.530,.574],seq:[.040,.056]};
async function inspect(worker,file,current){
 const src=await createImageBitmap(file);
 try{
  if(src.width/src.height<1.20||src.width/src.height>2.25)return null;
  const w=2048,h=Math.round(w*src.height/src.width),u=w/2048;
  const read=async(range,t,b,slope=0,mode=7,whitelist='',sharp=false)=>{
   if(!current())throw Error('cancelled');
   const c=cell(w,src,range,t,b,slope,sharp);
   await worker.setParameters({tessedit_pageseg_mode:mode,tessedit_char_whitelist:whitelist,preserve_interword_spaces:'0'});
   return (await worker.recognize(c)).data.text;
  };
  const top=await read([.029,.78],h*.035,h*.133,0,6);
  if(actPattern.test(trim(top))){
   const seller=await read([.20,.59],h*.082,h*.155,0,6);
   if(!alidiPattern.test(trim(top+' '+seller)))return null;
   const data=meta(top);
   if(!data.num)return {kind:'unreadable',...data};
   const c=rgba(w,h),g=c.getContext('2d',{willReadFrequently:true});g.filter='grayscale(1)';g.drawImage(src,0,0,w,h);
   const pixels=g.getImageData(0,0,w,h);
   const candidates=locateLines(pixels,w,h,.094,.895,.34,.85,52),geometry=bodyRows(candidates,w,h);
   if(!geometry.length)return {kind:'unreadable',...data};
   const rows=[];
   for(const [idx,line] of geometry.entries()){
    const readCell=(k,m=7,l='',s=false)=>read(actColumns[k],line.t,line.b,line.a,m,l,s);
    const name=trim(await readCell('name',6)).replace(/^[|_]+|[|_]+$/gu,'').trim();
    if(!/[а-яё]{3,}/iu.test(name))return {kind:'unreadable',...data,at:idx+1};
    const squeeze=(key,whitelist=digitWhitelist,tilt=0,mode=7)=>{
     const center=(line.t+line.b)/2;
     return read(actColumns[key],Math.max(line.t,center-14*u+tilt*u),Math.min(line.b,center+14*u+tilt*u),line.a,mode,whitelist,true);
    };
    const qty=numeric(await squeeze('qty')),amount=numeric(await squeeze('amount'),'amount');
    let unit=convertUnit(await readCell('unit',7));
    if(!unit)unit=convertUnit(await readCell('unit',8,'',true));
    if(!unit)unit=convertUnit(await read(actColumns.unit,line.t,line.b,line.a-.0007,7));
    if(!unit)unit=convertUnit(await squeeze('unit','',0,7));
    let price=numeric(await squeeze('price'),'amount');
    if(!(price>0))price=numeric(await readCell('price',7,digitWhitelist),'amount');
    const alternatives=[];
    function put(q,sum,qtyDerived=false,sumDerived=false){
     if(q>0&&sum>0&&!alternatives.some(x=>x.qty===q&&x.amount===sum))
      alternatives.push({qty:q,amount:sum,qtyDerived,sumDerived});
    }
    put(qty,amount);
    if(!(price>0&&qty>0&&amount>0&&Math.round(qty*price)===amount)){
     const q2=numeric(await readCell('qty',8,digitWhitelist));
     const a2=numeric(await readCell('amount',8,digitWhitelist),'amount');
     put(q2,a2);put(qty,a2);put(q2,amount);
     if(price>0){
      for(const q of [qty,q2])if(q>0)put(q,Math.round(q*price),false,true);
      for(const a of [amount,a2])if(a>0&&Number.isInteger(a/price))put(a/price,a,true,false);
     }
    }
    if(!alternatives.length)return {kind:'unreadable',...data,at:idx+1};
    rows.push({name,unit,alternatives});
   }
   return {kind:'items',...data,rows};
  }
  if(alidiPattern.test(trim(top))||/сч[её]т.?фактура/iu.test(top)&&alidiPattern.test(trim(await read([.275,.72],h*.122,h*.167,0,6))))
   return {kind:'unsupported',...meta(top)};
  const c=rgba(w,h),g=c.getContext('2d',{willReadFrequently:true});g.filter='grayscale(1)';g.drawImage(src,0,0,w,h);
  const p=g.getImageData(0,0,w,h);
  const lines=locateLines(p,w,h,.317,.680,.16,.285,75);
  for(let i=0;i<lines.length-1;i++){
   const a=lines[i],b=lines[i+1],dy=(b.y-a.y)/u;
   if(dy<17||dy>45||Math.abs(a.a-b.a)>.013)continue;
   const t=a.y+u*2.4,z=b.y-u*1.3,slope=(a.a+b.a)/2;
   const title=await read([.318,.429],t,z,slope,7);
   if(!totalLabel.test(trim(title)))continue;
   let price=numeric(await read([.580,.635],t,z,slope,7,digitWhitelist),'amount');
   let qty=numeric(await read([.641,.681],t,z,slope,7,digitWhitelist));
   if(!(qty>0))qty=numeric(await read([.641,.681],t,z,slope-.0014,7,digitWhitelist));
   if(!(qty>0))qty=numeric(await read([.640,.683],t-u,z+u,slope,8,digitWhitelist,true));
   if(!(price>0))price=numeric(await read([.577,.636],t-u,z+u,slope,8,digitWhitelist,true),'amount');
   if(!(price>0))price=numeric(await read([.589,.634],t+2*u,z-u,slope-.0014,7,digitWhitelist,true),'amount');
   if(!(price>0))price=numeric(await read([.586,.635],t+u,z-u,slope+.0014,6,digitWhitelist),'amount');
   if(price>0&&qty>0)return {kind:'total',price,qty};
  }
  return null;
 }finally{src.close();}
}
function reconcile(rows,footer){
 if(!rows.length||rows.length>50)return null;
 const n=rows.length,q=Math.round(footer.qty*1000);
 const minSum=Array(n+1).fill(0),maxSum=Array(n+1).fill(0);
 const minQty=Array(n+1).fill(0),maxQty=Array(n+1).fill(0);
 for(let i=n-1;i>=0;i--){
  const a=rows[i].alternatives,s=a.map(x=>x.amount),q=a.map(x=>Math.round(x.qty*1000));
  minSum[i]=minSum[i+1]+Math.min(...s);maxSum[i]=maxSum[i+1]+Math.max(...s);
  minQty[i]=minQty[i+1]+Math.min(...q);maxQty[i]=maxQty[i+1]+Math.max(...q);
 }
 let visited=0,hit=null,ambiguous=false;
 function walk(i,s,k,cur){
  if(++visited>15000||ambiguous||s+minSum[i]>footer.price||s+maxSum[i]<footer.price||k+minQty[i]>q||k+maxQty[i]<q)return;
  if(i===n){
   if(hit)ambiguous=true;
   else hit=[...cur];
   return;
  }
  for(const x of rows[i].alternatives){
   cur.push(x);walk(i+1,s+x.amount,k+Math.round(x.qty*1000),cur);cur.pop();
  }
 }
 walk(0,0,0,[]);
 if(!hit||ambiguous||visited>15000)return null;
 return rows.map((r,i)=>({name:r.name,qty:String(hit[i].qty),unit:r.unit,sum:(hit[i].amount/100).toFixed(2),pack:'',review:true,
  qtyDerived:hit[i].qtyDerived,sumDerived:hit[i].sumDerived,unitNeedsReview:!r.unit}));
}
export async function scanAlidiPages(worker,files,current=()=>true){
 if(!Array.isArray(files)||!files.length||files.length>6)return null;
 const checked=[];
 try{
  for(const f of files){if(!current())return null;checked.push(await inspect(worker,f,current));}
  const extracted=checked.find(p=>p?.num);
  const header=extracted?.num?{num:extracted.num,date:extracted.date}:{};
  if(checked.some(p=>p?.kind==='unsupported'))
   return fail('Этот бланк «АЛИДИ» не удалось сверить. Не сохраняйте листы по отдельности.',header);
  if(checked.some(p=>p?.kind==='unreadable')){
   const bad=checked.find(p=>p?.kind==='unreadable');
   return fail(bad.at?'Не удалось прочитать строку '+bad.at+' на листе с товарами «АЛИДИ». Попробуйте более чёткое фото этого листа.':'Не удалось прочитать номер или таблицу «АЛИДИ». Попробуйте более чёткое фото первого листа.',header);
  }
  if(checked.every(p=>!p))return null;
  const itemPages=checked.filter(p=>p?.kind==='items'),totals=checked.filter(p=>p?.kind==='total');
  if(!itemPages.length)return fail('На фото только итог «АЛИДИ». Добавьте первую страницу с товарами.');
  if(!totals.length)return fail('Добавьте итоговый лист «АЛИДИ» с надписью «Всего передано».',header);
  if(itemPages.length!==1||totals.length!==1||checked.length!==2||checked.some(p=>!p))
   return fail('Для этого акта «АЛИДИ» нужны два фото: лист с товарами и его итоговый лист. Уберите лишние фото.',header);
  const act=itemPages[0],footer=totals[0],rows=reconcile(act.rows,footer);
  if(!rows)
   return fail('Итоги по сумме или количеству не сходятся. Проверьте, что итоговый лист от этой накладной.',header);
  return {vendor:supplier,num:act.num,date:act.date,expected:(footer.price/100).toFixed(2),rows,pairNeedsReview:true,
   notice:'Количество и сумма совпали. На итоговом листе нет номера: проверьте, что он от этой поставки.'};
 }finally{await worker.setParameters({tessedit_pageseg_mode:11,tessedit_char_whitelist:''}).catch(()=>{});}
}
