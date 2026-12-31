import {families,marks} from './families'
import {explain} from './ports'
import {start,changeControl,planLab} from '../auto'
import {spec,refs} from '../../src/wiring/workshop.mjs'
import {useState,useMemo} from 'react'
import {meshes,sizes} from '../model'
const sc='https://downloads.limelightvision.io/documents/systemcore_datasheet.pdf'
const list=(s,n)=>Array.from({length:n},(_,i)=>s+i)
export const extra={
 systemcore:['https://www.firstinspires.org/hs-fs/hubfs/blog/frc/2026-systemcore-shipping-details-blog.jpg?width=381&height=286&name=2026-systemcore-shipping-details-blog.jpg',sc,
 'בקר הרובוט לעונת 2027. בעת מעבר מ־roboRIO יש למפות מחדש כל חיישן, ערוץ ותוכנה. שקע הגשר חולק את S0.|Robot controller. Remap sensors, ports and code when migrating. Bridge shares S0.',
 [['CM5','ARM Cortex-A76 · 4 GB · 16 GB eMMC'],['DC','7–26 V · 5.2 A max'],['W','6 idle / 40 max'],['mm','135.5 × 71.5 × 28.13'],['Mount','4 × Ø4.5 · 128 × 64 mm'],['Logic','RP2350 · OLED · IMU'],['Expansion','M.2 A+E 2230 · PCIe 2.0']],
 [['PWR/BRIDGE','Micro-Fit+ · 206832-0402 · 1 CAN L / 2 CAN H / 3 + / 4 − · S0'],...list('S',5).map(n=>[n,'CAN FD · 1 H / 2 L · ≤8 Mbps']),...list('Smart I/O ',6).map(n=>[n,'DIO / PWM / analog in / LED / quadrature · shared I²C + I/O supply']),...list('USB A ',4).map(n=>[n,'USB 3.0 host']),['LINK','USB-C · USB 2.0 device'],['RJ45','1 Gbps Ethernet'],['RSL','Robot Signal Light'],['I²C 0','Sensor bus'],['I²C 1','Sensor bus']]],
 vh2:['https://cdn.shopify.com/s/files/1/0440/0326/2624/files/WCP-2212_50f1c112-b4be-4598-a666-808680d54ed0.png?v=1790011054','https://wcproducts.com/products/frc-radio-v2',
 'רדיו V2. לפני חיבור מצלמה בדקו בנפרד תאימות מתח ונתונים. ל־Limelight 4 דרושה הזנה נפרדת בחיבור Ethernet.|V2 radio. Check power separately from data. Limelight 4 needs separate power over an Ethernet setup.',
 [['SKU','WCP-2212'],['DC','4.5–60 V'],['Wi-Fi','2.4 / 5 / 6 GHz'],['LAN','Gigabit Ethernet'],['Modes','AP / Robot Radio · 6 GHz AP requires wall power']],
 [['ROBOT','Gigabit · 802.3at PoE IN'],['AUX1','Gigabit · 802.3at OUT @ 12 VDC'],['AUX2','Gigabit · 802.3at OUT @ 12 VDC'],['RJ45 #4','Verify label · no automatic assignment'],['DC','Power input · confirm polarity and cable before use']]]
}
const docs={vh:'VH-109',sb8:'SB50',limit:'Zippy 817',beam:'QT50CM',rsl:'AndyMark am-3583',ORBIT_R7_PS12180FR:'Power Sonic',vrm:'WPILib',breaker8:'Eaton CB185'}
function Connections({part,live,L,Viewer}){
 const [trace,show]=useState(null)
 const actual=live.studio
 const s=useMemo(()=>actual||(['systemcore','vh2'].includes(part)?changeControl(changeControl(start(),'rio','systemcore'),'radio','vh2'):start()),[actual,part])
 const graph=useMemo(()=>{try{return s&&planLab(s)}catch{return null}},[s])
 const units=s?.devices.filter(d=>d.key===part)||[]
 const source=refs[docs[part]]||(['encoder','range','di','imu','bus','led'].includes(part)?refs['CTRE CAD']:null)
 return <>
 {source&&<a href={source} target="_blank" rel="noreferrer">{L('מסמך ייחוס · אימות דגם נדרש ↗|Reference · verify revision ↗')}</a>}
 {sizes[part]&&<p dir="ltr">≈ {sizes[part].join(' × ')} mm · 3D</p>}
 <h3 data-trace>{L('חיבורים|Connections')} · {units.length}</h3>
 {!actual&&<p>{L('דוגמה לימודית בלבד · אין תכנון נבחר|Teaching example · no design selected')}</p>}
 {!units.length&&<p>{L('הרכיב אינו מותקן בתכנון זה|No matching instance')}</p>}
 {trace&&graph?.rows.includes(trace)&&<><Viewer whole sample={s} device={graph.by[trace.a]} routes={graph} focus={trace} L={L}/><button onClick={()=>show(null)}>{L('סגירת מסלול|Close route')}</button></>}
 {!s?<p>{L('בחרו פרויקט כמקור חיווט כדי לראות את השיוכים.|Select a project above to view assignments.')}</p>:!graph?<p>{L('אין חישוב זמין|Calculation unavailable')}</p>:units.map(d=><details key={d.id} open={units.length===1}><summary>{d.id} {d.ch!=null?' · PDH '+d.ch:''} {d.can!=null?' · CAN '+d.can:''}</summary>
 <div dir="ltr">XYZ ≈ {d.x}, {d.y}, {d.z} mm</div>
 {graph.rows.filter(r=>r.a===d.id||r.b===d.id).map((r,i)=>{
 const a=graph.by[r.a],b=graph.by[r.b];if(!a||!b)return null
 const pins=spec(r,a,b).pins
 return <div className="note" dir="ltr" key={i}>{a.id} ↔ {b.id} · {r.tag} · {r.mm?'≈ '+r.mm+' mm':'—'}<small>{pins?.map(pair=>pair.join(' → ')).join(' / ')}</small>{r.xyz&&<button aria-pressed={trace===r} onClick={e=>{show(r);e.currentTarget.closest('.info')?.querySelector('h3[data-trace]')?.scrollIntoView({block:'start'})}}>{L('הצגת המסלול ברובוט|Trace on robot')}</button>}</div>
 })}</details>)}
 </>}
