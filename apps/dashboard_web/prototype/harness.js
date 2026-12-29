import {spec} from '../src/wiring/workshop.mjs'
import {Box3,Vector3,Line3,Mesh,MeshBasicMaterial,DoubleSide,Raycaster,Ray} from 'three'
import {dims,sizes,meshes} from './model'

// Local millimetres after the mesh rotations in model.js. Surface candidates
// from orthogonal CAD projections, never survey data or a verified pinout.
const faces={
 rio:{power:[-42,64,15],can:[22,64,15],radio:[1,69,12],rsl:[-65,28,6],bus:[-24,68,12],signal:[67,-10,6]},
 vh:{power:[-34,-26,-4],radio:[-14,-26,-4],front:[5,-26,-4],back:[24,-26,-4]},
 ll4:{signal:[-21,15,-7],power:[-6,15,-7]},
 k8out:{power:[-10,-26,-37],can:[10,-26,-37]},
 pdh:{feed:[112,34,9],negative:[112,20,9],can:[88,-55,0]},
 sb8:{bat:[0,24,0],feed:[-9,-24,0],negative:[9,-24,0]},
 breaker8:{sb:[-28,14,-4],pdh:[28,-14,-4]},
 ORBIT_R7_PS12180FR:{feed:[-48,-68,42],return:[48,-68,42]},
 vrm:{power:[0,-25,0]},rsl:{signal:[0,0,-42]},
 imu:{power:[-5,23,0],can:[5,23,0]},encoder:{power:[-3,-13,0],can:[3,-13,0]}
}
// Project a nominated exit onto the reduced CAD surface. This constrains
// position only, never the electrical identity of the jack.
const cache=new Map()
const material=new MeshBasicMaterial({side:DoubleSide})
function surface(d,point){
 const id=[d.key,...point].join('/')
 if(cache.has(id))return cache.get(id)
 const size=sizes[d.key]
 const axis=[0,1,2].sort((i,j)=>size[i]/2-Math.abs(point[i])-(size[j]/2-Math.abs(point[j])))[0]
 const dir=new Vector3().setComponent(axis,-Math.sign(point[axis]||1))
 const start=new Vector3(...point).multiplyScalar(.001).addScaledVector(dir,-.03)
 const hit=new Raycaster(start,dir,0,.036).intersectObject(new Mesh(meshes[d.key],material))[0]
 const result=hit?.point.multiplyScalar(1000).toArray().map(round)
 cache.set(id,result)
 return result
}
const round=x=>Math.round(x*100)/100
export function port(s,d,o,type,lane,slot=o.id){
 let role=type
 if(d.id==='pdh'&&type==='power')role='ch'+o.ch
 if(d.id==='rio'&&type==='signal')role=o.key==='bus'?'bus':o.key==='limit'?'dio'+o.dio:o.id
 if(d.id==='radio'&&type==='signal')role=o.id==='rio'?'radio':slot
 if(d.id==='sb'&&o.id==='bat')role=type==='return'?'return':'bat'
 if(d.id==='main')role=o.id
 const key=d.id+':'+role+(type==='can'?(lane>0?':out':':in'):'')
 let guess=faces[d.key]?.[role]
 if(d.id==='sb'&&o.id==='bat')guess=[type==='return'?9:-9,24,0]
 if(d.id==='pdh'&&type==='power'&&o.ch!=null){
  const n=o.ch
  guess=n<20?[-94+17*(n<10?n:19-n),n<10?56:-56,3]:[67+(n-20)*10,-55,0]
 }
 const size=sizes[d.key],stored=s.ports?.[key]
 const candidate=!stored&&guess&&surface(d,guess)
 const local=stored?.local||candidate||guess||[(type==='can'?1:-1)*size[0]*.16,-size[1]/2,0]
 const [x,y,z]=local,r=d.angle*Math.PI/180,c=Math.cos(r),t=Math.sin(r)
 const world=[d.x+x*c-y*t,d.y+x*t+y*c,d.z+z].map(round)
 return {key,id:d.id,local,world,size,source:stored?.source||(candidate?'אומדן על פני המודל':'הערכה')}
}
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
const length=p=>p.slice(1).reduce((v,b,i)=>v+dist(p[i],b),0)
function intersects(a,b,box){
 let lo=0,hi=1
 for(const k of ['x','y','z']){
  const d=b[k]-a[k],u=box.min[k]-a[k],v=box.max[k]-a[k]
  if(!d){if(u>0||v<0)return false;continue}
  lo=Math.max(lo,Math.min(u/d,v/d));hi=Math.min(hi,Math.max(u/d,v/d))
  if(lo>hi)return false
 }
 return true
}
export function detail(s,r,a,b,slot){
 const neg=r.type==='return'
 r.ends=[port(s,a,b,r.type,1,slot),port(s,b,a,r.type,-1)]
 const info=spec({...r,type:neg?'feed':r.type},a,b)
 r.pins=a.id==='bat'?[info.pins[neg?1:0]]:info.pins
 r.pair=b.key==='ll4'&&r.layer==='lan'?['VH-109 · '+r.tag,'LL4 · RJ45']:info.pair
 if(r.type==='power'&&b.ch>=20)r.pair[0]='PDH CH '+b.ch+' · low current'
 r.notes=[]
 const profile=s.paths?.[r.uid]||{}
 const manual=profile.via?.length>0
 if(!r.points&&(!manual||r.type==='power'&&b.ch==null||r.layer==='lan'&&r.tag==='Ethernet'||b.key==='limit'&&b.dio==null))return
 if(!r.points){r.points=profile.via.map(p=>p.slice(0,2));r.reason=''}
 const [first,last]=r.ends.map(e=>e.world)
 r.radius=(profile.diameter||({feed:9,return:9,negative:9,signal:6,can:5,power:6}[r.type]))/2
 const z=58+r.radius+({can:9,signal:15}[r.type]||2)+(r.rise||0)
 const board=r.points.slice(a.panel?1:0,b.panel?-1:undefined)
 const flat=(board.length?board:r.points).filter(([x,y],i,p)=>!i||i===p.length-1||(x-p[i-1][0])*(p[i+1][1]-y)!==(y-p[i-1][1])*(p[i+1][0]-x)).map(([x,y])=>[x,y,z])
 // Keep vertical drops clear of top-mounted terminals and battery cover.
 function escape(d,p,q){
  if(!d.panel)return []
  const h=d.z+sizes[d.key][2]/2
  if(p[2]>=h-7||d.id==='bat'||d.id==='main'){
   const lift=Math.max(h+r.radius+6,p[2]+6)
   return [[p[0],p[1],lift],[q[0],q[1],lift]]
  }
  return [[q[0],q[1],p[2]]]
 }
 const route=manual?profile.via:[...escape(a,first,flat[0]),...flat,...escape(b,last,flat.at(-1)).reverse()]
 const pts=[first,...route,last].filter((p,i,l)=>!i||dist(p,l[i-1])>.001)
 if(pts.length<2){r.reason='הקצוות חופפים';r.points=null;return}
 r.xyz=pts
 r.mm=Math.round(length(pts))
 const current=JSON.stringify([r.tag,r.ends.map(e=>[e.key,e.id]),[a,b].map(d=>[d.x,d.y,d.z,d.angle,d.key]),pts,profile.diameter,profile.bend])
 r.signature=current
 r.stale=!!profile.signature&&profile.signature!==current
 if(r.stale)r.notes.push('המסלול השתנה מאז המדידה. יש למדוד שוב')
 if(r.ends.some(e=>e.source!=='מדידה'))r.notes.push('נדרשת מדידת קצוות')
 if(!profile.diameter||!profile.bend)r.notes.push('חסרים קוטר צמה ורדיוס כיפוף לפי הכבל')
 if(pts.some(([x,y,h])=>Math.abs(x)>350||Math.abs(y)>350||h<58+r.radius))r.notes.push('מעבר מחוץ למשטח או מתחתיו מחייב בדיקה')
 const vectors=pts.map(p=>new Vector3(...p))
 const legs=vectors.slice(1).map((v,i)=>new Line3(vectors[i],v))
 if(profile.bend){
  const take=vectors.map((v,i)=>!i||i===vectors.length-1?0:profile.bend*Math.tan(legs[i-1].delta(new Vector3()).angleTo(legs[i].delta(new Vector3()))/2))
  if(legs.some((l,i)=>take[i]+take[i+1]>l.distance()))r.notes.push('חסר מרווח לכיפוף. שנו נקודות מעבר')
 }
 for(const d of s.devices){
  if(['module','frame'].includes(d.key))continue
  const box=new Box3().setFromCenterAndSize(new Vector3(d.x,d.y,d.z),new Vector3(...dims(d),sizes[d.key][2])).expandByScalar(r.radius)
  if(legs.some((l,i)=>!(d===a&&i<(manual?1:3)||d===b&&i>=legs.length-(manual?1:3))&&intersects(l.start,l.end,box)))r.notes.push('בדיקת מרווח מול '+d.label)
 }
 if(a.parent||b.parent)r.notes.push('נדרשת בדיקת תנועה ועיגון במודול')
}

