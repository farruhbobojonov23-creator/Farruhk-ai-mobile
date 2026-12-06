export const packUnits=['кг','л','шт','лист','пар'];
export const packaged=(unit)=>unit==='шт'||unit==='уп';
const token=/(?<![\d.,])(?<!\d\/)\d+(?:[.,]\d+)?\s*(кг|г|мл|л|лист(?:ов|а)?|пар(?:а)?|шт)(?=$|[^\p{L}\d])/giu;
export function inferPack(name){
 const tokens=[...String(name??'').normalize('NFKC').matchAll(token)].map(([part,unit])=>{
  unit=unit.toLowerCase();const size=Number(part.match(/\d+(?:[.,]\d+)?/u)[0].replace(',','.'));
  return [unit==='г'||unit==='мл'?size/1000:size,unit==='г'?'кг':unit==='мл'?'л':unit.startsWith('лист')?'лист':unit.startsWith('пар')?'пар':unit];
 }).filter(([n,u])=>Number.isFinite(n)&&n>0&&n<=100000&&(!['лист','пар','шт'].includes(u)||Number.isInteger(n)));
 const byUnit=new Map();
 for(const [n,u] of tokens){if(byUnit.has(u)&&byUnit.get(u)!==n)return null;byUnit.set(u,n);}
 // Prefer a stated net weight to a simultaneous volume (e.g. a bucket of sauce).
 if(byUnit.size>1&&!(byUnit.size===2&&byUnit.has('кг')&&byUnit.has('л')))return null;
 const unit=byUnit.has('кг')?'кг':byUnit.keys().next().value;
 return unit?{size:byUnit.get(unit),unit}:null;
}
