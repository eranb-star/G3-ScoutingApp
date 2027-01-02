import {layout} from './bends'
import {cadEnvelope} from './model'
import {audit} from './connectorFit'
import {port,detail,crossings} from './harness'
import {seed,groups,checks,sizes,meshes,dims,powered,wantsCAN,names,corners} from './model'
import {makePlan} from '../src/wiring/routes.mjs'

export const layers={all:'הכול',power:'חשמל',can:'CAN',lan:'Ethernet',aux:'אותות',none:'ללא חיווט'}
export const paint={power:'#ff695b',can:'#3aefbd',lan:'#50b7ff',aux:'#ffcd58'}
const firstFree=(used,n,offset=0)=>Array.from({length:n},(_,i)=>i+offset).find(i=>!used.includes(i))
export function start(){
 const s=seed()
 for(const d of s.devices){
  if(['rio','radio','vrm'].includes(d.id))d.ch={rio:20,radio:21,vrm:22}[d.id]
  if(d.id==='DFL')Object.assign(d,{can:12,ch:2})
  if(d.id==='sb')Object.assign(d,{mated:true,label:'SB50 × 2'})
  if(d.id==='bat')d.label='PS-12180FR'
  if(d.id==='radio')d.label='VH-109'
  if(d.id==='rio')d.label='roboRIO 2'
  if(d.id==='pdh')d.label='REV PDH'
  if(d.id==='front'||d.id==='back')Object.assign(d,{extra:true,x:d.id==='front'?35:-35})
 }
 for(const [i,c] of corners.entries()){
  let x=232,y=-236
  for(let j=0;j<i;j++) [x,y]=[-y,x]
  s.devices.push({key:'encoder',id:'E'+c,label:'CANcoder · '+c,group:groups[0],parent:c,x,y,z:159,angle:i*90,can:20+i,ch:8+i})
 }
 s.devices.push({key:'imu',id:'imu',label:'Pigeon 2',group:groups[2],panel:true,x:83,y:86,z:65,angle:0,ch:12,can:3})
 return layout(s)
}
export const editable=d=>d&&(d.panel||d.extra)&&!d.parent
export function issue(s,d){
 if(!d)return []
 // The lab assigns LAN ports separately and reports missing links in the cable list.
 const errors=checks(s,d,22).filter(e=>!e.includes('טרם נקבע חיבור רשת')&&!e.startsWith('חסר ערוץ הזנה')&&!e.startsWith('חסר מזהה CAN'))
 const height=o=>o[cadEnvelope]?.size[2]??sizes[o.key][2]
 if(d.extra&&!d.panel&&s.devices.some(o=>o.id!==d.id&&!o.panel&&o.key!=='frame'&&o.key!=='module'&&Math.abs(o.x-d.x)<(dims(o)[0]+dims(d)[0])/2&&Math.abs(o.y-d.y)<(dims(o)[1]+dims(d)[1])/2&&Math.abs(o.z-d.z)<(height(o)+height(d))/2))errors.push('המיקום חופף לרכיב אחר')
 return errors
}
export function insert(s,key,pos){
 const list=s.devices
 const extra=key==='k8out'||key==='ll4'
 const d={key,id:'new'+s.next,group:key==='ll4'?groups[3]:key==='k8out'?groups[0]:groups[2],label:names[key]+' · '+s.next,angle:0,panel:!extra,extra:true,z:Math.ceil(sizes[key][2]/2)+58}
 if(powered(d))d.ch=firstFree(list.map(x=>x.ch),20)
 if(wantsCAN(d))d.can=firstFree(list.map(x=>x.can),40,1)
 if(key==='limit')d.dio=firstFree(list.map(x=>x.dio),list.some(x=>x.key==="systemcore")?6:10)
 if(key==='ll4')d.z=122
 const spots=extra?[[320,0],[-320,0],[320,91],[320,-91],[-320,-91],[-320,91],[115,-315],[115,315]]:[]
 if(!extra)for(let y=115;y>=-275;y-=10)for(let x=280;x>=-280;x-=10)spots.push([x,y])
 if(pos)spots.sort(([a,b],[c,e])=>Math.hypot(a-pos[0],b-pos[1])-Math.hypot(c-pos[0],e-pos[1]))
 const place=spots.find(([x,y])=>{d.x=x;d.y=y;return !issue(s,d).length})
 if(!place)return null
 return {...s,devices:[...list,d],next:s.next+1}
}
export function changeControl(s,id,key){
 if(!(id==='rio'&&['rio','systemcore'].includes(key)||id==='radio'&&['vh','vh2'].includes(key)))throw Error('role')
 return {...s,devices:s.devices.map(d=>d.id!==id?d:{...d,key,label:names[key],z:d.z+(sizes[key][2]-sizes[d.key][2])/2})}
}
export function planLab(s){
 const zones=s.cadZones??[]
 if(!Array.isArray(zones)||zones.some(z=>!z||![z.x,z.y,z.w,z.h].every(Number.isFinite)||z.w<=0||z.h<=0))throw Error('Invalid CAD keep-out')
 const ds=s.devices
 const by=Object.fromEntries(ds.map(d=>[d.id,d]))
 const faults=ds.flatMap(d=>issue(s,d).map(reason=>({id:d.id,reason})))
 // The existing demonstration router exposes two camera slots. Preserve occupied ports.
 const slots=['front','back']
 const assigned={}
 for(const slot of slots)if(by[slot])assigned[slot]=slot
 for(const d of ds.filter(d=>d.key==='ll4'&&!slots.includes(d.id))){
  const free=slots.find(k=>!assigned[k])
  if(free)assigned[free]=d.id
 }
 if(by.rio?.key==='systemcore'){
 const mapped=ds.filter(d=>d.dio!=null)
 for(const d of mapped)if(!Number.isInteger(d.dio)||d.dio<0||d.dio>5||mapped.some(o=>o!==d&&o.dio===d.dio))faults.push({id:d.id,reason:'Smart I/O · יש לבחור שקע ייחודי 0–5'})
 }
 // One insulated two-way junction per encoder pair. Never allocate a shared motor channel.
 const taps=new Map()
 for(const d of ds.filter(d=>d.encoderTap)){
  const lead=by[d.encoderTap]
  if(d.key!=='encoder'||d.logical||d.ch!=null||lead?.key!=='encoder'||lead.logical||lead.encoderTap||
   !Number.isInteger(lead.ch)||lead.ch<0||lead.ch>19||ds.filter(o=>o.ch===lead.ch).length!==1||
   ds.filter(o=>o.encoderTap===d.encoderTap).length!==1||by.pdh?.key!=='pdh'){
   faults.push({id:d.id,reason:'הסתעפות חיישנים לא תקינה. בדקו ערוץ ומקור.'})
  }else taps.set(d.id,lead)
 }
 const inputs=ds.map(d=>({...d,...(taps.has(d.id)?{ch:taps.get(d.id).ch}:{}),id:slots.find(k=>assigned[k]===d.id)||d.id}))
 if(by.rio?.key==='systemcore')for(const d of inputs)if(d.dio!=null&&(!Number.isInteger(d.dio)||d.dio<0||d.dio>5))d.dio=null
 const rows=makePlan(inputs,dims,6,zones,null,(d,o,t,l)=>port(s,by[assigned[d.id]||d.id],t==='power'&&taps.has(o.id)?o:by[assigned[o.id]||o.id],t,l,o.id).local).map(r=>({...r,a:assigned[r.a]||r.a,b:assigned[r.b]||r.b}))
 // Count unsatisfied requirements even if no geometric path can be requested.
 function requireLink(a,b,type,reason){
  if(!rows.some(r=>r.a===a&&r.b===b&&r.type===type))rows.push({a,b,type,reason,mm:0})
 }
 for(const [a,b,type] of [['bat','sb','feed'],['sb','main','feed'],['sb','pdh','negative'],['main','pdh','feed'],['rio','radio','signal'],['rio','rsl','signal']])
  requireLink(a,b,type,'חסר רכיב בקצה החיבור')
 for(const d of ds){
  if(powered(d))requireLink('pdh',d.id,'power','אין ערוץ הזנה פנוי בתבנית. בדקו את חלוקת החשמל.')
  if(wantsCAN(d)&&!rows.some(r=>r.type==='can'&&[r.a,r.b].includes(d.id)))requireLink('rio',d.id,'can','חסר חיבור לרשת CAN')
  if(d.key==='ll4')requireLink('radio',d.id,'signal','אין יציאת רשת פנויה. נדרש מתג תואם או שינוי בתכנון.')
  if(['bus','limit'].includes(d.key))requireLink('rio',d.id,'signal','חסר חיבור לבקר')
 }
 const bat=rows.find(r=>r.a==='bat')
 if(bat&&!rows.some(r=>r.type==='return'))rows.push({...bat,type:'return'})
 for(const r of rows){
  const d=by[r.b],slot=slots.indexOf(slots.find(k=>assigned[k]===r.b))
  r.layer=r.type==='can'?'can':r.type!=='signal'?'power':d?.key==='ll4'||r.b==='radio'?'lan':'aux'
  r.tag=r.type==='power'?(d?.ch==null?'PDH':'CH '+d.ch):r.layer==='lan'?(r.b==='radio'?(d?.key==='vh2'?'ROBOT':'RIO'):slot<0?'Ethernet':'AUX'+(slot+1)):r.layer==='aux'?(d?.key==='bus'?'USB':d?.key==='limit'?'DIO '+d.dio:'RSL'):r.type==='can'?'CAN '+(d?.can??'?'):['negative','return'].includes(r.type)?'−':'+'
  r.uid=r.type+'|'+r.a+'|'+r.b
  r.tint=['return','negative'].includes(r.type)?'#151519':r.layer==='power'?'#cb1118':paint[r.layer]
  const lead=r.type==='power'&&taps.get(r.b)
  detail(s,r,by[r.a],lead?{...d,ch:lead.ch}:d,slots[slot])
  if(!r.points)faults.push({id:r.b,reason:r.reason})
 }
 for(const [id,lead] of taps){
  const trunk=rows.find(r=>r.type==='power'&&r.b===lead.id)
  const tap=rows.find(r=>r.type==='power'&&r.b===id)
  if(!trunk?.xyz||!tap?.xyz||trunk.xyz.length<3||tap.xyz.length<3||[trunk,tap].some(r=>s.paths?.[r.uid]?.via?.length)){
   if(tap){delete tap.xyz;tap.points=null;tap.mm=0;tap.reason='נדרש תכנון נקודת פיצול'}
   faults.push({id,reason:'אין הסתעפות מאומתת למסלול זה'})
   continue
  }
  const point=trunk.xyz[1].slice()
  trunk.fixedJunction=point
  tap.fixedJunction=point
  tap.xyz=[point,...tap.xyz.slice(1).filter(q=>q.some((v,i)=>v!==point[i]))]
  tap.ends[0]={...tap.ends[0],key:'split:'+lead.id,world:point,local:null,source:'מוצע',basis:'פיצול מבודד אחרי ההגנה · לבדוק עומס משותף'}
  tap.pair[0]='הסתעפות מבודדת · CH '+lead.ch
  tap.tag='CH '+lead.ch+' · הסתעפות'
  trunk.tag='CH '+lead.ch+' · זוג חיישנים'
 }
 const pairs=crossings(rows,s,by)
 audit(rows,s,by,sizes,meshes.module)
 for(const r of rows)if(r.fixedJunction)r.notes.push('פיצול מבודד אחרי הגנת החיישנים · יש לאמת עומס משותף ומרווח התקנה')
 return {rows,faults,by,pairs}
}
