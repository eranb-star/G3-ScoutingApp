import {useEffect,useState,useRef,lazy,Suspense} from 'react'
import {Link,useSearchParams} from 'react-router-dom'
import {useLocalization} from '../lib/localization'
import {useMemberAuth} from '../lib/memberAuth'
import {useAccessControl,memberTeams} from '../lib/accessControl'
import {supabase} from '../supabase'
import {day,iso,schedule,stamp,downstream,type Row,type Estimate} from '../lib/seasonGraph'
import {loadPlan,type Snapshot,type Save} from '../lib/seasonData'
import WorkshopCapacity,{workshopCalendar} from '../components/WorkshopCapacity'
import './workspace.css'
const GlobalPlan=lazy(()=>import('../components/GlobalPlan'))
const Systems=lazy(()=>import('../components/Systems'))
const Electronics=lazy(()=>import('../wiring/Electronics'))
export default function Workspace(){
 const {profile}=useMemberAuth()
 const [params]=useSearchParams()
 const year=params.get('year')==='2026'?2026:2027
 return profile?<Board key={profile.id+year} year={year}/>:null
}
function Board({year}:{year:number}){
 const {profile}=useMemberAuth(),{pick:p,language}=useLocalization(),{can}=useAccessControl()
 const [params,setParams]=useSearchParams()
 const [data,set]=useState<Snapshot>(),[notice,msg]=useState(''),[failed,fail]=useState(false),[refresh,reload]=useState(0)
 const [offline,setOffline]=useState(!navigator.onLine)
 useEffect(()=>{
  const network=()=>setOffline(!navigator.onLine)
  window.addEventListener('online',network)
  window.addEventListener('offline',network)
  return()=>{window.removeEventListener('online',network);window.removeEventListener('offline',network)}
 },[])
 const cacheKey='g3-plan-v1:'+profile?.id+':'+profile?.role+':'+year
 const [cached,cache]=useState(()=>{try{return !!sessionStorage.getItem(cacheKey)}catch{return false}})
 function remember(v:Snapshot){
  try{sessionStorage.setItem(cacheKey,JSON.stringify({...v,duties:[]}));cache(true)}
  catch{msg(p('Storage unavailable','אין מקום לשמירה בדפדפן'))}
 }
 const busy=useRef(false),request=useRef(0)
 const [saving,spin]=useState(false)
 const [proposal,propose]=useState<{id:string,start:string}|null>(null)
 const [capacity,setCapacity]=useState('')
 const dragged=useRef<{id:string,x:number}|null>(null)
 const [query,search]=useState(''),[zoom,scale]=useState(14),[timeline,toggle]=useState(false)
 const mapProject=params.get('tab')==='systems'?params.get('project'):null
 const mapRevision=data?.changes.find(c=>c.kind==='structure'&&c.project_id===mapProject)?.revision||0
 const tab=params.get('tab')||'gantt',system=['systems','wiring'].includes(tab)
 const go=(o:Record<string,string>)=>{const q=new URLSearchParams(params);Object.entries(o).forEach(([k,v])=>v?q.set(k,v):q.delete(k));setParams(q);if(o.task!=='')msg('')}
 useEffect(()=>{
  let disposed=false
  const load=async()=>{const n=++request.current
   try{const snapshot=await loadPlan(year);if(!disposed&&n===request.current){set(snapshot);fail(false);if(cached)remember(snapshot)}}catch{if(!disposed&&n===request.current){
 fail(true);if(!navigator.onLine&&cached)try{const v=JSON.parse(sessionStorage.getItem(cacheKey)||'null');if(v&&Date.now()-Date.parse(v.when)<86400000)set(prev=>prev||v)}catch{}
 }}
  }
  void load()
  const resume=()=>{if(document.visibilityState==='visible'&&!busy.current&&navigator.onLine)void load()}
  document.addEventListener('visibilitychange',resume)
  window.addEventListener('online',load)
  return ()=>{disposed=true;document.removeEventListener('visibilitychange',resume);window.removeEventListener('online',load)}
 },[year,refresh,cached])
 useEffect(()=>{
  let disposed=false,checking=false
  const timer=mapProject&&data?.extended?window.setInterval(async()=>{
   if(document.hidden||!navigator.onLine||busy.current||checking)return
   checking=true
   try{
    const result=await supabase.from('season_current').select('revision').eq('yr',year).eq('project_id',mapProject).eq('kind','structure').maybeSingle()
    if(!disposed&&!busy.current&&!result.error&&result.data?.revision>mapRevision)reload(n=>n+1)
   }catch{/* Retry on the next visible interval. */}finally{checking=false}
  },10000):undefined
  return ()=>{window.clearInterval(timer);disposed=true}
 },[year,mapProject,mapRevision,data?.extended])
 const save:Save=async(kind,project_id,target,payload,revision,push)=>{
  if(busy.current||failed||!data?.extended||!navigator.onLine){msg(p('Offline. No shared changes were saved.','אין חיבור. השינויים לא נשמרו לצוות.'));return false}
  busy.current=true;spin(true)
  try{
   const change={kind,project_id,target,payload,revision:revision+1}
   const {error,data:row}=await supabase.from('season_changes').insert({...change,yr:year}).select('kind,project_id,target,payload,revision').single()
   if(error||!row)throw error
   request.current++
   const updated={...data,changes:[...data.changes.filter(x=>x.kind!==kind||x.target!==target||x.project_id!==project_id),row]};set(updated);if(cached)remember(updated)
   if(kind==='estimate'&&push){
    const root=rows.find(r=>r.id===target)
    const recipients=new Map<string,string>()
    if(root)for(const t of [root,...downstream(target,rows)])if(t.assignee_id&&t.assignee_id!==profile?.id&&!t.done&&!recipients.has(t.assignee_id))recipients.set(t.assignee_id,t.id)
    const hour=Number(new Intl.DateTimeFormat('en-GB',{hour:'2-digit',timeZone:'Asia/Jerusalem'}).format(new Date()))
    if(hour<8||hour>=21)msg(p('Saved · inbox only during quiet hours','נשמר · בשעות השקט העדכון בתיבה בלבד'))
    else{
     let count=0
     try{
      const {notifyActionSource}=await import('../lib/operationalNotifications')
      for(const task of recipients.values())try{count+=Number((await notifyActionSource('season_forecast',task)).delivered)||0}catch{/* inbox remains available */}
     }catch{/* notification failure must never trigger an estimate retry */}
     msg(p('Saved · push deliveries reported ','נשמר · דיווחי מסירת התראה ')+count)
    }
    return true
   }
   msg(p('Saved · revision ','נשמרה גרסה ')+row.revision);return true
  }catch{msg(p('Could not confirm save. Keep your draft and check the latest revision.','השמירה לא אושרה. שמרו את הטיוטה ובדקו את הגרסה האחרונה.'));return false}
  finally{busy.current=false;spin(false)}
 }
 const update=()=>reload(n=>n+1)
 const error=<div role="alert">{p('Connection unavailable. Changes are paused.','אין חיבור לנתונים. השינויים מושהים.')} <button onClick={update}>{p('Retry','ניסיון חוזר')}</button></div>
 useEffect(()=>{
  if(!system||!data||params.has('project')||failed)return
  const robots=data.projects.filter(x=>x.project_kind==='robot'&&x.status!=='completed')
  const fallback=robots.length===1?robots[0]:data.projects.length===1?data.projects[0]:null
  if(fallback){const q=new URLSearchParams(params);q.set('project',fallback.id);setParams(q,{replace:true})}
 },[data,params,system,failed,setParams])
 if(!data)return <main className="sw">{failed?error:<p role="status">{p('Loading season…','טוען את העונה…')}</p>}</main>
 const {projects,jobs,members,milestones,changes,duties}=data
 const id=params.get('project')||'',project=projects.find(x=>x.id===id)
 const admin=profile?.role==='admin',manager=admin||duties.some(x=>x.member_id===profile?.id&&x.duty==='manager')
 const writable=year===2027&&data.extended&&!failed&&!saving&&project?.status!=='completed'
 const engineer=writable&&(admin||duties.some(x=>x.member_id===profile?.id&&x.duty==='systems'&&x.project_id===id))
 const estimate:Record<string,Estimate>={},closed:string[]=[]
 for(const c of changes){
  if(c.kind==='estimate')estimate[c.target]=c.payload
  if(c.kind==='closures'&&Array.isArray(c.payload.days))closed.push(...c.payload.days)
 }
 const today=day(new Date().toISOString())
 const cal=workshopCalendar(data.meetings)
 const calendars=Object.fromEntries(changes.filter(c=>c.kind==='closures'&&c.payload.workshop).map(c=>[c.project_id,{...cal,capacities:c.payload.capacities||{},daily:Number(c.payload.daily)}]))
 const calc=(spec:typeof estimate)=>schedule(jobs,data.edges,spec,today,[],Object.fromEntries(milestones.map(m=>[m.id,day(m.due_at)])),Object.fromEntries(changes.filter(c=>c.kind==='closures'&&Array.isArray(c.payload.days)).map(c=>[c.project_id,c.payload.days])),calendars)
 const rows=calc(estimate)
 const filter=params.get('filter')||'',risk=(r:Row)=>r.late||r.blocked||r.cycle||r.missing
 const team=memberTeams(profile)
 const name=(id:string|null)=>members.find(x=>x.id===id)?.display_name||p('Unassigned','ללא אחראי')
 const shown=rows.filter(r=>!id||r.project_id===id).filter(r=>tab!=='risks'||risk(r)).filter(r=>{
 const pr=projects.find(x=>x.id===r.project_id)!
 return filter==='mine'?r.assignee_id===profile?.id:filter==='team'?[pr.subteam,...(pr.partner_teams??[])].some(t=>team.includes(t)):filter==='critical'?r.slack<=0:filter==='late'?r.late:filter==='blocking'?!r.done&&r.after.size>0:filter==='open'?!r.done:true
 }).filter(r=>(r.title+' '+name(r.assignee_id)).toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>(a.due||Infinity)-(b.due||Infinity))

 const mayPlan=(row:Row)=>{
  const project=projects.find(x=>x.id===row.project_id)
  return !!project&&project.status!=='completed'&&year===2027&&!failed&&!saving&&data.extended&&(manager||can('assign_team_work',project.subteam))
 }
 const select=(r:Row)=>{propose(null);go({task:r.id})}
 const current=rows.find(r=>r.id===params.get('task'))
 const tabs=[...(year===2027?[['global','Season Gantt','גאנט עונתי'],['parts','Component library','ספריית רכיבים']]:[]),['overview','Overview','סקירה'],['gantt','Task Gantt','גאנט משימות'],['milestones','Milestones','אבני דרך'],['load','Workload','עומסים'],['risks','Risks','סיכונים'],['systems','Systems','מערכות'],['wiring','Electronics','אלקטרוניקה']]
 const closure=changes.find(c=>c.kind==='closures'&&c.target===id)
 if(year===2027&&['global','parts'].includes(tab))return <>
 <nav className="sw" style={{display:"flex",flexWrap:"wrap",gap:6,padding:6}}><button onClick={()=>go({tab:'systems'})}>{p('Systems','מערכות')}</button><button onClick={()=>go({tab:'wiring'})}>{p('Electronics','אלקטרוניקה')}</button><button onClick={()=>go({tab:'gantt'})}>{p('Task Gantt','גאנט משימות')}</button></nav>
 <Suspense fallback="…"><GlobalPlan project={id} key={tab} manager={manager&&data.extended&&!failed} data={data} page={tab==='global'?1:0} part={params.get('part')} language={language} refresh={update}/></Suspense></>
 return <main data-view={tab} className={timeline?"sw force-chart":"sw"}>
 <header><div><small>G3 / {year}</small><h1>{system?p('Robot engineering','הנדסת הרובוט'):p('Season plan','תוכנית העונה')}</h1></div>
 <select aria-label={p('Season','עונה')} value={year} onChange={e=>setParams({year:e.target.value,tab})}><option>2027</option><option>2026</option></select>
 <button disabled={saving} onClick={update}>↻ {p('Refresh','רענון')}</button></header>
 <nav>{tabs.map(([v,en,he])=><button key={v} aria-pressed={tab===v} onClick={()=>go({tab:v,task:'',filter:''})}>{p(en,he)}</button>)}</nav>
 <div className="sw-tools"><label>{p('Project','פרויקט')}<select value={id} onChange={e=>go({project:e.target.value,task:''})}><option disabled={system&&!!id} value="">{system?p('Choose a project','בחירת פרויקט'):p('All projects','כל הפרויקטים')}</option>{projects.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
 {!system&&tab!=='milestones'&&<><label>{p('Show','להציג')}<select value={filter} onChange={e=>go({filter:e.target.value,task:''})}>{[['','Everything','הכול'],['open','Open','פתוחות'],['mine','My tasks','שלי'],['team','My team','הצוות שלי'],['critical','No slack','ללא מרווח'],['blocking','Blocking others','חוסמות אחרים'],['late','Late or forecast late','באיחור או צפויות לאחר']].map(([k,en,he])=><option key={k} value={k}>{p(en,he)}</option>)}</select></label>
 <label>{p('Find task or person','חיפוש משימה או אחראי')}<input type="search" value={query} onChange={e=>search(e.target.value)}/></label></>}
 <button disabled={failed&&!cached} onClick={()=>{if(cached){sessionStorage.removeItem(cacheKey);cache(false)}else remember(data)}}>{cached?p('Remove tab copy','הסרת עותק מהלשונית'):p('Keep plan in this tab · 24h','שמירת התוכנית בלשונית · עד 24 שעות')}</button><small>{p('Loaded','נטען')} {new Date(data.when).toLocaleString(language)}</small></div>
 {year===2026&&<p>{p('2026 history · read only','היסטוריית 2026 · צפייה בלבד')} <Link to='/season-planning?season=2027&view=rehearsal'>{p('Open isolated rehearsal','לחזרה המבודדת')}</Link></p>}{failed&&error}{!data.extended&&<p role="alert">{p('Planning extensions unavailable. Showing source records only.','הרחבות התכנון אינן זמינות. מוצגות רשומות המקור בלבד.')}</p>}
 {offline&&<p role="status">{p('Offline. Team saves are paused. Keep this page open until you reconnect.','אין חיבור. השמירה לצוות מושהית. השאירו את המסך פתוח עד לחזרת החיבור.')}</p>}
 {notice&&<p role="status">{notice}</p>}
 {id&&!project&&<p role="alert">{p('Project not found in this season. Check season and access.','הפרויקט לא נמצא בעונה הזו. בדקו עונה והרשאות.')}</p>}
 {system?<Suspense fallback="…">{!project?<section><h2>{id?p('Project unavailable for this season','הפרויקט אינו זמין בעונה זו'):p('Which robot are you working on?','על איזה רובוט עובדים?')}</h2><nav>{projects.map(x=><button key={x.id} onClick={()=>go({project:x.id,task:''})}>{x.name} ←</button>)}</nav>{!projects.length&&<Link to="/projects">{p('Projects','פרויקטים')}</Link>}</section>:tab==='systems'?<Systems rows={rows} key={project.id} project={project} edit={engineer} save={save} data={data}/>:<Electronics key={project.id+':'+refresh} project={project} edit={engineer} save={save} data={data}/>}</Suspense>:
 <>
 {tab==='overview'&&<section className="sw-tools">{[['open',p('Open','פתוחות'),shown.filter(r=>!r.done).length],['late',p('Late','באיחור'),shown.filter(r=>r.late).length],['blocking',p('Blocking','חוסמות'),shown.filter(r=>!r.done&&r.after.size).length],['critical',p('No slack','ללא מרווח'),shown.filter(r=>r.slack<=0).length]].map(([k,label,count])=><button key={k} onClick={()=>go({tab:'gantt',filter:String(k)})}>{label} · {count}</button>)}</section>}
 {tab==='milestones'?<section><Link to={'/season-planning?view=roadmap&season='+year}>{p('Manage season milestones','ניהול אבני הדרך בעונה')}</Link>
 {milestones.map(m=><details key={m.id}><summary>{m.title} · {day(m.due_at)} {m.status==='completed'?'✓':''}</summary>{milestones.find(x=>x.id===m.depends_on)?.title}
 {rows.filter(r=>estimate[r.id]?.milestone===m.id).map(r=><button key={r.id} onClick={()=>select(r)}>{r.title} {r.late?'⚠':''}</button>)}</details>)}</section>:
 tab==='load'?<section><h2>{p('Open work · estimated hours','עבודה פתוחה · שעות משוערות')}</h2><label>{p('Compare hours per person for the filtered work','השוואה לשעות זמינות לאדם בעבודה המסוננת')}<input type="number" min={1} placeholder={p('Available hours','שעות זמינות')} value={capacity} onChange={e=>setCapacity(e.target.value)}/></label>{Array.from(new Set(shown.filter(r=>!r.done).map(r=>r.assignee_id))).map(a=>{const group=shown.filter(r=>!r.done&&r.assignee_id===a);return <details key={a||'-'}><summary>{a&&Number(capacity)>0&&group.reduce((n,r)=>n+(Number(estimate[r.id]?.hours)||0),0)>Number(capacity)&&<strong>{p('⚠ Over capacity · ','⚠ עומס יתר · ')}</strong>}{name(a)} · {group.length} {p('tasks','משימות')} · {group.reduce((n,r)=>n+(Number(estimate[r.id]?.hours)||0),0)} {p('h','שעות')} · {group.filter(r=>!estimate[r.id]?.hours).length} {p('unestimated','ללא הערכה')}</summary>{group.map(r=><button key={r.id} onClick={()=>select(r)}>{r.title}</button>)}</details>})}</section>:
 <><div className="sw-tools"><strong>{shown.length} {p('tasks','משימות')}</strong><button className="chart-toggle" onClick={()=>toggle(!timeline)}>{timeline?p("List","רשימה"):p("Timeline","ציר זמן")}</button><button className="zoom" onClick={()=>scale(zoom===14?30:14)}>{zoom===14?p('Zoom in','הגדלה'):p('Zoom out','הקטנה')}</button><small>{p('Pink · forecast   ◆ target   | today   · select a task to check impact','ורוד · תחזית   ◆ יעד   | היום   · לחצו על משימה לבדיקת השפעה')}</small></div>
 {projects.filter(x=>!id||x.id===id).map(x=>{
 const list=shown.filter(r=>r.project_id===x.id)
 if(!list.length)return null
 const dates=shown.flatMap(r=>[r.start,r.end,r.due]).filter(Number.isFinite)
 const start=Math.min(...dates,stamp(today))-1,end=Math.max(...dates,stamp(today))+2
 return <details key={x.id} open={!!id||projects.length<=3||!!filter||!!query||tab==='risks'}><summary>{x.name} · {list.length} · {list.filter(risk).length} {p('to check','לבדיקה')}</summary>
 <div className="sw-scroll"><div style={{'--range':Math.min(16000,(end-start)*zoom)+'px'} as React.CSSProperties}>
 <div className="sw-row sw-axis"><b>{p('Task / due','משימה / יעד')}</b><div dir="ltr">{Array.from({length:Math.ceil((end-start)/Math.max(7,Math.ceil((end-start)/100)))},(_,i)=>{const d=i*Math.max(7,Math.ceil((end-start)/100));return <small key={i} style={{left:d/(end-start)*100+'%'}}>{iso(start+d).slice(5)}</small>})}</div></div>
 {list.map(r=>{const pos=(n:number)=>(n-start)/(end-start)*100+'%';return <button className="sw-row" key={r.id} onClick={()=>select(r)}><span><strong>{r.title}</strong><small>{name(r.assignee_id)} · {day(r.due_at)||p('No date','טרם נקבע')} {r.done?'✓':r.late?p('Late','איחור'):r.blocked?p('Blocked','חסומה'):r.missing?p('Needs planning','חסר תכנון'):''}</small><small className="sw-phone">{iso(r.start)} {iso(r.end)}</small></span>
 <div dir="ltr" onDragOver={e=>{if(dragged.current?.id===r.id)e.preventDefault()}} onDrop={e=>{
  e.preventDefault()
  const from=dragged.current
  if(!from||from.id!==r.id||!mayPlan(r))return
  const delta=Math.round((e.clientX-from.x)*(end-start)/e.currentTarget.getBoundingClientRect().width)
  dragged.current=null
  propose({id:r.id,start:iso(Math.max(stamp(today),r.start+delta))});go({task:r.id})
 }}><i style={{left:pos(stamp(today))}}/>{Number.isFinite(r.start)&&<b draggable={mayPlan(r)} onDragStart={e=>{dragged.current={id:r.id,x:e.clientX};e.dataTransfer.setData('text/plain','forecast')}} onDragEnd={()=>dragged.current=null} title={p('Drag to preview a change','גררו כדי לבדוק שינוי בתאריך')} className={r.late?'late':''} style={{left:pos(r.start),width:pos(start+r.end-r.start+1)}}/>}{!!r.due&&<em style={{left:pos(r.due)}}>◆</em>}</div></button>})}</div></div></details>})}
 {!shown.length&&!jobs.length&&<section><h2>{p('Add the first task','מתחילים ממשימה ראשונה')}</h2><p>{p('Choose a project and add a task with an owner and target. Return here to enter remaining days.','בחרו פרויקט והוסיפו משימה עם אחראי ותאריך יעד. חזרו לכאן כדי להעריך כמה ימי עבודה נותרו.')}</p>{projects.filter(x=>!id||id===x.id).map(x=><p key={x.id}><Link to={'/projects?project='+x.id}>{x.name}</Link></p>)}</section>}
 {!shown.length&&jobs.length>0&&<p>{p('No matching tasks. Check filters or open Projects.','אין משימות מתאימות. בדקו את הסינון או פתחו את הפרויקטים.')}</p>}</>}
 {current&&<TaskPanel proposed={proposal?.id===current.id?proposal.start:''} key={current.id} {...{current,rows,estimate,calc,data,save,select,name}} close={()=>{propose(null);go({task:''})}} edit={mayPlan(current)}/>}
 {manager&&project&&writable&&<WorkshopCapacity id={id} data={data} change={closure} save={save}/>}
 {manager&&project&&writable&&<details><summary>{p('Workshop closures for this project','ימי סגירה לפרויקט הזה')}</summary><form onSubmit={e=>{e.preventDefault();const date=String(new FormData(e.currentTarget).get('date'));const days:string[]=closure?.payload.days||[];void save('closures',id,id,{...closure?.payload,days:days.includes(date)?days.filter(d=>d!==date):[...days,date]},closure?.revision||0)}}><p>{closure?.payload.days?.join(' · ')}</p><input required name="date" type="date"/><button>{p('Toggle closed day','הוספה או הסרה של יום סגור')}</button></form></details>}
 </>}
 {!failed&&year===2027&&admin&&data.extended&&<details><summary>{p('Assign responsibilities','מינוי בעלי תפקידים')}</summary><form onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const duty=f.get('duty');const r=await supabase.from('season_duties').insert({yr:year,member_id:f.get('person'),duty,project_id:duty==='systems'?id:null});if(r.error)msg(p('Assignment failed','המינוי נכשל'));else update()}}><select required aria-label={p('Member','חבר קבוצה')} name="person"><option value="">—</option>{members.map(m=><option key={m.id} value={m.id}>{m.display_name}</option>)}</select><select name="duty" aria-label={p('Role','תפקיד')}><option value="manager">{p('Season manager','מנהל עונה')} {year}</option>{project&&<option value="systems">{p('Systems engineer','מהנדס מערכת')} · {project.name}</option>}</select><button>{p('Assign','מינוי')}</button></form>{duties.map(d=><p key={d.id}>{name(d.member_id)} · {d.duty} · {projects.find(x=>x.id===d.project_id)?.name||year} <button onClick={async()=>{if(confirm(p('Remove responsibility?','להסיר את המינוי?'))){const r=await supabase.from('season_duties').delete().eq('id',d.id);if(!r.error)update();else msg(p('Failed','נכשל'))}}}>{p('Revoke','הסרה')}</button></p>)}</details>}
 <footer><Link to={'/projects'+(project?'?project='+id:'')}>{p('Projects','פרויקטים')}</Link> · <Link to="/schedule">{p('Calendar','יומן')}</Link></footer>
 </main>
}

