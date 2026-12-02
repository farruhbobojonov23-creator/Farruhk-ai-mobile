/** Farukh AI ready TTK receiver. No account keys are stored in this file. */
const WORKING_DOCUMENT_ID = '1sspXqpkmYnZ9M2V3XX2JVXw7bUk8LL1VNkoRM3gMlnY';
const PROJECT_ROOT_FOLDER_ID = '1bmHb1k7IRyI7RrTOxry9VUS1iiW0WhM1';
const KNOWN_PROJECTS = {
 'sushi-beri': {name:'Суши Бери',folderId:'1V5I43-fZZYIy36WHezqdZRvVqJenS8DC',documentId:WORKING_DOCUMENT_ID},
 'more-sushi': {name:'Море Суши',folderId:'1Hv4IxMj6bCUrZwgu_x2OrV8fH_oLQZvD',documentId:'1uQdJ3l_sfR2nl317O1C85-T_x6s2BwYE8gj1Hhx-cm8'},
 'general': {name:'Без проекта',folderId:'1ma5tlndQG9H0_lwl-T1ggcuj-wZntcNJ',documentId:'1mMxSU0s8zt1V-Ew2YaPk7pwSuZWxuwnwmYAmd-qKZyM'}
};
const STANDARD_TTK_CATEGORIES=['Холодные роллы','Запечённые роллы','Темпурные роллы','Маки-роллы','Гунканы','Воки','Суши','Беридоги','Закуски','Онигири','Полуфабрикаты'];
function projectIdentity(packet){
 const rawId=String(packet.projectId||packet.recipe?.projectId||'').trim().slice(0,100);
 const projectId=rawId||'general',known=KNOWN_PROJECTS[projectId];
 const rawName=String(packet.projectName||packet.recipe?.projectName||known?.name||'').trim().slice(0,120);
 return {projectId,projectName:projectId==='general'?'Без проекта':rawName||('Проект '+projectId)};
}
function projectStorage(properties,packet){
 const identity=projectIdentity(packet),known=KNOWN_PROJECTS[identity.projectId];
 const slot='project_'+identity.projectId.replace(/[^a-z0-9_-]/gi,'_').slice(0,85);
 const previous=JSON.parse(properties.getProperty(slot)||'{}'),root=DriveApp.getFolderById(PROJECT_ROOT_FOLDER_ID);
 let folder;
 try{if(previous.folderId)folder=DriveApp.getFolderById(previous.folderId)}catch(e){}
 if(!folder&&known)folder=DriveApp.getFolderById(known.folderId);
 if(!folder){folder=root.createFolder(identity.projectName);properties.setProperty(slot,JSON.stringify({folderId:folder.getId(),name:identity.projectName}));}
 let documentId=previous.documentId||known?.documentId||'';
 if(documentId){try{DocumentApp.openById(documentId).saveAndClose()}catch(e){documentId=''}}
 if(!documentId){
   const title=identity.projectName+' — Готовые ТТК',found=folder.getFilesByName(title);
   if(found.hasNext())documentId=found.next().getId();
   else{const doc=DocumentApp.create(title);documentId=doc.getId();doc.saveAndClose();DriveApp.getFileById(documentId).moveTo(folder);}
 }
 if(previous.name&&previous.name!==identity.projectName){
   folder.setName(identity.projectName);DriveApp.getFileById(documentId).setName(identity.projectName+' — Готовые ТТК');
 }
 const folderId=folder.getId();
 properties.setProperty(slot,JSON.stringify({folderId,documentId,name:identity.projectName}));
 if(documentId!==WORKING_DOCUMENT_ID)ensureStandardCategories(documentId);
 return {...identity,folderId,documentId,folderUrl:'https://drive.google.com/drive/folders/'+folderId,
   documentUrl:'https://docs.google.com/document/d/'+documentId+'/edit'};
}
function ensureStandardCategories(documentId){
 const tabs=flattenTabs(docsApi('?includeTabsContent=true',null,documentId).tabs);
 const present=new Set(tabs.filter(t=>!t.tabProperties.parentTabId).map(t=>t.tabProperties.title));
 const missing=STANDARD_TTK_CATEGORIES.filter(name=>!present.has(name));
 if(missing.length)docsApi(':batchUpdate',{requests:missing.map(title=>({addDocumentTab:{tabProperties:{title}}}))},documentId);
}
function initialize() {
  const properties = PropertiesService.getScriptProperties();
  let key = properties.getProperty('CONNECTION_KEY');
  if (!key) { key = Utilities.getUuid() + Utilities.getUuid(); properties.setProperty('CONNECTION_KEY', key); }
  DocumentApp.openById(WORKING_DOCUMENT_ID).saveAndClose();
  docsApi('?includeTabsContent=true');
  console.log('Ключ подключения: ' + key);
  console.log('Рабочий документ: https://docs.google.com/document/d/' + WORKING_DOCUMENT_ID + '/edit');
}
function jsonResponse(value) { return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON); }
function docsApi(suffix,payload,documentId=WORKING_DOCUMENT_ID) {
  return payload ? Docs.Documents.batchUpdate(payload,documentId) : Docs.Documents.get(documentId,{includeTabsContent:true});
}
function flattenTabs(tabs) { return (tabs || []).reduce((all,tab)=>all.concat([tab], flattenTabs(tab.childTabs)), []); }
function addTab(title, parentTabId,documentId=WORKING_DOCUMENT_ID) {
  const result = docsApi(':batchUpdate', {requests:[{addDocumentTab:{tabProperties:{title, ...(parentTabId ? {parentTabId} : {})}}}]},documentId);
  return result.replies[0].addDocumentTab.tabProperties.tabId;
}
// Docs API creates tabs; DocumentApp may still hold an earlier document snapshot.
// Resolve only the requested ID, close stale snapshots, and retry without creating another tab.
function findDocumentTabById(tabs,tabId){
 for(const tab of tabs||[]){
  if(tab.getId()===tabId)return tab;
  const child=findDocumentTabById(tab.getChildTabs(),tabId);
  if(child)return child;
 }
 return null;
}
function openRecipeTab(documentId,tabId){
 if(typeof tabId!=='string'||!tabId)throw Error('Google не вернул идентификатор вкладки ТТК.');
 const waits=[0,250,500,1000,2000];
 for(let attempt=0;attempt<waits.length;attempt++){
  if(waits[attempt])Utilities.sleep(waits[attempt]);
  const document=DocumentApp.openById(documentId);
  const tab=document.getTab(tabId)||findDocumentTabById(document.getTabs(),tabId);
  if(tab)return {document,body:tab.asDocumentTab().getBody()};
  document.saveAndClose();
 }
 throw Error('Google пока не открыл вкладку этой ТТК. Повторите отправку через несколько секунд; данные на устройстве сохранены.');
}

