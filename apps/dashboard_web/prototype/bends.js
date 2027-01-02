import {Vector3} from 'three'
import {patch} from './housings'
const v=p=>new Vector3(...p)

// Fillet between tangent points in each corner's own plane. Sampling <= 5°
// keeps the sagitta below 0.06 mm at the 54 mm reference radius.
export function fillet(guide,radius,first,last){
 const pts=guide.map(v),out=[guide[0]]
 let prev=first
 for(let i=1;i<pts.length-1;i++){
  const p=pts[i],a=p.clone().sub(pts[i-1]),b=pts[i+1].clone().sub(p)
  const angle=a.angleTo(b),take=radius*Math.tan(angle/2)
  if(a.length()<prev+take+.01||b.length()<take+.01)return null
  prev=take
  if(angle<1e-6)continue
  const n=a.clone().cross(b).normalize(),start=p.clone().addScaledVector(a.normalize(),-take)
  const center=start.clone().addScaledVector(n.clone().cross(a),radius)
  const delta=start.sub(center),steps=Math.ceil(angle*36/Math.PI)
  for(let j=0;j<=steps;j++)out.push(delta.clone().applyAxisAngle(n,angle*j/steps).add(center).toArray())
 }
 if(pts.at(-1).distanceTo(pts.at(-2))<prev+last+.01)return null
 return [...out,guide.at(-1)]
}
export function layout(s){
 return {...s,devices:s.devices.map(d=>d.id==='radio'?{...d,x:-202,y:66,angle:270}:d.id==='rsl'?{...d,z:145}:d.id==='vrm'?{...d,x:-269,y:-63}:d)}
}
export function shapeLead(r,s,by){
 if(!r.xyz||s.paths?.[r.uid]?.via?.length||r.ends.some(e=>s.ports?.[e.key]))return
 const [a,b]=r.ends.map(e=>e.world),sc=by.rio?.key==='systemcore'
 const up=(p,z)=>[p[0],p[1],z]
 let turns,first=0,last=0
 const lan=r.layer==='lan',radius=Math.max(lan?54:18,+s.paths?.[r.uid]?.bend||0)
 if(lan&&by.radio?.angle%360===270){
  first=last=patch.size[2]
  if(r.tag==='AUX1')turns=[[a[0],221,a[2]],[-126,264,186],up(b,301)]
  if(r.tag==='AUX2')turns=by.back?.raisedForPack?[[a[0],-105,a[2]],[-200,-226,275],up(b,424)]:[[a[0],-105,a[2]],[-200,-226,161],up(b,309)]
  if(r.b==='radio')turns=[sc?up(a,201):[a[0],174,a[2]],sc?[108,37,170]:[119,158,190],[-85,12,199],[b[0],-165,202],[b[0],-143,b[2]]]
 }else if(sc){
  if(r.b==='rio'&&r.type==='power'){last=16;turns=[[60,119,83],[110,119,137],up(b,151)]}
  if(r.a==='rio'&&r.type==='can'){first=15.24;turns=[up(a,132),[122,103,120],[90,130,93]]}
  if(r.a==='rio'&&r.tag==='RSL'){first=15.24;turns=[up(a,131),[53,25,119],[49,85,70],[1,88,66]]}
 }
 if(!turns)return
 const guide=[a,...turns,b],points=fillet(guide,radius,first,last)
 if(!points)return
 r.xyz=points
 r.formed={guide,radius}
 if(lan&&!s.paths?.[r.uid]?.diameter)r.radius=patch.od/2
}
