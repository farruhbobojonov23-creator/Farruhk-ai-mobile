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
 const {width:w}=canvas;let last='';
 return async (l,r,t,b,a,mode=7,only='',blue=false)=>{
  if(!current())throw Error('cancelled');
  const z=blue==='tiny'?8:blue==='stretch'?4:3.2,p=15,c=surface((r-l)*z+2*p,(b-t)*z+2*p),x=c.getContext('2d',{willReadFrequently:true});
  x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  x.beginPath();x.rect(p,p,(r-l)*z,(b-t)*z);x.clip();
  x.setTransform(z,-a*z,0,z,p-l*z,p-t*z+w*z*a/2);x.imageSmoothingQuality='high';
  x.filter=blue==='stretch'||blue==='tiny'?'grayscale(1)':'grayscale(1) contrast(1.33) brightness(1.08)';x.drawImage(canvas,0,0);
  if(blue==='stretch'||blue==='tiny'){
   const d=x.getImageData(0,0,c.width,c.height),hist=new Uint32Array(256);let count=0;
   for(let j=p;j<c.height-p;j++)for(let i=p;i<c.width-p;i++){hist[d.data[(j*c.width+i)*4]]++;count++;}
   let min=0,max=255,sum=0;
   for(;min<max;min++){sum+=hist[min];if(sum>=count*.012)break;}
   sum=0;for(;max>min;max--){sum+=hist[max];if(sum>=count*.012)break;}
   const range=Math.max(24,max-min);
   for(let i=0;i<d.data.length;i+=4){const g=Math.min(255,Math.max(0,(d.data[i]-min)*255/range));d.data[i]=d.data[i+1]=d.data[i+2]=g;}
   if(blue==='tiny'){
    for(let j=p;j<c.height-p;j++){
     let dark=0;for(let i=p;i<c.width-p;i++)dark+=d.data[(j*c.width+i)*4]<135?1:0;
     if(dark>(c.width-p*2)*.82)for(let i=p;i<c.width-p;i++){const v=(j*c.width+i)*4;d.data[v]=d.data[v+1]=d.data[v+2]=255;}
    }
   }
   x.putImageData(d,0,0);
  }else if(blue==='local')localInk(x,c.width,c.height);else if(blue){const d=x.getImageData(0,0,c.width,c.height);for(let i=0;i<d.data.length;i+=4){if(d.data[i]>207)d.data[i]=d.data[i+1]=d.data[i+2]=255;}x.putImageData(d,0,0);}
  const signature=mode+'|'+only;
  if(last!==signature){await worker.setParameters({tessedit_pageseg_mode:mode,tessedit_char_whitelist:only,preserve_interword_spaces:'0'});last=signature;}
  return (await worker.recognize(c)).data.text;
 };
}
// Restore contrast locally: a shadow changes the background, not the ink.
function localInk(ctx,w,h){
 const im=ctx.getImageData(0,0,w,h),a=im.data,stride=w+1,ii=new Uint32Array((w+1)*(h+1));
 for(let y=0;y<h;y++){let total=0;for(let x=0;x<w;x++){total+=a[(y*w+x)*4];ii[(y+1)*stride+x+1]=ii[y*stride+x+1]+total;}}
 const radius=19;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const l=Math.max(0,x-radius),r=Math.min(w,x+radius+1),t=Math.max(0,y-radius),b=Math.min(h,y+radius+1);
  const i=(y*w+x)*4,m=(ii[b*stride+r]-ii[t*stride+r]-ii[b*stride+l]+ii[t*stride+l])/((r-l)*(b-t));
  const v=255-Math.min(255,Math.max(0,(m-a[i]-8)*7));
  a[i]=a[i+1]=a[i+2]=v;
 }
 ctx.putImageData(im,0,0);
}
function numerals(raw,format){
 const s=compact(raw).replace(/\s/gu,'').replace(/^[.,]+|[.,]+$/gu,'');
 if(format==='amount'&&!/^\d{1,8}[.,]\d{2}$/u.test(s))return NaN;
 if(format==='qty'&&!/^\d{1,6}(?:[.,]\d{1,3})?$/u.test(s))return NaN;
 return Number(s.replace(',','.'));
}
function unit(raw){
 const s=compact(raw).toLowerCase(),p=s.replace(/[^\p{L}\d]/gu,'');
 if(/упак|(?:^|[^\p{L}])(?:уп|кор|меш)(?:$|[^\p{L}])|778|990/u.test(s)||/^(?:ynak|ynак|yn|kop)$/u.test(p))return 'уп';
 if(/кг|kg|166/u.test(s)||/^(?:kr|кr|kг)$/u.test(p))return 'кг';
 if(/шт|шr|796/u.test(s)||/^(?:wt|шt|шг|шп|ш1|uт|uтт)$/u.test(p))return 'шт';
 return /^(?:л|l)$/u.test(p)||/112/u.test(s)?'л':'';
}
function joinLines(text){
 return compact(text).replace(/[|]/gu,' ').replace(/^[\s({]*\s*\d*\s*(?=[А-Яа-яЁё])/u,'').trim();
}
// Compare photographed unit cells only within the same sheet. The small
// OKЕI code and the unit label must both resemble a cell read exactly.
function unitPattern(at,w,line,left,width,k){
 const H=13,W=Math.round(width),d=new Uint8Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const xx=Math.round(left+x*k),yy=Math.round(line.y+(y+1.65)*k+(xx-w/2)*line.a);
  const a=at(xx,yy),bg=Math.max(at(xx,yy+Math.round(11*k)),at(xx-2,yy+5),at(xx+2,yy+5));
  d[y*W+x]=a<185&&bg-a>=24?1:0;
 }
 return {d,W,H};
}
function unitSimilarity(a,b){
 let best=0;
 for(let dy=-3;dy<=3;dy++)for(let dx=-2;dx<=2;dx++){
  let common=0,totalA=0,totalB=0;
  for(let y=0;y<a.H;y++)for(let x=0;x<a.W;x++){
   const v=a.d[y*a.W+x],p=x+dx,q=y+dy;
   const g=p>=0&&p<b.W&&q>=0&&q<b.H?b.d[q*b.W+p]:0;
   common+=v&&g;totalA+=v;totalB+=g;
  }
  if(totalA>=7&&totalB>=7)best=Math.max(best,common*2/(totalA+totalB));
 }
 return best;
}
function recoverRepeatedUnits(rows){
 const sources=rows.filter(x=>x._unitGlyph&&x._unitExact);
 for(const r of rows){
  if(!r.unit&&r._unitGlyph){
   const scores=new Map();
   for(const known of sources){
    const code=unitSimilarity(r._unitGlyph[0],known._unitGlyph[0]),label=unitSimilarity(r._unitGlyph[1],known._unitGlyph[1]);
    if(code>=.88&&label>=.84)scores.set(known.unit,Math.max(scores.get(known.unit)||0,(code+label)/2));
   }
   if(scores.size===1){r.unit=scores.keys().next().value;r.unitNeedsReview=false;}
  }
 }
 for(const r of rows){delete r._unitGlyph;delete r._unitExact;}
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
  const docs=t.match(/(?:сч[её]т.?фактура.{0,10}№|упд.{0,10}№|№)\s*(\d{3,10}).{0,18}?(\d{1,2})\s+([а-яё]+)\s+(20\d{2})/iu)||t.match(/(?:^|\s)(\d{3,10})\s+(?:[оo][тtr]?[\s_]+|[^\p{L}\d]+)?(\d{1,2})\s+([а-яё]+)\s+(20\d{2})(?=\D|$)/iu);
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
 standard:{columns:[0,.062,.085,.304,.355,.376,.425,.480,.550,.625,.653,.702,.776,.850,.875,.943,1],cut:[2,3,5,6,6,7,7,8,12,13]}
};
function fitColumns(v,kind,w){
 const p=profile[kind],best=[];
 if(kind==='standard'){
  const lefts=v.filter(x=>x>=w*.009&&x<w*.065);
  for(const l of lefts)for(let r=Math.round(w*.898);r<=w*.988;r+=2){
   if(r-l<w*.81)continue;
   const targets=p.columns.map(f=>l+f*(r-l));
   const near=targets.map(t=>v.reduce((a,b)=>Math.abs(b-t)<Math.abs(a-t)?b:a,Infinity));
   // The page edge often resembles a rule. Align to the interior boundaries.
   const score=near.slice(1,-1).reduce((n,x,i)=>n+Math.min(w*.028,Math.abs(x-targets[i+1]))*(i>=3&&i<=12?2:1),0)/24;
   const xs=targets.map((x,i)=>i===16||Math.abs(near[i]-x)>w*.010?x:near[i]);
   if(xs.some((x,i)=>i>0&&x-xs[i-1]<w*.011))continue;
   best.push({sum:score,left:l,right:r,xs});
  }
  return best.sort((a,b)=>a.sum-b.sum)[0]||null;
 }
 const start=v.filter(x=>x/w>=.010&&x/w<=(kind==='standard'?.078:.19)),end=v.filter(x=>x/w>=(kind==='standard'?.927:.78)&&x/w<=.999);
 for(const l of start)for(const r of end){
  const len=r-l;if(len<w*.67)continue;
  const targets=p.columns.map(f=>l+f*len);
  const deltas=targets.map(t=>v.reduce((a,b)=>Math.abs(b-t)<Math.abs(a-t)?b:a,Infinity));
  const errors=deltas.map((x,i)=>Math.abs(x-targets[i]));
  const sum=errors.reduce((n,x,i)=>n+Math.min(x,w*.048)*(kind==='marr'&&i>=3?2:1),0)/errors.length;
  const unique=new Set(deltas).size;

  if(unique<p.columns.length-4)continue;
  best.push({sum,left:l,right:r,xs:targets.map((x,i)=>errors[i]<(kind==='standard'?w*.014:w*.023)?deltas[i]:x)});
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
   const wideNum=wide?[.315,.385,.026,.059]:[.265,.366,.035,.068];
   const readNum=(mode,chars,style)=>read(wideNum[0]*w,wideNum[1]*w,wideNum[2]*h,wideNum[3]*h,ang,mode,chars,style);
   const code=await readNum(7,'ШТПЛWTPNО0123456789','local');
   const d=await read((wide?.435:.421)*w,(wide?.488:.497)*w,(wide?.026:.034)*h,(wide?.059:.069)*h,ang,7,nd,'local');
   let pair=headers(code+' от '+d,kind);
   if(!pair.num){
    const n=compact(await readNum(7,nd,'local')).replace(/\s+/gu,'');
    if(/^0\d{6}$/u.test(n))pair=headers('ШТП'+n+' от '+d,kind);
   }
   if(pair.num)Object.assign(base,pair);
   else {
    const id=await read(.19*w,.61*w,.017*h,.093*h,ang,11);
    Object.assign(base,headers(id+' '+source,kind));
   }
  }
 }
 if(kind==='standard'&&!base.vendor){
  const seller=await read(.235*w,.53*w,h*.058,h*.120,0,6);
  const std=headers(seller+' '+source,'standard');
  Object.assign(base,std);
 }
 if(kind==='standard'&&base.vendor&&(!base.num||!base.date)){
  const region=await read(.193*w,.437*w,h*.035,h*.114,0,6,'','stretch');
  const fixed=headers(region,kind);
  if(fixed.num&&fixed.date){base.num=fixed.num;base.date=fixed.date;}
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
  const goodShape=shape&&shape.sum<w*(kind==='marr'?.027:.018)&&(!lastShape||Math.abs(shape.left-lastShape.left)<.04*w&&Math.abs(shape.right-lastShape.right)<.048*w);
  if(lastShape&&(!goodShape||kind==='standard'))shape=lastShape;
  if(!shape)continue;

  const [ns,ne,us,ue,qs,qe,ps,pe,ss,se]=profile[kind].cut,X=shape.xs;
  const tilt=(a.a+b.a)/2,T=a.y+2.4*k,B=b.y-1.8*k;
  const field=(u,v,mode=7,only='',tight=0,local=false)=>{
   const depth=B-T,height=Math.min(depth,kind==='shanhai'?20*k:30*k);
   const top=tight>=4;
   const t=top?a.y+(tight>=6?1:1.5)*k:tight===1?B-height:tight===2?(T+B-height)/2:T,end=top?Math.min(b.y-1.25*k,a.y+(tight===6?15:tight===7?16:19)*k):tight===2?(T+B+height)/2:B;
   const l=X[u]+(tight===5?(X[v]-X[u])*.31:tight===6?7*k:tight===4||tight===7?2*k:tight?Math.min((X[v]-X[u])*.17,8*k):2.4*k),r=X[v]-(tight===6?2:tight===7?4:top?1.3:tight?2.8:2.4)*k;
   return read(l,r,t,end,tilt,mode,only,tight>=6?'stretch':local?'local':Boolean(only));
  };
  const short=dy<(kind==='shanhai'?24:27)*k;
  const endOfGrid=kind==='standard'&&[2,3,4,5,6,7,8].filter(j=>cols.some(p=>Math.abs(p-X[j])<=w*.012)).length<4;
  const vals=async(u,v,mode,passes)=>{
   const nums=[];
   for(const [psm,tight] of passes){
    const raw=await field(u,v,psm,nd,tight,[3,4,5].includes(tight)),n=numerals(raw,mode);
    if(isPositive(n)&&!nums.includes(n))nums.push(n);
   }
   return nums;
  };
  if((short||kind==='standard')&&rows.length){
   const label=(await read(kind==='standard'?X[1]+1:shape.left+2*k,X[kind==='marr'?5:kind==='shanhai'?7:3]+1*k,T,B,tilt,7,'','local'))+
    (kind==='standard'?' '+await read(X[1]+1,Math.min(X[1]+.135*w,X[3]-2),a.y+1,b.y-1,tilt,7,'','stretch'):'');
   const f=await vals(ss,se,'amount',kind==='standard'?[[7,6],[7,7],[7,4],[7,0],[7,3]]:[[7,0],[7,3],[8,1],[7,2]]);
   const printed=/ит[оo]г[оo]|вс[еee]г[оo]|[кk]\s+оплат/iu.test(compact(label));
   const rawSum=rows.reduce((n,r)=>n+Number(r.sum||'0'),0);
   const sameAsRows=f.some(x=>cents(x)===cents(rawSum))&&rows.every(r=>Number(r.sum)>0);
   if(f.length&&(printed||(kind==='shanhai'&&Math.abs(f[0]-rawSum)<.021)||(endOfGrid&&short&&sameAsRows))){
    if(kind==='standard'){
     const plausible=f.filter(amount=>balanceFlex(rows.map(r=>({...r})),amount));
     expected=plausible.length===1?plausible[0]:f.length===1?f[0]:NaN;
    }else expected=f.find(x=>Math.abs(x-rawSum)<.021)||f[0];
    footer=true;break;
   }
  }
  if(endOfGrid&&rows.length)break;
  if(short&&kind==='marr')continue;
  if(!goodShape&&kind==='shanhai'&&short)continue;
  if(goodShape&&!lastShape)lastShape=shape;
  if(goodShape&&(kind==='shanhai'||kind==='marr'))lastShape=shape;
  const qtys=await vals(qs,qe,'qty',kind==='standard'?[[7,7],[7,6],[7,0],[7,3]]:kind==='marr'?[[7,3],[7,0],[8,1],[7,2]]:[[7,1],[7,0],[8,1],[8,2]]);
  if(kind==='standard'){
   const printed=[];
   for(const tight of [6,7,0]){
    const q=compact(await field(qs,qe,7,nd,tight)).replace(/\s+/gu,'');
    if(/^\d{1,5}[.,]\d{3}$/u.test(q))printed.push(numerals(q,'qty'));
   }
   if(printed.length&&new Set(printed).size===1&&printed[0]>0)qtys.splice(0,qtys.length,printed[0]);
  }
  const prices=await vals(ps,pe,'amount',kind==='standard'?[[7,6],[7,7],[7,5],[7,0]]:kind==='marr'?[[7,3],[7,1],[7,0]]:[[7,1],[7,2],[7,0]]);
  const sums=await vals(ss,se,'amount',kind==='standard'?[[7,6],[7,7],[7,5],[7,0],[7,3],[8,0]]:kind==='marr'?[[7,3],[7,1],[7,0],[8,2]]:[[7,1],[7,2],[7,0],[8,2]]);
  if(kind==='standard'){
   const net=await vals(8,9,'amount',[[7,5],[7,4],[7,0]]),tax=await vals(11,12,'amount',[[7,5],[7,4],[7,0]]);
   const verified=[];
   for(const q of qtys)for(const p of prices)for(const n of net)if(Math.abs(cents(q*p)-cents(n))<=2)
    for(const t of tax){
     const gross=cents(n+t)/100;
     if(sums.includes(gross)&&!verified.some(([a,b])=>a===q&&b===gross))verified.push([q,gross]);
    }
   if(verified.length===1){qtys.splice(0,qtys.length,verified[0][0]);sums.splice(0,sums.length,verified[0][1]);}
   else for(const n of net)for(const t of tax){
    const gross=cents(n+t)/100;
    if(t/n<=.25&&!sums.includes(gross))sums.push(gross);
   }
  }

  let n=qtys[0],v=sums[0],p=prices[0],verified=false,derived=false;
  const matches=[];
  for(const q of qtys)for(const unitPrice of prices)for(const amount of sums)if(Math.abs(cents(q*unitPrice)-cents(amount))<=2)matches.push([q,unitPrice,amount]);
  if(matches.length){[n,p,v]=matches[0];verified=true;}
  if(kind!=='standard'&&!verified&&sums.length&&prices.length){
   const qcalc=sums.flatMap(amount=>prices.map(price=>[Math.round(amount/price),price,amount])).filter(([q,price,amount])=>q>0&&q<10000&&Math.abs(cents(q*price)-cents(amount))<=2);
   if(qcalc.length){[n,p,v]=qcalc[0];derived=true;}
  }
  let name=joinLines(await field(ns,ne,6)),u=unit((await field(us,ue,7,'',kind==='standard'?4:0))+' '+(kind!=='marr'?await field(us-1,us,7,nd,kind==='standard'?7:0,kind==='standard') :''));
  if(kind!=='shanhai'&&!alpha.test(name))name=joinLines(await field(ns,ne,11,'',0,true))||name;
  let unitExact=kind==='standard'&&Boolean(u);
  if(!u&&kind==='standard'){
   const readUnitCode=async (t,z,mode)=>compact(await read(X[us-1]+2.5*k,X[us]-2*k,a.y+t*k,Math.min(a.y+z*k,b.y-1),tilt,mode,'0123456789','tiny')).replace(/\s/gu,'');
   const codes=[];
   for(const [t,z,m] of [[-3,12,7],[-2,14,8],[-3,13,13],[1,11,7],[2,11,7]]){
    const code=await readUnitCode(t,z,m);
    if(/^(?:166|112|778|796|990)$/.test(code))codes.push(unit(code));
   }
   const exact=[...new Set(codes)];
   if(exact.length===1){u=exact[0];unitExact=true;}
   if(!u){
    const label=await read(X[us]+.6*k,Math.min(X[ue]-1,X[us]+25*k),a.y-3*k,Math.min(a.y+14*k,b.y-1),tilt,8,'','tiny');
    u=unit(label);if(u)unitExact=true;
   }

  }
  if(!u&&kind!=='shanhai'){
   const cellWidth=X[ue]-X[us],center=X[us]+cellWidth/2;
   const baseline=B-Math.min(23*k,(B-T)*.48);
   const alt=await read(center-cellWidth*.45,center+cellWidth*.45,baseline,B,tilt,8,'кгКГупакУПАКштШТлЛкорКОРмешМЕШwtynaKkWTYM','local');
   u=unit(alt)||unit(await field(us,ue,8,'',1));
  }
  if(kind==='marr'&&v>0&&!(matches.length||derived)){
   const qtext=await read(X[qe]-23*k,X[qe]-2*k,T,B,tilt,11,nd,'local');
   const pp=await read(X[ps]+1,X[pe]-1,T,B,tilt,11,nd,'local');
   const price=numerals(pp,'amount'),qq=numerals(qtext,'qty');
   const q=price>0?Math.round(v/price):NaN;
   if(q>0&&q<10000&&cents(q*price)===cents(v)){n=q;derived=true;}
   else if(Number.isInteger(qq)&&qq>0&&qq<=99){n=qq;qtys.splice(0,qtys.length,qq);}
   else if(!alpha.test(name)){n=NaN;}
  }
  if(/место\s+хранения|^(?:всего|итого|документ\s+составлен)/iu.test(name)||!alpha.test(name)&&!(kind==='marr'?isPositive(v):isPositive(n)&&isPositive(v)))continue;
  rows.push({name:alpha.test(name)?name:'',qty:isPositive(n)&& (verified||derived||qtys.length===1)?String(n):'',unit:u,sum:isPositive(v)?v.toFixed(2):'',pack:'',review:true,mismatch:kind!=='standard'&&!verified,qtyDerived:derived,
   nameNeedsReview:!alpha.test(name),unitNeedsReview:!u,...(kind==='standard'?{_unitExact:unitExact,
    _unitGlyph:[unitPattern(at,w,a,X[us-1]+2*k,14,k),unitPattern(at,w,a,X[us]+2*k,23,k)]}:{}),_sumCandidates:[...new Set(kind==='standard'?sums:[...sums,...qtys.flatMap(q=>prices.map(p=>cents(q*p)/100))])].slice(0,10)});
  if(kind==='marr'&&b===linesToRead[i+1]&&b.y/h>.91&&!tail&&i>10)break;
 }
 if(kind==='marr'&&!footer){
  const m=text.match(/ит[оo]го\s+с[уy]мма\s*[:=]?\s*([\d ]{3,12})[,. ](\d{2})\b/iu);
  if(m)expected=Number(m[1].replace(/\s/gu,'')+'.'+m[2]);
 }
 if(kind==='standard')recoverRepeatedUnits(rows);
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

// Some transfer acts carry item rows onto the sheet with the grand total.
// Read the actual grid and verify both independent totals (money and quantity).
async function alidiActPage(worker,file,tail,current,onRow){
 const im=await createImageBitmap(file);
 if(im.width<im.height){im.close();return null;}
 const cv=surface(im.width,im.height),{width:w,height:h}=cv;
 const cx=cv.getContext('2d',{willReadFrequently:true});cx.filter='grayscale(1)';cx.drawImage(im,0,0);im.close();
 const {lines,at}=gridGeometry(cv),read=rectifiedReader(worker,cv,current);
 const lines2=lines.filter(q=>tail?q.y/h>.10&&q.y/h<.265:q.y/h>.36&&q.y/h<.91&&q.hits>=56);
 const anchor=tail?lines2.findIndex((q,i)=>q.y/h>.114&&q.y/h<.191&&lines2[i+1]?.y-q.y>.014*h&&lines2[i+1]?.y-q.y<.036*h):
  lines2.findIndex((q,i)=>q.y/h>.405&&q.y/h<.62&&q.y-lines2[i-1]?.y>=.012*h&&q.y-lines2[i-1]?.y<=.026*h&&(i===1||lines2[i-1]?.y-lines2[i-2]?.y>.055*h));
 // Once inside the table, only accept a complete sequence of narrow grid bands.
 if(anchor<0)return null;
 const rows=[];let printed='',printedQty=0,lastShape;
 const stableSlope=tail?lines2.slice(0,5).map(q=>q.a).sort((a,b)=>a-b)[Math.floor(Math.min(lines2.length,5)/2)]:null;
 for(let i=anchor;i<lines2.length-1&&i<anchor+28;i++){
  const a=lines2[i];let b=lines2[i+1];
  if(tail&&rows.length&&b.y-a.y>h*.045)b={...a,y:a.y+Math.min(30,.035*h),a:stableSlope};
  const dy=b.y-a.y;
  if(dy<h*.012||dy>h*.066||Math.abs(a.a-b.a)>.058)break;
  const cols=columnLines(at,w,a,b);
  let score=0,shape=null;
  for(const l of cols.filter(x=>x>.33*w&&x<.44*w)){
   for(const r of cols.filter(x=>x-l>.025*w&&x-l<.045*w)){
    const d=r-l,fit=[0,1,2,3,4,5.5,7,9,10.5].map(f=>{
     const pos=l+d*f;const near=cols.reduce((u,v)=>Math.abs(v-pos)<Math.abs(u-pos)?v:u,Infinity);
     return [pos,Math.abs(near-pos)<=d*.21?near:pos,Math.abs(near-pos)<=d*.21];
    });
    const hits=fit.reduce((n,x,j)=>n+(x[2]?(j===6||j===7||j===8?2:1):0),0);
    const weight=hits-Math.abs(l/w-.38)*5-(lastShape?Math.abs(l-lastShape.xs[0])/d:0);
    if(hits>=8&&weight>score){score=weight;shape={xs:fit.map(x=>x[1]),d,name:Math.max(w*.036,l-8.10*d)};}
   }
  }
  if(!shape&&lastShape)shape=lastShape;
  if(!shape)break;
  const tilt=tail?stableSlope:(a.a+b.a)/2;
  if(tail&&rows.length){
   const footerSlope=tilt;
   const label=compact(await read(shape.xs[0]-w*.16,shape.xs[1]+4,a.y+1,b.y-2,footerSlope,7,'','local'));
   if(!/вс[еe]г[оo]|п[еe]р[еe]д[аa]н[оo]/iu.test(label))break;
   const tries=async (s,e,f)=>{for(const style of ['local',true]){const n=numerals(await read(shape.xs[s]+2,shape.xs[e]-1,a.y+1,b.y-2,footerSlope,7,nd,style),f);if(isPositive(n))return n;}return NaN;};
   const money=await tries(6,7,'amount'),qty=await tries(7,8,'qty');
   if(isPositive(money)&&isPositive(qty)){printed=money.toFixed(2);printedQty=qty;}
   break;
  }
  lastShape=shape;
  const passes=[[7,'local',2],[7,true,2],[8,'local',1]];
  const pick=async(j,k,format,pass)=>{
   const [psm,style,margin]=passes[pass];
   return numerals(await read(shape.xs[j]+margin,shape.xs[k]-margin,a.y+2,b.y-2,tilt,psm,nd,style),format);
  };
  const prices=[],amounts=[],qtys=[];
  const add=(list,x)=>{if(isPositive(x)&&!list.includes(x))list.push(x);};
  for(let pass=0;pass<passes.length;pass++){
   add(prices,await pick(5,6,'amount',pass));add(amounts,await pick(6,7,'amount',pass));add(qtys,await pick(7,8,'qty',pass));
   if(prices.some(price=>qtys.some(q=>amounts.some(v=>cents(q*price)===cents(v)))))break;
  }
  if(tail&&(!prices.length||!amounts.length))continue;
  const u=unit(await read(shape.xs[0]+1,shape.xs[1]-1,a.y+1,b.y-1,tilt,7,'','local'))||unit(await read(shape.xs[0]+1,shape.xs[1]-1,a.y+1,b.y-1,tilt,8,'ШТштКГкгУПАКупак','local'));
  const name=joinLines(await read(shape.name,shape.xs[0]-2,a.y+1,b.y-1,tilt,6));
  const pairs=[];
  for(const p of prices)for(const n of qtys)for(const v of amounts)if(cents(n*p)===cents(v)&&!pairs.some(a=>a.n===n&&a.v===v))pairs.push({n,v});
  let p=pairs.length===1?pairs[0]:null,derived=false;
  if(!pairs.length){
   const possibilities=[];
   for(const price of prices)for(const v of amounts){
    const n=Math.round(v/price);
    if(n>0&&n<10000&&cents(n*price)===cents(v)&&!possibilities.some(a=>a.n===n&&a.v===v))possibilities.push({n,v});
   }
   if(possibilities.length===1){p=possibilities[0];derived=true;}
  }
  rows.push({name:alpha.test(name)?name:'',unit:u,qty:String(p?.n||qtys[0]||''),sum:amounts.length?(p?.v||amounts[0]).toFixed(2):'',review:true,verified:false,_confirmed:Boolean(p),qtyDerived:derived,pack:''});
  onRow?.(rows);
 }
 return {rows,printed,printedQty};
}
export async function scanAlidiContinuation(worker,files,head,current,onProgress){
 const meta=headers(head,'alidi');
 if(!meta.num||files.length!==2||!/акт.{0,12}при[её]ма.{0,13}передачи/isu.test(head))return null;
 onProgress?.({meta,page:1,rows:[]});
 const first=await alidiActPage(worker,files[0],false,current,rows=>onProgress?.({meta,page:1,rows}));
 if(!first?.rows.length)return null;
 onProgress?.({meta,page:2,rows:first.rows});
 const last=await alidiActPage(worker,files[1],true,current,rows=>onProgress?.({meta,page:2,rows:[...first.rows,...rows]}));
 if(!last?.rows.length)return null;
 const rows=[...first.rows,...last.rows];
 const ok=Boolean(last.printed)&&rows.every(r=>r._confirmed)&&cents(rows.reduce((n,r)=>n+Number(r.sum),0))===cents(Number(last.printed))&&rows.reduce((n,r)=>n+Number(r.qty),0)===last.printedQty;
 return {...meta,rows,expected:last.printed,incomplete:!ok,pairNeedsReview:ok,notice:ok?'Листы «АЛИДИ» сошлись по количеству и сумме. Подтвердите, что они от одной накладной.':'Листы «АЛИДИ» прочитаны частично. Сверьте позиции и печатный итог.'};
}
