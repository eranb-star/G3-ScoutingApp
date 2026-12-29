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
