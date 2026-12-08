// Render only the raster pixels of approved product thumbnails publicly.
// Catalogue image data can be imported, so don't trust it to have passed
// through the browser's canvas or to have had its private metadata removed.
const within=(w,h)=>w>0&&h>0&&w<=2048&&h<=2048;
function jpeg(input){
 if(input[0]!==0xff||input[1]!==0xd8)return null;
 let pos=2,hasFrame=false,hasScan=false;
 const parts=[input.subarray(0,2)];
 while(pos<input.length){
  if(input[pos]!==0xff)return null;
  const start=pos++;
  while(input[pos]===0xff)pos++;
  const marker=input[pos++];
  if(marker===0xd9)return hasFrame&&hasScan?Buffer.concat([...parts,input.subarray(start,pos)]):null;
  if(marker===0||marker===0xd8||marker===1||(marker>=0xd0&&marker<=0xd7)||pos+2>input.length)return null;
  const len=input.readUInt16BE(pos),end=pos+len;
  if(len<2||end>input.length)return null;
  if(marker===0xc0||marker===0xc1||marker===0xc2){
   if(len<8||!within(input.readUInt16BE(pos+5),input.readUInt16BE(pos+3)))return null;
   hasFrame=true;
  }
  if(!(marker>=0xe0&&marker<=0xef)&&marker!==0xfe)parts.push(input.subarray(start,end));
  pos=end;
  if(marker===0xda){
   hasScan=true;
   let j=end;
   while(j<input.length){
    if(input[j++]!==0xff)continue;
    const boundary=j-1;
    while(input[j]===0xff)j++;
    const next=input[j];
    if(next===0||(next>=0xd0&&next<=0xd7)){j++;continue;}
    parts.push(input.subarray(end,boundary));pos=boundary;break;
   }
  }
 }
 return null;
}
function webp(input){
 if(input.length<20||input.toString('ascii',0,4)!=='RIFF'||input.toString('ascii',8,12)!=='WEBP'||input.readUInt32LE(4)+8!==input.length)return null;
 const chunks=[];let frames=0;
 for(let i=12;i<input.length;){
  if(i+8>input.length)return null;
  const kind=input.toString('ascii',i,i+4),len=input.readUInt32LE(i+4),p=i+8,end=p+len+(len&1);
  if(end>input.length||kind==='ANIM'||kind==='ANMF')return null;
  let take=false;
  if(kind==='VP8X'){
   if(len!==10||(input[p]&2)||!within(input.readUIntLE(p+4,3)+1,input.readUIntLE(p+7,3)+1))return null;
   const chunk=Buffer.from(input.subarray(i,end));chunk[8]&=0x10;chunks.push(chunk);
  }else if(kind==='VP8 '){
   if(len<10||input[p+3]!==0x9d||input[p+4]!==1||input[p+5]!==0x2a||
      !within(input.readUInt16LE(p+6)&0x3fff,input.readUInt16LE(p+8)&0x3fff))return null;
   frames++;take=true;
  }else if(kind==='VP8L'){
   if(len<5||input[p]!==0x2f)return null;
   const bits=input.readUInt32LE(p+1);
   if(!within((bits&0x3fff)+1,((bits>>>14)&0x3fff)+1))return null;
   frames++;take=true;
  }else if(kind==='ALPH')take=true;
  if(take)chunks.push(input.subarray(i,end));
  i=end;
 }
 if(frames!==1)return null;
 const result=Buffer.concat([input.subarray(0,12),...chunks]);result.writeUInt32LE(result.length-8,4);return result;
}
export function previewImage(source){
 if(typeof source!=='string'||source.length>45000)return null;
 const m=/^data:image\/(jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(source);
 if(!m)return null;
 const input=Buffer.from(m[2],'base64');
 const body=(m[1]==='jpeg'?jpeg:webp)(input);
 return body?{body,type:'image/'+m[1]}:null;
}
