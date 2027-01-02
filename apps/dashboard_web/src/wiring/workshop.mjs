// Reference harness for the G3 sample only. Values are design choices, not sensed hardware.
import {revised} from './rebase.mjs'
import {cycle} from './duty.mjs'
import {terminals,validatePins} from './terminals.mjs'
import {pulse,sweep} from './screen.mjs'
export const refs={
 'REV ATO':'https://www.revrobotics.com/content/docs/REV-11-1860-1863-DS.pdf',
 'ATO Smart Glow':'https://www.littelfuse.com/assetdocs/littelfuse-smart-glow-ato-blade-datasheet?assetguid=f0588e47-da36-4c89-83b9-08ae86daf931',
 'Bussmann BIF 2065 · Rev A':'https://4donline.ihs.com/images/VipMasterIC/IC/COOI/COOIS08973/COOIS08973-1.pdf?hkey=CECEF36DEECDED6468708AAF2E19C0C6',
 'FIRST R709':'https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf#page=106',
 'Eaton CB185':'https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/data-sheets/bus-ele-ds-2065-180-hi-amp.pdf',
 'SB50':'https://www.andersonpower.com/content/dam/app/ecommerce/product-pdfs/DS-SB50.pdf',
 'Zippy 817':'https://www.adafruit.com/product/817',
 'QT50CM':'https://cdn-shop.adafruit.com/product-files/2168/C2917.pdf',
 'CTRE CAD':'https://github.com/CrossTheRoadElec/Device-CADs',
 'FIRST 2026 · R609–622':'https://firstfrc.blob.core.windows.net/frc2026/Manual/2026GameManual.pdf#page=98',
 'roboRIO 2':'https://www.ni.com/docs/en-US/bundle/roborio-20-umanual/page/pinouts.html',
 'AndyMark am-3583':'https://andymark.com/products/robot-signal-light',
 'REV terminals':'https://docs.revrobotics.com/ion-control/pdh/overview',
 'REV PDH':'https://docs.revrobotics.com/ion-control/pdh/specs',
 'Kraken X60':'https://docs.wcproducts.com/welcome/electronics/kraken-x60/kraken-x60-%2B-talonfx/overview-and-features/wiring-and-modularity',
 'VH-109':'https://frc-radio.vivid-hosting.net/tech-specs/ports',
 'Limelight 4':'https://docs.limelightvision.io/docs/docs-limelight/getting-started/limelight-4',
 'Power Sonic':'https://www.power-sonic.com/wp-content/uploads/datasheets/ps-12180-12181.pdf',
 'WPILib':'https://docs.wpilib.org/en/stable/docs/zero-to-robot/step-1/basic-robot-wiring.html'
}
const profiles={
 encoder:['CANcoder · VIN/GND · לאמת גרסת חוטים',18,5,'נתיך ATC/ATO מוצע'],
 imu:['Pigeon 2 · זוג הזנה 22 AWG מקורי',18,5,'נתיך ATC/ATO מוצע'],
 range:['CANrange · Weidmüller V+/V−',18,5,'נתיך ATC/ATO מוצע'],
 di:['CANdi · Weidmüller V+/V−',18,5,'נתיך ATC/ATO מוצע'],
 led:['CANdle · VIN ± 18 AWG · עומס פס בנפרד',18,10,'נתיך ATC/ATO מוצע'],
 k8out:['Talon FX · #6-32 · עיניות הזנה',10,40,'REV-11-1863 · R619'],
 systemcore:['Systemcore · PWR/BRIDGE 3+ 4−',null,null,'לאמת הגנה וחתך לפי המפרט וחוקי העונה'],
 vh2:['VH-109 V2 · DC',null,null,'אימות זרם והגנה · ללא PoE בתכנון'],
 rio:['roboRIO 2 · POWER +/−',18,10,'נתיך ATC/ATO ייעודי · קבוע'],
 vh:['VH-109 · Weidmüller DC 12V · STA',18,10,'נתיך ATC/ATO ייעודי · קבוע'],
 ll4:['LL4 · Weidmüller +/−',18,10,'REV-11-1860 · R619'],
 vrm:['VRM · VIN +/−',18,10,'נתיך ATC/ATO · ללא רדיו']
}
const canPort=d=>({systemcore:'S0 · 1 H / 2 L · 120 Ω',encoder:'CANcoder · CANH/L · לפי גרסה',imu:'Pigeon 2 · H/L',bus:'CANivore · Weidmüller H/L',range:'CANrange · Weidmüller H/L',di:'CANdi · Weidmüller H/L IN/OUT',led:'CANdle · 22 AWG H/L',rio:'roboRIO · CAN H/L',pdh:'PDH · CAN H/L · WAGO 2601 (latching)',k8out:'Talon FX · #4-40 · H/L'})[d.key]
const feeds={
 bat:['PS-12180FR · ± · לאמת הדק ועינית','SB50 · צד מצבר ± · אדום 992G1 · 5900 ל־6 AWG, לאמת בית ומפתח'],
 sb:['SB50 · צד רובוט +','120A · BAT'],
 main:['120A · AUX','REV-11-1850 · WAGO 2616 MAIN +']
}
const signal={
 radio:['roboRIO · Ethernet','VH-109 · RIO'],
 front:['VH-109 · AUX1','LL4 · RJ45'],
 back:['VH-109 · AUX2','LL4 · RJ45'],
 rsl:['roboRIO · RSL','AndyMark am-3583 · לאמת סימונים מול הדגם']
}
export function spec(n,a,b){
 const key=n.type+'-'+n.a+'-'+n.b
 let pair,awg,amps,guard='',count=1
 if(n.type==='power'){
  const [port,g,f,h]=profiles[b.key]||[]
  pair=['PDH · CH '+b.ch+' · WAGO 2606 ±',port];awg=g;amps=f;guard=h;count=2
  if(Number.isInteger(b.ch)&&b.ch>=20&&b.ch<=23){
   pair[0]='PDH CH '+b.ch+' · low current'
   guard=f<=15&&h?.includes('ATC/ATO')?h.replace('ATC/ATO','ATM/APM'):'נדרשת בדיקת התאמה לערוץ זרם נמוך'
  }
 }else if(n.type==='can'){
  pair=[canPort(a),canPort(b)];guard='זוג שזור · CAN H/L · 22 AWG בדוגמה'
 }else if(n.type==='signal'){
  if(b.key==='bus'){pair=['roboRIO · USB Host','CANivore · USB-C'];guard='USB data · רשת נפרדת, לבדוק תקציב USB וסיומות'}
  else if(b.key==='beam'||b.key==='limit'){
   pair=[b.emitter?'אספקת חיישן נדרשת · מקור טרם אומת':'RIO · DIO '+b.dio,b.key==='limit'?'Zippy · COM / NO או NC לפי תכנון':b.emitter?'2168 · TX V+/GND':'2168 · RX OUT/GND/V+']
   guard='אימות רמות לוגיות, הזנה ומיפוי פינים לפני חיבור'
  }else{pair=signal[n.b];guard=n.b==='rsl'?'לבדוק מול הוראות הנורית':'Cat6 · RJ45 · ללא PoE'}
 }else{
  pair=n.type==='negative'?['SB50 · צד רובוט −','REV-11-1850 · WAGO 2616 MAIN −']:feeds[n.a]
  awg=6;count=n.a==='bat'?2:1;guard='ראשי · R609 · מפסק 120A בצד החיובי'
 }
 if(pair&&a.key==='systemcore')pair=[pair[0]?.replace('roboRIO','Systemcore').replace('DIO','Smart I/O'),pair[1]]
 if(pair&&b.key==='vh2'&&n.type==='signal')pair=[pair[0],'VH-109 V2 · ROBOT']
 if(pair&&a.key==='vh2')pair=['VH-109 V2 · '+n.tag,pair[1]]
 return {key,pins:terminals(n,a,b),pair:pair||[],awg,amps,guard,count}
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
export function survey(raw,s,a,b,sizes,rad=3){
 const pts=path3D(raw)
 if(!pts||!sizes)return
 const extent=d=>{
  if(d.bounds)return d.bounds.map(v=>v/2)
  const size=sizes[d.key]
  if(!size)return
  const [x,y,z]=size
  return (d.angle%180?[y,x,z]:size).map(v=>v/2)
 }
 for(const [d,p] of [[a,pts[0]],[b,pts.at(-1)]]){
  const h=d.sweepBox||extent(d)
  if(!h||!hits(p,p,[d.x,d.y,d.z],h.map(x=>x+8)))return
 }
 if(pts.some(([x,y,z])=>Math.abs(x)>(s.deck?s.deck.w/2-rad:345)||Math.abs(y)>(s.deck?s.deck.h/2-rad:345)||z<58+rad))return
 const obstacles=s.devices.filter(d=>d.panel&&d.id!==a.id&&d.id!==b.id)
 for(let i=1;i<pts.length;i++){
  const cross=(c,h)=>hits(pts[i-1],pts[i],c,h)
  if((s.zones||[]).some(z=>cross([z.x,z.y,1000],[z.w/2+rad+3,z.h/2+rad+3,1000])))return
  if(obstacles.some(d=>cross([d.x,d.y,d.z],extent(d).map(x=>x+rad))))return
 }
 return pts
}
const distance=pts=>pts.slice(1).reduce((mm,p,i)=>mm+Math.hypot(...p.map((v,j)=>v-pts[i][j])),0)
export const signature=(n,a,b)=>JSON.stringify([n.points,...[a,b].map(d=>[d.key,d.x,d.y,d.z,d.angle,d.ch,d.can,d.dio,d.network,...(d.identity?[d.identity,d.bounds,d.pose]:[])])])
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
  const partial=a.edge||b.edge
  const data=stale?revised(saved,n,a,b):saved||(n.mm&&!partial?{mm:Math.ceil(n.mm+Math.abs(a.z-61)+Math.abs(b.z-61)),estimated:true}:{})
  const errors=validatePins({...profile,data})
  if(profile.awg&&!data.protection)errors.push('נדרש זיהוי הגנה בפועל')
  if(profile.amps&&+data.rating!==profile.amps)errors.push('דירוג בפועל חסר או שונה מפרופיל הייחוס')
  if(profile.awg&&(!pos(data.gauge)||Number(data.gauge)!==profile.awg))errors.push('עובי גיד לא אומת מול פרופיל הייחוס')
  if(profile.awg&&(!pos(data.rating)||!profile.amps&&+data.rating!==120))errors.push('לא אומת דירוג הגנה')
  if(profile.awg&&data.protection&&data.protection!==(profile.amps?profile.guard.startsWith('REV-')?'rev':'glow':'main'))errors.push('עקומת הייחוס אינה מתאימה לדגם הנבחר')
  if(b.key==='beam')errors.push('אימות מקור מתח, משיכה, כיוון וטווח הקרן')
  if(b.key==='bus')errors.push('יש לאמת עומס USB וסיומות ברשת המשנית')
  if(data.estimated)errors.push('אורך משוער · נדרשת מדידה חוזרת')
  if(stale)errors.push('הנתיב או ההקצאה השתנו · למדוד מחדש')
  if(partial&&(!saved||stale||data.estimated))errors.push('עד שפת הלוח בלבד · נדרשת מדידת אורך מלא למנוע')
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
  const length=(!partial||saved&&!stale&&!data.estimated)&&pos(data.mm)&&nonneg(data.slack)?+data.mm + +data.slack:null
  const resistance=profile.awg&&n.points&&(!data.xyz?.trim()||xyz)&&length&&(!data.gauge||+data.gauge===profile.awg)&&pos(env.temp)&&env.temp<=120?copper(profile.awg,length*profile.count,+env.temp):null
  if(profile.amps){
   if(!pos(data.current))errors.push('חסר זרם כניסה בתרחיש')
   else if(+data.current>profile.amps)errors.push('זרם התרחיש מעל הגנה מוצעת')
   if(!pos(data.minV))errors.push('חסר מתח סף לצרכן')
  }
  return {...n,...profile,a,b,xyz,sig,stale,data,errors,length,resistance}
 })
 const used=new Map()
 for(const row of rows)for(const pair of row.data.pins||[]){
  for(const [side,d] of [row.a,row.b].entries()){
   const name=pair?.[side]?.trim().toUpperCase()
   if(!name)continue
   const key=d.id+'|'+name
   const other=used.get(key)
   if(other&&other!==row){
    const error='סימון הדק חוזר במקטע נוסף · '+key
    other.errors.push(error);row.errors.push(error)
   }
   used.set(key,row)
  }
 }
 const branches=rows.filter(r=>r.amps),feeds=rows.filter(r=>r.awg&&!r.amps)
 const complete=!s.devices.some(d=>profiles[d.key]&&(d.ch==null||!branches.some(r=>r.b.id===d.id)))
 const total=complete&&branches.length&&branches.every(r=>pos(r.data.current))?branches.reduce((i,r)=>i+Number(r.data.current),0):null
 const common=total&&feeds.length===4&&feeds.every(r=>r.resistance)&&nonneg(env.contact)?total*(feeds.reduce((v,r)=>v+r.resistance,0)+env.contact/1000):null
 for(const r of rows){
  const current=r.amps?+r.data.current:total
  if(current&&r.resistance){
   const extra=r.amps&&nonneg(r.data.contacts)?r.data.contacts/1000:0
   r.drop=(r.resistance+extra)*current;r.watts=r.drop*current
   if(r.amps&&!nonneg(r.data.contacts))r.errors.push('חסרה התנגדות מגעי ענף · הנפילה לנחושת בלבד')
   if(r.amps&&common!=null&&pos(env.volts)){
    r.voltage=env.volts-common-r.drop
    if(r.voltage<+r.data.minV)r.errors.push('מתח מחושב מתחת לסף')
   }
  }
 }
 const peak=complete&&branches.length&&branches.every(r=>pos(r.data.peak))?branches.reduce((sum,r)=>sum+Number(r.data.peak),0):null
 const peakDrop=peak&&feeds.length===4&&feeds.every(r=>r.resistance)&&nonneg(env.contact)?peak*(feeds.reduce((v,r)=>v+r.resistance,0)+env.contact/1000):null
 for(const r of rows){
  r.motion=sweep(r,s,sizes,survey)
  if(r.data.mode&&!r.motion)r.errors.push('חסרים תוואי או נתוני תנועה תקינים')
  if(r.motion?.body)r.errors.push('חפיפת מעטפת יעד עם '+r.motion.body.id+' ב־'+Math.round(100*r.motion.body.t)+'%')
  if(r.motion?.first!=null)r.errors.push('התנגשות או יציאה ממעטפת התכנון')
  if(r.motion?.tight!=null)r.errors.push('אין מקום לרדיוס הכיפוף המבוקש')
  if(r.motion?.slack<0)r.errors.push('הצמה קצרה לאורך המהלך')
  if(!r.awg)continue
  r.pulse=pulse(r,env,peak)
  if(!r.pulse){r.errors.push('חסרים נתוני שיא או אורך ונתוני נחושת');continue}
  if(r.pulse.ratio>1)r.errors.push('שיא מעל הדירוג · לבדוק זמן ניתוק')
  if(r.amps&&+r.data.current>+r.data.peak)r.errors.push('זרם השיא נמוך מזרם העבודה · בדקו את התרחיש')
  if(r.amps&&peakDrop!=null&&pos(env.peakV)){
   r.peakLoad=env.peakV-peakDrop-r.pulse.drop-(nonneg(r.data.contacts)?r.data.contacts/1000*r.pulse.i:0)
   if(r.peakLoad<+r.data.minV)r.errors.push('מתח שיא מתחת לסף')
  }
  if(!pos(r.data.insulation))r.errors.push('נדרשת מגבלת טמפרטורה של המכלול')
  else if(r.pulse.rise+Number(env.temp)>=Number(r.data.insulation))r.errors.push('חריגה תרמית באומדן ללא קירור')
 }
 const groups=cycle(rows,env,total,peak)
 const warnings=[]
 if(!groups.length||groups.some(g=>g.missing))warnings.push('חסרים נתוני מחזורים, עומסים או חתכי גידים מאומתים')
 if(s.devices.some(d=>d.logical||d.pending))warnings.push('רכיבים במצב תכנון אינם מאומתים')
 if(s.devices.some(d=>profiles[d.key]&&d.ch==null))warnings.push('צרכנים ללא הזנה · הזרם הכולל חלקי')
 if(!peak||!pos(env.peakV)||!pos(env.seconds))warnings.push('תרחיש השיא אינו מלא')
 if(peak>120)warnings.push('שיא מעל דירוג מפסק ראשי · יש לבדוק עקומת דגם בפועל')
 if(!pos(env.volts)||common==null||!branches.length)warnings.push('חסרים נתוני עומס, מתח, טמפרטורה או מדידות הקו הראשי')
 if(total>120)warnings.push('סכום הזרמים בתרחיש מעל 120A · לבדוק פרופיל זמן וזרם')
 if(rows.some(r=>r.errors.length))warnings.push('נשארו מקטעים לבדיקה')
 return {rows,total,common,warnings,peak,peakDrop,groups}
}
