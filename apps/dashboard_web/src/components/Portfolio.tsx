import {useState,useEffect} from 'react'
import {useSearchParams} from 'react-router-dom'
import {supabase} from '../supabase'
import {frcTeams,teamMatches} from '../lib/frcTeams'
import {projectInView} from '../lib/projectArchive'
import {useLocalization} from '../lib/localization'
import {useAccessControl} from '../lib/accessControl'
import {category,yearKey,yearName,seasonKey,kinds,remember,preference,inTeam,metrics,todayIL,type PortfolioProject as Project,type PortfolioTask as Task} from '../lib/portfolio'
import {Fields,blank,ProjectSetup} from './ProjectSetup'
import './portfolio.css'

function ids(key:string):string[]{try{const v=JSON.parse(preference(key,'[]'));return Array.isArray(v)?v:[]}catch{return []}}
export default function Portfolio({projects,tasks,people,uid,admin,reload,pending,planning}:{projects:Project[];tasks:Task[];people:{id:string;display_name:string}[];uid:string;admin:boolean;reload:()=>void;pending:Set<string>;planning:number}){
 const {pick:p}=useLocalization(),access=useAccessControl()
 const [q,setQ]=useSearchParams(),team=q.get('subteam')||'',archive=q.get('archived')==='1',key=seasonKey(uid)
 const season=q.get('season')||(q.has('kickoff')?'2027':projects.length&&projects.every(x=>yearKey(x)==='pending')?'pending':preference(key,String(planning)))
 const years=[...new Set([planning+1,planning,planning-1,2027,2026,...projects.map(x=>x.work_season||0)].filter(Boolean))].sort((a,b)=>b-a).map(String)
 const allowed=frcTeams.filter(t=>access.can('manage_team_projects',t.key))
 const manageable=projects.filter(x=>admin||(!x.season_primary&&access.can('manage_team_projects',x.subteam)))
 const [stars,star]=useState(()=>ids(key+'.stars')),recent=ids(key+'.recent')
 const [creating,show]=useState(false),[meta,setMeta]=useState(()=>blank(season)),[owner,setOwner]=useState(''),[busy,wait]=useState(false),[error,msg]=useState('')
 const [text,search]=useState(()=>{try{return q.has('filter')?sessionStorage.getItem(key+'.query')||'':''}catch{return ''}}),term=text.trim().toLowerCase()
 const person=(id:string|null)=>people.find(m=>m.id===id)?.display_name||''
 function update(values:Record<string,string>,replace=true){
 const next=new URLSearchParams(q);if(!next.has('season')&&values.project)next.set('season',season)
 for(const [k,v] of Object.entries(values))v?next.set(k,v):next.delete(k)
 setQ(next,{replace})
 }
 useEffect(()=>{try{const y=sessionStorage.getItem(key+'.scroll');if(y){sessionStorage.removeItem(key+'.scroll');requestAnimationFrame(()=>window.scrollTo(0,Number(y)))}}catch{}},[])
 function open(id:string,task=''){
 try{sessionStorage.setItem(key+'.scroll',String(window.scrollY))}catch{}
 remember(key+'.recent',JSON.stringify([id,...recent.filter(x=>x!==id)].slice(0,12)))
 update({project:id,task,setup:''},false)
 }
 const byId=new Map<string,Task[]>()
 for(const t of tasks){if(!byId.has(t.project_id))byId.set(t.project_id,[]);byId.get(t.project_id)!.push(t)}
 const now=Date.now(),today=todayIL()
 const scoped=projects.filter(x=>inTeam(x,team)&&projectInView(x,byId.get(x.id)||[],archive))
 const count=scoped.filter(x=>yearKey(x)==='pending').length
 const view=q.get('view'),order=q.get('order'),group=q.get('group')
 const rows=scoped.filter(x=>season==='all'||yearKey(x)===season).map(x=>{
 const list=byId.get(x.id)||[],m=metrics(x,list,pending,today,now)
 const mine=x.owner_id===uid||list.some(t=>!t.archived&&t.status!=='done'&&(t.assignee_id===uid||t.project_task_collaborators?.some(c=>c.member_id===uid)))
 const label=frcTeams.find(t=>teamMatches(x.subteam,t))
 return {x,m,mine,teamName:label?p(label.name,label.nameHe):x.subteam||'—',match:!term||[x.name,person(x.owner_id),...list.flatMap(t=>[t.title,person(t.assignee_id)])].some(s=>s.toLowerCase().includes(term))}
 }).filter(({x,m,mine,match})=>match&&(!q.get('kind')||x.project_kind===q.get('kind'))&&(!view||(view==='mine'?mine:view==='stars'?stars.includes(x.id):view==='recent'?recent.includes(x.id):view==='attention'?m.attention:x.status===view)))
 .sort((a,b)=>view==='recent'?recent.indexOf(a.x.id)-recent.indexOf(b.x.id):order==='name'?a.x.name.localeCompare(b.x.name):order==='due'?(a.x.due_at||'z').localeCompare(b.x.due_at||'z'):Number(stars.includes(b.x.id))-Number(stars.includes(a.x.id))||Number(b.m.attention)-Number(a.m.attention))
 const groups=new Map<string,typeof rows>()
 for(const row of rows){const g=group==='team'?row.teamName:group==='kind'?category(row.x,p):'';if(!groups.has(g))groups.set(g,[]);groups.get(g)!.push(row)}
 const options=(k:string,values:string[][])=><select aria-label={values[0][1]} value={q.get(k)||''} onChange={e=>update({[k]:e.target.value})}>{values.map(([v,t])=><option value={v} key={v}>{t}</option>)}</select>
 const labels:Record<string,string>={archive:p('Archived','בארכיון'),done:p('Completed','הושלם'),blocked:p('Blocked','חסום'),late:p('Overdue','באיחור'),attention:p('Review or overdue task','בדיקה או משימה באיחור'),empty:p('No tasks','אין משימות'),ok:p('On track','במסלול')}
 function clear(){search('');update({subteam:'',view:'',group:'',filter:'',kind:'',order:''})}
 if(q.has('setup')&&manageable.length)return <ProjectSetup rows={manageable} p={p} admin={admin} years={years} finish={()=>{update({setup:''});reload()}}/>
 if(creating)return <form className="pf-pane" onSubmit={async e=>{
 e.preventDefault();if(busy)return
 const data=new FormData(e.currentTarget),name=String(data.get('name')).trim()
 if(!name)return
 wait(true)
 try{const r=await supabase.from('team_projects').insert({...meta,name,subteam:owner,owner_id:uid,created_by:uid,status:'planning',due_at:data.get('due')||null,follows_project:data.get('from')||null}).select('id').single()
 if(r.error)throw r.error
 reload();open(r.data.id)
 }catch{msg(p('Check the project list, permissions and primary project before retrying.','בדקו את רשימת הפרויקטים, ההרשאות והפרויקט הראשי לפני ניסיון נוסף.'))}finally{wait(false)}
 }}>
 <h2>{p('New project','פרויקט חדש')}</h2>
 <label>{p('Project name','שם הפרויקט')}<input name="name" required pattern=".*\S.*" autoFocus/></label>
 <div className="pf-fields"><label>{p('Owning team','צוות אחראי')}<select required value={owner} onChange={e=>{setOwner(e.target.value);setMeta({...meta,partner_teams:[]})}}><option value="">—</option>{allowed.map(t=><option key={t.key} value={t.key}>{p(t.name,t.nameHe)}</option>)}</select></label>
 <label>{p('Due date','תאריך יעד')}<input type="date" name="due"/></label></div>
 <Fields x={meta} onChange={setMeta} team={owner} admin={admin} years={years} p={p}/>
 <details><summary>{p('Link a previous project (optional)','קישור לפרויקט קודם (רשות)')}</summary>
 <p>{p('Start empty. Tasks, spending and assignments stay in the original.','הפרויקט החדש מתחיל ריק. משימות, הוצאות ושיבוצים נשארים במקור.')}</p>
 <select name="from" aria-label={p('Previous project','פרויקט קודם')}><option value="">—</option>{projects.map(x=><option key={x.id} value={x.id}>{x.name} · {yearName(yearKey(x),p)}</option>)}</select></details>
 <p role="alert">{error}</p><div className="pf-actions"><button disabled={busy}>{p('Create project','יצירת פרויקט')}</button><button type="button" disabled={busy} onClick={()=>{if(confirm(p('Discard new project?','לבטל את יצירת הפרויקט?')))show(false)}}>{p('Cancel','ביטול')}</button></div></form>
 return <section className="pf-pane">
 <div className="pf-actions"><h1>{archive?p('Archive','ארכיון'):p('Projects','פרויקטים')}</h1>
 <select aria-label={p('Season','עונה')} value={season} onChange={e=>{const season=e.target.value;if(Number(season))remember(key,season);update({season})}}>
 {[...years,'ongoing','pending','all'].map(y=><option value={y} key={y}>{yearName(y,p)}{Number(y)===planning?p(' · Planning',' · תכנון'):''}</option>)}</select>
 {!!allowed.length&&!archive&&<button onClick={()=>{setOwner(allowed.find(t=>t.key===team)?.key||'');setMeta(blank(Number(season)||season==="ongoing"?season:String(planning)));show(true)}}>{p('+ New project','+ פרויקט חדש')}</button>}
 {!!manageable.length&&<button onClick={()=>update({setup:'1'})}>{p('Organize','סידור פרויקטים')}</button>}
 {admin&&<button onClick={()=>update({archived:archive?'':'1'})}>{archive?p('Back to projects','חזרה לפרויקטים'):p('Archive','ארכיון')}</button>}</div>
 <div className="pf-actions"><input type="search" aria-label={p('Search','חיפוש')} placeholder={p('Project, task or owner','פרויקט, משימה או אחראי')} value={text} onChange={e=>{search(e.target.value);try{sessionStorage.setItem(key+'.query',e.target.value)}catch{};update({filter:'1'})}}/>
 {options('subteam',[['',p('All teams','כל הצוותים')],...frcTeams.map(t=>[t.key,p(t.name,t.nameHe)])])}
 {options('view',[['',p('All projects','כל הפרויקטים')],['mine',p('Mine','שלי')],['stars',p('Favorites','מועדפים')],['recent',p('Recent','אחרונים')],['attention',p('Needs attention','דורש טיפול')],['active',p('Active','פעיל')],['planning',p('Planning','בתכנון')],['blocked',labels.blocked],['completed',labels.done]])}</div>
 <details><summary>{p('Category, sort and group','סוג, מיון וקיבוץ')}</summary><div className="pf-actions">
 {options('kind',[['',p('All categories','כל הסוגים')],...Object.entries(kinds).map(([k,v])=>[k,p(v[0],v[1])])])}
 {options('order',[['',p('Priority','עדיפות')],['name',p('Name','שם')],['due',p('Due date','תאריך יעד')]])}
 {options('group',[['',p('No grouping','ללא קיבוץ')],['team',p('By team','לפי צוות')],['kind',p('By category','לפי סוג')]])}</div></details>
 <div className="pf-actions"><strong aria-live="polite">{p('Projects','פרויקטים')} · {rows.length}</strong>
 {count>0&&season!=='pending'&&<button onClick={()=>{search('');update({season:'pending',filter:'',kind:'',view:''})}}>{p('Unclassified','ממתינים לסיווג')} · {count}</button>}
 <button onClick={clear}>{p('Clear filters','ניקוי מסננים')}</button></div>
 {!rows.length&&<p>{p('No matches here. Try another season or team.','אין התאמות. נסו עונה או צוות אחרים.')}</p>}
 {[...groups].map(([g,list])=><div key={g}>{g&&<h3>{g} · {list.length}</h3>}{list.map(({x,m,teamName})=><article key={x.id} className="pf-row">
 <button className="pf-title" onClick={()=>open(x.id)}><b>{x.name}</b><small>{yearName(yearKey(x),p)}{x.project_kind?' · '+category(x,p):''} · {x.partner_teams?.length?p('Shared · '+(x.partner_teams.length+1)+' teams','משותף · '+(x.partner_teams.length+1)+' צוותים'):teamName}{x.season_primary?p(' · Primary',' · ראשי'):''}</small></button>
 <span>{person(x.owner_id)}<small>{x.due_at?.slice(0,10)}</small></span>
 <span>{m.done}/{m.total} · {m.state==='ok'?(x.status==='planning'?p('Planning','בתכנון'):p('Active','פעיל')):labels[m.state]}<progress max={m.total||1} value={m.done}/></span>
 {m.issue&&!archive?<button onClick={()=>open(x.id,m.issue?.id)}>{m.issue.title}</button>:<span/>}
 <button aria-label={p('Favorite ','מועדף ')+x.name} aria-pressed={stars.includes(x.id)} onClick={()=>{const next=stars.includes(x.id)?stars.filter(s=>s!==x.id):[...stars,x.id];star(next);remember(key+'.stars',JSON.stringify(next))}}>{stars.includes(x.id)?'★':'☆'}</button>
 </article>)}</div>)}</section>
}
