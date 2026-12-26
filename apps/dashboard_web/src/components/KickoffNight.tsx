import {projectLabel} from '../lib/portfolio'
import PublishedGroups,{localDue,liveScope} from './PublishedGroups'
import KickoffGroups from './KickoffGroups'
import {StrategyLab,experiment} from './StrategyLab'
import {parseModel} from '../lib/strategyModel'
import SessionGuide from './SessionGuide'
import {decode,marker} from '../lib/sessionGuide'
import {template,parseGame} from '../lib/kickoffNight'
import {lazy,Suspense,useState,useRef,useEffect} from 'react'
import {Link} from 'react-router-dom'
import {supabase as db} from '../supabase'
import {useLocalization} from '../lib/localization'
import {useMemberAuth} from '../lib/memberAuth'
import {canDecide} from '../lib/kickoff'
import {estimate,weighted,download} from '../lib/kickoffNight'
import './night.css'
const Deck=lazy(()=>import('./NightDeck'))
type Entry={actor:string;seq:number;topic:string;revision:number;item:string;payload:Record<string,any>}
type Note={id:string;body:string;kind:string;workstream:string}
type Task={id:string;project_id:string;status:string;due_at:string;assignee_id:string;project_task_collaborators:{member_id:string}[]}
type Job={item:string;project_tasks:Task}
type Person={id:string;display_name:string}
export type Workspace={list:Entry[];ready:boolean;latest:(topic:string)=>Entry[];save:(topic:string,data:object,item?:string,revision?:number)=>Promise<boolean>}
const deadline=(value:string)=>new Date(value).toLocaleString('en-GB',{timeZone:'Asia/Jerusalem',dateStyle:'short',timeStyle:'short',hourCycle:'h23'})
const id=()=>crypto.randomUUID()
const str=(v:unknown)=>typeof v==='string'?v:''
export default function KickoffNight({view,refreshId,decide,decisions,milestones}:{decisions:{title:string;decision:string;rationale:string;status:string}[];milestones:{title:string;owner_id:string|null;due_at:string|null}[];view:string;refreshId:number;decide:(s:string,t:string)=>void}){
 const {pick:p}=useLocalization(),{profile}=useMemberAuth(),lead=canDecide(profile?.role),manage=view==='manage',strategy=view==='strategy'
 const [list,rows]=useState<Entry[]>([]),[ready,ok]=useState(false),[notes,board]=useState<Note[]>([]),[jobs,links]=useState<Job[]>([]),[people,roster]=useState<Person[]>([]),[projects,choices]=useState<{id:string;name:string}[]>([])
 const [msg,tell]=useState(''),[error,fail]=useState(false),lock=useRef(false),counter=useRef(0),request=useRef({key:'',id:''})
 const [numbers,num]=useState([0,0,100,0,0,0,0]),[values,rate]=useState([5,5,5,5]),[weights,weigh]=useState([4,3,2,1])
 const [draft,set]=useState({title:'',goal:'',criteria:'',source:''})
 const [present,attendance]=useState<string[]>(),[meeting,select]=useState(''),[meetings,sessions]=useState<{id:string;title:string}[]>([])
 async function load(quiet=false){
 const n=++counter.current;if(!quiet)ok(false)
 try{
 const data:Entry[]=[]
 for(let i=0;;i+=500){const r=await db.from('kickoff_log_2027').select('seq,actor,topic,item,revision,payload').order('seq').range(i,i+499);if(r.error)throw r.error;data.push(...r.data);if(r.data.length<500)break}
 const [a,b,c,d]=await Promise.all([view==='game'?null:db.from('kickoff_notes').select('id,body,kind,workstream').eq('planning_year',2027),db.from('kickoff_jobs_2027').select('item,project_tasks(id,project_id,status,due_at,assignee_id,project_task_collaborators(member_id))'),db.rpc('scoped_assignee_directory'),lead&&(view==='game'||manage||view==='prototypes')?db.from('team_projects').select('id,name,work_season,project_kind,season_primary').eq('work_season',2027).in('project_kind',['robot','prototype']).order('season_primary',{ascending:false}).neq('status','archived').neq('status','completed'):null])
 if(n!==counter.current)return
 rows(data.reverse());board(a?.data||[]);links((b.data||[]) as unknown as Job[]);roster(c?.data||[]);choices((d?.data||[]).map((x:{id:string;name:string})=>({...x,name:projectLabel(x,p)})));fail(Boolean(a?.error||b.error||c?.error||d?.error));ok(true)
 }catch{if(n===counter.current)fail(true)}
 }
 useEffect(()=>{void load();return()=>{counter.current++}},[refreshId])
 useEffect(()=>{if(manage&&lead)void db.from('team_meetings').select('id,title').gte('starts_at','2027-01-08T22:00:00Z').lt('starts_at','2027-01-09T22:00:00Z').neq('status','cancelled').then(r=>sessions(r.data||[]))},[manage,lead,refreshId])
 useEffect(()=>{let active=true;attendance(undefined);if(meeting)void db.from('attendance_records').select('member_id').eq('meeting_id',meeting).is('checked_out_at',null).then(r=>{if(active&&r.data)attendance(r.data.map(x=>x.member_id))});return()=>{active=false}},[meeting,refreshId])
 useEffect(()=>{if(view!=='game'&&!manage)return;const tick=()=>{if(!document.hidden&&!lock.current)void load(true)};const timer=setInterval(tick,15000);document.addEventListener('visibilitychange',tick);window.addEventListener('online',tick);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick);window.removeEventListener('online',tick)}},[view])
 const feedback=p('Check permissions, connection and version. Refresh before retrying.','בדקו הרשאות, חיבור וגרסה. רעננו לפני ניסיון חוזר.')
 async function run(fn:()=>PromiseLike<{error:unknown}>){
 if(!ready||lock.current)return false
 lock.current=true;tell(p('Saving…','שומר…'))
 try{const r=await fn();if(r.error)throw r.error;tell(p('Saved','נשמר'));await load();return true}catch{tell(feedback);return false}finally{lock.current=false}
 }
 function save(topic:string,payload:object,item?:string,revision=1){
 const key=JSON.stringify({topic,payload,item,revision});if(request.current.key!==key)request.current={key,id:id()}
 const request_id=request.current.id
 return run(()=>db.from('kickoff_log_2027').insert({topic,payload,item:item||request_id,revision,request_id})).then(success=>{if(success)request.current.key='';return success})
 }
 function latest(topic:string){const seen=new Set<string>();return list.filter(x=>x.topic===topic&&!seen.has(x.item)&&seen.add(x.item))}
 const lines=list.flatMap(x=>['answer','scenario'].includes(x.topic)?decode(x.item,x.actor,x.topic==='answer',x.payload.guided):[])
 const finding=new URLSearchParams(location.search).get('finding')
 const chosen=lines.find(x=>x.id===finding&&['idea','scenario','option','help','report','model'].includes(x.kind))
 const initialized=useRef(false)
 useEffect(()=>{if(view==='prototypes'&&lead&&chosen&&!initialized.current){initialized.current=true;const m=chosen.kind==='model'?parseModel(chosen.value):null
 const text=m?experiment(m,p('en','he')==='he'):chosen.value
 set({source:chosen.id,title:(m?text.split('\n')[0]:text.split('\n').pop()||'').slice(0,90),goal:text,criteria:m?text.split('\n')[1]:''})}},[view,lead,chosen])
 const published=latest('game')[0]
 const game=(()=>{try{return parseGame(published?.payload)}catch{return template()}})()
 const w={list,latest,save,ready}
 const lookup=(t:string,k:string)=>list.find(x=>x.topic===t&&x.item===k)
 const task=(x:Entry)=>jobs.find(j=>j.item===x.item)?.project_tasks
 const owner=(t?:Task)=>people.find(x=>x.id===t?.assignee_id)?.display_name||p('See task','במשימה')
 const work=[...latest('prototype'),...latest('group')]
 const questions=notes.filter(x=>x.kind==='question'&&!lookup('answer',x.id))
 const result=estimate(numbers[0],numbers[1],numbers[2],numbers[3],numbers[4],numbers[5],numbers[6])
 const priority=[p('Unsorted','טרם דורג'),p('Must','חובה'),p('Want','רצוי'),p('Later','בהמשך')]
 const labels=[p('Impact','תרומה'),p('Reliability','אמינות'),p('Ease of build','קלות ביצוע'),p('Ease of driving','קלות נהיגה')]
 const score=(x:Entry)=>Array.isArray(x.payload.values)?weighted(x.payload.values,weights):null
 const flagged=notes.filter(x=>lookup('priority',x.id)?.payload.test&&!latest('prototype').some(y=>y.payload.source===x.id))
 const trials=(x:Entry)=>latest('trial').filter(y=>y.payload.source===x.item)
 const publishedGroups=latest('group').map(x=>{const t=task(x);return {id:x.item,title:str(x.payload.title),task:t?.id,instant:t?.due_at??null,due:localDue(t?.due_at??null),members:t?[t.assignee_id,...(t.project_task_collaborators||[]).map(c=>c.member_id).filter(id=>id!==t.assignee_id)]:[]}})
 const planner=lead&&<><PublishedGroups groups={publishedGroups} scope={liveScope} people={people} ready={ready&&!error} refresh={()=>load(true)}/><KickoffGroups scope={'2027:'+profile?.id} people={people} projects={projects} ready={ready&&!error}
 existing={publishedGroups}
 publish={async(g,goal)=>{
 const saved=latest('group').find(x=>x.item===g.id)
 if(saved&&(saved.actor!==profile?.id||saved.payload.title!==g.title.trim()||saved.payload.goal!==goal||task(saved)))return false
 const payload={title:g.title.trim(),goal,criteria:p('Cite a rule, explain the impact and propose a test','ציינו סעיף חוק, הסבירו את ההשפעה והציעו ניסוי')}
 const result=await run(async()=>{
 if(!saved){
 const created=await db.from('kickoff_log_2027').insert({topic:'group',item:g.id,request_id:g.id,revision:1,payload})
 if(created.error)return created
 }
 return db.rpc('kickoff_assign_timed_2027',{p_item:g.id,p_revision:1,p_project:g.project,p_owner:g.owner,p_due:g.date,p_time:g.time,p_members:g.members})
 })
 if(!result)await load(true)
 return result
 }}/></>
 const team=(t?:Task)=>[...new Set([t?.assignee_id,...(t?.project_task_collaborators||[]).map(x=>x.member_id)])].map(i=>people.find(x=>x.id===i)?.display_name).filter(Boolean).join(', ')||owner(t)
 function print(){
 download('G3-2027.txt',['G3 6740 · 2027',...decisions.map(d=>[d.title,d.status,d.decision,d.rationale].join(' · ')),...milestones.map(m=>[m.title,m.due_at,people.find(x=>x.id===m.owner_id)?.display_name].join(' · ')),...work.map(x=>[x.payload.title,x.payload.goal,x.payload.criteria,task(x)?[team(task(x)),task(x)?.due_at?deadline(task(x)!.due_at):'',task(x)?.status].join(' · '):p('Unassigned','ללא שיבוץ'),...trials(x).map(t=>t.payload.title)].join('\n')), ...notes.map(n=>[n.kind,n.body,lookup('answer',n.id)?.payload.title].join(' · ')),...latest('scenario').filter(x=>!x.payload.guided).map(x=>[x.payload.title,x.payload.score].join(' · ')),...latest('concept').map(x=>[x.payload.title,score(x)].join(' · '))].join('\n\n'),'text/plain;charset=utf-8')
 }
 const numberFields=(names:string[],v:number[],update:(a:number[])=>void,max=100000)=><div className="night-grid">{names.map((name,i)=><label key={name}>{name}<input type="number" min={0} max={max} step="any" required value={Number.isNaN(v[i])?'':v[i]} onChange={e=>update(v.map((a,j)=>i===j?e.target.valueAsNumber:a))}/></label>)}</div>
 return <section className="night">
 <div role="status" className="night-status">{error?feedback:!ready?p('Loading…','טוען…'):msg}</div>
 {view!=='game'&&<Link to="/season-planning?season=2027&view=game">{p('Return to the guided session','חזרה למפגש המודרך')}</Link>}
 {view==='game'?<SessionGuide practice={false} me={profile?.id||''} scope="kickoff2027" lead={lead} ready={ready&&!error} people={people} game={game} version={game.revision.slice(0,100)+' / '+(published?.revision||0)} lines={lines}
 plan={x=>{const a=new URLSearchParams(location.search);a.set('view','prototypes');a.set('finding',x.id);location.assign('/season-planning?'+a)}}
 post={(control,guided,token)=>token&&!control?run(()=>db.from('kickoff_log_2027').insert({topic:'scenario',payload:{guided},item:token,request_id:token,revision:1})):save(control?'answer':'scenario',{guided})}
 items={work.map(x=>{const t=task(x);return {id:x.item,source:str(x.payload.source),title:str(x.payload.title),goal:str(x.payload.goal)+' · '+str(x.payload.criteria)+(t?.due_at?' · '+deadline(t.due_at):''),prototype:x.topic==='prototype',members:t?[t.assignee_id,...(t.project_task_collaborators||[]).map(c=>c.member_id)]:[],link:t?'/projects?project='+t.project_id+'&task='+t.id:undefined}})}
 deck={(chapter,onChapter,solo,language)=><Suspense fallback="…"><Deck language={language} solo={solo} chapter={chapter} onChapter={onChapter} w={w} admin={!solo&&profile?.role==='admin'}/></Suspense>}
 tools={i=>i===3&&lead?planner:<div className="night-tools">{i>=3&&<Link className={i===3||i===6?'sg-start':''} to={'/season-planning?season=2027&view='+(['', '', '',lead?'manage':'kickoff','strategy','prototypes','prototypes','decisions'][i])}>{[lead?p('Create a question, then assign it','יצירת שאלה ושיבוץ תלמידים'):p('Team board','לוח הקבוצה'),p('Strategy board','לוח אסטרטגיה'),p('Plan prototype','תכנון אבטיפוס'),p('Set up and assign a test','יצירת ניסוי ושיבוץ תלמידים'),p('Decisions','החלטות')][i-3]} ↗</Link>}
 {i===0&&<Link to="/season-planning?season=2027&view=rehearsal">{p('Practice with 2026','תרגול עם 2026')}</Link>}</div>}/>:<>
 {strategy&&<>{ready&&profile&&<StrategyLab key={game.revision+(published?.revision||0)} storage={'kickoff2027:'+profile.id+':'+game.revision.slice(0,100)+' / '+(published?.revision||0)+':'} lines={lines} practice={false} version={game.revision.slice(0,100)+' / '+(published?.revision||0)} preview={false} ready={!error&&!!published} tests={latest('prototype').map(x=>({source:str(x.payload.source),title:str(x.payload.title),id:x.item}))} submit={body=>save('scenario',{guided:marker+JSON.stringify(['model','',body,game.revision.slice(0,100)+' / '+published?.revision])})} plan={lead?x=>location.assign('/season-planning?season=2027&view=prototypes&finding='+x.id):undefined}/>}
 {!published&&<p>{p('Private estimates until material is published.','עד פרסום החומרים האומדנים פרטיים בלבד.')}</p>}<details className="ko-panel"><summary>{p('Compare game scenarios','השוואת תרחישי משחק')}</summary>
 <p>{p('Estimate only. Bonus is fixed. Cap 0 means unlimited.','אומדן בלבד. הבונוס קבוע. מגבלה 0 פירושה ללא הגבלה.')}</p>
 <form onSubmit={async e=>{e.preventDefault();const f=e.currentTarget;if(result&&await save('scenario',{title:new FormData(f).get('title'),numbers,...result}))f.reset()}}>
 {numberFields([p('Seconds','שניות זמינות'),p('Seconds per cycle','שניות למחזור'),p('Success %','הצלחה %'),p('Points','נקודות להצלחה'),p('Bonus','בונוס'),p('Delay (s)','עיכוב בשניות'),p('Attempt cap','מגבלת ניסיונות')],numbers,num)}
 <strong>{result?p('Attempts / expected points','ניסיונות / ניקוד צפוי')+' · '+result.attempts+' / '+result.score:p('Check times and rates','בדקו זמנים ואחוזים')}</strong>
 <label>{p('Scenario and assumptions','שם תרחיש והנחות')}<input name="title" required maxLength={300}/></label><button disabled={!result||!ready}>{p('Share estimate','שיתוף אומדן')}</button></form>
 {latest('scenario').filter(x=>!x.payload.guided).map(x=><p key={x.seq}>{str(x.payload.title)} · {Number(x.payload.score)} ({Array.isArray(x.payload.numbers)?x.payload.numbers.map(Number).join(' / '):''})</p>)}</details>
 <details className="ko-panel"><summary>{p('Compare concepts','השוואת רעיונות')}</summary>
 <h4>{p('Local weights for all options (0–10)','משקולות מקומיות לכל החלופות (0–10)')}</h4>{numberFields(labels,weights,weigh,10)}
 <form onSubmit={async e=>{e.preventDefault();const f=e.currentTarget;if(await save('concept',{title:new FormData(f).get('title'),values,weights}))f.reset()}}>
 <label>{p('Idea and rationale','רעיון והסבר')}<input name="title" required maxLength={300}/></label>
 {numberFields(labels,values,rate,10)}<button disabled={weighted(values,weights)===null||!ready}>{p('Share concept','שיתוף רעיון')} · {weighted(values,weights)??'—'}</button></form>
 {latest('concept').sort((a,b)=>(score(b)||0)-(score(a)||0)).map(x=><p key={x.seq}>{str(x.payload.title)} · {score(x)??'—'} / 10 {lead&&<button onClick={()=>decide(str(x.payload.title),'strategy')}>{p('Draft decision','ניסוח החלטה')}</button>}</p>)}</details></>}
 {manage&&<><div className="night-tools"><button onClick={print}>{p('Download summary','הורדת סיכום')}</button><b>{p('Open questions','שאלות פתוחות')} · {questions.length}</b><b>{p('Without linked task','בלי משימה מקושרת')} · {work.filter(x=>!task(x)).length}</b></div>
 <details className="ko-panel"><summary>{p('Kickoff attendance · read only','נוכחות בקיקאוף · צפייה בלבד')}</summary>
 <select value={meeting} onChange={e=>select(e.target.value)}><option value="">{meetings.length?p('Select meeting','בחירת מפגש'):p('No visible meeting','אין מפגש זמין')}</option>{meetings.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select>
 {present?people.filter(x=>present.includes(x.id)).map(x=><p key={x.id}>{x.display_name} · {work.filter(w=>{const t=task(w);return t?.assignee_id===x.id||t?.project_task_collaborators?.some(c=>c.member_id===x.id)}).map(w=>str(w.payload.title)).join(', ')||p('No visible kickoff task','אין משימת קיקאוף גלויה')}</p>):p('Attendance unavailable','אין נתוני נוכחות זמינים')}</details>
 <details className="ko-panel"><summary>{p('Resolved questions','שאלות שנענו')}</summary>{notes.filter(n=>n.kind==='question'&&lookup('answer',n.id)).map(n=><p key={n.id}>{n.body} · {str(lookup('answer',n.id)?.payload.title)}</p>)}</details>
 {questions.map(q=><form key={q.id} className="ko-panel" onSubmit={e=>{e.preventDefault();void save('answer',{title:new FormData(e.currentTarget).get('answer')},q.id)}}><label>{q.body}<input required name="answer" placeholder={p('Answer and rule','תשובה וסעיף חוק')}/></label><button>{p('Resolve','שמירת תשובה')}</button></form>)}</>}
{!strategy&&<>
 {lead&&!manage&&flagged.map(n=><button key={n.id} onClick={()=>{set({title:n.body.slice(0,90),goal:n.body,criteria:'',source:n.id});document.querySelector('.night details')?.setAttribute('open','')}}>{p('Plan experiment','תכנון ניסוי')} · {n.body.slice(0,80)}</button>)}
 {manage&&planner}
 {lead&&!manage&&<details className="ko-panel" open={!work.length||!!chosen}><summary>{p('New prototype','אבטיפוס חדש')}</summary>
 <form onSubmit={async e=>{e.preventDefault();if(await save('prototype',draft))set({title:'',goal:'',criteria:'',source:''})}}>
 {!manage&&<label>{p('Start from strategy','בחירה מהאסטרטגיה')}<select value={draft.source} onChange={e=>{const source=e.target.value,model=lines.find(x=>x.id===source&&x.kind==='model'),a=model&&parseModel(model.value),goal=a?experiment(a,p('en','he')==='he'):lines.find(x=>x.id===source)?.value||notes.find(n=>n.id===source)?.body||str(lookup('concept',source)?.payload.title);set({...draft,source,title:goal.split('\n')[0].slice(0,90),goal})}}><option value="">—</option>{[...lines.filter(x=>['idea','scenario','option','help','report','model'].includes(x.kind)).map(x=>({id:x.id,text:x.kind==='model'?parseModel(x.value)?.name||'—':x.value})),...notes.map(n=>({id:n.id,text:n.body})),...latest('concept').map(x=>({id:x.item,text:str(x.payload.title)}))].map(x=><option value={x.id} key={x.id}>{x.text.slice(0,90)}</option>)}</select></label>}
 {(['title','goal','criteria'] as const).map((k,i)=><label key={k}>{[p('Name','שם'),manage?p('Question for the group','השאלה לקבוצה'):p('What are we testing?','מה בודקים?'),manage?p('What to submit','מה להגיש'):p('How will we decide?','איך נמדוד הצלחה?')][i]}<input required maxLength={i?2000:100} value={draft[k]} onChange={e=>set({...draft,[k]:e.target.value})}/></label>)}
 <button disabled={!ready}>{p('Save draft, then assign below','שמירת טיוטה והמשך לשיבוץ למטה')}</button></form></details>}
 {!work.length&&ready&&<p>{p('No assignments yet. Start by defining a goal and success criterion.','אין עדיין שיבוצים. ראש צוות יגדיר מטרה ומדד הצלחה.')}</p>}
 {work.filter(x=>manage||x.topic==='prototype').map(x=>{const t=task(x);return <article className="ko-panel" key={x.item}>
 <small>{x.topic==='prototype'?p('Prototype','אבטיפוס'):p('Analysis group','קבוצת ניתוח')}</small><h3>{str(x.payload.title)}</h3>
 <p>{str(x.payload.goal)}</p><strong>{str(x.payload.criteria)}</strong>
 {t?<p><Link to={'/projects?project='+t.project_id+'&task='+t.id}>{p('Open task','פתיחת משימה')} · {p('Leader','מוביל')} · {owner(t)} · {p('Group','קבוצה')} · {team(t)} · {t.due_at?deadline(t.due_at):'—'} · {t.status}</Link></p>:lead?<details><summary>{p('Assign a task','שיבוץ למשימה')}</summary>
 <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void run(()=>db.rpc('kickoff_assign_timed_2027',{p_item:x.item,p_revision:x.revision,p_project:f.get('project'),p_owner:f.get('owner'),p_due:f.get('due'),p_time:f.get('time'),p_members:f.getAll('members').filter(v=>v!==f.get('owner'))}))}}>
 <div className="night-grid"><label>{p('Project','פרויקט')}<select name="project" required><option value="">—</option>{projects.map(j=><option key={j.id} value={j.id}>{j.name}</option>)}</select></label>
 <label>{p('Owner','אחראי')}<select required name="owner"><option value="">—</option>{people.map(j=><option key={j.id} value={j.id}>{j.display_name}</option>)}</select></label>
 <label>{p('Due date','תאריך יעד')}<input name="due" required type="date"/></label>
 <label>{p('Due time (Israel)','שעת יעד (שעון ישראל)')}<input name="time" required type="time"/></label></div>
 <details><summary>{p('Add teammates','הוספת חברי צוות')}</summary><div className="night-grid">{people.map(j=><label key={j.id}><input name="members" type="checkbox" value={j.id}/>{j.display_name}</label>)}</div></details>
 <button disabled={!ready||error}>{p('Create and assign','יצירת משימה ושיבוץ')}</button></form></details>:null}
 {lines.filter(l=>l.kind==='report'&&l.target===x.item).map(l=><p key={l.id}>{l.value}</p>)}
 {trials(x).map(r=><p key={r.seq}>{str(r.payload.title)}</p>)}
 {lead&&<div className="night-tools"><form onSubmit={async e=>{e.preventDefault();const f=e.currentTarget;if(await save('trial',{source:x.item,title:new FormData(f).get('result')}))f.reset()}}><label>{p('Result compared with target','תוצאה ביחס ליעד')}<input required maxLength={1000} name="result"/></label><button>{p('Save result','תיעוד תוצאה')}</button></form>
 <button onClick={()=>decide([x.payload.title,x.payload.criteria,...lines.filter(l=>l.kind==='report'&&l.target===x.item).map(l=>l.value),...trials(x).map(v=>v.payload.title)].join(' · '),'mechanical')}>{p('Draft decision','ניסוח החלטה')}</button><Link to="/robot-build">{p('Robot build','בניית רובוט')}</Link></div>}
 </article>})}</>}
 {strategy&&<details className="ko-panel"><summary>{p('Priorities and experiments','תעדוף וסימון לניסוי')}</summary>
 {notes.map(n=>{const v=lookup('priority',n.id);return <div key={n.id}><p>{n.body}</p>
 <div className="night-tools">{priority.map((s,i)=><button key={i} disabled={!lead||!ready} aria-pressed={(v?.payload.rank??0)===i} onClick={()=>save('priority',{rank:i,test:!!v?.payload.test},n.id,(v?.revision||0)+1)}>{s}</button>)}
 <button disabled={!lead||!ready} aria-pressed={!!v?.payload.test} onClick={()=>save('priority',{rank:v?.payload.rank||0,test:!v?.payload.test},n.id,(v?.revision||0)+1)}>{p('Needs experiment','נדרש ניסוי')}</button></div></div>})}</details>}
 </>}</section>
}
