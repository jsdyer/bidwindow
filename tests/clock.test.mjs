import test from 'node:test';
import assert from 'node:assert/strict';
import {localClose,sourceInstant,toCalendar} from '../web/clock.mjs';
import {selectNotices,groupNotices} from '../web/model.mjs';

test('CanadaBuys uses a fixed offset in summer and winter, including rollover',()=>{
  const july=sourceInstant('2026-07-12T23:30:00');
  assert.equal(july.toISOString(),'2026-07-13T04:30:00.000Z');
  assert.equal(sourceInstant('2026-12-12T23:30:00').getUTCHours(),4);
  assert.match(localClose(july,'America/Halifax'),/13.+1:30/);
  assert.match(localClose(july,'America/Vancouver'),/12.+9:30/);
  for(const bad of ['','2026-07-12','2026-02-30T13:00:00','2026-07-12T24:00:00','oops']){
    assert.equal(sourceInstant(bad),null);
    assert.equal(toCalendar({ref:'X',closed:bad}),null);
  }
});

test('iCalendar escapes text, folds by UTF-8 octets and preserves an exact UTC close',()=>{
  const row={ref:'ABC/12',buyer:'Office, West',title:'Électricité 🍁'.repeat(12)+'; Test\r\nBEGIN:VEVENT',closed:'2026-07-12T23:30:15'};
  const calendar=toCalendar(row,new Date('2026-01-01T00:00:00Z'));
  for(const line of calendar.split('\r\n'))assert.ok(Buffer.byteLength(line)<=75);
  const unfolded=calendar.replaceAll('\r\n ','');
  assert.ok(unfolded.includes('DTSTART:20260713T043015Z\r\n'));
  assert.ok(unfolded.includes('DTSTAMP:20260101T000000Z\r\n'));
  assert.ok(unfolded.includes('UID:ABC%2F12@bidwindow.coolcode.ca'));
  assert.ok(unfolded.includes('Électricité 🍁'.repeat(12)+'\\; Test\\nBEGIN:VEVENT'));
  assert.ok(unfolded.includes('Office\\, West'));
  assert.equal(unfolded.split('\r\nBEGIN:VEVENT\r\n').length,2);
  assert.ok(unfolded.endsWith('END:VCALENDAR\r\n'));
});

test('elapsed times sort after upcoming times, whole days and exact future filters can be combined',()=>{
  const now=Date.parse('2026-12-22T20:00:00Z');
  const rows=['14:59:59','15:00:00','15:00:01',''].map((time,i)=>({
    ref:String(i),closed:time?'2026-12-22T'+time:'',buyer:'Test',delivery:[],categories:['Goods']
  }));
  const filters={asof:'2026-12-22',window:'7'};
  assert.deepEqual(selectNotices(rows,filters,now).map(x=>x.ref),['2','0','1']);
  assert.deepEqual(selectNotices(rows,{...filters,future:true},now).map(x=>x.ref),['2']);
  assert.deepEqual(groupNotices(rows,{...filters,future:true},'category',now).bars,[['Goods',1]]);
  assert.equal(selectNotices(rows,{asof:'2026-10-06',future:true},now).length,1);
  assert.equal(selectNotices(rows,{asof:'2026-10-06'},now).length,4);
});
