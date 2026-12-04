// Account-scoped shared state. Explicit deletions survive stale clients; missing records alone never delete.
import {canonical,makeBaseline} from './shared-sync.mjs';
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o||{},k);
const safe=k=>typeof k==='string'&&k.length>0&&!['__proto__','constructor','prototype'].includes(k);
const unique=xs=>[...new Set(xs)].sort();
const same=(a,b)=>canonical(a)===canonical(b);
function strings(value){if(!Array.isArray(value)||value.some(k=>!safe(k)))throw Error('Некорректные отметки удаления');return unique(value)}
function visibility(value){if(!value||typeof value!=='object'||Array.isArray(value)||Object.entries(value).some(([k,v])=>!safe(k)||typeof v!=='boolean'))throw Error('Некорректная видимость сырья');return Object.assign(Object.create(null),value)}
export async function reconcileV2(remote,local,base={}){
 const rh=await makeBaseline(remote),lh=await makeBaseline(local);
 const state=remote.state||{},vis=visibility(state.visibility||{}),hidden=new Set(strings(local.hidden||[])),oldHidden=new Set(strings(base.hidden||[]));
 const deleted=new Set([...strings(state.deletedDocs||[]),...strings(local.deletedDocs||[])]);
 const conflicts=new Map((state.conflicts||[]).map(c=>[c.id,c]));
 const addConflict=(kind,key,record,hash)=>{const id=JSON.stringify([kind,key,hash]);if(!conflicts.has(id))conflicts.set(id,{id,kind,key,record})};
 // On migration, use one existing visibility list, never union historic deletions from unrelated caches.
 const hasCloudVisibility=state.initialized===true||state.legacyVisibility===true;
 if(base.version!==2&&hasCloudVisibility){const cloudHidden=Object.keys(vis).filter(k=>vis[k]).sort();if(!same([...hidden].sort(),cloudHidden)&&hidden.size)addConflict('Прежняя локальная видимость','raw-visibility',[...hidden].sort(),JSON.stringify([...hidden].sort()))}
 for(const k of new Set([...hidden,...oldHidden,...Object.keys(local.ingredients)])){
  const h=hidden.has(k);
  if(base.version===2){
   if(h!==oldHidden.has(k))vis[k]=h;
   else if(!own(vis,k)&&h)vis[k]=true;
   else if(!h&&own(local.ingredients,k)&&!own(base.ingredients,k)&&!own(rh.ingredients,k)&&!own(vis,k))vis[k]=false;
  }else if(!hasCloudVisibility&&h&&!own(vis,k))vis[k]=true;
 }
 // Explicit changes made after upgrade take priority, even before the first network sync.
 for(const [k,v] of Object.entries(visibility(local.pendingVisibility||{})))vis[k]=v;
 const merge=(r,l,rb,lb,old,kind,blocked)=>{
  const out=new Map(r);
  for(const [k,v] of l){
   if(blocked(k))continue;
   if(!out.has(k)){out.set(k,v);continue}
   if(rb[k]===lb[k]||own(old,k)&&old[k]===lb[k])continue;
   if(own(old,k)&&old[k]===rb[k]){out.set(k,v);continue}
   addConflict(kind,k,v,lb[k]);
  }
  for(const k of out.keys())if(blocked(k))out.delete(k);
  return out;
 };
 const rdocs=new Map(remote.docs.map(d=>[d.id,d])),ldocs=new Map(local.docs.map(d=>[d.id,d]));
 const allDocs=merge(rdocs,ldocs,rh.docs,lh.docs,base.docs,'ТТК',()=>false);
 // Do not delete a semi-finished recipe newly referenced on another client.
 for(const k of [...deleted]){
  const used=[...allDocs.values()].some(d=>d.id!==k&&!deleted.has(d.id)&&(d.rows||[]).some(r=>r.pfRef30?.split('/')[0]===k));
  if(used&&allDocs.has(k)){deleted.delete(k);addConflict('Удаление заблокировано: есть связанные ТТК',k,allDocs.get(k),rh.docs[k]||lh.docs[k]||'blocked')}
 }
 for(const k of deleted)allDocs.delete(k);
 if(base.version!==2)for(const [k,v] of Object.entries(local.ingredients))if(vis[k]===true)addConflict('Скрытое сырьё до перехода',k,v,lh.ingredients[k]);
 const raw=merge(new Map(Object.entries(remote.ingredients)),new Map(Object.entries(local.ingredients)),rh.ingredients,lh.ingredients,base.ingredients,'Сырьё',k=>vis[k]===true);
 const merged={docs:[...allDocs.values()].sort((a,b)=>a.id.localeCompare(b.id)),ingredients:Object.fromEntries(raw),state:{initialized:true,visibility:Object.fromEntries(Object.entries(vis).sort(([a],[b])=>a.localeCompare(b))),deletedDocs:unique([...deleted]),conflicts:[...conflicts.values()]}};
 const nextHidden=Object.keys(vis).filter(k=>vis[k]).sort();
 const baseline={...await makeBaseline(merged),hidden:nextHidden,version:2};
 const view={docs:merged.docs,ingredients:merged.ingredients,hidden:nextHidden,deletedDocs:merged.state.deletedDocs};
 const previous={docs:remote.docs,ingredients:remote.ingredients,state:remote.state||{}};
 const localView={docs:local.docs,ingredients:local.ingredients,hidden:unique(local.hidden||[]),deletedDocs:unique(local.deletedDocs||[])};
 return {merged,view,baseline,remoteChanged:!same(previous,merged),localChanged:!same(localView,view),conflicts:merged.state.conflicts.length};
}
