// The owner workspace does not reuse the printer/guest WebView's local catalogue.
export const LEGACY_PRINT_CATALOG='farukh-print:catalog:v1';
export const OWNER_PRINT_CATALOG='farukh-print:owner-catalog:v1';

export function createOwnerCatalog(storage){
 const snapshot=()=>{
  const value=storage.getItem(OWNER_PRINT_CATALOG);
  if(value===null)return null;
  const state=JSON.parse(value);
  if(!Array.isArray(state?.products)||!Number.isSafeInteger(state?.revision)||state.revision<0||typeof state.dirty!=='boolean')
   throw Error('Локальная копия кабинета повреждена. Облачная база не изменена.');
  return state;
 };
 const save=(products,revision,dirty)=>{
  if(!Array.isArray(products)||!Number.isSafeInteger(revision)||revision<0)throw Error('Облачный каталог не загружен.');
  storage.setItem(OWNER_PRINT_CATALOG,JSON.stringify({products,revision,dirty}));
 };
 return {
  key:OWNER_PRINT_CATALOG,
  snapshot,
  token:()=>storage.getItem(OWNER_PRINT_CATALOG),
  getItem:()=>{const s=snapshot();return s?JSON.stringify(s.products):null},
  setItem:(_key,value)=>{
   const state=snapshot();
   if(!state)throw Error('Сначала загрузи каталог из облака.');
   save(JSON.parse(value),state.revision,true);
  },
  accept:(products,revision)=>save(products,revision,false),
  refresh:(products,revision)=>{
   const old=snapshot();
   if(old&&(old.revision>revision||old.dirty))return false;
   save(products,revision,false);
   return true;
  },
  rebasePhoto:(before,after)=>{
   const state=snapshot();
   if(!state||state.revision!==before)return;
   save(state.products,after,state.dirty);
  }
 };
}
