import {isSushiBeri,redCardData,redGridData} from './recipe-sushi-beri-red.js';
import {recipeWord,recipeSections} from './recipe-word.js';
import {recipePdf} from './recipe-pdf.js';
import {cleanState} from './assistant-store.js';
export function validGoogleEndpoint(value){try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='script.google.com'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&/^\/macros\/s\/[A-Za-z0-9_-]{15,}\/exec$/.test(u.pathname)}catch{return false}}
const isGoogleDocUrl=value=>{
 try{
  const u=new URL(value),parts=u.pathname.split('/').filter(Boolean);
  return u.protocol==='https:'&&u.hostname==='docs.google.com'&&parts[0]==='document'&&parts[1]==='d'&&/^[A-Za-z0-9_-]{10,}$/.test(parts[2]||'');
 }catch{return false}
};
const isGoogleDriveFolderUrl=value=>{
 try{
  const u=new URL(value),parts=u.pathname.split('/').filter(Boolean);
  return u.protocol==='https:'&&u.hostname==='drive.google.com'&&parts[0]==='drive'&&parts[1]==='folders'&&/^[A-Za-z0-9_-]{10,}$/.test(parts[2]||'');
 }catch{return false}
};
const isGoogleDrivePdfUrl=value=>{try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='drive.google.com'&&/^\/file\/d\/[A-Za-z0-9_-]{10,}\/view$/.test(u.pathname)}catch{return false}};
const WRONG_GOOGLE_RECEIVER='Подключён скрипт резервных копий Google Диска вместо скрипта Google ТТК. Откройте Farukh AI → Настройки → Подключение Google Документов и укажите URL веб-приложения «Farukh AI ТТК» (не «Резервные копии»), затем ключ именно этого скрипта. Инструкция: /google-ttk-setup.html.';
export function installRecipeExportApi(app,{request=fetch}={}){
 const recipeFrom=raw=>{if(!raw||typeof raw.id!=='string'||!raw.id||!raw.name?.trim()||!Array.isArray(raw.ingredients)||raw.ingredients.length>300||raw.ingredients.some(i=>!i||typeof i!=='object'))throw Error('Неверная техкарта.');return cleanState({recipes:[raw]}).recipes[0]};
 app.post('/api/recipes/word',async(req,res)=>{try{const recipe=recipeFrom(req.body?.recipe),buffer=await recipeWord(recipe);res.type('application/vnd.openxmlformats-officedocument.wordprocessingml.document');res.set('Content-Disposition',"attachment; filename=recipe.docx; filename*=UTF-8''"+encodeURIComponent('ТТК_'+recipe.name+'.docx'));res.send(buffer)}catch{res.status(400).json({error:'Не удалось сформировать Word. Проверь техкарту.'})}});
 app.post('/api/recipes/google-sync',async(req,res)=>{
  try{
   const {endpoint,key,action,digest}=req.body||{};
   if(!validGoogleEndpoint(endpoint)||typeof key!=='string'||key.length<24||key.length>200)return res.status(400).json({error:'Проверь адрес подключения Google и ключ.'});
   if(!['check','sync','ensureProject','deleteRecipe'].includes(action))return res.status(400).json({error:'Неизвестное действие Google.'});
   const recipe=action==='sync'?recipeFrom(req.body?.recipe):null;
   const recipeId=action==='deleteRecipe'?req.body?.recipeId:null;
   if(action==='deleteRecipe'&&(typeof recipeId!=='string'||!/^[-a-zA-Z0-9_]{1,160}$/.test(recipeId)))
    return res.status(400).json({error:'Неверный идентификатор удаляемой ТТК.'});
   const projectId=String(recipe?.projectId||req.body?.projectId||'').trim().slice(0,100);
   const projectName=String(req.body?.projectName||recipe?.projectName||'').trim().slice(0,120);
   // Routing title is independent of the canonical recipe PDF. Preserve the same input used for local download.
   if(recipe&&recipe.status!=='ready')return res.status(400).json({error:'В Google передаются только готовые ТТК.'});
   if(recipe&&!/^[a-f0-9]{64}$/.test(digest||''))return res.status(400).json({error:'Неверная версия ТТК.'});
   // The PDF is the canonical one-page A4 print version. Google Docs
   // pagination is editor-dependent, so retain a real PDF next to each tab.
   let pdfBase64;
   if(recipe){
    if(isSushiBeri(recipe)){
     const check=await request(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,action:'check'}),signal:AbortSignal.timeout(30000),redirect:'follow'});
     const receiver=check.ok?await check.json():{};
     if(receiver.receiverVersion!=='sushi-beri-red-grid-2')return res.status(409).json({code:'GOOGLE_TTK_RECEIVER_UPDATE_REQUIRED',error:'Для нового красно-белого шаблона обновите существующий Google Apps Script «Farukh AI ТТК». Сохранённые документы не изменены. Инструкция: /google-ttk-setup.html.'});
    }
    const doc=recipePdf(recipe);
    const chunks=[];
    const bytes=await new Promise((resolve,reject)=>{
     doc.on('data',b=>chunks.push(b));
     doc.on('error',reject);
     doc.on('end',()=>resolve(Buffer.concat(chunks)));
     doc.end();
    });
    if(bytes.length>3*1024*1024)throw Error('PDF ТТК превышает лимит синхронизации.');
    pdfBase64=bytes.toString('base64');
   }
   if(recipe&&projectName)recipe.projectName=projectName;
   const payload={key,action,digest,projectId,projectName,...(recipeId?{recipeId}:{}),...(recipe?recipeSections(recipe):{}),...(recipe&&isSushiBeri(recipe)?{redCard:((d)=>({...d,gridElite:redGridData(d)}))(redCardData(recipe))}:{}),...(pdfBase64?{pdfBase64,pdfPageCount:1}: {})};
   const response=await request(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(100000),redirect:'follow'});
   if(!response.ok)throw Error('Google временно недоступен. Сохранённая ТТК осталась на устройстве.');
   const result=await response.json();
   if(result.ok!==true){
    if(/неизвестная операция/i.test(String(result.error||'')))
     throw Error('Google не распознаёт отправку ТТК. Вероятно, указано веб-приложение резервных копий вместо Google ТТК или опубликована старая версия. Откройте /google-ttk-setup.html и проверьте подключение.');
    throw Error(result.error||'Google не подтвердил сохранение.');
   }
   // The backup Apps Script also answers action=check with ok:true, but it
   // returns folderName instead of documentUrl. A matching secret is NOT enough.
   if(action==='check'&&!isGoogleDocUrl(result.documentUrl))
    throw Error(result.folderName?WRONG_GOOGLE_RECEIVER:'Google ответил, но не подтвердил документ ТТК. Проверьте опубликованную версию Google Apps Script «Farukh AI ТТК»: /google-ttk-setup.html.');
   // A check can succeed even when the published script is too old to create A4 PDFs.
   if(action==='check')return res.json({ok:true,documentUrl:result.documentUrl,pdfA4Supported:result.pdfA4Supported===true,receiverVersion:result.receiverVersion||null});
   if(action==='ensureProject'&&(!isGoogleDocUrl(result.documentUrl)||!isGoogleDriveFolderUrl(result.folderUrl)))
    throw Error('Google не подтвердил папку и документ проекта. Обновите развертывание Apps Script «Farukh AI ТТК» по инструкции /google-ttk-setup.html.');
   if(recipe&&(result.recipeId!==recipe.id||result.digest!==digest))throw Error('Google не подтвердил версию ТТК.');
   // A legacy receiver reports success after editing the Google Doc but never
   // writes the separate PDF. Do not send a false green confirmation.
   if(recipe&&!isGoogleDrivePdfUrl(result.pdfUrl))
    return res.status(502).json({code:'GOOGLE_PDF_NOT_CONFIRMED',documentSaved:isGoogleDocUrl(result.documentUrl),documentUrl:isGoogleDocUrl(result.documentUrl)?result.documentUrl:null,pdfReady:false,error:'Google подтвердил ТТК, но не создал PDF А4. Опубликованное веб-приложение Google TTK не подтвердило поддержку PDF. На телефоне можно скачать готовый PDF А4; для сохранения PDF в Google нужно обновить код и версию этого Apps Script (не скрипта резервных копий).'});
   if(action==='deleteRecipe'){
    if(result.recipeId!==recipeId||typeof result.deleted!=='boolean'||typeof result.found!=='boolean')
     throw Error('Google не подтвердил удаление выбранной ТТК. Опубликуйте актуальную версию Google Apps Script.');
    return res.json({ok:true,recipeId,deleted:result.deleted,found:result.found,tabDeleted:!!result.tabDeleted,pdfTrashed:!!result.pdfTrashed});
   }
   res.json({ok:true,recipeId:result.recipeId,digest:result.digest,projectId:result.projectId,
    documentUrl:result.documentUrl,folderUrl:result.folderUrl,tabId:result.tabId,
    pdfUrl:result.pdfUrl||null,pdfReady:!!result.pdfUrl,pdfA4Supported:result.pdfA4Supported===true});
  }catch(e){res.status(502).json({error:e.message||'Не удалось записать ТТК в Google.'})}
 });
}
