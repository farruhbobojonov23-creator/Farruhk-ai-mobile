import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('Print searches approved catalog text without modifying product ingredients',async()=>{
 const app=await readFile(new URL('../public/farukh-print/print.js',import.meta.url),'utf8');
 const block=app.slice(app.indexOf('function catalogSearchText'),app.indexOf('function renderCategories'));
 const factory=new Function('str','productGroup',block+'return {catalogSearchText,catalogSearchMatches,catalogCategoryCounts};');
 const {catalogSearchText:text,catalogSearchMatches:matches,catalogCategoryCounts:counts}=factory(x=>String(x??'').trim(),p=>p.category);
 const roll={name:'Ролл Тигровая премиум',composition:'рис, нори, тёртый сыр',category:'Холодные роллы'};
 const sauce={name:'Шапка юдзу',category:'Соусы и бульоны'};
 assert(matches(roll,text('РОЛЛ, нори').split(' ')));
 assert(matches(roll,text('тертый сыр').split(' ')));
 assert(!matches(sauce,['нори']));
 assert(matches(sauce,[]));
 assert.equal(roll.composition,'рис, нори, тёртый сыр');
 assert.deepEqual([...counts([roll,sauce,roll])],[['Холодные роллы',2],['Соусы и бульоны',1]]);
 assert.match(app,/order\.filter\(name=>counts\.has\(name\)\)/);
 assert.match(app,/value='';activeCategory='';favoritesOnly=false;selected=null/);
});
