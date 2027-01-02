import {describe} from './endpoints'
import {Box3, Vector3, Triangle} from 'three'
import {intersects} from './harness'

import {patch,housing,terminals} from './housings'
const vec=p=>new Vector3(...p)
export function plug(row,e,d,atExit){
 const lan=row.layer==='lan'
 const spec=lan&&row.tag!=='Ethernet'?patch:d.key!=='systemcore'?null:
 row.type==='power'?housing(4,true):row.type==='can'||row.tag==='RSL'?housing(2):/^DIO [0-5]$/.test(row.tag)?housing(3):null
 if(!spec)return null
 const yaw=(d.angle||0)*Math.PI/180
 const vertical=vec([0,0,1])
 const axis=vec(lan&&d.id==='radio'?[row.tag==='AUX1'?-1:1,0,0]:lan&&d.key==='rio'?[0,1,0]:[0,0,1]).applyAxisAngle(vertical,yaw)
 const across=axis.z?vec([1,0,0]).applyAxisAngle(vertical,yaw):vertical.clone().cross(axis)
 const up=axis.clone().cross(across)
 const origin=vec(e.world),[w,h,length]=spec.size
 if(atExit)origin.addScaledVector(axis,-length)
 const corners=[]
 for(const i of [-1,1])for(const j of [-1,1])for(const k of [0,1])
  corners.push(origin.clone().addScaledVector(across,i*w/2).addScaledVector(up,j*h/2).addScaledVector(axis,k*length))
 const box=new Box3().setFromPoints(corners)
 const service=box.clone().union(box.clone().translate(axis.clone().multiplyScalar(length)))
 return {...spec,atExit,rigid:atExit?0:length,id:d.id,axis:axis.toArray(),across:across.toArray(),up:up.toArray(),corners:corners.map(v=>v.toArray()),box,service}
}

export function capacity(points,start,end){
 const legs=points.slice(1).map((p,i)=>vec(p).sub(vec(points[i])))
 let max=Infinity,previous=0
 for(let i=0;i<legs.length;i++){
  const leg=legs[i],next=legs[i+1]
  const free=leg.length()-(i===0?start:0)-(next?0:end)
  if(!leg.length()||free<0)return 0
  const take=next?Math.tan(leg.angleTo(next)/2):0
  if(take+previous>1e-9)max=Math.min(max,free/(take+previous))
  previous=take
 }
 return legs.length?max:0
}

