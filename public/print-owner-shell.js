import '/farukh-print/photo-utils.js?v=2';
const root=document.getElementById('print-control-root');
const status=document.getElementById('po-status');
try{
 const [local,cloud,staff,custom]=await Promise.all([
  import('/print-control.js?v=29'),import('/print-control-cloud.js?v=8'),
  import('/print-control-staff.js?v=9'),import('/print-control-custom.js?v=4')
 ]);
 const control=local.mountPrintControl({root});
 cloud.mountPrintCloudControl({root,renderLocal:()=>control.render(),standaloneOwner:true});
 staff.mountPrintStaffControl({root});
 custom.mountPrintCustomControl({root});
 status.hidden=true;
}catch{
 status.textContent='Не удалось открыть управление. Обнови страницу. Печать сотрудников доступна отдельно.';
}
