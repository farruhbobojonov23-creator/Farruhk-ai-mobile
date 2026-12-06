import {clean,number} from './journal-core.mjs?v=5';
import {standardSeller} from './scan-virgo.mjs?v=3';
const months='января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ');
const rub=(s)=>number(clean(s).replace(/\s/gu,''));
const moneyEq=(a,b)=>Math.abs(a-b)<.021;
const nd='0123456789., ';
const norm=s=>clean(s).replace(/\s+/gu,' ').replace(/^[|_]+|[|_]+$/gu,'').trim();
const isAlidi=s=>/алиди\s*про[фр]|(?:@|\.)alidi\.ru|электронный\s+упд.*(?:подписать|необходимо)/isu.test(s);
export function layoutNotice(s,landscape){
 if(!landscape)return '';
 const t=norm(s);
 if(/всего\s+передано|(?:меркурий.*многооборотн|многооборотн.*меркурий)/iu.test(t)&&!/акт\s+при[её]ма|сч[её]т.?фактура/iu.test(t))
  return 'Это лист с итогом без товаров. Добавьте первую страницу с перечнем позиций.';
 if(/стр\.?\s*1\s*из\s*[2-9]/iu.test(t)||isAlidi(t)&&/акт\s+при[её]ма|сч[её]т.?фактура/iu.test(t))
  return 'На фото только часть документа. Для проверки всех товаров и итоговой суммы нужны остальные страницы.';
 return '';
}
export function layoutType(s,kind=''){
 if(kind==='marr'||/(?:марр|mapp)\s*(?:р[оуo]сси[яи])|(?:wms\s*new|реализация\s*№\s*\d+prr)/iu.test(s))return 'marr';
 if(kind==='upd'||/шанхай[\s«"»—-]*торг|ш[тг]п[0о]?\d{5,}/iu.test(s))return 'shanhai';
 if(/восток[\s«"»—-]*запад|товарно.транспортная\s+накладная/iu.test(s))return 'east';
 if(kind==='virgo'||standardSeller(s))return 'standard';
 return '';
}
function parseHead(s,type){
 const t=norm(s);
 if(type==='standard'){
  const m=t.match(/(\d{3,10})\s*[„,.«»оoтt|и]*(?:от)?\s*(\d{1,2})\s+([а-яё]+)\s+(20\d{2})/iu);
  if(m){
   const mo=months.indexOf(m[3].toLowerCase())+1;
   if(mo)return {num:m[1],date:[m[4],String(mo).padStart(2,'0'),m[2].padStart(2,'0')].join('-')};
  }
 }
 const patterns={
  east:/\d{8,13}\s*\/\s*\d{1,4}/u,shanhai:/(?:ШТП|ШТЛ|WTP|LUTI)\s*[0О]?\d{6,9}/iu,marr:/\d{2}\s*[PР][RРP]{1,2}\s*\d{5,9}/iu
 };
 const match=patterns[type]&&t.match(patterns[type]);
 if(!match)return {};
 const d=t.slice(match.index+match[0].length).match(/(\d{2})[.,/](\d{2})[.,/](20\d{2})/u)||t.match(/(\d{2})[.,/](\d{2})[.,/](20\d{2})/u);
 const num=match[0].toUpperCase().replace(/\s/gu,'').replace(/^(?:ШТЛ|WTP|LUTI)/u,'ШТП').replace('ШТПО','ШТП0');
 return {num,date:d?[d[3],d[2],d[1]].join('-'):''};
}
const bounds={
 // Fractions of the photo width identify the relevant columns of these forms.
 shanhai:{first:[.35,.425],pair:[8,24],name:[.126,.232],qty:[.378,.426],sum:[.736,.813],price:[.518,.551],unit:[.31,.366],header:[.23,.53,.065,.110],bottom:.76},
 east:{first:[.29,.39],pair:[12,26],name:[.123,.325],qty:[.603,.672],sum:[.525,.592],unit:[.39,.479],header:[.559,.872,.045,.15],bottom:.49},
 marr:{first:[.311,.362],pair:[17,40],name:[.203,.433],qty:[.568,.643],sum:[.818,.969],price:[.728,.815],unit:[.443,.482],header:[.55,.96,.035,.102],bottom:.998},
 standard:{first:[.219,.33],pair:[10,23],name:[.142,.317],qty:[.436,.477],sum:[.747,.819],price:[.487,.542],ex:[.55,.614],unit:[.361,.411],header:[.224,.449,.031,.093],bottom:.46},
};
export function peaks(g,w,h){
 const image=g.getImageData(0,0,w,h).data;
 const at=(x,y)=>image[(y*w+x)*4];const u=h/2048;
 const xs=Array.from({length:112},(_,i)=>Math.round(w*(.09+.79*i/111)));
 const result=[];
 for(let j=-31;j<=31;j++){
  const a=j*.0028;
  const dy=xs.map(x=>Math.round((x-w/2)*a));
  const start=Math.floor(h*.13),stop=Math.floor(h*.995);
  for(let y=start;y<stop;y+=1){
   let hits=0;
   for(let i=0;i<xs.length;i++){
    const x=xs[i],yy=y+dy[i],v=at(x,yy);
    if(v<185&&Math.max(at(x,yy-4),at(x,yy+4))-v>26)hits++;
   }
   if(hits>=65)result.push({y,a,hits});
  }
 }
 const passed=[];
 for(const p of result.sort((a,b)=>b.hits-a.hits)){
  if(!passed.some(q=>Math.abs(p.y-q.y)<6*u))passed.push(p);
 }
 return passed.sort((a,b)=>a.y-b.y);
}
const baseName=(s)=>norm(s).replace(/^рабовые(?=\s+палочки)/iu,'Крабовые')
 .replace(/^Рорель(?=\s+радужная)/iu,'Форель').replace(/\[rim(?=\s+С)/iu,'Trim').replace(/тищевая(?=\s+рыбная)/iu,'пищевая')
 .replace(/ПЕБЕДИ(?=\s+СУШИ)/iu,'ЛЕБЕДИ').replace(/золеной(?=\s+карамели)/iu,'солёной')
 .replace(/(\d)\s*(?:Kr|кт|кr|xr)(?=\s|[.,]|$)/giu,'$1 кг');
const isFooter=s=>/всего|итого|к\s+оплате|по накладной/iu.test(s);
const oneUnit=s=>{
 const t=norm(s).toLowerCase();
 return /166|кг|kr|кr/u.test(t)?'кг':/796|шт|ш[тr]/u.test(t)?'шт':/990|778|упак|меш/u.test(t)?'уп':/112|^л$/u.test(t)?'л':'';
};
export async function scanMoreLayouts(worker,file,source,kind,current=()=>true){
 const type=layoutType(source,kind);if(!type)return null;
 const b=await createImageBitmap(file);
 try{
  if(b.width>b.height)return null;
  const w=b.width,h=b.height,u=h/2048;const cfg={...bounds[type]};
  const cvs=document.createElement('canvas');cvs.width=w;cvs.height=h;
  const g=cvs.getContext('2d',{willReadFrequently:true});g.filter='grayscale(1)';g.drawImage(b,0,0);
  const pts=peaks(g,w,h);
  const i=pts.findIndex((p,i)=>i>1&&p.y/h>=cfg.first[0]&&p.y/h<=cfg.first[1]&&
   (p.y-pts[i-1].y)/u>=cfg.pair[0]&&(p.y-pts[i-1].y)/u<=cfg.pair[1]&&
   (p.y-pts[i-2].y)/u>=((type==='marr')?53:74)&&Math.abs(p.a-pts[i-1].a)<.023);
  const lines=i<0?[]:pts.slice(i).filter(q=>q.y/h<=cfg.bottom);
  if(type==='east'&&lines.length===2)lines.push({y:lines.at(-1).y+37*u,a:lines.at(-1).a});
  if(lines.length<3)return null;
  const read=async([l,r],top,bottom,mode=7,only='',tilt=0)=>{
   if(!current())throw Error('cancelled');
   const k=3,dx=(r-l)*w,dy=bottom-top;
   const c=document.createElement('canvas');c.width=Math.ceil(dx*k)+36;c.height=Math.ceil(dy*k)+36;
   const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
   x.beginPath();x.rect(18,18,dx*k,dy*k);x.clip();
   x.setTransform(k,-tilt*k,0,k,18-k*l*w,18-k*top+tilt*k*w/2);
   x.imageSmoothingQuality='high';x.drawImage(b,0,0);
   const raw=x.getImageData(0,0,c.width,c.height);
   for(let j=0;j<raw.data.length;j+=4){
    const r=raw.data[j],g=raw.data[j+1],bl=raw.data[j+2];
    const gray=bl-r>20?Math.max(215,bl):.23*r+.55*g+.22*bl;
    raw.data[j]=raw.data[j+1]=raw.data[j+2]=Math.max(0,Math.min(255,gray*1.29-27));
   }
   for(let y=18;y<c.height-18;y++){
    let n=0;for(let v=18;v<c.width-18;v++)n+=raw.data[(y*c.width+v)*4]<134;
    if(n>(c.width-36)*.61)for(let v=18;v<c.width-18;v++){const j=(y*c.width+v)*4;raw.data[j]=raw.data[j+1]=raw.data[j+2]=255;}
   }
   if(only&&type!=='standard'){
    for(let v=18;v<c.width-18;v++){
     let n=0;for(let y=18;y<c.height-18;y++)n+=raw.data[(y*c.width+v)*4]<145;
     if(n>(c.height-36)*.72)for(let y=18;y<c.height-18;y++){const j=(y*c.width+v)*4;raw.data[j]=raw.data[j+1]=raw.data[j+2]=255;}
    }
    const a=new Uint32Array((c.width+1)*(c.height+1)),stride=c.width+1;
    for(let y=0;y<c.height;y++){
     let s=0;for(let v=0;v<c.width;v++){s+=raw.data[(y*c.width+v)*4];a[(y+1)*stride+v+1]=a[y*stride+v+1]+s;}
    }
    for(let y=18;y<c.height-18;y++)for(let v=18;v<c.width-18;v++){
     const l=Math.max(0,v-19),r=Math.min(c.width,v+20),t=Math.max(0,y-13),b=Math.min(c.height,y+14);
     const mean=(a[b*stride+r]-a[t*stride+r]-a[b*stride+l]+a[t*stride+l])/((b-t)*(r-l));
     const j=(y*c.width+v)*4,vv=Math.max(0,Math.min(255,255-6*(mean-raw.data[j]-7)));
     raw.data[j]=raw.data[j+1]=raw.data[j+2]=vv;
    }
   }
   x.putImageData(raw,0,0);await worker.setParameters({tessedit_pageseg_mode:mode,tessedit_char_whitelist:only});
   return clean((await worker.recognize(c)).data.text);
  };
  const [h0,h1,y0,y1]=cfg.header;
  const htext=await read([h0,h1],h*y0,h*y1,6,'',lines[0].a);
  const hl=parseHead(htext,type),fromDoc=parseHead(source,type);
  const head={num:hl.num||fromDoc.num||'',date:hl.date||fromDoc.date||''};
  let vendor=type==='marr'?'МАРР РУССИЯ':type==='east'?'Восток-Запад':type==='shanhai'?'Шанхай-Торг':standardSeller(source);
  if(type==='standard'){
   vendor=standardSeller(await read([.25,.57],h*.058,h*.130,6))||vendor;
   if(vendor==='ВЕСТА'){
    Object.assign(cfg,{qty:[.423,.460],sum:[.739,.788],price:[.477,.525],ex:[.532,.594]});
   }else if(vendor==='ИП Чистякова И. Ю.'){
    Object.assign(cfg,{name:[.128,.316],qty:[.437,.474],sum:[.756,.825],unit:[.365,.415]});
   }
  }
  if(!vendor)return null;
  const base={...head,vendor,expected:'',rows:[],ttn:type==='east'};
  const rows=[];
  for(let j=0;j<Math.min(lines.length-1,26);j++){
   const a=lines[j],bb=lines[j+1],height=(bb.y-a.y)/u;
   if(height<12)continue;
   if(height>160)return base;
   const t=a.y+2*u,z=bb.y-2*u,slope=(a.a+bb.a)/2;
   const cell=(col,psm=7,only='',delta=0,short=0)=>read(cfg[col].map(x=>x+delta),t,short?Math.min(z,t+short*u):z,psm,only,slope);
   const k=norm(await cell('name',6));
   if(type==='marr'&&height<37&&!/итого/iu.test(k)&&j<lines.length-3)continue;
   const expected=rows.reduce((s,r)=>s+number(r.sum),0);
   let sumText=await cell('sum',7,nd,0,type==='standard'?26:0);
   let sum=rub(sumText);
   if(!(sum>0)){
    sumText=await cell('sum',8,nd,.002);sum=rub(sumText);
   }
   const suffixes=sumText.match(/\d[\d ]*[.,]\d{1,2}(?!\d)/gu)||[];
   const totalCandidates=[sum,...suffixes.flatMap(s=>s.split(' ').map((_,i,a)=>rub(a.slice(i).join(' '))))];
   const mightTotal=type==='marr'?j>=lines.length-3:isFooter(k)||height<29||type==='east'&&j===1;
   if(rows.length&&mightTotal&&totalCandidates.some(x=>moneyEq(x,expected))){
    if(type==='marr'||type==='east'||type==='shanhai'||isFooter(k)||!clean(await cell('qty',7,nd,0,25)))
     return {...base,rows,expected:expected.toFixed(2)};
   }
   if(isFooter(k))return base;
   if(!/[\p{L}]{3,}/u.test(k))return base;
   let qty=rub(await cell('qty',7,nd,0,type==='standard'?25:0));
   if(!(qty>0))qty=rub(await cell('qty',8,nd,.002));
   let unit=oneUnit(await cell('unit',7,'',0,type==='standard'?18:0));
   if(type==='east'&&!unit&&/форель|филе/iu.test(k))unit='кг';
   if(type==='shanhai'&&!unit)unit=oneUnit(await read([.30,.367],Math.max(t,z-30*u),z,7,'',slope));
   let derived=false;
   if(type==='marr'||type==='shanhai'){
    const price=rub(await cell('price',7,nd));
    if(price>0&&qty>0&&(!(sum>0)||moneyEq(qty*price,sum)))sum=Math.round(qty*price*100)/100;
    if(price>0&&sum>0&&!moneyEq(qty*price,sum)){
     const q=Math.round(sum/price);
     if(q>0&&moneyEq(q*price,sum)){qty=q;derived=true;}else if(!Number.isFinite(qty)||qty*price!==sum)qty=NaN;
    }
   }else if(type==='standard'&&unit!=='кг'){
    const ex=rub(await cell('ex',7,nd,0,25)),pu=rub(await cell('price',7,nd,0,25));
    if(ex>0&&pu>0&&(!Number.isFinite(qty)||Math.abs(ex-qty*pu)>.05)){
     const q=Math.round(ex/pu);
     if(q>0&&Math.abs(q*pu-ex)<.055){qty=q;derived=true;}
    }
    if(ex>0&&(!(sum>ex)||sum>1.26*ex)){
     const vatCell=vendor==='ВЕСТА'?[.680,.735]:[.704,.753];
     const vat=rub(await read(vatCell,t,Math.min(z,t+25*u),7,nd,slope));
     if(vat>0&&vat<ex*.26)sum=Math.round((ex+vat)*100)/100;
    }
   }
   if(!(sum>0))return base;
   if(type==='standard'&&!derived&&qty>=1000&&Number.isInteger(qty/1000)){qty=NaN;}
   const name=baseName(k).replace(/\|/gu,' ').replace(/\s+/gu,' ')
    .replace(/кареный(?=\s+\d)/iu,'жареный').replace(/^Зодоросли(?=\s+НОРИ)/iu,'Водоросли')
    .replace(/\b(?:yn|уп)\/(\d+(?:[.,]\d+)?)n(?=\s|$)/iu,'уп/$1 л')
    .replace(/^жи сыр(?=\s+["«]Креметте)/iu,'Творожный сыр');
   rows.push({name,qty:qty>0?String(qty):'',unit,sum:String(sum),pack:'',review:true,qtyDerived:derived,unitNeedsReview:!unit});
  }
  return base;
 }finally{b.close();await worker.setParameters({tessedit_pageseg_mode:11,tessedit_char_whitelist:''}).catch(()=>{});}
}
