/* Copper Noir presentation only: no print, auth, storage catalogue or network calls. */
(function(){
 'use strict';
 // Only a fixed destination is remembered, never credentials, tokens or an arbitrary URL.
 var gateway='https://farukh-print-staff-gateway.onrender.com/farukh-print/staff/';
 var home='https://farruhk-ai-mobile.onrender.com/farukh-print/owner/';
 var from=location.hostname==='farukh-print-staff-gateway.onrender.com'?'staff-gateway':'staff-app';
 var enters=document.querySelectorAll('#copper-enter-owner,#staff-owner-entry,#open-print-owner,#catalog-owner-entry');
 for(var el=0;el<enters.length;el++)enters[el].href=home+'?from='+from;
 var exits=document.querySelectorAll('[data-staff-return]');
 if(exits.length){
  var hint=(location.search.match(/(?:[?&])from=(staff-gateway|staff-app)(?:&|$)/)||[])[1];
  try{if(hint)sessionStorage.setItem('farukh-print:role-return:v1',hint);else hint=sessionStorage.getItem('farukh-print:role-return:v1');}catch(_){}
  if(hint==='staff-gateway')for(var i=0;i<exits.length;i++)exits[i].href=gateway;
 }
 var ownerHeader=document.querySelector('.print-owner-shell .po-top');
 if(ownerHeader){
  var topSpace=function(){document.documentElement.style.setProperty('--cn-owner-top',Math.ceil(ownerHeader.getBoundingClientRect().height)+'px');};
  topSpace();window.addEventListener('resize',topSpace);
  if('ResizeObserver' in window)new ResizeObserver(topSpace).observe(ownerHeader);
 }
 var clocks=document.querySelectorAll('[data-copper-clock]');
 if(!clocks.length)return;
 var zone;try{zone=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit',hour12:false});}catch(_){}
 function tick(){
  var now=new Date(),msk=new Date(now.getTime()+10800000);
  var text=zone?zone.format(now):('0'+msk.getUTCHours()).slice(-2)+':'+('0'+msk.getUTCMinutes()).slice(-2);
  for(var i=0;i<clocks.length;i++){clocks[i].textContent=text;clocks[i].dateTime=now.toISOString();}
 }
 tick();setInterval(tick,15000);document.addEventListener('visibilitychange',function(){if(!document.hidden)tick();});
 var stage=document.querySelector('[data-copper-cinema]');
 if(!stage||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 var key='farukh-print:copper-intro:v1',done=false;
 try{done=sessionStorage.getItem(key)==='1';}catch(_){}
 if(done)return;
 function start(){
  if(stage.classList.contains('copper-play'))return;
  stage.classList.add('copper-play');try{sessionStorage.setItem(key,'1');}catch(_){}
  setTimeout(function(){stage.classList.remove('copper-play');},2800);
 }
 // Only play when the graphic is actually in view, never delay controls.
 if('IntersectionObserver' in window){
  var io=new IntersectionObserver(function(entries){if(entries[0].isIntersecting){io.disconnect();start();}},{threshold:.45});io.observe(stage);
 }else start();
})();
