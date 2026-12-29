import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Vector3,Line3} from 'three'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const es=require(require.resolve('esbuild',{paths:[require.resolve('vite')]}))
const dir='../../../g3-lab.local/'
const read=f=>JSON.parse(readFileSync(f,'utf8'))
globalThis.G3MESH={...read(dir+'models.json'),...read(dir+'catalog.json')}
const mod={exports:{}}
const code=es.buildSync({entryPoints:['prototype/auto.js'],bundle:true,platform:'node',write:false}).outputFiles[0].text
Function('module','exports','require',code)(mod,mod.exports,require)
const {planLab,start}=mod.exports
const original=read('prototype/reference-runs.json')
const {rows,pairs,faults,by}=planLab(start())
assert.deepEqual(faults,[])
assert.equal(rows.length,41)
assert.equal(pairs.length,820)
assert.equal(rows.filter(r=>r.notes.some(n=>n.startsWith('בדיקת מרווח'))).length,0)
function legs(r,end){
 const pts=r.xyz.map(p=>new Vector3(...p))
 if(end){
  if(end==='last')pts.reverse()
  let left=12
  while(pts.length>1){
   const l=pts[0].distanceTo(pts[1])
   if(l>left){pts[0].lerp(pts[1],left/l);break}
   pts.shift();left-=l
  }
 }
 return pts.slice(1).map((p,i)=>new Line3(pts[i],p))
}
// Independent numerical oracle: minimize squared point-to-segment distance
// on the closed unit interval. The function is convex even for parallel lines.
function distance(x,y,xe,ye){
 const first=legs(x,xe),second=legs(y,ye),a=new Vector3(),b=new Vector3()
 let best=Infinity
 for(const line of first)for(const l of second){
  const f=t=>{line.at(t,a);return l.closestPointToPoint(a,true,b).distanceToSquared(a)}
  let lo=0,hi=1
  for(let n=0;n<45;n++){
   const step=(hi-lo)/3
   if(f(lo+step)<f(hi-step))hi-=step
   else lo+=step
  }
  best=Math.min(best,f(0),f(1),f((hi+lo)/2))
 }
 return Math.sqrt(best)-x.radius-y.radius
}
const display={exports:{}}
Function('module','exports','require',es.buildSync({entryPoints:['prototype/finish.js'],bundle:true,external:['three'],platform:'node',write:false}).outputFiles[0].text)(display,display.exports,require)
for(const r of rows.filter(r=>['can','power'].includes(r.type))){
 const lines=legs(r),can=r.type==='can'
 const strands=display.exports.wirePair(r.xyz.map(p=>new Vector3(...p).multiplyScalar(.001)),r.radius/1000,can)
 assert.deepEqual(strands.map(m=>m.material.color.getHex()),can?[0xffd200,0x008a39]:[0xd81216,0x151519])
 const v=new Vector3(),q=new Vector3()
 for(const m of strands){
  const pos=m.geometry.getAttribute('position')
  for(let i=0;i<pos.count;i++){
   v.fromBufferAttribute(pos,i).multiplyScalar(1000)
   assert(lines.some(l=>l.closestPointToPoint(v,true,q).distanceTo(v)<=r.radius),r.uid)
  }
 }
}
const records=[]
for(const p of pairs){
 const [x,y]=[p.a,p.b].map(k=>rows.find(r=>r.uid===k))
 const [u,v]=[p.a,p.b].map(k=>original.find(r=>r.uid===k))
 const was=u.nearby.includes(v.uid)
 const old=distance(u,v),now=distance(x,y)
 assert.equal(was,old<0,p.a+' '+p.b)
 assert(Math.abs(now-p.clearance)<.0001)
 const outside=p.shared?distance(x,y,x.b===y.a?'last':'first',x.b===y.a?'first':'last'):now
 assert(Math.abs(outside-p.free)<.0001)
 assert(outside>=1,`${p.a} ${p.b} ${outside}`)
 assert.equal(now<0,p.shared)
 records.push([p.a,p.b,was?'yes':'no',old.toFixed(3),now.toFixed(3),outside.toFixed(3),p.shared?'CAN junction review required':was?'separated':'clear'])
}
assert.equal(records.filter(r=>r[2]==='yes').length,81)
assert.equal(records.filter(r=>r[6]==='separated').length,73)
assert.equal(records.filter(r=>r[6].startsWith('CAN')).length,8)
const tight=read('prototype/reference-tight.json')
assert.equal(tight.length,15)
const fixed=tight.map(([a,b,old])=>{
 const r=records.find(([x,y])=>x===a&&y===b||x===b&&y===a)
 assert(old<1&&Number(r[5])>=1)
 return [a,b,old,r[5],r[6]]
})
const can=rows.filter(r=>r.type==='can')
assert.equal(can.length,14)
assert.equal(can[0].a,'rio')
assert.equal(can.at(-1).b,'pdh')
assert.equal(new Set(can.map(r=>by[r.b].can)).size,14)
assert.equal(new Set(['rio',...can.map(r=>r.b)]).size,15)
for(const r of can)assert.deepEqual(r.pins,[['CAN H','CAN H'],['CAN L','CAN L']])
const checks=can.slice(1).map((next,i)=>{
 const r=can[i]
 assert.equal(r.b,next.a)
 const p=pairs.find(p=>p.node===r.b)
 assert.deepEqual([p.a,p.b].sort(),[r.uid,next.uid].sort())
 assert.equal(p.shared,by[r.b].key==='k8out')
 const a=legs(r,'last')[0].start.sub(new Vector3(...r.xyz.at(-1)))
 const b=legs(next,'first')[0].start.sub(new Vector3(...next.xyz[0]))
 assert(Math.abs(a.angleTo(b)*180/Math.PI-p.angle)<1e-5)
 assert(p.free>=1)
 return [r.b,by[r.b].key,by[r.b].can,r.uid,next.uid,'H-H / L-L',p.angle.toFixed(2),p.free.toFixed(3),p.shared?'shared - inspect first 12mm per lead':'assumed separate leads - verify exits']
})
assert.equal(checks.filter(r=>r[1]==='encoder').length,4)
assert.equal(checks.filter(r=>r[1]==='imu').length,1)
for(const [file,title,list] of [
 ['audit-15','run A,run B,7eca98b free mm,current free mm,model only',fixed],
 ['CAN-13','device,type,id,incoming,outgoing,logical continuity,angle at 12mm deg,free mm,model only',checks]
])writeFileSync(dir+'G3-'+file+'.csv',[title,...list.map(r=>r.join(','))].join('\r\n'))
const electrical=rows.filter(r=>r.type==='power')
assert(electrical.find(r=>r.tag==='CH 0').ends[0].local[0]>electrical.find(r=>r.tag==='CH 9').ends[0].local[0])
assert.equal(rows.find(r=>r.tag==='AUX2').ends[0].local[0],56.4)
assert.equal(rows.find(r=>r.a==='bat'&&r.type==='feed').ends[0].local[0],67)
const heading='run A,run B,flagged in db3695f,original gap mm,full gap mm,gap excluding 12mm CAN joints mm,model only'
for(const [file,data] of [['81',records.filter(r=>r[2]==='yes')],['820',records]])writeFileSync(dir+'G3-audit-'+file+'.csv',[heading,...data.map(r=>r.join(','))].join('\r\n'))
console.log('Independent capsule check passed for 820 pairs. 73 separated and 8 explicit CAN joints.')
