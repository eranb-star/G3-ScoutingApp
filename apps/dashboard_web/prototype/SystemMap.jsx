import React,{useState,useMemo,useEffect} from 'react'

import Desk from './desk'
import {planLab,layers} from './auto'
import {groups,names,corners} from './model'
import {photos} from './photos'
import {autoStarter,projectHarness} from '../src/wiring/harnessScene'
import {activeOption,newPart,newScene} from '../src/lib/robotStudio'
import {acceptRevision} from '../src/wiring/revision'



const key='g3.systems.demo.1'
export const purposes=['מניעה את הרובוט ומכוונת כל גלגל בנפרד.','מעבירה אנרגיה מהמצבר דרך המפסק ולוח החלוקה.','מקבלת פקודות נהג, קוראת חיישנים ושולטת במנועים.','מזהה מטרות ומעבירה נתוני מיקום לבקר.']
const functionsById={frame:'נושאת את מכלולי ההנעה ואת לוח האלקטרוניקה',bat:'מקור האנרגיה של הרובוט',sb:'מאפשר לנתק ולהחליף מצבר',main:'ניתוק ראשי והגנה על ההזנה',pdh:'מחלק הזנה למעגלי הרובוט',rio:'מריץ את קוד הרובוט ומתקשר עם הרכיבים',radio:'מקשר בין עמדת הנהג לרשת הרובוט',rsl:'מציגה את מצב הרובוט',imu:'מודד את כיוון השלדה וקצב הסיבוב',vrm:'מספק מתח מיוצב'}
export const role=d=>functionsById[d.id]||({module:'מסובב את הגלגל ומכוון אותו לזווית הרצויה',encoder:'מודד את זווית ההיגוי המוחלטת ומדווח לבקר',k8out:d.parent?d.id.startsWith('S')?'מסובב את המודול לזווית המבוקשת':'מסובב את הגלגל לנסיעה':'מספק תנועה סיבובית',ll4:'מזהה מטרות ומעבירה נתונים ברשת'})[d.key]||d.label
export const title=d=>d.key==='module'?'מודול '+d.label:d.parent?({'D':'מנוע נסיעה','S':'מנוע היגוי','E':'חיישן זווית'})[d.id[0]]:d.label
export const team=d=>d.key==='module'||d.key==='frame'?'מכניקה':d.key==='ll4'?'תוכנה':'אלקטרוניקה'
const jobs=[
 ['שרטוט','לבדוק תושבת ומרווח לסיבוב','תעדו בשרטוט את מיקום החורים ואת המרחב הפנוי למחברים.',[], ''],
 ['מכניקה','להרכיב את המודול','ודאו סיבוב חופשי ותעדו בדיקת הידוק.',[0],''],
 ['אלקטרוניקה','לבדוק הזנה לשני המנועים','השוו ערוצים לסימון על הלוח ובדקו קוטביות והגנה מול התכנון המאושר.',[1],'DS'],
 ['אלקטרוניקה','לבדוק תקשורת וזיהוי רכיבים','התאימו את שלושת המזהים למכשירים ובדקו רציפות לפי נוהל הקבוצה.',[1],'DSE'],
 ['תוכנה','לכייל זווית ולבדוק כיוון','תעדו היסט, כיוון חיובי וקריאה חוזרת כשהגלגל פונה קדימה.',[2,3],'DSE'],
 ['הנדסת מערכת','לאשר בדיקת שילוב','צרפו תוצאת בדיקה של נסיעה ישרה וסיבוב והשוו כיוון מבוקש למדוד.',[4],'DSE']]
