// Manufacturer point checks only. Never interpolate or infer a safe pulse.
const curves={
 rev:[[1.35,30,1800],[2,5,60]],
 glow:[[1.35,.75,600],[2,.15,5],[3.5,.08,.5],[6,null,.1]]
}
export function trip(family,ratio,duration){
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
 const rotate=d.mode==='turn'
 const inputs=rotate?[d.cx,d.cy,d.degrees]:[d.dx,d.dy,d.dz]
 if(!Number.isInteger(pivot)||pivot<1||pivot>=xyz.length||inputs.some(x=>x==null||x===''||!Number.isFinite(+x))||!(d.radius>0&&d.od>0))return
 const [x,y,z]=inputs.map(Number)
 const axis=rotate?Math.abs(z)*Math.PI/180:0
 const reach=rotate?Math.max(...xyz.slice(pivot).map(p=>Math.hypot(p[0]-x,p[1]-y)),Math.hypot(b.x-x,b.y-y)):0
 const travel=rotate?reach*axis:Math.hypot(x,y,z)
 const steps=Math.max(1,Math.ceil(travel/2),Math.ceil(axis*180/Math.PI))
 if(steps>3000||travel===0)return
 let max=0,min=Infinity,first=null,tight=null
 for(let j=0;j<=steps;j++){
  const t=j/steps,angle=z*t*Math.PI/180,c=Math.cos(angle),sn=Math.sin(angle)
  const move=p=>rotate?[x+(p[0]-x)*c-(p[1]-y)*sn,y+(p[0]-x)*sn+(p[1]-y)*c,p[2]]:p.map((v,k)=>v+t*inputs[k])
  const p=xyz.map((v,k)=>k>=pivot?move(v):v)
  const [bx,by,bz]=move([b.x,b.y,b.z])
  const end={...b,x:bx,y:by,z:bz}
  const segments=p.slice(1).map((v,k)=>diff(v,p[k]))
  const mm=segments.reduce((q,v)=>q+len(v),0)
  max=Math.max(max,mm);min=Math.min(min,mm)
  if(first==null&&!validate(p.map(v=>v.join(' ')).join('\n'),s,a,end,sizes,+d.od/2))first=t
  let previous=0
  for(let k=0;k<segments.length;k++){
   const u=segments[k],v=segments[k+1]
   const tan=v?Math.tan(Math.acos(Math.max(-1,Math.min(1,dot(u,v)/(len(u)*len(v)))))/2)*Number(d.radius):0
   if(tight==null&&(!Number.isFinite(tan)||previous+tan>len(u)))tight=t
   previous=tan
  }
 }
 return {steps:steps+1,min,max,slack:length-max,first,tight}
}