const TTK_LAYOUT_VERSION = 'sushi-beri-red-a4-1';
const TTK_RECEIVER_VERSION = 'sushi-beri-red-a4-1';
// Red and white editable TTK. The matching PDF is the exact print master.
function formatRedCard(body,card){
 const RED='#C6000B',INK='#202020',LINE='#D1B6B6',W=545,G=8,HALF=(W-G)/2;
 body.clear().setPageWidth(595.28).setPageHeight(841.89).setMarginTop(22).setMarginBottom(22).setMarginLeft(25).setMarginRight(25);
 function para(parent,value,heading=false){const p=parent.appendParagraph(String(value));p.setSpacingBefore(0).setSpacingAfter(heading?2:1).setLineSpacing(1);
  const t=p.editAsText();if(String(value))t.setFontFamily('Arial').setFontSize(heading?10:9).setBold(heading).setForegroundColor(heading?RED:INK);
  return p;}
 function cellPara(cell,value,head=false){const p=cell.getChild(0).asParagraph();p.setSpacingBefore(0).setSpacingAfter(0).setLineSpacing(1);
  const t=p.editAsText();if(String(value))t.setFontFamily('Arial').setFontSize(8.5).setBold(head).setForegroundColor(head?'#FFFFFF':INK);cell.setPaddingTop(1).setPaddingBottom(1).setPaddingLeft(2).setPaddingRight(2).setVerticalAlignment(DocumentApp.VerticalAlignment.TOP);}
 function table(parent,rows,width,shares,head=false){
  const t=parent.appendTable(rows.map(row=>row.map(v=>String(v==null?'—':v))));t.setBorderColor(LINE).setBorderWidth(.35);
  shares.forEach((v,i)=>t.setColumnWidth(i,width*v));
  for(let i=0;i<t.getNumRows();i++)for(let j=0;j<t.getRow(i).getNumCells();j++){
   const cell=t.getCell(i,j);cell.setBackgroundColor(head&&i===0?RED:i%2?'#FFFFFF':'#FFF9F9');cellPara(cell,rows[i][j],head&&i===0);
  }return t;}
 function section(parent,title,rows,width,shares,head=false){
  para(parent,title,true);
  if(shares.length===1&&rows.length===1)para(parent,rows[0][0]);else table(parent,rows,width,shares,head);
 }
 function pair(a,b){
  const t=body.appendTable([['','']]);t.setBorderWidth(0).setColumnWidth(0,W/2).setColumnWidth(1,W/2);
  [a,b].forEach((v,i)=>{const cell=t.getCell(0,i);cell.setPaddingTop(1).setPaddingBottom(1).setPaddingLeft(2).setPaddingRight(2).setVerticalAlignment(DocumentApp.VerticalAlignment.TOP);
   const empty=cell.getChild(0).asParagraph();empty.setSpacingBefore(0).setSpacingAfter(0).setLineSpacing(1);empty.setAttributes({[DocumentApp.Attribute.FONT_SIZE]:1});
   section(cell,v[0],v[1],HALF,v[2],v[3]);
   // Empty paragraphs needed by Docs are kept at 1pt, not at default 11pt.
   for(let k=0;k<cell.getNumChildren();k++){const el=cell.getChild(k);if(el.getType()===DocumentApp.ElementType.PARAGRAPH&&!el.asParagraph().getText()){el.asParagraph().setSpacingBefore(0).setSpacingAfter(0).setLineSpacing(1).setAttributes({[DocumentApp.Attribute.FONT_SIZE]:1});}}
  });
 }
 para(body,'СУШИ БЕРИ • ТЕХНИКО-ТЕХНОЛОГИЧЕСКАЯ КАРТА № '+String(card.recipe.cardNumber||'—'),true);
 table(body,card.meta,W,[.15,.40,.16,.29]);
 pair(['1. Область применения',card.scope,[1]],['2. Требования к сырью',card.raw,[1]]);
 section(body,'3. Рецептура (нормы закладки сырья)',card.ingredients,W,[.06,.46,.16,.16,.16],true);
 section(body,'4. Технологический процесс',card.process,W,[.25,.75],true);
 pair(['5. Оформление, подача, реализация и хранение',card.storage,[.35,.65]],['6. Показатели качества и безопасности',card.quality,[.32,.68],true]);
 const ar=[];for(let i=0;i<card.allergens.length;i+=2)ar.push([card.allergens[i][0],card.allergens[i+1]?card.allergens[i+1][0]:'']);
 ar.push(['✓ — по составу; ? — уточнить','□ — отсутствие не подтверждено']);
 pair(['7. Пищевая ценность (КБЖУ)',card.nutrition,[.29,.18,.17,.18,.18],true],['Аллергены',ar,[.5,.5]]);
 table(body,card.signatures,W,[.18,.32,.22,.28]);
 para(body,(card.notes||[]).concat(['ГОСТ 31987-2012 • СанПиН 2.3/2.4.4282-26 • ТР ТС 021/2011']).join(' '));
 function compactEmpty(parent){for(let k=0;k<parent.getNumChildren();k++){const el=parent.getChild(k);if(el.getType()===DocumentApp.ElementType.PARAGRAPH&&!el.asParagraph().getText())el.asParagraph().setSpacingBefore(0).setSpacingAfter(0).setLineSpacing(1).setAttributes({[DocumentApp.Attribute.FONT_SIZE]:1});else if(el.getType()===DocumentApp.ElementType.TABLE){const t=el.asTable();for(let i=0;i<t.getNumRows();i++)for(let j=0;j<t.getRow(i).getNumCells();j++)compactEmpty(t.getCell(i,j));}}}
 compactEmpty(body);
}

