import {ContactMap} from './ContactMap'
import {marks} from './families'
import {Library} from './hardware'
import {useState,useEffect,useRef} from 'react'
import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {port as endpoint} from '../harness'
import {start,planLab} from '../auto'
import {names,meshes,renderData,sizes} from '../model'
import {finished} from '../finish'
import {photos,thumbnails} from '../photos'
import {spec} from '../../src/wiring/workshop.mjs'
const demo=start()
const rev='https://docs.revrobotics.com/ion-control/pdh/'
const range=(prefix,n)=>Array.from({length:n},(_,i)=>prefix+i)
const catalogue={
 pdh:['REV PDH','REV-11-1850','חלוקת חשמל|Power distribution','מקבל הזנה מהמצבר דרך מעגל ההגנה ומפצל אותה לענפים. בחרו ערוץ כדי לעקוב אחרי הצרכן שלו.|Distributes protected battery power to branches. Select a channel to trace its load.',
 [['ערוצים|Outputs','24'],['זרם גבוה|High current','20 × 40 A max'],['זרם נמוך|Low current','3 + 1 switched'],['זרם רציף נמוך|Low continuous','15 A / channel'],['הזנה ראשית|Main input','WAGO 2616 ±'],['יציאות גבוהות|High outputs','WAGO 2606'],['תקשורת|Service','CAN · USB-C'],['סיום CAN|CAN termination','120 Ω · selectable']],
 [['הספק גבוה|High current',range('CH ',20)],['הספק נמוך|Low current',['CH 20','CH 21','CH 22','CH 23']],['הזנה ושירות|Input & service',['MAIN +','MAIN −','CAN','USB-C']]],
 ['בדקו את גרסת מחברי ה־CAN מול תיעוד REV|Identify the CAN terminal revision against REV documentation','השוו כל ערוץ לצרכן, להגנה ולתוכנית החשמל|Match each load, protection and circuit to the plan','בדקו דיווח ערוצים ותקלות בתוכנה|Review channel telemetry and faults'],
 [rev+'overview',rev+'specs']],
 rio:['roboRIO 2.0','NI · FRC','בקרה ותקשורת|Controller','קורא חיישנים, מריץ את קוד הרובוט ושולח פקודות. בחרו DIO 0 כדי להשוות בין התכנון לקוד לדוגמה.|Reads sensors and runs robot code. Select DIO 0 to compare the plan and sample code.',
 [['הזנה|Supply','7–16 V DC'],['דיגיטלי|Digital','10 × DIO'],['פיקוד|Control','10 × PWM'],['אנלוגי|Analog in','4 × 0–5 V'],['ממסרים|Relays','4 × FWD / REV'],['תקשורת|Bus','CAN · SPI · I²C · RS-232'],['רשת|Network','1 × Ethernet'],['USB','2 Host · 1 Device'],['הרחבה|Expansion','MXP · 16 DIO / 4 AI / 2 AO'],['אחסון וחיווי|Storage & light','microSD · RSL']],
 [['דיגיטלי|Digital',range('DIO ',10)],['פיקוד|Control',range('PWM ',10)],['אנלוגי וממסרים|Analog & relay',[...range('AI ',4),...range('Relay ',4)]],['ממשקים|Interfaces',['POWER','CAN','Ethernet','SPI','I²C','RS-232','USB Host 1','USB Host 2','USB Device','MXP','RSL','microSD']]],
 ['השוו מספרי ערוצים בין החיווט לקוד|Compare wiring and software channel numbers','בדקו שאין שימוש כפול בפינים משותפים ב־MXP|Check shared MXP pins for conflicts','בדקו קישור ל־Driver Station ותיעוד תקלות|Check Driver Station link and fault log'],
 ['https://www.ni.com/docs/en-US/bundle/roborio-20-specs/page/specs.html','https://www.ni.com/docs/en-US/bundle/roborio-20-umanual/page/pinouts.html']],
 k8out:['Kraken X60','WCP · Talon FX','מנוע הנעה והיגוי|Drive & steer','מנוע ללא מברשות עם בקר מובנה. שימו לב להבדל בין נתוני עצירה לבין עבודה רציפה.|Brushless motor with an integrated controller. Stall values are not continuous ratings.',
 [['מצב בקרה|Control mode','Trap / FOC'],['מהירות ללא עומס|Free speed','6000 / 5800 rpm'],['זרם ללא עומס|Free current','2 A'],['מומנט עצירה|Stall torque','7.09 / 9.37 N·m'],['זרם עצירה תיאורטי|Stall current','366 / 483 A'],['הספק שיא|Peak power','1108 / 1405 W'],['נצילות מרבית|Max efficiency','87 / 85 %'],['תקשורת|Communication','CAN']],
 [['ממשקים|Interfaces',['POWER','CAN','SHAFT']]],
 ['זהו את גרסת הפיניון ויחס ההעברה|Confirm pinion revision and reduction','השוו מזהה CAN, כיוון ומגבלות זרם לקוד|Compare CAN ID, direction and current limits to code','תעדו טמפרטורה וזרם בניסוי מאושר|Record temperature and current in an approved test'],
 ['https://docs.wcproducts.com/welcome/frc-build-system/electronics-and-pneumatics/brushless-motors','https://wcproducts.com/products/kraken']],
 ll4:['Limelight 4','OV9281 · Global shutter','ראייה ממוחשבת|Vision','מצלמה שמעבדת תמונה ומדווחת לרובוט על מטרות. בדקו מה רואה כל מצלמה והאם המבנה מסתיר אותה.|Processes images and reports targets. Check each camera for obstructions.',
 [['חיישן|Sensor','OV9281 · Mono'],['רזולוציה|Resolution','1280 × 800 @ 120 fps'],['מצב מהיר|High speed','640 × 400 @ 240 fps'],['שדה ראייה|Field of view','82° H × 56.2° V'],['הזנה|Input','5–26 V DC'],['רשת|Network','Gigabit RJ45 · No PoE'],['שירות|Service','USB-Ethernet'],['כיול|Calibration','ChArUco']],
 [['ממשקים|Interfaces',['POWER','Ethernet','USB','Lens']]],
 ['תעדו מיקום וכיוון ביחס למרכז הרובוט|Record robot-relative mounting pose','בדקו מיקוד, כיול והסתרות|Verify focus, calibration and visibility','מדדו השהיה בצינור העיבוד שנבחר|Measure latency on the selected pipeline'],
 ['https://docs.limelightvision.io/docs/docs-limelight/getting-started/limelight-4']]
}
const pins={CAN:'CAN H · CAN L',POWER:'V+ · GND',PWM:'S · +6V · GND',DIO:'S · +5V · GND',AI:'S · +5V · GND',Relay:'FWD · REV · GND',SPI:'MOSI · MISO · SCLK · CS 0–3',MXP:'16 DIO · 4 AI · 2 AO · shared pins','I²C':'SDA · SCL',Ethernet:'RJ45',CH:'+ / −',RSL:'RSL · GND'}
function Viewer({sample=demo,routes,device,whole,port,L,focus,pick,explore}){
 const layer=useRef(),host=useRef(),reset=useRef(),[failed,fail]=useState(false)
 useEffect(()=>{
 const el=host.current
 let gl
 try{gl=new T.WebGLRenderer({antialias:true,alpha:true})}catch{fail(true);return}
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.001,20)
 const group=new T.Group()
 if(whole){
 const {scene:doc,assets}=renderData(sample,device.id,true,routes.rows.filter(r=>!focus||r===focus),'selected')
 for(const p of doc.options[0].parts){const o=assets.get(p.id);o.position.fromArray(p.position);o.rotation.fromArray(p.rotation);group.add(o)}
 }else group.add(finished(device.key,meshes[device.key]))
 scene.add(group,new T.HemisphereLight(0xffffff,0xa0bde8,2.3))
 const lamp=new T.DirectionalLight(0xffffff,3);lamp.position.set(.6,-1,2);scene.add(lamp)
 const b=new T.Box3().setFromObject(group),size=b.getSize(new T.Vector3()),rad=size.length()
 group.position.sub(b.getCenter(new T.Vector3()))
 camera.up.set(0,0,1);gl.setPixelRatio(Math.min(devicePixelRatio,2));el.appendChild(gl.domElement)
 const ctl=new OrbitControls(camera,gl.domElement);ctl.enablePan=false;ctl.minDistance=.45*rad;ctl.maxDistance=5*rad

 const dots=[]
 if(explore){
 const specs=marks[device.key]?Object.keys(marks[device.key]).map(k=>[k]):device.key==='pdh'?[...range('CH ',24).map((p,ch)=>[p,'power',{ch}]),['MAIN +','feed'],['MAIN −','negative'],['CAN','can']]:
 device.key==='rio'?[['CAN','can'],['POWER','power'],['Ethernet','signal',{id:'radio'}],['RSL','signal',{id:'rsl'}]]:
 device.key==='ll4'?[['POWER','power'],['Ethernet','signal']]:[['CAN','can'],['POWER','power']]
 for(const [tag,type,op={}] of specs){
 const point=new T.Vector3(...(marks[device.key]?.[tag]||endpoint(sample,device,op,type,0).local)).multiplyScalar(.001)
 const dot=document.createElement('button');dot.className='dot';dot.title=tag;dot.setAttribute('aria-label','3D · '+tag)
 dot.onclick=()=>pick(tag);layer.current.appendChild(dot);dots.push({point,dot})
 }
 }
 function draw(){
 gl.render(scene,camera)
 for(const {point,dot} of dots){const v=point.clone().project(camera);dot.style.left=(v.x+1)*50+'%';dot.style.top=(1-v.y)*50+'%';dot.hidden=v.z<0||v.z>1}
 }
 function fit(top=false){
 const [w,h]=[el.clientWidth,el.clientHeight];if(!w||!h)return
 gl.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()
 camera.position.set(...(top?[0,-.001,1]:device.key==='ll4'&&!whole?[.6,1,.4]:[.5,-.8,1.25])).setLength(rad*Math.max(1.91,1.78/camera.aspect));ctl.update();draw()
 }
 reset.current=fit
 const ro=new ResizeObserver(()=>fit());ro.observe(el);ctl.addEventListener('change',draw);fit(explore)
 return()=>{dots.forEach(x=>x.dot.remove());ro.disconnect();ctl.dispose();scene.traverse(o=>{o.material?.dispose();if(o.geometry&&(!o.geometry.attributes.color||o.geometry.userData.cable))o.geometry.dispose()});gl.dispose();gl.forceContextLoss();el.replaceChildren()}
 },[device,whole,focus,explore,sample,routes])
 useEffect(()=>{for(const dot of layer.current.children)dot.setAttribute('aria-pressed',String(dot.title===port))},[port,explore,device,whole,routes,focus])
 return <div className="visual"><div className="gl" ref={host}/><div ref={layer}/>{failed&&<p>WebGL · {L('הפעילו האצת גרפיקה|Enable graphics acceleration')}</p>}<div className="viewtools"><button onClick={()=>reset.current?.(true)}>{L('מבט על|Top')}</button><button onClick={()=>reset.current?.()}>↺ {L('איפוס מבט|Reset view')}</button></div><small>{explore?<b>{port} · {L('אזורי חיבור משוערים בלבד|Approximate connector areas')}</b>:L('גררו לסיבוב · צבטו להגדלה|Drag to rotate · pinch to zoom')}</small></div>
}

