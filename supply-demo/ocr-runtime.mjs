// The application and worker are same-origin. Only official OCR binaries and
// language models are fetched; invoice images remain in the local worker.
const PRIMARY='https://cdn.jsdelivr.net/npm';
const MIRROR='https://unpkg.com';
const modelVersion='1.0.0';
async function mirrorLanguages(){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),24000);
 try{
  return await Promise.all(['rus','eng'].map(async code=>{
   const res=await fetch(MIRROR+'/@tesseract.js-data/'+code+'@'+modelVersion+'/4.0.0_best_int/'+code+'.traineddata.gz',
    {signal:controller.signal,credentials:'omit',cache:'force-cache'});
   if(!res.ok)throw Error('OCR language');
   const data=new Uint8Array(await res.arrayBuffer());
   if(data.length<50000||data[0]!==31||data[1]!==139)throw Error('OCR language file');
   return {code,data};
  }));
 }finally{clearTimeout(timer);}
}
async function open(T,root,langs,logger){
 let alarm,abandoned=false,report,ready=false;
 const failure=new Promise((_,reject)=>{report=reject;});
 const pending=T.createWorker(langs,1,{corePath:root+'/tesseract.js-core@6.0.0',
  workerPath:new URL('./ocr/worker.min.js',import.meta.url).href,workerBlobURL:false,
  logger,errorHandler:error=>{if(!ready)report(Error(String(error||'OCR worker')));}});
 pending.then(w=>{if(abandoned)w.terminate().catch(()=>{});},()=>{});
 try{
  const worker=await Promise.race([pending,failure,new Promise((_,reject)=>{alarm=setTimeout(()=>reject(Error('OCR module timed out')),20000);})]);
  ready=true;return worker;
 }catch(e){abandoned=true;throw e;}finally{clearTimeout(alarm);}
}
export async function startOcr(T,{current=()=>true,update=()=>{},logger=()=>{}}={}){
 try{return await open(T,PRIMARY,['rus','eng'],logger);}catch(e){
  if(!current())throw e;
  update('Основной модуль не ответил. Пробую запасной источник…');
  return open(T,MIRROR,await mirrorLanguages(),logger);
 }
}
