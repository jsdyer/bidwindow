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
