import * as T from 'three'
import {newScene,newPart} from '../src/lib/robotStudio'
import {compareBuildRevisions} from '../src/lib/buildRevisionComparison'
import {schedule,iso} from '../src/lib/seasonGraph'
export const names={module:'SDS MK4i',k8out:'Kraken X60',pdh:'REV PDH',vrm:'VRM',vh:'VH-109',rio:'roboRIO 2',sb8:'Anderson SB50',rsl:'RSL',ll4:'Limelight 4',breaker8:'Main Breaker',ORBIT_R7_PS12180FR:'PS-12180FR',frame:'G3 · Chassis'}
const colors={module:0x617182,wheel:0x222532,frame:0x8797a8,k8out:0x363943,pdh:0x342c3c,vh:0xe8e6ea,rio:0x444c59,rsl:0xff8912,vrm:0x226d9e,breaker8:0x424450,sb8:0xc3243d,ll4:0x242731,ORBIT_R7_PS12180FR:0x26344a}
export const meshes={},sizes={}
const buf=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0)).buffer
for(const [id,[verts,tris,n]] of Object.entries(G3MESH)){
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
function mesh(key,selected){
 return new T.Mesh(meshes[key],new T.MeshStandardMaterial({color:selected?0xe02082:colors[key],metalness:.36,roughness:.48,side:T.DoubleSide}))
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
 add('sb','sb8',groups[1],-129,-70,66,'מחבר מצבר',{panel:true})
 add('main','breaker8',groups[1],-70,28,85,'מפסק ראשי',{panel:true})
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
export const powered=d=>motor(d)||['ll4','vrm','rio','vh'].includes(d.key)
export const wantsCAN=d=>motor(d)||d.key==='pdh'
export const free=(s,k)=>Array.from({length:k==='ch'?20:40},(_,i)=>i+(k==='ch'?0:1)).filter(i=>s.devices.every(d=>d[k]!==i))
export function checks(s,d){
 const issues=[]
 if(powered(d)&&d.ch==null)issues.push('חסר ערוץ הזנה')
 if(wantsCAN(d)&&d.can==null)issues.push('חסר מזהה CAN')
 if(d.panel){
  const [w,h]=dims(d)
  if(Math.abs(d.x)+w/2>310||Math.abs(d.y)+h/2>305)issues.push('חריגה מגבולות הלוח')
  for(const other of s.devices.filter(o=>o.panel&&o!==d&&o.id!==d.id)){
   const [a,b]=dims(other)
   if(Math.abs(other.x-d.x)<(w+a)/2+3&&Math.abs(other.y-d.y)<(h+b)/2+3)issues.push('התנגשות עם '+other.label)
  }
  if(Math.abs(d.x)+w/2>144&&Math.abs(d.y)+h/2>144)issues.push('כניסה לשטח הסוורב')
 }
 if(d.extra&&!d.panel&&(Math.abs(d.x)>340||Math.abs(d.y)>345||d.z<0))issues.push('מיקום מחוץ לשלדה')
 if(d.pending)issues.push('מיקום התקנה טרם אושר')
 return issues
}
export function dims(d){const [w,h]=sizes[d.key];return d.angle%180?[h,w]:[w,h]}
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
export const fixed=[['bat','sb','הספק'],['sb','main','הספק'],['main','pdh','הספק'],['rio','rsl','חיווי'],['rio','radio','רשת'],['radio','front','רשת לוגית'],['radio','back','רשת לוגית']]
export function renderData(s,id,wires){
 const scene=newScene('G3 · Engineering Lab','local'),assets=new Map()
 const push=(d,obj)=>{
  const p={...newPart('panel'),shape:null,id:d.id,assetId:d.id,position:point(d),rotation:[0,0,d.angle*Math.PI/180],name:d.label,locked:!(d.panel||d.extra)}
  assets.set(d.id,obj);scene.options[0].parts.push(p)
 }
 for(const d of s.devices){
  const obj=new T.Group()
  obj.add(mesh(d.key,d.id===id))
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
  const cable=(a,b,color,z)=>{
   if(!a||!b)return
   const path=new T.CatmullRomCurve3([new T.Vector3(...point(a)),new T.Vector3(a.x/1000,a.y/1000,z),new T.Vector3(b.x/1000,b.y/1000,z),new T.Vector3(...point(b))])
   layers.add(new T.Mesh(new T.TubeGeometry(path,32,.0028,6,false),new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.35})))
  }
  const get=k=>s.devices.find(x=>x.id===k)
  for(const d of s.devices)if(d.ch!=null)cable(get('pdh'),d,0xff6459,.14)
  for(const [a,b] of [...fixed.map(([a,b])=>[a,b])])cable(get(a),get(b),a==='radio'||a==='rio'?0x56d6ff:0xff6459,.15)
  let prev=get('rio')
  for(const d of s.devices.filter(d=>d.can!=null)){cable(prev,d,0x54ffe0,.18);prev=d}
  push({id:'nets',label:'nets',x:0,y:0,z:0,angle:0},layers)
 }
 return {scene,assets}
}
