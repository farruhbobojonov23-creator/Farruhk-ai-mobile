// Lossless first merge and three-way per-record reconciliation. Never infer deletion from absence.
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
export const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
const same=(a,b)=>canonical(a)===canonical(b);
const recordMap=(rows,label)=>{if(!Array.isArray(rows))throw Error('Неверный формат: '+label);const m=new Map();for(const r of rows){if(!r||typeof r.id!=='string'||!r.id||m.has(r.id)||!r.fields||!Array.isArray(r.rows)||!Array.isArray(r.allergens))throw Error('Некорректная ТТК');m.set(r.id,r)}return m};
const ingredientMap=o=>{if(!o||typeof o!=='object'||Array.isArray(o))throw Error('Некорректная база сырья');return new Map(Object.entries(o).map(([k,v])=>{if(!k||!v||typeof v.name!=='string'||!v.name.trim()||['__proto__','constructor','prototype'].includes(k))throw Error('Некорректная позиция сырья');return [k,v]}))};
async function digest(value){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(value)));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')}
export async function makeBaseline(data){const docs=recordMap(data.docs,'ТТК'),raw=ingredientMap(data.ingredients);const hashes=async m=>Object.fromEntries(await Promise.all([...m].map(async([k,v])=>[k,await digest(v)])));return {docs:await hashes(docs),ingredients:await hashes(raw)}}
async function reconcile(remote,local,base,label){const merged=new Map(remote),conflicts=[];for(const [id,value] of local){if(!remote.has(id)){merged.set(id,value);continue}const other=remote.get(id);if(same(value,other))continue;const old=base&&own(base,id)?base[id]:null;const [a,b]=await Promise.all([digest(value),digest(other)]);if(old===a)continue;if(old===b){merged.set(id,value);continue}conflicts.push(label+': '+(value.fields?.title||value.name||id))}return {merged,conflicts}}
export async function reconcileShared(remote,local,baseline={}){
 const docs=await reconcile(recordMap(remote.docs,'ТТК'),recordMap(local.docs,'ТТК'),baseline.docs,'ТТК');
 const raw=await reconcile(ingredientMap(remote.ingredients),ingredientMap(local.ingredients),baseline.ingredients,'Сырьё');
 const conflicts=[...docs.conflicts,...raw.conflicts];
 if(conflicts.length)throw Error('Конфликт версий — ничего не заменено: '+conflicts.slice(0,5).join('; '));
 const merged={docs:[...docs.merged.values()].sort((a,b)=>a.id.localeCompare(b.id)),ingredients:Object.fromEntries(raw.merged)};
 return {merged,baseline:await makeBaseline(merged),remoteChanged:!same(remote,merged),localChanged:!same(local,merged)};
}
