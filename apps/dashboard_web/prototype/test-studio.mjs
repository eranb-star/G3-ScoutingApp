import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const require=createRequire(import.meta.url)
const es=createRequire(require.resolve('vite'))('esbuild')
const code=es.buildSync({stdin:{contents:`
export * from './src/wiring/assembly.mjs'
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
