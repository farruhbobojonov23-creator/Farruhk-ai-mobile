import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const page=readFileSync(new URL('../public/farukh-print/index.html',import.meta.url),'utf8');
const staff=readFileSync(new URL('../public/farukh-print/custom-labels.js',import.meta.url),'utf8');
const styles=readFileSync(new URL('../public/farukh-print/custom-labels.css',import.meta.url),'utf8');
const owner=readFileSync(new URL('../public/print-control-custom.js',import.meta.url),'utf8');

test('employee custom templates have explicit size categories and a three-column card grid',()=>{
 for(const id of ['custom-category-58','custom-category-30','custom-category-count-58','custom-category-count-30','custom-category-title']){
  assert.match(page,new RegExp('id="'+id+'"'));
 }
 assert.match(page,/Мои шаблоны<br>58 × 40/);
 assert.match(page,/Мои шаблоны<br>30 × 20/);
 assert.match(styles,/\.custom-list\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(staff,/labels\.filter\(x=>x\.format===currentCategory\)/);
 assert.match(staff,/aria-pressed/);
 assert.match(staff,/custom-template-thumbnail/);
 assert.match(staff,/custom-template-print/);
 assert.match(staff,/choose\(item\.id,true\)/);
});
test('owner selects destination category before upload and backend keeps chosen format',()=>{
 assert.match(owner,/Куда сохранить новый шаблон\?/);
 assert.match(owner,/Мои шаблоны 58 × 40/);
 assert.match(owner,/Мои шаблоны 30 × 20/);
 assert.match(owner,/if\(!\['58x40','30x20'\]\.includes\(uploadCategory\.value\)\)/);
 assert.match(owner,/format:uploadCategory\.value,rotate:false,mime,base64/);
 assert.match(owner,/confirmPdfCategory\(buffer,uploadCategory\.value\)/);
 assert.match(owner,/format:item\.format,/); // Local migrations keep their original format.
});
