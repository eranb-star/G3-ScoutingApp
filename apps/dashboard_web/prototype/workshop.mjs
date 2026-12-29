// Reference harness for the G3 sample only. Values are design choices, not sensed hardware.
export const refs={
 'FIRST 2026 · R609–622':'https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf#page=98',
 'REV PDH':'https://docs.revrobotics.com/ion-control/pdh/specs',
 'Kraken X60':'https://docs.wcproducts.com/welcome/electronics/kraken-x60/kraken-x60-%2B-talonfx/overview-and-features/wiring-and-modularity',
 'VH-109':'https://frc-radio.vivid-hosting.net/tech-specs/ports',
 'Limelight 4':'https://docs.limelightvision.io/docs/docs-limelight/getting-started/limelight-4',
 'Power Sonic':'https://www.power-sonic.com/wp-content/uploads/datasheets/ps-12180-12181.pdf',
 'WPILib':'https://docs.wpilib.org/en/stable/docs/zero-to-robot/step-1/basic-robot-wiring.html'
}
const profiles={
 k8out:['Talon FX · #6-32 · עיניות הזנה',10,40,'מפסק מאושר R619'],
 rio:['roboRIO 2 · POWER +/−',18,10,'נתיך ATC/ATO ייעודי · קבוע'],
 vh:['VH-109 · Weidmüller DC 12V · STA',18,10,'נתיך ATC/ATO ייעודי · קבוע'],
 ll4:['LL4 · Weidmüller +/−',18,10,'מפסק מאושר R619'],
 vrm:['VRM · VIN +/−',18,10,'נתיך ATC/ATO · ללא רדיו']
}
const canPort=d=>({rio:'roboRIO · CAN H/L',pdh:'PDH · CAN H/L · WAGO',k8out:'Talon FX · #4-40 · H/L'})[d.key]
const feeds={
 bat:['PS-12180FR · ± · לאמת הדק ועינית','SB50 · צד מצבר ±'],
 sb:['SB50 · צד רובוט +','120A · BAT'],
 main:['120A · AUX','REV-11-1850 · MAIN +']
}
const signal={
 radio:['roboRIO · Ethernet','VH-109 · RIO'],
 front:['VH-109 · AUX1','LL4 · RJ45'],
 back:['VH-109 · AUX2','LL4 · RJ45'],
 rsl:['roboRIO · RSL','AndyMark RSL · לאמת דגם וגשר']
}
export function spec(n,a,b){
 const key=n.type+'-'+n.a+'-'+n.b
 let pair,awg,amps,guard='',count=1
 if(n.type==='power'){
  const [port,g,f,h]=profiles[b.key]||[]
  pair=['PDH · CH '+b.ch+' · WAGO ±',port];awg=g;amps=f;guard=h;count=2
 }else if(n.type==='can'){
  pair=[canPort(a),canPort(b)];guard='זוג שזור · CAN H/L · 22 AWG בדוגמה'
 }else if(n.type==='signal'){
  pair=signal[n.b];guard=n.b==='rsl'?'לבדוק מול הוראות הנורית':'Cat6 · RJ45 · ללא PoE'
 }else{
  pair=n.type==='negative'?['SB50 · צד רובוט −','REV-11-1850 · MAIN −']:feeds[n.a]
  awg=6;count=n.a==='bat'?2:1;guard='ראשי · R609 · מפסק 120A בצד החיובי'
 }
 return {key,pair:pair||[],awg,amps,guard,count}
}
export function path3D(raw){
 if(!raw?.trim())return
 const pts=raw.trim().split(/\r?\n/).map(row=>row.trim().split(/[ ,]+/).map(Number))
 if(pts.length<2||pts.length>120||pts.some((p,i)=>p.length!==3||p.some(v=>!Number.isFinite(v)||Math.abs(v)>2000)||p[2]<0||(i&&p.every((v,j)=>v===pts[i-1][j]))))return
 return pts
}
// Segment/slab intersection with a conservative rectangular envelope.
function hits(p,q,center,half){
 let lo=0,hi=1
 for(let i=0;i<3;i++){
  const v=q[i]-p[i],u=center[i]-p[i]
  if(!v){if(Math.abs(u)>half[i])return false;continue}
  const a=(u-half[i])/v,b=(u+half[i])/v
  lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))
  if(lo>hi)return false
 }
 return true
}
export function survey(raw,s,a,b,sizes){
 const pts=path3D(raw)
 if(!pts||!sizes)return
 const extent=d=>{
  const size=sizes[d.key]
  if(!size)return
  const [x,y,z]=size
  return (d.angle%180?[y,x,z]:size).map(v=>v/2)
 }
 for(const [d,p] of [[a,pts[0]],[b,pts.at(-1)]]){
  const h=extent(d)
  if(!h||!hits(p,p,[d.x,d.y,d.z],h.map(x=>x+8)))return
 }
 if(pts.some(([x,y,z])=>Math.abs(x)>345||Math.abs(y)>345||z<58))return
 const obstacles=s.devices.filter(d=>d.panel&&d.id!==a.id&&d.id!==b.id)
 for(let i=1;i<pts.length;i++){
  const cross=(c,h)=>hits(pts[i-1],pts[i],c,h)
  if((s.zones||[]).some(z=>cross([z.x,z.y,1000],[z.w/2+6,z.h/2+6,1000])))return
  if(obstacles.some(d=>cross([d.x,d.y,d.z],extent(d).map(x=>x+3))))return
 }
 return pts
}
const distance=pts=>pts.slice(1).reduce((mm,p,i)=>mm+Math.hypot(...p.map((v,j)=>v-pts[i][j])),0)
export const signature=(n,a,b)=>JSON.stringify([n.points,...[a,b].map(d=>[d.key,d.x,d.y,d.z,d.angle,d.ch,d.can])])
export function copper(awg,mm,temp){
 const diameter=.127*92**((36-awg)/39)
 return .01724*(mm/1000)/(Math.PI*diameter**2/4)*(1+.00393*(temp-20))
}
const pos=x=>Number.isFinite(+x)&&+x>0
const nonneg=x=>x!=null&&String(x).trim()!==''&&Number.isFinite(+x)&&+x>=0
export function analyze(s,plan,sizes){
 const byId=Object.fromEntries(s.devices.map(d=>[d.id,d]))
 const env=s.conditions||{}
 const rows=plan.map(n=>{
  const a=byId[n.a],b=byId[n.b],profile=spec(n,a,b)
  const sig=signature(n,a,b),saved=s.wires?.[profile.key]
  const stale=!!saved&&saved.sig!==sig
  const data=stale?{}:saved||{}
  const errors=[]
  if(stale)errors.push('הנתיב או ההקצאה השתנו · למדוד מחדש')
  if(!n.points)errors.push(n.reason)
  if(!profile.pair[0]||!profile.pair[1])errors.push('חסר מפרט מחבר')
  if(n.type==='power'&&(!Number.isInteger(b.ch)||b.ch<0||b.ch>19||s.devices.some(d=>d!==b&&d.ch===b.ch)))errors.push('ערוץ תפוס או מחוץ לפרופיל 0–19')
  const xyz=survey(data.xyz,s,a,b,sizes)
  if(data.xyz?.trim()&&!xyz)errors.push('בדקו נקודות קצה, גובה מעל הלוח, שטח אסור וחציית רכיבים')
  const min=xyz?Math.ceil(distance(xyz)):n.mm
  if(!pos(data.mm)||+data.mm<min)errors.push('למדוד אורך מלא של לפחות '+min+' מ״מ או לבדוק מחדש את התוואי')
  if(!nonneg(data.slack))errors.push('חסרה רזרבה')
  if(!data.ends?.trim())errors.push('חסר זיהוי פיזי של המחברים')
  if(!data.mechanical)errors.push('לבדוק תנועה, עיגון וכיפוף')
  if(!data.electrical)errors.push('לבדוק זיהוי גידים, קצוות והגנה')
  const length=pos(data.mm)&&nonneg(data.slack)?+data.mm + +data.slack:null
  const resistance=profile.awg&&length&&pos(env.temp)&&env.temp<=120?copper(profile.awg,length*profile.count,+env.temp):null
  if(profile.amps){
   if(!pos(data.current))errors.push('חסר זרם כניסה בתרחיש')
   else if(+data.current>profile.amps)errors.push('זרם התרחיש מעל הגנה מוצעת')
   if(!pos(data.minV))errors.push('חסר מתח סף לצרכן')
  }
  return {...n,...profile,a,b,xyz,sig,stale,data,errors,length,resistance}
 })
 const branches=rows.filter(r=>r.amps),feeds=rows.filter(r=>r.awg&&!r.amps)
 const total=branches.length&&branches.every(r=>pos(r.data.current))?branches.reduce((i,r)=>i+Number(r.data.current),0):null
 const common=total&&feeds.length===4&&feeds.every(r=>r.resistance)&&nonneg(env.contact)?total*(feeds.reduce((v,r)=>v+r.resistance,0)+env.contact/1000):null
 for(const r of rows){
  const current=r.amps?+r.data.current:total
  if(current&&r.resistance){
   r.drop=r.resistance*current;r.watts=r.drop*current
   if(r.amps&&common!=null&&pos(env.volts)){
    r.voltage=env.volts-common-r.drop
    if(r.voltage<+r.data.minV)r.errors.push('מתח מחושב מתחת לסף')
   }
  }
 }
 const warnings=[]
 if(!pos(env.volts)||common==null||!branches.length)warnings.push('חסרים נתוני עומס, מתח, טמפרטורה או מדידות הקו הראשי')
 if(total>120)warnings.push('סכום הזרמים בתרחיש מעל 120A · לבדוק פרופיל זמן וזרם')
 if(rows.some(r=>r.errors.length))warnings.push('נשארו מקטעים לבדיקה')
 return {rows,total,common,warnings}
}