const notes={
 encoder:['CAN','Absolute angle · verify magnet offset'],range:['CAN','Distance · sensor field of view'],di:['CAN','Digital / PWM inputs'],led:['CAN','LED strip controller'],imu:['CAN','Yaw / pitch / roll · mounting axes'],bus:['USB','CAN FD interface'],limit:['DIO','COM · NO / NC'],beam:['DIO','Beam interruption'],module:['Drive + steer','MK4i · 2 × Kraken X60 · verify ratio'],vrm:['DC','Regulated supply · verify output voltage'],vh:['Ethernet','Verify V1 / V1.5'],sb8:['+ / −','Check mating key and polarity'],rsl:['RSL','Visible status signal'],breaker8:['120 A','Main disconnect'],ORBIT_R7_PS12180FR:['12 V','18 Ah · verify terminals'],frame:['Mechanical','Envelope only']
}
export function Library({live,part,setPart,L,db,openTask,photos,Viewer}){
 const [idx,select]=useState(0)
 const [q,search]=useState('')
 const family=families[part],info=extra[part],ports=info?.[4]||family?.[1].map(p=>[p,explain(p,L)||family[2]])||[]
 const device=useMemo(()=>({key:part,id:part}),[part])
 const source=family?.[4]
 const sourceUrl=source?.startsWith('https:')?source:source?'https://store.ctr-electronics.com/products/'+source:null
 const [check,done]=useState({})
 const keys=Object.keys(live.parts).filter(k=>(live.parts[k]+' '+k).toLowerCase().includes(q.toLowerCase()))
 return <section className="surface" style={{padding:12}}>
 <label>{L('חיפוש לפי דגם|Find by model')}<input type="search" value={q} onChange={e=>search(e.target.value)}/></label>
 <div className="catalog" style={{maxHeight:212,overflowY:'auto'}}>{keys.map(k=><button key={k} aria-pressed={k===part} onClick={()=>{setPart(k);select(0);search("")}}>{(photos[k]||extra[k])&&<img referrerPolicy="no-referrer" alt="" src={extra[k]?.[0]||photos[k]}/>}<b dir="ltr">{live.parts[k]}</b></button>)}</div>
 {!keys.length&&<p>{L('לא נמצאו דגמים|No models found')}</p>}
 {['rio','ll4','k8out','pdh'].includes(part)?null:<div className="cardgrid"><div className="product"><h2 dir="ltr">{live.parts[part]}</h2>
 {meshes[part]&&<Viewer key={part} device={device} L={L} explore={!!marks[part]} port={ports[idx]?.[0]} pick={name=>select(ports.findIndex(x=>x[0]===name))}/>}
 {info?<><a href={info[1]} target="_blank" rel="noreferrer"><img alt={live.parts[part]} referrerPolicy="no-referrer" style={{maxWidth:'100%',maxHeight:105,objectFit:'contain'}} src={info[0]}/><br/>{L('מקור ומפרט ↗|Source & specifications ↗')}</a><p>{L(info[2])}</p></>:<p>{L(family?.[0])}</p>}
 <p>{L('לעיון בלבד · יש לאמת דגם וחיבורים לפני חיווט|Reference only · verify revision and wiring')}</p></div>
 <div className="info"><h3>{L('ממשקים ותפקידים|Interfaces')}</h3><div className="cluster" dir="ltr">{ports.map(([n],i)=><button key={n} aria-pressed={i===idx} onClick={()=>select(i)}>{n}</button>)}</div>
 <p className="note" dir="auto">{ports[idx]?.join(' · ')}</p>
 {info?.[3].map(([n,v])=><div className="line" key={n}><b>{n}</b><span dir="ltr">{v}</span></div>)}
 {family&&<><p dir="ltr">{family[2]}</p>{sourceUrl&&<a target="_blank" rel="noreferrer" href={sourceUrl}>{L('פרטי יצרן ↗|Manufacturer ↗')}</a>}
 <h3>{L('בדיקת התאמה · תרגול מקומי|Practice checks · local')}</h3>
 {[family[3],'זיהוי הדגם והגרסה מול התווית|Check model and revision label','השוואת מיקום וחיבורים לשרטוט|Compare mounting and connections to drawings'].map((t,i)=><label className="line" key={i}><input type="checkbox" checked={!!check[part+i]} onChange={e=>done({...check,[part+i]:e.target.checked})}/>{L(t)}</label>)}</>}
 <Connections key={part} {...{live,L,part,Viewer}}/><h3>{L('משימות קשורות|Related work')}</h3>{db.tasks.filter(t=>t.part===part).map(t=><button className="line" key={t.id} onClick={()=>openTask(t)}>{t.title}</button>)}</div></div>}</section>
}
