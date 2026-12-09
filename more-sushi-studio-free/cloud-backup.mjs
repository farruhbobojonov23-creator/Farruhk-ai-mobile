// Opt-in backup transport. Only publishable API key, no stored passwords or privileged keys.
const base='https://mhsmmssipligbmvfzkce.supabase.co';
const key="sb_publishable_JKA5HzoGDIkLxBnctT27hw_TBIqnoc0";
// Browser session only; never persist a password. Excluded from business-data exports.
const storageKey='sb-mss-cloud-auth-v1';
let session=null, chain=Promise.resolve();
function stored(){try{return JSON.parse(globalThis.localStorage?.getItem(storageKey)||'null')}catch{return null}}
function persist(value){session=value;try{if(value?.refresh)globalThis.localStorage?.setItem(storageKey,JSON.stringify(value));else globalThis.localStorage?.removeItem(storageKey)}catch{}}
export function sessionSaved(){const s=stored();return !!(valid(s)&&s.refresh&&s.user===session?.user&&s.refresh===session?.refresh)}
function valid(s){return !!s&&typeof s.token==='string'&&typeof s.user==='string'&&Number.isFinite(s.expires)}
function current(){const s=stored();if(valid(s))session=s;return session}
function locked(fn){const run=()=>globalThis.navigator?.locks?.request?globalThis.navigator.locks.request(storageKey,fn):fn();const next=chain.then(run,run);chain=next.catch(()=>{});return next}
function fromResponse(d,prior){if(!d.access_token||!(d.user?.id||prior?.user))throw Error('Не получена сессия');return {token:d.access_token,refresh:d.refresh_token||null,user:d.user?.id||prior.user,expires:Date.now()+Number(d.expires_in||3600)*1000-60000}}
export function signedIn(){const s=current();return valid(s)&&(Date.now()<s.expires||!!s.refresh)}
export function accountId(){return signedIn()?current().user:null}
export async function signIn(email,password){return locked(async()=>{
 const r=await fetch(base+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({email,password})});
 if(!r.ok)throw Error('Вход не выполнен: проверьте учётные данные');
 persist(fromResponse(await r.json()));
})}
export function signOut(){const s=current();persist(null);return locked(async()=>{persist(null);if(s?.refresh)try{await fetch(base+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+s.token}})}catch{}})}
export async function restoreSession(){return locked(async()=>{
 const s=current();if(!valid(s))return false;if(Date.now()<s.expires)return true;if(!s.refresh){persist(null);return false}
 const r=await fetch(base+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:s.refresh})});
 if(!r.ok){if(r.status===400||r.status===401||r.status===403){persist(null);return false}throw Error('Не удалось обновить сессию: HTTP '+r.status)}
 const d=await r.json();if(!d.refresh_token)throw Error('Не получен новый токен сессии');persist(fromResponse(d,s));return true
})}
if(typeof window!=='undefined')window.addEventListener('storage',e=>{if(e.key===storageKey||e.key===null)session=stored()});
async function api(query,method='GET',payload,table='mss_studio_backup_v1'){
 if(!await restoreSession())throw Error('Войдите в облако заново');
 const r=await fetch(base+'/rest/v1/'+table+query,{method,headers:{apikey:key,Authorization:'Bearer '+session.token,'Content-Type':'application/json',Prefer:'return=representation'},...(payload===undefined?{}:{body:JSON.stringify(payload)})});
 if(!r.ok){if(r.status===401&&session?.refresh){session.expires=0;persist(session);}if(r.status===409)throw Error('Копия изменилась на другом устройстве; прочитайте её снова');throw Error('Облако: HTTP '+r.status)}
 return r.json();
}
export async function readBackup(){const rows=await api('?select=revision,docs,saved_at&limit=1');return rows[0]||null}
export async function saveBackup(docs,priorRevision){
 const record={revision:crypto.randomUUID(),docs,saved_at:new Date().toISOString()};
 const rows=priorRevision?await api('?revision=eq.'+encodeURIComponent(priorRevision),'PATCH',record):await api('','POST',record);
 if(rows.length!==1)throw Error('Копия изменилась на другом устройстве; прочитайте её снова');
 return rows[0];
}

