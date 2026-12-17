import test from 'node:test';
import assert from 'node:assert/strict';
import {dateAtSourceOffset,dateAfter,selectNotices,noticeSearch,exportCsv} from '../web/model.mjs';

const r = (ref,fields={}) => ({ref,sol:'S-'+ref,title:'Engineering',fr:'ingénierie',buyer:'Transport',closed:'2026-07-01T13:00:00',published:'',amended:'',version:'000',delivery:[],opportunity:['Nova Scotia'],categories:['Services'],type:'Request for Proposal',...fields});
const records=[r('a',{delivery:['Newfoundland and Labrador','Nova Scotia'],amended:'2026-06-01'}),r('b',{closed:'2026-07-07T23:59:00',delivery:['Canada']}),r('c',{closed:'2026-07-08T00:00:00'}),r('d',{closed:'2026-06-30T23:59:00'})];
const filter = args => selectNotices(records,{asof:'2026-07-01',...args}).map(x=>x.ref);
test('fixed source offset, leap date and inclusive seven calendar dates',()=>{
 assert.equal(dateAtSourceOffset(Date.parse('2026-07-02T04:30:00Z')),'2026-07-01');
 assert.equal(dateAfter('2028-02-28',1),'2028-02-29');assert.deepEqual(filter({window:'7'}),['a','b']);assert.deepEqual(filter({window:'past'}),['d']);
});
test('explicit multi-region, country, unknown, categories and new source labels',()=>{
 assert.deepEqual(filter({region:'Nova Scotia'}),['a']);assert.deepEqual(filter({region:'Canada'}),['b']);
 assert.deepEqual(filter({region:'unspecified'}),['c','d']);assert.deepEqual(filter({category:'Goods'}),[]);
 assert.equal(selectNotices([r('e',{delivery:['New source region']})],{region:'New source region',asof:'2026-07-01'}).length,1);
});
test('amendment supplied, accents, identifiers, terms and CSV formula escaping',()=>{
 assert.deepEqual(filter({query:'INGENIERIE s-a',amended:true}),['a']);assert.deepEqual(filter({query:'unmatched'}),[]);
 const row=r('003',{title:'=SUM(1)',sol:'A & B'});assert.match(exportCsv([row]),/"'=SUM\(1\)"/);
 assert.ok(noticeSearch(row).endsWith('A%20%26%20B'));
});
test('deadline changes require both times and distinguish earlier from later',()=>{
 const sample=[r('a',{previous_close:'2026-07-01T14:00:00'}),r('b',{previous_close:'2026-06-30T14:00:00'}),r('c',{amended:'2026-06-30'}),r('d',{previous_close:'2026-07-01T13:00:00'})];
 const pick=change=>selectNotices(sample,{change,asof:'2026-07-01'}).map(x=>x.ref);
 assert.deepEqual(pick('moved'),['a','b']);
 assert.deepEqual(pick('earlier'),['a']);
 assert.deepEqual(pick('later'),['b']);
});
test('publication windows count backward and exact reference, buyer and type narrow results',()=>{
 const sample=[r('12',{published:'2026-06-25'}),r('123',{published:'2026-07-01'}),r('4',{published:'2026-06-24'}),r('5',{published:'2026-07-02'})];
 const pick=extra=>selectNotices(sample,{published:'7',asof:'2026-07-01',...extra}).map(x=>x.ref);
 assert.deepEqual(pick({}),['12','123']);
 assert.deepEqual(pick({ref:'12',buyer:'Transport',type:'Request for Proposal'}),['12']);
 assert.deepEqual(pick({buyer:'Other'}),[]);
});

import {groupNotices, fiveYearsFrom, shifted} from '../web/model.mjs';
test('each clickable count reproduces the linked rows and keeps other filters',()=>{
 const sample=[...records,r('e',{delivery:['New district','New district'],buyer:'New office',categories:['Goods','Services']})];
 for(const by of ['region','buyer','category','type','year','day']){
   const {bars,base}=groupNotices(sample,{asof:'2026-07-01',category:'Services',[by]:'old'},by);
   for(const [name,n] of bars)assert.equal(selectNotices(sample,{...base,[by]:name}).length,n);
   if(by==='day')assert.equal(bars.length,14);
   if(by==='region')assert.equal(new Map(bars).get('New district'),1);
 }
});
test('long window, specific dates, sorting and exact time changes',()=>{
 assert.equal(fiveYearsFrom('2024-02-29'),'2029-02-28');
 const rows=[r('a',{closed:'2031-06-30T03:00:00',published:'2026-01-10'}),r('b',{closed:'2031-07-01T03:00:00'}),r('c',{closed:''})];
 const pick=extra=>selectNotices(rows,{asof:'2026-07-01',...extra}).map(x=>x.ref);
 assert.deepEqual(pick({window:'long'}),['b']);
 assert.deepEqual(pick({sort:'latest'}),['b','a','c']);
 assert.deepEqual(pick({sort:'newest'}),['a','b','c']);
 assert.deepEqual(pick({day:'2031-06-30'}),['a']);
 assert.deepEqual(pick({year:'2031'}),['a','b']);
 assert.equal(shifted({...rows[0],previous_close:'2031-07-01T04:02:00'}),'1 day 1 hour 2 minutes earlier');
 assert.equal(shifted(rows[0]),'');
});

import {awardsURL,departmentLabel} from '../web/model.mjs';
test('department links preserve names and include only reviewed buyer aliases',()=>{
  const input=['Shared Services Canada','Shared Services Canada (SSC)','Shared Services Canada (local)','SSC',''].map((buyer,i)=>r(String(i),{buyer}));
  const pick=buyer=>selectNotices(input,{buyer,asof:'2026-07-01'}).map(row=>row.ref).sort();
  assert.deepEqual(pick('department:ssc-spc'),['0','1']);
  assert.deepEqual(pick('Shared Services Canada'),['0']);
  assert.deepEqual(pick('department:unknown'),[]);
  assert.match(departmentLabel('department:ssc-spc'),/^Shared Services Canada/);
  assert.equal(awardsURL(input[1].buyer),'https://coolcode.ca/contractpatterns/recipients/#buyer=ssc-spc&rank=value');
  assert.equal(awardsURL(input[2].buyer),'');
  assert.equal(awardsURL('SSC'),'');
});
