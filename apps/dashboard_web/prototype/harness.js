import {plug} from './connectorFit'
import {cadEnvelope} from './model'
import {shapeLead} from './bends'
import {radioPorts} from './review/contacts'
import {separate,audit} from './separate'
import {spec} from '../src/wiring/workshop.mjs'
import {Box3,Vector3,Line3,Mesh,MeshBasicMaterial,DoubleSide,Raycaster,Ray} from 'three'
import {dims,sizes,meshes} from './model'

// Local millimetres after the mesh rotations in model.js. Surface candidates
// from orthogonal CAD projections, never survey data or a verified pinout.
export const faces={
 rio:{power:[-43.5,59,6],can:[-64,52,6],radio:[21.6,59,9],rsl:[-50.8,-63.5,5],bus:[1.5,59,10],signal:[-65,-18,6]},
 systemcore:{power:[-38,27,14.3],can:[-4.7,28.5,14.3],radio:[54,6,14.3],rsl:[-60,-21,14.3],bus:[8,-23,14.3],...Object.fromEntries(Array.from({length:6},(_,i)=>['dio'+i,[-46.5+i*7.3,-26,14.3]]))},
 vh2:Object.fromEntries(Object.values(radioPorts).filter(v=>v.role).map(v=>[v.role,v.xyz])),
 vh:{power:[58.6,13.8,-4.45],radio:[56.4,1.7,-2.45],front:[-58.6,-7.9,-2.45],back:[56.4,-14.1,-2.45]},
 ll4:{signal:[21.5,.5,24],power:[40,-2,-11]},
 k8out:{power:[0,-12.24,-47.85],can:[0,-17.54,-41.5]},
 pdh:{feed:[113,19,9],negative:[113,34,9],can:[109,-22,0]},
 sb8:{bat:[0,24,0],feed:[-9,-24,0],negative:[9,-24,0]},
 breaker8:{sb:[-28,14,-4],pdh:[28,-14,-4]},
 ORBIT_R7_PS12180FR:{feed:[67,-75,-23],return:[-67,-75,-23]},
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
 const key=(['systemcore','vh2'].includes(d.key)?d.key:d.id)+':'+role+(type==='can'?(lane>0?':out':':in'):'')
 let guess=faces[d.key]?.[role]
 // Proposed pigtail fan-out at the housing, not connector pin coordinates.
 const fan=(d.key==='encoder'||d.key==='imu')&&['power','can'].includes(type)
 if(fan)guess=d.key==='encoder'?(type==='power'?[-4,-13.5,0]:[3,-13.5,lane>0?3.5:-3.5]):[type==='power'?-7:lane>0?0:7,23,0]
 if(d.id==='sb'&&o.id==='bat')guess=[type==='return'?9:-9,24,0]
 if(d.id==='pdh'&&type==='power'&&o.ch!=null){
  const n=o.ch
  guess=n<20?[-94+15.4*(n<10?9-n:n-10),n<10?56:-56,3]:[60+(n-20)*7,-55,0]
 }
 if(d.mated)guess=[type==='return'||type==='negative'?9.55:-9.55,o.id==='bat'?40.65:-40.65,0]
 const size=d.mated?[36.6,81.3,16]:sizes[d.key],stored=s.ports?.[key]
 const ref=!stored&&guess&&(d.mated||['systemcore','vh2','rio','k8out','vh','ll4','ORBIT_R7_PS12180FR','pdh'].includes(d.key))
 const candidate=!stored&&!fan&&!ref&&guess&&surface(d,guess)
 const local=stored?.local||candidate||guess||[(type==='can'?1:-1)*size[0]*.16,-size[1]/2,0]
 const [x,y,z]=local,r=d.angle*Math.PI/180,c=Math.cos(r),t=Math.sin(r)
 const world=[d.x+x*c-y*t,d.y+x*t+y*c,d.z+z].map(round)
 const basis={systemcore:'Systemcore · שרטוט יצרן עמ׳ 5 · מרכז משוער, בדקו יציאת הכבל',vh2:'WCP-2212 · תפקידי השקעים לפי Vivid ו־WCP · מרכזי השקעים משוערים',sb8:d.mated?'Anderson SB50 · זוג מחובר 81.3 מ״מ. בדקו מפתח וקוטביות':'בית יחיד · יש למדוד את הזוג המחובר',rsl:'AndyMark am-3583 · נדרש מרווח מתחת לתושבת להדקים',imu:'CTRE Pigeon 2 · יציאת צמה משוערת, שני זוגות CAN',encoder:'CTRE CANcoder · יש לאמת גרסת חוטים מול המוצר',k8out:'WCP-0940 · מרכז בין צירי הברגים. אין להסיק קוטביות',vh:'VH-109 STEP · בדקו את סימון AUX1 מול DS',rio:'NI · איור 18, גובה משוער',ll4:'Limelight 4 · שרטוט מעטפת ויציאות',pdh:'REV-11-1850 · מספור לפי מבט על, גובה משוער',ORBIT_R7_PS12180FR:'PS-12180 FR · מיקום משוער בתושבת. יש לאמת סימני פלוס ומינוס'}[d.key]
 return {key,id:d.id,local,world,size,basis,source:stored?.source||(fan?'פריסת צמה מוצעת':ref?'אומדן לפי שרטוט':candidate?'אומדן על פני המודל':'הערכה')}
}
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
const length=p=>p.slice(1).reduce((v,b,i)=>v+dist(p[i],b),0)
export function intersects(a,b,box){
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
 if(r.type==='power'&&Number.isInteger(b.ch)&&info.amps){
  r.protection={channel:b.ch,amps:info.amps,awg:info.awg,guard:info.guard}
 }
 r.pins=a.id==='bat'?[info.pins[neg?1:0]]:info.pins
 r.pair=b.key==='ll4'&&r.layer==='lan'?[(a.key==='vh2'?'WCP-2212':'VH-109')+' · '+r.tag,'LL4 · RJ45']:info.pair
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
  if(d.key==='k8out'){
    if(s.ports?.[r.ends[d===a?0:1].key]?.estimated)return [[p[0],p[1],p[2]-30]]
   const t=d.angle*Math.PI/180,off=r.type==='can'?(d===a?15:-6):-12
   return [[d.x+off*Math.cos(t)+40*Math.sin(t),d.y-40*Math.cos(t)+off*Math.sin(t),p[2]]]
  }
  if(d.key==='imu'||d.key==='encoder'){
   const t=d.angle*Math.PI/180,dy=d.key==='imu'?10:-10
   return [[p[0]-dy*Math.sin(t),p[1]+dy*Math.cos(t),p[2]]]
  }
  if(d.key==='ll4'){
   const phi=d.angle*Math.PI/180
   const v=r.layer==='lan'?[0,0,16]:[15*Math.cos(phi),15*Math.sin(phi),0]
   const tip=p.map((n,i)=>n+v[i])
   return [tip,[tip[0],q[1],tip[2]]]
  }
  if(!d.panel)return []
  if(d.id==='bat')return [[p[0],q[1],p[2]+(neg?11:0)]]
  const h=d.z+sizes[d.key][2]/2
  if(p[2]>=h-7||d.id==='main'){
   const lift=Math.max(h+r.radius+6,p[2]+6)
   return [[p[0],p[1],lift],[q[0],q[1],lift]]
  }
  return [[q[0],q[1],p[2]]]
 }
 const route=manual?profile.via:[...escape(a,first,flat[0]),...flat,...escape(b,last,flat.at(-1)).reverse()]
 const pts=[first,...route,last].filter((p,i,l)=>!i||dist(p,l[i-1])>.001)
 if(pts.length<2){r.reason='הקצוות חופפים';r.points=null;return}
 r.xyz=pts
 finish(s,r,a,b)
}
function finish(s,r,a,b){
 const pts=r.xyz,profile=s.paths?.[r.uid]||{},manual=profile.via?.length
 r.notes=[]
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
 if(profile.bend&&!r.formed){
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
 const fixed=r=>r.fixedJunction||s.paths?.[r.uid]?.via?.length||['return','feed','negative'].includes(r.type)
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
 for(const r of rows)shapeLead(r,s,by)
 const rigid=rows.flatMap(r=>r.ends.map(e=>plug(r,e,by[e.id],!!s.ports?.[e.key])).filter(Boolean).map(p=>({owner:r,c:p.box.getCenter(new Vector3()).toArray(),h:p.box.getSize(new Vector3()).multiplyScalar(.5).toArray()})))
 const obstacles=[...rigid,...s.devices.filter(d=>!['module','frame'].includes(d.key)).map(d=>({c:[d.x,d.y,d.z],h:(d[cadEnvelope]?.size||[...dims(d),sizes[d.key][2]]).map(v=>v/2)}))]
 // For the registered robot keep the PDH-to-split stub fixed but allow each
 // branch to move independently from its shared junction.
 const branches=new Map()
 if(by.bat?.[cadEnvelope])for(const r of rows){
  if(!r.fixedJunction||!r.xyz||s.paths?.[r.uid]?.via?.length)continue
  const i=r.xyz.findIndex(p=>p.every((v,k)=>v===r.fixedJunction[k]))
  if(i<0)continue
  const leg={...r,fixedJunction:null,xyz:r.xyz.slice(i)}
  branches.set(r,{leg,i})
 }
 separate(branches.size?rows.map(r=>branches.get(r)?.leg||r):rows,s,obstacles)
 for(const [r,{leg,i}] of branches)r.xyz=[...r.xyz.slice(0,i),...leg.xyz]
 for(const r of rows)if(r.xyz)finish(s,r,by[r.a],by[r.b])
 const pairs=audit(rows)
 const map=new Map(rows.map(r=>[r.uid,r]))
 function lead(points){
  const origin=new Vector3(...points[0])
  let remaining=12,prev=origin
  for(const pos of points.slice(1)){
   const next=new Vector3(...pos),mm=prev.distanceTo(next)
   if(mm>=remaining)return prev.clone().lerp(next,remaining/mm).sub(origin)
   remaining-=mm;prev=next
  }
 }
 for(const p of pairs){
 const a=map.get(p.a),b=map.get(p.b)
 if(a.type==='can'&&b.type==='can'&&(a.b===b.a||b.b===a.a)){
  const [x,y]=a.b===b.a?[a,b]:[b,a]
  p.node=x.b
  const u=lead([...x.xyz].reverse()),v=lead(y.xyz)
  if(u?.length()&&v?.length())p.angle=u.angleTo(v)*180/Math.PI
 }
 if(!p.node&&p.clearance>=0)continue
 for(const [k,v] of [[p.a,p.b],[p.b,p.a]])(map.get(k).nearby??=[]).push(v)
 }
 for(const r of rows)if(r.nearby){
 const related=pairs.filter(p=>p.a===r.uid||p.b===r.uid)
 if(related.some(p=>p.shared))r.notes.push('נקודת CAN משותפת במודל. אימות פיצול הצמה נדרש ב־12 המ״מ הראשונים')
 if(related.some(p=>p.free==null||p.free<0))r.notes.push('חפיפה או חוסר מרווח לבדיקה לאורך המסלול')
 }
 return pairs
}
