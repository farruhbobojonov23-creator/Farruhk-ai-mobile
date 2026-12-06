/* Fit the visible subject, not the invisible margin around a transparent product photo. */
(() => {
 'use strict';
 if(!CSS.supports('width','1cqw'))return;
 const phone=matchMedia('(max-width:1049px), (pointer:coarse) and (max-width:1366px)');
 const selector='#ingredients :is(#catalogList29,#pfList30) .product-photo38>img,#library #saved .product-photo38>img';
 const sample=96,canvas=document.createElement('canvas'),cache=new Map();
 canvas.width=canvas.height=sample;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 if(!ctx)return;
 const pending=new Set();let frame=0;
 const drawn=new WeakMap();
 function bounds(img){
  const ratio=Math.min(sample/img.naturalWidth,sample/img.naturalHeight);
  const w=img.naturalWidth*ratio,h=img.naturalHeight*ratio;
  try{
   ctx.clearRect(0,0,sample,sample);
   ctx.drawImage(img,(sample-w)/2,(sample-h)/2,w,h);
   const p=ctx.getImageData(0,0,sample,sample).data;
   let x0=sample,y0=sample,x1=0,y1=0;
   for(let y=0;y<sample;y++)for(let x=0;x<sample;x++)if(p[4*(x+y*sample)+3]>=10){
    x0=Math.min(x0,x);x1=Math.max(x1,x+1);y0=Math.min(y0,y);y1=Math.max(y1,y+1);
   }
   if(x1>x0&&y1>y0)return [sample/(x1-x0),sample/(y1-y0),-50*(x0+x1)/sample,-50*(y0+y1)/sample];
  }catch{
   // A remote image may not allow pixel access; safely fit the whole image.
   canvas.width=sample;
  }
  return [1,1,-50,-50];
 }
 function update(img){
  if(!img.isConnected||!img.complete||!img.naturalWidth)return;
  const src=img.currentSrc||img.src;if(!src||drawn.get(img)===src)return;
  let size=cache.get(src);
  if(!size){
   size=bounds(img);if(cache.size>=120)cache.delete(cache.keys().next().value);
   cache.set(src,size);
  }
  const [w,h,x,y]=size;
  img.style.setProperty('--mss-focus-inv-w',w.toFixed(4));
  img.style.setProperty('--mss-focus-inv-h',h.toFixed(4));
  img.style.setProperty('--mss-focus-x',x.toFixed(3)+'%');
  img.style.setProperty('--mss-focus-y',y.toFixed(3)+'%');
  drawn.set(img,src);
 }
 function flush(){
  frame=0;if(!phone.matches){pending.clear();return}
  // Spread a batch of newly loaded photos across frames.
  let budget=12;
  for(const img of pending){pending.delete(img);update(img);if(--budget===0)break}
  if(pending.size)frame=requestAnimationFrame(flush);
 }
 function queue(img){
  if(!phone.matches||!(img instanceof HTMLImageElement)||!img.matches(selector))return;
  pending.add(img);if(!frame)frame=requestAnimationFrame(flush);
 }
 function scan(){if(phone.matches)document.querySelectorAll(selector).forEach(queue)}
 document.addEventListener('load',e=>queue(e.target),true);
 phone.addEventListener('change',scan);scan();
})();