export async function readShared(){const rows=await api('?select=revision,docs,ingredients,saved_at&limit=1');return rows[0]||null}
export async function saveShared(docs,ingredients,priorRevision){
 const record={revision:crypto.randomUUID(),docs,ingredients,saved_at:new Date().toISOString()};
 const rows=priorRevision?await api('?revision=eq.'+encodeURIComponent(priorRevision),'PATCH',record):await api('','POST',record);
 if(rows.length!==1)throw Error('Общая база изменилась на другом устройстве. Повторите синхронизацию.');
 return rows[0];
}

const assetTable='mss_studio_assets_v1';
export async function listAssets(){const out=[];for(let offset=0;;offset+=200){const rows=await api('?select=asset_id,revision,digest&order=asset_id&limit=200&offset='+offset,'GET',undefined,assetTable);out.push(...rows);if(rows.length<200)return out;if(offset>=10000)throw Error('Слишком много облачных файлов')}}
const assetFilter=id=>'asset_id=eq.'+encodeURIComponent(id);
export async function readAsset(id,revision){const rows=await api('?select=asset_id,revision,digest,payload&'+assetFilter(id)+'&revision=eq.'+encodeURIComponent(revision),'GET',undefined,assetTable);if(rows.length!==1)throw Error('Файл изменился, повторите синхронизацию');return rows[0]}
export async function saveAsset(id,digest,payload,prior){const record={asset_id:id,digest,payload,revision:crypto.randomUUID(),saved_at:new Date().toISOString()};const rows=prior?await api('?'+assetFilter(id)+'&revision=eq.'+encodeURIComponent(prior),'PATCH',record,assetTable):await api('','POST',record,assetTable);if(rows.length!==1)throw Error('Файл изменился, повторите синхронизацию');return rows[0]}

