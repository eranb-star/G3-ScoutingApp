import {useEffect,useRef,useState} from 'react'
import {supabase as db} from '../supabase'
import {useLocalization} from '../lib/localization'

export const liveScope='00000000-0000-0000-0000-000000002027'
type Group={id:string;title:string;members:string[];due:string|null;instant?:string|null;task?:string}
type Person={id:string;display_name:string}
type History={seq:number;item:string;actor:string;changed_at:string;previous:string[];current_members:string[];previous_due:string;current_due:string;transfer:string|null}
type Props={scope:string;people:Person[];groups:Group[];ready:boolean;refresh:()=>Promise<void>}
export function localDue(value:string|null){
 if(!value)return null
 const date=new Date(value)
 return date.toLocaleDateString('sv-SE',{timeZone:'Asia/Jerusalem'})+' '+date.toLocaleTimeString('en-GB',{timeZone:'Asia/Jerusalem',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
}
const snapshot=(x:Group,history:History[])=>({...x,version:history.find(h=>h.item===x.id)?.seq||0})
type Snapshot=ReturnType<typeof snapshot>
const signature=(x:Snapshot)=>JSON.stringify([x.id,x.task,x.version,x.members[0],x.members.slice(1).sort(),x.due,x.instant])
export default function PublishedGroups({scope,people,groups,ready,refresh}:Props){
 const {pick:p}=useLocalization()
 const [log,setLog]=useState<History[]>([]),[loaded,ok]=useState(false),[error,fail]=useState(false)
 const [source,select]=useState<Snapshot>(),[target,dest]=useState<Snapshot>()
 const [mode,choose]=useState(''),[move,transfer]=useState(''),[owner,lead]=useState(''),[members,set]=useState<string[]>([])
 const [date,day]=useState(''),[time,hour]=useState(''),[query,search]=useState('')
 const [busy,wait]=useState(false),[message,tell]=useState('')
 const lock=useRef(false),seq=useRef(0)
 const roster=groups.filter(g=>g.members.length)
 const fingerprint=JSON.stringify(roster)
 async function load(){
  const id=++seq.current
  try{
   const rows:History[]=[]
   for(let i=0;;i+=500){
    const r=await db.from('kickoff_group_changes').select('*').eq('scope',scope).order('seq',{ascending:false}).range(i,i+499)
    if(r.error)throw r.error
    rows.push(...r.data)
    if(r.data.length<500)break
   }
   if(id===seq.current){setLog(rows);ok(true);fail(false)}
  }catch{if(id===seq.current)fail(true)}
 }
 useEffect(()=>{if(roster.length)void load();return()=>{seq.current++}},[scope,fingerprint])
 const name=(id:string)=>people.find(x=>x.id===id)?.display_name||p('Former member','חבר לשעבר')
 const names=(ids:string[])=>ids.map(name).join(' · ')
 const choices=people.filter(x=>!/(^|[\s_-])qa([\s_-]|$)/i.test(x.display_name)||source?.members.includes(x.id))
 const updated=(x:Snapshot)=>!roster.some(g=>g.id===x.id&&signature(snapshot(g,log))===signature(x))
 const stale=!!source&&(updated(source)||!!target&&updated(target))
 function start(g:Group,m:string){
  select(snapshot(g,log));choose(m);dest(undefined);transfer('');search('');tell('')
  lead(g.members[0]);set(g.members.slice(1));day(g.due?.slice(0,10)||'');hour(g.due?.slice(11)||'')
 }
 const moving=mode==='move'
 const next=moving?[owner,...(source?.members||[]).filter(x=>x!==move&&x!==owner)]:[owner,...members.filter(x=>x!==owner)]
 const deadlineChanged=!!source&&!moving&&(date!==(source.due?.slice(0,10)||'')||time!==(source.due?.slice(11)||''))
 const allowed=source&&owner&&!stale&&ready&&loaded&&!busy&&!error&&next.length<=50&&(moving?
  !!move&&!!target&&target.members.length<50&&!target.members.includes(move)&&owner!==move:
  (!deadlineChanged||!!date&&!!time)&&(deadlineChanged||next[0]!==source.members[0]||next.length!==source.members.length||next.some(x=>!source.members.includes(x))))
 async function save(){
  if(!allowed||!source||lock.current)return
  const row=(g:Snapshot,ids:string[])=>({id:g.id,task:g.task,instant:g.instant,version:g.version,before:g.members,members:ids,due:g.due})
  const changes=[{...row(source,next),nextDue:deadlineChanged?date+' '+time:undefined}]
  if(moving&&target)changes.push({...row(target,[...target.members,move]),nextDue:undefined})
  lock.current=true;wait(true);tell('')
  try{
   const res=await db.rpc('edit_kickoff_group',{p_scope:scope,p_changes:changes,p_move:moving?move:null})
   if(res.error)throw res.error
   select(undefined);tell(p('Saved. The original assignments and reports are linked.','השינויים נשמרו במשימות המקוריות עם הדיווחים הקיימים.'))
  }catch{tell(p('Not confirmed. Check the current groups and permissions before retrying.','השינוי לא אושר. בדקו את השיבוצים העדכניים ואת ההרשאות לפני ניסיון נוסף.'))}
  finally{try{await Promise.all([refresh(),load()])}finally{lock.current=false;wait(false)}}
 }
 if(!roster.length)return null
 return <article className="ko-panel kg published">
 <h3>{p('Published groups','קבוצות שכבר שובצו')} · {roster.length}</h3>
 {error&&<button onClick={()=>void load()}>{p('Reload change history','טעינת היסטוריה מחדש')}</button>}
 {roster.map(g=>{
 const events=log.filter(h=>h.item===g.id)
 return <section key={g.id}><h4>{g.title}</h4>
 <p><b>{p('Leader','מוביל')} · {name(g.members[0])}</b>　{p('Members','משתתפים')} · {names(g.members.slice(1))||'—'}</p>
 <p>{p('Due (Israel)','יעד בשעון ישראל')} · <bdi>{g.due||'—'}</bdi></p>
 {source?.id===g.id?<fieldset disabled={busy}>
 {moving?<><div className="kg-grid">
 <label>{p('Who is moving?','את מי מעבירים?')}<select value={move} onChange={e=>{const id=e.target.value;transfer(id);dest(undefined);lead(id===source.members[0]?'':source.members[0])}}>
 <option value="">—</option>{source.members.map(id=><option value={id} key={id}>{name(id)}</option>)}</select></label>
 <label>{p('Destination','לקבוצה')}<select value={target?.id||''} disabled={!move} onChange={e=>{const t=roster.find(x=>x.id===e.target.value);dest(t?snapshot(t,log):undefined)}}>
 <option value="">—</option>{roster.filter(x=>x.id!==g.id).map(x=><option key={x.id} value={x.id} disabled={x.members.includes(move)}>{x.title} · {name(x.members[0])}{x.members.includes(move)?p(' (already assigned)',' (כבר בקבוצה)'):''}</option>)}</select></label>
 </div><p>{p('Previous reports stay with the original group and author.','הדיווחים הקודמים יישארו בקבוצה המקורית עם שם הכותב.')}</p></>:null}
 {(!moving||move===source.members[0])&&<label>{moving?p('Replacement leader','מוביל מחליף לקבוצת המקור'):p('Group leader','מוביל הקבוצה')}<select value={owner} onChange={e=>{const id=e.target.value;lead(id);if(!moving)set([...new Set([...members,source.members[0]])].filter(x=>x!==id))}}>
 <option disabled value="">{p('Choose leader','בחירת מוביל')}</option>{choices.filter(x=>x.id!==move).map(x=><option key={x.id} value={x.id}>{x.display_name}</option>)}</select></label>}
 {!moving&&<>
 {source.members[0]!==owner&&<label className="kg-check"><input type="checkbox" checked={members.includes(source.members[0])} onChange={e=>set(e.target.checked?[...members,source.members[0]]:members.filter(x=>x!==source.members[0]))}/>{p('Keep previous leader as participant','השארת המוביל הקודם כמשתתף')} · {name(source.members[0])}</label>}
 <label>{p('Find participants','חיפוש משתתפים')}<input type="search" value={query} onChange={e=>search(e.target.value)}/></label>
 <div className="kg-people">{choices.filter(x=>x.id!==owner&&x.id!==source.members[0]&&x.display_name.toLowerCase().includes(query.trim().toLowerCase())).map(x=><label key={x.id} className="kg-check"><input type="checkbox" checked={members.includes(x.id)} onChange={e=>set(e.target.checked?[...members,x.id]:members.filter(id=>id!==x.id))}/>{x.display_name}</label>)}</div>
 <div className="kg-grid"><label>{p('Due date','תאריך יעד')}<input type="date" value={date} onChange={e=>day(e.target.value)}/></label>
 <label>{p('Due time (Israel)','שעת יעד (שעון ישראל)')}<input type="time" value={time} onChange={e=>hour(e.target.value)}/></label></div></>}
 {owner&&<p>{p('After saving','לאחר השמירה')} · {names(next)}{target&&<> → {target.title} · {name(move)}</>}</p>}
 {next.some(id=>roster.some(x=>x.id!==g.id&&x.members.includes(id)))&&<p role="alert">{p('Some people also belong to another group.','יש משתתפים המשובצים גם בקבוצה אחרת.')}</p>}
 {stale?<><p role="alert">{p('Another edit was saved. Reopen the current version.','השיבוץ השתנה. פתחו את הגרסה העדכנית לפני עריכה.')}</p>
 <button onClick={()=>start(g,mode)}>{p('Load current version','פתיחת הגרסה העדכנית')}</button></>:<button disabled={!allowed} onClick={save}>{moving?p('Confirm transfer','אישור העברה'):p('Save changes','שמירת שינויים')}</button>}
 <button onClick={()=>{select(undefined);tell('')}}>{p('Cancel','ביטול')}</button>
 </fieldset>:<>
 <button disabled={!loaded||error||!!source||busy} onClick={()=>start(g,'edit')}>{p('Edit group and deadline','עריכת קבוצה ומועד')}</button>
 {roster.length>1&&<button disabled={!loaded||error||!!source||busy} onClick={()=>start(g,'move')}>{p('Move student','העברת תלמיד')}</button>}</>}
 {!!events.length&&<details><summary>{p('Change history','היסטוריית שינויים')} · {events.length}</summary>
 {events.map(h=><p key={h.seq}><b>{name(h.actor)} · {localDue(h.changed_at)}</b><br/>{names(h.previous)} · {h.previous_due} → {names(h.current_members)} · {h.current_due}</p>)}</details>}
 </section>
 })}
 <strong role="status">{message}</strong></article>
}
