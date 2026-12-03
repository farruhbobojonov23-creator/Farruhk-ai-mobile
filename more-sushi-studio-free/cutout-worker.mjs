/* More Sushi: background removal in an isolated module worker. */
let engine;
self.onmessage=async ({data:m})=>{
  if(!m || m.type!=='cutout')return;
  const send=(type,extra={})=>self.postMessage({id:m.id,type,...extra});
  try{
    send('progress',{message:'Подготовка ИИ для удаления фона… при первом запуске требуется интернет'});
    if(!engine)engine=(async()=>{
      const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1');
      env.allowLocalModels=false;
      if(env.backends?.onnx?.wasm)env.backends.onnx.wasm.numThreads=1;
      return pipeline('background-removal','onnx-community/ormbg-ONNX',{device:'wasm',dtype:'q8'});
    })().catch(e=>{engine=null;throw e});
    const model=await engine;
    send('progress',{message:'ИИ выделяет товар…'});
    const output=await model(m.source),photo=output?.[0];
    if(!photo||!photo.data||photo.channels!==4||!Number.isInteger(photo.width)||!Number.isInteger(photo.height)||photo.data.length!==photo.width*photo.height*4)throw Error('Модель не вернула RGBA');
    const pixels=new Uint8ClampedArray(photo.data);
    self.postMessage({id:m.id,type:'result',width:photo.width,height:photo.height,pixels},[pixels.buffer]);
  }catch(e){send('error',{message:String(e?.message||e)})}
};