function formatBody(body, packet) {
 if(packet.redCard){formatRedCard(body,packet.redCard);return;}
 const r=packet.recipe,sections=packet.sections.map(s=>[s[0],s[1]]);
 if(sections.length===6)sections.unshift(['1. Область применения',[[String(r.scope||('Блюдо «'+r.name+'». Предприятия изготовления и реализации: [уточнить].'))]]]);
 sections.forEach((s,i)=>s[0]=s[0].replace(/^\d+\./,String(i+1)+'.'));
 if(sections[2][1][0].length===3)sections[2][1]=sections[2][1].map((row,i)=>[...row,i===0?'Отходы, %':i===sections[2][1].length-1?'':r.ingredients&&r.ingredients[i-1]&&r.ingredients[i-1].lossPercent!=null?String(r.ingredients[i-1].lossPercent):'—']);
 body.clear().setPageWidth(595.28).setPageHeight(841.89).setMarginTop(22).setMarginBottom(22).setMarginLeft(25).setMarginRight(25);
 const title=body.appendParagraph('ТЕХНИКО-ТЕХНОЛОГИЧЕСКАЯ КАРТА ('+String(packet.projectName||r.projectName||'Суши Бери')+')');title.editAsText().setFontFamily('Arial').setFontSize(10).setBold(true).setForegroundColor('#651D2C');
 if(body.getChild(0).getType()===DocumentApp.ElementType.PARAGRAPH&&!body.getChild(0).asParagraph().getText())body.getChild(0).removeFromParent();
 addTable(body,[['Блюдо',String(r.name),'Дата',String(r.cardDate||'—')],['Категория',String(r.category||'—'),'ТТК №',String(r.cardNumber||'—')],['Статус','Рецептура готова','Количество',r.pieces?String(r.pieces)+' шт.':'—']],false,545);
 const top=body.appendTable([['','']]);top.setBorderColor('#D9B7A3').setBorderWidth(0);top.setColumnWidth(0,272.5).setColumnWidth(1,272.5);
 addSection(top.getCell(0,0),sections[0],265);addSection(top.getCell(0,1),sections[1],265);
 body.appendParagraph('');addCompactRecipeSection(body,sections[2],545);
 addSection(body,sections[3],545);
 const lower=body.appendTable([['','']]);lower.setBorderColor('#D9B7A3').setBorderWidth(0);lower.setColumnWidth(0,272.5).setColumnWidth(1,272.5);
 addSection(lower.getCell(0,0),sections[4],265);addSection(lower.getCell(0,1),['6. Показатели качества',sections[5][1].filter(row=>row[0]!=='Безопасность')],265);
 const safetyRows=sections[5][1].filter(row=>row[0]==='Безопасность');
 body.appendParagraph('');addSection(body,['Безопасность',[[safetyRows.map(row=>row[1]).join('\n')||'—']]],545);
 body.appendParagraph('');addSection(body,sections[6],545);
 addTable(body,[['Разработал',String(r.chef||'—'),'Утверждаю',String(r.approver||'—')]],false,545);
 compactCardBody(body);
}
/** The editable Google Doc uses the same compact multicolumn arrangement
 * as the canonical PDF. Each ingredient is retained; no row is truncated. */
