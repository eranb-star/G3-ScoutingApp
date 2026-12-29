import React,{lazy,Suspense,useState,useEffect,useRef} from 'react'
import {Link} from 'react-router-dom'
import {useMemberAuth} from '../lib/memberAuth'
import {supabase} from '../supabase'
import {useLocalization} from '../lib/localization'
import {readBuildPages} from '../lib/robotBuildWorkspace'
import {activeOption,newScene,newPart} from '../lib/robotStudio'
import {g3Parts} from '../lib/g3Parts'
import {assign} from './assembly.mjs'
import {kinds} from './routes.mjs'
import './electronics.css'
const Editor=lazy(()=>import('../pages/RobotStudioPage'))
const Wiring=lazy(()=>import('../components/Wiring'))

export function starter(name,project){
 const scene=newScene(name,project),o=activeOption(scene)
 const wiring=o.wiring={bindings:[],wires:{},conditions:{}}
 for(const [role,label,x,y,z,model] of [
  ['deck','G3 · 600 × 500 mm',0,0,-1.5],
  ['pdh','REV PDH',-150,0,20.15,'g3-v1-pdh'],
  ['radio','VH-109',145,-80,15.05,'g3-v1-vh'],
  ['rio','roboRIO 2',120,110,17.375,'g3-v1-rio']
 ]){
  const part=newPart('panel')
  part.name=label
  part.position=[x/1000,y/1000,z/1000]
  if(model){
   if(!g3Parts.some(c=>c.id===model))throw Error('Missing G3 model')
   part.assetId=crypto.randomUUID()
   part.shape=null
   scene.assets.push({id:part.assetId,name:label,kind:'catalogue',catalogueId:model,scale:1,sourceUrl:'https://g3-6740.com/workspace?tab=wiring',attribution:'G3 · planning mesh v1',coverage:'team-export'})
  }else{
   Object.assign(part.shape,{width:.6,height:.5,length:.003})
   part.color='#65798c'
  }
  o.parts.push(part)
  wiring.bindings=assign(scene,wiring.bindings,part.id,role)
 }
 return scene
}

