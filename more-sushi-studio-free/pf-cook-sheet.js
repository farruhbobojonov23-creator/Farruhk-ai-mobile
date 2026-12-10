/* «Для поваров»: read-only kitchen sheet from the currently open recipe editor. */
(() => {
 'use strict';
 const pfType=$('docType30'), a4=$('preview28');
 if(!pfType||!a4) return;
 const make=(tag,cls,txt)=>Object.assign(document.createElement(tag),{className:cls||'',textContent:txt||''});
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
 const str=v=>String(v??'').trim();
 const positive=v=>{const s=str(v).replace(/[\s\u00a0\u202f]+/g,'').replace(',','.');return /^\d+(?:\.\d+)?$/.test(s)&&Number(s)>0&&Number.isFinite(Number(s))?Number(s):null};
 const number=v=>/^0(?:[.,]0+)?$/.test(str(v))?'0':positive(v)?.toLocaleString('ru-RU',{maximumFractionDigits:6})||'—';
 const mass=v=>positive(v)?number(v)+' г':'';
 const key=v=>str(v).toLowerCase().replaceAll('ё','е').replace(/\s+/g,' ');
 const label=v=>str(v).replace(/^(?:этап\s*(?:№\s*)?\d+(?=$|[\s.):—–-])|(?:№\s*)?\d+[.):—–-])[\s.:—–-]*/iu,'')||'';
 const pending=v=>/^\s*(?:на проверку(?=[\s,.:]|$)|(?:срок(?: годности)?\s+)?не (?:утвержд[её]н|установлен|подтвержд[её]н))/iu.test(v);
 const list=(arr)=>[...new Set(arr.map(str).filter(Boolean))];
 const block=(title,html,cls='')=>html?'<section class="box '+cls+'"><h2>'+esc(title)+'</h2>'+html+'</section>':'';
 const note=(title,value)=>str(value)?'<p><b>'+esc(title)+'</b> '+esc(str(value))+'</p>':'';
 const shot=(n,alt)=>'<span class="shot shot'+n+'" role="img" aria-label="'+esc(alt)+'"></span>';
 function photoUrl(src){
  if(/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(src||''))return src;
  if(!src)return '';
  try{const u=new URL(src,location.href);return u.origin===location.origin&&/^https?:$/.test(u.protocol)?u.href:'';}catch{return ''}
 }
 // Photos illustrating a specific procedure are shown only for the matching recipe and action.
 // Other PF use their own catalog photo, never an unrelated demonstration.
 function cheeseDemo(d,rows){
  if(d.id!=='a733a29c-880c-5725-b966-6cba1225239c'||rows.length!==4)return false;
  const signature=new Map([['майонез 78%',4600],['сыр пармезан тертый',200],['сыр моцарелла тертый',200],['сыр сливочный плавленный',800]]);
  for(const r of rows){const k=key(r.name),m=signature.get(k);if(!m||m!==positive(r.net)||m!==positive(r.gross))return false;signature.delete(k)}
  return true;
 }
 function stageArt(i,action,demo){
  if(!demo)return '';
  if(i===0&&/взвесить четыре компонента/i.test(action))return shot(0,'Весы и четыре компонента');
  if(i===1&&/плавленый сыр постепенно ввести в майонез/i.test(action)&&/затем всыпать мелко нат[её]ртые сыры/i.test(action))return shot(1,'Соединение майонеза и плавленого сыра')+shot(2,'Добавление тёртых сыров');
  if(i===2&&/фасовать в чистую маркированную тару/i.test(action))return shot(3,'Готовый соус и контейнер');
  return '';
 }
 function render(d,photo){
  const f=d.fields||{},isSet=d.setBuilder202?.version===1,isPrep=d.docType30==='pf',pf=isPrep?(d.rubyLacquerPf||{}):{},multi=isPrep&&d.outputMode30==='multi';
  const weights=window.recipeWeights197,rows=weights.listed(d.rows);
  const {gross,net}=weights.totals(rows);
  const totalPieces=rows.reduce((sum,r)=>sum+(positive(r.pieces202)?Number(r.pieces202):0),0);
  const differs=isSet&&(Number(f.yield)!==net||Number(f.qty)!==totalPieces);
  const setFooter=(differs?'<tr><th>Итого по рецептуре</th>':'<tr><th>Итого</th>')+'<td>'+esc(totalPieces)+'</td><td>'+esc(gross??'—')+'</td><td>'+esc(net??'—')+'</td></tr>'+
   (differs?'<tr><th>Итог набора</th><td>'+esc(f.qty)+'</td><td>—</td><td>'+esc(f.yield)+'</td></tr>':'');
  const demo=isPrep&&cheeseDemo(d,rows);
  const title=str(f.title)||(isPrep?'Новый полуфабрикат':'Новое готовое блюдо');
  const stageNames=isPrep?['Подготовка сырья','Приготовление','Формирование','Оформление и подача']:['Подготовка','Приготовление и сборка','Формовка и нарезка','Оформление и подача'];
  const recipe=isSet&&rows.length?'<table aria-label="Рецептура на набор"><thead><tr><th>Готовое блюдо</th><th>Шт.</th><th>Брутто, г</th><th>Нетто, г</th></tr></thead><tbody>'+rows.map(r=>'<tr><th scope="row">'+esc(r.name)+(r.portion202?'<br><small>'+esc(r.portion202)+'</small>':'')+'</th><td>'+esc(r.pieces202)+'</td><td>'+esc(r.gross)+'</td><td>'+esc(r.net)+'</td></tr>').join('')+'</tbody><tfoot>'+setFooter+'</tfoot></table>':rows.length?'<table aria-label="'+(isPrep?'Закладка на партию':'Закладка на порцию')+'"><thead><tr><th scope="col">Продукт</th><th scope="col">Брутто, г</th><th scope="col">Нетто, г</th></tr></thead><tbody>'+rows.map(r=>'<tr><th scope="row">'+esc(str(r.name)||'—')+'</th><td>'+number(r.gross)+'</td><td>'+number(r.net)+'</td></tr>').join('')+'</tbody><tfoot><tr class="recipe-totals197"><th scope="row">Итого</th><td>'+weights.format(gross)+'</td><td>'+weights.format(net)+'</td></tr></tfoot></table>':'<p>Рецептура в ТТК не указана.</p>';
  const outputs=multi?(d.outputs30||[]).filter(o=>str(o.name)||str(o.mass)).map(o=>[str(o.name)||'Выход',mass(o.mass),mass(pf.outputs?.[o.id]?.fact),d.storageConfirmed===true?[o.data?.temp,o.data?.life].map(str).filter(v=>v&&!pending(v)).join(' · '):'']):[];
  const out=multi?block('Выходы партии',outputs.map(([n,planned,fact,storage])=>'<p><b>'+esc(n)+'</b> '+esc([planned&&('по ТТК '+planned),fact&&('замер '+fact),storage].filter(Boolean).join(' · '))+'</p>').join(''),'output'):'';
  const stageData=Array.from({length:Math.max(4,(pf.stages||[]).length)},(_,i)=>{
   const s=pf.stages?.[i]||{},action=str(i<4?f['step'+i]:s.action);
   const name=label(s.label);
   return {i,name:name||(action?stageNames[i]:''),action,equipment:str(s.equipment),param:str(s.param)};
  }).filter(s=>s.action||s.equipment||s.param||s.name);
  const hasArt=stageData.some(s=>stageArt(s.i,s.action,demo));
  const stages=stageData.map(s=>{
   const art=stageArt(s.i,s.action,demo);
   return '<article class="stage"><header><span class="num">'+(s.i+1)+'</span><h3>'+esc(s.name||'Этап')+'</h3></header>'+(art?'<div class="stage-art">'+art+'</div>':'')+
    (s.action?'<p>'+esc(s.action)+'</p>':'')+note('Инвентарь:',s.equipment)+note('Контроль:',s.param)+'</article>'
  }).join('');
  const quality=list([f.organ0,f.organ1,f.organ2,f.organ3]);
  const allergens=list([...(d.allergens||[]),...(multi?(d.outputs30||[]).flatMap(o=>o.data?.allergens||[]):[])]);
  const traces=str(f.traces).match(/(?:^|\n)\s*(?:Может содержать следы|Заявленные следы)\s*:\s*([^\n]+)/iu)?.[1];
  const allergenInfo=(allergens.length?note('Содержит:',allergens.join(', ')):note('Аллергены:',str(f.traces).match(/^Содержит\s*:\s*([^\n]+)/iu)?.[1]))+note('Может содержать следы:',traces&&!pending(traces)&&!/^нет[.!]?$/iu.test(str(traces))?traces:'');
  const storage=d.storageConfirmed===true?[f.temp,f.life,f.storage].map(str).filter(v=>v&&!pending(v)):[];
  const brand=str(f.brand)||'Море Суши';
  const pieces=!isPrep&&positive(f.qty)?number(f.qty)+' шт.':'';
  const portion=[mass(f.yield),pieces].filter(Boolean).join(' / ');
  const output=multi?'':('<div class="yield"><span>'+(!d.autoYield27?'Выход по ТТК':'Расчётный выход')+'</span><strong>'+esc(portion||'—')+'</strong></div>');
  const hero=demo?shot(3,'Готовый сырный соус'):photo?'<img class="product" alt="" src="'+esc(photo)+'">':'';
  const remark=note('Контроль безопасности:',f.safety)+(!isPrep?note('Подача и реализация:',f.sale):'')+
    note('Хранение:',storage.length?storage.join(' · '):'По действующей ТТК.');
  return {title,body:'<main class="sheet"><div class="mast"><span>'+esc(brand)+' / '+esc(str(f.code)||'ТТК')+'</span><span>ДЛЯ ПОВАРОВ</span></div>'+
   '<div class="hero'+(hero?' has-photo':'')+'"><div><div class="eyebrow">'+(isPrep?'ПОЛУФАБРИКАТ / ОДНА ПАРТИЯ':isSet?'СЕТ / ОДИН НАБОР':'ГОТОВОЕ БЛЮДО / ОДНА ПОРЦИЯ')+'</div><h1>'+esc(title)+'</h1>'+output+'</div>'+hero+'</div>'+
   '<div class="overview"><section class="recipe"><h2>'+(isPrep?'Закладка на партию':isSet?'Рецептура на набор':'Закладка на порцию')+'</h2>'+recipe+'</section><aside>'+
    block('Контроль качества',quality.map(v=>'<p>'+esc(v)+'</p>').join(''),'quality')+block('Аллергены',allergenInfo,'allergen')+'</aside></div>'+out+
   '<h2 class="process">Приготовление по шагам</h2>'+(stages?'<div class="stage-grid'+(hasArt?' illustrated':'')+'">'+stages+'</div>':'<p>Этапы приготовления в ТТК не указаны.</p>')+
   '<footer>'+remark+(isPrep&&!multi?'<p class="fact"><b>Фактический выход:</b> '+esc(mass(pf.outputFact))+(mass(pf.outputFact)?'':'<span></span> г')+'</p>':'')+
   '<div class="footnote">КУХОННАЯ ПОДСКАЗКА · НЕ ЗАМЕНЯЕТ ТТК'+(hasArt?' · 3D-ИЛЛЮСТРАЦИИ':'')+'</div></footer></main>'};
 }

 const sheetCss=`
 :root{--ink:#28191e;--accent:#b20e36;--dark:#671328;--tint:#fbebef;--edge:#eac4ce;color:var(--ink);font-family:Arial,sans-serif}
 *{box-sizing:border-box}html,body{margin:0;background:white}p,h1,h2,h3{margin:0}p{white-space:pre-line;overflow-wrap:anywhere}
 .sheet{width:210mm;padding:8mm 10mm 7mm;border-top:4px solid var(--accent);margin:auto}
 .mast{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid var(--edge);padding:0 0 11px;font-size:12px;font-weight:800;color:var(--accent);text-transform:uppercase}
 .hero{display:grid;align-items:center;gap:14px;padding:18px 0 15px}.hero.has-photo{grid-template-columns:1fr minmax(0,205px)}
 .eyebrow{font-size:12px;font-weight:800;color:var(--accent);letter-spacing:.05em}
 h1{font:700 37px/1.04 Georgia,serif;overflow-wrap:anywhere;margin:6px 0 11px}
 .yield{background:var(--tint);border-radius:8px;display:inline-flex;flex-wrap:wrap;align-items:center;gap:4px 18px;padding:6px 10px;color:var(--dark);font-weight:bold;font-size:12px}
 .yield strong{font-size:20px;color:var(--accent);white-space:nowrap}
 .product{width:100%;height:136px;object-fit:contain}.hero>.shot{width:173px;height:173px;justify-self:center}
 .overview{display:grid;grid-template-columns:minmax(0,1.8fr) minmax(0,1fr);gap:14px}.overview aside{display:grid;gap:6px;align-content:start}
 h2{font-size:14px;color:var(--dark);margin-bottom:5px}
 table{border-collapse:separate;border-spacing:0;width:100%;font-size:12px;overflow-wrap:anywhere}
 th,td{text-align:left;padding:5px 8px;border-bottom:1px solid var(--edge)}
 thead th{color:white;background:var(--accent);border-bottom:0}thead th:first-child{border-radius:7px 0 0 0}thead th:last-child{border-radius:0 7px 0 0}
 tbody th{font-weight:400}tbody td{text-align:right;font-weight:bold}thead th:not(:first-child){text-align:right;white-space:nowrap}
 tr:nth-child(odd) td,tr:nth-child(odd) th[scope=row]{background:var(--tint)}
 tfoot .recipe-totals197>*{border-top:1px solid var(--accent);background:#f8e5eb;color:var(--dark);font-weight:800}tfoot td{text-align:right}
 .box{padding:8px 10px;border:1px solid var(--edge);border-radius:8px}.box p{font-size:12px;line-height:1.25}.box p+p{margin-top:3px}
 .quality,.output{background:var(--tint)}.output{margin-top:10px}
 .process{font-size:21px;margin:15px 0 8px}.stage-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
 .stage{padding:9px 10px;border:1px solid var(--edge);border-radius:9px;align-content:start}
 .stage header{display:flex;gap:7px;align-items:center;margin-bottom:5px}
 h3{font-size:14px;overflow-wrap:anywhere}
 .num{display:grid;place-items:center;min-width:24px;height:23px;padding:0 4px;border-radius:6px;background:var(--accent);color:white;font-size:13px;font-weight:800}
 .stage p{font-size:13px;line-height:1.33}.stage p+p{margin-top:4px}
 .stage-art{display:flex;justify-content:center;gap:5px;background:var(--tint);border-radius:6px;margin-bottom:6px}
 .stage-art+.stage-art{margin-top:4px}
 .shot{display:block;width:95px;height:95px;aspect-ratio:1;background:url("./pf-cook-cheese.webp?v=190") 0 0/200% 200% no-repeat;clip-path:inset(2% 0 0)}
 .shot1{background-position:100% 0}.shot2{background-position:0 100%}.shot3{background-position:100% 100%}
 footer{padding-top:11px}footer p{font-size:11.5px;line-height:1.35;margin-bottom:4px}footer .fact span{display:inline-block;min-width:80px;border-bottom:1px solid var(--dark)}
 .footnote{border-top:1px solid var(--edge);color:var(--dark);padding-top:7px;margin-top:9px;font-size:10px;font-weight:bold}
 .dense .sheet{padding-top:5mm;padding-bottom:4mm}.dense .hero{padding:9px 0}.dense .product,.dense .hero>.shot{width:104px;height:104px;justify-self:center}
 .dense .stage-art .shot{width:61px;height:61px}.dense .stage p{font-size:11.5px;line-height:1.26}
 .dense .stage,.dense .box{padding:6px 8px}.dense th,.dense td{padding-top:3px;padding-bottom:3px}
 .dense .process{margin-top:10px}
 @page{size:A4;margin:0}
 @media print{
  *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  h2,h3{break-after:avoid}thead{display:table-header-group}tr,.box,.stage,.hero,footer{break-inside:avoid}
  .long .stage-grid{display:block;columns:2;column-gap:10px}.long .stage{margin-bottom:8px}
  .long .sheet{width:auto;padding-inline:0;box-decoration-break:clone}.long body{padding:0 10mm}
 }
 `;
 const dialog=make('dialog','pf-cook-dialog');dialog.id='pfCookPreview';dialog.setAttribute('aria-labelledby','pfCookHeading');
 const hd=make('h2','','Для поваров · А4');hd.id='pfCookHeading';
 const status=make('p','pf-cook-status');status.setAttribute('role','status');
 const actions=make('div','row'), print=make('button','primary','PDF / печать'), close=make('button','secondary','Закрыть');
 const view=make('div','pf-cook-view'),iframe=make('iframe');
 iframe.title='Кухонная подсказка · А4';iframe.setAttribute('sandbox','allow-same-origin allow-modals');iframe.setAttribute('scrolling','no');
 view.append(iframe);actions.append(print,close);dialog.append(hd,status,actions,view);document.body.append(dialog);
 const ui=make('style');ui.textContent=`
 #editor #pfCookOpen[hidden]{display:none!important}
 #editor #pfCookOpen,#rubyPfPreview #pfCookFromA4,#sapphireDishPreview #pfCookFromDishA4{background:#fff0f4!important;border:1px solid #e3a5b5!important;color:#8a1238!important;font-weight:750;white-space:nowrap}
 #pfCookPreview{width:min(823px,96vw);max-width:96vw;max-height:94dvh;padding:12px;color:#42182b;background:#fffafa;border:1px solid #e6b8c3;border-radius:12px;overflow:auto}
 #pfCookPreview::backdrop{background:#211325a3}#pfCookPreview h2{margin:0;font-size:19px;color:#62162f}
 #pfCookPreview .pf-cook-status{font-size:13px;margin:7px 0}
 #pfCookPreview .row{margin:0 0 8px}
 #pfCookPreview .pf-cook-view{position:relative;width:100%;overflow:hidden;background:#fff;border:1px solid #ebd2d7}
 #pfCookPreview iframe{display:block;width:794px;height:1123px;border:0;transform-origin:top left;pointer-events:none}
 `;document.head.append(ui);
 const button=make('button','secondary','Для поваров');button.id='pfCookOpen';button.type='button';a4.after(button);
 const fromA4=[];
 for(const [id,trigger] of [['rubyPfPreview','pfCookFromA4'],['sapphireDishPreview','pfCookFromDishA4']]){
  const row=$(id)?.querySelector('.row');if(!row)continue;
  const btn=make('button','secondary','Для поваров');btn.id=trigger;btn.type='button';
  row.insertBefore(btn,row.lastElementChild);fromA4.push(btn);
 }
 const supported=()=>['pf','dish'].includes(pfType.value);
 const sync=()=>{button.hidden=!supported();};
 const prevType=pfType.onchange;pfType.onchange=function(...args){const x=prevType?.apply(this,args);sync();return x};
 const prevGo=go;go=function(...args){const x=prevGo.apply(this,args);sync();return x};
 const prevOpen=openDoc;openDoc=function(...args){const x=prevOpen.apply(this,args);sync();return x};
 const prevFresh=fresh;fresh=function(...args){const x=prevFresh.apply(this,args);sync();return x};
 sync();
 let height=1123,ticket=0,related=null;
 const resize=()=>{if(!view.clientWidth)return;const scale=Math.min(1,view.clientWidth/794);iframe.style.transform='scale('+scale+')';iframe.style.height=height+'px';view.style.height=height*scale+'px'};
 new ResizeObserver(resize).observe(view);
 close.type=print.type='button';
 close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>{++ticket;related?.focus();});
 print.onclick=()=>{if(!print.disabled)iframe.contentWindow?.print()};
 iframe.addEventListener('load',async()=>{
  const doc=iframe.contentDocument,sheet=doc?.querySelector('.sheet');if(!sheet)return;
  await doc.fonts.ready;if(iframe.contentDocument!==doc||!dialog.open)return;
  const measure=()=>Math.ceil(sheet.getBoundingClientRect().height);
  const budget=1122;if(measure()>budget)doc.documentElement.classList.add('dense');
  const fits=measure()<=budget;if(!fits){doc.documentElement.classList.add('long');const style=doc.createElement('style');style.textContent='@page { margin: 7mm 0; }';doc.head.append(style)}
  height=Math.max(1123,measure());resize();print.disabled=false;
  status.textContent=fits?'1 лист А4 · данные из открытой ТТК':'А4 · объёмная ТТК, при печати может занять несколько листов';
 });
 async function open(e){
  if(!supported())return;
  const d=get(),id=++ticket;related=e.currentTarget;
  print.disabled=true;status.textContent='Собираю подсказку…';
  iframe.removeAttribute('srcdoc');height=1123;
  if(!dialog.open)dialog.showModal();resize();
  const title=str(d.fields?.title);
  let photo='';
  if(d.outputMode30!=='multi'&&title){
   try{
    if(!photoReady40)await loadPhotos40();
    const isPrep=d.docType30==='pf';
    photo=photoUrl(resolvedPhoto40(isPrep?'pf':'dish',title,isPrep?d.id+'/single':'doc:'+d.id));
   }catch{}
  }
  if(id!==ticket||!dialog.open)return;
  const doc=render(d,photo);
  iframe.srcdoc='<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>'+esc(doc.title)+' · Для поваров</title><style>'+sheetCss+'</style></head><body>'+doc.body+'</body></html>';
 }
 button.onclick=open;for(const btn of fromA4)btn.onclick=open;
})();
