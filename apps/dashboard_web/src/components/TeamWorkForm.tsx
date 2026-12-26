import {useState} from 'react'
import {useLocalization} from '../lib/localization'
import {supabase} from '../supabase'
import {israelTimeToUtc,israelLocalTime} from '../lib/attendanceTime'
import {teamKeys,teamLabel,responsible,type Routed,type TeamProject} from '../lib/teamWork'
import {CollaboratorPicker} from './TaskCollaborators'

export type TeamPerson={id:string;display_name:string;teams?:string[]}
type Props={project:TeamProject;people:TeamPerson[];boss:boolean;allowed:string[];task?:Routed;source?:boolean;seed?:{title:string;description:string};close:()=>void;saved:(id:string)=>void}
export default function TeamWorkForm({project,people,boss,allowed,task,source,seed,close,saved}:Props){
 const {pick:p}=useLocalization()
 // A refresh must never replace the version the user started editing.
 const [original]=useState(task),[key]=useState(()=>crypto.randomUUID())
 const routeOnly=!!original&&(source||!original.task_routing?.manual)
 const [team,choose]=useState(original?responsible(original,project)||'':allowed.length===1?allowed[0]:'')
 const [partners,share]=useState(original?.task_routing?.partners||[])
 const [owner,assign]=useState(original?.assignee_id||'')
 const previous=(original?.project_task_collaborators||[]).map(c=>c.member_id)
 const [members,add]=useState(previous)
 const [error,tell]=useState(''),[busy,wait]=useState(false)
 const eligible=people.filter(m=>boss||m.teams?.includes(team))
 const shown=people.filter(m=>eligible.includes(m)||previous.includes(m.id))
 const priorDue=original?.due_at?israelLocalTime(original.due_at):''
 return <form className="tw-form" onSubmit={async e=>{
 e.preventDefault();if(busy)return
 const f=new FormData(e.currentTarget)
 const local=String(f.get('due')||'')
 let due=null
 try{due=local?(priorDue===local?original?.due_at:israelTimeToUtc(local)):null}catch{tell(p('Choose a valid Israel time outside the clock change.','בחרו שעה תקינה בשעון ישראל מחוץ למעבר השעון.'));return}
 wait(true);tell('')
 try{
 const {data,error}=await supabase.rpc('save_team_work',{payload:{
 key,project:project.id,task:original?.id,revision:original?.task_routing?.revision||0,updated:original?.updated_at,
 previous,team,partners,owner:owner||null,members:members.filter(x=>x!==owner),due,hours:f.get('hours')||null,
 title:f.get('title'),description:f.get('description'),mode:routeOnly?'route':'edit'}})
 if(error)throw error
 saved(data)
 }catch(err){
 const msg=(err as Error)?.message||''
 tell(/Stale|Request changed/.test(msg)?p('This work changed. Reopen it to review the latest assignment.','המשימה השתנתה. סגרו ופתחו מחדש לבדיקת העדכון.'): /source workflow/.test(msg)?p('Edit this assignment in its source workflow.','יש לערוך את השיבוץ במסך המקור.'):p('Save unconfirmed. Check the owner and access. Retry unchanged if disconnected.','השמירה לא אושרה. בדקו את האחראי וההרשאות. במקרה ניתוק אפשר לנסות שוב ללא שינוי.'))
 }finally{wait(false)}
 }}>
 <h3>{routeOnly?p('Team and estimate','שיוך צוות והערכת מאמץ'):original?p('Edit assignment','עריכת שיבוץ'):p('New task','משימה חדשה')}</h3>
 {routeOnly&&<small>{p('Only team labels and effort change here. Keep assignments and deadlines in their original workflow.','כאן משנים רק צוותים ומאמץ. שיבוץ ומועד נשארים בתהליך המקורי.')}</small>}
 <fieldset disabled={busy}>
 {!routeOnly&&<label>{p('Task','משימה')}<input required name="title" defaultValue={original?.title||seed?.title} maxLength={500}/></label>}
 <div className="pf-fields"><label>{p('Accountable team','צוות אחראי')}<select required value={team} onChange={e=>{const next=e.target.value;choose(next);share(partners.filter(k=>k!==next));if(!boss)assign('')}}>
 <option value="">—</option>{allowed.map(k=><option key={k} value={k}>{teamLabel(k,p)}</option>)}</select></label>
 {!routeOnly&&<><label>{p('Owner','אחראי לביצוע')}<select required value={owner} onChange={e=>assign(e.target.value)}><option value="">—</option>{eligible.map(m=><option key={m.id} value={m.id}>{m.display_name}</option>)}</select></label>
 <label>{p('Due · Israel time','יעד · שעון ישראל')}<input type="datetime-local" name="due" defaultValue={priorDue}/></label></>}
 </div>
 {!routeOnly&&<label>{p('Expected result and acceptance criteria','מה לבצע ואיך נבדוק הצלחה')}<textarea name="description" maxLength={10000} defaultValue={original?.description||seed?.description}/></label>}
 <details open={!!routeOnly}><summary>{p('Partners and effort','שותפים והערכת מאמץ')}</summary>
 <label>{p('Estimated hours (optional)','שעות משוערות (רשות)')}<input type="number" name="hours" min=".01" max="1000" step=".01" defaultValue={original?.task_routing?.hours??''}/></label>
 <div className="pf-actions">{teamKeys(project).filter(k=>k!==team).map(k=><label className="pf-check" key={k}><input type="checkbox" checked={partners.includes(k)} onChange={e=>share(e.target.checked?[...partners,k]:partners.filter(t=>t!==k))}/>{teamLabel(k,p)}</label>)}</div>
 {!routeOnly&&<><small>{p('Team labels do not assign people. Select individual contributors below.','סימון צוות לא משבץ אנשים. בחרו משתתפים אישית למטה.')}</small><CollaboratorPicker people={shown} selected={members} ownerId={owner} onChange={add}/></>}
 </details>
 {error&&<p role="alert">{error}</p>}
 <div className="pf-actions"><button type="submit">{p('Save','שמירה')}</button><button type="button" onClick={close}>{p('Cancel','ביטול')}</button></div>
 </fieldset></form>
}
