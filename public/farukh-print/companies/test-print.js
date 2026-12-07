/* One bounded test sticker, never a food label. Native API belongs to the existing APK. */
(()=>{
'use strict';
let pending=false;
const origin='https://farruhk-ai-mobile.onrender.com';
function available(){
 return location.origin===origin&&typeof window.FarukhPrinter?.postMessage==='function';
}
function sticker(data){
 if(data?.sample!==true||!['30x20','58x40'].includes(data.label?.format))throw Error('Разрешена только пробная этикетка.');
 const small=data.label.format==='30x20';
 const c=document.createElement('canvas'),g=c.getContext('2d');c.width=small?240:464;c.height=small?160:320;
 g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.fillStyle='#000';g.strokeRect(6,6,c.width-12,c.height-12);
 g.textAlign='center';g.textBaseline='middle';
 const write=(line,y,size,weight)=>{g.font=weight+' '+size+'px sans-serif';g.fillText(String(line).slice(0,90),c.width/2,y,c.width-24);};
 write('ТЕСТ · FARUKH PRINT',c.height*.23,small?19:31,900);
 write(data.label.name,c.height*.48,small?17:27,800);
 write(data.point,c.height*.66,small?15:23,700);
 write('НЕ ДЛЯ ПРОДУКЦИИ',c.height*.82,small?15:24,800);
 const w=c.width,h=c.height,row=w/8,rgba=g.getImageData(0,0,w,h).data,bitmap=new Uint8Array(row*h).fill(255);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(rgba[(y*w+x)*4]<164)bitmap[y*row+(x>>3)]&=~(128>>(x&7));
 }
 const mm=small?'30 mm,20 mm':'58 mm,40 mm';
 let raw='\r\nSIZE '+mm+'\r\nGAP 2 mm,0 mm\r\nSPEED 3\r\nDENSITY 8\r\nDIRECTION 0,0\r\nREFERENCE 0,0\r\nCLS\r\nBITMAP 0,0,'+row+','+h+',0,';
 for(let i=0;i<bitmap.length;i+=4096)raw+=String.fromCharCode(...bitmap.subarray(i,i+4096));
 return btoa(raw+'\r\nPRINT 1,1\r\n');
}
async function send(data){
 if(!available())throw Error('Открой FARUKH PRINT в Android-приложении.');
 if(pending)throw Error('Дождись ответа на предыдущую пробную печать.');
 const tspl=sticker(data);
 return new Promise((ok,no)=>{
  const device=window.FarukhPrinter,previous=device.onmessage;pending=true;
  const done=error=>{
   window.clearTimeout(timer);pending=false;device.onmessage=previous;
   if(error)no(error);else ok();
  };
  const timer=window.setTimeout(()=>done(Error('Android не ответил. Сначала проверь наклейку, не печатай повторно вслепую.')),35_000);
  device.onmessage=event=>{
   try{
    const reply=JSON.parse(event.data);
    if(reply.ok===true)done();
    else done(Error(String(reply.message||'Принтер не принял задание.').slice(0,180)));
   }catch{done(Error('Не удалось прочитать ответ Android.'));}
  };
  try{device.postMessage(JSON.stringify({type:'print',tspl}));}
  catch{done(Error('Не удалось отправить пробную этикетку в Android.'));}
 });
}
window.FARUKH_COMPANY_TEST_PRINT={available,send};
})();
