// Read ruled invoice tables from photographed pages on-device. Coordinates follow
// the rows in the actual image, not the fixed pixel positions in a sample photo.
const compact=v=>String(v??'').replace(/\s+/gu,' ').trim();
const cents=v=>Math.round(v*100);
const alpha=/[А-Яа-яЁё]{2}/u;
const nd='0123456789., ';
function surface(w,h){
 const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);return c;
}
export function gridGeometry(canvas){
 const {width:w,height:h}=canvas,d=canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
 const at=(x,y)=>x>=0&&x<w&&y>=0&&y<h?d[(y*w+x)*4]:255;
 const xs=Array.from({length:103},(_,i)=>Math.round(w*(.035+.93*i/102)));
 const best=Array(h).fill(null),ys=Math.max(2,Math.round(h*.003));
 for(let k=-49;k<=49;k++){
  const a=k*.003,sl=xs.map(x=>Math.round((x-w/2)*a));
  for(let y=Math.round(.028*h);y<Math.round(.97*h);y++){
   let hits=0,left=w,right=0;
   for(let j=0;j<xs.length;j++){
    const x=xs[j],v=y+sl[j],p=at(x,v);
    if(p<185&&Math.max(at(x,v-ys),at(x,v+ys))-p>=23){hits++;left=Math.min(x,left);right=Math.max(x,right);}
   }
   if(hits>=43&&right-left>.48*w&&(!best[y]||best[y].hits<hits))best[y]={y,a,hits,left,right};
  }
 }
 const lines=[];
 for(const line of best.filter(Boolean).sort((a,b)=>b.hits-a.hits)){
  if(!lines.some(q=>Math.abs(q.y-line.y)<Math.max(3,h*.006)))lines.push(line);
 }
 lines.sort((a,b)=>a.y-b.y);
 return {lines,at};
}
function rectifiedReader(worker,canvas,current){
 const {width:w}=canvas;
 return async (l,r,t,b,a,mode=7,only='',blue=false)=>{
  if(!current())throw Error('cancelled');
  const z=3.2,p=15,c=surface((r-l)*z+2*p,(b-t)*z+2*p),x=c.getContext('2d',{willReadFrequently:true});
  x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  x.beginPath();x.rect(p,p,(r-l)*z,(b-t)*z);x.clip();
  x.setTransform(z,-a*z,0,z,p-l*z,p-t*z+w*z*a/2);x.imageSmoothingQuality='high';
  x.filter='grayscale(1) contrast(1.33) brightness(1.08)';x.drawImage(canvas,0,0);
  if(blue){const d=x.getImageData(0,0,c.width,c.height);for(let i=0;i<d.data.length;i+=4){if(d.data[i]>207)d.data[i]=d.data[i+1]=d.data[i+2]=255;}x.putImageData(d,0,0);}
  await worker.setParameters({tessedit_pageseg_mode:mode,tessedit_char_whitelist:only,preserve_interword_spaces:'0'});
  return (await worker.recognize(c)).data.text;
 };
}
function numerals(raw,format){
 const s=compact(raw).replace(/\s/gu,'').replace(/^[.,]+|[.,]+$/gu,'');
 if(format==='amount'&&!/^\d{1,8}[.,]\d{2}$/u.test(s))return NaN;
 if(format==='qty'&&!/^\d{1,6}(?:[.,]\d{1,3})?$/u.test(s))return NaN;
 return Number(s.replace(',','.'));
}
function unit(raw){
 const s=compact(raw).toLowerCase();
 return /упак|уп\b|кор\b|778/u.test(s)?'уп':/кг|kg|166/u.test(s)?'кг':/шт|шr|796|\bwt\b/u.test(s)?'шт':/^л$|^l$|112/u.test(s)?'л':'';
}
function joinLines(text){
 return compact(text).replace(/[|]/gu,' ').replace(/^[\s({]*\s*\d*\s*(?=[А-Яа-яЁё])/u,'').trim();
}
function headers(text,type){
 const t=compact(text);
 const iso=(a,b,c)=>{const v=c+'-'+b+'-'+a,d=new Date(v+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===v?v:'';};
 if(type==='marr'){
  const m=t.match(/\b(\d{2})\s*[PР2][RРP8В]{1,2}\s*(\d{5,9})\D{1,9}(\d{2})[.,/](\d{2})[.,/](20\d\d)/iu);
  return m?{vendor:'МАРР РУССИЯ',num:m[1]+'PRR'+m[2],date:iso(m[3],m[4],m[5])}:{vendor:'МАРР РУССИЯ'};
 }
 if(type==='shanhai'){
  const m=t.match(/(?:[ШW][ТTГ][ПРЛP]|LUTI)\s*([0О]?\d(?:\s*\d){5,8})\D{1,16}(\d{2})[.,/](\d{2})[.,/](20\d\d)/iu);
  return m?{vendor:'Шанхай-Торг',num:'ШТП'+m[1].replace(/[О\s]/gu,m=>m==='О'?'0':''),date:iso(m[2],m[3],m[4])}:{vendor:'Шанхай-Торг'};
 }
 if(type==='standard'){
  const v=t.match(/(?:^|\s)[«"„]?((?:веста|вирго|чистякова))(?=$|[^а-яё])/iu);
  const docs=t.match(/(?:сч[её]т.?фактура.{0,10}№|упд.{0,10}№|№)\s*(\d{3,10}).{0,18}?(\d{1,2})\s+([а-яё]+)\s+(20\d{2})/iu);
  const months='января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ');
  const m=docs?months.indexOf(docs[3].toLowerCase())+1:0;
  return {...(v?{vendor:/чистякова/iu.test(v[1])?'ИП Чистякова':v[1].toUpperCase()}:{}),...(m?{num:docs[1],date:iso(docs[2].padStart(2,'0'),String(m).padStart(2,'0'),docs[4])}:{})};
 }
 if(type==='alidi'){
  const m=t.match(/(\d{7,15})\s*\/\s*(\d{1,6})\D{1,12}(\d{2})[.,](\d{2})[.,](20\d\d)/u);
  return m?{vendor:'АЛИДИ ПРОФ',num:m[1]+'/'+m[2],date:iso(m[3],m[4],m[5])}:{vendor:'АЛИДИ ПРОФ'};
 }
 return {};
}
export function columnLines(at,w,a,b){
 const center=w/2,positions=[];
 for(let x=4;x<w-4;x++){
  let max=0;
  for(const slope of [-.20,-.12,-.06,0,.06,.12,.20]){
   let score=0;
   for(let k=1;k<=19;k++){
    const u=.09+k*.82/20,xx=Math.round(x+(u-.5)*(b.y-a.y)*slope);
    const y=Math.round(a.y+(b.y-a.y)*u+(xx-center)*(a.a+(b.a-a.a)*u));
    const val=at(xx,y);
    if(val<158&&Math.max(at(xx-2,y),at(xx+2,y))-val>=20)score++;
   }
   max=Math.max(max,score);
  }
  if(max>=10)positions.push([x,max]);
 }
 const chosen=[];
 for(const [x,p] of positions.sort((a,b)=>b[1]-a[1])){
  if(!chosen.some(y=>Math.abs(x-y)<Math.max(4,w*.004)))chosen.push(x);
 }
 return chosen.sort((a,b)=>a-b);
}
const profile={
 shanhai:{columns:[0,.073,.093,.218,.250,.295,.325,.368,.431,.485,.528,.577,.642,.679,.708,.766,.852,.883,.923,1],cut:[2,3,6,7,7,8,9,10,15,16]},
 marr:{columns:[0,.042,.178,.44,.502,.582,.665,.756,.84,1],cut:[2,3,3,4,5,6,7,8,8,9]},
 standard:{columns:[0,.058,.082,.294,.344,.367,.420,.468,.537,.612,.65,.705,.769,.846,.872,.933,1],cut:[2,3,5,6,6,7,7,8,12,13]}
};
function fitColumns(v,kind,w){
 const p=profile[kind],best=[];
 const start=v.filter(x=>x/w>=.012&&x/w<=.19),end=v.filter(x=>x/w>=.78&&x/w<=.966);
 for(const l of start)for(const r of end){
  const len=r-l;if(len<w*.67)continue;
  const targets=p.columns.map(f=>l+f*len);
  const deltas=targets.map(t=>v.reduce((a,b)=>Math.abs(b-t)<Math.abs(a-t)?b:a,Infinity));
  const errors=deltas.map((x,i)=>Math.abs(x-targets[i]));
  const sum=errors.reduce((n,x)=>n+Math.min(x,w*.048),0)/errors.length;
  const unique=new Set(deltas).size;
  if(unique<p.columns.length-4)continue;
  best.push({sum,left:l,right:r,xs:targets.map((x,i)=>errors[i]<w*.023?deltas[i]:x)});
 }
 return best.sort((a,b)=>a.sum-b.sum)[0]||null;
}
const isPositive=n=>Number.isFinite(n)&&n>0;
export async function scanFlexPage(worker,file,kind,{continuation=false,text='',current=()=>true}={}){
 if(!profile[kind])return null;
 const img=await createImageBitmap(file);
 const canvas=surface(img.width,img.height),{width:w,height:h}=canvas;
 const cx=canvas.getContext('2d',{willReadFrequently:true});cx.filter='grayscale(1)';cx.drawImage(img,0,0);img.close();
 const {lines,at}=gridGeometry(canvas),read=rectifiedReader(worker,canvas,current),k=h/1280;
 if(!lines.length)return null;
 const tail=kind==='marr'&&continuation;
 let start=-1,finish=-1;
 const goodLines=lines.filter((l,i)=>!(l.hits<57&&l.y>h*.23&&lines.some((a,j)=>j!==i&&a.hits>l.hits+18&&Math.abs(a.y-l.y)<h*.013)));
 if(kind==='shanhai'){
  start=goodLines.findIndex((q,i)=>i>=2&&q.y/h>=.27&&q.y/h<=.57&&q.y-goodLines[i-1].y<=h*.02&&q.y-goodLines[i-1].y>=h*.004&&q.y-goodLines[i-2].y>=h*.040&&Math.abs(q.a-goodLines[i-1].a)<.032);
 }else if(kind==='standard'){
  start=goodLines.findIndex((q,i)=>i>=1&&q.y/h>.25&&q.y/h<.40&&q.y-goodLines[i-1].y>=h*.006&&q.y-goodLines[i-1].y<=h*.014&&Math.abs(q.a-goodLines[i-1].a)<.023&&q.hits>=62);
 }else if(tail){
  start=goodLines.findIndex(q=>q.y/h>.032&&q.y/h<.13);if(start>=0)finish=goodLines.findIndex((q,i)=>i>=start+2&&q.y/h<=.157&&q.y-goodLines[i-1].y<30*k&&q.hits>=55);
 }else{
  start=goodLines.findIndex((q,i)=>i>=2&&q.y/h>.25&&q.y/h<.40&&q.y-goodLines[i-1].y>10*k&&q.y-goodLines[i-1].y<26*k&&goodLines[i-1].y-goodLines[i-2].y>27*k&&goodLines[i-1].y-goodLines[i-2].y<54*k&&Math.abs(q.a-goodLines[i-2].a)<.028);
 }
 if(start<0)return null;
 let source=text;
 if(!tail){
  const head=await read(kind==='marr'?.45*w:.15*w,kind==='marr'?.95*w:.56*w,h*(kind==='marr'?.025:.023),h*(kind==='marr'?.093:.165),goodLines[start].a,6);
  source=head+'\n'+text;
 }
 const base=tail?{}:headers(source,kind);
 if(!tail&&!base.num&&kind==='marr')return null;
 if(kind==='shanhai'){
  const wide=w>h,ang=goodLines[start].a;
  const seller=await read((wide?.306:.252)*w,(wide?.405:.405)*w,(wide?.069:.071)*h,(wide?.10:.112)*h,ang,7);
  if(!/ша[нщи][хж][аa][йи].{0,7}тор[гr]/iu.test(compact(seller+' '+source))&&!/(?:ШТП|WTP|LWTN)\s*[0О]?\d{6,9}/iu.test(source))return null;
  if(!base.num){
   const wideNum=wide?[.315,.379,.033,.057]:[.265,.366,.038,.063];
   const code=await read(wideNum[0]*w,wideNum[1]*w,wideNum[2]*h,wideNum[3]*h,ang,7,'ШТПЛWTN0123456789');
   const d=await read((wide?.434:.421)*w,(wide?.484:.497)*w,(wide?.034:.039)*h,(wide?.057:.066)*h,ang,7,nd);
   const pair=headers(code+' от '+d,kind);
   if(pair.num)Object.assign(base,pair);
   else {
    const id=await read(.19*w,.61*w,.017*h,.093*h,ang,11);
    Object.assign(base,headers(id+' '+source,kind));
   }
  }
 }
 if(kind==='standard'&&!base.vendor){
  const seller=await read(.235*w,.53*w,h*.058,h*.120,0,6);
  const std=headers(seller+' '+source,'standard');if(!std.vendor)return null;
  Object.assign(base,std);
 }
 let lastShape=null,rows=[],expected=NaN,footer=false;
 const linesToRead=goodLines.slice(start,finish>=0?finish+1:undefined);
 for(const [i,a] of linesToRead.entries()){
  if(i>=26||!current())break;
  let b=linesToRead[i+1];if(!b)break;
  let dy=b.y-a.y;
  if((kind==='shanhai'&&a.y/h>.68)||(kind==='standard'&&a.y/h>.49))break;
  if(kind==='marr'&&dy>110*k&&a.y/h>.75&&!tail){b={...a,y:Math.min(h-21*k,a.y+88*k)};dy=b.y-a.y;}
  if(dy<(kind==='shanhai'?10:12)*k)continue;
  if(dy>h*.108)break;
  const cols=columnLines(at,w,a,b);
  let shape=fitColumns(cols,kind,w);
  const goodShape=shape&&shape.sum<w*.018&&(!lastShape||Math.abs(shape.left-lastShape.left)<.04*w&&Math.abs(shape.right-lastShape.right)<.048*w);
  if(lastShape&&(!goodShape||kind==='marr'||kind==='standard'))shape=lastShape;
  if(!shape)continue;
  const [ns,ne,us,ue,qs,qe,ps,pe,ss,se]=profile[kind].cut,X=shape.xs;
  const tilt=(a.a+b.a)/2,T=a.y+2.4*k,B=b.y-1.8*k;
  const field=(u,v,mode=7,only='',tight=0)=>{
   const depth=B-T,height=Math.min(depth,kind==='shanhai'?20*k:30*k);
   const t=tight===1?B-height:tight===2?(T+B-height)/2:T,end=tight===2?(T+B+height)/2:B;
   const l=X[u]+(tight?Math.min((X[v]-X[u])*.17,8*k):2.4*k),r=X[v]-(tight?2.8:2.4)*k;
   return read(l,r,t,end,tilt,mode,only,Boolean(only));
  };
  const short=dy<(kind==='shanhai'?24:27)*k;
  const vals=async(u,v,mode,passes)=>{
   const nums=[];
   for(const [psm,tight] of passes){
    const raw=await field(u,v,psm,nd,tight),n=numerals(raw,mode);
    if(isPositive(n)&&!nums.includes(n))nums.push(n);
   }
   return nums;
  };
  if(short&&rows.length){
   const label=await read(shape.left+2*k,X[kind==='marr'?5:7]+1*k,T,B,tilt,7);
   const f=await vals(ss,se,'amount',[[7,0],[8,1],[7,2]]);
   const printed=/ит[оo]г[оo]|вс[еee]г[оo]|[кk]\s+оплат/iu.test(compact(label));
   const rawSum=rows.reduce((n,r)=>n+Number(r.sum||'0'),0);
   if(f.length&&(printed||(kind==='shanhai'&&Math.abs(f[0]-rawSum)<.021))){
    expected=f.find(x=>Math.abs(x-rawSum)<.021)||f[0];footer=true;break;
   }
  }
  if(short&&kind==='marr')continue;
  if(!goodShape&&kind==='shanhai'&&short)continue;
  if(goodShape&&!lastShape)lastShape=shape;
  if(goodShape&&kind==='shanhai')lastShape=shape;
  const qtys=await vals(qs,qe,'qty',kind==='marr'?[[7,2],[7,0],[8,2],[8,1]]:[[7,1],[7,0],[8,1],[8,2]]);
  const prices=await vals(ps,pe,'amount',[[7,1],[7,2],[7,0]]);
  const sums=await vals(ss,se,'amount',[[7,1],[7,2],[7,0],[8,2]]);
  
  let n=qtys[0],v=sums[0],p=prices[0],verified=false,derived=false;
  const matches=[];
  for(const q of qtys)for(const unitPrice of prices)for(const amount of sums)if(Math.abs(cents(q*unitPrice)-cents(amount))<=2)matches.push([q,unitPrice,amount]);
  if(matches.length){[n,p,v]=matches[0];verified=true;}
  if(!verified&&sums.length&&prices.length){
   const qcalc=sums.flatMap(amount=>prices.map(price=>[Math.round(amount/price),price,amount])).filter(([q,price,amount])=>q>0&&q<10000&&Math.abs(cents(q*price)-cents(amount))<=2);
   if(qcalc.length){[n,p,v]=qcalc[0];derived=true;}
  }
  const name=joinLines(await field(ns,ne,6)),u=unit((await field(us,ue,7))+' '+(kind==='shanhai'?await field(us-1,us,7,nd):''));
  if(/место\s+хранения|^(?:всего|итого)/iu.test(name)||!alpha.test(name)&&!(isPositive(n)&&isPositive(v)))continue;
  rows.push({name:alpha.test(name)?name:'',qty:isPositive(n)&& (verified||derived||qtys.length===1)?String(n):'',unit:u,sum:isPositive(v)?v.toFixed(2):'',pack:'',review:true,mismatch:!verified,qtyDerived:derived,
   nameNeedsReview:!alpha.test(name),unitNeedsReview:!u,_sumCandidates:[...new Set([...sums,...qtys.flatMap(q=>prices.map(p=>cents(q*p)/100))])].slice(0,10)});
  if(kind==='marr'&&b===linesToRead[i+1]&&b.y/h>.91&&!tail&&i>10)break;
 }
 if(kind==='marr'&&!footer){
  const m=text.match(/ит[оo]го\s+с[уy]мма\s*[:=]?\s*([\d ]{3,12})[,. ](\d{2})\b/iu);
  if(m)expected=Number(m[1].replace(/\s/gu,'')+'.'+m[2]);
 }
 const total=Number.isFinite(expected)&&expected>0?expected.toFixed(2):'';
 return {...base,expected:total,rows,source,footer,continuation:tail,incomplete:!total};
}

// Resolve competing OCR readings only when there is one arithmetic match
// against the printed total. Never turn an uncertain reading green.
export function balanceFlex(rows,expected){
 const total=cents(Number(expected));
 if(!Number.isSafeInteger(total)||total<=0||!rows.length)return false;
 const opts=rows.map(r=>[...new Set([r.sum,...r._sumCandidates||[]].filter(x=>x!==''&&Number(x)>0).map(x=>cents(Number(x))))]);
 if(opts.some(a=>!a.length))return false;
 if(rows.every(r=>r.sum)&&rows.reduce((v,r)=>v+cents(Number(r.sum)),0)===total)return true;
 const suffix=Array(rows.length+1).fill(0);for(let i=rows.length-1;i>=0;i--)suffix[i]=suffix[i+1]+Math.min(...opts[i]);
 let states=new Map([[0,{path:[],ambiguous:false}]]);
 for(const [i,choices] of opts.entries()){
  const next=new Map();
  for(const [sum,record] of states)for(const x of choices){
   const key=sum+x;if(key+suffix[i+1]>total)continue;
   const old=next.get(key);if(old)old.ambiguous=true;else next.set(key,{path:[...record.path,x],ambiguous:record.ambiguous});
  }
  states=next;if(!states.size||states.size>20000)return false;
 }
 const hit=states.get(total);if(!hit||hit.ambiguous)return false;
 for(const [i,r] of rows.entries()){
  const sum=(hit.path[i]/100).toFixed(2);
  if(r.sum!==sum){r.sum=sum;r.review=true;r.mismatch=true;r.verified=false;}
 }
 return true;
}
export async function scanMarrFlexPages(worker,files,headText,current){
 const first=await scanFlexPage(worker,files[0],'marr',{text:headText,current});
 if(!first||!first.rows.length)return first;
 if(files.length===1){
  const ok=balanceFlex(first.rows,first.expected);
  return {...first,incomplete:!ok,notice:ok?'Распознана реализация «МАРР».':first.expected?'Строки «МАРР» прочитаны частично, сумма пока не сошлась.':'На первом листе «МАРР» нет общего итога. Если есть продолжение, добавьте его.'};
 }
 const rows=[...first.rows],rest=[];
 for(const file of files.slice(1)){
  const small=await createImageBitmap(file);
  let head='';
  try{
   const cv=surface(Math.min(small.width,1300),Math.max(1,Math.round(small.height*.21*Math.min(small.width,1300)/small.width)));
   const x=cv.getContext('2d');x.drawImage(small,0,0,small.width,small.height*.21,0,0,cv.width,cv.height);
   await worker.setParameters({tessedit_pageseg_mode:11,tessedit_char_whitelist:''});
   head=(await worker.recognize(cv)).data.text;
  }finally{small.close();}
  const id=headers(head,'marr').num;
  if(id&&id!==first.num)return {...first,rows:[],incomplete:true,notice:'На добавленном листе другой номер «МАРР». Уберите этот лист.'};
  const tail=await scanFlexPage(worker,file,'marr',{continuation:true,text:head,current});
  if(!tail||(!tail.rows.length&&!tail.expected))return {...first,rows,incomplete:true,notice:'Первый лист «МАРР» прочитан. На добавленном листе не видна таблица или строка с итогом.'};
  rows.push(...tail.rows);rest.push(tail);
 }
 const expected=rest.at(-1)?.expected||'';
 const ok=Boolean(expected)&&(!first.expected||first.expected===expected)&&rest.slice(0,-1).every(x=>!x.expected)&&balanceFlex(rows,expected);
 return {...first,rows,expected,incomplete:!ok,pairNeedsReview:ok,notice:ok?'Листы «МАРР» сошлись по сумме. Подтвердите, что это одна накладная.':'Строки «МАРР» прочитаны частично: общий итог не сошёлся. Проверьте, что добавлены все листы одной накладной.'};
}
