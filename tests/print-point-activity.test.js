import test from 'node:test';
import assert from 'node:assert/strict';
import {pointActivity,deviceActivity} from '../print-point-activity.js';
test('Report attributes a shared device to the latest evidenced point only',()=>{
 const now=Date.parse('2026-12-08T02:00:00Z');
 const at=ms=>new Date(now-ms).toISOString();
 const events=[
  {deviceId:'a',point:'Кухня А',at:at(1200),result:'failed',staff:'Повар А',product:'Ошибка',copies:1},
  {deviceId:'a',point:'Кухня Б',at:at(100),result:'sent',staff:'Повар Б',product:'Тест',copies:1,secret:'do not expose'},
  {deviceId:'b',point:'Кухня Б',at:at(3000),result:'pending'},
  {deviceId:'a',point:'Кухня Б',at:at(90_000_000),result:'failed'},
 ];
 const [a,b]=pointActivity(['Кухня А','Кухня Б'],events,[{id:'a',name:'Сканер'},{id:'b',revoked:true},{id:'c'}],now);
 assert.equal(a.failed24h,1);assert.equal(a.devices.length,0);
 assert.equal(b.failed24h,0);assert.equal(b.devices.length,1);
 assert.equal(b.devices[0].last.staff,'Повар Б');
 assert.equal(deviceActivity('a',events)[0].product,'Тест');
 assert.equal(deviceActivity('a',events)[0].secret,undefined);
});
