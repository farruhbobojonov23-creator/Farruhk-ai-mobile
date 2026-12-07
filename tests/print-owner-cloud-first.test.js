import test from 'node:test';
import assert from 'node:assert/strict';
import {createOwnerCatalog,LEGACY_PRINT_CATALOG,OWNER_PRINT_CATALOG} from '../public/print-owner-catalog.js';
function fixture(){
 const data=new Map();const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 return {data,storage,owner:createOwnerCatalog(storage)};
}
test('Fresh owner workspace loads its real cloud catalog and never adopts legacy seeds',()=>{
 const {data,owner}=fixture();
 data.set(LEGACY_PRINT_CATALOG,'[{"name":"old local seed"}]');
 assert.equal(owner.getItem(),null);
 assert.equal(owner.refresh([{name:'cloud label'}],7),true);
 assert.deepEqual(owner.snapshot(),{products:[{name:'cloud label'}],revision:7,dirty:false});
 assert.equal(data.get(LEGACY_PRINT_CATALOG),'[{"name":"old local seed"}]');
 assert.equal(owner.refresh([{name:'next cloud label'}],8),true);
 assert.equal(owner.refresh([{name:'older response'}],7),false);
 assert.equal(owner.snapshot().products[0].name,'next cloud label');
});
test('Refresh or photo sync cannot overwrite local owner edits or legacy local catalog',()=>{
 const {data,owner,storage}=fixture();
 owner.refresh([{id:1,name:'Server'}],7);
 owner.setItem(LEGACY_PRINT_CATALOG,JSON.stringify([{id:1,name:'My unsent edit'}]));
 assert(owner.snapshot().dirty);
 const before=owner.token();
 assert.equal(createOwnerCatalog(storage).refresh([{name:'New remote version'}],8),false);
 assert.equal(owner.token(),before);
 owner.rebasePhoto(7,8);
 assert.deepEqual(owner.snapshot(),{products:[{id:1,name:'My unsent edit'}],revision:8,dirty:true});
 assert.equal(data.has(LEGACY_PRINT_CATALOG),false);
});
test('Broken local owner storage fails safely, as does a malformed cloud payload',()=>{
 const {data,owner}=fixture();
 assert.throws(()=>owner.refresh(null,0),/не загружен/);
 data.set(OWNER_PRINT_CATALOG,'{bad local data');
 assert.throws(()=>owner.refresh([],8));
 assert.equal(owner.token(),'{bad local data');
});
