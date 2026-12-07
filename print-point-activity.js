// Point and device association comes only from actual journal entries.
const norm=s=>String(s||'').trim().toLocaleLowerCase('ru');
const recentEvent=e=>({at:e.at,result:e.result||'pending',staff:e.staff||'',product:e.product||'',copies:e.copies||0,point:e.point||''});
export function pointActivity(points,events,devices,now=Date.now()){
 const rows=new Map(points.map(point=>[norm(point),{point,failed24h:0,devices:[],events:[]}]));
 const latestPerDevice=new Map();
 for(const e of events.filter(e=>e&&Number.isFinite(Date.parse(e.at))).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))){
  if(e.deviceId&&!latestPerDevice.has(e.deviceId))latestPerDevice.set(e.deviceId,e);
  const row=rows.get(norm(e.point));
  if(!row)continue;
  const occurred=Date.parse(e.resultAt||e.at);
  if(e.result==='failed'&&occurred>now-86400000&&occurred<=now)row.failed24h++;
  if(row.events.length<15)row.events.push(recentEvent(e));
 }
 for(const d of devices){
  if(!d||d.revoked)continue;
  const last=latestPerDevice.get(d.id);
  const row=last&&rows.get(norm(last.point));
  if(row)row.devices.push({name:d.name||'Устройство',lastSeenAt:d.lastSeenAt||null,last:recentEvent(last)});
 }
 return [...rows.values()];
}

export function deviceActivity(id,events){
 return events.filter(e=>e?.deviceId===id&&Number.isFinite(Date.parse(e.at)))
  .sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)).slice(0,15).map(recentEvent);
}
