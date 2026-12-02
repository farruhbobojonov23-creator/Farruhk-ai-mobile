/* RED ELITE — shared vector A4 renderer for app download and Google Drive.
 * Based on the approved blank grid. Content determines row heights; no clipping. */
import PDFDocument from 'pdfkit';
import {recipeSections} from './recipe-word.js';
import {recipeAllergenMatrix} from './public/ttk-allergens.js';
import {regulatoryBasis} from './public/recipe-math.js';
const regular=new URL('./node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf',import.meta.url).pathname;
const bold=new URL('./node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf',import.meta.url).pathname;
const val=v=>v==null||v===''?'—':String(v);
const num=v=>v==null||v===''||!Number.isFinite(Number(v))?'—':Number(v).toLocaleString('ru-RU',{maximumFractionDigits:2});
const overflow=()=>Object.assign(new Error('RED ELITE: ТТК не помещается на один читаемый лист А4. Сократите повторяющиеся описания; данные сохранены.'),{status:422,code:'TTK_A4_TOO_DENSE'});
export function redElitePdf(input){
 const {recipe:r,sections,nutrition}=recipeSections(input);
 const parsed=new Date(r.cardDate||'');
 const stamp=Number.isFinite(parsed.getTime())?parsed:new Date('2000-01-01T00:00:00Z');
 const doc=new PDFDocument({size:'A4',margin:0,bufferPages:true,info:{Title:'ТТК — '+r.name,Author:'FARRUH AI',CreationDate:stamp,ModDate:stamp}});
 doc.registerFont('r',regular);doc.registerFont('b',bold);
 const P=595.276,H=841.89,X=13,W=P-26,G=5;
 const C={red:'#D40B25',dark:'#580813',ink:'#172334',line:'#A2A9B5',pale:'#FBE8EA',alt:'#F6F7F9',white:'#FFFFFF'};
 const ingredientRows=(r.ingredients||[]).map((i,n)=>[String(n+1),val(i.name),num(i.grossGrams),num(i.grams)]);
 while(ingredientRows.length<12)ingredientRows.push([String(ingredientRows.length+1),'','','']);
 const ingredients=[['№','Наименование сырья','Брутто, г','Нетто, г'],...ingredientRows];
 const yieldText=num(r.netYieldGrams)+' г'+(r.pieces?' / '+num(r.pieces)+' шт.':'');
 const storage=val(r.storage);
 const term=storage.match(/\d+(?:[.,]\d+)?\s*(?:час(?:а|ов)?|ч\.?|сут(?:ок|ки)?|дн(?:ей|я)?|день)(?![а-я])/i)?.[0];
 const temp=storage.match(/\+?\d+(?:[.,]\d+)?\s*(?:…|\.\.\.|–|—|-|до)\s*\+?\d+(?:[.,]\d+)?\s*°?\s*[СC]/i)?.[0];
 const matrix=recipeAllergenMatrix(r);
 const allergenRows=matrix.groups.filter(g=>g.checked||g.possible||g.manual).map(g=>[g.name,g.checked?(g.confirmed?'Маркировка':'По составу'):g.possible?'Уточнить':'Отметка вручную: нет']);
 if(!allergenRows.length)allergenRows.push(['Не выявлены по составу','Сверить маркировку']);
 allergenRows.push(['Остальные','Отсутствие не подтверждено']);
 while(allergenRows.length<6)allergenRows.push(['','']);
 const values=[['Энергия, ккал',nutrition.kcal],['Энергия, кДж',nutrition.kcal==null?null:Number(nutrition.kcal)*4.184],['Белки, г',nutrition.protein],['Жиры, г',nutrition.fat],['Углеводы, г',nutrition.carbs]];
 const per=(v)=>v!=null&&Number(r.netYieldGrams)>0?num(Number(v)*Number(r.netYieldGrams)/100):'—';
 const hasReference=(r.ingredients||[]).some(i=>i.nutritionOrigin==='reference');
 const notes=[hasReference?'КБЖУ ориентировочные: сверить этикетки.':'',matrix.note,regulatoryBasis].filter(Boolean).join(' ');
 function wrap(v,w,f,b=false){
  doc.font(b?'b':'r').fontSize(f);
  let out=[];
  for(const p of String(v??'').split('\n')){
   let line='';
   for(const word of p.split(/\s+/).filter(Boolean)){
    if(doc.widthOfString(line?line+' '+word:word)<=w){line=line?line+' '+word:word;continue}
    if(line){out.push(line);line=''}
    for(const ch of word){if(line&&doc.widthOfString(line+ch)>w){out.push(line);line=''}line+=ch}
   }
   out.push(line||' ');
  }
  return out;
 }
 function text(lines,x,y,w,f,b=false,color=C.ink,center=false){
  doc.font(b?'b':'r').fontSize(f).fillColor(color);
  for(let i=0;i<lines.length;i++){
   const line=lines[i],dx=center?Math.max(0,(w-doc.widthOfString(line))/2):0;
   doc.text(line,x+dx,y+i*f*1.14,{width:w,lineBreak:false});
  }
 }
 function grad(x,y,w,h,radius=6){
  const g=doc.linearGradient(x,y,x+w,y);g.stop(0,C.dark).stop(.46,'#CD0B25').stop(1,C.dark);
  doc.roundedRect(x,y,w,h,radius).fill(g);
 }
 function rowTable(rows,x,y,w,s,draw,shares,minRow=0,stretch=0){
  let yy=y;
  for(let i=0;i<rows.length;i++){
   const header=i===0,f=(header?7.7:7.45)*s,pad=.9*s;
   const ratio=rows[i].length===1?[1]:shares;
   const cells=rows[i].map((v,j)=>wrap(v,w*ratio[j]-2*pad,f,header));
   const h=Math.max((header?13:minRow||12)*s,...cells.map(l=>l.length*f*1.14+2*pad))+(header?0:stretch/Math.max(1,rows.length-1));
   if(draw){let xx=x;for(let j=0;j<cells.length;j++){
    const cw=w*ratio[j];
    doc.rect(xx,yy,cw,h).lineWidth(.4).fillAndStroke(header?C.pale:i%2===0?C.alt:C.white,C.line);
    text(cells[j],xx+pad,yy+pad,cw-2*pad,f,header,C.ink,header);
    xx+=cw;
   }}
   yy+=h;
  }
  return yy-y;
 }
 function box(b,x,y,w,s,draw,atLeast=0){
  const [n,title,rows,shares,minRow,foot]=b;
  const f=8.8*s,labels=wrap(title,w-29*s,f,true),bh=Math.max(20*s,labels.length*f*1.14+7*s);
  const th=rowTable(rows,x,y+bh,w,s,false,shares,minRow);
  const footLines=foot?wrap(foot,w-10*s,8*s,true):[];
  const fh=foot?Math.max(19*s,footLines.length*9.52*s+6*s):0;
  const h=Math.max(atLeast,bh+th+fh);
  if(draw){
   doc.roundedRect(x,y,w,h,6).lineWidth(.8).fillAndStroke(C.white,C.red);
   doc.save().roundedRect(x,y,w,h,6).clip();
   grad(x,y,w,bh,5);
   text([String(n)],x+6*s,y+5*s,16*s,12*s,true,C.white);
   text(labels,x+25*s,y+(bh-labels.length*f*1.14)/2,w-29*s,f,true,C.white);
   const stretch=h-bh-th-fh;
   rowTable(rows,x,y+bh,w,s,true,shares,minRow,stretch);
   const end=y+bh+th+stretch;
   if(foot){doc.rect(x,end,w,fh).lineWidth(.4).fillAndStroke(C.pale,C.line);text(footLines,x+5*s,end+3*s,w-10*s,8*s,true);}
   doc.restore();
   doc.roundedRect(x,y,w,h,6).lineWidth(.8).stroke(C.red);
  }
  return h;
 }
 const opt=v=>v==null?'':String(v);
 const a=[1,'ОБЛАСТЬ ПРИМЕНЕНИЯ',[['Параметр','Сведения'],['Предприятие',opt(r.projectName)],['Подразделение',opt(r.subdivision)],['Область реализации',val(sections[0][1][0][0])]], [.31,.69],10];
 const b=[2,'ТРЕБОВАНИЯ К КАЧЕСТВУ СЫРЬЯ',[['Показатель','Требование'],['ГОСТ / ТУ / ТР ТС',opt(r.rawStandards)],['Документы качества',opt(r.rawDocuments)],['Условия приёмки',val(sections[1][1][0][0])]], [.31,.69],10];
 const c=[3,'РЕЦЕПТУРА',ingredients,[.09,.51,.20,.20],15,'Выход готового блюда (нетто), г: '+yieldText];
 const d=[4,'ТЕХНОЛОГИЧЕСКИЙ ПРОЦЕСС',[['Этап','Операция','Режим'],...[r.preparation,r.forming||r.technology,r.serving,r.processStep4,r.processStep5,r.processStep6].map((v,i)=>[String(i+1),opt(v),opt(r['processRegime'+(i+1)])])],[.12,.72,.16],10];
 const e=[5,'ОФОРМЛЕНИЕ, ПОДАЧА, РЕАЛИЗАЦИЯ И ХРАНЕНИЕ',[['Параметр','Требование'],['Оформление и подача','См. раздел 4'],['Реализация',storage],['Температура хранения',temp||'Уточнить'],['Срок годности',term||'Подтвердить'],['Транспортирование',opt(r.transport)]], [.32,.68],10];
 const f=[6,'ПОКАЗАТЕЛИ КАЧЕСТВА И БЕЗОПАСНОСТИ',[['Показатель','Характеристика'],['Внешний вид',val(r.appearance)],['Консистенция',opt(r.consistency)],['Цвет',opt(r.color)],['Вкус',val(r.taste)],['Запах',opt(r.smell)],['Микробиология',opt(r.microbiology)],['Иные показатели',val(r.safety)]],[.32,.68],10];
 const n=[7,'ПИЩЕВАЯ ЦЕННОСТЬ',[['Показатель','На 100 г','На порцию'],...values.map(([label,v])=>[label,num(v),per(v)])],[.46,.27,.27],10];
 const al=[8,'АЛЛЕРГЕНЫ',[['Аллерген','Наличие'],...allergenRows],[.58,.42],10];
 const eq=[9,'ОБОРУДОВАНИЕ И КОНТРОЛЬ',[['Оборудование / инвентарь','Контрольный параметр / допустимое значение'],...['','2','3'].map(k=>[opt(r['equipment'+k]),opt(r['controlParameters'+k])])],[.46,.54],10];
 function page(s,draw=false,extra=0){
  let y=9,half=(W-G)/2;
  if(draw){
   doc.rect(0,0,P,H).fill(C.white);
   doc.roundedRect(9,9,P-18,H-18,10).lineWidth(1).stroke(C.red);
   grad(9,y,P-18,62,10);
   doc.polygon([25,y+17],[38,y+11],[51,y+17],[38,y+23]).fill(C.white);
   doc.polygon([30,y+29],[43,y+23],[56,y+29],[43,y+35]).fill(C.white);
   text(['FARRUH AI'],60,y+8,140,20,true,C.white);
   text(['КУЛИНАРНЫЕ СТАНДАРТЫ'],60,y+34,140,7.5,true,C.white);
   doc.moveTo(208,y+11).lineTo(208,y+51).lineWidth(.5).stroke('#F7848D');
   text(['ТЕХНИКО-ТЕХНОЛОГИЧЕСКАЯ','КАРТА (ТТК)'],220,y+9,275,13.5,true,C.white,true);
   for(let i=0;i<3;i++)doc.polygon([P-102+i*13,y+62],[P-66+i*13,y],[P-60+i*13,y],[P-96+i*13,y+62]).fill('#F65A6C');
  }
  y+=69;
  const mw=W*.70,aw=W-mw-G;
  const meta=[['№ ТТК: '+val(r.cardNumber),'Дата разработки: '+val(r.cardDate)],['Наименование блюда: '+val(r.name)],['Предприятие: '+val(r.projectName)]];
  const left=rowTable(meta,X,y,mw,s,false,[.65,.35],13);
  const approval=[['УТВЕРЖДАЮ'],['Должность / Ф.И.О. '+val(r.approver)],['Подпись / дата: __________']];
  const right=rowTable(approval,X+mw+G,y,aw,s,false,[1],13);
  if(draw){rowTable(meta,X,y,mw,s,true,[.65,.35],13,Math.max(0,right-left));rowTable(approval,X+mw+G,y,aw,s,true,[1],13,Math.max(0,left-right))}
  y+=Math.max(left,right)+G;
  const pair=Math.max(box(a,X,y,half,s,false),box(b,X+half+G,y,half,s,false));
  if(draw){box(a,X,y,half,s,true,pair);box(b,X+half+G,y,half,s,true,pair)}
  y+=pair+G;
  const ch=box(c,X,y,half,s,false),dh=box(d,X+half+G,y,half,s,false),eh=box(e,X+half+G,y+dh+G,half,s,false);
  const middle=Math.max(ch,dh+G+eh)+extra;
  if(draw){box(c,X,y,half,s,true,middle);box(d,X+half+G,y,half,s,true,dh);box(e,X+half+G,y+dh+G,half,s,true,middle-dh-G)}
  y+=middle+G;
  // Wider quality cells keep safety descriptions readable.
  const fw=(W-2*G)*.46,nw=(W-2*G)*.30,aw2=W-2*G-fw-nw;
  const triple=Math.max(box(f,X,y,fw,s,false),box(n,X+fw+G,y,nw,s,false),box(al,X+fw+nw+2*G,y,aw2,s,false));
  if(draw){box(f,X,y,fw,s,true,triple);box(n,X+fw+G,y,nw,s,true,triple);box(al,X+fw+nw+2*G,y,aw2,s,true,triple)}
  y+=triple+G;
  y+=box(eq,X,y,W,s,draw)+4;
  const note=wrap(notes,W-8,6.5*s);
  if(draw)text(note,X+4,y,W-8,6.5*s,false);
  y+=note.length*6.5*s*1.19+5;
  const footerH=25;
  if(draw){grad(9,y,P-18,footerH,8);text(wrap('Разработал: '+val(r.chef),W*.32,8*s,true),X+4,y+5,W*.32,8*s,true,C.white);text(['Подпись: __________   Дата: __________'],X+W*.34,y+5,W*.46,7.4*s,true,C.white);text(['FARRUH AI'],X+W*.83,y+5,W*.16,7.4*s,true,C.white,true);}
  return y+footerH;
 }
 let scale=1;
 if(page(scale)>H-10){let lo=.86,hi=1;if(page(lo)>H-10)throw overflow();for(let i=0;i<20;i++){let m=(lo+hi)/2;if(page(m)<=H-10)lo=m;else hi=m}scale=lo;}
 const extra=Math.max(0,H-10-page(scale));
 doc.ttkLayoutScale=scale;doc.ttkLayoutHeight=page(scale,false,extra);
 page(scale,true,extra);
 if(doc.bufferedPageRange().count!==1)throw overflow();
 return doc;
}
