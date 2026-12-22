import test from 'node:test';
import assert from 'node:assert/strict';
import {prepare, dateFor, instant, filter, csv, weekFrom} from '../web/us-opportunities/model.mjs';

const settings = {text:'', agency:'', asof:'2024-02-29', deadline:'', sort:'deadline'};
const rows = ['2024-02-28', '2024-02-29T23:00:00-05:00', '2024-03-06', '2024-03-07', '', '2024-02-30',
  '2024-02-29T20:30:00+02:00'].map((deadline, i) => prepare({
    notice: 'ABC-' + i, title: i ? 'Maintenance' : 'Mécanique', deadline,
    agency: i ? 'AGENCY.OFFICE' : 'NEW BUYER.BRANCH', posted: '2024-02-01'
  }));
const matches = changes => filter(rows, {...settings, ...changes}).matches.map(row => row.notice);

test('Calendar days follow the source across leap day and time zone changes', () => {
  assert.equal(instant(rows[1].deadline).toISOString(), '2024-03-01T04:00:00.000Z');
  assert.equal(instant('2024-02-29T10:05:00'), null);
  assert.equal(dateFor('2024-02-30'), '');
  assert.equal(dateFor('2024-03-01T19:40:00'), '2024-03-01');
  assert.equal(weekFrom('2024-12-26').at(-1), '2025-01-01');
  assert.deepEqual(matches({deadline: '2024-02-29'}), ['ABC-6','ABC-1']);
  assert.deepEqual(matches({deadline: 'week'}), ['ABC-6','ABC-1','ABC-2']);
  assert.deepEqual(matches({deadline: 'upcoming'}), ['ABC-6','ABC-1','ABC-2','ABC-3']);
  assert.deepEqual(matches({deadline: 'past'}), ['ABC-0']);
  assert.deepEqual(matches({deadline: 'missing'}), ['ABC-4','ABC-5']);
});

test('New agencies and nested offices are searchable, and calendar previews ignore the day filter', () => {
  assert.deepEqual(matches({text:'mecanique BRANCH abc-0', agency:'NEW BUYER'}), ['ABC-0']);
  assert.deepEqual(matches({agency:'Missing department'}), []);
  const result = filter(rows, {...settings, text:'office', deadline:'missing'});
  assert.deepEqual(result.counts, [2,0,0,0,0,0,1]);
  assert.deepEqual(filter(rows, {...settings, text:'branch'}).counts, [0,0,0,0,0,0,0]);
});

test('Export retains original deadlines and safely quotes free text and formula prefixes', () => {
  const text = csv([{...rows[1], title:' \t=cmd("a,b")\nline 2', agency:'@name'}]);
  assert.ok(text.includes('"\' \t=cmd(""a,b"")\nline 2","\'@name"'));
  assert.ok(text.includes('"2024-02-29T23:00:00-05:00","https://sam.gov/opp/ABC-1/view"'));
});
