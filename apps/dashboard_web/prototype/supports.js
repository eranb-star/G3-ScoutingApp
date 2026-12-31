import * as T from 'three'
import {gap} from './separate'
const V=p=>new T.Vector3(...p)
const bore=(x,y,r)=>{const h=new T.Path();h.absarc(x,y,r,0,Math.PI*2,true);return h}
const solid=(shape,h)=>new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:20})
const axis=V([0,0,1])
// Millimetres. Derived proposals only, no writes to the Studio parts or CAD.
export function supports(state,rows){
 const root=new T.Group(),items=[],issues=[]
 const frame=state.devices.find(d=>d.id==='frame')
 if(!frame||frame.x||frame.y||frame.z!==68||frame.angle)return {root,items,issues:['נדרש רישום מחדש למשטח השלדה']}
 const put=(group,g,pos,color=0xa8b8c8)=>{
  const m=new T.Mesh(g,new T.MeshStandardMaterial({color,metalness:.42,roughness:.39}))
  m.position.copy(V(pos));group.add(m);return m
 }
 function make(label,source){
  const g=new T.Group();g.name=label;root.add(g)
  const record={g,label,source,feet:[]};items.push(record);return record
 }
 function post(item,x,y,top){
  const g=item.g
  item.feet.push([x,y])
  const tube=new T.Shape();tube.absarc(0,0,4.5,0,Math.PI*2,false);tube.holes.push(bore(0,0,2.2))
  put(g,solid(tube,top-58),[x,y,58],0x415366)
  put(g,new T.CylinderGeometry(2,2,top-(item.source==='rsl'?50:48),14).rotateX(Math.PI/2),[x,y,(top+(item.source==='rsl'?54:56))/2])
  for(const z of item.source==='rsl'?[53]:[53,top+5.5])put(g,new T.CylinderGeometry(4,4,3,6).rotateX(Math.PI/2),[x,y,z],0xc3cdda)
 }
 const lamp=state.devices.find(d=>d.id==='rsl')
 if(lamp?.z===145&&lamp.x===1&&lamp.y===88&&!lamp.angle){
  const item=make('RSL','rsl'),top=lamp.z-9.35-4
  const plate=new T.Shape()
  plate.moveTo(-24,-24);plate.lineTo(24,-24);plate.lineTo(24,24);plate.lineTo(-24,24);plate.closePath()
  // STEP 20630000 has an asymmetric indexing lug below the flange.
  // Trace the union of the stem bore and a 5 mm relief as one closed hole.
  const x=-9.8,y=-7.08,R=11.75,r=2.5,d=Math.hypot(x,y),theta=Math.atan2(y,x)
  const alpha=Math.acos((R*R+d*d-r*r)/(2*d*R)),beta=Math.acos((r*r+d*d-R*R)/(2*d*r))
  const keyed=new T.Path()
  keyed.absarc(0,0,R,theta+alpha,theta-alpha+2*Math.PI,false)
  keyed.absarc(x,y,r,theta-Math.PI+beta,theta+Math.PI-beta,false)
  keyed.closePath()
  plate.holes.push(keyed)
  for(const x of [-18,18])for(const y of [-18,18]){
   plate.holes.push(bore(x,y,2.2))
   put(item.g,new T.CylinderGeometry(4,2,2,24).rotateX(Math.PI/2),[lamp.x+x,lamp.y+y,top+3])
   post(item,lamp.x+x,lamp.y+y,top)
  }
  put(item.g,solid(plate,4),[lamp.x,lamp.y,top])
  item.height=top-58
 }else if(lamp)issues.push('נדרשת התאמה מחדש של תושבת הנורית למיקום או לסיבוב שנבחרו')
 for(const r of rows.filter(r=>r.layer==='lan'&&/^AUX[12]$/.test(r.tag))){
  const front=r.tag==='AUX1'
  if(!r.formed||r.radius>3.4){issues.push(r.tag+' · יש להתאים עיגון למסלול או לקוטר');continue}
  const x=front?-34:-104,y=front?280:-261
  const idx=r.xyz.findIndex((p,i)=>i&&p[0]>=x&&r.xyz[i-1][0]<x)
  if(idx<1){issues.push(r.tag+' · אין מעבר מעל התושבת');continue}
  const a=V(r.xyz[idx-1]),b=V(r.xyz[idx])
  const q=a.clone().lerp(b,(x-a.x)/(b.x-a.x)),dir=b.sub(a).normalize()
  if(Math.abs(q.y-y)>32||q.z<200||q.z>270){issues.push(r.tag+' · העיגון מחוץ לטווח');continue}
  const item=make(r.tag,r.uid),base=q.z-22
  const outline=new T.Shape(),lo=Math.min(y,q.y)-6,hi=Math.max(y,q.y)+6
  outline.moveTo(x-13,lo);outline.lineTo(x+13,lo);outline.lineTo(x+13,hi);outline.lineTo(x-13,hi);outline.closePath()
  for(const dx of [-7,7]){
   outline.holes.push(bore(x+dx,y,2.2));post(item,x+dx,y,base)
  }
  put(item.g,solid(outline,4),[0,0,base])
  put(item.g,new T.BoxGeometry(6,7,13),[x,q.y,q.z-11.5],0x243749)
  item.axis=dir.toArray()
  const clip=new T.Shape()
  // Open saddle, 5.8 mm throat in the plane normal to the wire.
  const side=axis.clone().cross(dir).normalize()
  const alpha=Math.acos(2.9/6),beta=Math.acos(2.9/3.7)
  clip.absarc(0,0,6,Math.PI-alpha,Math.PI*2+alpha,false)
  clip.absarc(0,0,3.7,beta,Math.PI-beta-2*Math.PI,true)
  clip.closePath()
  const sleeve=put(item.g,solid(clip,5).translate(0,0,-2.5),q.toArray(),0x202735)
  sleeve.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side,dir.clone().cross(side),dir))
  item.height=base-58;item.center=q.toArray()
 }
 root.updateMatrixWorld(true)
 for(const item of items){
  item.boxes=item.g.children.map(m=>new T.Box3().setFromObject(m))
  for(const r of rows){
   for(const plug of r.fit.ends)if(plug&&item.boxes.some(box=>box.intersectsBox(plug.box)))issues.push(item.label+' · בדקו גישה לתקע '+plug.sku)
   if(!r.xyz)continue
   const boxes=item.boxes.map(b=>b.clone().expandByScalar(r.radius))
   for(let i=1;i<r.xyz.length;i++){
    const p=V(r.xyz[i-1]),end=V(r.xyz[i]),line=new T.Ray(p,end.clone().sub(p).normalize())
    if(boxes.some((box,k)=>{
     if(item.source===r.uid&&k>=boxes.length-2)return false
     const hit=line.intersectBox(box,new T.Vector3())
     return box.containsPoint(p)||hit&&hit.distanceTo(p)<=p.distanceTo(end)
    })){issues.push(item.label+' · בדקו מעבר '+r.tag);break}
   }
  }
 }
 return {root,items,issues:[...new Set(issues)]}
}

