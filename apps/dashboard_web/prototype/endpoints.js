import {wago} from './housings'
const rev='https://docs.revrobotics.com/ion-control/pdh/overview'
const wcp='https://docs.wcproducts.com/welcome/electronics/kraken-x60/kraken-x60-%2B-talonfx/overview-and-features/wiring-and-modularity'
const ll='https://docs.limelightvision.io/docs/docs-limelight/getting-started/limelight-4'
const power='https://www.power-sonic.com/wp-content/uploads/datasheets/ps-12180-12181.pdf'
const sc='https://downloads.limelightvision.io/documents/systemcore_datasheet.pdf'
const round=n=>Math.round(n*100)/100
// Separate nominal STL aperture centres from measured cable exits. Never infer
// polarity from X or apply unregistered model offsets to a saved path.
export function pdApertures(ch){
 if(!Number.isInteger(ch)||ch<0||ch>23)return []
 const i=ch<10?9-ch:ch-10
 const x=ch>=20?57.21+7*(ch-20):(ch<10?-95.69:-96.39)+7.5*i+(i>=10?2.3:0)
 return [0,1].map(k=>[round(x+k*(ch>=20?3.5:7.5)),ch<10?53.06:ch<20?-53.06:-53.01,ch>=20?-9.93:-6.87])
}
export function describe(r,e,i,by){
 if(e.key.startsWith('split:'))return {kind:'פיצול מבודד בצמה',verify:e.basis,local:[]}
 const d=by[e.id],p=r.fit.ends[i],motor=r.fit.axes[i],ch=Number(e.key?.split(':ch')[1])
 let kind='ממשק רכיב',verify='נדרש שרטוט של גרסת הרכיב',url,local=[],lug
 if(d.key==='rsl'){
  kind='AndyMark am-3583 · הדקי להב'
  url='https://andymark.com/products/robot-signal-light'
  verify='מרכזי קצות הלהבים לפי מודל הייחוס 20630000. יש לאמת גרסה, סימון ובידוד.'
 }else if(motor){
  kind='עיניות · Kraken X60'
  const can=r.type==='can'
  lug=can?{sku:'130452',hole:3.02,length:20.5,stud:'#4-40'}:{sku:'323059',hole:3.68,length:18.77,stud:'#6-32'}
  url=wcp
  verify='צירי הברגים מהמודל. יש לבדוק מידות לחיצה, רוחב, בידוד, כיוון ומרווח למברג. אין להסיק קוטביות לפי צד.'
 }else if(p){
  kind=p.sku;url=p.url;verify='מעטפת ייחוס. יש לאמת עומק הכנסה, כיוון ומק״ט.'
 }else if(d.key==='pdh'){
  const family=wago(r.type==='can'?'CAN':Number.isInteger(ch)?'CH '+ch:'MAIN')
  kind='הדק מובנה · WAGO '+family.series
  url=rev;local=pdApertures(ch)
  verify='אומדן פתחי המוליכים במודל PDH. לאמת מספור וקוטביות מול הסימון והגישה לידית.'
 }else if(d.key==='encoder'||d.key==='imu'){
  kind='צמה מובנית · '+(d.key==='imu'?'Pigeon 2':'CANcoder')
  verify='בדקו את גרסת הצמה, האורך עד הפיצול ומקום החיבור לזוג הבא.'
 }else if(d.key==='sb8'){
  kind='Anderson SB50';verify='נדרשת התאמת מפתח, כיוון, מגעים ושטח משיכה לזוג המחובר.'
 }else if(d.key==='breaker8'||d.id==='bat'){
  kind=d.id==='bat'?'PS-12180FR · עינית':'מפסק ראשי · עינית'
  if(d.id==='bat')url=power
  verify='לאמת סוג הדק, כיוון עינית, כיסוי ומרחב כלי.'
 }else if(d.key==='ll4'){
  kind='Limelight 4 · הזנה נפרדת';url=ll;verify='לאמת סדר הדקים והידוק.'
 }else if(d.id==='radio'||d.key==='vrm'||d.key==='rio'||d.key==='systemcore'||d.key==='rsl'){
  kind=d.label+' · '+r.pair[i]
  verify=e.basis||'לאמת מק״ט וכיוון כניסת המוליך'
  if(d.key==='systemcore')url=sc
 }
 return {kind,verify,url,lug,local}
}
