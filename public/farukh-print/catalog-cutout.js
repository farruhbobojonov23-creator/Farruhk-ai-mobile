// Presentation only. Never change the stored photo, recipe, or print payload.
import {edgeMask} from '/product-photo.js';
const previews=new Map();
const seenImages=new WeakSet();
const idle=()=>new Promise(resolve=>(window.requestIdleCallback||((fn)=>setTimeout(fn,16)))(resolve,{timeout:350}));
let queue=Promise.resolve();

function studioAlpha(data,w,h){
 const suited=i=>{
  const [r,g,b]=[data[i],data[i+1],data[i+2]];
  return r>90&&b>104&&b-g>6&&r<=b+47&&r-g>3&&Math.abs(r-b)<72;
 };
 let hits=0,total=0;
 for(let y=0;y<h;y+=2)for(const x of [0,w-1]){hits+=Number(suited((y*w+x)*4));total++;}
 if(hits/total<.82)return false;
 const seen=new Uint8Array(w*h),walk=new Int32Array(w*h);let tail=0;
 const push=i=>{if(!seen[i]&&suited(i*4)){seen[i]=1;walk[tail++]=i;}};
 for(let y=0;y<h;y++){push(y*w);push(y*w+w-1);}
 for(let x=0;x<w;x++){push(x);push((h-1)*w+x);}
 for(let j=0;j<tail;j++){
  const i=walk[j],x=i%w;
  if(x>0)push(i-1);if(x<w-1)push(i+1);if(i>=w)push(i-w);if(i<(h-1)*w)push(i+w);
 }
 for(let j=0;j<tail;j++)data[walk[j]*4+3]=0;
 return tail>0;
}
function keepStudioSubject(data,w,h){
 const component=new Uint32Array(w*h),walk=new Int32Array(w*h);
 let id=0,best=0,max=0;
 for(let start=0;start<component.length;start++){
  if(component[start]||data[start*4+3]<32)continue;
  id++;let tail=0;
  const push=i=>{if(!component[i]&&data[i*4+3]>=32){component[i]=id;walk[tail++]=i;}};
  push(start);
  for(let j=0;j<tail;j++){
   const i=walk[j],x=i%w;
   if(x>0)push(i-1);if(x<w-1)push(i+1);if(i>=w)push(i-w);if(i<(h-1)*w)push(i+w);
  }
  if(tail>max){best=id;max=tail;}
 }
 // These studio portraits contain one product, not a row of separate objects.
 if(max>=w*h*.17)for(let i=0;i<component.length;i++)if(component[i]!==best)data[i*4+3]=0;
}
function makeThumbnail(img,source){
 if(img.getAttribute('src')!==source||!img.complete||!img.naturalWidth)return source;
 const max=300,scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
 const canvas=document.createElement('canvas'),w=canvas.width=Math.max(1,Math.round(img.naturalWidth*scale)),h=canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
 const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return source;
 ctx.drawImage(img,0,0,w,h);
 const pixels=ctx.getImageData(0,0,w,h),d=pixels.data;
 // Transparent photos already have their original edges. Leave them alone.
 for(let i=3;i<d.length;i+=4)if(d[i]<32)return source;
 const studio=studioAlpha(d,w,h);
 if(studio)keepStudioSubject(d,w,h);
 else if(!edgeMask(d,w,h,22))return source;
 let minX=w,minY=h,maxX=-1,maxY=-1,n=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>=32){
  n++;minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
 }
 // Ignore ambiguous masks instead of erasing an ingredient or most of the picture.
 if(n<w*h*.17||n>w*h*.94)return source;
 ctx.putImageData(pixels,0,0);
 const border=5;
 minX=Math.max(0,minX-border);minY=Math.max(0,minY-border);maxX=Math.min(w-1,maxX+border);maxY=Math.min(h-1,maxY+border);
 const cut=document.createElement('canvas');cut.width=maxX-minX+1;cut.height=maxY-minY+1;
 cut.getContext('2d').drawImage(canvas,minX,minY,cut.width,cut.height,0,0,cut.width,cut.height);
 return cut.toDataURL('image/webp',.9);
}
export function cutout(img,source){
 if(seenImages.has(img))return;
 seenImages.add(img);
 if(!previews.has(source)){
  const task=queue=queue.catch(()=>{}).then(async()=>{
   await idle();
   // An image can be replaced while scrolling or switching categories.
   if(!img.isConnected)return source;
   try{return makeThumbnail(img,source);}catch{return source;}
  });
  previews.set(source,task);
  if(previews.size>128)previews.delete(previews.keys().next().value);
  task.then(result=>{if(result===source&&previews.get(source)===task)previews.delete(source);});
 }
 void previews.get(source).then(result=>{
  if(result!==source&&img.isConnected&&img.getAttribute('src')===source)img.src=result;
 });
}
