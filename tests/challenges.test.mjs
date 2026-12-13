import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {files,select,notes,csv,fiscal,received,documentUrl} from '../web/challenges/model.mjs'
const data=JSON.parse(fs.readFileSync('web/sources/challenges.json'))
const groups=files(Object.values(data.years).flat())
test('Reviewed cases resolve to files, and the two electronic bond complaints remain distinct',()=>{
  for(const id of Object.keys(notes))assert.ok(groups.find(g=>g.id===id))
  assert.equal(select(groups,{topic:'notes',q:'bond'}).length,2)
  assert.equal(select(groups,{topic:'court',q:'PR-2024-038'})[0].notes.review,2026)
  assert.equal(select(groups,{q:'wartsila',year:'2024',kind:'Order'}).length>=1,true)
})
test('Filters match the same publication and retain its full file',()=>{
  const g=files([{file:'ABC',item:'1',date:'2023-02-23',kind:'Order',name:'A'},{file:'ABC',item:'2',date:'2024-05-10',kind:'Decision',name:'B'}])
  assert.equal(select(g,{year:'2023',kind:'Decision'}).length,0)
  const [r]=select(g,{year:'2024',topic:'multi'})
  assert.equal(r.hits.length,1);assert.equal(r.docs.length,2)
  assert.match(documentUrl(r.hits[0]),/item\/2\/index.do$/)
  assert.match(csv([['=evil']]),/"'=evil"/)
})
test('Fiscal totals reconcile',()=>{
  for(const [y,f] of Object.entries(fiscal)){
    assert.equal(f.values.reduce((s,n)=>s+n,0),f.closed)
    assert.equal(f.carry+received[y-2016],f.closed+f.open)
  }
})