export default function Cards(props){
 const [,paint]=useState(0)
 useEffect(()=>{thumbnails();paint(1)},[])
 return <>{props.live?.source}{props.live&&<Library {...props} photos={photos} Viewer={Viewer}/>}{catalogue[props.part]&&<Detail key={props.part+(props.live?.studio?"live":"demo")} {...props}/>}</>
}
function Detail({live,L,db,commit,openTask,part,setPart,student}){
 const source=live?.studio
 const matched=source?.devices.some(d=>d.key===part)
 const sample=matched?source:demo,devices=sample.devices
 const [routes,computed]=useState(null)
 const [instance,select]=useState(''),[tab,show]=useState(0),[port,pick]=useState(catalogue[part][5][0][1][0]),[whole,toggle]=useState(false),[focus,trace]=useState(null),[,paint]=useState(0)
 useEffect(()=>{thumbnails();paint(1)},[])
 const [name,model,title,about,stats,groups,tests,links]=catalogue[part],units=devices.filter(d=>d.key===part),d=units.find(u=>u.id===instance)||units[0]
 const label=u=>u.key==='k8out'?((u.id[0]==='D'?L('הנעה|Drive'):L('היגוי|Steer'))+' · '+u.parent):u.key==='ll4'?(u.id==='front'?L('קדמית|Front'):L('אחורית|Rear')):names[u.key]||u.id
 const change=(k,id='')=>{setPart(k);select(id);pick(catalogue[k][5][0][1][0]);trace(null);toggle(false);show(0)}
 const scroll=selector=>{if(innerWidth<=960)requestAnimationFrame(()=>(document.querySelector("[data-global-host]")?.shadowRoot||document).querySelector(selector)?.scrollIntoView({block:'start'}))}
 const open=i=>{scroll(i===3||i===1?'.visual':'.info');if(i===3&&!routes)computed(planLab(sample));trace(null);toggle(i===3);show(i)}
 const target=p=>p.startsWith('CH ')?devices.find(x=>x.ch===Number(p.slice(3))):null
 const ch=target(port),kind=port.split(' ')[0],id=d.id+'-',conflict=part==='rio'&&['DIO 0','DIO 2'].includes(port)
 const pinInfo=kind==='DIO'?L('אות דיגיטלי · פלט 3.3V, כניסה תואמת 3.3/5V|Digital output 3.3V, input accepts 3.3/5V'):kind==='CH'?(port==='CH 23'?L('יציאה נשלטת|Switchable output'):Number(port.slice(3))<20?'WAGO 2606 · 40 A max':'15 A · WAGO') :port==='CAN'?L('ערוץ משותף למספר התקנים, בדקו מזהים וסיום.|Shared bus. Check termination and device IDs.'):port==='POWER'&&part==='ll4'?'Weidmüller · No PoE':port==='MXP'?L('בדקו את הפונקציות המשותפות לפני הקצאה|Check multiplexed pins before assignment'):null
 const summary=part==='pdh'?L('ערוצים מתוכננים|Assigned channels')+' · '+devices.filter(x=>x.ch!=null).length+' / 24':part==='rio'?L('DIO 0 ו־DIO 2 · בדקו את הסתירה|DIO 0 and DIO 2 · check mismatch'):label(d)
 const related=db.tasks.filter(t=>t.part===part)
 return <>{!live&&<div className="catalog">{Object.entries(catalogue).map(([k,c])=><button key={k} aria-pressed={part===k} onClick={()=>change(k)}>{photos[k]&&<img alt="" src={photos[k]}/>}<span><b dir="ltr">{c[0]}</b><small>{L(c[2])}</small></span></button>)}</div>}
 <div className="cardgrid"><section className="surface product">
 <div className="row"><span className="eyebrow">{model}</span>{units.length>1&&<select aria-label={L('מיקום|Position')} value={d.id} onChange={e=>change(part,e.target.value)}>{units.map(u=><option value={u.id} key={u.id}>{label(u)}</option>)}</select>}</div>
 <h2 dir="ltr">{name}</h2>{live&&<b>{L(matched?'רכיב בתכנון הנבחר|Selected project':'דוגמת לימוד · אין שיוך לתכנון נבחר|Example only · not assigned')}</b>}<p>{L(about)}</p>
 <Viewer {...{sample,routes,device:d,whole,port,L,focus,pick,explore:tab===1}}/>
 <div className="row"><button onClick={()=>open(whole?0:3)}>{whole?L('הצג רכיב|View part'):L('הצג ברובוט|On robot')}</button><button className="primary" onClick={()=>open(1)}>{L('חקירת חיבורים|Explore ports')} ↗</button></div>
 </section>
 <section className="surface info">
 <nav className="tabs">{['סקירה|Overview','חיבורים|Ports','מפרט|Specs','ברובוט|Robot','בדיקות|Tests','מקורות|Sources'].map((t,i)=><button key={i} aria-pressed={tab===i} onClick={()=>open(i)}>{L(t)}</button>)}</nav>
 {tab===0&&<><h3>{L('מה חשוב לדעת?|Key features')}</h3><div className="metrics">{stats.slice(0,4).map(([k,v])=><button key={k} onClick={()=>open(2)}><small>{L(k)}</small><b dir="ltr">{v}</b></button>)}</div>
 <div className="note">{L({pdh:'יש 24 יציאות, אבל רק 20 הן ערוצי זרם גבוה. כמה מהן משויכות למנועי הסוורב? פתחו חיבורים ובחרו ערוץ.|Only 20 of 24 outputs are high current. Explore which supply swerve motors.',rio:'מצאו את אי־ההתאמה בין החיווט לקוד בכניסה DIO 0.|Find the mismatch between wiring and code at DIO 0.',k8out:'בחרו מנוע לפי מיקום. בדקו איזה ערוץ מזין אותו ומה מזהה ה־CAN שלו ברובוט.|Choose a motor and find its power and CAN assignments on the robot.',ll4:'בחרו מצלמה קדמית או אחורית. הרשת מעבירה נתונים בלבד. חפשו גם את מקור ההזנה.|Switch cameras. Ethernet carries data only. Find the separate power feed.'}[part])}</div>
 <h3>{L('עבודה קשורה|Related work')}</h3>{related.map(t=><button className="line" key={t.id} onClick={()=>openTask(t)}>{L(t.title)}<small>{L(db.rows.find(r=>r.id===t.stage)?.title||'טרם שויך|Unassigned')} ↗</small></button>)}</>}
 {tab===1&&<><div className="note" aria-live="polite"><small>{summary}</small><b dir="ltr">{port} · {pins[kind]||port}</b> {pinInfo}<ContactMap part={part} port={port} L={L}/>
 <div>{conflict?L('אי־התאמה בדוגמה · חיישן קצה בתכנון DIO 2 ובקוד DIO 0. אמתו את החיבור לפני שינוי.|Sample mismatch · limit switch planned on DIO 2 but coded on DIO 0. Verify first.'):ch?L('מתוכנן עבור |Planned for ')+label(ch):L('מפת ממשקים · מצב פיזי לא אומת|Interface map · installation unverified')}</div>
 {kind==='DIO'&&<code dir="ltr">new DigitalInput({port.slice(4)})</code>}
 {(ch||['POWER','CAN','Ethernet','MAIN +','MAIN −','RSL'].includes(port))&&<button onClick={()=>{open(3);const r=(routes||planLab(sample)).rows.find(r=>ch?r.b===ch.id&&r.type==='power':[r.a,r.b].includes(d.id)&&({CAN:'can',POWER:'power',Ethernet:'lan',RSL:'aux','MAIN +':'feed','MAIN −':'negative'}[port]===r.type||r.layer===({Ethernet:'lan',RSL:'aux'}[port])));trace(r||null)}}>{L('עקבו ברובוט|Trace on robot')}</button>}</div>
 {groups.map(([g,ports])=><div key={g}><h4>{L(g)}</h4><div className="pins" dir="ltr">{ports.map(p=><button key={p} aria-pressed={port===p} className={target(p)?'assigned':p==='DIO 0'||p==='DIO 2'?'conflict':''} onClick={()=>{pick(p);scroll(".visual")}}>{p}{target(p)&&<small>{target(p).id}</small>}</button>)}</div></div>)}
 <p>{L('רק מספר עם # מציין מספר פין. מסגרת מנוקדת מציינת שיוך לדוגמה. חסר תיעוד אינו מעיד שהחיבור פנוי.|Only # denotes a pin number. Dashed outline indicates sample assignment. Undocumented ports may be occupied.')}</p></>}
 {tab===2&&<><h3>{L('מפרט יצרן|Manufacturer data')}</h3>{stats.map(([k,v])=><div className="line" key={k}><span>{L(k)}</span><b dir="ltr">{v}</b></div>)}<div className="line">{L('מעטפת מודל משוערת|Estimated mesh envelope')}<b dir="ltr">{sizes[part].join(' × ')} mm</b></div><div className="note">{L('נדרש אימות גרסת חומרה, משקל ומידות התקנה. דירוגי היצרן אינם אישור לשימוש בעונת 2027.|Verify revision, mass and mounting dimensions. Ratings do not establish 2027 compliance.')}</div><button onClick={()=>open(5)}>{L('למסמכי היצרן|View sources')}</button></>}
 {tab===3&&<><h3>{label(d)} · {L(matched?'תכנון הפרויקט|Project design':'תכנון לדוגמה|Sample plan')}</h3><div dir="ltr">XYZ ≈ {d.x}, {d.y}, {d.z} mm {d.can!=null?' · CAN '+d.can:''} {d.ch!=null?' · CH '+d.ch:''}</div><p>{L('בחרו חיבור להדגשה במודל. לחצו שוב להצגת כולם. האורכים מחושבים בלבד.|Select a route to isolate it. Select again to restore all. Estimated lengths only.')}</p>
 {routes.rows.filter(r=>[r.a,r.b].includes(d.id)).map((r,i)=>{const a=routes.by[r.a],b=routes.by[r.b],s=spec(r,a,b),other=d===a?b:a;return <div key={i}><button aria-pressed={focus===r} className="line" onClick={()=>{trace(focus===r?null:r);scroll(".visual")}}><b dir="ltr">{r.tag} · {label(other)}</b><span>{r.mm?'≈ '+r.mm+' mm':'—'}</span></button>{focus===r&&<div className="note"><div dir="ltr">{s.pins?.map(p=>p.join(' → ')).join(' / ')} {s.awg?' · '+s.awg+' AWG':''}</div>{L('הגנה, זרם בפועל ומפל מתח ממתינים לאימות בשטח.|Protection, current and voltage drop await field data.')} {catalogue[other.key]&&<button onClick={()=>{change(other.key,other.id);scroll(".product")}}>{L('פתחו רכיב|View part')}</button>}</div>}</div>})}</>}
 {tab===4&&<><h3>{L('תרגול בדיקות|Practice checklist')}</h3><p>{L('סימון מקומי בלבד, ללא אישור התקנה.|Local practice only, no installation approval.')}</p>{tests.map((t,i)=><label className="line" key={i}><input type="checkbox" checked={!!db.checks[id+i]} onChange={e=>commit({...db,checks:{...db.checks,[id+i]:e.target.checked}})}/>{L(t)}</label>)}<p>{tests.filter((t,i)=>db.checks[id+i]).length} / {tests.length}</p></>}
 {tab===5&&<><h3>{L('מסמכי יצרן|Manufacturer documents')}</h3>{links.map((u,i)=><a className="line" key={u} href={u} target="_blank" rel="noreferrer">{new URL(u).hostname} · {i+1} ↗</a>)}<p>{L('המסמכים דורשים אינטרנט. הדגם הגרפי מגיע מספריית G3 המקומית. אין קישור לשרטוט פרטי באבטיפוס.|Documents require internet. Model from the local G3 library. No private CAD linked.')}</p></>}
 </section></div></>
}
