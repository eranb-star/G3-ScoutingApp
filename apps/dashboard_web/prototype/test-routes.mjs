import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {makePlan} from './routes.mjs'
const require=createRequire(import.meta.url)
const es=require(require.resolve('esbuild',{paths:[require.resolve('vite')]}))
globalThis.G3MESH=JSON.parse(readFileSync('../../../../../docs/staging/g3-lab.local/models.json'))
const code=es.buildSync({entryPoints:['prototype/model.js'],bundle:true,platform:'node',write:false}).outputFiles[0].text
const mod={exports:{}}
Function('module','exports','require',code)(mod,mod.exports,require)
const {seed,dims}=mod.exports
const {devices}=seed()
const get=id=>devices.find(d=>d.id===id)
Object.assign(get('DFL'),{can:2,ch:2})
const plan=makePlan(devices,dims)
assert.equal(plan.length,30)
for(const n of plan){
 assert.ok(n.points&&n.mm,n.a+' '+n.b)
 for(const [x,y] of n.points){
  assert.ok(Math.abs(x)<=310&&Math.abs(y)<=305&&(Math.abs(x)<=144||Math.abs(y)<=144))
  for(const d of devices.filter(d=>d.panel)){
   const [w,h]=dims(d)
   assert.ok(Math.abs(d.x-x)>=w/2||Math.abs(d.y-y)>=h/2,d.id)
  }
 }
}
const can=plan.filter(n=>n.type==='can')
assert.equal(can[0].a,'rio')
assert.equal(can.at(-1).b,'pdh')
assert.equal(new Set(can.map(n=>n.b)).size,9)
get('DFL').can=22
assert.deepEqual(makePlan(devices,dims),plan)
get('radio').x+=12
assert.notDeepEqual(makePlan(devices,dims),plan)
const closed=makePlan(devices,dims,6,[{x:0,y:0,w:640,h:630}])
assert.ok(closed.every(n=>!n.points&&!n.mm&&n.reason))
console.log('30 deck routes, clearance, CAN order, move and blocked deck passed')

const {analyze,copper,path3D}=await import('./workshop.mjs')
assert.ok(Math.abs(copper(10,1000,20)-.003277)<.00001)
assert.ok(copper(10,1000,70)>copper(10,1000,20))
assert.equal(path3D('0 0 0\n0 0 0'),undefined)
assert.equal(path3D('0 0 bad\n1 2 3'),undefined)
assert.equal(path3D('1 2 3\n4 5 6').length,2)
const state={devices,conditions:{volts:12,temp:20,contact:0},wires:{}}
const run=()=>analyze(state,makePlan(devices,dims))
assert.equal(run().common,null)
for(const r of run().rows){
 assert.ok(r.pair.every(Boolean))
 state.wires[r.key]={sig:r.sig,mm:1500,slack:0,current:1,minV:6,mechanical:true,electrical:true,ends:'test'}
}
const result=run()
assert.equal(result.total,13)
assert.ok(Math.abs(result.common-13*copper(6,7500,20))<1e-8)
assert.ok(Math.abs(result.rows.find(r=>r.b.id==='DFL'&&r.amps).voltage-(12-result.common-copper(10,3000,20)))<1e-8)
get('DFL').ch=12
assert.ok(run().rows.some(r=>r.stale))
assert.equal(run().total,null)
console.log('Electrical calculations and survey invalidation passed')

const {survey}=await import('./workshop.mjs')
const a={x:0,y:0,z:70,id:'a',key:'test'},b={...a,x:100,id:'b'},sizes={test:[20,20,20]}
const raw='10 0 70\n90 0 70'
assert.ok(survey(raw,{devices:[a,b]},a,b,sizes))
assert.ok(!survey(raw,{devices:[a,b,{...a,id:'c',x:50,panel:true}]},a,b,sizes))
assert.ok(!survey(raw,{devices:[a,b],zones:[{x:50,y:0,w:5,h:5}]},a,b,sizes))
assert.ok(!survey(raw,{devices:[a,b]},b,a,sizes))
console.log('Survey endpoints, keepouts and enclosure checks passed')