const sharedTableV2='mss_studio_shared_v2';
export async function readSharedV2(){
 const rows=await api('?select=revision,docs,ingredients,state,saved_at&limit=1','GET',undefined,sharedTableV2);return rows[0]||null;
}
export async function readNutritionDocs(){
 const rows=await api('?select=docs&limit=1','GET',undefined,sharedTableV2);
 return Array.isArray(rows[0]?.docs)?rows[0].docs:[];
}
export async function readLegacySharedV2(){
 const legacy=await readShared();
 const assets=await api('?select=payload&asset_id=eq.raw-visibility&limit=1','GET',undefined,assetTable);
 const p=assets[0]?.payload;
 const keys=p?.kind==='visibility'&&Array.isArray(p.keys)?p.keys:[];
 return {docs:legacy?.docs||[],ingredients:legacy?.ingredients||{},state:{legacyVisibility:p?.kind==='visibility'&&Array.isArray(p.keys),visibility:Object.fromEntries(keys.filter(k=>typeof k==='string'&&!['__proto__','constructor','prototype'].includes(k)).map(k=>[k,true])),deletedDocs:[],conflicts:[]}};
}
export async function saveSharedV2(data,priorRevision){
 const record={revision:crypto.randomUUID(),docs:data.docs,ingredients:data.ingredients,state:data.state,saved_at:new Date().toISOString()};
 const rows=priorRevision?await api('?revision=eq.'+encodeURIComponent(priorRevision),'PATCH',record,sharedTableV2):await api('','POST',record,sharedTableV2);
 if(rows.length!==1)throw Error('Общая база изменилась. Повторная синхронизация.');
 return rows[0];
}

 // Realtime is only an invalidation signal; all data still uses authenticated revision-guarded REST.
 export function watchSharedChanges(onChange,Socket=globalThis.WebSocket){
  let stopped=false,ws=null,beat=0,deadline=0,joined=false,heartbeatRef=null,seq=0;
  const owner=accountId(),topic='realtime:mss-studio-changes',joinRef='1';
  let token='';
  const close=()=>{if(stopped)return;stopped=true;clearInterval(beat);clearTimeout(deadline);try{ws?.close()}catch{}};
  const send=(event,payload={},target=topic,ref=String(++seq+1))=>{if(stopped||ws?.readyState!==1)return;ws.send(JSON.stringify({topic:target,event,payload,ref,join_ref:target===topic?joinRef:null}));return ref};
  if(!owner||typeof Socket!=='function'){close();return {close,active:()=>false}}
  (async()=>{
   try{
    if(!await restoreSession()||stopped||accountId()!==owner){close();return}
    token=current().token;
    ws=new Socket(base.replace(/^https:/,'wss:')+'/realtime/v1/websocket?apikey='+encodeURIComponent(key)+'&vsn=1.0.0');
    deadline=setTimeout(close,10000);
    ws.onopen=()=>{
     if(stopped||accountId()!==owner){close();return}
     const postgres_changes=['mss_studio_shared_v2','mss_studio_assets_v1'].flatMap(table=>['INSERT','UPDATE'].map(event=>({event,schema:'public',table,filter:'owner_id=eq.'+owner})));
     send('phx_join',{config:{broadcast:{ack:false,self:false},presence:{enabled:false},postgres_changes,private:false},access_token:token},topic,joinRef);
    };
    ws.onmessage=event=>{
     if(stopped||accountId()!==owner){close();return}
     let msg;try{msg=JSON.parse(event.data)}catch{return}
     if(msg.event==='phx_reply'&&msg.topic==='phoenix'&&msg.ref===heartbeatRef){heartbeatRef=null;return}
     if(msg.topic!==topic)return;
     if(msg.event==='phx_error'||msg.event==='phx_close'){close();return}
     if(msg.event==='phx_reply'&&msg.ref===joinRef){
      if(msg.payload?.status!=='ok'||msg.payload?.response?.postgres_changes?.length!==4){close();return}
      clearTimeout(deadline);joined=true;onChange(null);
      return;
     }
     if(joined&&msg.event==='system'&&msg.payload?.status==='error'){close();return}
     if(joined&&msg.event==='postgres_changes'){
      const table=msg.payload?.data?.table;
      if(table==='mss_studio_shared_v2'||table==='mss_studio_assets_v1')onChange(table);
     }
    };
    ws.onerror=close;ws.onclose=close;
    beat=setInterval(async()=>{
     try{
      if(stopped||heartbeatRef!==null||accountId()!==owner||!await restoreSession()){close();return}
      if(stopped||accountId()!==owner)return;
      const next=current().token;if(next!==token){token=next;send('access_token',{access_token:token})}
      heartbeatRef=send('heartbeat',{},'phoenix')??null;
     }catch{close()}
    },20000);
   }catch{close()}
  })();
  return {close,active:()=>!stopped};
 }

 // Initialize once per page after session restore. A queued invalidation survives an editor or busy sync.
 let realtimeController=null;
 export function enableRealtime(state,sync){
  if(realtimeController){realtimeController();return}
  let channel=null,owner=null,pending=false,photo=false,timer=0,retryAt=0;
  function flush(){
   clearTimeout(timer);timer=0;
   const [baseOn,photoOn,busy]=state();
   if(!pending||(!baseOn&&!photoOn)||document.hidden||navigator.onLine===false)return;
   if(busy){timer=setTimeout(flush,250);return}
   const withPhoto=photo;pending=false;photo=false;sync(withPhoto);
  }
  function queue(table){pending=true;photo||=table!=='mss_studio_shared_v2';if(!timer)timer=setTimeout(flush,100)}
  function maintain(){
   const id=accountId(),[baseOn,photoOn]=state();
   if(id!==owner){channel?.close();channel=null;owner=id;pending=false;photo=false;retryAt=0}
   if(!id||(!baseOn&&!photoOn)||navigator.onLine===false||document.hidden){channel?.close();channel=null;return}
   if((!channel||!channel.active())&&Date.now()>=retryAt){channel=watchSharedChanges(queue);retryAt=Date.now()+5000}
   if(!timer)flush();
  }
  realtimeController=maintain;
  setInterval(maintain,1000);
  window.addEventListener('online',maintain);
  window.addEventListener('focus',maintain);
  document.addEventListener('visibilitychange',maintain);
  window.addEventListener('pagehide',()=>{channel?.close();channel=null;retryAt=0});
  maintain();
 }