function addCompactRecipeSection(parent,section,width){
 const rows=section[1],items=rows.slice(1,-1);
 const count=items.length,columns=count>65?4:count>46?3:count>18?2:1;
 if(columns===1){addSection(parent,section,width);return}
 const band=parent.appendTable([[String(section[0])]]);
 band.setColumnWidth(0,width).setBorderWidth(0);
 band.getCell(0,0).setBackgroundColor('#651D2C');
 band.getCell(0,0).editAsText().setForegroundColor('#FFF8F1').setBold(true);
 const grid=parent.appendTable([Array(columns).fill('')]);
 grid.setBorderWidth(0).setBorderColor('#FFF1E5');
 const gap=5,columnWidth=(width-gap*(columns-1))/columns;
 const perColumn=Math.ceil(count/columns);
 for(let i=0;i<columns;i++){
  const cell=grid.getCell(0,i);
  cell.setBackgroundColor('#FFF1E5').setPaddingTop(0).setPaddingBottom(0).setPaddingLeft(1).setPaddingRight(1);
  grid.setColumnWidth(i,columnWidth+gap);
  const group=items.slice(i*perColumn,(i+1)*perColumn);
  if(group.length)addTable(cell,[rows[0],...group],true,columnWidth);
 }
 addTable(parent,[rows[rows.length-1]],false,width);
 parent.appendParagraph('');
}