// Exact finite segment to triangle distance. Include the face interior, edges
// and endpoints. Distances/coordinates in mm in the robot frame.
function distance(a,b,t){
 const v=new T.Vector3(),ray=new T.Ray(a,b.clone().sub(a).normalize())
 if(ray.intersectTriangle(t.a,t.b,t.c,false,v)&&v.distanceToSquared(a)<=a.distanceToSquared(b))return 0
 const p=a.toArray(),q=b.toArray(),u=t.a.toArray(),w=t.b.toArray(),z=t.c.toArray()
 return Math.min(t.closestPointToPoint(a,v).distanceTo(a),t.closestPointToPoint(b,v).distanceTo(b),gap(p,q,u,w).mm,gap(p,q,w,z).mm,gap(p,q,z,u).mm)
}
export function cadCheck(rows,items,part,object){
 if(!part||!object||part.parent)return null
 const transform=new T.Matrix4().compose(V(part.position),new T.Quaternion().setFromEuler(new T.Euler(...part.rotation)),V([1,1,1]))
 const spans=[],boxes=items.flatMap(item=>item.boxes.map(box=>({label:item.label,box})))
 for(const r of rows){
  for(const p of r.fit.ends)if(p)boxes.push({label:r.tag+' · '+p.sku,box:p.box})
  if(!r.xyz)continue
  const points=r.xyz.map(V)
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i]
   spans.push({a,b,r,box:new T.Box3().setFromPoints([a,b]).expandByScalar(r.radius+5)})
  }
 }
 let count=0
 const hits=new Set(),near=new Set(),tri=new T.Triangle(),box=new T.Box3()
 const cad=object.clone();cad.updateMatrixWorld(true)
 cad.traverse(m=>{
  if(!m.isMesh)return
  const g=m.geometry,positions=g.attributes.position,idx=g.index,mat=transform.clone().multiply(m.matrixWorld)
  if(!g.boundingBox)g.computeBoundingBox()
  const bounds=g.boundingBox.clone().applyMatrix4(mat)
  bounds.min.multiplyScalar(1000);bounds.max.multiplyScalar(1000)
  const cables=spans.filter(p=>p.box.intersectsBox(bounds)),mounts=boxes.filter(p=>p.box.intersectsBox(bounds))
  if(!cables.length&&!mounts.length){count+=Math.floor((idx?.count||positions.count)/3);return}
  for(let i=0;i<(idx?.count||positions.count);i+=3){
   count++
   for(const [j,v] of [tri.a,tri.b,tri.c].entries())v.fromBufferAttribute(positions,idx?idx.getX(i+j):i+j).applyMatrix4(mat).multiplyScalar(1000)
   box.setFromPoints([tri.a,tri.b,tri.c])
   for(const p of mounts)if(box.intersectsBox(p.box)&&p.box.intersectsTriangle(tri))hits.add(p.label)
   for(const p of cables)if(box.intersectsBox(p.box)){
    const free=distance(p.a,p.b,tri)-p.r.radius
    if(free<=.1)hits.add(p.r.tag)
    else if(free<=5)near.add(p.r.tag)
   }
  }
 })
 return count?{count,hits:[...hits],near:[...near].filter(n=>!hits.has(n)),missing:rows.filter(r=>!r.xyz).length}:null
}
