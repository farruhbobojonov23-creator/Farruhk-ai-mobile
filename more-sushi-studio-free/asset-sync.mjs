// Non-destructive asset reconciliation; an absent local record is never a cloud delete.
import {canonical} from './shared-sync.mjs';
export async function assetDigest(payload){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(payload)));return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')}
export function assetAction(local,remote,baseline){
 if(!local&&!remote)return 'none';
 if(!remote)return 'push';
 if(!local)return 'pull';
 if(local===remote)return 'same';
 if(baseline===local)return 'pull';
 if(baseline===remote)return 'push';
 return 'conflict';
}
export async function syncAssets({transport,local,baseline={},readLocal,applyLocal,ensureAccount,onBaseline}){
 const remote=new Map((await transport.listAssets()).map(x=>[x.asset_id,x]));
 const conflicts=[];let pushed=0,pulled=0;
 const ids=new Set([...local.keys(),...remote.keys()]);
 for(const id of ids){
  ensureAccount();
  const payload=local.get(id),a=payload?await assetDigest(payload):null,b=remote.get(id);
  const old=Object.hasOwn(baseline,id)?baseline[id]:null,action=assetAction(a,b?.digest,old);
  if(action==='conflict'){conflicts.push(id);continue}
  const unchanged=async()=>{ensureAccount();const v=await readLocal(id);if((v?await assetDigest(v):null)!==a)throw Error('Локальный файл изменён. Повторите синхронизацию.')};
  if(action==='push'){await unchanged();await transport.saveAsset(id,a,payload,b?.revision);ensureAccount();pushed++;onBaseline(id,a)}
  else if(action==='pull'){const row=await transport.readAsset(id,b.revision);if(row.digest!==b.digest||await assetDigest(row.payload)!==b.digest)throw Error('Ошибка проверки облачного файла');await unchanged();await applyLocal(id,row.payload);ensureAccount();pulled++;onBaseline(id,b.digest)}
  else if(action==='same')onBaseline(id,a);
 }
 return {pushed,pulled,conflicts};
}
