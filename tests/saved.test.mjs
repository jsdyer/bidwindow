import test from 'node:test';
import assert from 'node:assert/strict';
import {savedNotice, readSaved, reviewSaved, savedCsv} from '../web/saved-model.mjs';

const edition = '2026-06-09T08:00:00Z';
const later = '2026-06-10T08:00:00Z';
const now = Date.parse('2026-06-10T15:00:00Z');
const notice = (ref, fields = {}) => ({
  ref, title:'Plans', fr:'Dessins', buyer:'Transport', sol:'R / 3', closed:'2026-06-10T10:00:00',
  url:'https://example.com', delivery:['Ontario'], ...fields
});
const save = (...rows) => readSaved(JSON.stringify(rows.map(row => savedNotice(row,edition))));

test('retain only the shortlist fields, with French title fallback and distinct references', () => {
  const items = save(notice('one'),notice('one',{title:''}),notice('two'));
  assert.equal(items.size, 2);
  assert.deepEqual(items.get('one'),{
    ref:'one', title:'Dessins', buyer:'Transport', sol:'R / 3', closed:'2026-06-10T10:00:00', edition
  });
});

test('ignore unusable storage without breaking search or trusting stored links', () => {
  for (const raw of [null,'[','{}','[null,1,{},{"ref":"X"}]']) assert.equal(readSaved(raw).size,0);
  const items = readSaved(JSON.stringify([{...notice('ok'),edition}, {...notice('bad'),buyer:42,edition}]));
  assert.equal(items.size,1);
  assert.equal(Object.hasOwn(items.get('ok'),'url'),false);
});

test('use the file offset even in summer and compare to the saved edition across gaps', () => {
  const items = save(...['old','new','soon','exact','gone','unknown'].map(ref => notice(ref)));
  const latest = [
    notice('old',{closed:'2026-06-09T18:00:00'}),
    notice('new',{closed:'2026-06-12T12:00:00',previous_close:'2026-07-01T18:00:00'}),
    notice('soon',{closed:'2026-06-10T10:00:01'}),
    notice('exact'),notice('unknown',{closed:''}),notice('gone-2')
  ];
  assert.deepEqual(reviewSaved(items, latest, now).map(({saved,status,change}) => [saved.ref,status,change]), [
    ['soon','upcoming','later'],['new','upcoming','later'],['old','passed','earlier'],
    ['exact','passed',''],['unknown','undated',''],['gone','absent','']
  ]);
  assert.equal(items.get('new').closed,'2026-06-10T10:00:00');
  assert.equal(reviewSaved(save(notice('exact',{closed:''})), latest, now)[0].change,'');
});

test('CSV includes absent notices without inventing a latest time and safely quotes buyer fields', () => {
  const items = save(notice('one'),notice('two',{buyer:' =SUM(1)',title:'Roads, "bridges"'}));
  const latest = [notice('one',{closed:'2026-06-12T08:00:00',title:'Plans updated'})];
  const csv = savedCsv(reviewSaved(items,latest,now), later);
  const rows = csv.split('\r\n');
  assert.equal(rows.length,3);
  assert.match(rows[1],/"Plans updated".*"2026-06-12T08:00:00","later"/);
  assert.match(rows[2],/"Roads, ""bridges""","' =SUM\(1\)","Saved file","Absent/);
  assert.ok(rows[2].includes('"' + later + '","","","https://canadabuys.canada.ca/'));
  assert.ok(rows[2].endsWith('words=R%20%2F%203"'));
});
