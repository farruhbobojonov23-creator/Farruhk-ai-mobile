import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const get=name=>readFile(new URL('../public/'+name,import.meta.url),'utf8');
test('Glass replaces Android select, calendar and suggestions without replacing form values',async()=>{
 const [pop,wrapper,css]=await Promise.all([get('print-glass-popups.js'),get('print-control-glass.js'),get('print-control-glass.css')]);
 assert.match(wrapper,/installGlassPickers\(root\)/);
 assert.match(pop,/select,input\[type=date\],input\[list\]/);
 assert.match(pop,/select\.selectedIndex=Array\.from\(select\.options\)\.indexOf\(opt\)/);
 assert.match(pop,/select\.dispatchEvent\(new Event\('change',\{bubbles:true\}\)\)/);
 assert.match(pop,/input\.removeAttribute\('list'\)/);
 assert.match(pop,/dialog\.showModal\(\)/);
 assert.match(css,/dialog\.pg-sheet::backdrop/);
 assert.match(css,/\.pstaff-point-checks/);assert.match(css,/\.pc-roadmap/);
 assert.doesNotMatch(pop,/localStorage|fetch\(|document\.cookie/);
});
test('Owner confirmations are explicit and cancelled by default',async()=>{
 const [pop,local,cloud,staff,custom]=await Promise.all(['print-glass-popups.js','print-control.js','print-control-cloud.js','print-control-staff.js','print-control-custom.js'].map(get));
 assert.match(pop,/title:'Подтвердить действие',fallback:false/);
 assert.match(pop,/const cancel=control\('Отмена',[\s\S]*?return cancel/);
 assert.match(pop,/dialog\.addEventListener\('cancel',e=>\{e\.preventDefault\(\);finish\(\)/);
 for(const code of [local,cloud,staff,custom]){
  assert.match(code,/confirmGlass\(root,/);
  assert.doesNotMatch(code,/\bconfirm\(/);
 }
 assert.match(cloud,/btn\('↑ Опубликовать локальную базу',\(\)=>void publish\(false\)\)/);
 assert.match(cloud,/beforeRevision!==rev\|\|beforeLocal!==localStorage\.getItem\(KEY\)/);
});
