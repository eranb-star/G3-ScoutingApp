import {Link} from 'react-router-dom'
import {useLocalization} from '../lib/localization'
import {responsible,summary,teamLabel,type Routed,type TeamProject} from '../lib/teamWork'
import type {TaskDependency} from './TaskDependencies'
import type {TeamPerson} from './TeamWorkForm'
import './teamWork.css'

export default function TeamSummary({systems,project,people,keys,own,current,dependencies,filterWork,pending,tasks,count,manage}:{
 systems?:{id:string;name:string}[];project:TeamProject;people:TeamPerson[];keys:string[];own:string[];current:string;dependencies:TaskDependency[]
 filterWork:(value:string)=>void;pending:(id:string)=>boolean;tasks:Routed[];count:number;manage:boolean
}){
 const {pick:p}=useLocalization()
 const options=[['all',p('All tasks','כל המשימות')],['mine',p('Mine','שלי')],...(own.length?[['team',p('My teams','הצוותים שלי')]]:[]),['shared',p('Shared','משותפות')],['waiting',p('Waiting on others','מחכים לאחרים')],['blocking',p('Others need us','מחכים לנו')],['blocked',p('Blocked','חסומות')],['late',p('Overdue','באיחור')],['review',p('Awaiting review','ממתינות לאישור')],['missing',p('Check assignment','לבדיקת שיוך')]]
 const open=tasks.filter(t=>t.status!=='done')
 const owners=people.filter(x=>tasks.some(t=>t.assignee_id===x.id))
 return <section className="tw-summary">
 <div className="pf-actions"><strong>{p('Tasks','משימות')} · {count}/{tasks.length}</strong>
 <select aria-label={p('Show tasks','הצגת משימות')} value={current} onChange={e=>filterWork(e.target.value)}>
 {options.map(([k,l])=><option key={k} value={k}>{l}</option>)}
 <optgroup label={p('Accountable team','צוות אחראי')}>{keys.map(k=><option key={k} value={k}>{teamLabel(k,p)}</option>)}</optgroup>
 {!!systems?.length&&<optgroup label={p('Subsystem','מערכת ברובוט')}>{systems.map(x=><option key={x.id} value={'system:'+x.id}>{x.name}</option>)}</optgroup>}
 <optgroup label={p('Owner','אחראי')}>{owners.map(x=><option key={x.id} value={'person:'+x.id}>{x.display_name}</option>)}</optgroup>
 </select>
 {current!=='all'&&<button onClick={()=>filterWork('all')}>{p('Show all','הצגת הכול')}</button>}
 </div>
 {manage&&<details><summary>{p('Team progress and workload','התקדמות ועומס לפי צוות')} · {open.length} {p('open','פתוחות')}</summary>
 <p>{p('Each task counts once for its accountable team. Partner work is listed separately. Hours cover estimated open tasks only.','כל משימה נספרת בצוות האחראי בלבד. משימות בשותפות מוצגות בנפרד. השעות כוללות רק משימות פתוחות עם הערכה.')}</p>
 <div className="tw-grid">{keys.map(k=>{
 const s=summary(tasks,project,k)
 return <button key={k} onClick={()=>filterWork(k)}><b>{teamLabel(k,p)}</b>
 <span>{s.done}/{s.total} {p('done','הושלמו')} · {s.partners} {p('as partner','בשותפות')}</span>
 {s.estimated>0&&<span>{+s.hours.toFixed(2)} {p('hours','שעות')} · {s.estimated}/{s.total-s.done} {p('estimated','עם הערכה')}</span>}
 </button>
 })}</div>
 <div className="pf-actions">{owners.map(o=>{const list=open.filter(t=>t.assignee_id===o.id);return list.length?<button key={o.id} onClick={()=>filterWork('person:'+o.id)}>{o.display_name} · {list.length}</button>:null})}</div>
 <div className="pf-actions">{options.slice(options.findIndex(x=>x[0]==='waiting')).map(([k,l])=>{
 const n=open.filter(t=>k==='waiting'?dependencies.some(d=>d.waiting&&d.task_id===t.id):k==='blocking'?dependencies.some(d=>d.waiting&&d.prerequisite_id===t.id):k==='blocked'?t.status==='blocked':k==='late'?t.due_at&&Date.parse(t.due_at)<Date.now():k==='review'?pending(t.id):!t.assignee_id||!responsible(t,project)).length
 return n>0?<button key={k} onClick={()=>filterWork(k)}>{l} · {n}</button>:null
 })}</div>
 {(project.project_kind==='robot'||project.project_kind==='prototype')&&<Link to={'/robot-build?project='+project.id+'&view=overview'}>{p('Subsystem scope, evidence and readiness →','מערכות, ראיות ומוכנות הנדסית ←')}</Link>}
 </details>}
 {!count&&tasks.length>0&&<p>{p('No tasks in this filter.','אין משימות בסינון הזה.')}</p>}
 </section>
}
