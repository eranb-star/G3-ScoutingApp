import assert from 'node:assert/strict'
import {connectionIndex,listConnections} from '../src/wiring/connectionIndex.mjs'
const by=Object.fromEntries([
 {id:'rio'},{id:'a',can:24,ch:0},{id:'b',can:2,ch:10},{id:'c',encoderTap:'b',can:5},{id:'pdh',can:1}
].map(d=>[d.id,{...d,label:d.id}]))
const power=['a','b','c'].map(b=>({layer:'power',type:'power',a:'pdh',b}))
function plan(order){
 return connectionIndex([...power,...order.slice(1).map((b,i)=>({layer:'can',a:order[i],b})).reverse()],by)
}
const cards=plan(['rio','a','b','c','pdh'])
const ids=(layer,q)=>listConnections(cards,layer,q).map(c=>c.d.id)
assert.deepEqual(ids('can',''),['rio','a','b','c','pdh'])
assert.deepEqual(ids('can','CAN 2'),['b'])
assert.deepEqual(ids('can','תחנה 2'),['a'])
assert.deepEqual(ids('power','PDH 1'),[])
assert.deepEqual(ids('power','PDH 0'),['a'])
assert.deepEqual(ids('power','PDH10'),['b','c'])
assert.equal(cards.get('c').shared[0].id,'b')
assert.equal(plan(['rio','b','c','a','pdh']).get('a').position,4)
assert.equal(by.a.can,24)
console.log('PASS CAN order, address vs position, exact PDH search, zero, branching and reordering')
