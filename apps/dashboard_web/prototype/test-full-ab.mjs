import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const require=createRequire(import.meta.url)
const es=createRequire(require.resolve('vite'))('esbuild')
const code=(await es.build({stdin:{contents:`
export {intrusion,suggest} from './src/wiring/cadDetour'
export {initializeMeshes,dims} from './prototype/model'
export {planLab} from './prototype/auto'
export {previewCadHarness} from './src/wiring/previewCadHarness'
export {compatible,projectHarness} from './src/wiring/harnessScene'
export {acceptRevision} from './src/wiring/revision'
export {newScene,newPart,validateScene} from './src/lib/robotStudio'
export {onshapeObject,loadUpload} from './src/lib/robotStudioGeometry'
export {Box3,Vector3} from 'three'
`,resolveDir:process.cwd()},bundle:true,platform:'node',write:false,plugins:[{name:'offline',setup(b){b.onResolve({filter:/\/supabase$/},()=>({path:'offline',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export const supabase={}' }))}}]})).outputFiles[0].text
const mod={exports:{}}
Function('module','exports','require',code)(mod,mod.exports,require)
const {previewCadHarness,initializeMeshes,projectHarness,compatible,planLab,onshapeObject,validateScene}=mod.exports
const [input,robot,pack,output]=process.argv.slice(2)
const read=f=>JSON.parse(fs.readFileSync(f))
const [a,b]=read(input)
assert.equal(a.version,'QA-A')
assert.equal(b.version,'QA-B')
assert.notEqual(a.versionId,b.versionId)
assert.notEqual(a.microversion,b.microversion)
const source='000000000000000000000001'
function asset(v){
 assert.equal(v.geometry.counts.partsExpected,5)
 assert.equal(v.geometry.meshes.length,5)
 assert.equal(v.geometry.counts.partsRendered,5)
 return {id:v.versionId,sourceId:source,snapshotId:v.microversion,name:'G3 Intake',scale:1,kind:'onshape',sourceUrl:'https://cad.onshape.com/documents/'+source+'/v/'+v.versionId+'/e/000000000000000000000002',attribution:'Private QA',coverage:'complete'}
}
const A=asset(a),B=asset(b)
assert.deepEqual(a.geometry.meshes.map(m=>m.id).sort(),b.geometry.meshes.map(m=>m.id).sort())
const geometryA=onshapeObject(a.geometry),geometryB=onshapeObject(b.geometry)
initializeMeshes(JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(pack))))
const scene=read(robot)
const opt=s=>s.options.find(o=>o.id===s.activeOption),get=s=>opt(s).g3Harness
validateScene(scene)
const original=structuredClone(scene)
function probe(position){
 const start=previewCadHarness(scene,A,geometryA,{position,rotation:[0,0,Math.PI/2]})
 const prior={part:get(start).cadPart,asset:A.id}
 const locked=structuredClone(start)
 assert.throws(()=>previewCadHarness(start,{...B,sourceId:'other'},geometryB,null,prior))
 const end=previewCadHarness(start,B,geometryB,null,prior)
 assert.deepEqual(start,locked)
 assert.throws(()=>previewCadHarness(end,B,geometryB,null,prior))
 const run=s=>{
  validateScene(s)
  assert(compatible(opt(s)))
  assert.deepEqual(get(s).ids,get(original).ids)
  assert.deepEqual(opt(s).parts.slice(0,-1),opt(original).parts)
  const {cadZones,...rest}=get(s).state
  assert.deepEqual(rest,get(original).state)
  assert.equal(get(s).cadPart,prior.part)
  return planLab(get(s).state).rows.map(({uid,mm,xyz,tag,layer})=>({uid,mm,xyz:xyz||null,tag,layer}))
 }
 const before=run(start),after=run(end)
 const state=get(end).state
 assert.equal(mod.exports.intrusion(undefined,state.cadZones),null)
 const baseline=structuredClone(state)
 const plan=planLab(state)
 if(position[0]!==0){
  const row=plan.rows.find(r=>r.uid==='can|SFR|EFR')
  const alt=mod.exports.suggest(state,plan,row)
  assert(alt&&alt.row.uid===row.uid&&alt.plan.rows.every(r=>r.xyz))
  assert.equal(mod.exports.intrusion(alt.row,state.cadZones),null)
  assert(mod.exports.intrusion(before.find(r=>r.uid===row.uid),state.cadZones))
  assert.equal(mod.exports.suggest({...state,cadZones:[{x:0,y:0,w:2000,h:2000}]},plan,row),null)
  assert.deepEqual(state,baseline)
 }
 const reopen=JSON.parse(JSON.stringify(end))
 assert.deepEqual(run(reopen),after)
 projectHarness(reopen,get(reopen).state)
 assert.equal(opt(reopen).parts.at(-1).assetId,B.id)
 assert.deepEqual(run(reopen),after)
 assert.deepEqual(before.map(t=>[t.uid,t.tag]),after.map(t=>[t.uid,t.tag]))
 assert.equal(new Set(after.map(t=>t.uid)).size,41)
 console.log(position,before.filter(r=>r.xyz).length,after.filter(r=>r.xyz).length,after.filter((r,i)=>r.mm!==before[i].mm).length,after.filter(r=>!r.xyz).map(r=>r.uid))
 return {before,after,zones:[get(start).state.cadZones[0],get(end).state.cadZones[0]]}
}
const results=[probe([0,.34,-.102]),probe([.673,-.43,-.102])]
assert.deepEqual(results[0].before,results[0].after)
assert(results[0].after.every(r=>r.xyz))
assert.deepEqual(results[1].after.filter(r=>!r.xyz).map(r=>r.uid),['can|SFR|EFR'])
assert(results[1].after.some((r,i)=>r.xyz&&r.mm!==results[1].before[i].mm))
assert.deepEqual(scene,original)
if(output)fs.writeFileSync(output,JSON.stringify(results))
