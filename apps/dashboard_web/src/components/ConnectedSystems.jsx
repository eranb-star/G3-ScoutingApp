import {workspaceRead} from '../lib/workspaceRead'
import React,{useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {Link} from 'react-router-dom'
import {supabase} from '../supabase'
import {readBuildPages} from '../lib/robotBuildWorkspace'
import {activeOption,validateScene} from '../lib/robotStudio'
import {getG3Pack} from '../lib/g3Parts'
import {compatible} from '../wiring/harnessScene'
import {studioLoadAsset} from '../lib/robotStudioApi'
import {disposeObject} from '../lib/robotStudioGeometry'
import {buildHarness} from '../wiring/assembly.mjs'
import {kinds} from '../wiring/routes.mjs'
import HarnessDesk from '../wiring/HarnessDesk'
import SystemsStart from './SystemsStart'
import {Board} from '../../prototype/SystemMap'
import {initializeMeshes} from '../../prototype/model'
import {thumbnails} from '../../prototype/photos'
import style from '../../prototype/systems.css?inline'
import desk from '../../prototype/desk.css?inline'

const page=q=>readBuildPages((a,b)=>workspaceRead(()=>q().range(a,b)))
const blank={state:{devices:[]},ids:{}}
const initial={catalog:[],cad:[],routes:[],design:null}
async function existingRoutes(scene,option){
 if(!option.wiring)return null
 const assets=new Map()
 try{
 for(const asset of scene.assets){
 if(option.parts.some(p=>p.assetId===asset.id))assets.set(asset.id,await studioLoadAsset(asset))
 }
 const report=buildHarness(scene,assets,option.wiring)
 if(!report.report)return {problem:report.problems.join(' · ')}
 return {rows:report.report.rows.map(r=>({a:r.a.partId,b:r.b.partId,label:r.a.label+' ↔ '+r.b.label,type:kinds[r.type],length:r.points?r.mm:null})),warnings:report.problems}
 }catch{return {problem:'לא ניתן לחשב את החיווט כעת. בדקו את התכנון באלקטרוניקה.'}}
 finally{for(const object of assets.values())disposeObject(object)}
}
export async function load(project,choice,jobs,previous){
 const [catalog,cad]=await Promise.all([
 page(()=>supabase.from('robot_studio_scenes').select('id,name,revision').eq('document->>projectId',project).order('updated_at',{ascending:false}).order('id')),
 page(()=>supabase.from('robot_studio_cad_library').select('source_id,snapshot_id,name,approved_at').is('revoked_at',null).order('approved_at',{ascending:false}).order('snapshot_id')).catch(()=>null)])
 const routes=[]
 for(let i=0;i<jobs.length;i+=80)routes.push(...await page(()=>supabase.from('task_routing').select('task_id,lead_team,partners').in('task_id',jobs.slice(i,i+80)).order('task_id')))
 const id=choice||catalog[0]?.id
 if(!id||id==='plan')return {catalog,cad,routes,design:null}
 if(!catalog.some(d=>d.id===id))return {catalog,cad,routes,design:null,missing:true}
 const {data:design,error}=await workspaceRead(()=>supabase.from('robot_studio_scenes').select('id,revision,name,document').eq('id',id).eq('document->>projectId',project).single())
 if(error||design?.document?.projectId!==project||design.id!==id)throw Error('access')
 const access=await workspaceRead(()=>supabase.rpc('studio_source_access',{p_document:design.document}))
 if(access.error||access.data!==true)throw Error('access')
 validateScene(design.document)
 const option=activeOption(design.document)
 if(!compatible(option))return {catalog,cad,routes,design,option,
 legacy:previous?.design?.id===id&&previous.design.revision===design.revision&&previous.legacy?.rows?previous.legacy:await existingRoutes(design.document,option),h:{state:blank.state,ids:Object.fromEntries(option.parts.map(p=>['studio:'+p.id,p.id]))}}
 const h=option.g3Harness
 if(!Array.isArray(h.state?.devices)||new Set(h.state.devices.map(d=>h.ids[d.id])).size!==h.state.devices.length||h.state.devices.some(d=>!option.parts.some(p=>p.id===h.ids[d.id])))throw Error('mapping')
 initializeMeshes(await getG3Pack());thumbnails()
 return {catalog,cad,routes,design,option,h}
}

export default function ConnectedSystems(props){
 const {project,items,tree,data}=props
 const [,paint]=useState(0)
 useEffect(()=>{
  let active=true
  getG3Pack().then(pack=>{if(active){initializeMeshes(pack);thumbnails();paint(1)}}).catch(()=>{})
  return()=>{active=false}
 },[])
 const host=useRef(null),[root,attach]=useState(null)
 const first=items.map(x=>tree[x.id]?.studio?.scene).find(Boolean)
 const [choice,pick]=useState(first||(items.some(x=>tree[x.id]?.plan)?'plan':'')),[attempt,retry]=useState(0),[result,set]=useState(null)
 const ids=data.jobs.filter(t=>t.project_id===project.id).map(t=>t.id).join(',')
 useEffect(()=>{attach(host.current.shadowRoot||host.current.attachShadow({mode:'open'}))},[])
 useEffect(()=>{
 let active=true,pending=false,previous=null
 set(null)
 const refresh=async()=>{
 if(pending||!active||(previous&&(document.hidden||!navigator.onLine)))return
 pending=true
 try{
 const value=await load(project.id,choice,ids?ids.split(','):[],previous)
 previous=value
 if(active)set(old=>old&&JSON.stringify(old)===JSON.stringify(value)?old:value)
 }catch{if(active)set({...initial,failed:true})}finally{pending=false}
 }
 refresh()
 const timer=setInterval(refresh,30000)
 window.addEventListener('online',refresh);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh)
 return()=>{active=false;clearInterval(timer);window.removeEventListener('online',refresh);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)}
 },[choice,attempt,ids,project.id])
 return <div ref={host} dir="rtl">{root&&createPortal(<><style>{desk+style+`
 :host{display:block;color:#142338;font:16px Arial,sans-serif}
 .sys{min-height:0;border-radius:16px;overflow:hidden}.sys .shell{width:96%}
 .sys a,.returnbar a{display:inline-block;padding:10px;color:#a50056;font-weight:bold}
 .returnbar a{color:white}.sys .job select{max-width:100%}
 .sys .mast select{margin:0;flex:1;min-width:150px;width:100%;max-width:480px}
 .sys .mast button{margin:0}.sys .tools button{white-space:normal}
 .sys .returnbar button{color:white}
 @media(max-width:720px){.sys>.tools{display:flex;gap:4px}.sys>.tools a{font-size:14px;padding:8px 3px}.sys .shell{padding-top:0}.sys .head{margin-bottom:6px}.sys .mast b{display:none}}
 `}</style>
 {!result?<p role="status">טוען תכנונים והרשאות…</p>:<Panel key={(result.design?.id||'none')+':'+result.design?.revision} {...props} {...result} pick={pick} refresh={()=>retry(a=>a+1)}/>}
 </>,root)}</div>
}

