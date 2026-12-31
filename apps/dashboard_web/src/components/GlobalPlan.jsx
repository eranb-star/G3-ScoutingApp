import React,{useState,useEffect,useRef} from 'react'
import {createPortal} from 'react-dom'
import {Link} from 'react-router-dom'
import {supabase} from '../supabase'
import {getG3Pack} from '../lib/g3Parts'
import {initializeMeshes,names} from '../../prototype/model'
import {forecast} from '../../prototype/review/data'
import App from '../../prototype/review/app'
import css from '../../prototype/review/style.css?inline'

export default function GlobalPlan({project,data:incoming,manager,language,part,page,refresh}){
 const [data,rebase]=useState(incoming)
 const [studio,design]=useState(null),[selection,choose]=useState(project||''),[notice,note]=useState('')
 useEffect(()=>{
 let active=true;design(null);note('')
 if(selection){
 note('…')
 import('./ConnectedSystems').then(m=>m.load(selection,'',[])).then(r=>{
 if(!active)return
 if(r.h?.state?.devices?.length){design(r.h.state);note(r.design.name+' · v'+r.design.revision)}
 else note(L('אין תכנון G3 תואם · מוצגת דוגמה','No compatible G3 design · example'))
 }).catch(()=>active&&note(L('התכנון אינו זמין · מוצגת דוגמה','Design unavailable · example')))
 }
 return()=>{active=false}
 },[selection,data.when])
 const host=useRef(),[root,attach]=useState(null),[state,set]=useState(null),[msg,status]=useState(''),[ready,start]=useState(false)
 const saving=useRef(false),busy=useRef(false),rev=useRef(-1),[epoch,reset]=useState(0),[retry,keep]=useState(null)
 useEffect(()=>{if(!busy.current&&!saving.current&&!retry)rebase(incoming)},[incoming])
 const en=language==='en',L=(a,b)=>en?b:a
 useEffect(()=>{attach(host.current.shadowRoot||host.current.attachShadow({mode:'open'}))},[])
 useEffect(()=>{
 let active=true
 getG3Pack().then(p=>{if(active){initializeMeshes(p);start(true)}}).catch(()=>status(L('טעינת הדגמים נכשלה. נסו רענון','Model load failed. Refresh.')))
 async function read(){
 if(saving.current||document.hidden||retry)return
 const {data:r,error}=await supabase.from('g3_phase_plans').select('revision,plan').eq('yr',2027).maybeSingle()
 if(!active||saving.current)return
 if(error){status(L('אין עדכון מהשרת','Refresh failed'));return}
 const n=r?.revision||0
 if(n<=rev.current)return
 if(busy.current){status(L('קיימת גרסה חדשה. סגרו את העריכה לעדכון','New version available. Close to refresh.'));return}
 rev.current=n;set(r?.plan??{rows:[],links:{},off:[],capacity:6});reset(n=>n+1);status('')
 }
 read();const id=setInterval(read,6500)
 return()=>{active=false;clearInterval(id)}
 },[retry])
 const members=[{id:'',display_name:'—'},...data.members],projects=[{id:'',name:L('כל העונה','Season')},...data.projects]
 const parts={...names,systemcore:'Limelight Systemcore',vh2:'VH-109 V2'}
 function decode(plan){
 const rows=plan.rows.map(r=>({...r,project:Math.max(0,projects.findIndex(p=>p.id===r.project)),owner:Math.max(0,members.findIndex(p=>p.id===r.owner))}))
 forecast(rows,plan.off)
 return {...plan,rows,checks:{},tasks:data.jobs.map(j=>({id:j.id,title:j.title,done:j.status==='done',part:'',stage:'',refs:[],...plan.links[j.id]}))}
 }
 function save(db){
 if(!manager||saving.current||retry)return false
 const links={...state.links}
 for(const {id,part,stage,refs} of db.tasks){
 if(part||stage||refs.length)links[id]={part,stage,refs}
 else delete links[id]
 }
 const plan={rows:db.rows.map(r=>({...r,owner:members[r.owner].id,project:projects[r.project].id})),links,off:db.off,capacity:db.capacity}
 send(plan);return true
 }
 async function send(plan){
 if(saving.current)return
 saving.current=true;status(L('שומר לצוות…','Saving…'))
 const n=rev.current,table=supabase.from('g3_phase_plans')
 try{
 const {error,data:r}=await (n?table.update({plan,revision:n+1}).eq('yr',2027).eq('revision',n):table.insert({yr:2027,plan})).select('revision').single()
 if(error||!r)throw error
 rev.current=r.revision;set(plan);keep(null);status('')
 }catch{keep(plan);status(L('לא נשמר. ייתכן שהגרסה השתנתה. הטיוטה נשארה פתוחה.','Not saved. Check for a newer revision. Draft retained.'))}
 finally{saving.current=false}
 }
 function taskInfo(t){
 const job=data.jobs.find(j=>j.id===t.id)
 if(!job)return null
 return <div><p>{projects.find(p=>p.id===job.project_id)?.name} · {members.find(m=>m.id===job.assignee_id)?.display_name} · {job.status}</p>
 {data.edges.filter(e=>e.task_id===t.id).map(e=><p key={e.prerequisite_id}>{L('תלויה ב־','After ')}{data.jobs.find(j=>j.id===e.prerequisite_id)?.title||'—'}</p>)}
 <Link to={'/workspace?year=2027&tab=gantt&project='+job.project_id+'&task='+job.id}>{L('פתיחת המשימה והתלויות','Open task and dependencies')}</Link></div>
 }
 const live=state&&{studio,milestones:data.milestones,source:<div className="row" style={{padding:10,flexWrap:'wrap'}}><label>{L('מקור החיווט','Wiring source')}<select value={selection} onChange={e=>{design(null);choose(e.target.value)}}><option value="">{L('רובוט הדגמה','Demo robot')}</option>{data.projects.map(j=><option key={j.id} value={j.id}>{j.name}</option>)}</select></label><b>{notice}</b>{selection&&<Link to={'/workspace?tab=wiring&year=2027&project='+selection}>{L('לתכנון באלקטרוניקה','Open electronics')}</Link>}</div>,page,part:parts[part]?part:'pdh',parts,manager,en,save,taskInfo,db:decode(state),people:members.map(m=>m.display_name),projects:projects.map(p=>p.name),busy:x=>busy.current=x,blocked:saving.current||!!retry,status:msg||((manager?L('משותף לצוות','Shared'):L('צפייה בלבד','Read only'))+' · v'+rev.current)}
 return <div data-global-host ref={host}>{root&&createPortal(<><style>{css.replaceAll(':root',':host').replaceAll('body{',':host{')}</style>
 {retry&&<div role="alert">{msg}<button onClick={()=>send(retry)}>{L('ניסיון חוזר','Retry')}</button><button onClick={()=>{rev.current=-1;keep(null);set(null)}}>{L('ויתור על הטיוטה וטעינה מחדש','Discard draft and reload')}</button></div>}
 {ready&&live?<App key={epoch+"-"+data.when} live={live}/>:<p>{msg||L('טוען את תוכנית העונה והדגמים…','Loading season and models…')}</p>}
 <button onClick={refresh}>{L('עדכון רשימת המשימות מהפרויקטים','Refresh project tasks')}</button></>,root)}</div>
}
