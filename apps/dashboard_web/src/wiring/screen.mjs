import {mainWindow} from './duty.mjs'
// Manufacturer point checks only. Never interpolate or infer a safe pulse.
const curves={
 rev:[[1.35,30,1800],[2,5,60]],
 glow:[[1.35,.75,600],[2,.15,5],[3.5,.08,.5],[6,null,.1]]
}
export function trip(family,ratio,duration){
 if(family==='main'){
  const range=mainWindow(120*ratio)
  if(!range)return 'מחוץ לטווח הקריאה 150%–600% · זמן ניתוק לא ידוע'
  return 'תחום משוער מסדרת 180 · '+range.join('–')+' שנ׳ · '+(duration>=range[1]?'משך מעבר לתחום':duration>=range[0]?'ייתכן ניתוק':'מתחת לתחום הקריאה · לא מבטיח החזקה')
 }
 const hit=curves[family]?.find(([x])=>Math.abs(x-ratio)<1e-8)
 if(!hit)return 'אין נקודת יצרן מדויקת ביחס הזה · אין תחזית ניתוק'
 const [,lo,hi]=hit
 return (lo==null?'עד '+hi:lo+'–'+hi)+' שנ׳ · '+(duration>=hi?'משך הגיע לגבול העליון או עבר אותו':lo!=null&&duration<lo?'קצר מהגבול התחתון בבדיקת היצרן':'ייתכן ניתוק במהלך השיא')
}
export function pulse(row,env,sum){
 const d=row.data
 const peak=row.amps?Number(d.peak):sum
 if(!(peak>0&&env.seconds>0&&row.resistance))return
 const i=peak,secs=+env.seconds
 const energy=i*i*row.resistance*secs
 // Copper volume in mm³ times nominal density g/mm³.
 const area=Math.PI*(.127*92**((36-row.awg)/39))**2/4
 const cap=area*row.length*row.count*.00896*.385
 const rise=(1+.00393*(env.temp-20))*Math.expm1(.00393*energy/(cap*(1+.00393*(env.temp-20))))/.00393
 const rating=row.amps||120
 const family=row.guard.startsWith('REV-')?'rev':row.amps?'glow':'main'
 return {i,energy,rise,ratio:i/rating,drop:i*row.resistance,trip:d.protection===family&&+d.rating===rating?trip(family,i/rating,secs):'אין התאמה מאומתת לדגם הייחוס',family}
}
const diff=(a,b)=>a.map((v,i)=>v-b[i])
const len=a=>Math.hypot(...a)
const dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0)
export function sweep(row,s,sizes,validate){
 const {xyz,data:d,a,b,length}=row
 if(!xyz||!length||!d.mode)return
 const pivot=Number(d.anchor)-1
 const rotate=d.mode.startsWith('turn')
 const [h,v]=d.mode==='turnX'?[1,2]:d.mode==='turnY'?[2,0]:[0,1]
 const center=[d.cx,d.cy,d.cz]
 const loc=[b.x,b.y,b.z]
 const inputs=rotate?[center[h],center[v],d.degrees]:[d.dx,d.dy,d.dz]
 if(!Number.isInteger(pivot)||pivot<1||pivot>=xyz.length||inputs.some(x=>x==null||x===''||!Number.isFinite(+x))||!(d.radius>0&&d.od>0))return
 const [x,y,z]=inputs.map(Number)
 const axis=rotate?Math.abs(z)*Math.PI/180:0
 const reach=rotate?Math.max(...xyz.slice(pivot).map(p=>Math.hypot(p[h]-x,p[v]-y)),Math.hypot(loc[h]-x,loc[v]-y)):0
 const travel=rotate?reach*axis:Math.hypot(x,y,z)
 const steps=Math.max(1,Math.ceil(travel/2),Math.ceil(axis*180/Math.PI))
 if(steps>3000||travel===0)return
 const frames=[]
 let max=0,min=Infinity,first=null,tight=null,body=null,taut=null
 const half=o=>{
  if(o.bounds)return o.bounds.map(n=>n/2)
  const [x,y,z]=sizes[o.key]
  return (o.angle%180?[y,x,z]:[x,y,z]).map(n=>n/2)
 }
 const fixed=s.devices.filter(o=>o.panel&&o.id!==b.id).map(o=>({id:o.id,pos:[o.x,o.y,o.z],box:half(o)}))
 const [left,right]=row.fit?.ends||[]
 let connector=null
 const base=half(b)
 for(let j=0;j<=steps;j++){
  const t=j/steps,angle=z*t*Math.PI/180,c=Math.cos(angle),sn=Math.sin(angle)
  const move=p=>{
   if(!rotate)return p.map((v,k)=>v+t*inputs[k])
   const q=[...p]
   q[h]=x+(p[h]-x)*c-(p[v]-y)*sn
   q[v]=y+(p[h]-x)*sn+(p[v]-y)*c
   return q
  }
  const p=xyz.map((v,k)=>k>=pivot?move(v):v)
  const [bx,by,bz]=move([b.x,b.y,b.z])
  const box=[...base]
  if(rotate){
   box[h]=base[h]*Math.abs(c)+base[v]*Math.abs(sn)
   box[v]=base[h]*Math.abs(sn)+base[v]*Math.abs(c)
  }
  const end={...b,x:bx,y:by,z:bz,sweepBox:box}
  const centerAt=[bx,by,bz]
  if(!body){
   const hit=fixed.find(o=>o.pos.every((val,i)=>Math.abs(val-centerAt[i])<=box[i]+o.box[i]))
   if(hit)body={t,id:hit.id}
  }
  const segments=p.slice(1).map((v,k)=>diff(v,p[k]))
  if(right&&connector==null){
   const corners=right.corners.map(move)
   const lo=[0,1,2].map(i=>Math.min(...corners.map(q=>q[i])))
   const hi=[0,1,2].map(i=>Math.max(...corners.map(q=>q[i])))
   const overlaps=(pos,size)=>pos.every((v,i)=>v+size[i]>=lo[i]&&v-size[i]<=hi[i])
   if(fixed.some(o=>overlaps(o.pos,o.box))||left&&[0,1,2].every(i=>Math.max(...left.corners.map(q=>q[i]))>=lo[i]&&Math.min(...left.corners.map(q=>q[i]))<=hi[i]))connector=t
  }
  if(left&&connector==null&&[0,1,2].every(i=>Math.max(...left.corners.map(q=>q[i]))>=centerAt[i]-box[i]&&Math.min(...left.corners.map(q=>q[i]))<=centerAt[i]+box[i]))connector=t
  if(tight==null){
   const last=segments.at(-1)
   const dir=right&&diff(move(right.axis),move([0,0,0]))
   if(left&&dot(segments[0],left.axis)<.99999*len(segments[0])||right&&-dot(last,dir)<.99999*len(last))tight=t
  }
  const mm=segments.reduce((q,v)=>q+len(v),0)
  if(mm>length&&taut==null)taut=t
  if(j%Math.ceil(steps/100)===0||j===steps)frames.push({t,p,mm,centerAt,box})
  max=Math.max(max,mm);min=Math.min(min,mm)
  if(first==null&&!validate(p.map(v=>v.join(' ')).join('\n'),s,a,end,sizes,+d.od/2))first=t
  let previous=left?.rigid||0
  for(let k=0;k<segments.length;k++){
   const u=segments[k],v=segments[k+1]
   const tan=v?Math.tan(Math.acos(Math.max(-1,Math.min(1,dot(u,v)/(len(u)*len(v)))))/2)*Number(d.radius):0
   if(tight==null&&(!Number.isFinite(tan)||previous+tan+(v?0:right?.rigid||0)>len(u)+1e-6))tight=t
   previous=tan
  }
 }
 return {steps:steps+1,min,max,slack:length-max,first,tight,body,taut,frames,...(row.fit?{connector}:{})}
}
