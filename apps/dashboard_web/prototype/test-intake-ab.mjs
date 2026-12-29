import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const require=createRequire(import.meta.url)
const es=createRequire(require.resolve('vite'))('esbuild')
const code=es.buildSync({stdin:{contents:`
export * from './src/wiring/assembly.mjs'
export {acceptRevision} from './src/wiring/revision'
export {newScene,newPart,validateScene} from './src/lib/robotStudio'
export {onshapeObject,loadUpload} from './src/lib/robotStudioGeometry'
export {Box3,Vector3} from 'three'
`,resolveDir:process.cwd()},bundle:true,platform:'node',write:false}).outputFiles[0].text
const mod={exports:{}}
Function('module','exports','require',code)(mod,mod.exports,require)
const {assign,buildHarness,newScene,newPart,onshapeObject,loadUpload,Box3,Vector3,acceptRevision,validateScene}=mod.exports
const [a,b,source,output]=process.argv.slice(2)
const scene=newScene('QA AB'),o=scene.options[0],assets=new Map()
const w=o.wiring={bindings:[],wires:{},conditions:{temp:25,volts:12,contact:0}}
async function read(file){
 const bytes=fs.readFileSync(file),id=createHash('sha256').update(bytes).digest('hex')
 const raw=await loadUpload(Uint8Array.from(bytes).buffer,'glb',1)
 raw.rotation.set(0,0,0) // exported in Z-up
 raw.updateMatrixWorld(true)
 const meshes=[]
 raw.traverse(n=>{
  if(!n.isMesh)return
  const g=n.geometry.index?n.geometry.toNonIndexed():n.geometry.clone()
  g.applyMatrix4(n.matrixWorld)
  meshes.push({name:n.name,positions:Array.from(g.attributes.position.array)})
 })
 const obj=onshapeObject({units:'m',meshes})
 const bounds=new Box3().setFromObject(obj)
 console.log(meshes.length,bounds.min.toArray(),bounds.max.toArray())
 assets.set(id,obj)
 return {id,sourceId:source,snapshotId:id,kind:'onshape',scale:1,name:'QA Intake',sourceUrl:source,attribution:'QA local GLB',coverage:'unverified'}
}
const A=await read(a),B=await read(b)
function add(role,x,y,width,height,t,z){
 const p=newPart('panel')
 p.name=role
 Object.assign(p.shape,{width,height,length:t})
 p.position=[x,y,z]
 if(role==='block'){
  p.shape=null;p.assetId=A.id;scene.assets.push(A)
  p.inventoryId='QA-Intake'
  p.connectors=[{id:'qa',name:'QA reference',position:[0,0,0],rotation:[0,0,0]}]
 }
 o.parts.push(p)
 w.bindings=assign(scene,w.bindings,p.id,role)
 return p
}
add('deck',0,0,.6,.6,.004,-.002)
add('pdh',-.265,0,.038,.09,.04,.02)
add('rio',.265,0,.038,.08,.04,.02)
add('radio',.16,.255,.08,.05,.04,.02)
const part=add('block',-.20,-.22,0,0,0,-.16)
const run=()=>buildHarness(scene,assets,w)
validateScene(scene)
const h=run()
console.log(h.problems,h.report?.rows.map(r=>[r.key,r.mm,r.data.mm]))
for(const r of h.report.rows)w.wires[r.key]={sig:r.sig,mm:r.data.mm,slack:15,current:2,mechanical:true,electrical:true,...(r.awg?{gauge:r.awg}:{})}
const before=run(),saved=structuredClone(scene)
const accept=next=>acceptRevision(scene,part.id,A.id,next)
assert.throws(()=>accept({...B,sourceId:'wrong'}))
assert.throws(()=>accept(A))
assert.deepEqual(scene,saved)
accept(B)
validateScene(scene)
const after=run()
console.log(after.problems,after.report?.rows.map(r=>[r.key,r.mm,r.data.mm,r.stale,r.drop]))
assert.throws(()=>accept(B))
assert.equal(part.attachment,'unresolved')
assert.deepEqual(w.wires,saved.options[0].wiring.wires)
const links=scene=>scene.options[0].wiring.bindings.map(({identity,reviewedSources,...v})=>v)
assert.deepEqual(links(scene),links(saved))
assert.deepEqual(part.connectors,saved.options[0].parts.at(-1).connectors)
assert.equal(part.inventoryId,'QA-Intake')
assert.equal(part.assetId,B.id)
assert.equal(w.bindings.at(-1).reviewedSources[0],saved.options[0].wiring.bindings.at(-1).identity)
const reload=JSON.parse(JSON.stringify(scene))
validateScene(reload)
const again=buildHarness(reload,new Map([[B.id,assets.get(B.id)]]),reload.options[0].wiring)
assert.deepEqual(again.lines,after.lines)
assert.deepEqual(again.report.rows,after.report.rows)
assert.equal(after.lines.length,4)
const snapshot=h=>({zone:h.s.zones[0],devices:h.s.devices.map(({id,x,y,bounds})=>({id,x,y,bounds})),routes:h.report.rows.map(r=>({key:r.key,points:r.points,mm:r.mm,drop:r.drop,watts:r.watts,stale:r.stale}))})
for(const r of after.report.rows){
 const old=before.report.rows.find(x=>x.key===r.key)
 const changed=['power-pdh-rio','can-rio-pdh'].includes(r.key)
 assert.equal(r.mm-old.mm,changed?80:0)
 assert.equal(r.stale,changed)
 if(changed)assert(r.data.estimated&&!r.data.mechanical&&!r.data.electrical)
 else assert.deepEqual(r.points,old.points)
 if(r.key==='power-pdh-rio')assert(r.drop>old.drop&&r.watts>old.watts&&r.resistance>old.resistance)
}
if(output)fs.writeFileSync(output,JSON.stringify([before,after].map(snapshot)))
console.log('PASS',links(scene).length,'bindings, stale survey flags, electrical recalculation and reload')
