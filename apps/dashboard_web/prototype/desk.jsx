import {supports,cadCheck} from './supports'
import {layout} from './bends'
import {Survey,report,estimate} from './Survey'
import React,{useState,useEffect,useMemo,useRef} from 'react'
import Studio from '../src/components/RobotStudioCanvas'
import {renderData,names,groups,corners} from './model'
import {photos} from './photos'
import {start,planLab,layers,paint,editable,insert,issue,changeControl} from './auto'

const cache='g3.lab.auto.1'
const library={k8out:'מנוע',ll4:'מצלמה',range:'חיישן מרחק',encoder:'מקודד',di:'קלט דיגיטלי',imu:'חיישן תנועה',led:'בקר תאורה',bus:'רשת CAN נוספת',limit:'מפסק גבול'}
const pages={parts:'רכיבים',add:'＋ הוספה',wires:'חיווט',checks:'בדיקות'}
const read=()=>{try{const s=JSON.parse(localStorage.getItem(cache));if(s?.devices?.length&&s.devices.every(d=>Object.hasOwn(names,d.key)))return s}catch{}return start()}
const name=d=>d.key==='module'?'MK4i · '+d.label:d.parent&&d.key==='k8out'?'Kraken · '+d.label:d.label
export default function Desk({cadPart,cadObject,value,onChange,canEdit=true,initialPart="",initialWire=""}){
 const [sample,setSample]=useState(()=>value||read()),s=value||sample
 function set(next){if(value)onChange(next);else setSample(next)}
 const [past,back]=useState([]),[future,forward]=useState([])
 const [tab,page]=useState('parts'),[id,select]=useState(''),[net,highlight]=useState(''),[layer,filter]=useState('all')
 const [search,query]=useState(''),[msg,say]=useState(''),[saved,status]=useState(false),[top,view]=useState(false)
 const [only,isolate]=useState(false),[moving,move]=useState(false)
 const api=useRef(),rail=useRef(),timer=useRef()
 const {rows,faults,by,pairs}=useMemo(()=>planLab(s),[s])
 const mounts=useMemo(()=>supports(s,rows),[s,rows])
 const mechanical=useMemo(()=>cadCheck(rows,mounts.items,cadPart,cadObject),[rows,mounts,cadPart,cadObject])
 const stripe='linear-gradient(135deg,#ffe000 50%,#008738 50%)'
 const legend=<p>צהוב · <bdi>CAN H</bdi>　ירוק · <bdi>CAN L</bdi>　השזירה להמחשה</p>
 function inspectPlug(plug){
  const target=plug.box.getCenter(plug.box.min.clone()).multiplyScalar(.001).toArray()
  const camera=target.map((v,i)=>v+(plug.axis[2] ? .075*plug.across[i]+.04*plug.axis[i]+.018*plug.up[i] : .019*plug.across[i]+.02*plug.axis[i]+.083*plug.up[i]))
  api.current?.restore({target,camera},false)
 }
 function zoomCable(){
  let best=0,target
  for(const [i,b] of wire.xyz.entries()){
   if(!i)continue
   const a=wire.xyz[i-1],mm=Math.hypot(...a.map((x,j)=>x-b[j]))
   if(mm>best){best=mm;target=a.map((x,j)=>(x+b[j])/2000)}
  }
  if(target)api.current?.restore({target,camera:target.map((x,j)=>x+[.018,-.034,.115][j])},false)
 }
 const joints=pairs.filter(p=>p.node),conflicts=pairs.filter(p=>p.free==null||p.free<0)
 const tight=pairs.filter(p=>p.free!=null&&p.free>=0&&p.free<1).sort((a,b)=>a.free-b.free)
 const pair=wireKey=>pairs.find(p=>p.a===wireKey&&p.b===net||p.a===net&&p.b===wireKey)
 const part=by[id],wire=rows.find(r=>r.uid===net)
 useEffect(()=>{if(!canEdit){back([]);forward([]);move(false)}},[canEdit])
 const members=s.devices.filter(x=>x.parent===id)
 const attached=r=>[r.a,r.b].some(k=>k===id||by[k]?.parent===id)
 const [target,setTarget]=useState(null),[peer,compare]=useState(null)
 const shown=rows.filter(r=>wire?r.uid===wire.uid||r.uid===peer&&wire.nearby?.includes(peer):(layer==='all'||layer===r.layer)&&(!only||!part||attached(r)))
 const original=useRef(null)
 function aim(e){
  if(e){say('');if(!target)original.current=api.current.capture();api.current.focus(e.id)}
  else if(original.current){api.current.restore(original.current,false);original.current=null}
  setTarget(e)
 }
 const data=useMemo(()=>{
  const view=renderData(s,id,!target,shown,'all')
  const frame=view.assets.get('frame')
  if(frame&&mounts.items.length){
   const hardware=mounts.root.clone()
   hardware.scale.setScalar(.001)
   hardware.position.z=-by.frame.z/1000
   frame.add(hardware)
  }
  if(cadObject&&cadPart){
   view.scene.options[0].parts.push({...cadPart,locked:true})
   view.assets.set(cadPart.assetId,cadObject.clone())
  }
  return view
 },[s,id,net,layer,only,target,peer,cadPart,cadObject])
 const home=(above=false)=>{
  const small=innerWidth<760
  api.current?.restore({camera:above?[0,-.0001,small?1.25:1.24]:(small?[.75,-1.01,1.1]:[.63,-.83,.99]),target:[0,0,.075]},false)
  view(above)
 }
 useEffect(()=>{home();if(initialPart)pick(initialPart);if(initialWire)pick(initialWire);return()=>clearTimeout(timer.current)},[])
 useEffect(()=>{if(value)return;try{localStorage.setItem(cache,JSON.stringify(s));status(true)}catch{status(false)}},[s])
 useEffect(()=>{if(rail.current)rail.current.scrollTop=0},[tab,id,net])
 const note=t=>{say(t);clearTimeout(timer.current);timer.current=setTimeout(()=>say(''),3600)}
 const clear=()=>{say('');compare(null);aim(null);select('');move(false);highlight('');isolate(false);filter('all');query('')}
 function navigate(k){clear();page(k)}
 function pick(k){
  compare(null)
  if(k.includes('|')){highlight(k);page('wires');move(false);return}
  if(!by[k])return
  clear();select(k);page('parts');isolate(true)
 }
 function commit(next){if(!canEdit){note("צפייה בלבד · הפעילו עריכה כדי לשנות");return}back([...past.slice(-29),s]);forward([]);set(next)}
 function restore(redo){
  if(!canEdit)return
  const [a,b,sa,sb]=redo?[future,past,forward,back]:[past,future,back,forward]
  if(!a.length)return
  set(a.at(-1));sa(a.slice(0,-1));sb([...b,s]);navigate('parts')
 }
 function update(patch){
  if(!canEdit||!editable(part))return
  const d={...part,...patch}
  const next={...s,devices:s.devices.map(o=>o.id===id?d:o)}
  const err=issue(next,d)
  if(err.length){note(err[0]+' · המיקום הקודם נשמר');set({...s});return}
  commit(next)
 }
 function add(k,pos){
  if(!canEdit)return
  if(!Object.hasOwn(library,k))return
  const next=insert(s,k,pos)
  if(!next){note('לא נמצא מקום פנוי. הזיזו רכיב או פנו מקום.');return}
  const d=next.devices.at(-1)
  commit(next);navigate('parts');select(d.id);isolate(true)
  note(pos?'הרכיב הונח במקום פנוי סמוך':'הרכיב נוסף · החיבורים חושבו מחדש')
 }
 const chooseLayer=k=>{compare(null);aim(null);filter(k);highlight('');isolate(false);move(false);if(tab!=='add')page('wires')}
 const lines=shown.filter(n=>n.points)
 const total=lines.reduce((a,n)=>a+n.mm,0)
 const cable=r=>{const load=estimate(r,s);return <button className="cable" key={r.uid} aria-pressed={net===r.uid} onClick={()=>pick(r.uid)}>
 <i style={{background:r.type==='can'?stripe:r.tint}}/><span><bdi>{name(by[r.a])}</bdi> ↔ <bdi>{name(by[r.b])}</bdi><small>{r.reason||layers[r.layer]+' · '+r.tag}</small>{load&&<small className="load" dir="ltr">{load.volts} V · {load.watts} W</small>}</span>
 <b dir="ltr">{r.points?r.mm+' mm':'!'}</b></button>}
 const row=d=><button key={d.id} className="component" onClick={()=>pick(d.id)}>
 <img alt="" src={photos[d.key]}/><span><bdi>{name(d)}</bdi><small>{d.key==='module'?'שני מנועים ומקודד':names[d.key]}</small></span>
 <b>{faults.some(f=>f.id===d.id)?'⚠':'‹'}</b></button>
 return <main>
 <header><strong dir="ltr">G3 <em>6740</em></strong><h1>אלקטרוניקה <small>{value?"חיווט אוטומטי":"אבטיפוס מבודד"}</small></h1>
 {!value&&<span className="save" role="status">{saved?'✓ נשמר בדפדפן הזה':'שמירה מקומית לא זמינה'}</span>}
 <button onClick={()=>restore(false)} disabled={!canEdit||!past.length} title="ביטול" aria-label="ביטול">↶</button>
 <button onClick={()=>restore(true)} disabled={!canEdit||!future.length} title="ביצוע חוזר" aria-label="ביצוע חוזר">↷</button>
 {!value&&<button onClick={()=>{if(confirm('לאפס את הדוגמה? אפשר לבטל את האיפוס בחץ החזרה.')){commit(start());navigate('parts');home()}}}>איפוס</button>}
 </header>
 <div className="work">
 <div className="stage">
 <div className="layers">{Object.entries(layers).map(([k,t])=><button key={k} aria-pressed={!wire&&!only&&layer===k} onClick={()=>chooseLayer(k)}>{paint[k]&&<i style={{background:k==='can'?stripe:paint[k]}}/>}{t}</button>)}</div>
 <div className="robot" dir="ltr">
 <Studio ref={api} {...data} selected={target?.id||(moving?id:'')} onSelect={pick}
 onSurface={target?(key,point)=>{
 if(key!==target.id){note('לחצו על הרכיב המודגש');return}
 commit({...s,ports:{...s.ports,[target.key]:{local:point.map(x=>Math.round(x*100000)/100),source:'סימון במודל'}}})
 aim(null);note('הנקודה נשמרה ברכיב. בדקו את המסלול')
 }:undefined}
 onTransform={(k,p)=>{if(moving&&k===id)update({x:Math.round(p[0]*1000),y:Math.round(p[1]*1000)})}}
 onDrop={(key,pos)=>add(key,pos.map(x=>x*1000))} mode="translate" space="world" snap={.005} present={!moving&&tab!=='add'} motion={0} isolated={false}/>
 <div className="views"><button aria-pressed={!top} onClick={()=>home()}>3D</button><button aria-pressed={top} onClick={()=>home(true)}>מבט על</button></div>
 {target&&!msg&&<button className="toast" onClick={()=>aim(null)}>לחצו על יציאת הכבל · ביטול</button>}
 {msg&&<div className="toast" dir="rtl" role="status">{msg}</div>}
 </div>
 <div className="metric">
 <span>{wire?shown.length>1?'השוואת כבלים':'מקטע נבחר':only&&part?'חיבורי הרכיב':layer==='none'?'החיווט מוסתר':'חיווט מוצע'} <b dir="ltr">{lines.length} / {shown.length}</b></span>
 <span>אומדן תלת־ממדי <b dir="ltr">{total} mm</b></span>
 {(wire||only||layer!=='all')&&<button onClick={()=>{aim(null);highlight('');isolate(false);filter('all')}}>הצגת הכול</button>}
 </div>
 </div>
 <aside>
 <nav>{Object.entries(pages).map(([k,t])=><button key={k} className={k} disabled={!canEdit&&k==="add"} aria-pressed={tab===k} onClick={()=>navigate(k)}>{t}{k==='checks'&&faults.length>0?' '+faults.length:''}</button>)}</nav>
 <div className="rail" ref={rail}>
 {tab==='parts'&&!part&&<>
 <h2>הרובוט של G3</h2>
 <p>לחצו על רכיב ברובוט או ברשימה כדי לראות לאן הוא מחובר. להוספת רכיב לחצו על <b>＋ הוספה</b>.</p>
 {faults.length>0&&<button className="warning" onClick={()=>navigate('checks')}>{faults.length} בעיות בתכנון · לבדיקה</button>}
 <input aria-label="חיפוש ברובוט" placeholder="חיפוש ברובוט…" value={search} onChange={e=>query(e.target.value)}/>
 {groups.map(g=>{const items=s.devices.filter(d=>d.group===g&&(!d.parent||search)&&[name(d),names[d.key],d.id].join(' ').toLowerCase().includes(search.toLowerCase()))
 return !!items.length&&<section key={g}><h3>{g}</h3>{items.map(row)}</section>})}
 </>}
 {tab==='parts'&&part&&<>
 <button className="back" onClick={()=>navigate('parts')}>→ כל הרכיבים</button>
 <h2><bdi>{name(part)}</bdi></h2>
 {canEdit&&['radio','rio'].includes(id)&&<label>דגם · החלפה תחשב חיווט מחדש<select value={part.key} onChange={e=>{const next=changeControl(s,id,e.target.value);commit(next);note('הדגם הוחלף. בדקו מיקום, חיבורים והגנה לפני ביצוע.')}}>{(id==='rio'?['rio','systemcore']:['vh','vh2']).map(k=><option key={k} value={k}>{names[k]}</option>)}</select></label>}
 {['vh2','systemcore'].includes(part.key)&&<p>הצעת תכנון · יש לאמת שקעים, מגבלות זרם ומרווחי מחברים. CAN משתמש ב־S0 בלבד.</p>}
 {faults.filter(f=>f.id===id).map((f,i)=><p className="warning" key={i}>{f.reason}</p>)}
 {canEdit&&editable(part)&&<>
 <div className="move"><button aria-pressed={moving} onClick={()=>{move(!moving);home(true)}}>{moving?'סיום הזזה':'הזזה במודל'}</button>
 <button onClick={()=>update({angle:(part.angle+90)%360})}>סיבוב 90°</button></div>
 <div className="arrows" dir="ltr">{[['←',-10,0],['↑',0,10],['↓',0,-10],['→',10,0]].map(([t,x,y])=><button key={t} aria-label={t} onClick={()=>{home(true);update({x:part.x+x,y:part.y+y})}}>{t}</button>)}</div>
 <small>כל לחיצה מזיזה 10 מ״מ במבט על. {moving?'אפשר גם לגרור את הצירים.':''} <bdi dir="ltr">X {part.x} · Y {part.y}</bdi></small>
 </>}
 {members.map(row)}
 {part.parent&&<p>מותקן במודול <bdi>{name(by[part.parent])}</bdi>. מיקום המכלול קבוע בדוגמה.</p>}
 {id==='frame'&&<p>הלוח התחתון משמש אוטומטית לתכנון הכבלים. בחרו רכיב או כבל על המודל.</p>}
 {part.can!=null&&<b className="tag" dir="ltr">CAN ID {part.can}</b>}
 {part.ch!=null&&<b className="tag" dir="ltr">PDH CH {part.ch}</b>}
 {part.key==='ll4'&&<p>המצלמה דורשת חשמל נפרד ויציאת רשת ללא PoE.</p>}
 {part.key==='bus'&&<p>חיבור ה־USB מוצג. הגדרת רשת CAN שנייה אינה זמינה בדוגמה.</p>}
 {rows.some(attached)&&<><h3>חיבורים מוצעים</h3>{rows.filter(attached).map(cable)}</>}
 {canEdit&&(id.startsWith('new')||part.key==='ll4')&&<button className="remove" onClick={()=>{commit({...s,devices:s.devices.filter(d=>d.id!==id)});navigate('parts')}}>{value?"הסרה מהתכנון":"הסרה מהדוגמה"}</button>}
 </>}
 {tab==='add'&&<>
 <h2>מה מוסיפים?</h2>
 {['rio','radio'].map(role=>by[role]&&<button key={role} onClick={()=>{navigate('parts');select(role)}}>החלפת {name(by[role])} · {role==='rio'?'Systemcore / roboRIO':'VH-109 / V2'}</button>)}
 <p>לחיצה מניחה רכיב במקום פנוי ומחשבת את החיווט. במחשב אפשר גם לגרור למודל.</p>
 <input aria-label="חיפוש בספרייה" placeholder="חיפוש לפי שם או תפקיד…" value={search} onChange={e=>query(e.target.value)}/>
 <div className="catalog">{Object.entries(library).filter(([k,t])=>(names[k]+t).toLowerCase().includes(search.toLowerCase())).map(([k,t])=><button draggable key={k} onDragStart={e=>e.dataTransfer.setData('application/g3-studio-shape',k)} onClick={()=>add(k)}><img src={photos[k]} draggable={false} alt=""/><bdi>{names[k]}</bdi><small>{t}</small></button>)}</div>
 <h3>כבר מותקנים בתבנית</h3>{s.devices.filter(d=>!d.parent&&!library[d.key]).map(row)}
 </>}
 {tab==='wires'&&<>
 {wire?<><button className="back" onClick={()=>navigate('wires')}>→ כל החיבורים</button>
 <h2>{layers[wire.layer]} · <bdi>{wire.tag}</bdi></h2>
 {wire.protection&&<p>הגנה מוצעת · <bdi dir="ltr">{wire.protection.amps} A · {wire.protection.awg} AWG</bdi> · {wire.protection.guard}
 {wire.fixedJunction&&<strong> · הגנה אחת לשני החיישנים יחד. יש למדוד זרם כולל.</strong>}
 </p>}
 {wire.layer==='can'&&legend}
 {wire.xyz&&wire.fit.ends.map((plug,i)=>plug&&<button key={i} onClick={()=>inspectPlug(plug)}>תקריב מחבר · <bdi>{by[plug.id].label}</bdi></button>)}
 {wire.xyz&&<button onClick={zoomCable}>תקריב הכבל</button>}
 {row(by[wire.a])}{row(by[wire.b])}
 {wire.reason&&<p className="warning">{wire.reason}</p>}
 {peer&&pair(peer)&&<p className="warning">{pair(peer).shared?'נקודת CAN משותפת · מחוץ ל־12 מ״מ מכל צד':'השוואת מסלולים'} · {pair(peer).free==null?'אין מספיק אורך לבדיקה':(pair(peer).free<0?'חפיפה ':'מרווח ')+Math.abs(pair(peer).free).toFixed(2)+' מ״מ'}</p>}
 {wire.nearby&&<details className="survey" key={wire.uid+'compare'}><summary>בדיקת קרבה ל־{wire.nearby.length} כבלים במודל</summary>
 <p>לחצו על כבל נוסף להצגת שניהם. לחיצה חוזרת מסתירה אותו.</p>
 {rows.filter(r=>wire.nearby.includes(r.uid)).map(r=><button className="cable" key={r.uid} aria-pressed={peer===r.uid} onClick={()=>compare(peer===r.uid?null:r.uid)}><i style={{background:r.type==='can'?stripe:r.tint}}/><span>{name(by[r.a])} ↔ {name(by[r.b])}</span><bdi>{r.tag}</bdi></button>)}
 </details>}
 <Survey key={wire.uid} {...{s,wire,by,commit,aim,target}}/>
 <p>{wire.layer==='lan'?'בדקו פיזית את הזנת הרדיו והגדרות PoE לפני חיבור.':wire.layer==='can'?'יש לבדוק רציפות וסיומות בשני הקצוות.':'יש לאמת מחברים, קוטביות והגנה מול הציוד.'}</p></>:<>
 <h2>{layer==='all'?'חיווט אוטומטי':layers[layer]}</h2>
 <p>המסלולים מתעדכנים אחרי כל הזזה. לחצו על מקטע כדי לראות אותו בנפרד.</p>
 {layer==='can'&&legend}
 {layer==='lan'&&<p className="warning">תצורת דוגמה בלבד. יציאות AUX למצלמות דורשות PoE כבוי. יש לאמת את הזנת הרדיו וחיבור ה־RIO.</p>}
 {layer==='none'&&<button onClick={()=>chooseLayer('all')}>הצגת כל החיווט</button>}
 {shown.map(cable)}
 </>}
 </>}
 {tab==='checks'&&<>
 <h2>{faults.length?'מה דורש טיפול?':'המסלולים חושבו · נדרשת בדיקה'}</h2>
 {faults.map((f,i)=><button key={i} className="warning" onClick={()=>pick(f.id)}><bdi>{name(by[f.id])}</bdi> · {f.reason} ← הצגת הרכיב</button>)}
 <button onClick={()=>report(rows,s,by)}>הורדת דוח בדיקה לסדנה · CSV</button>
 <h3>מחברים ומרווח לכיפוף</h3>
 {by.radio?.angle===0&&by.radio.x===-212&&by.radio.y===56&&by.vrm?.x===-207&&by.vrm.y===-63&&by.rsl?.z===104&&!cadPart&&!s.cadZones?.length&&<details><summary>פינוי מקום לתקעי הרשת בפריסת G3 הישנה</summary>
 <p>השינוי יסובב את הרדיו ויעביר אותו למיקום ‎−202, 66, יזיז את ה־VRM למיקום ‎−269, −63 ויגביה את נורית החיווי ב־41 מ״מ. נדרשת תושבת. שינויים נשמרים כמו כל עריכה. מסלולים ידניים יישארו לבדיקה.</p>
 <button disabled={!canEdit} onClick={()=>commit(layout(s))}>עדכון שלושת הרכיבים וחישוב מחדש</button></details>}
 <h3>עיגוני מצלמות ותושבת נורית</h3>
 <p>הצעה על לוח G3 · {mounts.items.length} תושבות. יש לבדוק גישה לברגים, רטט, אחיזה ותנועה לפני ייצור.</p>
 {mounts.items.map(item=><details key={item.label}><summary><bdi>{item.label}</bdi> · גובה עמוד {item.height.toFixed(1)} מ״מ</summary>
 <p>{item.source==='rsl'?'פלטת אלומיניום 4 מ״מ · פתח מוצע 23.5 מ״מ ומגרעת 5 מ״מ לבליטת המיקום · ראשי ברגים שקועים. יש לאמת את אום הנורית.':'תפס לצמת רשת · קדח פנימי 7.4 מ״מ. יש לאמת את אופן הסגירה והעומס על העמודים.'}</p>
 <p>מרכזי חורים בלוח · מ״מ · הצעת M4</p>
 {item.feet.map(p=><div key={p.join()} dir="ltr">X {p[0]} · Y {p[1]}</div>)}
 <button onClick={()=>{const target=item.g.children.at(-1).position.clone().multiplyScalar(.001).toArray()
 if(item.source!=='rsl')target[2]-=.06
 api.current?.restore({target,camera:target.map((v,i)=>v+(item.source==='rsl'?[-.115,.115,.032]:[.14,-.21,.11])[i])},false)}}>תקריב תושבת</button></details>)}
 {mounts.issues.map(m=><p key={m} className="warning">{m}</p>)}
 <h3>מרווח מול Onshape</h3>
 {mechanical?<><p>{cadPart.name} · {mechanical.count.toLocaleString()} משולשים · מצב סטטי בלבד. יש לוודא מיקום ביחס לשלדה.</p>
 {mechanical.missing>0&&<p className="warning">מסלולים חסרים · {mechanical.missing}</p>}
 <p className={mechanical.hits.length?'warning':''}>{mechanical.hits.length?'חפיפה אפשרית · '+mechanical.hits.join(' / '):'לא נמצאה חצייה של משטחי המכלול במסלולים שחושבו.'}</p>
 {mechanical.near.length>0&&<p>עד 5 מ״מ מהכבל · {mechanical.near.join(' / ')}</p>}</>:<p>אין מכלול תלת־ממדי זמין לבדיקה. לחיבור גרסה מאושרת פתחו את כלי Onshape. הבדיקה הפנימית אינה מכסה מכלולים חסרים.</p>}
 <details><summary>כל קצות החיווט · {rows.length*2}</summary>
 <p>בחרו קצה להצגת המחבר, המידות והמידע שעדיין חסר.</p>
 {rows.flatMap(r=>r.fit.registry.map((q,i)=><button key={r.uid+i} className="cable" onClick={()=>pick(r.uid)}><span><bdi>{r.tag} · {by[r.ends[i].id].label}</bdi><br/>{q.kind}</span></button>))}</details>
 <p>נבדקו מעטפות ב־{rows.flatMap(r=>r.fit.ends).filter(Boolean).length} מתוך {rows.length*2} קצוות. צירי הברגים של Kraken מופיעים בפרטי הכבל בנפרד. מיקום וכיוון ההתקנה משוערים. מרווח השליפה שנבדק הוא אורך נוסף של התקע.</p>
 <p>בחרו כבל כדי לראות את מידות המחבר, מקור הנתונים ומה צריך לתקן. בכבלי רשת השתמשנו בתקע ייחוס של Phoenix Contact.</p>
 {rows.filter(r=>r.fit.ends.some(Boolean)).map(r=><button key={r.uid} onClick={()=>pick(r.uid)} className="cable">
 <span><bdi>{r.tag} · {by[r.a].label} ↔ {by[r.b].label}</bdi><br/>
 <small>{r.fit.problems.length?'לבדיקה · '+r.fit.problems.length+' · '+r.fit.problems[0]:!r.xyz?'חסר מסלול':!r.fit.bend?'חסר רדיוס כיפוף':'נדרש אימות התקנה'}</small></span></button>)}
 <h3>בדיקת קצוות ומסלולים</h3>
 {pairs.length>0&&!tight.length&&!conflicts.length&&<p>מרווח מינימלי במודל · {Math.min(...pairs.map(p=>p.free)).toFixed(2)} מ״מ מחוץ לנקודות המשותפות</p>}
 <p>נבדקו {pairs.length} זוגות של מקטעים עם מסלול. חפיפות לאורך המסלול · {conflicts.length}</p>
 <p className="warning">מתוך {joints.length} מפגשי CAN, ב־{joints.filter(p=>p.shared).length} יש נקודת חיבור משותפת. שם יש לבדוק פיזית את 12 המ״מ הראשונים מכל צד. החישוב מחוץ לאזור הזה משתמש בקוטר הצמה שהוגדר.</p>
 {conflicts.map(p=><button key={p.a+'_'+p.b} className="warning" onClick={()=>{pick(p.a);compare(p.b)}}>בדיקת חפיפה · {by[rows.find(r=>r.uid===p.a).b].label} ↔ {by[rows.find(r=>r.uid===p.b).b].label}</button>)}
 {tight.length>0&&<details className="survey"><summary>מרווח קטן מ־1 מ״מ · {tight.length} זוגות</summary>
 <p>סף תצוגה לביקורת בלבד. בדקו קוטר צמה, עיגון ותנועה. לחצו להצגת הזוג על הרובוט.</p>
 {tight.map(p=>{const x=rows.find(r=>r.uid===p.a),y=rows.find(r=>r.uid===p.b)
 return <button className="cable" key={p.a+'_'+p.b} onClick={()=>{pick(p.a);compare(p.b)}}><span>{x.tag} · {name(by[x.b])}<br/>{y.tag} · {name(by[y.b])}</span><b dir="ltr">{p.free.toFixed(2)} mm</b></button>})}</details>}
 <details className="survey"><summary>בדיקת חיבורי CAN · {joints.length}</summary>
 {joints.map(p=>{const x=rows.find(r=>r.uid===p.a),y=rows.find(r=>r.uid===p.b)
 return <button className="cable" key={p.a} onClick={()=>{pick(p.a);compare(p.b)}}><span>{name(by[p.node])}<small>{p.shared?'נקודה משותפת · מחוץ ל־12 מ״מ':'יציאות נפרדות · כל המסלול'} · {p.angle!=null?Math.round(p.angle)+'°':''}</small></span><bdi>{p.free==null?'—':p.free.toFixed(2)+' mm'}</bdi></button>})}</details>
 <p>{rows.filter(r=>r.ends.every(e=>e.source==='מדידה')).length} מתוך {rows.length} מקטעים עם שתי מדידות מחבר. בחרו כבל כדי לסמן מחבר או להזין מדידה.</p>
 {rows.filter(r=>r.stale||r.notes.some(n=>n.startsWith('בדיקת מרווח')||n.startsWith('חסר מרווח'))).map(cable)}
 <h3>לפני עבודה בסדנה</h3>
 <p>צבעי הרכיבים, פיצול הצמות והשזירה להמחשה. זווית היציאה נמדדת במודל לאורך 12 מ״מ מכל צד.</p>
 <p>זוהי הצעת תכנון. הבדיקות מתייחסות למעטפות רכיבים סטטיות. יש לבדוק בנפרד מסגרת, סוורבים, צמות סמוכות וחלקים נעים.</p>
 <ul><li>חשמל · בדקו ערוצים, הגנות, עומסים וקוטביות. בתבנית החדשה ערוצים 20–22 לצרכנים קטנים. ערוץ 23 שמור.</li><li>CAN · ודאו כתובות וסיומות. הסדר מחושב לפי קרבה.</li><li>רשת · ודאו הזנת רדיו, יציאות פנויות ו־PoE כבוי למצלמות.</li><li>בדקו עיגון צמות וטווח תנועה. אין להשתמש באורכים לחיתוך.</li></ul>
 </>}
 </div>
 </aside>
 </div>
 <footer>לתכנון בלבד · מיקומי מחברים משוערים עד למדידה · לא מאושר לחיתוך או לחיבור מתח</footer>
 </main>
}
