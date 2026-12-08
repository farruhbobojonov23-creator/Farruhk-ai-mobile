import crypto from 'node:crypto';
import fs from 'node:fs/promises';

const ENTRY='/farukh-print/owner/';
const LOGIN=ENTRY+'login';
const PREP_CATALOG='/farukh-print/?ownerCatalog=prep';
const COOKIE='__Host-farukh_print_owner';
const AGE=12*60*60;
const digits=/^\d{13}$/;
const safeText=(v,max)=>typeof v==='string'&&v.length<=max?v:'';
const equal=(a,b)=>crypto.timingSafeEqual(crypto.createHash('sha256').update(a).digest(),crypto.createHash('sha256').update(b).digest());
const html=(title,body)=>`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${title} · FARUKH PRINT</title><link rel="stylesheet" href="/print-owner-entry.css?v=2"><link rel="stylesheet" href="/farukh-print/print-crystal.css?v=4"><script src="/farukh-print/print-copper.js?v=3" defer></script><link rel="stylesheet" href="/farukh-print/crystal/art.css?v=2" media="screen"><link rel="icon" type="image/svg+xml" href="/farukh-print/icon.svg?v=crystal"></head><body class="print-owner-entry"><main class="po-card"><header class="copper-owner-head"><p class="po-brand">FARUKH <b>PRINT</b></p><time class="copper-clock" data-copper-clock aria-label="Московское время"></time></header>${body}</main></body></html>`;
const form=(message='',prep=false)=>html('Вход владельца',`<a class="fp-entry-back" href="/farukh-print/staff/" data-staff-return>← К выбору роли</a><div class="copper-owner-hero" aria-hidden="true"></div><p class="fp-entry-kicker">AURORA CRYSTAL · ВЛАДЕЛЕЦ</p><h1>Вход владельца</h1><p>Управление этикетками, сотрудниками и настройками.</p><form action="${LOGIN}" method="post">${prep?'<input type="hidden" name="catalog" value="prep">':''}<label for="login">Логин</label><input id="login" name="login" autocomplete="username" maxlength="80" required><label for="password">Пароль</label><input id="password" name="password" type="password" autocomplete="current-password" maxlength="200" required><p class="po-error" role="status">${message}</p><button type="submit">${prep?'Войти и открыть заготовки':'Войти в управление'}</button></form>`);
const nativeMarker='  <button class="manage-link" id="manage-from-home"';
export function printHomeWithOwnerLink(source){
  // The Android owner app opens /farukh-print/. The dedicated staff entry
  // still reads the original file and is never passed through this function.
  const link='  <a id="open-print-owner" class="manage-link" href="/farukh-print/owner/" style="text-decoration:none"><span aria-hidden="true">🔒</span><span><strong>Вход владельца</strong><small>Управляющий центр FARUKH PRINT</small></span></a>\n';
  return source.includes('id="open-print-owner"')?source:source.replace(nativeMarker,link+nativeMarker)
    .replace('Управление каталогом через FARUKH AI</div>','Кабинет владельца</div>');
}
export function installPrintOwnerEntry(app,{
  username=process.env.FARUKH_PRINT_OWNER_LOGIN||'chefaka',
  password=process.env.FARUKH_PRINT_OWNER_PASSWORD||process.env.ASSISTANT_PASSWORD,
  secret=process.env.ASSISTANT_SESSION_SECRET,
  now=()=>Date.now(),
  page=()=>fs.readFile(new URL('./views/print-owner-shell.html',import.meta.url),'utf8')
}={}){
  const enabled=Boolean(username&&password&&secret);
  const key=enabled?crypto.createHmac('sha256',secret).update('farukh-print:owner-session:v1').digest():null;
  const sign=body=>crypto.createHmac('sha256',key).update(body).digest('hex');
  const fingerprint=enabled?crypto.createHmac('sha256',key).update(username+'\0'+password).digest('hex'):null;
  const signature=(body)=>sign(body+'.'+fingerprint);
  const verify=req=>{
    if(!enabled)return false;
    const raw=String(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';
    const [exp,nonce,sig,...extra]=raw.split('.');
    if(extra.length||!digits.test(exp||'')||!/^[a-f0-9]{32}$/.test(nonce||'')||!/^[a-f0-9]{64}$/.test(sig||''))return false;
    const current=now();return Number(exp)>current&&Number(exp)<=current+AGE*1000&&equal(sig,signature(exp+'.'+nonce));
  };
  const attempts=new Map();
  const noStore=res=>res.set({'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'});
  const trusted=req=>{try{const u=new URL(req.get('origin'));return u.protocol==='https:'&&u.host===req.get('host');}catch{return false}};
  const writeCookie=(res,value,age)=>res.set('Set-Cookie',COOKIE+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age);
  app.get(['/farukh-print/', '/farukh-print/index.html'],async(req,res,next)=>{
    // This adds a link only to the owner's canonical app home; staff HTML and
    // asset paths remain served exactly as before by their existing route.
    try{
      const source=await fs.readFile(new URL('./public/farukh-print/index.html',import.meta.url),'utf8');
      res.set('Cache-Control','no-cache');
      return res.type('html').send(enabled?printHomeWithOwnerLink(source):source);
    }catch(error){ next(error); }
  });
  app.get(['/farukh-print/owner', ENTRY],async(req,res,next)=>{
    noStore(res);
    if(!enabled)return res.status(503).type('html').send(html('Вход временно недоступен','<h1>Вход владельца не настроен</h1><p>Печать сотрудников остаётся на прежнем адресе.</p><a href="/farukh-print/staff/">Открыть печать</a>'));
    const prep=req.query?.catalog==='prep';
    if(!verify(req))return res.status(401).type('html').send(form('',prep));
    if(prep)return res.redirect(303,PREP_CATALOG);
    try{return res.type('html').send(await page());}catch(e){next(e);}
  });
  app.post(LOGIN,(req,res)=>{
    noStore(res);
    if(!enabled)return res.sendStatus(503);
    if(!trusted(req))return res.sendStatus(403);
    const time=now(),id=req.ip||'unknown';
    for(const [ip,entry] of attempts)if(entry.until<=time)attempts.delete(ip);
    const bucket=attempts.get(id)||{count:0,until:time+15*60*1000};
    const prep=req.body?.catalog==='prep';
    if(bucket.count>=6||attempts.size>=1600&&!attempts.has(id))return res.status(429).type('html').send(form('Слишком много попыток. Повтори позже.',prep));
    const login=safeText(req.body?.login,80).trim();
    const entered=safeText(req.body?.password,200);
    const usernameOk=equal(login,username),passwordOk=equal(entered,password);
    if(!usernameOk||!passwordOk){
      bucket.count++;attempts.set(id,bucket);
      return res.status(401).type('html').send(form('Логин или пароль не подошёл.',prep));
    }
    attempts.delete(id);
    const body=String(time+AGE*1000)+'.'+crypto.randomBytes(16).toString('hex');
    writeCookie(res,body+'.'+signature(body),AGE);
    return res.redirect(303,prep?PREP_CATALOG:ENTRY);
  });
  app.post(ENTRY+'logout',(req,res)=>{
    noStore(res);
    if(!trusted(req))return res.sendStatus(403);
    writeCookie(res,'',0);return res.redirect(303,ENTRY);
  });
  return {
    verify,
    // Extra checks only for the new Print cookie. Existing AI owner/API and
    // employee authorization are unchanged.
    verifyForPrint(req){
      return verify(req)&&(['GET','HEAD'].includes(req.method)||trusted(req));
    }
  };
}
