import test from 'node:test'
import assert from 'node:assert/strict'
import {files,comparison} from '../web/challenges/model.mjs'

test('File comparison keeps the first two unique, known selections in the order chosen',()=>{
  const data=files([
    {item:'10',file:'PR-001 and PR-002',name:'Case A',date:'2024-01-01'},
    {item:'11',file:'PR-001 and PR-002',name:'Case A',date:'2024-01-03'},
    {item:'12',file:'',name:'Case B',date:'2024-01-02'},
    {item:'13',file:'PR-003',name:'Case C',date:'2024-01-04'}
  ])
  assert.deepEqual(comparison(data,['PR-001','missing']),[])
  const pair=comparison(data,['item-12','item-12','missing','PR-001 and PR-002','PR-003'])
  assert.deepEqual(pair.map(g=>g.id),['item-12','PR-001 and PR-002'])
  assert.deepEqual(pair[1].docs.map(doc=>doc.item),['11','10'])
})
