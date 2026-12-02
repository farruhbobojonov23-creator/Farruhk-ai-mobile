import PDFDocument from 'pdfkit';
import {recipeSections} from './recipe-word.js';
import {regulatoryBasis,lossFromWeights} from './public/recipe-math.js';
import {recipeAllergenMatrix} from './public/ttk-allergens.js';
const font=new URL('./node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf',import.meta.url).pathname;
const bold=new URL('./node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf',import.meta.url).pathname;
const safe=v=>v==null||v===''?'—':String(v);
const fmt=v=>v==null||v===''?'—':Number.isFinite(Number(v))?Number(v).toLocaleString('ru-RU',{maximumFractionDigits:3}):String(v);
export const isSushiBeri=r=>r?.projectId==='sushi-beri'||/суши[\s-]*бери|sushi[\s-]*beri/i.test(String(r?.projectName||''));
export function redCardData(input){
 const {recipe:r,sections,nutrition}=recipeSections(input);
 const loss=i=>lossFromWeights(i.grossGrams,i.grams);
 const ingredients=[['№','Ингредиент (сырьё, п/ф)','Брутто, г','Нетто, г','Отходы, %'],
 ...(r.ingredients||[]).map((i,n)=>[String(n+1),safe(i.name),fmt(i.grossGrams),fmt(i.grams),fmt(loss(i))])];
 const groups=recipeAllergenMatrix(r).groups;
 const allergens=groups.map(g=>[(g.checked?'✓':g.possible?'?':'□')+' '+g.name]);
 const notes=[];
 if((r.ingredients||[]).some(i=>i.nutritionOrigin==='reference'))notes.push('КБЖУ ориентировочные — сверить с этикетками.');
 if(r.status!=='ready'||['protein','fat','carbs','kcal'].some(k=>nutrition[k]==null))notes.push('Есть непроверенные или незаполненные сведения.');
 const term=String(r.storage||'').match(/\d+(?:[.,]\d+)?\s*(?:час(?:а|ов)?|ч\.?|сут(?:ок|ки)?|дн(?:ей|я)?|день)(?![а-я])/i)?.[0];
 const temp=String(r.storage||'').match(/\+?\d+(?:[.,]\d+)?\s*(?:…|\.\.\.|–|—|-|до)\s*\+?\d+(?:[.,]\d+)?\s*°?\s*[СC]/i)?.[0];
 return {recipe:r,meta:[['Блюдо',safe(r.name),'ТТК №',safe(r.cardNumber)],['Категория',safe(r.category),'Дата',safe(r.cardDate)],['Организация',safe(r.projectName||'Суши Бери, Мурманск'),'Выход',fmt(r.netYieldGrams)+' г'+(r.pieces?' / '+fmt(r.pieces)+' шт.':'')]],scope:sections[0][1],raw:sections[1][1],ingredients,process:sections[3][1],storage:[['Оформление / подача','Согласно разделу 4 и рецептуре.'],['Реализация / хранение',safe(r.storage)],['Срок годности',term||'Не указан — подтвердить'],['Температура',temp||'Не указана — подтвердить']],quality:sections[5][1],nutrition:sections[6][1],allergens,notes,signatures:[['Разработал',safe(r.chef),'Подпись / дата','____________'],['Утверждаю',safe(r.approver),'Подпись / дата','____________']]};
}
export function sushiBeriRedPdf(input){
 const d=redCardData(input),doc=new PDFDocument({size:'A4',margin:0,bufferPages:true,info:{Title:'ТТК — '+d.recipe.name,Author:'FARRUH AI'}});
 doc.registerFont('regular',font);doc.registerFont('bold',bold);
 const X=22,W=551,G=4,H=841.89,C={red:'#C6000B',dark:'#AA0009',ink:'#202020',line:'#D1B6B6',pale:'#FCE8E8',white:'#FFFFFF'};
 function wrap(value,w,f,heavy=false){doc.font(heavy?'bold':'regular').fontSize(f);const out=[];for(const p of safe(value).split('\n')){let line='';for(const word of p.split(/\s+/).filter(Boolean)){const next=line?line+' '+word:word;if(doc.widthOfString(next)<=w){line=next;continue}if(line)out.push(line);line='';for(const char of word){if(line&&doc.widthOfString(line+char)>w){out.push(line);line=''}line+=char}}out.push(line||' ')}return out}
 function txt(lines,x,y,w,f,heavy,color){doc.font(heavy?'bold':'regular').fontSize(f).fillColor(color||C.ink);lines.forEach((l,i)=>doc.text(l,x,y+i*f*1.19,{width:w,lineBreak:false}))}
 function table(rows,x,y,w,s,draw,shares,header=false){let yy=y;const f=9*s,pad=1.35*s;
 for(let n=0;n<rows.length;n++){const row=rows[n],strong=header&&n===0,lines=row.map((v,j)=>wrap(v,w*shares[j]-2*pad,f,strong));const h=Math.max(12*s,Math.max(...lines.map(a=>a.length))*f*1.19+2*pad);
 if(draw){let xx=x;row.forEach((v,j)=>{const cw=w*shares[j];doc.rect(xx,yy,cw,h).lineWidth(.35).fillAndStroke(strong?C.red:n%2?C.white:'#FFF9F9',C.line);txt(lines[j],xx+pad,yy+pad,cw-2*pad,f,strong,strong?C.white:C.ink);xx+=cw})}yy+=h}return yy-y}
 function box(title,rows,x,y,w,s,draw,shares,header=false,min=0){const f=9.3*s,lines=wrap(title,w-14*s,f,true),bh=Math.max(17*s,lines.length*f*1.23+6*s),inner=table(rows,x+3*s,y+bh+2*s,w-6*s,s,false,shares,header),h=Math.max(min,bh+inner+4*s);
 if(draw){doc.roundedRect(x,y,w,h,5*s).lineWidth(.65).fillAndStroke(C.white,C.red);doc.roundedRect(x,y,w,bh+1*s,5*s).fill(C.red);txt(lines,x+7*s,y+4*s,w-14*s,f,true,C.white);table(rows,x+3*s,y+bh+3*s,w-6*s,s,true,shares,header)}return h}
 function pair(a,b,y,s,draw){const w=(W-G)/2,h=Math.max(box(a[0],a[1],X,y,w,s,false,a[2],a[3]),box(b[0],b[1],X+w+G,y,w,s,false,b[2],b[3]));if(draw){box(a[0],a[1],X,y,w,s,true,a[2],a[3],h);box(b[0],b[1],X+w+G,y,w,s,true,b[2],b[3],h)}return h}
 function page(s,draw=false){let y=18;
 const brand=wrap(d.recipe.projectName||'СУШИ БЕРИ • МУРМАНСК',W*.36-10*s,13*s,true),title=wrap('ТЕХНИКО-ТЕХНОЛОГИЧЕСКАЯ КАРТА № '+safe(d.recipe.cardNumber),W*.64-14*s,12*s,true),mast=Math.max(36*s,Math.max(brand.length*13,title.length*12)*1.23*s+12*s);
 if(draw){doc.rect(0,0,595.28,H).fill(C.white);doc.roundedRect(X,y,W,mast,6*s).lineWidth(.75).stroke(C.red);doc.roundedRect(X+W*.36,y,W*.64,mast,6*s).fill(C.red);txt(brand,X+5*s,y+6*s,W*.36-10*s,13*s,true,C.ink);txt(title,X+W*.36+7*s,y+6*s,W*.64-14*s,12*s,true,C.white)}
 y+=mast+G;
 y+=table(d.meta,X,y,W,s,draw,[.15,.40,.16,.29])+G;
 y+=pair(['1. ОБЛАСТЬ ПРИМЕНЕНИЯ',d.scope,[1],false],['2. ТРЕБОВАНИЯ К СЫРЬЮ',d.raw,[1],false],y,s,draw)+G;
 y+=box('3. РЕЦЕПТУРА (НОРМЫ ЗАКЛАДКИ СЫРЬЯ)',d.ingredients,X,y,W,s,draw,[.06,.46,.16,.16,.16],true)+G;
 y+=box('4. ТЕХНОЛОГИЧЕСКИЙ ПРОЦЕСС',d.process,X,y,W,s,draw,[.25,.75],true)+G;
 y+=pair(['5. ОФОРМЛЕНИЕ, ПОДАЧА, РЕАЛИЗАЦИЯ И ХРАНЕНИЕ',d.storage,[.35,.65],false],['6. ПОКАЗАТЕЛИ КАЧЕСТВА И БЕЗОПАСНОСТИ',d.quality,[.32,.68],true],y,s,draw)+G;
 const ar=[];for(let i=0;i<d.allergens.length;i+=2)ar.push([d.allergens[i][0],d.allergens[i+1]?.[0]||'']);
 ar.push(['✓ — по составу; ? — уточнить','□ — отсутствие не подтверждено']);
 y+=pair(['7. ПИЩЕВАЯ ЦЕННОСТЬ (КБЖУ)',d.nutrition,[.29,.18,.17,.18,.18],true],['АЛЛЕРГЕНЫ',ar,[.5,.5],false],y,s,draw)+G;
 y+=table(d.signatures,X,y,W,s,draw,[.18,.32,.22,.28])+4*s;
 const note=wrap([...d.notes,regulatoryBasis].join(' '),W-12*s,7*s);
 if(draw){doc.rect(X,y,W,note.length*7*s*1.23+8*s).fill(C.red);txt(note,X+6*s,y+4*s,W-12*s,7*s,false,C.white)}
 return y+note.length*7*s*1.23+8*s;
 }
 let s=1;if(page(s)>H-18){let lo=.84,hi=1;if(page(lo)>H-18)throw Object.assign(Error('ТТК не помещается на один читаемый лист A4. Сократи повторяющиеся описания; данные не удалены.'),{status:422,code:'TTK_A4_TOO_DENSE'});for(let n=0;n<20;n++){const m=(lo+hi)/2;if(page(m)<=H-18)lo=m;else hi=m}s=lo}
 doc.ttkLayoutScale=s;doc.ttkLayoutHeight=page(s);page(s,true);
 if(doc.bufferedPageRange().count!==1)throw Object.assign(Error('ТТК не помещается на одну страницу A4.'),{status:422,code:'TTK_A4_TOO_DENSE'});
 return doc;
}