function TaskPanel({proposed,current:t,rows,estimate,calc,data,save,select,name,close,edit}:{proposed:string,current:Row,rows:Row[],estimate:Record<string,Estimate>,calc:(s:Record<string,Estimate>)=>Row[],data:Snapshot,save:Save,select:(r:Row)=>void,name:(v:string|null)=>string,close:()=>void,edit:boolean}){
 const {pick:p}=useLocalization()
 const [base]=useState(()=>data.changes.find(c=>c.kind==='estimate'&&c.target===t.id))
 const [source]=useState(t.updated_at)
 const [draft,change]=useState<Estimate>(()=>({...estimate[t.id],start:proposed||estimate[t.id]?.start||day(new Date().toISOString()),days:estimate[t.id]?.days||1,baseline:estimate[t.id]?.baseline||''}))
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const d=ref.current!;d.showModal();return ()=>d.close()},[])
 const next=calc({...estimate,[t.id]:draft}),result=next.find(r=>r.id===t.id)!
 const effects=downstream(t.id,next)
 return <dialog ref={ref} onCancel={close} aria-label={t.title}>
 <button onClick={close}>{p('Close','סגירה')} ×</button><h2>{t.title}</h2><p>{name(t.assignee_id)} · {p('Target','יעד')} {day(t.due_at)||'—'} · {p('Baseline','מקורי')} {day(estimate[t.id]?.baseline)||'—'}</p>
 <Link to={'/projects?project='+t.project_id+'&task='+t.id}>{p('Edit task, due date & dependencies','עריכת משימה, תאריך יעד ותלויות')}</Link>
 <h3>{p('Waiting for','ממתינה ל')}</h3>{t.cycle&&<p role='alert'>{p('Dependency cycle or unresolved chain','תלות מעגלית או שרשרת חסומה')}</p>}{!t.before.size?'—':[...t.before].map(id=>{const r=rows.find(a=>a.id===id);return r?<button key={id} onClick={()=>select(r)}>{r.title} {r.done?'✓':''}</button>:<span key={id}>{p('Outside current scope','מחוץ לתצוגה הנוכחית')}</span>})}
 {edit&&!t.done&&<form onSubmit={async e=>{e.preventDefault();if(await save('estimate',t.project_id,t.id,{...draft,source},base?.revision||0,new FormData(e.currentTarget).has('push')))close()}}>
 <h3>{p('Forecast · agreed dates stay fixed','תחזית · היעדים שסוכמו נשמרים')}</h3>
 <label>{p('Earliest start','התחלה אפשרית')}<input type="date" required value={draft.start} onChange={e=>change({...draft,start:e.target.value})}/></label>
 <label>{p('Remaining days','ימי עבודה שנותרו')}<input type="number" min="1" max="730" required value={draft.days||''} onChange={e=>change({...draft,days:Number(e.target.value)})}/></label>
 <label>{p('Remaining hours','שעות שנותרו')}<input type="number" min="0" max="17520" step=".5" value={draft.hours||''} onChange={e=>change({...draft,hours:Number(e.target.value)})}/></label>
 <label>{p('Supports milestone','נדרש לאבן דרך')}<select value={draft.milestone||''} onChange={e=>change({...draft,milestone:e.target.value})}><option value="">—</option>{data.milestones.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select></label>
 <p>{p('Projected finish','סיום צפוי')} {iso(result.end)||p('Missing estimates or blocked','יש חסימה או חסרות הערכות')} · {p('Calendar days of slack','ימי מרווח')} {Number.isFinite(result.slack)?result.slack:'—'}</p>
 <label><input name="push" type="checkbox"/>{p('Also notify affected assignees by push, once per person, 08–21 Israel time. Inbox updates automatically.','שליחת התראה גם לטלפון של האחראים המושפעים, פעם לאדם, בשעות 08–21. התיבה מתעדכנת אוטומטית.')}</label>
 <button>{p('Save forecast','שמירת תחזית')}</button></form>}
 {result.reserved&&<p>{p('Workshop dates','ימי סדנה משובצים')} · {result.reserved.map(iso).join(' · ')||'—'}</p>}
 <h3>{p('Downstream tasks','משימות בהמשך')} · {effects.length}</h3>
 {effects.map(x=><button key={x.id} onClick={()=>select(x)}>{x.title} · {name(x.assignee_id)} · {iso(rows.find(a=>a.id===x.id)!.end)||'—'} → {iso(x.end)||'—'} {x.late?'⚠':''}</button>)}
 </dialog>
}
