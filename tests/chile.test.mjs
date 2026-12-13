import test from 'node:test';
import assert from 'node:assert/strict';
import {annual, csv, direction, distributions} from '../web/chile/model.mjs';

test('Calendar comparisons use same months, missing comparator stays empty',()=>{
  const rows = annual([{month:'2024-07',notices:20,canadabuys:3},{month:'2024-08',notices:100,canadabuys:5},
    {month:'2025-07',notices:10,canadabuys:6}]);
  assert.equal(rows[0].ca,null);
  assert.equal(rows[2].ca,100);
  assert.equal(rows[2].cl,-50);
  assert.deepEqual(direction(rows),{n:1,opposite:1,up:0});
  assert.match(csv(rows),/2024-07,3,20,,\r\n/);
  assert.match(csv(rows),/2025-07,6,10,100.00,-50.00/);
});
test('Region grouping uses matching denominators and accepts new offices',()=>{
  const rows = [{region:'A',month:'2026-04',bins:[1,3,0,0]}, {region:'B',month:'2026-04',bins:[0,1,0,0]},
    {region:'A',month:'2026-05',bins:[0,0,0,1]}];
  const group = distributions(rows,'2026-04',1);
  assert.equal(group.list[0].region,'B');
  assert.equal(group.list[0].share,100);
  assert.equal(group.all.share,80);
  assert.equal(distributions(rows,'',1).list[1].share,60);
  assert.equal(distributions(rows,'2026-06',0).all.share,null);
});
