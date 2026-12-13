import test from 'node:test';
import assert from 'node:assert/strict';
import {compare, csv, example, share} from '../web/nigeria/model.mjs';

const ca = [{year:2024, method:'A', bins:[2,4,1,1]}, {year:2024, method:'B', bins:[1,0,0,3]}];
const ng = [{year:2024,method:'C', bins:[0,1,0,3]}, {year:2025,method:'D',bins:[1,0,0,0]}];
test('One portal may have no matches. Pool counts before calculating shares.', () => {
  const rows = compare(ca,ng);
  assert.equal(example(rows),2024);
  assert.equal(share(rows[0].bins[0],0), null);
  assert.equal(share(rows[1].bins[0],0),25);
  assert.equal(share(rows[1].bins[1],0),0);
  const next = compare(ca,ng,['B','D']);
  assert.equal(share(next[1].bins[0],3),75);
  assert.equal(share(next[1].bins[1],3),null);
  assert.equal(share(next[0].bins[1],0),100);
});
test('Export includes denominators, source dates and safely quoted method names', () => {
  const methods = ['=TEST',''];
  const data = csv(compare([{year:2026, method:methods[0], bins:[1,2,3,4]}],[]), methods,['2026-11-01','2026-10-14']);
  assert.ok(data.includes(`"'=TEST","2026-11-01","0–7","1","10","10.00"`));
  assert.ok(!data.includes('NOCOPO'));
});
