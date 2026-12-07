/* FARUKH PRINT · shared print controls. Never modifies label pixels, authorization or TSPL. */
(function(){
'use strict';
var $=id=>document.getElementById(id);
var state='unknown',title='Bluetooth не проверен',detail='Нажми «Проверить Bluetooth» перед первой печатью.';
var lastAccess=null,expectedReply='',replyTimer=null;
function clearReply(){window.clearTimeout(replyTimer);replyTimer=null;expectedReply='';}
function armReply(action){window.clearTimeout(replyTimer);expectedReply=action;replyTimer=window.setTimeout(function(){clearReply();setHealth('offline','Нет ответа от Android',action==='print'?'Печать могла состояться. Проверь наклейку; не отправляй повторно вслепую.':'Проверь Bluetooth и закрой и открой приложение, если принтер не отвечает.');},35000);}
function nativePrinter(){return !!window.FarukhPrinter&&typeof window.FarukhPrinter.postMessage==='function';}
function printAllowed(){try{return window.FARUKH_PRINT_CUSTOM_BRIDGE?.canPrint?.()===true;}catch(_){return false;}}
function setHealth(next,heading,description){
  state=next;title=heading;detail=description;
  ['fp-health-product','fp-health-custom','fp-health-home','fp-health-service'].forEach(id=>{
    var node=$(id);if(!node)return;
    node.dataset.state=next;
    var ico=node.querySelector('.fp-health-icon');
    var label=node.querySelector('.fp-health-title'),descriptionNode=node.querySelector('.fp-health-detail');
    if(ico)ico.textContent=next==='ready'?'✓':next==='offline'?'×':next==='checking'?'…':'?';
    if(label)label.textContent=heading;
    if(descriptionNode)descriptionNode.textContent=description;
  });
}
function accountHealth(){
  var allowed=printAllowed();
  ['copper-check-printer','fp-service-check-printer'].forEach(id=>{
    var button=$(id);if(button){button.hidden=!allowed||!nativePrinter();button.disabled=button.hidden;}
  });
  if(lastAccess===allowed)return;
  lastAccess=allowed;
  clearReply();
  if(!allowed)setHealth('offline','Печать недоступна','Подключи устройство к облаку и войди под учётной записью сотрудника.');
  else if(!nativePrinter())setHealth('unknown','Системная печать','Для прямой Bluetooth-печати открой приложение FARUKH PRINT на Android.');
  else setHealth('unknown','Bluetooth не проверен','Нажми «Проверить Bluetooth». Сопряжение не означает успешную печать.');
}
function requestBluetooth(action){
  if(!printAllowed()){accountHealth();return;}
  if(!nativePrinter()){setHealth('unknown','Системная печать','Bluetooth-печать доступна в Android-приложении.');return;}
  armReply(action);
  setHealth('checking',action==='select'?'Выбор принтера…':action==='print'?'Отправка задания…':'Проверка Bluetooth…',
    action==='print'?'Ожидаю подтверждение передачи от Android.':'Ожидаю ответа устройства V3 BT.');
}
function onNativeResult(answer){
  var message=String(answer?.message||'').trim();
  // Old native APKs may reject 30 mm TSPL before any bytes are sent; the
  // existing transport automatically retries using its legacy 31 mm header.
  if(answer?.ok===false&&expectedReply==='print'&&/размер должен быть\s*58\s*[×x]\s*40\s*или\s*31\s*[×x]\s*20/i.test(message)){
    armReply('print');
    setHealth('checking','Совместимость 30 × 20','Android переключает транспортный заголовок. Ожидаю итоговый ответ.');
    return;
  }
  var isPrint=expectedReply==='print'||/этикетк|переда[чн]|напечат|отправлен|принтеру/i.test(message);
  clearReply();
  if(answer?.ok===true){
    if(isPrint)setHealth('ready','Задание передано ✓','Android подтвердил отправку. Проверь физический выход этикетки.');
    else setHealth('checking','Bluetooth настроен','Принтер найден среди сопряжённых. Соединение при печати ещё не проверено.');
  }else{
    setHealth('offline','Проверка не прошла',message||'Проверь Bluetooth, разрешения и выбранный принтер.');
  }
}
function clampCounter(input,step){
  if(!input||input.disabled)return;
  var lower=Math.max(1,Number(input.min)||1),upper=Math.min(20,Number(input.max)||20);
  var previous=Number(input.value),base=Number.isFinite(previous)?previous:lower;
  var next=Math.min(upper,Math.max(lower,Math.round(base)+step));
  input.value=String(next);
  input.dispatchEvent(new Event('input',{bubbles:true}));
  input.dispatchEvent(new Event('change',{bubbles:true}));
}
function closeCustomSheet(){
  document.body.classList.remove('fp-custom-preview-open');
  var backdrop=$('fp-custom-backdrop'),close=$('custom-close-preview');
  if(backdrop)backdrop.hidden=true;
  if(close)close.hidden=true;
}
function openCustomSheet(){
  var screen=$('custom-labels'),editor=$('custom-editor');
  if(!screen||screen.hidden||!editor||editor.hidden)return;
  document.body.classList.add('fp-custom-preview-open');
  var backdrop=$('fp-custom-backdrop'),close=$('custom-close-preview');
  if(backdrop)backdrop.hidden=false;
  if(close)close.hidden=false;
}
function connectActions(){
 document.addEventListener('click',function(e){
  var button=e.target.closest('button');if(!button)return;
  if(button.id==='custom-close-preview'){e.preventDefault();closeCustomSheet();return;}
  if(button.id==='custom-back'){closeCustomSheet();return;}
  if(button.dataset.counter){
    e.preventDefault();
    clampCounter($(button.dataset.counter),Number(button.dataset.step)||0);
    return;
  }
  if(button.id==='custom-select-printer'){
    e.preventDefault();var select=$('select-printer');
    if(select&&!select.disabled)select.click();else setHealth('offline','Принтер недоступен','Для подключения войди под учётной записью сотрудника.');
    return;
  }
  if(button.id==='copper-check-printer'||button.id==='fp-service-check-printer'){
    e.preventDefault();var existing=$('check-printer');
    if(printAllowed()&&nativePrinter()&&existing&&!existing.disabled)existing.click();
    return;
  }
  if(button.id==='custom-check-printer'){
    e.preventDefault();var check=$('check-printer');
    if(check&&!check.disabled)check.click();else setHealth('offline','Проверка недоступна','Подключи устройство и войди под учётной записью сотрудника.');
    return;
  }
  // Existing async print handlers may disable their button before this delegated listener runs.
  if(button.disabled&&button.id!=='print-now'&&button.id!=='custom-print')return;
  if(button.id==='check-printer')requestBluetooth('status');
  if(button.id==='select-printer')requestBluetooth('select');
  if(button.id==='print-now'||button.id==='custom-print')requestBluetooth('print');
 },false);
}
function connectNativeResponses(){
  var printer=window.FarukhPrinter;if(!nativePrinter()||typeof printer.onmessage!=='function')return;
  var handler=printer.onmessage;
  printer.onmessage=function(event){
    var reply=null;
    try{reply=JSON.parse(event.data);}catch(_){}
    try{return handler.call(printer,event);}finally{if(reply)onNativeResult(reply);}
  };
}
function connectErrorMessages(){
  var nodes=[$('print-message'),$('custom-status')];
  nodes.forEach(function(node){
    if(!node)return;
    var update=function(){
      if(node.dataset.error!=='yes')return;
      var msg=String(node.textContent||'').trim();
      if(/печать не выполнена|нет ответа от bluetooth|Bluetooth|диагностик|принтер|переда[чн]а|связ[ьи]/i.test(msg)){
        clearReply();setHealth('offline','Требуется проверка',msg.slice(0,140));
      }
    };
    new MutationObserver(update).observe(node,{attributes:true,attributeFilter:['data-error'],childList:true,characterData:true,subtree:true});
  });
}
function init(){
  if(!$('fp-health-product')||!$('fp-health-custom'))return;
  document.body.classList.add('fp-unified-ready');
  connectActions();connectNativeResponses();connectErrorMessages();
  var editor=$('custom-editor'),backdrop=$('fp-custom-backdrop');
  if(editor)new MutationObserver(function(){if(editor.hidden)closeCustomSheet();})
    .observe(editor,{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('farukh-print-custom-selected',openCustomSheet);
  if(backdrop)backdrop.addEventListener('click',closeCustomSheet);
  document.addEventListener('keydown',function(e){if(e.key==='Escape')closeCustomSheet();});
  accountHealth();
  window.setInterval(accountHealth,3000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();