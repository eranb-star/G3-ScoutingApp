import {projectLabel,type Classification} from '../lib/portfolio'
import {EventResults} from './SeasonEvent'
import {useEffect,useRef,useState} from 'react'
import {useAccessControl} from '../lib/accessControl'
import {Link,useSearchParams} from 'react-router-dom'
import {useLocalization} from '../lib/localization'
import {supabase as db} from '../supabase'
import {notifyProjectChange,useProjectRefresh} from '../lib/projectRefresh'
import {readBuildPages as pages} from '../lib/robotBuildWorkspace'
import {models} from './StrategyLab'
import {example,forecast,valid} from '../lib/strategyModel'
import {progress,emptyGoal,validGoal,grade,type Goal,type Option} from '../lib/seasonFlow'
import {projectFlow,plans,commitGoal,type Requirement} from '../lib/seasonProject'
import './seasonFlow.css'

type Person={id:string;display_name:string}
type Milestone=Option & {depends_on?:string|null;status?:string;due_at?:string|null}
type Data=Awaited<ReturnType<typeof projectFlow>> & Awaited<ReturnType<typeof plans>>
type Base={people:Person[];milestones:Milestone[];decisions:Option[];lead:boolean}
type Props=Base & {project:string;data:Data;practice?:boolean;save:(r:Requirement,g:Goal,c:Record<string,unknown>,why:string)=>Promise<void>}
const path=(project:string)=>'/projects?project='+encodeURIComponent(project)
export default function SeasonFlow(props:Base){
 const {pick:p}=useLocalization()
 const access=useAccessControl()
 const [params,setParams]=useSearchParams()
 const selected=params.get('flowProject')||''
 const [open,toggle]=useState(!!selected),[projects,set]=useState<(Option & Classification & {subteam:string|null})[]>([]),[project,select]=useState(selected),[data,show]=useState<Data>(),[failed,fail]=useState(false)
 const token=useRef(0)
 useEffect(()=>{if(selected!==project){show(undefined);select(selected)}},[selected])
 async function load(){
 if(!open)return
 const n=++token.current
 try{
 const list=await pages<Option & Classification & {subteam:string|null}>((a,b)=>db.from('team_projects').select('id,title:name,subteam,work_season,project_kind,season_primary').eq('work_season',2027).in('project_kind',['robot','prototype']).order('season_primary',{ascending:false}).not('status','in','(completed,archived)').order('name').order('id').range(a,b))
 if(n!==token.current)return
 set(list)
 if(project){
 if(!list.some(x=>x.id===project)){show(undefined);throw Error()}
 const [state,source]=await Promise.all([projectFlow(project),plans()])
 if(n!==token.current)return
 show({...state,...source})
 }
 fail(false)
 }catch{if(n===token.current)fail(true)}
 }
 useEffect(()=>{void load();return ()=>{token.current++}},[project,open])
 useProjectRefresh(load)
 return <details className="sf" open={open} onToggle={e=>toggle(e.currentTarget.open)}>
 <summary>{p('Season progress · strategy to robot','מצב העונה · מאסטרטגיה לרובוט')}</summary>
 <label>{p('Choose the existing robot project','בחרו את פרויקט הרובוט הקיים')}<select value={project} onChange={e=>{const q=new URLSearchParams(params);if(e.target.value)q.set('flowProject',e.target.value);else q.delete('flowProject');setParams(q,{replace:true})}}><option value="">{p('Choose project','בחירת פרויקט')}</option>{projects.map(x=><option key={x.id} value={x.id}>{projectLabel({...x,name:x.title},p)}</option>)}</select></label>
 {!projects.length&&<Link to="/projects?season=2027&setup=1">{p('Classify a robot or prototype project for 2027','סיווג פרויקט רובוט או אב טיפוס לעונת 2027')}</Link>}
 {failed?<p role="alert">{p('Refresh failed. Check your connection and access.','הרענון נכשל. בדקו חיבור והרשאות.')} <button onClick={()=>void load()}>{p('Retry','ניסיון חוזר')}</button></p>:project&&!data?'…':null}
 {data&&!failed&&<FlowBoard {...props} lead={!failed&&access.can('assign_team_work',projects.find(x=>x.id===project)?.subteam)} project={project} key={project} data={data} save={async(...args)=>{await commitGoal(project,...args);notifyProjectChange();await load()}}/>}
 </details>
}

