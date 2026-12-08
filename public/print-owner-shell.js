import '/farukh-print/photo-utils.js?v=2';
import {createOwnerCatalog} from '/print-owner-catalog.js?v=1';
const root=document.getElementById('print-control-root');
const status=document.getElementById('po-status');
try{
 const [local,cloud,staff,custom]=await Promise.all([
  import('/print-control.js?v=44'),import('/print-control-cloud.js?v=17'),
  import('/print-control-staff.js?v=14'),import('/print-control-custom.js?v=8')
 ]);
 const ownerCatalog=createOwnerCatalog(localStorage);
 const control=local.mountPrintControl({root,ownerCatalog});
 cloud.mountPrintCloudControl({root,ownerCatalog,onCatalogState:control.setCloudStatus,renderLocal:()=>control.render(),standaloneOwner:true});
 staff.mountPrintStaffControl({root});
 custom.mountPrintCustomControl({root});
 control.render();
 status.hidden=true;
}catch{
 status.textContent='Не удалось открыть управление. Обнови страницу. Печать сотрудников доступна отдельно.';
}
