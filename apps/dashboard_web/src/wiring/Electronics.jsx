import React,{lazy,Suspense,useState,useEffect,useRef} from 'react'
import {Link} from 'react-router-dom'
import {useMemberAuth} from '../lib/memberAuth'
import {supabase} from '../supabase'
import {useLocalization} from '../lib/localization'
import {readBuildPages} from '../lib/robotBuildWorkspace'
import {activeOption,newScene,newPart} from '../lib/robotStudio'
import {g3Parts} from '../lib/g3Parts'
import {studioOpen,studioLoadAsset} from '../lib/robotStudioApi'
import {disposeObject} from '../lib/robotStudioGeometry'
import Canvas from '../components/RobotStudioCanvas'
import {assign,buildHarness} from './assembly.mjs'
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
 const [mode,edit]=useState('')
 const {profile}=useMemberAuth()
 function hasDraft(kind){
  try{return !!sessionStorage.getItem('g3-studio-inline:'+profile?.id+':'+project.id+':'+kind)}catch{return false}
 }
 const [legacy,showLegacy]=useState(false)
 const old=data.changes.some(c=>c.project_id===id&&c.kind==='layout')
 useEffect(()=>{
  let active=true
  list(null)
  readBuildPages((a,z)=>supabase.from('robot_studio_scenes').select('id,name,revision').eq('document->>projectId',id).order('updated_at',{ascending:false}).order('id').range(a,z))
    .then(items=>{if(active){list(items);select(prev=>items.some(x=>x.id===prev)?prev:items[0]?.id||'')}})
    .catch(()=>{if(active)list(false)})
  return ()=>{active=false}
 },[id,retry])
 const current=rows&&rows.find(r=>r.id===choice)
 return <div className="ew">
 {old&&<a href="#saved-panel" onClick={e=>{e.preventDefault();const el=document.getElementById('saved-panel');el.open=true;el.scrollIntoView()}}>{p('Your saved 2D board','לוח דו־ממדי שמור בפרויקט')} ↓</a>}
 {mode?<Suspense fallback={<p role="status">…</p>}><Editor inline={{project:id,year:String(project.work_season),mode,design:mode==='edit'?choice:'',close:saved=>{edit('');if(saved){select(saved);refresh(n=>n+1)}}}}/></Suspense>:<>
 <div className="ew-bar"><strong>{project.name}</strong>
 {rows?.length>0&&<select aria-label={p('Project designs','תכנוני הפרויקט')} value={choice} onChange={e=>select(e.target.value)}>{rows.map(r=><option key={r.id} value={r.id}>{r.name} · v{r.revision}</option>)}</select>}
 <Link to={base}>{p('All accessible designs','כל התכנונים שבגישה שלי')}</Link></div>
 {rows===false?<p role="alert">{p('Could not check project designs.','לא ניתן לבדוק אילו תכנונים קיימים.')} <button onClick={()=>refresh(retry+1)}>{p('Retry','ניסיון נוסף')}</button></p>:!rows?<p role="status">…</p>:<>
 <div className="ew-bar">
 <button className="ew-primary" onClick={()=>edit(current?'edit':'kit')}>{!current&&hasDraft('kit')?p('Resume draft','המשך עריכת טיוטה'):p('＋ Add components & edit','＋ הוספת רכיבים ועריכה')}</button>
 {current&&hasDraft('kit')&&<button onClick={()=>edit('kit')}>{p('Resume template draft','המשך טיוטה מהתבנית')}</button>}
 <button onClick={()=>edit('cad')}>{hasDraft('cad')?p('Resume draft · ','המשך טיוטה · '):''}{p('New from Onshape','תכנון חדש מ־Onshape')}</button>
 <button onClick={()=>edit('blank')}>{hasDraft('blank')?p('Resume draft · ','המשך טיוטה · '):''}{p('Blank design','תכנון ריק')}</button>
 </div>
 {!current&&<small>{p('No accessible Studio model linked to this project. Sample positions only. Choose Add components to start.','אין מודל סטודיו מקושר שנגיש לך בפרויקט. המיקומים בתבנית G3 להדגמה בלבד. לחצו על הוספת רכיבים כדי להתחיל. הטיוטה נשמרת בלשונית הזו.')}</small>}
 <Preview key={(choice||'kit')+retry} id={choice} project={project} p={p}/>
 </>}
 </>}
 <details id="saved-panel" className="ew-old" onToggle={e=>{if(e.currentTarget.open)showLegacy(true)}}><summary>{old?p('Open saved 2D board','פתיחת הלוח הדו־ממדי השמור'):p('2D board and previous drafts','לוח דו־ממדי וטיוטות קודמות')}</summary>
 <p>{p('This board is saved separately. Its dimensions and connections do not overwrite Studio.','הלוח נשמר בנפרד. המידות והחיבורים שבו אינם משנים את המודל בסטודיו.')}</p>
 {legacy&&<Suspense fallback="…"><Wiring {...props}/></Suspense>}</details></div>
}