export function crossings(rows,s,by){
 function path(r){
 const pts=r.xyz.map(p=>new Vector3(...p))
 const legs=pts.slice(1).map((v,i)=>{
 const line=new Line3(pts[i],v)
 return {line,ray:new Ray(pts[i],line.delta(new Vector3()).normalize()),box:new Box3().setFromPoints([pts[i],v]).expandByScalar(r.radius)}
 })
 return {r,legs}
 }
 const a=new Vector3(),b=new Vector3()
 function near(x,y,sq){
 if(!x.box.intersectsBox(y.box))return false
 if(x.ray.distanceSqToSegment(y.line.start,y.line.end,a,b)>=sq)return false
 if(x.line.start.distanceToSquared(a)<=x.line.distanceSq())return true
 return y.line.closestPointToPoint(x.line.end,true,b).distanceToSquared(x.line.end)<sq
 }
 const paths=[]
 // Pack independent paths in bounded levels. Surveyed, manually routed and
 // main supply runs keep their original elevations.
 const fixed=r=>s.paths?.[r.uid]?.via?.length||['return','feed','negative'].includes(r.type)
 const ordered=rows.filter(r=>r.xyz).sort((x,y)=>Number(!!fixed(y))-Number(!!fixed(x)))
 for(const r of ordered){
 const score=x=>paths.reduce((v,y)=>v+x.legs.reduce((n,l)=>n+Number(y.legs.some(k=>near(l,k,(x.r.radius+y.r.radius)**2))),0),0)+100*x.r.notes.filter(n=>n.startsWith('בדיקת מרווח')).length
 let best=path(r),cost=score(best)
 if(!fixed(r))for(const rise of [7,14,21]){
 if(!cost)break
 const test={...r,rise}
 detail(s,test,by[r.a],by[r.b],r.tag==='AUX1'?'front':r.tag==='AUX2'?'back':undefined)
 const candidate=path(test),value=score(candidate)
 if(value<cost){best=candidate;cost=value}
 }
 Object.assign(r,best.r)
 paths.push({...best,r})
 }
 for(const [i,x] of paths.entries())for(const y of paths.slice(i+1)){
 if(!x.legs.some(l=>y.legs.some(k=>near(l,k,(x.r.radius+y.r.radius)**2))))continue
 for(const [p,q] of [[x,y],[y,x]])(p.r.nearby??=[]).push(q.r.uid)
 }
 for(const {r} of paths)if(r.nearby)r.notes.push('קרבה או חפיפה עם '+r.nearby.length+' מקטעים. בדקו הפרדה ומקום בצמה')
}
