import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const require=createRequire(import.meta.url)
const es=createRequire(require.resolve('vite'))('esbuild')
const code=es.buildSync({stdin:{contents:`
export * from './src/wiring/assembly.mjs'
export {acceptRevision} from './src/wiring/revision'
export {newScene,newPart} from './src/lib/robotStudio'
export {onshapeObject} from './src/lib/robotStudioGeometry'
`,resolveDir:process.cwd()},bundle:true,platform:'node',write:false}).outputFiles[0].text
const mod={exports:{}}
Function('module','exports','require',code)(mod,mod.exports,require)
const {assign,buildHarness,newScene,newPart,onshapeObject}=mod.exports
const s=newScene(),parts=s.options[0].parts,assets=new Map()
const draft={bindings:[],wires:{},conditions:{temp:25,volts:12,contact:0}}
function add(role,x,w,h,t,z){
 const p=newPart('panel')
 p.name=role
 Object.assign(p.shape,{width:w,height:h,length:t})
 p.position=[x,0,z]
 parts.push(p)
 if(role==='radio'){
  p.shape=null;p.assetId='fixture'
  s.assets.push({id:p.assetId,kind:'onshape',coverage:'unverified',sourceId:'test',snapshotId:'v1',nodePath:[1]})
  assets.set(p.assetId,onshapeObject({units:'m',meshes:[{positions:[-w/2,-h/2,-t/2,w/2,h/2,t/2,-w/2,h/2,0]}]}))
 }
 draft.bindings=assign(s,draft.bindings,p.id,role)
 return p
}
const deck=add('deck',0,.55,.45,.004,-.002)
const hub=add('pdh',-.13,.12,.08,.04,.02)
const radio=add('radio',.1,.08,.05,.04,.02)
const run=()=>buildHarness(s,assets,draft)
const first=run()
assert.ok(first.problems.some(p=>p.includes('Onshape')))
assert.equal(first.lines.length,1,first.problems.join())
const row=first.report.rows[0]
draft.wires[row.key]={sig:row.sig,mm:330,slack:15,current:2,mechanical:true,electrical:true,gauge:row.awg}
const old=run()
radio.position[0]+=.05
const moved=run(),r=moved.report.rows[0]
assert.notDeepEqual(old.lines,moved.lines)
assert.equal(r.data.current,2)
assert.ok(r.data.estimated&&!r.data.mechanical&&!r.data.electrical)
assert.ok(r.resistance>old.report.rows[0].resistance)
assert.equal(draft.wires[row.key].mm,330)
radio.position[0]-=.05
assert.equal(run().report.rows[0].stale,false)
const obstacle=newPart('panel')
Object.assign(obstacle.shape,{width:.025,height:.45,length:.02})
parts.push(obstacle)
assert.equal(run().lines.length,0)
assert.equal(run().report.rows[0].resistance,null)
obstacle.position[2]=.05
assert.equal(run().lines.length,1)
parts.pop()
radio.rotation[2]=Math.PI/2
assert.ok(run().report.rows[0].stale)
radio.rotation[2]=0
radio.parent=deck.id
deck.position[1]=.04
assert.equal(run().s.devices.find(d=>d.id==='radio').y,0)
assert.equal(run().s.devices.find(d=>d.id==='pdh').y,-40)
const copy=structuredClone(s)
const choice=copy.options[0]
const part=choice.parts.find(x=>x.id===radio.id)
part.inventoryId='inventory-test'
part.connectors=[{id:'socket',name:'DC',position:[0,0,0],rotation:[0,0,0]}]
delete copy.assets[0].nodePath
const assigned=draft.bindings.filter(b=>b.id!==radio.id)
const test={bindings:assign(copy,assigned,radio.id,'radio'),wires:{},conditions:draft.conditions}
choice.wiring=test
const get=()=>buildHarness(copy,assets,test).report.rows[0]
test.wires[get().key]={...draft.wires[row.key],sig:get().sig}
const snapshot=structuredClone(copy)
const next={...copy.assets[0],id:'replacement',snapshotId:'new'}
const replace=a=>mod.exports.acceptRevision(copy,part.id,'fixture',a)
for(const bad of [{sourceId:'other'},{snapshotId:'v1'},{nodePath:[1]}]){
 assert.throws(()=>replace({...next,...bad}))
 assert.deepEqual(copy,snapshot)
}
const oldBranch=get()
assets.set(next.id,onshapeObject({units:'m',meshes:[{positions:[-.024,-.025,-.02,.024,.025,.02,-.024,.025,0]}]}))
replace(next)
const updated=get()
assert.equal(part.inventoryId,'inventory-test')
assert.equal(part.connectors[0].id,'socket')
assert.equal(test.bindings.length,3)
assert.equal(updated.b.ch,oldBranch.b.ch)
assert.equal(updated.data.current,2)
assert.ok(updated.stale&&updated.data.estimated&&!updated.data.mechanical&&!updated.data.electrical)
assert.ok(updated.resistance>oldBranch.resistance)
assert.ok(updated.drop>oldBranch.drop&&updated.watts>oldBranch.watts)
assert.deepEqual(test.wires,snapshot.options[0].wiring.wires)
assert.throws(()=>replace(next))
console.log('Same-source revision retained assignments, inputs and original survey, recalculated losses, blocked mismatches')
s.assets[0].snapshotId='v2'
assert.equal(run().lines.length,0)
draft.bindings=assign(s,draft.bindings,radio.id,'radio')
assert.equal(run().report.rows[0].resistance,null)
s.assets[0].coverage='partial'
assert.equal(run().lines.length,0)
s.assets[0].coverage='unverified'
assets.clear()
assert.equal(run().lines.length,0)
console.log('Studio / Onshape fixture, parent, routing, electrical recalculation, undo, revision and missing assets passed')
