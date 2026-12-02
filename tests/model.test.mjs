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