function addSection(parent,section,width){
 const band=parent.appendTable([[String(section[0])]]);band.setColumnWidth(0,width);band.setBorderWidth(0);band.getCell(0,0).setBackgroundColor('#651D2C');band.getCell(0,0).editAsText().setForegroundColor('#FFF8F1').setBold(true);
 addTable(parent,section[1],section[1][0].length>1,width);parent.appendParagraph('');
}
function addTable(parent,rows,header,width){
 const table=parent.appendTable(rows.map(row=>row.map(String)));table.setBorderColor('#D9B7A3').setBorderWidth(.4);
 const shares=rows[0][0].indexOf('Наименование')===0&&rows[0].length===4?[.52,.16,.16,.16]:layoutColumnShares(rows[0].length);shares.forEach((share,col)=>table.setColumnWidth(col,(width||545)*share));
 for(let i=0;i<table.getNumRows();i++)for(let j=0;j<table.getRow(i).getNumCells();j++){
  const cell=table.getCell(i,j);const label=!header&&rows[0].length===4&&j%2===0;cell.setBackgroundColor((header&&i===0)||label?'#F5DCC9':'#FFF8F1');cell.editAsText().setBold(header&&i===0).setForegroundColor('#4A1723');
 }
 return table;
}
/** Canonical one-page A4 copy alongside the editable Google Docs tab.
 * The PDF bytes originate from the validated server-side one-page exporter;
 * no information is dropped to force Google Docs' editor pagination. */
