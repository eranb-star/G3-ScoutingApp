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
assert.equal(a.rows.length,40)
assert.deepEqual(a.faults,[])
const b=insert(initial,'k8out')
assert.equal(planLab(b).rows.length,42)
const c=insert(b,'ll4')
assert.equal(planLab(c).rows.length,44)
assert.equal(planLab(c).rows.filter(r=>!r.points).length,1)
const swapped=planLab({...c,devices:c.devices.filter(d=>d.id!=='front')})
assert.equal(swapped.rows.find(r=>r.tag==='AUX1').b,c.devices.at(-1).id)
assert.equal(swapped.rows.find(r=>r.tag==='AUX2').b,'back')
assert.equal(planLab(initial).rows.length,40)
for(const state of [initial,b,c,insert(c,'range')]){
 const rows=planLab(state).rows
 assert.equal(new Set(rows.map(r=>r.uid)).size,rows.length)
 for(const prop of ['ch','can']){
 const ids=state.devices.map(d=>d[prop]).filter(n=>n!=null)
 assert.equal(ids.length,new Set(ids).size)
 }
}
console.log('Auto wiring passed')
