import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {makePlan} from '../src/wiring/routes.mjs'
const require=createRequire(import.meta.url)
const es=require(require.resolve('esbuild',{paths:[require.resolve('vite')]}))
globalThis.G3MESH=JSON.parse(readFileSync('../../../../../docs/staging/g3-lab.local/models.json'))
Object.assign(globalThis.G3MESH,JSON.parse(readFileSync('../../../../../docs/staging/g3-lab.local/catalog.json')))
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

const {analyze,copper,path3D}=await import('../src/wiring/workshop.mjs')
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
const radioBranch=report=>report.rows.find(row=>row.b.id==='radio'&&row.amps)
const baseline=radioBranch(result)
get('radio').x+=25
const shifted=run(),branch=radioBranch(shifted)
assert.equal(shifted.total,result.total)
assert.ok(branch.data.estimated&&branch.stale&&!branch.data.electrical&&!branch.data.mechanical)
for(const k of ['length','resistance','drop','watts','voltage']){
 assert.ok(Number.isFinite(branch[k]),k)
 assert.notEqual(branch[k],baseline[k],k)
}
get('radio').x-=25
assert.deepEqual(radioBranch(run()).data,baseline.data)
get('DFL').ch=12
assert.ok(run().rows.some(r=>r.stale))
assert.equal(run().total,null)
console.log('Electrical calculations and survey invalidation passed')

const {survey}=await import('../src/wiring/workshop.mjs')
const a={x:0,y:0,z:70,id:'a',key:'test'},b={...a,x:100,id:'b'},sizes={test:[20,20,20]}
const raw='10 0 70\n90 0 70'
assert.ok(survey(raw,{devices:[a,b]},a,b,sizes))
assert.ok(!survey(raw,{devices:[a,b,{...a,id:'c',x:50,panel:true}]},a,b,sizes))
assert.ok(!survey(raw,{devices:[a,b],zones:[{x:50,y:0,w:5,h:5}]},a,b,sizes))
assert.ok(!survey(raw,{devices:[a,b]},b,a,sizes))
console.log('Survey endpoints, keepouts and enclosure checks passed')

const {pulse,sweep,trip}=await import('../src/wiring/screen.mjs')
assert.match(trip('rev',2,61),/גבול העליון/)
assert.match(trip('glow',1.35,2),/ייתכן/)
assert.match(trip('rev',1.8,3),/אין נקודת/)
const hot=pulse({amps:40,awg:10,data:{peak:80},guard:'REV-11-1863',length:1000,count:2,resistance:copper(10,2000,20)},{temp:20,seconds:5})
assert.ok(hot.rise>5&&hot.rise<7&&hot.energy>200)
const row={a,b,length:100,xyz:[[10,0,70],[90,0,70]],data:{mode:'slide',anchor:2,od:4,radius:10,dx:40,dy:0,dz:0}}
const move=sweep(row,{devices:[a,b]},sizes,survey)
assert.equal(move.slack,-20)
assert.equal(move.first,null)
const turn=sweep({...row,data:{...row.data,mode:'turn',cx:0,cy:0,degrees:180}},{devices:[a,b],zones:[{x:5,y:45,w:8,h:8}]},sizes,survey)
assert.ok(turn.first>0&&turn.first<1)
const bent=sweep({...row,xyz:[[10,0,70],[15,0,70],[15,20,70],[90,0,70]],data:{...row.data,anchor:4}},{devices:[a,b]},sizes,survey)
assert.equal(bent.tight,0)
for(const key of ['encoder','imu','led','di','range','bus','beam','limit']){
 const {meshes,powered,wantsCAN}=mod.exports
 assert.ok(meshes[key].attributes.position.count>20)
 const device={id:'new',key,panel:true,x:110,y:0,z:75,angle:0,dio:0}
 if(powered(device))device.ch=9
 if(wantsCAN(device))device.can=25
 const parts=[...devices,device]
 const paths=makePlan(parts,dims)
 const matching=analyze({devices:parts},paths).rows.filter(r=>r.a.id==='new'||r.b.id==='new')
 assert.ok(matching.length>0&&matching.every(r=>r.pair[0]&&r.pair[1]),key)
}
console.log('8 device meshes and endpoint profiles, pulses, bend, slide, intermediate rotation obstacle passed')

const {checks}=mod.exports
const rx={key:'beam',id:'rx',panel:true,dio:0,x:0,y:10,z:65,angle:0}
const tx={...rx,dio:null,x:70,angle:180,emitter:true,id:'rxTX'}
assert.deepEqual(checks({devices:[rx,tx]},rx),[])
assert.ok(checks({devices:[rx,tx,{...tx,id:'block',x:35}]},rx).some(v=>v.includes('חוסם')))
assert.ok(checks({devices:[rx,{...tx,y:20}]},rx).some(v=>v.includes('יישור')))
assert.equal(analyze({...state,devices:[...devices,{key:'imu',id:'missing'}]},makePlan(devices,dims)).total,null)
console.log('Beam alignment, occlusion and missing loads passed')

const {mainWindow,cycle}=await import('../src/wiring/duty.mjs')
const {validatePins}=await import('../src/wiring/terminals.mjs')
assert.deepEqual(mainWindow(240),[9,40])
assert.deepEqual(mainWindow(270),[6,40])
assert.equal(mainWindow(121),undefined)
assert.equal(mainWindow(721),undefined)
assert.match(trip('main',2,20),/ייתכן/)
const Cu={key:'test',awg:10,count:2,amps:40,length:1000,resistance:copper(10,2000,20),errors:[],data:{current:10,peak:80,gauge:10,bundle:'B',insulation:105}}
const duty={temp:20,repeats:1,seconds:5,between:0}
assert.ok(Math.abs(cycle([Cu],duty)[0].max-20-hot.rise)<1e-6)
const other={...Cu,data:{...Cu.data,peak:20}}
const group=cycle([Cu,other],{...duty,repeats:2,between:2})[0]
assert.ok(group.max>20+hot.rise&&group.max<group.worst)
assert.equal(cycle([Cu],{...duty,repeats:0}).length,0)
assert.ok(validatePins({pins:[1,2],data:{pins:[['a','c'],['A','d']],pinReview:true}}).length)
for(const mode of ['turnX','turnY']){
 const result=sweep({...row,data:{...row.data,mode,cx:0,cy:10,cz:100,degrees:45}},{devices:[a,b]},sizes,survey)
 assert.ok(result.frames.length>1)
}
const collision=sweep(row,{devices:[a,b,{...b,x:130,id:'fixture',panel:true}]},sizes,survey)
assert.equal(collision.body.id,'fixture')
console.log('BIF band, pulse train, thermal grouping, duplicate pins, X/Y rotation, moving enclosure passed')
