import {createRequire} from 'node:module'
const require=createRequire(import.meta.url),es=createRequire(require.resolve('vite'))('esbuild')
const {outputFiles}=await es.build({bundle:true,platform:'node',write:false,stdin:{resolveDir:process.cwd(),contents:`
import {contacts,radioPorts,sides} from './prototype/review/contacts'
import {families,marks} from './prototype/review/families'
import {explain} from './prototype/review/ports'
import {names} from './prototype/model'
import {start,changeControl,planLab} from './prototype/auto'
import {initializeMeshes,sizes,renderData} from './prototype/model'
import {spec} from './src/wiring/workshop.mjs'
import assert from 'node:assert/strict'
const pack={...require('../../../g3-lab.local/models.json'),...require('../../../g3-lab.local/catalog.json'),...require('./src/lib/control2027.json')}
initializeMeshes(pack)
assert.equal(Object.keys(names).length,22)
for(const key of Object.keys(names)){
 if(['rio','ll4','k8out','pdh'].includes(key))continue
 const f=families[key]
 assert(f&&f[3].includes('|'),key)
 assert(f[1].length||marks[key],key)
 for(const port of f[1])assert(explain(port,x=>x.split('|')[0])&&explain(port,x=>x.split('|')[1]),port)
}
assert.equal(contacts('rio','MXP').pins.length,34)
assert.deepEqual(contacts('rio','MXP').pins.slice(-4),['DIO10 / PWM2','DIO14 / I²C.SCL','+3.3V','DIO15 / I²C.SDA'])
assert.equal(contacts('systemcore','S0').pins[0],'CAN H')
assert.equal(contacts('systemcore','PWR/BRIDGE').pins[0],'CAN L · S0')
assert.deepEqual(contacts('systemcore','I²C 1').pins,['GND','3.3 V','SDA','SCL'])
assert(!radioPorts.DS.role)
for(const [i,side] of sides.entries())for(let j=0;j<side.length;j++){
 const [x,y]=radioPorts[side[j]].xyz
 assert(i?x<0:x>0)
 if(j)assert(i?y<radioPorts[side[j-1]].xyz[1]:y>radioPorts[side[j-1]].xyz[1])
}
const original=start(),before=JSON.stringify(original)
for(const cpu of ['rio','systemcore'])for(const radio of ['vh','vh2']){
 const state=changeControl(changeControl(original,'rio',cpu),'radio',radio)
 const {rows,by,faults,pairs}=planLab(state)
 console.log(cpu,radio,rows.length,rows.filter(r=>r.xyz).length,JSON.stringify(faults).slice(0,280),pairs.length,pairs.filter(p=>!p.node&&p.clearance<1).map(p=>[p.a,p.b,p.clearance.toFixed(1)]).slice(0,10))
 assert.equal(rows.length,41);assert.equal(pairs.length,820);assert(!pairs.some(p=>!p.node&&p.clearance<1))
 for(const r of rows)assert(r.xyz?.length>1,r.uid)
 const {assets}=renderData(state,'',true,rows,'all')
 for(const row of rows.filter(r=>r.type==='signal')){
 const mesh=assets.get(row.uid).children[0]
 assert(mesh.geometry.userData.cable&&mesh.geometry.attributes.position.array.every(Number.isFinite))
 if(row.layer==='lan')assert.equal(mesh.name,'Ethernet · RJ45')
 }
 const links=rows.filter(r=>['rio','radio'].includes(r.a)||['rio','radio'].includes(r.b))
 for(const r of links){
 const data=spec(r,by[r.a],by[r.b])
 assert(data.pair?.every(Boolean),r.uid)
 if(cpu==='systemcore')assert(!JSON.stringify(data).includes('roboRIO'),r.uid)
 }
 assert.equal(rows.filter(r=>r.layer==='lan').length,3)
 if(radio==='vh2')assert.deepEqual(rows.filter(r=>r.layer==='lan').map(r=>r.tag).sort(),['AUX1','AUX2','ROBOT'])
 const shifted={...state,devices:state.devices.map(d=>d.id==='rio'?{...d,y:d.y-10}:d)}
 const updated=planLab(shifted)
 assert.notDeepEqual(updated.rows.find(r=>r.a==='rio'&&r.b==='radio').xyz,rows.find(r=>r.a==='rio'&&r.b==='radio').xyz)
 assert.equal(JSON.stringify(original),before)
}
`}})
new Function('require',outputFiles[0].text)(createRequire(process.cwd()+'/test.cjs'))