function saveOnePagePdf(target,recipe,packet,previousPdfId){
 const data=String(packet.pdfBase64||'');
 if(packet.pdfPageCount!==1||data.length<20||data.length>4300000||!/^[A-Za-z0-9+/=]+$/.test(data))
  throw Error('Не получен проверенный одностраничный PDF A4. Обновите сервер синхронизации.');
 const bytes=Utilities.base64Decode(data);
 if(bytes.length>3145728||bytes.length<100||String.fromCharCode.apply(null,bytes.slice(0,5))!=='%PDF-')
  throw Error('Некорректный PDF A4');
 const folder=DriveApp.getFolderById(target.folderId);
 const found=folder.getFoldersByName('ТТК PDF A4');
 const pdfFolder=found.hasNext()?found.next():folder.createFolder('ТТК PDF A4');
 const safeName=String(recipe.name||'ТТК').replace(/[\\/\n\r:*?"<>|]/g,' ').trim().slice(0,85);
 const filename='ТТК_'+safeName+'_'+String(recipe.id).slice(0,12)+'.pdf';
 const file=pdfFolder.createFile(Utilities.newBlob(bytes,'application/pdf',filename));
 if(previousPdfId&&previousPdfId!==file.getId()){
  try{const old=DriveApp.getFileById(previousPdfId);if(!old.isTrashed())old.setTrashed(true)}catch(error){console.warn('Старый PDF остался: '+error)}
 }
 return {pdfFileId:file.getId(),pdfUrl:file.getUrl()};
}

/** Delete one owned recipe tab and its matching A4 PDF; never delete a project document,
 * category, another recipe's tab or an unrelated Drive file. Existing backups stay intact.
 * Owner must publish a new Apps Script web-app version to enable this action. */
function deleteOwnedRecipe(properties,packet) {
 const recipeId=packet.recipeId;
 if(typeof recipeId!=='string'||!/^[A-Za-z0-9_-]{1,160}$/.test(recipeId))throw Error('Неверный ID удаляемой ТТК.');
 const identity=projectIdentity(packet);
 const slot='project_'+identity.projectId.replace(/[^a-z0-9_-]/gi,'_').slice(0,85);
 const project=JSON.parse(properties.getProperty(slot)||'{}');
 const known=KNOWN_PROJECTS[identity.projectId];
 const folderId=project.folderId||known?.folderId;
 const documentId=project.documentId||known?.documentId;
 if(!documentId||!folderId)throw Error('Для удаления Google ТТК нужно выбрать существующий проект.');
 const hash=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,recipeId)
  .map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');
 const recordKey='recipe_'+hash;
 const previous=JSON.parse(properties.getProperty(recordKey)||'{}');
 if(!previous.tabId&&!previous.pdfFileId)
  return {ok:true,recipeId,found:false,deleted:false,tabDeleted:false,pdfTrashed:false};
 if(previous.documentId!==documentId)throw Error('ТТК записана в другом проекте. Удаление остановлено.');
 let tabDeleted=false,pdfTrashed=false;
 if(previous.tabId){
  const tabs=flattenTabs(docsApi('?includeTabsContent=true',null,documentId).tabs);
  const tab=tabs.find(t=>t.tabProperties.tabId===previous.tabId);
  if(tab){
   if(!tab.tabProperties.parentTabId)throw Error('Нельзя удалить основную вкладку категории.');
   docsApi(':batchUpdate',{requests:[{deleteTab:{tabId:previous.tabId}}]},documentId);
   tabDeleted=true;
  }
 }
 if(previous.pdfFileId){
  let file;
  try{file=DriveApp.getFileById(previous.pdfFileId)}
  catch(e){if(!/not found|не найден|does not exist/i.test(String(e)))throw e}
  if(file&&!file.isTrashed()){
   const parents=file.getParents();let owned=false;
   while(parents.hasNext()){
    const parent=parents.next();
    if(parent.getName()!=='ТТК PDF A4')continue;
    const grand=parent.getParents();
    while(grand.hasNext())if(grand.next().getId()===folderId){owned=true;break}
   }
   if(!owned)throw Error('PDF не находится в папке выбранного проекта — удаление остановлено.');
   file.setTrashed(true);pdfTrashed=true;
  }
 }
 properties.deleteProperty(recordKey);
 return {ok:true,recipeId,found:true,deleted:true,tabDeleted,pdfTrashed};
}

function doPost(event) {
  let lock;
  try {
    const packet=JSON.parse(event.postData.contents), properties=PropertiesService.getScriptProperties();
    const key=properties.getProperty('CONNECTION_KEY');
    if(!key||packet.key!==key)return jsonResponse({ok:false,error:'Неверный ключ подключения Google.'});
    if(packet.action==='check'){DocumentApp.openById(WORKING_DOCUMENT_ID).saveAndClose();return jsonResponse({ok:true,documentUrl:'https://docs.google.com/document/d/'+WORKING_DOCUMENT_ID+'/edit',pdfA4Supported:true,receiverVersion:TTK_RECEIVER_VERSION})}
    if(!['sync','ensureProject','deleteRecipe'].includes(packet.action))throw Error('Неизвестное действие синхронизации.');
    const r=packet.recipe;
    if(packet.action==='sync'&&(!r||r.status!=='ready'||!r.id||!Array.isArray(packet.sections)))throw Error('Разрешены только готовые ТТК.');
    if(packet.action==='sync'&&!/^[a-f0-9]{64}$/.test(packet.digest||''))throw Error('Неверная версия ТТК.');
    lock=LockService.getScriptLock();lock.waitLock(25000);
    if(packet.action==='deleteRecipe')return jsonResponse(deleteOwnedRecipe(properties,packet));
    const target=projectStorage(properties,packet),documentId=target.documentId;
    if(packet.action==='ensureProject')return jsonResponse({ok:true,...target,pdfA4Supported:true,receiverVersion:TTK_RECEIVER_VERSION});
    packet.projectName=target.projectName;
    const recordKey='recipe_'+Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(r.id)).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');
    const previous=JSON.parse(properties.getProperty(recordKey)||'{}');
    let tabs=flattenTabs(docsApi('?includeTabsContent=true',null,documentId).tabs);
    let category=tabs.find(tab=>!tab.tabProperties.parentTabId&&tab.tabProperties.title===r.category);
    const parentId=category?category.tabProperties.tabId:addTab(String(r.category||'Без категории'),null,documentId);
    // Persist a newly created tab ID BEFORE populating it. A retry repairs the same tab.
    const marker='AI-'+recordKey.slice(7,19),title=(String(r.name)+' №'+String(r.cardNumber||'')).slice(0,95);
    let tabId=previous.documentId&&previous.documentId!==documentId?'':previous.tabId;
    if(!tabId||!tabs.some(tab=>tab.tabProperties.tabId===tabId)){
      const interrupted=tabs.find(tab=>tab.tabProperties.title===marker);
      tabId=interrupted?interrupted.tabProperties.tabId:addTab(marker,parentId,documentId);
      properties.setProperty(recordKey,JSON.stringify({tabId,documentId}));
    }
    const changed=previous.digest!==packet.digest||previous.layoutVersion!==TTK_LAYOUT_VERSION||
      previous.documentId!==documentId||!previous.pdfFileId;
    if(changed){
      const {document,body}=openRecipeTab(documentId,tabId);
      formatBody(body,packet);document.saveAndClose();
      docsApi(':batchUpdate',{requests:[{updateDocumentTabProperties:{tabProperties:{tabId,title,parentTabId:parentId},fields:'title,parentTabId'}}]},documentId);
      if(packet.redCard){docsApi(':batchUpdate',{requests:[{updateDocumentStyle:{tabId,documentStyle:{background:{color:{color:{rgbColor:{red:1,green:1,blue:1}}}}},fields:'background'}}]},documentId);}else normalizeCardTextHighlights(tabId,documentId);
      // Keep the independent tab A4-sized even if the containing project has
      // legacy default margins. The matching PDF above is always one page.
      docsApi(':batchUpdate',{requests:[{updateDocumentStyle:{
        tabId,documentStyle:{
          pageSize:{width:{magnitude:595.28,unit:'PT'},height:{magnitude:841.89,unit:'PT'}},
          marginTop:{magnitude:22,unit:'PT'},marginBottom:{magnitude:22,unit:'PT'},
          marginLeft:{magnitude:25,unit:'PT'},marginRight:{magnitude:25,unit:'PT'}
        },fields:'pageSize,marginTop,marginBottom,marginLeft,marginRight'
      }}]},documentId);
      // Only switch the recorded version after both Google Docs and the PDF
      // have been durably created. Old PDFs survive any failed save attempt.
      const pdf=saveOnePagePdf(target,r,packet,previous.pdfFileId);
      properties.setProperty(recordKey,JSON.stringify({
        tabId,documentId,digest:packet.digest,layoutVersion:TTK_LAYOUT_VERSION,...pdf
      }));
      previous.pdfFileId=pdf.pdfFileId;previous.pdfUrl=pdf.pdfUrl;
    }
    let pdfUrl=previous.pdfUrl;
    if(previous.pdfFileId&&!pdfUrl){
      try{pdfUrl=DriveApp.getFileById(previous.pdfFileId).getUrl()}catch(e){}
    }
    return jsonResponse({ok:true,recipeId:r.id,digest:packet.digest,projectId:target.projectId,
      folderUrl:target.folderUrl,tabId,documentUrl:target.documentUrl+'?tab='+tabId,pdfUrl,pdfA4Supported:true,receiverVersion:TTK_RECEIVER_VERSION});
  } catch(error) { console.error('FARRUH AI ТТК: '+String(error.message||error).slice(0,240));return jsonResponse({ok:false,error:String(error.message||error)}) }
  finally { if(lock&&lock.hasLock())lock.releaseLock() }
}

