import {createRequire} from 'node:module'
const require=createRequire(import.meta.url),es=createRequire(require.resolve('vite'))('esbuild')
const {outputFiles}=await es.build({bundle:true,platform:'node',write:false,stdin:{resolveDir:process.cwd(),contents:`
import {supports,cadCheck} from './prototype/supports'
import {onshapeObject} from './src/lib/robotStudioGeometry'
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
import {housing} from './prototype/housings'
import {audit,capacity} from './prototype/connectorFit'
import {sweep} from './src/wiring/screen.mjs'
assert.deepEqual(housing(4,true).pins,[[0,0,0],[3,0,0],[0,3,0],[3,3,0]])
assert.equal(housing(4).pins[3][0],7.62)
assert.equal(capacity([[0,0,0],[0,0,50]],40,40),0)
assert(Math.abs(capacity([[0,0,0],[0,0,60],[70,0,60],[70,0,0]],40,40)-20)<1e-6)
assert(Math.abs(capacity([[0,0,0],[0,0,60],[20,0,60],[20,0,0]],0,0)-10)<1e-6)
const a={id:'radio',key:'vh2',angle:90,x:0,y:0,z:0}, b={id:'cam',key:'ll4',x:0,y:100,z:0}
const fixture={a:a.id,b:b.id,radius:3,layer:'lan',tag:'ROBOT',uid:'sample',ends:[{id:a.id,world:[0,0,0],key:'first'},{id:b.id,world:[0,100,0]}],xyz:[[0,0,0],[0,60,0],[0,100,50],[0,100,0]],notes:[]}
const mock={radio:a,cam:b,other:{id:'other',label:'test',key:'imu',x:0,y:55,z:0,panel:true}}
const dims={vh2:[2,2,2],ll4:[2,2,2],imu:[2,2,2]}
audit([fixture],{},mock,dims)
assert(fixture.fit.problems.some(n=>n.includes('שליפה')&&n.includes('test')))
assert(Math.abs(fixture.fit.ends[0].axis[1]-1)<1e-8)
mock.other.y=20
audit([fixture],{},mock,dims)
assert(fixture.fit.problems.some(n=>n.includes('חפיפה')&&n.includes('test')))
Object.assign(mock.other,{x:25,y:100,z:24})
const motion=sweep({...fixture,a,b,length:300,data:{anchor:3,mode:'slide',dx:50,dy:0,dz:0,radius:10,od:6}}, {devices:Object.values(mock)},dims,()=>true)
assert(motion.connector>0&&motion.connector<1)
audit([fixture],{ports:{first:{source:'survey'}}},mock,dims)
assert.equal(fixture.fit.ends[0].rigid,0)
import {meshes} from './prototype/model'
import {Box3,Triangle,Vector3} from 'three'
function hits(route){
 const mesh=meshes.module,t=new Triangle(),v=new Vector3(),b=new Box3(),q=new Vector3(),arr=mesh.attributes.position
 const hits=[]
 for(let a=0;a<4;a++){
 const p=route.xyz.map(x=>new Vector3(...x).multiplyScalar(.001).applyAxisAngle(new Vector3(0,0,1),a*Math.PI/2))
 const box=new Box3().setFromPoints(p).expandByScalar(.005)
 if(!box.intersectsBox(mesh.boundingBox))continue
 const pts=p.slice(1).flatMap((x,i)=>{const n=Math.ceil(p[i].distanceTo(x)*1000);return Array.from({length:n},(_,j)=>x.clone().lerp(p[i],j/n))}).filter(x=>mesh.boundingBox.distanceToPoint(x)<.005)
 if(!pts.length)continue
 let low=.004
 for(let j=0;j<mesh.index.count;j+=3){
 t.setFromAttributeAndIndices(arr,...mesh.index.array.subarray(j,j+3))
 b.setFromPoints([t.a,t.b,t.c])
 if(!box.intersectsBox(b))continue
 for(const pt of pts)if(b.distanceToPoint(pt)<low&&t.closestPointToPoint(pt,v).distanceTo(pt)<low){low=v.distanceTo(pt);q.copy(pt)}
 }
 if(low<.004)hits.push([route.tag,a,q.toArray().map(v=>Math.round(v*1000)),low])
 }
 return hits
}
assert(hits({tag:'control',xyz:[[270,-300,0],[270,-300,200],[180,-200,80]]}).length>0)
const original=start(),before=JSON.stringify(original)
for(const cpu of ['rio','systemcore'])for(const radio of ['vh','vh2']){
 const state=changeControl(changeControl(original,'rio',cpu),'radio',radio)
 const {rows,by,faults,pairs}=planLab(state)
 console.log(cpu,radio,rows.length,rows.filter(r=>r.xyz).length,JSON.stringify(faults).slice(0,280),pairs.length,pairs.filter(p=>!p.node&&p.clearance<1).map(p=>[p.a,p.b,p.clearance.toFixed(1)]).slice(0,10))
 if(cpu==='systemcore'&&radio==='vh2')for(const r of rows.filter(r=>r.fit.problems.length))console.log(r.tag,r.fit.max,r.fit.problems.slice(0,2))
 const count=rows.flatMap(r=>r.fit.ends).filter(Boolean).length
 console.log('envelopes',count,'rows with warnings',rows.filter(r=>r.fit.problems.length).length)
 assert.equal(count,cpu==='systemcore'?9:6)
 assert.equal(rows.flatMap(r=>r.fit.registry).length,82)
 assert.equal(rows.flatMap(r=>r.fit.problems).length,0)
 assert.equal(rows.filter(r=>r.formed).length,cpu==='systemcore'?6:3)
 for(const r of rows.filter(r=>r.formed)){
  assert.deepEqual(hits(r),[])
  assert(r.fit.max>=r.formed.radius)
  assert(!r.notes.some(n=>n.includes('מרווח מול')))
  assert(r.xyz.flat().every(Number.isFinite))
 }
 const kit=supports(state,rows)
 assert.deepEqual(kit.issues,[])
 const opening=kit.items[0].g.children.at(-1).geometry.parameters.shapes.holes[0]
 assert.equal(opening.curves.filter(c=>c.isEllipseCurve).length,2)
 assert(opening.getPoints(64).some(v=>Math.hypot(v.x,v.y)>14))
 assert.equal(kit.items.length,3)
 assert.equal(kit.items.flatMap(i=>i.feet).length,8)
 assert.equal(cadCheck(rows,kit.items,null,null),null)
 if(process.env.G3_AB_FILE){
  const snapshots=JSON.parse(require('node:fs').readFileSync(process.env.G3_AB_FILE,'utf8'))
  assert.deepEqual(snapshots.map(a=>a.version),['QA-A','QA-B'])
  for(const a of snapshots){
   assert.equal(a.geometry.meshes.length,5)
   const object=onshapeObject(a.geometry)
   const run=position=>cadCheck(rows,kit.items,{position,rotation:[0,0,Math.PI/2]},object)
   const front=run([0,.34,-.102]),blocked=run([.673,-.43,-.102])
   console.log(a.version,front,blocked)
   assert.equal(front.count,2344)
   assert.equal(front.missing,0)
   assert.deepEqual(front.hits,[])
   if(cpu==='systemcore'&&radio==='vh2'&&a.version==='QA-B')assert(blocked.hits.includes('CAN 11'))
  }
 }
 const axes=rows.flatMap(r=>r.fit.axes.filter(Boolean).flat())
 assert(axes.flat().every(Number.isFinite))
 assert.equal(new Set(axes.map(p=>p.join(','))).size,34)
 assert.equal(rows.find(r=>r.tag==='RSL').fit.axes[1].length,2)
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