// Broad phase only. No mutations of routes, calibration or persisted designs.
function hitsModule(world,d,mesh){
 if(!mesh?.index)return false
 const z=new Vector3(0,0,1),local=new Box3()
 for(const x of [world.min.x,world.max.x])for(const y of [world.min.y,world.max.y])for(const h of [world.min.z,world.max.z]){
  local.expandByPoint(vec([x-d.x,y-d.y,h-d.z]).multiplyScalar(.001).applyAxisAngle(z,-d.angle*Math.PI/180))
 }
 if(!mesh.boundingBox.intersectsBox(local))return false
 const tri=new Triangle(),idx=mesh.index.array
 for(let i=0;i<idx.length;i+=3){
  tri.setFromAttributeAndIndices(mesh.attributes.position,idx[i],idx[i+1],idx[i+2])
  if(local.intersectsTriangle(tri))return true
 }
 return false
}
export function audit(rows,s,by,sizes,moduleMesh){
 const bodies=Object.values(by).filter(d=>d.key!=='frame'&&d.key!=='module'&&sizes[d.key]).map(d=>{
  const [x,y,z]=d.bounds||(d.mated?[36.6,81.3,16]:sizes[d.key])
  const a=d.bounds?0:(d.angle||0)*Math.PI/180,c=Math.abs(Math.cos(a)),t=Math.abs(Math.sin(a))
  return {id:d.id,label:d.label,box:new Box3().setFromCenterAndSize(vec([d.x,d.y,d.z]),vec([x*c+y*t,x*t+y*c,z]))}
 })
 const parts=[]
 for(const r of rows){
  const ends=r.ends.map(e=>plug(r,e,by[e.id],!!s.ports?.[e.key]&&!s.ports[e.key].estimated))
  const problems=new Set(),profile=s.paths?.[r.uid]
  const bend=Number(profile?.bend)||(r.layer==='lan'?patch.bend:null)
  const max=r.xyz?capacity(r.formed?.guide||r.xyz,...ends.map(p=>p?.rigid||0)):null
  if(max===0)problems.add('אין אורך ישר מספיק לגוף התקע או שקיים מקטע באורך אפס')
  else if(max!=null&&bend&&max+1e-6<bend)problems.add('אין מקום לרדיוס הכיפוף אחרי גוף התקע')
  const axes=r.ends.map(e=>{
   const d=by[e.id]
   // AndyMark reference STEP 20630000. Y up, centred Y = -9.85.
   // Opposite blade end faces, translated after +90° around X. No polarity assumption.
   if(d.key==='rsl')return [-1,1].map(sign=>vec([3.44523*sign,2.48855*sign,-43.35]).applyAxisAngle(vec([0,0,1]),d.angle*Math.PI/180).add(vec([d.x,d.y,d.z])).toArray())
   if(d.key!=='k8out')return null
   return terminals(r.type.toUpperCase()).map(q=>vec(q).applyAxisAngle(vec([0,0,1]),d.angle*Math.PI/180).add(vec([d.x,d.y,d.z])).toArray())
  })
  r.fit={ends,bend,max,problems,axes}
  r.fit.registry=r.ends.map((e,i)=>describe(r,e,i,by))
  ends.forEach((p,i)=>{
   if(!p)return
   parts.push({p,r})
   if(!r.xyz?.[1])return
   const lead=vec(i?r.xyz.at(-2):r.xyz[1]).sub(vec(r.ends[i].world)).normalize()
   if(lead.dot(vec(p.axis))<.99999)problems.add('בדקו כיוון יציאה ישרה ליד '+by[p.id].label)
  })
 }
 for(const {p,r} of parts){
  const issues=r.fit.problems
  function test(box,label){
   if(p.box.intersectsBox(box))issues.add('חפיפה אפשרית של '+p.sku+' עם '+label)
   else if(p.service.intersectsBox(box))issues.add('בדקו מרווח שליפה מול '+label)
  }
  for(const d of s.devices||[])if(d.key==='module'){
   if(hitsModule(p.box,d,moduleMesh))issues.add('חפיפה עם מודול '+d.label)
   else if(hitsModule(p.service,d,moduleMesh))issues.add('בדקו מרווח שליפה מול מודול '+d.label)
  }
  for(const b of bodies)if(b.id!==p.id)test(b.box,b.label)
  for(const z of s.cadZones||[])test(new Box3(vec([z.x-z.w/2,z.y-z.h/2,-Infinity]),vec([z.x+z.w/2,z.y+z.h/2,Infinity])),'היטל CAD')
  for(const other of parts)if(other.p!==p)test(other.p.box,other.p.sku+' · '+other.r.tag)
  for(const cable of rows){
   if(!cable.xyz)continue
   const radius=cable.layer==='lan'&&!s.paths?.[cable.uid]?.diameter?patch.od/2:cable.radius
   const box=p.box.clone().expandByScalar(radius)
   for(let i=1;i<cable.xyz.length;i++){
    if(cable===r&&(i===1&&p===r.fit.ends[0]||i===cable.xyz.length-1&&p===r.fit.ends[1]))continue
    if(intersects(vec(cable.xyz[i-1]),vec(cable.xyz[i]),box)){
     issues.add('בדקו מעבר כבל '+cable.tag+' ליד '+p.sku+' · '+by[cable.b].label)
     break
    }
   }
  }
 }
 for(const r of rows){
  r.fit.problems=[...r.fit.problems]
  r.notes.push(...r.fit.problems)
 }
}
