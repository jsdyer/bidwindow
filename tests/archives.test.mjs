import test from 'node:test';
import assert from 'node:assert/strict';
import {archiveTitle,selectNotices} from '../web/model.mjs';
test('recognises bilingual titles and excludes unrelated scanning',()=>{
 for(const t of ['Archive scanning','Digitisation','Numérisation de dossiers','Microfilming','Book scanners'])assert.ok(archiveTitle(t));
 for(const t of ['Vulnerability scanning','CT scanner','3D scanning plans','Digital strategy'])assert.equal(archiveTitle(t),false);
});
test('scope keeps today and respects the date and buyer',()=>{
 const a={fr:'Numérisation',closed:'2026-12-07',buyer:'A'};
 const rows=[a,{...a,closed:''},{...a,closed:'2026-12-06'},{...a,buyer:'B'}];
 assert.deepEqual(selectNotices(rows,{focus:'archives',asof:'2026-12-07',buyer:'A'}),[a]);
});
import {summarize} from '../web/deadlines.mjs';
test('a repeated extension counts once in the share and twice as an event',()=>{
 const e=[1,'2026-01-01T01:00:00','2026-01-02T01:00:00'];
 const s=summarize({a:{buyer:'A',pairs:2,events:[e,e]},b:{buyer:'B',pairs:1,events:[]},c:{pairs:0}});
 assert.deepEqual([s.extended,s.moves,s.total],[1,2,2]);
});
