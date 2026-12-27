import test from 'node:test';
import assert from 'node:assert/strict';
import {endUsers,matchOrders,deskState,nextChoice} from '../web/order-model.mjs';

test('only complete matching end-user cells are grouped, even when a name occurs twice',()=>{
  const rows=['RCMP','RCMP / Parks','','RCMP'].map((end,i)=>({end,title:'Text '+i,ref:'n'+i,sol:'WS'+i}));
  assert.deepEqual(endUsers(rows),[['',1],['RCMP',2],['RCMP / Parks',1]]);
  assert.deepEqual(matchOrders(rows,'RCMP',''),[rows[0],rows[3]]);
  assert.deepEqual(matchOrders(rows,'',''),[rows[2]]);
  assert.deepEqual(matchOrders(rows,'*',' ws1 '),[rows[1]]);
  assert.deepEqual(matchOrders(rows,'*','N3'),[rows[3]]);
  assert.deepEqual(matchOrders(rows,'*','TEXT'),rows);
  assert.deepEqual(matchOrders(rows,'*','5'),[]);
});

test('round selection includes an additional configured round, unknown URLs never reveal',()=>{
  const keys=['mounties','parks','resources','fourth'];
  for (const param of [undefined, '.show', 'bad.show','mounties.show.extra','mounties.spoilers'])
    assert.deepEqual(deskState(keys,param),{index:0,shown:false});
  assert.deepEqual(deskState(keys,'fourth.show'),{index:3,shown:true});
  assert.deepEqual(deskState(keys,'parks'),{index:1,shown:false});
});

test('the same choice twice clears it instead of counting it twice',()=>{
  assert.deepEqual(nextChoice([2],2),[]);
  assert.deepEqual(nextChoice([1],0),[1,0]);
});
