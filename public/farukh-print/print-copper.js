/* Copper Noir presentation only: no print, auth, storage catalogue or network calls. */
(function(){
 'use strict';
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