function Panel({catalog,design,cad,legacy,routes,h=blank,option,missing,failed,pick,refresh,project,items,tree,maps,rows,data,edit,saveNode,openManager,canManage,dirty,addPlan}){
 const [message,say]=useState(''),[busy,spin]=useState(false)
 const base='&year='+project.work_season+'&project='+project.id
 const wiring='/workspace?tab=wiring'+base+(design?'&design='+design.id:'')
 const matches=k=>items.find(x=>{
 if(tree[x.id]?.archived)return false
 const b=tree[x.id]?.studio
 return b&&design&&b.scene===design.id&&b.option===option.id&&b.part===h.ids[k]&&!!h.ids[k]
 })
 const reverse=x=>Object.keys(h.ids).find(k=>matches(k)?.id===x.id)
 const visible=items.filter(x=>!tree[x.id]?.archived)
 const studioRows=option&&!h.state.devices.length?option.parts.map(part=>{
 const asset=design.document.assets.find(a=>a.id===part.assetId)
 return {id:'studio:'+part.id,name:part.name,parent:option.parts.some(p=>p.id===part.parent)?'studio:'+part.parent:'all',type:part.group?'תת־מערכת':'רכיב',desc:asset?.name||part.material,model:asset?.kind==='onshape'?'Onshape':'Studio'}
 }):[]
 const custom=studioRows.concat(visible.filter(x=>!reverse(x)&&(!design||!tree[x.id]?.plan)).map(x=>{
 const parent=visible.find(y=>y.id===tree[x.id]?.parent&&(!design||!tree[y.id]?.plan||reverse(y)))
 const plan=tree[x.id]?.plan
 if(plan)return {id:x.id,name:x.name,parent:parent?(reverse(parent)||parent.id):'all',type:plan.type,desc:plan.desc,model:plan.model,photo:plan.photo,planned:true,team:data.members.find(m=>m.id===tree[x.id]?.owner)?.display_name||plan.team}
 return {id:x.id,name:x.name,parent:parent?(reverse(parent)||parent.id):'all',type:parent?'תת־מערכת':'מערכת',desc:x.description,team:data.members.find(m=>m.id===tree[x.id]?.owner)?.display_name}
 }))
 const scope=k=>matches(k)||visible.find(x=>x.id===k)
 const jobsFor=(id,inside)=>{
 const subs=new Set(inside.map(n=>scope(n.id)?.id).filter(Boolean))
 const keys=new Set(maps.filter(m=>subs.has(m.subsystem_id)).map(m=>m.task_id))
 return rows.filter(t=>t.project_id===project.id&&keys.has(t.id))
 }
 const team=t=>{const route=routes.find(x=>x.task_id===t.id);return [route?.lead_team,...(route?.partners||[])].filter(Boolean).join(' + ')||data.projects.find(x=>x.id===t.project_id)?.subteam}
 const gantt=t=>'/workspace?tab=gantt&year='+project.work_season+'&project='+t.project_id+'&task='+t.id
 const deps=(set,title)=>!!set.size&&<div>{title} {[...set].map(key=>{
 const job=rows.find(j=>j.id===key)
 return job?<Link key={key} to={gantt(job)}>{job.done?'✓ ':''}{job.title} · {team(job)}</Link>:<small key={key}>משימה שאינה זמינה לצפייה</small>})}</div>
 const unlinked=rows.filter(t=>t.project_id===project.id&&!maps.some(m=>m.task_id===t.id))
 const tasks=(list,id)=><section><h2>עבודת הצוותים</h2>
 {id==='all'&&unlinked.length>0&&<details><summary>משימות הפרויקט שעדיין לא שויכו למערכת · {unlinked.length}</summary>{unlinked.map(t=><div key={t.id}><Link to={gantt(t)}>{t.title} · {team(t)} ←</Link></div>)}</details>}
 {!list.length&&<p>אין משימות מקושרות שזמינות לצפייה. בחרו מכלול ושייכו אותו למערכת בבניית הרובוט.</p>}
 {list.map(t=><div key={t.id} className="job"><small>{team(t)} · {data.members.find(x=>x.id===t.assignee_id)?.display_name||'ללא אחראי'} · {t.due_at?new Date(t.due_at).toLocaleDateString('he-IL',{timeZone:'Asia/Jerusalem'}):'ללא תאריך'}</small>
 <strong>{t.title}</strong><b className={t.blocked||t.cycle?'wait':''}>{t.done?'הושלמה':t.cycle?'תלות מעגלית':t.blocked?'חסומה':t.late?'צפוי איחור':'פתוחה'}</b>
 {deps(t.before,'תלויה ב־')}{deps(t.after,'בהמשך')}
 <Link to={gantt(t)}>למשימה בגאנט ←</Link><Link to={'/projects?project='+t.project_id+'&task='+t.id}>משימה ותלויות</Link></div>)}
 {canManage&&<button onClick={openManager}>קישור משימות קיימות</button>}</section>
 async function change(x,patch){
 if(busy||dirty||!edit)return
 spin(true);say('')
 try{
 if(patch.studio){
 const r=await supabase.from('robot_studio_scenes').select('revision').eq('id',design.id).eq('document->>projectId',project.id).single()
 if(r.error||r.data?.revision!==design.revision)throw Error()
 }
 if(patch.cad){
 const r=await supabase.from('robot_studio_cad_library').select('source_id').eq('snapshot_id',patch.cad.snapshot).is('revoked_at',null).single()
 if(r.error||r.data?.source_id!==patch.cad.source)throw Error()
 }
 if(!await saveNode(x.id,patch))throw Error()
 say('השיוך נשמר לצוות')
 }catch{say('השמירה לא אושרה. רעננו ובדקו את הגרסה וההרשאות.')}finally{spin(false)}
 }
 const binding=(id,x)=>h.ids[id]&&edit&&<form key={id} onSubmit={e=>{
 e.preventDefault()
 const target=visible.find(n=>n.id===new FormData(e.currentTarget).get('scope'))
 if(target&&!reverse(target)&&!x)change(target,{studio:{scene:design.id,option:option.id,part:h.ids[id],revision:design.revision}})
 }}>
 {x?<><button type="button" disabled={busy||dirty} onClick={()=>change(x,{studio:{...tree[x.id].studio,revision:design.revision}})}>אישור שיוך לגרסה זו</button> <button type="button" disabled={busy||dirty} onClick={()=>{if(confirm('לנתק את השיוך בלבד? המשימות והמודל יישמרו.'))change(x,{studio:null})}}>ניתוק מהמכלול</button></>:<>
 <label>לאיזו מערכת בבניית הרובוט שייך הפריט?<select name="scope" required><option value="">בחירת מערכת קיימת</option>{visible.filter(n=>!tree[n.id]?.studio).map(n=><option key={n.id} value={n.id}>{n.name}</option>)}</select></label>
 <button disabled={busy||dirty}>שמירת שיוך לצוות</button></>}</form>
 const warning=x=>{
 const node=tree[x.id],link=node?.studio,ref=node?.cad
 const current=cad?.find(a=>a.source_id===ref?.source)
 return [link&&(!reverse(x)||link.revision!==design?.revision)&&'יש לבדוק את השיוך לגרסת המודל',ref&&(!current?'השרטוט אינו זמין לאימות':current.snapshot_id!==ref.snapshot?'גרסת שרטוט שונה זמינה לבדיקה':'')].filter(Boolean).join(' · ')
 }
 const info=(id,tab,inside)=>{
 const x=scope(id),flags=visible.filter(n=>inside.some(y=>scope(y.id)===n)&&warning(n))
 return <>
 {flags.length>0&&<p className="wait">{flags.map(n=>n.name+' · '+warning(n)).join(' / ')}. בדקו גם את המשימות התלויות לפני המשך העבודה.</p>}
 {dirty&&<p className="wait">שמרו תחילה את שינויי המבנה בתחתית הדף.</p>}
 {message&&<p role="status">{message}</p>}
 {tab==='info'&&id!=='all'&&(x||h.ids[id])&&<section>
 {x?<><strong>{x.name}</strong><p>{x.description}</p><small>אחראי · {data.members.find(m=>m.id===tree[x.id]?.owner)?.display_name||'טרם נקבע'}</small></>:<p>מופע מתכנון הרובוט · עדיין לא שויך למשימות</p>}
 {binding(id,x)}
 {x&&tree[x.id]?.studio&&!reverse(x)&&edit&&<button disabled={busy||dirty} onClick={()=>{if(confirm('לנתק את השיוך לתכנון הקודם?'))change(x,{studio:null})}}>ניתוק השיוך הקודם</button>}
 </section>}</>
 }
 const cadPanel=(id,inside)=>{
 const scopes=visible.filter(x=>inside.some(n=>scope(n.id)===x))
 return <section><h2>שרטוטים מאושרים מ־Onshape</h2>
 <p>בחרו שרטוט מהספרייה הקבוצתית. שינוי שיוך אינו מחליף את הגאומטריה בסטודיו.</p>
 {!cad&&<p role="alert">לא ניתן לאמת גישה לספריית השרטוטים.</p>}
 {inside.map(n=>{
 const part=option?.parts.find(p=>p.id===h.ids[n.id])
 const a=part&&design.document.assets.find(a=>a.id===part.assetId)
 return a?.kind==='onshape'&&a.sourceId&&a.snapshotId?<Link key={n.id} to={'/engineering/cad?source='+encodeURIComponent(a.sourceId)+'&snapshot='+encodeURIComponent(a.snapshotId)}>{n.name} · גרסת המודל בסטודיו ↗</Link>:null
 })}
 {!scopes.length&&<p>שייכו את המכלול למערכת בלשונית המבנה כדי לקשר שרטוט.</p>}
 {scopes.map(x=>{
 const ref=tree[x.id]?.cad,approved=cad?.find(a=>a.source_id===ref?.source&&a.snapshot_id===ref?.snapshot)
 return <div className="job" key={x.id}><strong>{x.name}</strong>
 {approved?<Link to={'/engineering/cad?source='+approved.source_id+'&snapshot='+approved.snapshot_id}>{approved.name} · {new Date(approved.approved_at).toLocaleString('he-IL')} ↗</Link>:<p>{ref?'אין גישה לגרסה המקושרת':'אין שיוך'}</p>}
 {edit&&cad?.length>0&&<form onSubmit={e=>{e.preventDefault();const asset=cad.find(a=>a.snapshot_id===new FormData(e.currentTarget).get('snapshot'));if(asset&&asset!==approved&&(!ref||confirm('להחליף את גרסת הייחוס לאחר בדיקת ההשפעה על החיווט והמשימות?')))change(x,{cad:{source:asset.source_id,snapshot:asset.snapshot_id}})}}>
 <select name="snapshot" aria-label={'שרטוט עבור '+x.name} required><option value="">בחירת גרסה מאושרת</option>{cad.map(a=><option key={a.snapshot_id} value={a.snapshot_id} disabled={a===approved}>{a.name} · {new Date(a.approved_at).toLocaleString('he-IL')}</option>)}</select>
 <button disabled={busy||dirty}>אישור ושיוך שרטוט</button></form>}
 {edit&&ref&&<button disabled={busy||dirty} onClick={()=>change(x,{cad:null})}>ניתוק שרטוט</button>}
 </div>})}
 <Link to="/engineering/cad">לספריית Onshape ↗</Link></section>
 }
 const empty=!design&&!visible.length&&!catalog.length
 const banner=<>
 {!design?<SystemsStart {...{items,tree,project,data,addPlan,dirty,empty,edit}}/>:<button onClick={()=>pick('plan')}>למפת המערכות העצמאית והוספת מכלולים</button>}
 {!empty&&<><div className="mast"><b>לוח מערכות</b>
 {catalog.length>0&&<select  aria-label="תכנון להצגה" value={design?.id||''} onChange={e=>pick(e.target.value||'plan')}>
 <option value="">מפת המערכות בלבד</option>{catalog.map(c=><option value={c.id} key={c.id}>{c.name} · v{c.revision}</option>)}</select>}
 <button onClick={refresh}>רענון</button></div>
 <div className="tools"><Link to={wiring}>פתיחת התכנון באלקטרוניקה</Link>
 {design?.document?.options?.some(o=>o.name==='D · Q70 · תכנון חיווט בלבד')&&<Link to={'/robot-build/our-robot?design='+design.id}>הרובוט שלנו · הרכבה מלאה וחיווט</Link>}
 <Link to={'/workspace?tab=gantt'+base}>גאנט הפרויקט</Link></div>
 {!h.state.devices.length&&<p role="status">{failed?'טעינת החיבורים נכשלה. אפשר לנסות שוב או להשתמש במבנה הקיים.':missing?'התכנון המשויך אינו זמין. בחרו תכנון אחר.':legacy?'תכנון סטודיו · החיווט מחושב לפי השיוכים השמורים.':design?'לתכנון זה אין מפת חיווט אוטומטית. פתחו אותו בסטודיו.':'מפת תכנון עצמאית · חיווט מוצג רק בתכנון אלקטרוניקה מקושר.'}</p>}</>}{empty&&failed&&<button onClick={refresh}>טעינת התכנונים נכשלה · ניסיון נוסף</button>}</>
 const legacyRows=inside=>{
 const ids=new Set(inside.map(n=>h.ids[n.id]))
 return legacy?.rows?.filter(r=>ids.has(r.a)||ids.has(r.b))||[]
 }
 const legacyView=inside=>{
 const links=legacyRows(inside)
 return <section><h2>חיווט הסטודיו</h2>
 {legacy.problem?<p role="alert">{legacy.problem}</p>:<>
 <p>אומדן · {links.filter(r=>r.length!=null).length}/{links.length} מסלולים · {links.reduce((a,r)=>a+(r.length||0),0)} מ״מ</p>
 {links.map((r,i)=><div key={i} className="wireline"><b>{r.type}</b><span>{r.label}</span><bdi>{r.length==null?'לבדיקה':r.length+' mm'}</bdi></div>)}
 {legacy.warnings?.map((x,i)=><small key={i}>{x}</small>)}</>}
 <Link to={wiring}>למודל ולבדיקות באלקטרוניקה ←</Link></section>
 }
 return <Board live={{startOnly:empty,legacy,legacyRows,legacyView,h,custom,review:{},info,banner,tasks,jobsFor,cad:cadPanel,add:canManage?<button onClick={openManager}>＋ מערכת או משימות</button>:null,
 viewer:(v,back)=><><div className="returnbar"><button onClick={back}>→ חזרה ללוח המערכות</button><Link to={wiring}>עריכה באלקטרוניקה</Link></div>
 <HarnessDesk option={option} initialPart={v.part} initialWire={v.wire} editable={false}/></>}}/>
}
