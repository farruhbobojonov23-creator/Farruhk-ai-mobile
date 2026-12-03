// Opt-in backup transport. Only publishable API key, no stored passwords or privileged keys.
const base='https://mhsmmssipligbmvfzkce.supabase.co';
const key="sb_publishable_JKA5HzoGDIkLxBnctT27hw_TBIqnoc0";
let session=null;
export function signedIn(){return !!session&&Date.now()<session.expires}
export async function signIn(email,password){
 const r=await fetch(base+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({email,password})});
 if(!r.ok)throw Error('Вход не выполнен: проверьте учётные данные');
 const d=await r.json();if(!d.access_token||!d.user?.id)throw Error('Не получена сессия');
 session={token:d.access_token,user:d.user.id,expires:Date.now()+Number(d.expires_in||3600)*1000-15000};
}
export function signOut(){session=null}
export function accountId(){return signedIn()?session.user:null}
async function api(query,method='GET',payload){
 if(!signedIn()){signOut();throw Error('Войдите в облако заново')}
 const r=await fetch(base+'/rest/v1/mss_studio_backup_v1'+query,{method,headers:{apikey:key,Authorization:'Bearer '+session.token,'Content-Type':'application/json',Prefer:'return=representation'},...(payload===undefined?{}:{body:JSON.stringify(payload)})});
 if(!r.ok){if(r.status===401)signOut();if(r.status===409)throw Error('Копия изменилась на другом устройстве; прочитайте её снова');throw Error('Облако: HTTP '+r.status)}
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
