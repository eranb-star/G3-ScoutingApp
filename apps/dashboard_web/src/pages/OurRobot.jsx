import React,{useEffect,useMemo,useRef,useState} from 'react'
import {Box3,Vector3} from 'three'
import {Link,useSearchParams} from 'react-router-dom'
import {supabase} from '../supabase'
import {useMemberAuth} from '../lib/memberAuth'
import {readBuildPages} from '../lib/robotBuildWorkspace'
import {studioOpen} from '../lib/robotStudioApi'
import {loadUpload,disposeObject} from '../lib/robotStudioGeometry'
import {getG3Pack} from '../lib/g3Parts'
import {initializeMeshes} from '../../prototype/model'
import {Directory,Summary} from './RobotConnections'
import {connectionIndex,deviceName} from '../wiring/connectionIndex.mjs'
import {planFor,prepareProposal} from '../wiring/robotPlans'
import {editable,issue,layers,paint} from '../../prototype/auto'
import {combine,compose,readOriginal,originalAssembly,sources,reviewName} from '../wiring/ourRobot'
import Studio from '../components/RobotStudioCanvas'
import './ourRobot.css'

const proposalGroups={all:'כל הרובוט',base:'שלדה ומנגנונים',intake:'אינטייק',support:'תושבות ותמסורת'}
const tabs=['הרובוט','מכלולים','חיווט','בדיקות','מקורות']
export default function OurRobot(){
 const owner=useMemberAuth().profile?.id
 const [query,setQuery]=useSearchParams(),id=query.get('design')
 const [models,list]=useState([]),[entry,show]=useState(null),[error,fail]=useState(''),[attempt,retry]=useState(0)
 useEffect(()=>{
  let current=true,root,raw,job
  show(null);fail('')
  async function load(){
   if(!owner)return
   const matches=await readBuildPages((a,z)=>supabase.from('robot_studio_scenes').select('id,name,revision,updated_at').eq('owner_id',owner).contains('document->options',JSON.stringify([{name:reviewName}])).order('updated_at',{ascending:false}).order('id').range(a,z))
   if(!current)return
   list(matches)
   if(!matches.length)throw Error('ההרכבה המקורית פרטית. אפשר לפתוח את התכנונים שבגישה שלך בסטודיו.')
   if(!id){setQuery({design:matches[0].id},{replace:true});return}
   if(!matches.some(m=>m.id===id))throw Error('התכנון המבוקש לא זמין בחשבון הזה.')
   const row=await studioOpen(id)
   const {asset,state}=sources(row.document)
   if(row.owner_id!==owner)throw Error('אין גישה למקור הפרטי.')
   const storage=supabase.storage.from('robot-studio-assets')
   const [pack,file,original]=await Promise.all([getG3Pack(),storage.download(asset.path),storage.download(owner+'/'+row.id+'-original-v1.glb')])
   if(!current)return
   initializeMeshes(pack)
   if(file.error||original.error)throw Error('לא ניתן לטעון את קובצי ההרכבה הפרטיים. בדקו את החיבור וההרשאות.')
   const bytes=await file.data.arrayBuffer()
   if(!current)return
   root=await loadUpload(bytes,'glb',asset.scale)
   if(!current){disposeObject(root);return}
   const source=combine(root,state)
   job=prepareProposal(source.state,pack)
   source.ready=job.ready
   raw=await readOriginal(await original.data.arrayBuffer())
   if(!current){disposeObject(raw);return}
   show({proposal:source,original:originalAssembly(raw,source),row})
  }
  load().catch(e=>{if(current)fail(e.message||'לא ניתן לטעון את הרובוט')})
  return ()=>{current=false;job?.stop();if(root)disposeObject(root);if(raw)disposeObject(raw)}
 },[id,attempt,owner])
 useEffect(()=>{
  if(!entry)return
  let alive=true
  async function verify(){
   if(document.hidden)return
   const {data,error}=await supabase.from('robot_studio_scenes').select('revision').eq('id',id).maybeSingle()
   if(!alive)return
   if(error||!data){show(null);fail('יש לאמת מחדש את הגישה לתכנון.');return}
   if(data.revision!==entry.row.revision)fail('נשמרה גרסה חדשה. טעינה מחדש תאפס את הניסוי המקומי.')
  }
  const t=setInterval(verify,30000)
  document.addEventListener('visibilitychange',verify)
  return ()=>{alive=false;clearInterval(t);document.removeEventListener('visibilitychange',verify)}
 },[entry,id])
 return <main dir="rtl" className="ourbot">
  <div className="ob-head"><div><Link to="/robot-build">רובוט והנדסה</Link><h1>הרובוט שלנו</h1></div>
  <div>{models.length>1&&<select aria-label="בחירת רובוט" value={id||''} onChange={e=>setQuery({design:e.target.value})}>{models.map(m=><option key={m.id} value={m.id}>{m.name} · v{m.revision}</option>)}</select>}
  <Link to="/robot-build/studio">כל התכנונים בסטודיו</Link></div></div>
  {error&&<p role="alert">{error} <button onClick={()=>retry(x=>x+1)}>טעינה מחדש</button></p>}
  {entry&&entry.row.id===id&&entry.row.owner_id===owner?<Robot key={id} {...entry}/>:!error&&<p role="status">טוענים את ההרכבה הפרטית ומחשבים את החיווט. בפתיחה הראשונה זה עשוי לקחת כמה שניות…</p>}
 </main>
}
function Robot({original,proposal,row}){
 const [mode,switchMode]=useState('wired')
 const [hidden,hide]=useState([])
 const bare=mode==='bare',proposed=mode==='proposal'
 const source=proposed?proposal:original
 const groups=proposed?proposalGroups:{all:'כל הרובוט',drive:'חלקי MK4i',hardware:'מנועים, מתאמים ומצבר',base:'שאר חלקי המקור'}
 const drafts=useRef(new Map())
 const [s,set]=useState(source.state),[tab,change]=useState(0),[group,isolate]=useState('all')
 const [selected,select]=useState(''),[wire,trace]=useState(''),[layer,filter]=useState('all'),[search,find]=useState(''),[note,say]=useState('')
 const api=useRef(),stage=useRef()
 const [shell,toggleShell]=useState(true)
 const {rows,faults,by}=planFor(s)
 const cards=useMemo(()=>connectionIndex(rows,by),[rows,by])
 const [pending,wait]=useState('')
 const request=useRef(0)
 const latestState=useRef(s)
 useEffect(()=>{latestState.current=s},[s])
 useEffect(()=>()=>{request.current++},[])
 const wiring=tab===2||tab===3
 const part=by[selected],active=rows.find(r=>r.uid===wire)
 const cables=rows.filter(r=>(layer==='all'||r.layer===layer)&&(!part||r.a===selected||r.b===selected))
 const data=useMemo(()=>compose(source,s,!bare&&group==='all'?(active?[active]:cables):[],group,wiring,selected,shell,bare,hidden),[source,s,group,wiring,selected,wire,layer,shell,bare,hidden])
 function fit(full=false){
  const canvas=stage.current?.querySelector('canvas')
  if(!canvas?.clientWidth||!canvas.clientHeight)return
  // 57:229 is a separate elevated game ball, outside the robot envelope.
  const boxes=source.items.filter(m=>(full===true||!['57:229','original:187','original:137','original:300'].includes(m.key))&&(group==='all'||m.group===group)).map(m=>m.box)
  if(!shell)boxes.splice(0,boxes.length,new Box3(new Vector3(-.39,-.39,0),new Vector3(.39,proposed?.69:.39,.38)))
  const target=boxes.reduce((b,v)=>b.union(v),new Box3()).getCenter(new Vector3())
  const eye=new Vector3(1,1.3,wiring?3.6:1.35).normalize()
  const right=new Vector3(0,0,1).cross(eye).normalize(),up=eye.clone().cross(right)
  const aspect=canvas.clientWidth/canvas.clientHeight
  let distance=.3
  for(const {min,max} of boxes)for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]){
   const v=new Vector3(x,y,z).sub(target)
   distance=Math.max(distance,v.dot(eye)+1.12*Math.max(Math.abs(v.dot(right))/aspect,Math.abs(v.dot(up)))/Math.tan(Math.PI/9))
  }
  api.current?.restore({camera:eye.multiplyScalar(distance).add(target).toArray(),target:target.toArray()},false)
 }
 useEffect(()=>{
  const observer=new ResizeObserver(fit)
  observer.observe(stage.current)
  return()=>observer.disconnect()
 },[group,wiring,mode,shell])
 function go(i){
  if(i!==2)toggleShell(true);change(i);select('');trace('');filter('all');isolate('all');find('');say('')
 }
 async function choose(next){
  const token=++request.current
  if(next!==mode){
   wait(next)
   if(next==='proposal')await proposal.ready
   // Paint feedback and release the input event before building the WebGL scene.
   await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
   if(token!==request.current)return
  }
  wait('')
  if(next!==mode){
   drafts.current.set(source,latestState.current)
   const dest=next==='proposal'?proposal:original
   set(drafts.current.get(dest)||dest.state)
   switchMode(next);hide([])
  }
  go(0)
 }
 function pick(id){
  if(bare&&by[id]){go(1);isolate('hardware');return}
  if(id.startsWith('cad-')){go(1);isolate(id.slice(4));return}
  const link=rows.find(r=>r.uid===id)
  if(!link&&!by[id])return
  go(2)
  if(link)trace(id)
  else select(id)
 }
 function shift(x,y){
  const d={...part,x:part.x+x,y:part.y+y}
  const errors=issue(s,d)
  if(errors.length){say(errors.join(' · '));return}
  say('');set({...s,devices:s.devices.map(o=>o.id===selected?d:o)})
 }
 const dirty=s!==source.state
 const counts=Object.fromEntries(Object.keys(groups).map(k=>[k,source.items.filter(x=>k==='all'||x.group===k).length]))
 const rowLabel=r=><>מ־<bdi>{deviceName(by[r.a])}</bdi> אל <bdi>{deviceName(by[r.b])}</bdi></>
 return <>
 <div className="ob-sub"><strong>{proposed?'הצעה בלבד · Q70':'מקור · chassis offseason'}</strong><span>גרסה {row.revision} · {dirty?'ניסוי מקומי בלבד':'השינויים כאן לא נשמרים'}</span>
 {dirty&&<button onClick={()=>{set(source.state);say('')}}>איפוס כל ההזזות</button>}</div>
 <div className="ob-modes" role="group" aria-label="בחירת גרסת הרובוט">
 {Object.entries({bare:'מקור בלבד',wired:'מקור עם חיווט',proposal:'שיפורים מוצעים'}).map(([k,t])=><button key={k} aria-pressed={mode===k} onClick={()=>choose(k)}>{t}<small>{{bare:'השרטוט המקורי',wired:'חשמל ותקשורת',proposal:'חלופת Q70'}[k]}</small></button>)}
 </div>
 {pending&&<p role="status">{pending==='proposal'?'מכינים את חלופת Q70…':'טוענים את המקור…'}</p>}
 {proposed&&<details className="ob-options"><summary>השוואת ההופר · הצגה והסתרה</summary>
 <p>הכיסוי משופע לתוך חלל האגירה. הקיבולת לא אומתה. הסתרה משנה רק את התצוגה.</p>
 {[['hood','כיסוי עליון'],['wall','דפנות צד'],['back','דופן אחורית']].map(([k,t])=><label key={k}><input type="checkbox" checked={!hidden.includes(k)} onChange={()=>hide(hidden.includes(k)?hidden.filter(v=>v!==k):[...hidden,k])}/>{t}</label>)}</details>}
 <nav aria-label="תצוגות הרובוט">{tabs.map((t,i)=>bare&&(i===2||i===3)?null:<button key={t} aria-pressed={tab===i} onClick={()=>go(i)}>{t}{i===3?' · '+faults.length:''}</button>)}{!bare&&<button className="ob-reveal" aria-pressed={!shell} onClick={()=>{if(shell)go(2);toggleShell(!shell)}}>{shell?'חשיפת אלקטרוניקה':'החזרת המבנה'}</button>}</nav>
 <div className="ob-grid">
 <section className="ob-stage" ref={stage} aria-label="הרכבה תלת־ממדית">
 <div className="ob-tools">{[['iso','תלת־ממד'],['top','מבט על'],['front','חזית']].map(([k,t])=><button key={k} onClick={()=>api.current?.view(k)}>{t}</button>)}
 <button onClick={()=>fit(true)}>הכול</button><button onClick={()=>document.fullscreenElement?document.exitFullscreen():stage.current?.requestFullscreen?.()}>מסך מלא</button></div>
 <Studio renderOnChange ref={api} {...data} selected={selected} onSelect={pick} onTransform={()=>{}} mode="translate" space="world" present motion={0} isolated={false}/>
 <div className="ob-caption">{active?active.tag:part?.label||groups[group]} · {wiring?cables.filter(r=>r.xyz&&(!wire||wire===r.uid)).length+' מסלולים':'גררו לסיבוב · צבטו להגדלה'}</div>
 </section>
 <section className="ob-panel" key={[tab,selected,wire].join(':')}>
 {tab===0&&<>
 <h2>מה יש ברובוט?</h2>
 <p>{bare?'הייצוא המקורי בלבד. בחרו מכלול כדי לבודד אותו.':proposed?'גרסת ניסוי עם כיסוי ותמסורת חלופית.':'המבנה המקורי עם הצעת חיווט. לחצו על חשיפת אלקטרוניקה כדי לראות מתחת למכלולים.'}</p>
 {!bare&&<button className="ob-open" onClick={()=>go(2)}>מפת חיבורים · PDH ו־CAN</button>}
 {[[1,'חלקים בהרכבה',counts.all],[2,'רכיבים בתכנון החשמלי',cards.size],[2,'מסלולי חיווט',rows.filter(r=>r.xyz).length],[3,'התראות מיקום',faults.length]].filter(([i])=>!bare||i===1).map(([i,t,n])=><button className="ob-row" key={t} onClick={()=>go(i)}><b>{n}</b>{t}<span>‹</span></button>)}
 {proposed&&<p>באדום מופיעים חלקים לבדיקת חפיפה מכנית.</p>}
 {!proposed&&<p>שני חלקים מרוחקים וכדור נמצאים בייצוא המקורי. לחצו על ״הכול״ כדי לראות אותם.</p>}
 {!bare&&!proposed&&<><h3>מנועים ששויכו למקור</h3>
 {['original14','original233'].map(id=><button className="ob-row" key={id} onClick={()=>pick(id)}><bdi>Kraken X60 · {id.slice(8)}</bdi><bdi>PDH {by[id].ch} · CAN {by[id].can}</bdi></button>)}
 <p>הערוצים ומזהי ה־CAN מוצעים לבדיקה. השיוכים השמורים נשארו ללא שינוי.</p></>}
 </>}
 {tab===1&&<><h2>בחירת מכלול</h2><p>לחצו כדי לבודד את החלקים במודל.</p>{Object.entries(groups).map(([k,t])=><button className="ob-row" aria-pressed={group===k} key={k} onClick={()=>isolate(k)}>{t}<span>{counts[k]}</span></button>)}
 {!bare&&group!=='all'&&source.items.some(m=>m.group===group&&m.id)&&<><h3>מנועים ומצבר בהרכבה</h3>{source.items.filter(m=>m.group===group&&m.id).map(m=><button key={m.key} className="ob-row" onClick={()=>pick(m.id)}>{by[m.id].label}<span>חיווט</span></button>)}</>}</>}
 {tab===2&&<>
 {(part||active)&&<button onClick={()=>active?trace(''):(select(''),say(''))}>→ {active?'חזרה לחיבורים':'כל הרכיבים'}</button>}
 <h2>{active?layers[active.layer]:part?deviceName(part):'מפת חיבורים'}</h2>
 {active?<><p>{rowLabel(active)}</p><bdi>{active.tag} · {active.xyz?active.mm+' mm':'אין מסלול'}</bdi>
 {active.protection&&<p>הגנה מוצעת · <bdi>{active.protection.amps} A · {active.protection.awg} AWG</bdi> · {active.protection.guard}</p>}
 {active.fixedJunction&&<p>הגנה משותפת לזוג מקודדים</p>}
 {[active.a,active.b].map(k=><button className="ob-row" key={k} onClick={()=>pick(k)}>{by[k].label}<span>‹</span></button>)}</>:<>
 {part&&cards.has(selected)&&<Summary card={cards.get(selected)} by={by}/>}
 {part&&editable(part)&&!source.mapped.has(selected)&&<>
 <p>ניסוי הזזה ב־10 מ״מ · השינוי לא נשמר</p>
 <div className="ob-move" dir="ltr">{[['←',-10,0],['↑',0,10],['↓',0,-10],['→',10,0]].map(([t,x,y])=><button key={t} onClick={()=>shift(x,y)}>{t}</button>)}</div>
 <small dir="ltr" role="status">X {part.x} · Y {part.y} mm</small>{note&&<p role="alert">{note}</p>}</>}
 {part&&source.mapped.has(selected)&&<p>מיקום קבוע לפי ההרכבה. יציאות הכבלים משוערות.</p>}
 <div className="ob-filters">{Object.entries(layers).filter(([k])=>k!=='none').map(([k,t])=><button key={k} aria-pressed={layer===k} onClick={()=>{filter(k);find('')}}>{paint[k]&&<i style={{background:paint[k]}}/>}{t}</button>)}</div>
 {!part&&<Directory cards={cards} by={by} layer={layer} search={search} find={find} pick={id=>{select(id);toggleShell(false)}}/>}
 {part&&cables.map(r=><button className="ob-row" key={r.uid} onClick={()=>trace(r.uid)}><div><i style={{background:paint[r.layer]}}/>{layers[r.layer]} · <bdi>{r.tag}</bdi><br/>{r.a===selected?'אל ':'מ־'}<bdi>{deviceName(by[r.a===selected?r.b:r.a])}</bdi></div><span dir="ltr">{r.xyz?r.mm+' mm':'—'}</span></button>)}
 {part&&!cables.length&&<p>אין חיבורים מהסוג הזה. בחרו ״הכול״.</p>}
 </>}
 </>}
 {tab===3&&<><h2>מה דורש בדיקה?</h2><p>התראות התבנית החשמלית. לחצו על רכיב כדי לבחון את החיווט שלו.</p>
 {faults.map((f,i)=><button key={i} className="ob-row" onClick={()=>pick(f.id)}><div><strong>{by[f.id]?.label}</strong><br/>{f.reason}</div><span>‹</span></button>)}
 {!faults.length&&<p>אין התראות מיקום בתכנון הנוכחי.</p>}
 <h3>בדיקות חיווט</h3>
 <p>{rows.filter(r=>r.xyz).length} מתוך {rows.length} מסלולים מחושבים. {rows.filter(r=>r.fit?.problems.length).length} מסלולים עם התראות מחבר או כיפוף.</p>
 {rows.filter(r=>r.fit?.problems.length).map(r=><button className="ob-row" key={r.uid} onClick={()=>{go(2);trace(r.uid)}}>{rowLabel(r)} · {r.fit.problems.join(' · ')}</button>)}
 <h3>בדיקות מכניות</h3><p>{proposed?source.items.filter(m=>m.review).length+' חלקים לבדיקת חפיפה בהצעה.':'מיקום המקודדים מבוסס על קדחי ה־MK4i. גבול המצבר נבדק בגובה הקורה האחורית. המצלמה האחורית מוגבהת בתכנון החשמלי בלבד.'} התצוגה סטטית. נדרש אימות מיקומי מחברים, תנועת צמות ומרווחים.</p></>}
 {tab===4&&<><h2>מקורות התכנון</h2><p>גרסה {row.revision} · {row.name}</p><h3>מקור · chassis offseason.glb</h3><p>291 מופעים מייצוא מקומי. אין רענון מ־Onshape.</p><h3>הצעה · Q70</h3><p>614 חלקים בגרסה הניסיונית בלבד.</p><h3>חיווט אוטומטי · D</h3><p>מוצגים החיבורים המחושבים בלבד. שכבת הכבלים הישנה מוסתרת.</p>
 <Link to={'/robot-build/studio?design='+row.id}>גרסאות ועריכה בסטודיו ↗</Link></>}
 </section></div>
 <p className="ob-warning">לתכנון בלבד · מיקומי המחברים משוערים. אין לחתוך כבלים או לחבר מתח לפי התצוגה.</p>
 </>
}