function Preview({id,project,p}){
 const [model,set]=useState(),[view,change]=useState(0),[part,pick]=useState(''),api=useRef(null)
 useEffect(()=>{
  let live=true
  const assets=new Map()
  async function load(){
   const scene=id?(await studioOpen(id)).document:starter('G3',project.id)
   if(scene.projectId!==project.id)throw Error()
   const option=activeOption(scene)
   const needed=new Set(option.parts.map(x=>x.assetId))
   for(const asset of scene.assets.filter(x=>needed.has(x.id))){
    if(!live)return
    const obj=await studioLoadAsset(asset)
    if(!live){disposeObject(obj);return}
    assets.set(asset.id,obj)
   }
   const report=option.wiring?.bindings?.length?buildHarness(scene,assets,option.wiring):null
   if(live)set({scene,assets,report,parts:option.parts})
  }
  load().catch(()=>{if(live)set(false)})
  return ()=>{live=false;assets.forEach(obj=>disposeObject(obj))}
 },[id,project.id])
 useEffect(()=>{if(model&&view===0)api.current?.fit()},[model,view])
 if(model===false)return <p role="alert">{p("Model unavailable. Check your connection and project access.","המודל לא נטען. בדקו חיבור והרשאות לפרויקט.")}</p>
 if(!model)return <p role="status">{p('Loading geometry…','טוען את המודל…')}</p>
 return <Views {...{model,view,change,part,pick,p,api}}/>
}
export function Views({model,view,change,part,pick,p,api,inline=false}){
 const {scene,assets,report,parts}=model,rows=report?.report?.rows||[]
 const issues=[...(report?.problems||[]),...rows.flatMap(r=>r.errors.map(e=>r.a.label+' → '+r.b.label+' · '+e))]
 return <><nav aria-label={p('Wiring views','תצוגות חיווט')}>{[p('3D model','מודל 3D'),p('Diagram','תרשים'),p('Wires','חיווט'),p('Checks','בדיקות')].map((label,i)=><button key={i} aria-pressed={i===view} onClick={()=>change(i)}>{label}</button>)}</nav>
 {!report&&<p>{p('In Studio select a plate, assign deck, then assign each component.','בסטודיו בחרו לוח ושייכו אותו ללוח אלקטרוניקה. אחר כך בחרו רכיב ותפקיד.')}</p>}
 {!inline&&view===0&&<div className="ew-grid">
 <div className="ew-scene" dir="ltr"><Canvas ref={api} scene={scene} assets={assets} wiring={report?.lines} selected={part} onSelect={pick} onTransform={()=>{}} onDrop={()=>{}} mode="translate" space="world" snap={.005} present={true} motion={0} isolated={false}/>
 <button onClick={()=>api.current?.fit()}>{p('Fit','התאמה')}</button></div>
 <div className="ew-parts"><strong>{p('Parts','רכיבים')} · {parts.length}</strong>
 {parts.map(x=><button key={x.id} aria-pressed={part===x.id} onClick={()=>{pick(x.id);api.current?.focus(x.id)}}>{x.name}</button>)}</div></div>}
 {view!==0&&!rows.length&&!issues.length&&<p>{p('No wired branches yet.','עדיין אין מקטעים מחוברים.')}</p>}
 {(view===1||view===2)&&rows.map((r,i)=><div key={i} className="ew-row" dir="ltr"><b>{r.a.label}{view===2&&r.b.ch!=null&&r.type==='power'?' · CH '+r.b.ch:''}</b><span className={view===1?'ew-net':''}>{view===1?kinds[r.type]:r.mm?r.mm+' mm':r.reason}</span><b>{r.b.label}</b></div>)}
 {view===3&&rows.length>0&&!issues.length&&<p>{p('No open checks in the current plan','אין בדיקות פתוחות בתכנון הנוכחי')}</p>}{view===3&&issues.map((e,i)=><p key={i}>{e}</p>)}
 {!rows.length&&issues.length>0&&view!==3&&<p role="alert">{issues[0]}</p>}
 {rows.some(r=>r.a.edge||r.b.edge)&&<strong>{p('MK4i · paths end at the board edge. Measure the remaining cable to each motor.','MK4i · המסלולים מגיעים לשפת הלוח. מדדו את המשך הכבל לכל מנוע.')}</strong>}
 {rows.length>0&&<small>{p('Planning estimate only','אומדן לתכנון בלבד')} · {report?.lines.length||0}/{rows.length} {p('routes','מסלולים')} · {rows.reduce((a,r)=>a+(r.mm||0),0)} mm</small>}</>
}
