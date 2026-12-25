import {useEffect,useRef,useState} from 'react'
import {useLocalization} from '../lib/localization'
import {supabase} from '../supabase'
import {prompts} from '../lib/sessionGuide'
import {balanced} from '../lib/strategyModel'
import './kickoffGroups.css'

type Person={id:string;display_name:string}
type Group={id:string;title:string;goal:string;owner:string;members:string[];date:string;time:string;project:string}
type Props={scope:string;people:Person[];projects?:{id:string;name:string}[];ready:boolean
 existing:{id:string;title:string;members:string[]}[];publish:(g:Group,goal:string)=>Promise<boolean>}
const ids=(g:Group)=>[g.owner,...g.members].filter(Boolean)
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Jerusalem'})
function read(key:string):Group[]{
 try{const a=JSON.parse(sessionStorage.getItem(key)||'[]')
 return Array.isArray(a)?a.filter(x=>x&&Array.isArray(x.members)&&['id','owner','title','goal','date','time','project'].every(k=>typeof x[k]==='string')):[]}
 catch{return []}
}
export default function KickoffGroups({scope,people,projects,ready,existing,publish}:Props){
 const {pick:p}=useLocalization(),practice=!projects
 const topics=prompts(p,practice),key='g3.group-plan.1:'+scope
 const [drafts,set]=useState(()=>read(key)),[editing,edit]=useState(''),[query,search]=useState('')
 const [roles,map]=useState<Record<string,string>>({}),[include,mentors]=useState(false)
 const [busy,wait]=useState(false),[message,tell]=useState(''),[lost,warn]=useState(false)
 const lock=useRef(false)
 useEffect(()=>{
  let current=true
  void supabase.from('team_members').select('id,role').eq('active',true).then(({data})=>{
   if(current&&data)map(Object.fromEntries(data.map(x=>[x.id,x.role])))
  })
  return()=>{current=false}
 },[])
 const groups=drafts.filter(g=>!existing.some(x=>x.id===g.id&&x.members.length))
 const assigned=existing.filter(x=>x.members.length)
 const all=[...assigned,...groups.map(g=>({...g,members:ids(g)}))]
 const name=(id:string)=>people.find(x=>x.id===id)?.display_name||'—'
 const has=(id:string)=>all.filter(g=>g.members.includes(id))
 const roster=people.filter(x=>!/(^|[\s_-])qa([\s_-]|$)/i.test(x.display_name))
 const adult=(x:Person)=>['admin','mentor','limited_mentor'].includes(roles[x.id])
 const students=roster.filter(x=>roles[x.id]&&!adult(x)),free=students.filter(x=>!has(x.id).length)
 const duplicate=roster.filter(x=>has(x.id).length>1)
 const valid=(g:Group)=>g.title.trim()&&g.goal.trim()&&g.date&&g.time&&g.owner&&ids(g).length<=50&&ids(g).every(i=>roster.some(x=>x.id===i))&&(!projects||projects.some(x=>x.id===g.project))
 function store(next:Group[]){
  set(next)
  try{if(next.length)sessionStorage.setItem(key,JSON.stringify(next));else sessionStorage.removeItem(key);warn(false)}catch{warn(true)}
 }
 function change(id:string,patch:Partial<Group>){store(groups.map(g=>g.id===id?{...g,...patch}:g))}
 function focus(id:string){edit(id);search('');tell('')}
 function add(){
  const g={id:crypto.randomUUID(),owner:'',members:[],date:groups[groups.length-1]?.date||today(),time:groups[groups.length-1]?.time||'',project:groups[groups.length-1]?.project||'',title:'',goal:''}
  store([...groups,g]);focus(g.id)
 }
 function suggest(){
  const parts=balanced(free.map(x=>x.id),groups.length)
  store(groups.map((g,i)=>({...g,members:[...g.members,...(parts[i]||[])]})))
  focus('')
 }
 async function send(){
  if(lock.current||!ready||!groups.length||!groups.every(valid))return
  if(!confirm((practice?p('Assign in rehearsal only','שיבוץ בחזרה בלבד'):p('Create real project tasks','יצירת משימות אמיתיות בפרויקטים'))+' · '+groups.length+'\n'+groups.map(g=>g.title+' · '+g.date+' '+g.time+' — '+ids(g).map(name).join(' / ')).join('\n')+(duplicate.length?'\n⚠ '+duplicate.map(x=>x.display_name).join(', '):'')))return
  lock.current=true;wait(true);tell('')
  let pending=groups
  try{
   for(const g of groups){
    const goal=g.goal.trim()+(practice&&g.time?'\n🕒 '+g.date+' '+g.time+' (Israel)':'')
    if(!await publish(g,goal))throw Error()
    pending=pending.slice(1);store(pending)
   }
   tell(practice?p('Assigned in rehearsal only.','השיבוצים נשמרו בחזרה בלבד.'):p('Project tasks assigned.','המשימות נוצרו ושובצו.'))
  }catch{tell(p('Stopped at group','השיבוץ נעצר בקבוצה')+' '+pending[0]?.title+' · '+p('Check the saved groups, access and connection before retrying.','בדקו את השיבוצים שנשמרו, ההרשאות והחיבור לפני ניסיון נוסף.'))}
  finally{lock.current=false;wait(false)}
 }
 return <article className="ko-panel kg">
 <h3>{p('Build analysis groups','בניית קבוצות ניתוח')}</h3>
 <p>{practice?p('Rehearsal only. No real tasks.','חזרה בלבד. לא ייווצרו משימות אמיתיות.'):p('Confirmation creates project tasks. Choose a deadline for each group in Israel time.','באישור ייווצרו משימות בפרויקט. בחרו שעת יעד לכל קבוצה לפי שעון ישראל.')}</p>
 <details><summary>{p('Assigned or planned','שובצו או בטיוטה')} · {students.length-free.length}/{students.length} · {p('Still available','ללא קבוצה')} ({free.length})</summary>
 <p>{free.map(x=>x.display_name).join(' · ')||'—'}</p></details>
 {roster.some(x=>!roles[x.id])&&<small>{p('Some roles are unavailable. Check names before assigning.','חלק מהתפקידים אינם זמינים. בדקו את השמות לפני שיבוץ.')}</small>}
 {duplicate.length>0&&<p role="alert">⚠ {p('Multiple groups','שיבוץ כפול')} · {duplicate.map(x=>x.display_name+' ('+has(x.id).map(g=>g.title).join(', ')+')').join(' · ')}</p>}
 <fieldset disabled={busy}>
 {groups.map((g,i)=>{
 const patch=(v:Partial<Group>)=>change(g.id,v)
 const known=existing.some(x=>x.id===g.id)
 const choices=roster.filter(x=>include||!adult(x)||ids(g).includes(x.id))
 return <section key={g.id}>
 <h4>{p('Group','קבוצה')} {i+1} · {g.title||p('New topic','נושא חדש')} · {p('Draft','טיוטה')}</h4>
 <p><strong>{p('Leader','מוביל')} · {name(g.owner)}</strong>　{p('Members','משתתפים')} · {g.members.map(name).join(' / ')||'—'}</p>
 {editing===g.id?<><div className="kg-grid">
 {known&&<small>{p('Topic saved. Check the project and people, then retry assignment.','הנושא נשמר. בדקו את הפרויקט והמשתתפים ונסו שוב לשבץ.')}</small>}
 <label>{p('Suggested topic','נושא מוצע')}<select disabled={known} value={topics.some(t=>t[0]===g.title)?g.title:''} onChange={e=>{const t=topics.find(t=>t[0]===e.target.value);patch({title:t?.[0]||'',goal:t?.[1]||''})}}>
 <option value="">{p('Custom topic','נושא משלי')}</option>{topics.map(t=><option key={t[0]}>{t[0]}</option>)}</select></label>
 <label>{p('Group name / task','שם הקבוצה או המשימה')}<input disabled={known} value={g.title} maxLength={100} onChange={e=>patch({title:e.target.value})}/></label>
 </div>
 <label>{p('What should the group investigate and present?','מה הקבוצה צריכה לבדוק ולהציג?')}<textarea disabled={known} rows={2} maxLength={900} value={g.goal} onChange={e=>patch({goal:e.target.value})}/></label>
 <div className="kg-grid">
 <label>{p('Leader','מוביל הקבוצה')}<select value={g.owner} onChange={e=>patch({owner:e.target.value,members:g.members.filter(m=>m!==e.target.value)})}>
 <option value="">{p('Choose a leader','בחירת מוביל')}</option>{choices.map(x=><option key={x.id} value={x.id}>{x.display_name}</option>)}</select></label>
 <label>{p('Find participants','חיפוש משתתפים')}<input type="search" value={query} onChange={e=>search(e.target.value)}/></label>
 </div>
 <label className="kg-check"><input type="checkbox" checked={include} onChange={e=>mentors(e.target.checked)}/>{p('Include mentors and admins','הצגת מנטורים ומנהלים')}</label>
 <div className="kg-people">{choices.filter(x=>x.id!==g.owner&&x.display_name.toLowerCase().includes(query.toLowerCase().trim())).map(x=><label className="kg-check" key={x.id}>
 <input type="checkbox" checked={g.members.includes(x.id)} onChange={e=>patch({members:e.target.checked?[...g.members,x.id]:g.members.filter(id=>id!==x.id)})}/>{x.display_name}{has(x.id).some(t=>t.id!==g.id)?' ⚠':''}</label>)}</div>
 <div className="kg-grid">
 {projects&&<label>{p('Project','פרויקט')}<select value={g.project} onChange={e=>patch({project:e.target.value})}><option value="">{p('Choose project','בחירת פרויקט')}</option>{projects.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
 <label>{p('Due date','תאריך יעד')}<input type="date" required value={g.date} onChange={e=>patch({date:e.target.value})}/></label>
 <label>{p('Due time (Israel)','שעת יעד (שעון ישראל)')}<input type="time" required value={g.time} onChange={e=>patch({time:e.target.value})}/></label>
 </div>
 {!valid(g)&&<small>{p('Choose a leader, task, goal, date and time. Select a project for 2027.','בחרו מוביל, משימה, מטרה, תאריך ושעה. ב־2027 בחרו גם פרויקט.')}</small>}
 <button disabled={!valid(g)} onClick={()=>focus('')}>{p('Save draft','שמירת טיוטה')}</button>
 </>:<><p>{g.goal} · {g.date} {g.time} {projects?.find(x=>x.id===g.project)?.name}</p><button onClick={()=>focus(g.id)}>{p('Edit','עריכה')}</button></>}
 <button onClick={()=>{if(confirm(p('Remove this draft only?','להסיר את הטיוטה הזאת בלבד?'))){store(groups.filter(x=>x!==g));focus('')}}}>{p('Remove draft','הסרת טיוטה')}</button>
 </section>
 })}
 <button disabled={!!editing} onClick={add}>＋ {p('Add group','הוספת קבוצה')}</button>
 {groups.length>0&&<><button disabled={!!editing||!free.length||roster.some(x=>!roles[x.id])} onClick={suggest}>{p('Distribute remaining students only','חלוקה אוטומטית של הנותרים בלבד')}</button>
 <p>{p('Drafts stay in this tab until confirmation. Existing groups are unchanged.','הטיוטות נשמרות בלשונית הזאת עד לאישור. שיבוצים קיימים יישארו ללא שינוי.')}</p>
 <button disabled={!ready||!!editing||!groups.every(valid)} onClick={send}>{practice?p('Confirm rehearsal assignments','אישור השיבוצים בחזרה בלבד'):p('Confirm and assign tasks','אישור השיבוצים והפצה לתלמידים')}</button></>}
 </fieldset>
 <strong role="status">{lost?p('Draft storage unavailable. Keep this page open.','שמירת הטיוטות אינה זמינה. השאירו את הדף פתוח.'):busy?p('Assigning…','משבץ…'):message}</strong>
 </article>
}