export default function Electronics(props){
 const {project,data}=props,{pick:p}=useLocalization()
 const [rows,list]=useState(null),[choice,select]=useState(''),[retry,refresh]=useState(0)
 const id=project.id,base='/robot-build/studio?electronics=1&year='+project.work_season+'&project='+encodeURIComponent(id)
 const requested=new URLSearchParams(window.location.search).get('design')
 const [mode,edit]=useState('')
 const [missingDesign,warn]=useState(false)
 const {profile}=useMemberAuth()
 function hasDraft(kind){
  try{
   const key=sessionStorage.getItem('g3-studio-inline:'+profile?.id+':'+project.id+':'+kind)
   // The list updates before the child effect clears the new-draft pointer.
   return !!key&&!(Array.isArray(rows)&&rows.some(r=>r.id===key))&&!!sessionStorage.getItem('g3-studio-draft:'+profile?.id+':'+key)
  }catch{return false}
 }
 const [legacy,showLegacy]=useState(false)
 const old=data.changes.some(c=>c.project_id===id&&c.kind==='layout')
 useEffect(()=>{
  let active=true
  list(null)
  readBuildPages((a,z)=>supabase.from('robot_studio_scenes').select('id,name,revision').eq('document->>projectId',id).order('updated_at',{ascending:false}).order('id').range(a,z))
    .then(items=>{if(active){warn(!!requested&&!items.some(x=>x.id===requested));list(items);select(prev=>items.some(x=>x.id===prev)?prev:items.find(x=>x.id===requested)?.id||items[0]?.id||'')}})
    .catch(()=>{if(active)list(false)})
  return ()=>{active=false}
 },[id,retry])

 const [message,notice]=useState('')
 const safety=useRef({})
 const [instance,reset]=useState(0)
 function switchTo(kind,key=''){
  if(safety.current.blocked){notice(p('Wait for the design to finish loading or saving and try again.','המתינו לסיום הטעינה או השמירה ונסו שוב.'));return}
  notice('')
  if(safety.current.dirty&&!confirm(p('Switch designs? Your draft stays in this tab.','לעבור לתכנון אחר? הטיוטה נשארת בלשונית הזו.')))return
  select(key);edit(kind);reset(n=>n+1)
 }
 const activeMode=mode||(choice?'edit':hasDraft('kit')&&!hasDraft('auto')?'kit':'auto')
 return <div className="ew">
 {rows===false?<p role="alert">{p('Could not load designs','טעינת התכנונים נכשלה')} <button onClick={()=>refresh(retry+1)}>{p('Retry','ניסיון נוסף')}</button></p>:!rows?<p role="status">…</p>:<>
 {missingDesign&&<p role="alert">{p('Requested design unavailable. Check the active design before editing.', 'התכנון המבוקש אינו זמין. בדקו את התכנון הנבחר לפני עריכה.')}</p>}
 {message&&<p role="status">{message}</p>}
 <div className="ew-bar">
 <select aria-label={p('Project designs','תכנוני הפרויקט')} value={choice} onChange={e=>switchTo('edit',e.target.value)}>
 {!choice&&<option value="" disabled>{activeMode==='auto'?p('G3 · automatic wiring','G3 · חיווט אוטומטי'):activeMode==='kit'?p('G3 starter · sample placement','תבנית G3 · מיקומים לדוגמה'):p('New design','תכנון חדש')}</option>}
 {rows.map(r=><option key={r.id} value={r.id}>{r.name} · v{r.revision}</option>)}</select>
 {activeMode!=='auto'&&<button className="studio-primary" onClick={()=>switchTo('auto')}>{hasDraft('auto')?p('Resume automatic wiring','המשך טיוטת חיווט אוטומטי'):p('New G3 · automatic wiring','＋ G3 חדש · חיווט אוטומטי')}</button>}
 <details><summary>{p('More designs','תכנונים נוספים')}</summary>
 {['kit','cad','blank'].map((k,i)=><button key={k} onClick={e=>{e.currentTarget.closest('details').open=false;switchTo(k)}}>{hasDraft(k)?p('Resume · ','המשך טיוטה · '):''}{p(['Basic board','New from Onshape','Blank'][i],['לוח בסיסי','חדש מ־Onshape','תכנון ריק'][i])}</button>)}
 <Link to={base}>{p('All designs in Studio','כל התכנונים בסטודיו')}</Link></details></div>
 <Suspense fallback={<p role="status">…</p>}><Editor key={instance} inline={{project:id,year:String(project.work_season),mode:activeMode,design:choice,safety,close:()=>reset(n=>n+1),saved:r=>{
 list(prev=>[r,...prev.filter(x=>x.id!==r.id)]);select(r.id);edit('edit')
 }}}/></Suspense></>}
 <details id="saved-panel" className="ew-old" onToggle={e=>{if(e.currentTarget.open)showLegacy(true)}}><summary>{old?p('Open saved 2D board','פתיחת הלוח הדו־ממדי השמור'):p('2D board and previous drafts','לוח דו־ממדי וטיוטות קודמות')}</summary>
 <p>{p('This board is saved separately. Its dimensions and connections do not overwrite Studio.','הלוח נשמר בנפרד. המידות והחיבורים שבו אינם משנים את המודל בסטודיו.')}</p>
 {legacy&&<Suspense fallback="…"><Wiring {...props}/></Suspense>}</details></div>
}


export function Views({report,view,p}){
 const rows=report?.report?.rows||[]
 const issues=[...(report?.problems||[]),...rows.flatMap(r=>r.errors.map(e=>r.a.label+' → '+r.b.label+' · '+e))]
 if(view===0&&!rows.length)return <small>{p("Choose Wiring to assign the electronics deck and devices","פתחו חיווט כדי לשייך לוח ורכיבים")}</small>
 return <>
 {view!==0&&!rows.length&&!issues.length&&<p>{p('No wired branches yet.','עדיין אין מקטעים מחוברים.')}</p>}
 {(view===1||view===2)&&rows.map((r,i)=><div key={i} className="ew-row" dir="ltr"><b>{r.a.label}{view===2&&r.b.ch!=null&&r.type==='power'?' · CH '+r.b.ch:''}</b><span className={view===1?'ew-net':''}>{view===1?kinds[r.type]:r.mm?r.mm+' mm':r.reason}</span><b>{r.b.label}</b></div>)}
 {view===3&&rows.length>0&&!issues.length&&<p>{p('No open checks in the current plan','אין בדיקות פתוחות בתכנון הנוכחי')}</p>}{view===3&&issues.map((e,i)=><p key={i}>{e}</p>)}
 {!rows.length&&issues.length>0&&view!==3&&<p role="alert">{issues[0]}</p>}
 {view===2&&rows.some(r=>r.a.edge||r.b.edge)&&<strong>{p('MK4i · paths end at the board edge. Measure the remaining cable to each motor.','MK4i · המסלולים מגיעים לשפת הלוח. מדדו את המשך הכבל לכל מנוע.')}</strong>}
 {rows.length>0&&<small>{p('Planning estimate only','אומדן לתכנון בלבד')} · {report?.lines.length||0}/{rows.length} {p('routes','מסלולים')} · {rows.reduce((a,r)=>a+(r.mm||0),0)} mm</small>}</>
}