/** Shared formatting for new and existing cards; identifiers and recipe content survive. */
function layoutColumnShares(columns){return ({1:[1],2:[.28,.72],3:[.60,.20,.20],4:[.15,.40,.15,.30],5:[.30,.175,.175,.175,.175]})[columns]||Array(columns).fill(1/columns)}
function compactCardBody(body){
 const name='';
 function style(parent,bg){for(let i=0;i<parent.getNumChildren();i++){const e=parent.getChild(i);if(e.getType()===DocumentApp.ElementType.PARAGRAPH){const p=e.asParagraph(),t=p.getText();p.setHeading(DocumentApp.ParagraphHeading.NORMAL).setSpacingBefore(0).setSpacingAfter(t?2:0).setLineSpacing(1);p.editAsText().setFontFamily('Arial').setUnderline(false).setItalic(false).setBackgroundColor(bg||'#FFF1E5').setForegroundColor(bg&&bg.toUpperCase()==='#651D2C'?'#FFF8F1':'#4A1723').setBold((bg&&['#651D2C','#F5DCC9'].includes(bg.toUpperCase()))||t===name||t.indexOf('ТЕХНИКО-ТЕХНОЛОГИЧЕСКАЯ КАРТА')===0);if(!t){p.setAttributes({[DocumentApp.Attribute.FONT_SIZE]:1});p.editAsText().setFontSize(1);}else p.editAsText().setFontSize(t===name?17:t.indexOf('ТЕХНИКО-ТЕХНОЛОГИЧЕСКАЯ КАРТА')===0?10:8);}else if(e.getType()===DocumentApp.ElementType.TABLE){const table=e.asTable();for(let r=0;r<table.getNumRows();r++)for(let c=0;c<table.getRow(r).getNumCells();c++){const cell=table.getCell(r,c);cell.setVerticalAlignment(DocumentApp.VerticalAlignment.TOP);if(!cell.getBackgroundColor())cell.setBackgroundColor('#FFF1E5');cell.setPaddingTop(2).setPaddingBottom(2).setPaddingLeft(3).setPaddingRight(3);style(cell,cell.getBackgroundColor()||bg||'#FFF1E5');}}}}
 style(body,'#FFF1E5');return 8;
}
function reformatExistingTtk(){
 const document=DocumentApp.openById(WORKING_DOCUMENT_ID);let count=0;const tabsToStyle=[];
 flattenTabs(docsApi('?includeTabsContent=true').tabs).filter(t=>t.tabProperties.parentTabId).forEach(tab=>{
  const body=document.getTab(tab.tabProperties.tabId).asDocumentTab().getBody(),sections=[];let current,safetySection=false;
  const r={name:tab.tabProperties.title.replace(/ №.*$/,''),category:'',cardNumber:'',cardDate:'',chef:'',approver:''};
  function visit(parent){for(let i=0;i<parent.getNumChildren();i++){const e=parent.getChild(i);
   if(e.getType()===DocumentApp.ElementType.PARAGRAPH){const t=e.asParagraph().getText();if(/^\d+\./.test(t)){current=[t,[]];sections.push(current);}continue;}
   if(e.getType()!==DocumentApp.ElementType.TABLE)continue;const table=e.asTable();let nested=false;
   for(let n=0;n<table.getNumRows();n++)for(let c=0;c<table.getRow(n).getNumCells();c++){const cell=table.getCell(n,c);for(let j=0;j<cell.getNumChildren();j++)if(cell.getChild(j).getType()===DocumentApp.ElementType.TABLE)nested=true;}
   if(nested){for(let n=0;n<table.getNumRows();n++)for(let c=0;c<table.getRow(n).getNumCells();c++)visit(table.getCell(n,c));continue;}
   const rows=[];for(let n=0;n<table.getNumRows();n++){const row=[];for(let c=0;c<table.getRow(n).getNumCells();c++)row.push(table.getCell(n,c).getText());rows.push(row);}
   const first=rows[0][0];if(/^\d+\./.test(first)&&rows[0].length===1){current=[first,[]];sections.push(current);safetySection=false;}
   else if(first==='Безопасность'&&rows.length===1&&rows[0].length===1){safetySection=true;}
   else if(safetySection){if(sections[5])sections[5][1].push(['Безопасность',rows[0][0]]);safetySection=false;}
   else if(first==='Категория'){r.category=rows[0][1];r.cardNumber=rows[0][3];r.cardDate=rows[1][1];}
   else if(first==='Блюдо'){r.name=rows[0][1];r.cardDate=rows[0][3];r.category=rows[1][1];r.cardNumber=rows[1][3];if(rows[2]){const pieces=String(rows[2][3]).match(/\d+/);if(pieces)r.pieces=Number(pieces[0]);}}
   else if(/^Разработал/.test(first)){r.chef=rows[0][1];r.approver=rows[0][3];}
   else if(current)current[1]=rows;
  }}visit(body);
  if(sections.length!==7||sections.some(s=>!s[1].length))return;
  const last=sections[2][1].slice(-1)[0],mass=String(last[last.length-1]).replace(/[^0-9.,]/g,'').replace(',','.');if(mass)r.netYieldGrams=Number(mass);
  const pieces=String(last[0]).match(/\((\d+) шт/);if(pieces)r.pieces=Number(pieces[1]);formatBody(body,{recipe:r,sections});tabsToStyle.push(tab.tabProperties.tabId);count++;
 });document.saveAndClose();tabsToStyle.forEach(normalizeCardTextHighlights);console.log('Исправлено оформление ТТК: '+count);
}

function normalizeCardTextHighlights(tabId,documentId=WORKING_DOCUMENT_ID) {
 docsApi(':batchUpdate',{requests:[{updateDocumentStyle:{documentStyle:{background:{color:{color:{rgbColor:{red:1,green:241/255,blue:229/255}}}}},fields:'background'}},{updateDocumentStyle:{tabId,documentStyle:{background:{color:{color:{rgbColor:{red:1,green:241/255,blue:229/255}}}}},fields:'background'}}]},documentId);
}
