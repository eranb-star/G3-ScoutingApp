import {dataCable} from './dataCable'
import {finished,wirePair} from './finish'
import {revised} from '../src/wiring/rebase.mjs'
import {survey,signature} from '../src/wiring/workshop.mjs'
import {visible,colors as netColors,deckEntry} from '../src/wiring/routes.mjs'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {newScene,newPart} from '../src/lib/robotStudio'
import {compareBuildRevisions} from '../src/lib/buildRevisionComparison'
import {schedule,iso} from '../src/lib/seasonGraph'
export const planned={encoder:'CANcoder',range:'CANrange',di:'CANdi',led:'CANdle',imu:'Pigeon 2',bus:'CANivore',limit:'Limit switch · Zippy 817',beam:'Beam break · 2168'}
export const names={...planned,systemcore:'Limelight Systemcore',vh2:'VH-109 V2',module:'SDS MK4i',k8out:'Kraken X60',pdh:'REV PDH',vrm:'VRM',vh:'VH-109',rio:'roboRIO 2',sb8:'Anderson SB50',rsl:'RSL',ll4:'Limelight 4',breaker8:'Main Breaker',ORBIT_R7_PS12180FR:'PS-12180FR',frame:'G3 · Chassis'}
export const meshes={},sizes={}
// Derived only from the registered source mesh. Never deserialized from a design.
export const cadEnvelope=Symbol('CAD mounting envelope')
const buf=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0)).buffer
export function initializeMeshes(pack){
 if(meshes.frame)return
 for(const [id,[verts,tris,n]] of Object.entries(pack)){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(Float32Array.from(new Int16Array(buf(verts)),v=>v/20000),3))
 g.setIndex(new T.BufferAttribute(n>=65536?new Uint32Array(buf(tris)):new Uint16Array(buf(tris)),1))
 if(['vrm','rsl','breaker8'].includes(id))g.rotateX(Math.PI/2)
 if(id==='pdh')g.rotateZ(Math.PI/2)
 g.computeVertexNormals();g.computeBoundingBox()
 const s=g.boundingBox.getSize(new T.Vector3()).multiplyScalar(1000)
 sizes[id]=[s.x,s.y,s.z].map(Math.ceil)
 if(!['module','wheel'].includes(id))g.center()
 meshes[id]=g
}
 // Same outer datum as the private chassis, with simplified perimeter rails.
 if(!meshes.frame){
  const rails=[]
  for(const sign of [-1,1]){
   rails.push(new T.BoxGeometry(.68,.0254,.04765).toNonIndexed().translate(0,sign*.3323,0))
   rails.push(new T.BoxGeometry(.0254,.6392,.04765).toNonIndexed().translate(sign*.3273,0,0))
  }
  meshes.frame=mergeGeometries(rails)
  sizes.frame=[680,690,48]
 }
}
if(typeof G3MESH!=='undefined')initializeMeshes(G3MESH)
function mesh(key,selected){
 return finished(key,meshes[key],selected)
}
export const corners=['FR','FL','BL','BR'],titles=['קדמי ימני','קדמי שמאלי','אחורי שמאלי','אחורי ימני']
export const groups=['הנעה ושלדה','חשמל והספק','בקרה ותקשורת','ראייה ממוחשבת']
export const seed=()=>{
 const devices=[]
 function add(id,key,group,x,y,z,label,opts={}){
  devices.push({id,key,group,x,y,z,label,angle:0,...opts})
 }
 add('frame','frame',groups[0],0,0,68,'שלדה ולוח')
 corners.forEach((c,i)=>{
  add(c,'module',groups[0],0,0,0,titles[i],{angle:i*90})
  for(let j=0;j<2;j++){
   let [x,y]=j?[283,-186]:[181,-289]
   for(let k=0;k<i;k++) [x,y]=[-y,x]
   const open=i===1&&!j
   add((j?'S':'D')+c,'k8out',groups[0],x,y,60,(j?'היגוי':'הנעה')+' · '+c,{parent:c,...open?{}:{ch:i*2+j,can:10+i*2+j}})
  }
 })
 add('bat','ORBIT_R7_PS12180FR',groups[1],0,-96,104,'מצבר · דגם להמחשה',{panel:true})
 add('sb','sb8',groups[1],-147,-66,66,'מחבר מצבר',{panel:true})
 add('main','breaker8',groups[1],-78,52,85,'מפסק ראשי',{panel:true})
 add('pdh','pdh',groups[1],0,205,83,'חלוקת חשמל',{can:1,panel:true})
 add('vrm','vrm',groups[1],-207,-63,74,'ויסות מתח',{panel:true,ch:14})
 add('rio','rio',groups[2],219,0,78,'בקר ראשי',{panel:true,ch:15})
 add('radio','vh',groups[2],-212,56,76,'רדיו',{panel:true,ch:16})
 add('rsl','rsl',groups[2],1,88,104,'נורית חיווי',{panel:true})
 add('front','ll4',groups[3],0,314,122,'מצלמה קדמית',{ch:17})
 add('back','ll4',groups[3],0,-314,122,'מצלמה אחורית',{ch:18,angle:180})
 return {devices,groups,rev:1,history:[],done:{},next:1}
}
export const motor=d=>d.key==='k8out'
export const powered=d=>!d.logical&&(motor(d)||['encoder','imu','led','range','di'].includes(d.key)||['ll4','vrm','rio','vh','systemcore','vh2'].includes(d.key))
export const wantsCAN=d=>motor(d)||d.key==='pdh'||['encoder','range','di','led','imu'].includes(d.key)
export const free=(s,k)=>Array.from({length:k==='ch'?20:40},(_,i)=>i+(k==='ch'?0:1)).filter(i=>s.devices.every(d=>d[k]!==i))
export function checks(s,d,maxCh=19){
 const issues=[]
 if(d.ch!=null&&(!Number.isInteger(d.ch)||d.ch<0||d.ch>maxCh||s.devices.some(o=>o.id!==d.id&&o.ch===d.ch)))issues.push('שגיאת הקצאת PDH')
 if(d.can!=null&&s.devices.some(o=>o.id!==d.id&&o.can===d.can))issues.push('מזהה CAN כפול')
 if(!d.logical&&['beam','limit'].includes(d.key)&&!d.emitter&&(d.dio==null||s.devices.some(o=>o.id!==d.id&&o.dio===d.dio)))issues.push('נדרש ערוץ DIO פנוי')
 if(d.key==='beam'&&!d.logical){
  const mate=s.devices.find(o=>o.id===(d.emitter?d.id.slice(0,-2):d.id+'TX'))
  if(!mate)issues.push('חסרה יחידת קרן תואמת')
  else{
   const angle=d.angle*Math.PI/180,dx=mate.x-d.x,dy=mate.y-d.y
   if((mate.angle-d.angle+360)%360!==180||dx*Math.cos(angle)+dy*Math.sin(angle)<=0||Math.abs(dx*Math.sin(angle)-dy*Math.cos(angle))>1||Math.abs(d.z-mate.z)>1||Math.hypot(dx,dy)>500)issues.push('בדקו יישור ומרחק בין המשדר למקלט')
   else if(s.devices.some(o=>{if(!o.panel||o.id===d.id||o.id===mate.id)return false
    const [w,h]=dims(o)
    return Math.abs(o.x-(mate.x+d.x)/2)<(Math.abs(dx)+w)/2&&Math.abs(o.y-(mate.y+d.y)/2)<(Math.abs(dy)+h)/2&&Math.abs(d.z-o.z)<=sizes[o.key][2]/2
   }))issues.push('רכיב על הלוח חוסם את קו הקרן')
  }
 }
 if(d.key==='bus'&&s.devices.filter(o=>o.key==='bus').length>1)issues.push('רק רשת משנית אחת נתמכת בדוגמה')
 if(d.logical)issues.push('לתכנון בלבד · חסרים מודל ונקודות חיבור מאומתות')
 if(powered(d)&&d.ch==null)issues.push('חסר ערוץ הזנה')
 if(wantsCAN(d)&&d.can==null)issues.push('חסר מזהה CAN')
 if(d.panel){
  const [w,h]=dims(d)
  const rear=d[cadEnvelope]?.rearAtRail??d.y-h/2
  if(Math.abs(d.x)+w/2>310||d.y+h/2>305||rear< -305)issues.push('חריגה מגבולות הלוח')
  for(const other of s.devices.filter(o=>o.panel&&o!==d&&o.id!==d.id)){
   const [a,b]=dims(other)
   if(Math.abs(other.x-d.x)<(w+a)/2+3&&Math.abs(other.y-d.y)<(h+b)/2+3)issues.push('התנגשות עם '+other.label)
  }
  if(Math.abs(d.x)+w/2>144&&Math.abs(d.y)+h/2>144)issues.push('כניסה לשטח הסוורב')
 }
 const mount=d[cadEnvelope]?.mount
 if(mount){
  if(Math.hypot(d.x-mount[0],d.y-mount[1],d.z-mount[2])>1||!['power','incoming','outgoing'].every(k=>d[deckEntry]?.[k]))issues.push('נדרש חיבור לתושבת ולמעבר הצמה של המכלול')
 }else if(d.extra&&!d.panel&&(Math.abs(d.x)>340||Math.abs(d.y)>345||d.z<0))issues.push('מיקום מחוץ לשלדה')
 if(d.extra&&d.key==='ll4')issues.push('טרם נקבע חיבור רשת למצלמה נוספת')
 if(!mount&&d.extra&&!d.panel&&!d.logical&&Math.abs(d.x)<144&&Math.abs(d.y)<144)issues.push('בחרו מיקום חיצוני לצמה או תכננו מעבר ייעודי')
 if(d.pending)issues.push('מיקום התקנה טרם אושר')
 return issues
}
export function dims(d){const [w,h]=d.mated?[36.6,81.3]:sizes[d.key];return d[cadEnvelope]?.size.slice(0,2)??(d.angle%180?[h,w]:[w,h])}
export function tasks(s,d){
 const t=['סקירת התכנון','הצבה והרכבה','אימות חיבורים','בדיקת הגדרות תוכנה','בדיקת אינטגרציה']
 const teams=['שרטוט','מכניקה','אלקטרוניקה','תוכנה','הנדסת מערכת']
 const rows=t.map((title,i)=>({id:d.id+'-'+i,project_id:'demo',title,assignee_id:teams[i],status:s.done[d.id]?.[i]?'done':'planned',completed_at:'2027-01-10',due_at:'2027-01-16'}))
 const edges=[[0,1],[1,2],[0,3],[2,4],[3,4]].map(([a,b])=>({task_id:rows[b].id,prerequisite_id:rows[a].id}))
 return schedule(rows,edges,Object.fromEntries(rows.map((r,i)=>[r.id,{start:'2027-01-10',days:i===1?2:1}])), '2027-01-10').map((r,i)=>({...r,date:iso(r.end).slice(5),hold:r.blocked||(i>=2&&!!checks(s,d).length)}))
}
export function diff(s){
 const rows=rev=>s.devices.map(d=>({id:d.id,name:d.label,job_id:null,design_quantity:1,source_identity:{documentId:'demo',elementId:'drive',partId:d.id,microversion:d.id==='DFL'?String(rev):'1'}}))
 return compareBuildRevisions(rows(s.rev),rows(s.rev+1)).filter(x=>x.kind==='changed')
}
function point(d){return [d.x/1000,d.y/1000,d.z/1000]}
export const fixed=[['bat','sb','הספק'],['sb','main','פלוס'],['main','pdh','פלוס'],['sb','pdh','מינוס'],['rio','rsl','חיווי'],['rio','radio','רשת'],['radio','front','רשת לוגית'],['radio','back','רשת לוגית']]
export function renderData(s,id,wires,plan,filter,wireCache){
 const scene=newScene('G3 · Engineering Lab','local'),assets=new Map()
 const push=(d,obj)=>{
  const p={...newPart('panel'),shape:null,id:d.id,assetId:d.id,position:point(d),rotation:[0,0,d.angle*Math.PI/180],name:d.label,locked:!(d.panel||d.extra)}
  assets.set(d.id,obj);scene.options[0].parts.push(p)
 }
 for(const d of s.devices){
  if(!meshes[d.key])continue
  const obj=new T.Group()
  obj.add(mesh(d.key,d.id===id))
  if(d.key==='sb8'&&d.mated){
   const mate=mesh(d.key,d.id===id)
   obj.children[0].position.y=.01665
   mate.rotation.x=Math.PI;mate.position.y=-.01665;obj.add(mate)
  }
  if(d.key==='module')obj.add(mesh('wheel',false))
  if(d.id==='frame'){
   const plate=new T.Shape()
   const pts=[[144,305],[-144,305],[-144,144],[-310,144],[-310,-144],[-144,-144],[-144,-305],[144,-305],[144,-144],[310,-144],[310,144],[144,144]]
   pts.forEach(([x,y],i)=>plate[i?'lineTo':'moveTo'](x/1000,y/1000));plate.closePath()
   const pan=new T.Mesh(new T.ExtrudeGeometry(plate,{depth:.003,bevelEnabled:false}),new T.MeshStandardMaterial({color:0x495c71}))
   pan.position.z=-.013;obj.add(pan)
  }
  push(d,obj)
 }
 if(wires){
  const layers=new T.Group()
  for(const net of plan){
   if(!net.points||!visible(net,filter,id))continue
   const cable={id:net.uid,label:net.tag,x:0,y:0,z:0,angle:0}
   if(net.uid&&wireCache?.has(net)){push(cable,wireCache.get(net));continue}
   const z={return:.064,power:.061,negative:.064,feed:.062,can:.066,signal:.070}[net.type]
   const saved=s.wires?.[net.type+'-'+net.a+'-'+net.b]
   const left=s.devices.find(d=>d.id===net.a),right=s.devices.find(d=>d.id===net.b)
   const data=saved?.sig===signature(net,left,right)?saved:revised(saved,net,left,right)
   const actual=net.xyz||survey(data.xyz,s,left,right,sizes)
   const ps=actual?actual.map(p=>new T.Vector3(...p).multiplyScalar(.001)):net.points.filter(([x,y],i,arr)=>!i||i===arr.length-1||((x-arr[i-1][0])*(arr[i+1][1]-y)!==(y-arr[i-1][1])*(arr[i+1][0]-x))).map(([x,y])=>new T.Vector3(x/1000,y/1000,z))
   const path=new T.CurvePath()
   let at=ps[0]
   for(let j=1;j<ps.length-1;j++){
    const a=ps[j],r=Math.min(.006,a.distanceTo(ps[j-1])*.4,a.distanceTo(ps[j+1])*.4)
    const u=a.clone().addScaledVector(ps[j-1].clone().sub(a).normalize(),r),v=a.clone().addScaledVector(ps[j+1].clone().sub(a).normalize(),r)
    path.add(new T.LineCurve3(at,u));path.add(new T.QuadraticBezierCurve3(u,a,v));at=v
   }
   path.add(new T.LineCurve3(at,ps.at(-1)))
   const color=net.tint||netColors[net.type],radius=net.radius?net.radius/1000:net.uid?.00255:net.type==='feed'?.0024:.00165
   const branch=net.uid?new T.Group():layers
   if(net.xyz&&['can','power'].includes(net.type))branch.add(...wirePair(ps,radius,net.type==='can'))
   else if(net.type==='signal')branch.add(...dataCable(path,radius,net))
   else if(net.xyz){
    // Show exactly the collision envelope used by the cable audit.
    const pieces=[],up=new T.Vector3(0,1,0)
    for(const [i,p] of ps.entries()){
     pieces.push(new T.SphereGeometry(radius,10,7).translate(p.x,p.y,p.z))
     if(i===0)continue
     const v=p.clone().sub(ps[i-1]),mid=p.clone().lerp(ps[i-1],.5)
     if(v.lengthSq()<1e-14)continue
     const cylinder=new T.CylinderGeometry(radius,radius,v.length(),10,1,true)
     cylinder.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,v.normalize()))
     pieces.push(cylinder.translate(mid.x,mid.y,mid.z))
    }
    const merged=mergeGeometries(pieces)
    branch.add(new T.Mesh(merged,new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.35})))
    pieces.forEach(g=>g.dispose())
   }else branch.add(new T.Mesh(new T.TubeGeometry(path,Math.max(8,Math.ceil(net.mm/3)),radius,6,false),new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.35})))
   if(!net.xyz)for(const v of [ps[0],ps.at(-1)]){const end=new T.Mesh(new T.SphereGeometry(.003,8,6),new T.MeshBasicMaterial({color}));end.position.copy(v);branch.add(end)}
   for(const plug of net.fit?.ends||[]){
    if(!plug||net.layer==='lan')continue
    const shell=new T.Mesh(new T.BoxGeometry(...plug.size.map(n=>n/1000)),new T.MeshStandardMaterial({color:0x363644,transparent:true,opacity:.86}))
    shell.position.copy(plug.box.getCenter(new T.Vector3())).multiplyScalar(.001)
    shell.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(...[plug.across,plug.up,plug.axis].map(a=>new T.Vector3(...a))))
    branch.add(shell)
   }
   if(net.fixedJunction&&net.ends[0].key.startsWith('split:')){
    const mark=new T.Mesh(new T.SphereGeometry(.006,12,8),new T.MeshStandardMaterial({color:0xf1bc37}))
    mark.position.fromArray(net.fixedJunction).multiplyScalar(.001)
    branch.add(mark)
   }
   if(net.uid){wireCache?.set(net,branch);push(cable,branch)}
  }
  if(layers.children.length)push({id:'nets',label:'nets',x:0,y:0,z:0,angle:0},layers)
 }
 return {scene,assets}
}