export function FlowBoard({people,milestones,decisions,lead,project,data:d,practice,save}:Props){
 const {pick:p}=useLocalization()
 const [edit,start]=useState<Requirement>(),[message,tell]=useState(''),[busy,saving]=useState(false)
 const lock=useRef(false)
 const saved=models(d.lines)
 if(practice)saved.push({a:example(0),x:{id:'example',control:false,kind:'model',actor:'',value:'',target:'',version:'REBUILT'}})
 const goals=d.requirements.filter(r=>r.goal)
 const check=(ids:string[])=>progress(ids,d.tasks,d.holds,d.deps,Date.now())
 const jobs=check(goals.flatMap(r=>r.goal!.tasks))
 const states=[p('Test','בניסוי'),p('Develop','לפיתוח'),p('Improve','שיפור'),p('Compare','השוואה'),p('Backup','גיבוי'),p('Rejected','נדחה')]
 const labels=['test','adopt','revise','alternative','backup','reject']
 const title=(list:Option[],id:string)=>list.find(x=>x.id===id)?.title||p('Check link','בדקו קישור')
 const owner=(id:unknown)=>people.find(x=>x.id===id)?.display_name||'—'
 const taskPath=(id:string)=>path(project)+'&task='+encodeURIComponent(id)
 const build='/robot-build?project='+encodeURIComponent(project)
 const unit=(g:Goal)=>g.metric==='cycle'?p('sec','שנ׳'):g.unit
 return <>
 <div className="sf-kpi">{[[goals.length,p('Targets','יעדים')],[jobs.filter(j=>j.blocked).length,p('Blocked','חסומות')],[jobs.filter(j=>j.late).length,p('Overdue','באיחור')],[jobs.filter(j=>j.done).length+'/'+jobs.length,p('Tasks done','משימות שהושלמו')]].map(([n,l])=><div key={l}><b dir="ltr">{n}</b>{l}</div>)}</div>
 {!practice&&<div className="sf-actions"><Link to={path(project)+'&requirements=1'}>{p('Requirements & tasks','דרישות ומשימות')}</Link><Link to={build+'&view=details'}>{p('Robot & subsystems','רובוט ותת־מערכות')}</Link><Link to={build}>{p('Build readiness','מוכנות הבנייה')}</Link></div>}
 {lead&&<>{!saved.length?<p>{p('First save a named plan under Strategy.','תחילה שמרו חלופה עם שם באסטרטגיה.')}</p>:<>
 <p>{practice?p('Choose a practice target. No real work or orders will be created.','בחרו יעד לתרגול. כל הנתונים נשארים בחזרה בלבד.'):p('Choose an engineering requirement. To add one, open Requirements & tasks in this project.','בחרו דרישה הנדסית. להוספת דרישה פתחו ״דרישות ומשימות״ בפרויקט הזה.')}</p>
 {!practice&&<small>{p('Open engineering requirements, save a requirement and return here.','פתחו דרישות והסכמים הנדסיים, שמרו דרישה וחזרו לכאן.')}</small>}
 <select aria-label={p('Set a performance target','הגדרת יעד ביצועים')} disabled={busy} value={edit?.id||''} onChange={e=>{tell('');start(d.requirements.find(r=>r.id===e.target.value))}}><option value="">{p('Set or revise target…','הגדרת יעד או עדכונו…')}</option>{d.requirements.map(r=><option value={r.id} key={r.id}>{r.title} · v{r.revision}</option>)}</select>
 </>}</>}
 {message&&<p role="status">{message}</p>}
 {edit&&d.requirements.find(x=>x.id===edit.id)?.revision!==edit.revision&&<p role="alert">{p('New version available. Reopen the target.','יש גרסה חדשה. פתחו שוב את היעד.')}</p>}
 {lead&&edit&&<Editor key={edit.id} {...{d,edit,saved,people,milestones,decisions,states,labels,practice,busy}} cancel={()=>start(undefined)} submit={async(g,c,why)=>{
 if(lock.current)return
 lock.current=true;saving(true);tell('')
 try{await save(edit,g,c,why);start(undefined);tell(p('Saved. Review the linked work below.','נשמר. בדקו את העבודה המקושרת בהמשך.'))}
 catch{tell(p('Save unconfirmed. Check access and the latest version before retrying.','השמירה לא אושרה. בדקו הרשאות וגרסה עדכנית לפני ניסיון נוסף.'))}
 finally{saving(false);lock.current=false}
 }}/>}
 {milestones.map(m=>{
 const linked=goals.filter(r=>r.goal!.milestone===m.id)
 if(!linked.length)return null
 const work=check(linked.flatMap(r=>r.goal!.tasks))
 const previous=milestones.find(x=>x.id===m.depends_on)
 return <article className="sf-row" key={m.id}><div><b>{m.title}</b>
 <small>{work.filter(x=>x.done).length}/{work.length} {p('linked tasks done · confirm milestone separately','משימות מקושרות הושלמו · אבן הדרך דורשת אישור נפרד')}</small>
 {previous&&previous.status!=='completed'&&<strong>{p('Waiting for','ממתינים ל־')} {previous.title}</strong>}
 {m.due_at&&<small>{m.due_at.slice(0,10)} {work.some(x=>x.task?.due_at&&x.task.due_at.slice(0,10)>m.due_at!.slice(0,10))&&p('Task after deadline','משימה אחרי מועד אבן הדרך')}</small>}</div>
 {!practice&&<Link to="/season-planning?season=2027&view=roadmap">{p('Milestones','אבני דרך')}</Link>}</article>
 })}
 {goals.map(r=>{
 const g=r.goal!,model=saved.find(s=>s.x.id===g.model)
 return <details key={r.id}><summary>{r.title} · {g.lower?'≤':'≥'} {g.target} {unit(g)} · {states[labels.indexOf(g.outcome)]}</summary>
 <p>{p('Minimum / target / stretch','סף קבלה / יעד / מצטיין')} · <bdi dir="ltr">{[g.min,g.target,g.stretch].join(' / ')} {unit(g)}</bdi></p>
 <p>{owner(r.content.owner_id)} · {String(r.content.allocation)} · v{r.revision}</p>
 <p>{String(r.content.description)} · {String(r.content.acceptance)}</p>
 <p>{model?.a.name||p('Check source','בדקו מקור')} · {model?.a.ref} {g.prototype&&' · '+title(d.prototypes,g.prototype)} {g.decision&&' · '+title(decisions,g.decision)}</p>
 {r.evidence?.map(v=><p key={v.rev}>v{v.rev} · {v.stage} · {v.config} · {v.n} × {v.value} {v.unit} · {v.conditions} · {v.date}</p>)}
 {g.scope&&<p>{title(d.scopes,g.scope)}</p>}
 {!practice&&<div className="sf-actions"><Link to={build+'&view=work'}>{p('Plan build work','תכנון עבודה בבנייה')}</Link><Link to={path(project)}>{p('Assignments & deadlines','שיבוצים ומועדים')}</Link></div>}
 {(g.basis!==d.basis||(!practice&&d.version&&model&&!model.x.version.endsWith(' / '+d.version)))&&<strong role="alert">{p('Review changed field rules or CAD before proceeding','בדקו שינויים בחוקים או בשרטוטים לפני המשך')}</strong>}
 {!g.tasks.length&&<p>{p('Link existing work by revising the target','עדכנו את היעד כדי לקשר משימות קיימות')}</p>}
 {check(g.tasks).map(x=><div className="sf-row" key={x.id}><div>{x.task?.title||p('Unavailable task','משימה לא זמינה')} · {owner(x.task?.assignee_id)}
 <small>{d.reviews.includes(x.id)?'':x.blocked?p('Blocked','חסומה'):x.done?p('Task complete','משימה הושלמה'):p('Open','פתוחה')} {x.late&&p('· Overdue','· באיחור')} {x.task?.due_at&&new Date(x.task.due_at).toLocaleString('en-GB',{timeZone:'Asia/Jerusalem',dateStyle:'short',timeStyle:'short'})}</small>
 {d.reviews.includes(x.id)&&<small>{p('Review pending','ממתינה לביקורת')}</small>}
 {x.waiting.map(id=><small key={id}>{p('Waiting for','ממתינים ל־')} {title(d.tasks,id)}</small>)}</div>
 {!practice&&x.task&&<Link to={taskPath(x.id)}>{p('Open task','פתיחת משימה')}</Link>}</div>)}
 {model&&<Compare readings={d.readings.filter(v=>!v.requirement||(v.requirement===r.id&&v.revision===r.revision))} key={r.revision} goal={g} plan={model} saved={saved} practice={practice}/>}
 </details>
 })}
 <details><summary>{p('Parts to source & competition','רכיבים לרכש ותחרות')}</summary>
 <p>{p('Marked for purchase · verify delivery separately','סומנו לרכש · יש לוודא קבלה בנפרד')} · {d.buy.join(', ')||'—'}</p>
 {d.pending.length>0&&<p>{p('Open purchase requests','בקשות רכש פתוחות')} · {d.pending.join(', ')}</p>}
 {!practice&&d.events.map(event=><EventResults key={event.event_id+event.configuration_id} event={event}/>)}
 <p>{p('Robot configurations linked to events','תצורות רובוט ששויכו לאירועים')} · {d.events.length}</p>
 {!practice&&<div className="sf-actions"><Link to={build+'&view=parts'}>{p('Parts','חלקים')}</Link><Link to="/competition">{p('Event results','תוצאות אירוע')}</Link><Link to="/scouting">{p('Scouting','סקאוטינג')}</Link></div>}
 </details>
 </>
}
type Saved=ReturnType<typeof models>
function Compare({goal:g,plan,saved,practice,readings}:{readings:Data['readings'];goal:Goal;plan:Saved[number];saved:Saved;practice?:boolean}){
 const {pick:p}=useLocalization()
 const [actual,set]=useState('')
 const compare=(n:number)=>{
 const gradeIndex=grade(g,n)
 const text=[p('Stretch','מצטיין'),p('Target','יעד'),p('Minimum','מינימום')][gradeIndex]||p('Below minimum','מתחת למינימום')
 if(g.metric==='custom')return text
 const updated={...plan.a,[g.metric]:n}
 return valid(updated)?text+' · '+p('Projected score','תחזית ניקוד')+' '+forecast(plan.a).score+' → '+forecast(updated).score:p('Check value','בדקו ערך')
 }
 return <section><h4>{p('Compare with robot results','השוואה לביצועי הרובוט')}</h4>
 {g.metric!=='custom'&&saved.filter(s=>s.x.control&&s.a.parent===plan.x.id&&s.a.trial).map(s=><p key={s.x.id}>{s.a.name} · {s.a[g.metric as 'cycle']} · {compare(s.a[g.metric as 'cycle'])}</p>)}
 {readings.filter(v=>g.tasks.includes(v.task)).map((v,i)=><div key={i} className="sf-row"><div><b>{p('Approved physical test','בדיקה פיזית מאושרת')} · {v.asset}</b><small>{v.configuration} · {v.conditions} · {v.samples} {p('trials','ניסיונות')} · {v.value} {v.unit}</small>
 {!v.requirement&&<small>{p('Task only · verify the requirement before comparing','משויך למשימה בלבד · בדקו את הדרישה לפני ההשוואה')}</small>}</div>
 {v.requirement&&g.unit===v.unit&&<button onClick={()=>set(String(v.value))}>{p('Use this reading','השוואת מדידה זו')}</button>}</div>)}
 <label>{p('Try a measured value · private preview','השוואה פרטית למדידה')} ({g.unit})<input type="number" step="any" min="0" value={actual} onChange={e=>set(e.target.value)}/></label>
 {actual!==''&&Number(actual)>=0&&<strong role="status">{compare(Number(actual))}</strong>}
 <p>{p('Report robot revision, attempts and conditions on the task. Alliance totals are not individual scores.','דווחו במשימה על גרסת הרובוט, מספר הניסיונות ותנאי המדידה. ניקוד הברית אינו ניקוד הרובוט.')}</p>
 {!practice&&<Link to="/season-planning?season=2027&view=strategy">{p('Compare improvements','השוואת שיפורים')}</Link>}</section>
}
function Editor({d,edit,saved,people,milestones,decisions,states,labels,practice,busy,cancel,submit}:Omit<Base,'lead'>&{d:Data;edit:Requirement;saved:Saved;states:string[];labels:string[];practice?:boolean;busy:boolean;cancel:()=>void;submit:(g:Goal,c:Record<string,unknown>,why:string)=>Promise<void>}){
 const {pick:p}=useLocalization()
 const [observe,record]=useState(false)
 const [g,set]=useState<Goal>(edit.goal||emptyGoal),[search,filter]=useState('')
 const patch=(next:Partial<Goal>)=>set(old=>({...old,...next}))
 const choice=(label:string,key:'prototype'|'decision'|'scope'|'milestone'|'outcome',list:Option[])=><label>{label}<select value={g[key]} onChange={e=>patch({[key]:e.target.value})}>
 {key!=='outcome'&&<option value="">—</option>}{list.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
 const apply=(model:string,metric:Goal['metric'])=>{
 const a=saved.find(x=>x.x.id===model)?.a
 const n=metric==='custom'?0:a?.[metric]||0
 patch({model,metric,unit:metric==='custom'?'':metric==='cycle'?'s':metric==='success'?'%':practice?'FUEL':a?.action||'',lower:metric==='cycle',target:n,min:n,stretch:n})
 }
 const broken=(id:string,list:Option[])=>!!id&&!list.some(x=>x.id===id)
 const ok=validGoal(g)&&saved.some(x=>x.x.id===g.model)&&!broken(g.prototype,d.prototypes)&&!broken(g.milestone,milestones)&&!broken(g.scope,d.scopes)&&!broken(g.decision,decisions)&&!g.tasks.some(id=>broken(id,d.tasks))&&(g.outcome!=='adopt'||(g.decision&&g.scope&&g.tasks.length>0))
 return <form onSubmit={e=>{
 e.preventDefault()
 const f=new FormData(e.currentTarget)
 if(!ok||busy)return
 const evidence=f.get('reading')?{stage:f.get('stage'),config:f.get('config'),n:Number(f.get('samples')),value:Number(f.get('reading')),conditions:f.get('conditions'),unit:g.unit,date:f.get('date')}:null
 const allocation=d.scopes.find(x=>x.id===g.scope)?.title||String(f.get('allocation')||'').trim()
 const acceptance=String(f.get('test')).trim()
 void submit({...g,basis:d.basis},{seasonEvidence:evidence,unit:g.unit,owner_id:f.get('owner'),allocation,acceptance,description:edit.content.description,critical:f.has('critical'),method:edit.content.method||'test'},String(f.get('reason')).trim())
 }}>
 <fieldset disabled={busy}>
 <legend>{p('1 · Choose strategy and test','1 · בחירת אסטרטגיה ובדיקה')}</legend>
 <div className="sf-grid">
 <label>{p('Saved plan','חלופה שמורה')}<select required value={g.model} onChange={e=>apply(e.target.value,g.metric)}><option value="">—</option>{saved.map(({a,x})=><option key={x.id} value={x.id}>{a.name} · {a.ref} · {x.version}</option>)}</select></label>
 <label>{p('Measure','מדד')}<select value={g.metric} onChange={e=>apply(g.model,e.target.value as Goal['metric'])}><option value="cycle">{p('Cycle seconds','זמן מחזור בשניות')}</option><option value="success">{p('Accuracy %','דיוק באחוזים')}</option><option value="units">{practice?'FUEL':saved.find(x=>x.x.id===g.model)?.a.action||p('Scoring action','פעולת ניקוד')}</option><option value="custom">{p('Other','אחר')}</option></select></label>
 {(g.metric==='custom'||g.metric==='units')&&<label>{p('Unit','יחידה')}<input required maxLength={60} value={g.unit} onChange={e=>patch({unit:e.target.value})}/></label>}
 {g.metric==='custom'&&<label><input type="checkbox" checked={g.lower} onChange={e=>patch({lower:e.target.checked})}/>{p('Lower is better','עדיף ערך נמוך')}</label>}
 {(['min','target','stretch'] as const).map((k,i)=><label key={k}>{[p('Minimum acceptable','סף קבלה'),p('Target','יעד'),p('Stretch','מצטיין')][i]}<input required type="number" step={g.metric==='units'?1:'any'} min={g.metric==='units'?1:0} value={Number.isFinite(g[k])?g[k]:''} onChange={e=>patch({[k]:e.target.valueAsNumber})}/></label>)}
 <label>{p('Owner','אחריות')}<select required name="owner" defaultValue={String(edit.content.owner_id||'')}><option value="">—</option>{people.map(x=><option key={x.id} value={x.id}>{x.display_name}</option>)}</select></label>
 </div>
 <p>{String(edit.content.description)}</p>
 <label>{p('Acceptance test and conditions','בדיקת קבלה ותנאים')}<input name="test" defaultValue={String(edit.content.acceptance||'')} required minLength={3} maxLength={450}/></label>
 <label><input type="checkbox" name="critical" defaultChecked={!!edit.content.critical}/>{p('Critical','דרישת חובה')}</label>
 </fieldset>
 <fieldset disabled={busy}><legend>{p('2 · Link existing work','2 · קישור לעבודה קיימת')}</legend>
 <div className="sf-grid">{choice(p('Prototype','אב טיפוס'),'prototype',d.prototypes)}{choice(p('Next step','המשך'), 'outcome',labels.map((id,i)=>({id,title:states[i]})))}
 {choice(p('Decision','החלטה'),'decision',decisions)}{choice(p('Subsystem','תת־מערכת'),'scope',d.scopes)}
 {!g.scope&&<label>{p('Area','תחום')}<input name="allocation" defaultValue={String(edit.content.allocation||'')} minLength={2} required maxLength={100}/></label>}
 {choice(p('Milestone','אבן דרך'),'milestone',milestones)}</div>
 <input type="search" aria-label={p('Filter tasks','סינון משימות')} placeholder={p('Find task','חיפוש משימה')} value={search} onChange={e=>filter(e.target.value)}/>
 <div className="sf-tasks">{[...d.tasks,...g.tasks.filter(id=>broken(id,d.tasks)).map(id=>({id,title:p('Remove unavailable link','הסרת קישור שאינו זמין')}))].filter(x=>x.title.toLowerCase().includes(search.toLowerCase())).map(x=><label key={x.id}><input type="checkbox" checked={g.tasks.includes(x.id)} onChange={e=>patch({tasks:e.target.checked?[...g.tasks,x.id]:g.tasks.filter(id=>id!==x.id)})}/>{x.title}</label>)}</div>
 <label><input type="checkbox" checked={observe} onChange={e=>record(e.target.checked)}/>{p('Include measured evidence for this change','צירוף מדידה לנימוק השינוי')}</label>
 {observe&&<div className="sf-grid">
 <label>{p('Source','מקור')}<select name="stage">{[p('Prototype','אב טיפוס'),p('Robot','רובוט'),p('Practice','אימון'),p('Competition','תחרות')].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>{p('Robot revision','גרסת רובוט')}<input required name="config" maxLength={80}/></label>
 <label>{p('Test date','תאריך בדיקה')}<input name="date" required type="date"/></label>
 <label>{p('Trials','ניסיונות')}<input name="samples" required type="number" min="1" max="99999"/></label>
 <label>{p('Measured','מדידה')} · {g.unit}<input name="reading" required type="number" step="any" min={g.metric==='cycle'?0.1:0} max={g.metric==='success'?100:999999}/></label>
 <label>{p('Conditions and source','תנאים ומקור')}<input required name="conditions" minLength={3} maxLength={220}/></label></div>}
 <label>{p('Reason for change','נימוק לשינוי')}<input name="reason" required minLength={3} maxLength={220}/></label>
 {!ok&&<p>{p('Check plan, ordered thresholds and links. Development requires a decision, subsystem and task.','בדקו חלופה, סדר ספים וקישורים. מעבר לפיתוח דורש החלטה, תת־מערכת ומשימה.')}</p>}
 <p>{p('Selected tasks','משימות שנבחרו')} · {g.tasks.length} · {labels.includes(g.outcome)&&states[labels.indexOf(g.outcome)]}</p>
 <p>{practice?p('Shared rehearsal only','בחזרה המשותפת בלבד'):p('New requirement revision. Check related approvals again. No release or task creation.','תישמר גרסה חדשה לדרישה. בדקו מחדש אישורים קשורים. אין שחרור לייצור או יצירת משימות.')}</p>
 <button disabled={!ok}>{p('Save target revision','שמירת גרסת יעד')}</button> <button type="button" onClick={cancel}>{p('Cancel','ביטול')}</button>
 </fieldset></form>
}
