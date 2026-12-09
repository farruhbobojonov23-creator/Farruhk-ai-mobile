/* Export the actual A4 markup to a local PNG; no upload, no card changes. */
(() => {
 'use strict';
 const W=2480,H=3508,PW=210*96/25.4,PH=297*96/25.4,xmlns='http://www.w3.org/1999/xhtml';
 const forms=[
  ['sapphireDishPreview','.rb-sheet','Готовое блюдо'],
  ['rubyPfPreview','.rl-sheet','Полуфабрикат'],
  ['pfCookPreview','.sheet','Для поваров',' — Для поваров · А4.png']
 ];
 const el=(tag,label='',className='')=>Object.assign(document.createElement(tag),{textContent:label,className});
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
 const fileLabel=v=>String(v||'Карта').replace(/[<>:"/\\|?*\x00-\x1f]/g,' ').replace(/\s+/g,' ').trim().replace(/^[. ]+|[. ]+$/g,'').slice(0,100)||'Карта';
 const by=(id)=>document.getElementById(id);
 const ui=el('style');ui.textContent=`
 #rawA4Image{box-sizing:border-box;width:min(825px,96vw);max-width:96vw;max-height:94vh;padding:12px;border:1px solid #719bc0;border-radius:14px;background:#153650;color:#fff;overflow:auto}
 #rawA4Image::backdrop{background:#172a45b0}#rawA4Image h2{font-size:18px;margin:0 0 6px}
 #rawA4Image .a4-img-view{width:100%;overflow:hidden;background:#fff}#rawA4Image iframe{display:block;width:794px;height:1123px;border:0;transform-origin:0 0;background:#fff}
 #sapphireDishPreview>.row,#rubyPfPreview>.row,#rawA4Image>.row,#pfCookPreview>.row{flex-wrap:wrap}
 .a4-image-button{white-space:nowrap}.a4-image-live:empty{display:none}.a4-image-live{margin:0 0 7px;font-size:12px;line-height:1.3}.a4-image-live a{color:inherit;text-decoration:underline}
 `;document.head.append(ui);
 const raw=$('catalogName29')?.closest('dialog');
 if(raw){
  const trigger=el('button','А4','secondary');trigger.id='rawA4Open';trigger.type='button';raw.querySelector('#catalogSave29').after(trigger);
  const dialog=el('dialog');dialog.id='rawA4Image';dialog.setAttribute('aria-labelledby','rawA4ImageTitle');
  const title=el('h2','Предпросмотр А4 · Сырьё');title.id='rawA4ImageTitle';
  const actions=el('div','','row'),close=el('button','Вернуться к сырью','secondary');
  close.type='button';close.onclick=()=>dialog.close();actions.append(close);
  const view=el('div','','a4-img-view'),frame=el('iframe');frame.setAttribute('sandbox','allow-same-origin');frame.title='Карточка сырья · лист А4';view.append(frame);dialog.append(title,actions,view);document.body.append(dialog);
  const size=()=>{const w=view.clientWidth;if(!w)return;const height=Math.max(1123,frame.contentDocument?.querySelector('.raw-a4-sheet')?.scrollHeight||0);const s=Math.min(1,w/794);frame.style.height=height+'px';frame.style.transform='scale('+s+')';view.style.height=height*s+'px'};
  new ResizeObserver(size).observe(view);frame.addEventListener('load',size);
  trigger.onclick=()=>{
   const read=id=>by(id)?.value?.trim()||'';
   const name=read('catalogName29');if(!name){$('catalogError29').textContent='Введите название ингредиента.';return}
   const use=by('rawUse30')?.selectedOptions[0]?.textContent||'';
   const k=['catalogKcal29','catalogP29','catalogF29','catalogC29'].map(read);
   const loss=read('catalogLoss29'),source=read('catalogSource29');
   const flags=[...raw.querySelectorAll('#catalogAllergy29 input:checked')].map(e=>e.value);
   const livePic=rawPanel40?.root.querySelector('img');
   const photo=livePic?.getAttribute('src')||'';
   const shown=photo&&/^(?:data:image\/(?:png|jpeg|webp);base64,|blob:|https?:|\.?\.?\/|photos\/)/i.test(photo);
   const num=v=>v?esc(v.replace('.',',')):'—';
   const status=by('catalogVerified29').checked?'Данные проверены по источнику.':'Данные указаны по карточке сырья.';
   frame.srcdoc=`<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>${esc(name)} · Карточка сырья</title><style>
    *{box-sizing:border-box}html,body{margin:0;background:white}body{font:16px/1.38 Arial,sans-serif;color:#192c49}
    .raw-a4-sheet{width:210mm;min-height:296mm;margin:auto;padding:9mm 10mm 8mm;display:flex;flex-direction:column;gap:12px;overflow-wrap:anywhere}
    .raw-a4-top{display:grid;grid-template-columns:1fr 2fr 1fr;gap:8px}.raw-a4-top>div{border:1.4px solid #7493b8;background:#edf5fc;border-radius:8px;padding:10px;text-align:center;font-weight:bold}
    .raw-a4-name{border:1.4px solid #7d9cc5;border-top:4px solid #345c92;border-radius:8px;padding:14px;display:grid;align-items:center;gap:8px;background:#f5f9ff}
    .raw-a4-name.picture{grid-template-columns:1fr 164px}.raw-a4-name img{display:block;width:164px;height:142px;object-fit:contain}.raw-a4-name small{display:block;font-size:12px;font-weight:bold;color:#30588d;text-transform:uppercase}
    h1{font-size:35px;line-height:1.07;margin:7px 0}section{border:1.25px solid #7394b7;border-radius:8px;overflow:hidden}
    h2{background:#e0ecf9;color:#1b4172;text-align:center;font-size:17px;margin:0;padding:5px 8px}
    p{margin:0;padding:7px 11px;white-space:pre-wrap}.raw-a4-pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    table{width:100%;border-collapse:collapse;text-align:center;table-layout:fixed}th,td{border:1px solid #a5b8d0;padding:7px}th{font-size:14px}td{font-weight:bold;font-size:19px}
    .raw-a4-all{border-color:#a1758e}.raw-a4-all h2{background:#f4e7ef;color:#6f3556}
    footer{margin-top:auto;border-top:1px solid #9fb2c9;color:#425777;padding:6px 0;font-size:11px;font-weight:bold}
    </style></head><body><main class="raw-a4-sheet"><div class="raw-a4-top"><div>Море Суши</div><div>Карточка сырья</div><div>А4</div></div>
    <div class="raw-a4-name${shown?' picture':''}"><div><small>Наименование сырья</small><h1>${esc(name)}</h1></div>${shown?'<img alt="" src="'+esc(photo)+'">':''}</div>
    <div class="raw-a4-pair"><section><h2>Использование</h2><p>${esc(use)}</p></section><section><h2>Потери при подготовке</h2><p>${loss?num(loss)+' %':'—'}</p></section></div>
    <section><h2>Пищевая ценность на 100 г</h2><table><thead><tr><th>Энергия, ккал</th><th>Белки, г</th><th>Жиры, г</th><th>Углеводы, г</th></tr></thead><tbody><tr>${k.map(v=>'<td>'+num(v)+'</td>').join('')}</tr></tbody></table></section>
    <section class="raw-a4-all"><h2>Аллергены</h2><p>${flags.length?'<b>Содержит:</b> '+esc(flags.join(', ')):'Список аллергенов в карточке не указан.'}</p></section>
    <section><h2>Данные о сырье</h2><p>${esc(status)}${source?'\n'+esc(source):''}</p></section>
    <footer>МОРЕ СУШИ · БАЗА СЫРЬЯ · ЛИСТ 1 / 1</footer></main></body></html>`;
   if(!dialog.open)dialog.showModal();size();
  };
  forms.push(['rawA4Image','.raw-a4-sheet','Сырьё']);
 }
 function dataUrl(blob){
  return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(blob)});
 }
 async function savedImage(src,base){
  if(/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(src))return src;
  const u=new URL(src,base);
  if(u.origin!==location.origin||!['https:','http:','blob:'].includes(u.protocol))throw Error('Фото недоступно для выгрузки.');
  const got=await fetch(u,{credentials:'same-origin',signal:AbortSignal.timeout(10000)});
  if(!got.ok)throw Error('Не удалось загрузить фото.');
  const blob=await got.blob();
  if(!/^image\/(?:png|jpeg|webp)$/.test(blob.type))throw Error('Формат фото не поддерживается.');
  return dataUrl(blob);
 }
 function readyImage(src){
  return new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error('Не удалось подготовить изображение.'));i.src=src});
 }
 // Standard PNG pHYs metadata, so an image viewer prints the file at A4 / 300 dpi.
 async function dpi300(blob){
  const bytes=new Uint8Array(await blob.arrayBuffer());
  if(bytes.length<33||bytes[0]!==137||bytes[1]!==80)throw Error('Файл PNG не сформирован.');
  const out=new Uint8Array(bytes.length+21),chunk=new Uint8Array(21),v=new DataView(chunk.buffer);
  v.setUint32(0,9);chunk.set([112,72,89,115],4);v.setUint32(8,11811);v.setUint32(12,11811);chunk[16]=1;
  let c=0xffffffff;for(let i=4;i<17;i++){c^=chunk[i];for(let b=0;b<8;b++)c=(c>>>1)^((c&1)?0xedb88320:0)}
  v.setUint32(17,(c^0xffffffff)>>>0);
  // Chromium may write a pHYs chunk itself; replace it rather than creating a duplicate.
  let offset=33;const source=new DataView(bytes.buffer);
  while(offset+12<=bytes.length){
   const len=source.getUint32(offset);
   if(offset+12+len>bytes.length)break;
   if(String.fromCharCode(...bytes.subarray(offset+4,offset+8))==='pHYs'){
    const clean=new Uint8Array(bytes.length+21-(12+len));
    clean.set(bytes.subarray(0,33));clean.set(chunk,33);clean.set(bytes.subarray(33,offset),54);clean.set(bytes.subarray(offset+12+len),54+offset-33);
    return new Blob([clean],{type:'image/png'});
   }
   if(bytes[offset+4]===73&&bytes[offset+5]===68&&bytes[offset+6]===65&&bytes[offset+7]===84)break;
   offset+=12+len;
  }
  out.set(bytes.subarray(0,33));out.set(chunk,33);out.set(bytes.subarray(33),54);
  return new Blob([out],{type:'image/png'});
 }
 async function capture(doc,sheet,suffix){
  await doc.fonts.ready;
  const inner=sheet.cloneNode(true);
  const name=sheet.querySelector('h1')?.textContent||doc.title;
  const code=sheet.querySelector('.rb-doc>b,.rl-meta>strong')?.textContent?.trim()||sheet.querySelector('.rb-doc .rb-field b')?.textContent?.trim()||'';
  const wrap=document.createElementNS(xmlns,'div');
  const style=el('style');
  style.textContent=[...doc.head.querySelectorAll('style')].map(s=>s.textContent).join('\n')+`
   .a4-svg-root{position:relative;width:${PW}px;height:${PH}px;background:#fff;color:#172539;overflow:hidden}
   .a4-svg-body{position:absolute;top:0;left:0;transform-origin:0 0;width:${PW}px;background:white}
   .a4-svg-body>.sheet,.a4-svg-body>.rl-sheet{margin-inline:0}
  `;
  wrap.className=doc.documentElement.className+' a4-svg-root';
  // Android may inflate text differently in an SVG than in the preview iframe.
  // Keep the text in the export at template size, then measure the actual SVG flow.
  wrap.style.setProperty('-webkit-text-size-adjust','none');
  wrap.style.setProperty('text-size-adjust','none');
  const stage=el('div','','a4-svg-body');
  const styling=doc.defaultView.getComputedStyle(doc.body);
  for(const prop of ['fontFamily','fontSize','lineHeight','color','fontWeight'])stage.style[prop]=styling[prop];
  inner.querySelectorAll('script,iframe,object,embed').forEach(n=>n.remove());
  for(const image of inner.querySelectorAll('img')){
   image.removeAttribute('srcset');image.src=await savedImage(image.getAttribute('src'),doc.baseURI);
  }
  // The documented cook-sheet illustration uses CSS sprite crops, not <img>.
  // Standalone SVG images cannot load external assets; preserve the same photo locally.
  const sourceShots=[...sheet.querySelectorAll('.shot')];
  let spriteUrl='',spriteData='';
  for(const [i,shot] of [...inner.querySelectorAll('.shot')].entries()){
   const background=doc.defaultView.getComputedStyle(sourceShots[i]).backgroundImage;
   const sprite=/^url\("([^"]+)"\)$/.exec(background)?.[1];
   if(!sprite)continue;
   if(sprite!==spriteUrl){spriteData=await savedImage(sprite,doc.baseURI);spriteUrl=sprite;}
   shot.style.backgroundImage='url("'+spriteData+'")';
  }
  stage.append(inner);wrap.append(style,stage);
  const svg=(width,height,cssHeight)=>{
   const xml=new XMLSerializer().serializeToString(wrap);
   return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+PW+' '+cssHeight+'"><foreignObject x="0" y="0" width="'+PW+'" height="'+cssHeight+'">'+xml+'</foreignObject></svg>');
  };
  // Preview DOM height is not a reliable bound for foreignObject (fonts can
  // reflow, and a narrow/mobile viewer can round differently). Measure with a
  // disposable two-colour marker placed after the very last printed block.
  const mark=el('div');mark.style.cssText='display:flex!important;width:32px!important;height:6px!important;padding:0!important;margin:0!important;overflow:hidden!important';
  for(const color of ['rgb(219,3,179)','rgb(4,193,109)']){
   const bit=el('span');bit.style.cssText='display:block!important;flex:0 0 16px!important;height:6px!important;background:'+color+'!important';mark.append(bit);
  }
  stage.append(mark);
  const probe=document.createElement('canvas'),pw=Math.ceil(PW);
  const estimate=Math.max(PH,sheet.scrollHeight,sheet.getBoundingClientRect().height);
  let end=-1;
  try{
   for(let h=Math.ceil(Math.min(estimate*1.3+32,PH*4));h<=Math.ceil(PH*4);h=Math.min(Math.ceil(PH*4),Math.ceil(h*1.7))){
    wrap.style.height=h+'px';probe.width=pw;probe.height=h;
    const c=probe.getContext('2d',{willReadFrequently:true});
    const trial=await readyImage(svg(pw,h,h));
    c.drawImage(trial,0,0,pw,h);
    const a=c.getImageData(7,0,1,h).data,b=c.getImageData(23,0,1,h).data;
    for(let i=0;i<h;i++){
     const n=i*4;
     if(a[n]===219&&a[n+1]===3&&a[n+2]===179&&b[n]===4&&b[n+1]===193&&b[n+2]===109){end=i;break;}
    }
    if(end>=0||h===Math.ceil(PH*4))break;
   }
  }finally{mark.remove();probe.width=probe.height=1;}
  if(end<0)throw Error('Не удалось разместить весь лист. Воспользуйтесь PDF.');
  const scale=Math.min(1,(PH-8)/(end+2));
  wrap.style.height=PH+'px';
  stage.style.transform='translateX('+((1-scale)*PW/2)+'px) scale('+scale+')';
  const image=await readyImage(svg(W,H,PH));
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Устройство не смогло создать PNG.');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.drawImage(image,0,0,W,H);
  let hasInk=false;const sample=ctx.getImageData(0,0,W,Math.round(H*.8)).data;
  for(let i=0;i<sample.length;i+=128){if(sample[i]<170||sample[i+1]<170||sample[i+2]<170){hasInk=true;break}}
  if(!hasInk)throw Error('Браузер не смог отрисовать лист.');
  const b=await new Promise(ok=>canvas.toBlob(ok,'image/png'));canvas.width=canvas.height=1;
  if(!b)throw Error('Файл PNG не сформирован.');
  return {blob:await dpi300(b),name:fileLabel([code,name].filter(Boolean).join(' '))+suffix};
 }
 for(const [id,selector,title,suffix=' — А4.png'] of forms){
  const d=by(id),frame=d?.querySelector('iframe'),bar=d?.querySelector('.row');if(!frame||!bar)continue;
  const button=el('button','Скачать PNG','secondary a4-image-button');button.type='button';button.disabled=true;button.title='Лист А4, 2480 × 3508, 300 dpi';bar.insertBefore(button,bar.lastElementChild);
  const message=el('p','','a4-image-live');message.setAttribute('role','status');bar.after(message);
  let busy=false,revoke=null;
  const cookPrint=id==='pfCookPreview'?bar.querySelector('button.primary'):null;
  const ready=()=>d.open&&!cookPrint?.disabled&&!!frame.contentDocument?.querySelector(selector);
  function refresh(){button.disabled=busy||!ready()}
  if(cookPrint)new MutationObserver(refresh).observe(cookPrint,{attributes:true,attributeFilter:['disabled']});
  frame.addEventListener('load',()=>{message.replaceChildren();refresh()});
  new MutationObserver(refresh).observe(d,{attributes:true,attributeFilter:['open']});
  d.addEventListener('close',()=>{message.replaceChildren();refresh();if(revoke){URL.revokeObjectURL(revoke);revoke=null;}});
  button.onclick=async()=>{
   const doc=frame.contentDocument,sheet=doc?.querySelector(selector);if(!sheet||busy||!ready())return;
   busy=true;refresh();message.textContent='Подготавливаю PNG…';button.setAttribute('aria-busy','true');
   try{
    const {blob,name}=await capture(doc,sheet,suffix);if(!d.open||doc!==frame.contentDocument)return;
    if(revoke)URL.revokeObjectURL(revoke);
    const link=el('a','скачать ещё раз');link.href=revoke=URL.createObjectURL(blob);link.download=name;
    message.replaceChildren(document.createTextNode('PNG 300 dpi · '),link);
    link.click();
   }catch(err){if(d.open)message.textContent='Не удалось скачать PNG. '+(err.message||'Попробуйте ещё раз.')}
   finally{busy=false;button.removeAttribute('aria-busy');refresh()}
  };
 }
})();
