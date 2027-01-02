import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const require=createRequire(import.meta.url)
const es=require(require.resolve('esbuild',{paths:[require.resolve('vite')]}))
globalThis.G3MESH=JSON.parse(readFileSync('../../../../../docs/staging/g3-lab.local/models.json'))
Object.assign(globalThis.G3MESH,JSON.parse(readFileSync('../../../../../docs/staging/g3-lab.local/catalog.json')))
const code=es.buildSync({entryPoints:['prototype/auto.js'],bundle:true,platform:'node',write:false}).outputFiles[0].text
const mod={exports:{}}
Function('module','exports','require',code)(mod,mod.exports,require)
const {planLab,start,insert}=mod.exports
const initial=start()
const a=planLab(initial)
for(const [id,ch] of [['rio',20],['radio',21],['vrm',22]]){
 const p=a.rows.find(r=>r.type==='power'&&r.b===id).protection
 assert.equal(p.channel,ch)
 assert.equal(p.amps,10)
 assert.match(p.guard,/ATM\/APM/)
}
assert.match(a.rows.find(r=>r.b==='EFR'&&r.type==='power').protection.guard,/ATC\/ATO/)
assert.equal(a.rows.length,41)
assert.deepEqual(a.faults,[])
const b=insert(initial,'k8out')
assert.equal(planLab(b).rows.length,43)
const c=insert(b,'ll4')
assert.equal(planLab(c).rows.length,45)
assert.equal(planLab(c).rows.filter(r=>!r.points).length,1)
const swapped=planLab({...c,devices:c.devices.filter(d=>d.id!=='front')})
assert.equal(swapped.rows.find(r=>r.tag==='AUX1').b,c.devices.at(-1).id)
assert.equal(swapped.rows.find(r=>r.tag==='AUX2').b,'back')
assert.equal(planLab(initial).rows.length,41)
for(const state of [initial,b,c,insert(c,'range')]){
 const rows=planLab(state).rows
 assert.equal(new Set(rows.map(r=>r.uid)).size,rows.length)
 for(const prop of ['ch','can']){
 const ids=state.devices.map(d=>d[prop]).filter(n=>n!=null)
 assert.equal(ids.length,new Set(ids).size)
 }
}
console.log('Auto wiring passed')

const sample=a.rows.find(r=>r.tag==='AUX2')
const key=sample.ends[1].key
const placed={...initial,ports:{[key]:{local:[11,14,0],source:'מדידה',ref:'fixture'}}}
const get=s=>planLab(s).rows.find(r=>r.uid===sample.uid)
const n=get(placed)
assert.deepEqual(n.xyz.at(-1),[-46,-328,122])
const survey={...placed,paths:{[n.uid]:{measured:510,signature:n.signature}}}
assert.equal(get(survey).stale,false)
const moved={...survey,devices:survey.devices.map(d=>d.id==='back'?{...d,x:d.x+10,angle:90}:d)}
assert.deepEqual(get(moved).xyz.at(-1),[-39,-303,122])
assert.equal(get(moved).stale,true)
for(const r of a.rows){
 assert.deepEqual(r.xyz[0],r.ends[0].world)
 assert.deepEqual(r.xyz.at(-1),r.ends[1].world)
 assert(Number.isFinite(r.mm)&&r.mm>0)
 for(const id of r.nearby||[])assert(a.rows.find(o=>o.uid===id).nearby.includes(r.uid))
}
assert.equal(a.rows.filter(r=>r.a==='bat').length,2)
const full=insert(c,'ll4')
const missing=planLab(full).rows.find(r=>r.layer==='lan'&&!r.points)
assert(!planLab({...full,paths:{[missing.uid]:{via:[[15,15,100]]}}}).rows.find(r=>r.uid===missing.uid).xyz)
console.log('Local coordinates, rotation, stale measurement, symmetric proximity and unavailable port passed')
const shared=structuredClone(initial)
const enc=shared.devices.find(d=>d.id==='EFL')
delete enc.ch
enc.encoderTap='EFR'
const split=planLab(shared)
const leg=(report,id)=>report.rows.find(r=>r.type==='power'&&r.b===id)
assert.equal(split.rows.length,41)
assert.deepEqual(leg(split,'EFL').xyz[0],leg(split,'EFR').xyz[1])
assert.equal(leg(split,'EFL').ends[0].key,'split:EFR')
const shift=structuredClone(shared)
shift.devices.find(d=>d.id==='pdh').x+=5
const shifted=planLab(shift)
assert.deepEqual(leg(shifted,'EFL').xyz[0],leg(shifted,'EFR').xyz[1])
assert.notDeepEqual(leg(shifted,'EFL').xyz[0],leg(split,'EFL').xyz[0])
for(const id of ['missing','DFR','EFL']){
 enc.encoderTap=id
 const invalid=planLab(shared)
 assert(!leg(invalid,'EFL').xyz)
 assert(invalid.faults.some(f=>f.id==='EFL'))
}
