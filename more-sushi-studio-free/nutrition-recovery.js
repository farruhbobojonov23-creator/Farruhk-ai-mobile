/* Recover missing nutrition from the signed-in workspace only, never by title or category. */
(()=>{
'use strict';
const keys=['kcal','p','f','c'];
const text=x=>String(x??'').trim();
const name=x=>text(x).toLocaleLowerCase('ru-RU').replace(/\s+/gu,' ');
const grams=x=>text(x)===''?'':Number(text(x).replace(',','.'));
const valid=x=>text(x)!==''&&Number.isFinite(grams(x))&&grams(x)>=0;
const incomplete=d=>keys.some(k=>!valid(d?.fields?.[k]));
function recipe(d,map,seen=new Set()){
 if(!d?.id||!d.fields||!Array.isArray(d.rows)||seen.has(d.id)||grams(d.fields.yield)<=0||!Number.isFinite(grams(d.fields.yield)))return null;
 seen=new Set(seen).add(d.id);
 const rows=[];
 for(const r of d.rows){
  if(!name(r.name)&&text(r.gross)===''&&text(r.net)==='')continue;
  if(!name(r.name))return null;
  let component=null;
  if(r.pfRef30){const pf=map.get(r.pfRef30.split('/')[0]);component=recipe(pf,map,seen);if(!component)return null}
  rows.push([name(r.name),grams(r.gross),grams(r.net),text(r.pfRef30),component]);
 }
 if(!rows.length)return null;
 return [d.docType30||'dish',d.outputMode30||'single',grams(d.fields.yield),rows.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))];
}
function missingFrom(d,saved,local,source){
 if(d?.id!==saved?.id||!incomplete(d)||incomplete(saved)||d.outputMode30==='multi'||saved.outputMode30==='multi')return null;
 if(keys.some(k=>valid(d.fields?.[k])&&grams(d.fields[k])!==grams(saved.fields[k])))return null;
 const a=recipe(d,local),b=recipe(saved,source);
 if(!a||!b||JSON.stringify(a)!==JSON.stringify(b))return null;
 return Object.fromEntries(keys.filter(k=>!valid(d.fields[k])).map(k=>[k,String(grams(saved.fields[k]))]));
}
globalThis.MssNutritionRecovery={missingFrom,incomplete};
if(typeof document==='undefined')return;
let request=null,cache=null;
function savedSession(){try{return !!localStorage.getItem('sb-mss-cloud-auth-v1')}catch{return false}}
async function fromCloud(){
 if(!savedSession())return null;
 const api=await import('./cloud-backup.mjs?v=201');
 const id=api.accountId();
 if(!id)return null;
 if(cache?.id===id&&Date.now()-cache.at<20000)return cache.map;
 if(request?.id===id)return request.promise;
 const claim={id};
 claim.promise=api.readNutritionDocs().then(list=>{
  if(api.accountId()!==id||!savedSession())return null;
  const map=new Map(list.map(d=>[d.id,d]));cache={id,at:Date.now(),map};return map;
 }).finally(()=>{if(request===claim)request=null});
 request=claim;return claim.promise;
}
function apply(saved,source){
 const now=get();
 if(!saved||!source||now.id!==saved.id||!$('editor').classList.contains('active'))return false;
 const local=new Map(docs.map(d=>[d.id,d]));
 const patch=missingFrom(now,saved,local,source);
 if(!patch)return false;
 for(const [k,v] of Object.entries(patch)){field(k).value=v;delete lastNutritionAuto[k]}
 // Keep these as saved reference values, not disposable auto-calculator output.
 calc();
 return true;
}
let pending=null, epoch=0;
function refresh(snapshot){
 const id=active;
 if(!id||!$('editor').classList.contains('active')||!incomplete(get()))return null;
 const local=new Map(docs.map(d=>[d.id,d]));
 if(apply(snapshot?.id===id?snapshot:local.get(id),local)||!savedSession())return null;
 if(pending?.id===id)return pending.promise;
 const run=++epoch;
 let timeout;
 const task=Promise.race([fromCloud(),new Promise(resolve=>{timeout=setTimeout(()=>resolve(null),4500)})])
 .then(map=>{if(map&&epoch===run&&active===id)apply(map.get(id),map)})
 .catch(()=>{}).finally(()=>{clearTimeout(timeout);if(pending?.promise===task)pending=null});
 pending={id,promise:task};return task;
}
const oldOpen=openDoc;
openDoc=function(d){epoch++;pending=null;const out=oldOpen.call(this,d);refresh(d);return out};
const guarded=(fn,args,self)=>{
 const id=active;
 const wait=refresh();
 if(!wait)return fn.apply(self,args);
 return wait.then(()=>{if(active===id&&$('editor').classList.contains('active'))return fn.apply(self,args)});
};
const button=$('preview28'),prevPreview=button.onclick;
button.onclick=function(...args){return guarded(prevPreview,args,this)};
const prevPrint=printDoc;
printDoc=function(...args){return guarded(prevPrint,args,this)};
const cook=$('pfCookOpen');
if(cook)cook.addEventListener('click',event=>{
 if(cook._mssNutritionWaiting)return;
 const wait=refresh();
 if(!wait)return;
 event.stopImmediatePropagation();
 const id=active;
 void wait.then(()=>{
  if(active!==id||!$('editor').classList.contains('active'))return;
  cook._mssNutritionWaiting=true;try{cook.click()}finally{cook._mssNutritionWaiting=false}
 });
},true);
})();