function seed(){
 const scene=autoStarter('G3 · הדגמת מערכות','demo')
 const cad=newScene('Onshape · demo'),o=activeOption(cad)
 for(const id of corners){
  const part=newPart('panel')
  const asset={kind:'onshape',sourceId:'demo-'+id,snapshotId:'A',id:crypto.randomUUID(),scale:1}
  cad.assets.push(asset);o.parts.push({...part,id:activeOption(scene).g3Harness.ids[id],assetId:asset.id})
 }
 return {scene,cad,custom:[],done:{},review:{}}
}
function read(){try{return JSON.parse(localStorage.getItem(key))||seed()}catch{return seed()}}
export function Board({live}){
 const [demo,set]=useState(()=>live?null:read()),db=live||demo,[id,select]=useState('all'),[tab,mode]=useState('info'),[search,query]=useState(''),[viewer,view]=useState(null),[saved,status]=useState(false),[form,add]=useState(null),[filter,filterBy]=useState('')
 const h=live?live.h:activeOption(db.scene).g3Harness,s=h.state
 const {rows,by,faults}=useMemo(()=>s.devices.length?planLab(s):{rows:[],by:{},faults:[]},[s])
 useEffect(()=>{if(live)return;try{localStorage.setItem(key,JSON.stringify(db));status(true)}catch{status(false)}},[db])
 const nodes=[...(live&&!s.devices.length?[]:groups).map((name,i)=>({id:'g'+i,name,desc:purposes[i],parent:'all',type:'מערכת'})),...s.devices.map(d=>({id:d.id,name:title(d),desc:role(d),parent:d.parent||'g'+groups.indexOf(d.group),type:d.key==='module'?'תת־מערכת':'רכיב',team:team(d),model:names[d.key],d})),...db.custom]
 const find=k=>nodes.find(n=>n.id===k)
 const path=k=>{const p=[];for(let n=find(k);n&&!p.includes(n);n=find(n.parent))p.unshift(n);return p}
 const chain=path(id),item=find(id),corner=chain.find(n=>corners.includes(n.id))?.id
 const kids=k=>nodes.filter(n=>n.parent===k)
 const scope=k=>nodes.filter(n=>k==='all'||path(n.id).some(p=>p.id===k))
 const inside=scope(id),devices=inside.filter(n=>n.d),ids=new Set(devices.map(n=>n.id))
 const links=rows.filter(r=>ids.has(r.a)||ids.has(r.b))
 const selected=search.trim()?nodes.filter(n=>[n.name,n.model,n.team,n.desc,n.id,n.d?.can!=null?'CAN '+n.d.can:'',...path(n.id).map(x=>x.name)].join(' ').toLowerCase().includes(search.trim().toLowerCase())):kids(id)
 const tasks=live?live.jobsFor(id,inside):corners.flatMap(c=>jobs.map(([who,name,desc,deps,parts],i)=>({who,name,desc,c,i,key:c+i,deps:deps.map(j=>c+j),parts}))).filter(t=>ids.has(t.c)||corner===t.c&&item.d&&t.parts.includes(id[0])&&t.parts)
 function go(k){select(k);query('');mode('info');filterBy('');window.scrollTo(0,0)}
 function update(next){
  const scene=structuredClone(db.scene);projectHarness(scene,next)
  if(by[id]&&!next.devices.some(d=>d.id===id))go("all")
  set({...db,scene})
 }
 function revision(c){
  const cad=structuredClone(db.cad),part=activeOption(cad).parts.find(p=>p.id===h.ids[c]),old=cad.assets.find(a=>a.id===part.assetId)
  acceptRevision(cad,part.id,old.id,{...old,id:crypto.randomUUID(),snapshotId:'B'})
  set({...db,cad,review:{...db.review,[c]:true}})
 }
 const full=k=>[find(k)?.name,by[k]?.parent&&find(by[k].parent).name].filter(Boolean).join(' · ')
 const thumb=n=>photos[n?.d?.key||n?.photo]?<img src={photos[n.d?.key||n.photo]} alt=""/>:<span className="sym">{n.type==='מערכת'?'◫':'◇'}</span>
 const show=(part,wire)=>{view({part,wire});window.scrollTo(0,0)}
 if(live?.startOnly)return <div className="sys">{live.banner}{null}</div>
 if(viewer&&live)return live.viewer(viewer,()=>view(null))
 if(viewer)return <div className="wrapped"><div className="returnbar"><button onClick={()=>view(null)}>→ חזרה ללוח המערכות</button><b>{item?.name||'כל הרובוט'}</b><small>{saved?'נשמר מקומית':'זמני בלבד'}</small></div><Desk value={s} onChange={update} initialPart={viewer.part} initialWire={viewer.wire}/></div>
 const stat=k=>scope(k).filter(n=>n.type==='רכיב').length
 const table=nodes.filter(n=>n.type!=='מערכת'&&(!search.trim()||selected.includes(n))&&inside.includes(n))
 const matrix=<section><h2>רשימת מכלולים ורכיבים · {table.length}</h2><p>בחרו שורה לפתיחת הפרטים. ההזנה ומזהי התקשורת לקוחים מתכנון ההדגמה.</p>
 <div className="matrix labels"><b>מיקום</b><b>מכלול או רכיב</b><b>מה הוא עושה?</b><b>הזנה</b><b>תקשורת / אות</b></div>
 {table.map(n=>{
 const d=n.d, port=rows.find(r=>r.b===n.id&&['aux','lan'].includes(r.layer))
 const supply=d?.ch!=null?'PDH · '+d.ch:({main:'SB50',pdh:'מפסק ראשי',sb:'מצבר',rsl:'roboRIO'})[n.id]||'—'
 const signal=d?.can!=null?'CAN · '+d.can:n.id==='rio'?'CAN / Ethernet':n.id==='radio'?'Ethernet':port?.tag||'—'
 return <button className={'matrix '+(n.type==='תת־מערכת'?'sub':'')} key={n.id} onClick={()=>go(n.id)}><small>{path(n.id).slice(0,-1).map(x=>x.name).join(' / ')}</small><b>{n.name} <bdi>{n.model!==n.name?n.model:''}</bdi></b><span>{n.desc}</span><bdi>{supply}</bdi><bdi>{signal}</bdi></button>})}</section>
 const card=n=><button className="line" key={n.id} onClick={()=>go(n.id)}>{thumb(n)}<span><small>{search?path(n.id).slice(0,-1).map(p=>p.name).join(' / ')||n.type:n.type}</small><strong>{n.name} <bdi>{n.model!==n.name?n.model:''}</bdi></strong><small>{n.desc}</small></span><span className="tag">{n.type==='רכיב'?n.team:stat(n.id)+' רכיבים'}</span><b>‹</b></button>
 const counts=k=>nodes.filter(n=>n.type===k).length
 const issues=faults.filter(f=>ids.has(f.id))
 return <div className="sys">
 {live?live.banner:<div className="mast"><strong dir="ltr">G3 <em>6740</em></strong><b>הנדסת מערכת</b><small role="status">הדגמה · {saved?'נשמר במכשיר הזה':'ללא שמירה'}</small><button onClick={()=>{if(confirm('לאפס רק את ההדגמה המקומית, כולל המשימות?')){set(seed());go('all')}}}>איפוס</button></div>}
 <div className="shell">
 <div className="crumb"><button onClick={()=>go('all')}>כל המערכות</button>{chain.map(n=><React.Fragment key={n.id}> / <button onClick={()=>go(n.id)}>{n.name}</button></React.Fragment>)}</div>
 <div className="head"><div><h1>{search?'תוצאות חיפוש':item?.name||'מפת הרובוט'}</h1><p>{item?.desc||'בחרו מערכת כדי לראות ממה היא בנויה, איך היא מחוברת ומי עובד עליה.'}</p></div>
 {devices.length>0&&<button className="primary" onClick={()=>show(item?.d?id:'','')}>רובוט וחיווט ב־3D ↗</button>}</div>
 <div className="tools"><input type="search" value={search} onChange={e=>query(e.target.value)} placeholder="חיפוש בכל הרובוט לפי שם, דגם או צוות" aria-label="חיפוש בכל הרובוט"/>{search?<button onClick={()=>query('')}>ניקוי חיפוש</button>:live?live.add:<button onClick={()=>add({parent:item?.type==='רכיב'?item.parent:id})}>＋ הוספה ללוח</button>}</div>
 {!search&&id==='all'&&kids("all").every(x=>x.type==='מערכת')&&kids("all").length<=12&&<div className="overview">{kids("all").map((group,i)=><button key={group.id} onClick={()=>go(group.id)}>{i<4&&s.devices.length?<img alt="" src={photos[["module","pdh","rio","ll4"][i]]}/>:thumb(group)}<strong>{group.name}</strong><small>{stat(group.id)} רכיבים</small></button>)}</div>}
 {search?<section>{selected.length?selected.map(card):'לא נמצאו התאמות'}</section>:<>
 {corner&&db.review[corner]&&<button className="wait" onClick={()=>mode('cad')}>השרטוט השתנה · בדקו את ההשפעה על המודול ←</button>}
 <div className="tabs">{[['info',id==='all'?'כל המבנה':item.type==='רכיב'?'פרטי רכיב':'מבנה'],...(item?.type==='רכיב'?[]:[['list','טבלת רכיבים']]),['wires','חיווט · '+(live?.legacy?(live.legacy.problem?'לבדיקה':live.legacyRows(inside).length):links.length)],['tasks','משימות · '+tasks.length],['cad','Onshape']].map(([k,label])=><button key={k} aria-pressed={tab===k} onClick={()=>mode(k)}>{label}</button>)}</div>
 {live&&live.info(id,tab,inside)}
 {tab==='list'&&matrix}
 {tab==='info'&&id==='all'&&<section><h2>{counts('מערכת')} מערכות · {counts('תת־מערכת')} תתי־מערכות · {counts('רכיב')} רכיבים</h2>
 {selected.map(n=>n.type!=='מערכת'?card(n):<details key={n.id} open={n.id==='g0'||n.planned&&n===selected[0]}><summary>{n.name} · {stat(n.id)} רכיבים</summary>{kids(n.id).map(card)}<button onClick={()=>go(n.id)}>פתיחת {n.name} ←</button></details>)}</section>}
 {tab==='info'&&item&&<>
 {item.planned&&<section className="focus">{thumb(item)}<div><small>בתכנון · {item.type}</small><h2>{item.model||item.name}</h2><p>{item.desc}</p></div></section>}
 {item.d&&<section className="focus">{thumb(item)}<div><small>{item.type} · {item.team}</small><h2 dir="auto">{item.model}</h2><p>{item.desc}</p><div className="chips">{item.d.can!=null&&<b dir="ltr">CAN ID {item.d.can}</b>}{item.d.ch!=null&&<b dir="ltr">PDH CH {item.d.ch}</b>}</div></div></section>}
 {selected.length>0&&<section><h2>מה יש בפנים?</h2>{selected.map(card)}</section>}
 {!live&&!item.d&&item.team&&<section><b>{item.team} · בתכנון בלבד</b><p>הפריט מופיע בלוח גם לפני שיש לו מודל או חיווט.</p></section>}
 {corner&&<section><h2>מה צריך לעבוד יחד?</h2><p>התוכנה שולחת זווית ומהירות. חיישן הזווית מדווח על הכיוון בפועל, מנוע ההיגוי מתקן אותו ומנוע הנסיעה מסובב את הגלגל.</p><button onClick={()=>mode('tasks')}>למשימות הצוותים ←</button></section>}
 {!live&&item.team&&!item.d&&<button onClick={()=>add(item)}>עריכת פרטים</button>}
 </>}
 {tab==='wires'&&live?.legacy&&live.legacyView(inside)}
 {tab==='wires'&&!live?.legacy&&<section><h2>מאיפה ולאן?</h2><p>בחרו חיבור כדי לבודד אותו על הרובוט. האורכים משוערים. יש לאמת מחברים ומסלולים בסדנה.</p>
 {issues.map((f,i)=><p key={i}>{full(f.id)} · {f.reason}</p>)}
 {!links.length&&<p>אין חיבור מתוכנן לרכיב זה.</p>}
 {links.map(r=><button className="wireline" key={r.uid} onClick={()=>show('',r.uid)}><b className={r.layer}>{layers[r.layer]}</b><span>{full(r.a)} ↔ {full(r.b)}<small dir="ltr">{r.tag}</small></span><bdi>{r.points?r.mm+' mm':'לבדיקה'} ‹</bdi></button>)}</section>}
 {tab==='tasks'&&(live?live.tasks(tasks,id):<section><h2>מי עושה מה?</h2>
 {!tasks.length?<p>בהדגמה יש משימות לארבעת מודולי ההנעה בלבד.</p>:<>
 <p>סמנו ביצוע לפי הסדר. סימון כאן מדמה התקדמות בלבד. משימות שכבר בוצעו נשמרות גם אם נפתחת תלות מחדש.</p>
 <select aria-label="סינון לפי צוות" value={filter} onChange={e=>filterBy(e.target.value)}><option value="">כל הצוותים</option>{[...new Set(tasks.map(t=>t.who))].map(x=><option key={x}>{x}</option>)}</select>
 {tasks.filter(t=>!filter||filter===t.who).map(t=>{
 const ok=k=>!!db.done[k]&&!db.review[k.slice(0,2)]&&jobs[Number(k.at(-1))][3].every(i=>ok(k.slice(0,2)+i))
 const wait=t.deps.filter(k=>!ok(k)),blocked=wait.length||db.review[t.c]
 return <div className="job" key={t.key}><small>{t.who} · {find(t.c).name}</small><strong>{t.name}</strong><p>{t.desc}</p>
 {blocked?<small className="wait">{db.done[t.key]?'ביצוע קודם שמור · ':''}{db.review[t.c]?'נדרשת בדיקת שינוי ב־Onshape':'ממתינים למשימה '+wait.map(k=>jobs[Number(k.at(-1))][1]).join(' + ')}</small>:<button onClick={()=>set({...db,done:{...db.done,[t.key]:!db.done[t.key]}})}>{db.done[t.key]?'✓ בוצע · פתיחה מחדש':'סימון ביצוע'}</button>}
 </div>})}</>}</section>)}
 {tab==='cad'&&(live?live.cad(id,inside):<section><h2>איזה שרטוט שייך למודול?</h2><p>תרגול מקומי עם גרסאות דמה של Onshape. אין חיבור לחשבון ואין שינוי בשרטוט אמיתי.</p>
 {!corner&& !corners.some(c=>ids.has(c))&&<p>אין שיוך לשרטוט בדוגמה זו.</p>}
 {corners.filter(c=>corner===c||ids.has(c)).map(c=>{
 const part=activeOption(db.cad).parts.find(p=>p.id===h.ids[c]),asset=db.cad.assets.find(a=>a.id===part.assetId)
 return <div className="job" key={c}><strong>{find(c).name} · MK4i · גרסה {asset.snapshotId}</strong>
 <p>משויך לאותו מודול בסטודיו. שני המנועים והמקודד נשארים משויכים לפינה זו.</p>
 {asset.snapshotId==='A'?<button onClick={()=>revision(c)}>תרגול קבלת גרסה B לבדיקה</button>:db.review[c]?<><p className="wait">תרחיש לבדיקה · שינוי במיקום התושבת. בדקו מחדש מרווחי סיבוב, גישה למחברים ואורך צמה. משימות המודול בהמתנה.</p><button onClick={()=>set({...db,review:{...db.review,[c]:false}})}>סיום בדיקת השינוי בהדגמה</button></>:<b>בדיקת השינוי הסתיימה</b>}</div>})}</section>)}
 </>}
 {!live&&<p className="hint">דגם לימוד G3 · משימות ושרטוטים לדוגמה בלבד · אין אישור לחיווט פיזי</p>}
 </div>
 {form&&<dialog ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={()=>add(null)}><form onSubmit={e=>{
 e.preventDefault();const fields=Object.fromEntries(new FormData(e.currentTarget))
 if(!fields.name.trim()||kids(form.parent).some(n=>n.name.trim().toLowerCase()===fields.name.trim().toLowerCase()&&n.id!==form.id)){e.currentTarget.elements.namedItem('name').setCustomValidity('בחרו שם ייחודי במערכת');e.currentTarget.reportValidity();return}
 const node={...form,...fields,id:form.id||crypto.randomUUID()}
 set({...db,custom:form.id?db.custom.map(n=>n.id===node.id?node:n):[...db.custom,node]});go(node.id);add(null)
 }}><h2>{form.id?'עריכה':'הוספת פריט לתכנון'}</h2><p>בתוך {find(form.parent)?.name||'הרובוט'} · אפשר לתכנן לפני בניית מודל.</p>
 <label>סוג<select name="type" defaultValue={form.type}>{(form.id?[form.type]:form.parent==='all'?['מערכת']:['תת־מערכת','רכיב']).map(x=><option key={x}>{x}</option>)}</select></label>
 <label>שם<input name="name" defaultValue={form.name} onInput={e=>e.target.setCustomValidity('')} required maxLength={70}/></label>
 <label>מה התפקיד שלו?<input name="desc" defaultValue={form.desc} required maxLength={160}/></label>
 <label>צוות אחראי<select name="team" defaultValue={form.team}>{[...new Set(jobs.map(j=>j[0]))].map(x=><option key={x}>{x}</option>)}</select></label>
 <button className="primary">שמירה בלוח</button> <button type="button" onClick={()=>add(null)}>ביטול</button>
 {form.id&&!kids(form.id).length&&<button type="button" onClick={()=>{if(confirm('להסיר את הפריט מהדוגמה?')){set({...db,custom:db.custom.filter(x=>x.id!==form.id)});add(null);go(form.parent)}}}>הסרה</button>}
 </form></dialog>}
 </div>
}
