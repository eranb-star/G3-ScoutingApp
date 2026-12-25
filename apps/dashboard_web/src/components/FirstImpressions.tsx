import {useEffect,useRef,useState,type ReactNode} from 'react'
import {useLocalization} from '../lib/localization'
import {firstTarget,readAnswers,type Impressions,type RecordLine} from '../lib/sessionGuide'

const blank=():Impressions=>['','','']
const prefix='G3:first:1:'
function load(key:string){
 try{return localStorage.getItem(key)||''}catch{return ''}
}
export function FirstForm({storage,solo,send}:{storage:string;solo:boolean;send:(values:Impressions)=>Promise<boolean>}){
 const {pick:p}=useLocalization()
 const last=useRef(load(storage))
 const [values,change]=useState<Impressions>(()=>readDraft(last.current))
 function readDraft(raw:string):Impressions{
  return (raw.startsWith(prefix)&&readAnswers(raw.slice(prefix.length)))||[raw,'','']
 }
 const [status,set]=useState(''),[busy,wait]=useState(false)
 const active=useRef(false)
 const questions=[
  p('What do you think will win matches?','מה לדעתך ינצח את המשחק?'),
  p('What is the biggest engineering challenge?','מה יהיה האתגר ההנדסי המרכזי?'),
  p('What questions do you still have?','אילו שאלות עדיין פתוחות אצלך?')]
 const hints=[p('A scoring opportunity or tactical advantage','פעולה שמביאה נקודות או יתרון במשחק'),p('A mechanism, movement or software challenge','מנגנון, תנועה או אתגר בתוכנה'),p('A rule or idea to discuss with the mentors','חוק או רעיון שתרצו לברר עם המנחים')]
 useEffect(()=>{
  function check(e:StorageEvent){if(e.key===storage&&(e.newValue||'')!==last.current)set('conflict')}
  window.addEventListener('storage',check)
  return()=>window.removeEventListener('storage',check)
 },[storage])
 function update(a:Impressions,next=''){
  change(a)
  try{
   if(load(storage)!==last.current){set('conflict');return}
   const raw=a.some(Boolean)?prefix+JSON.stringify(a):''
   if(raw)localStorage.setItem(storage,raw)
   else localStorage.removeItem(storage)
   last.current=raw
   set(next)
  }catch{set('error')}
 }
 const trimmed=values.map(s=>s.trim()) as Impressions
 const oversized=JSON.stringify(JSON.stringify(trimmed)).length>3150
 const messages:Record<string,string>={
  conflict:p('Draft changed in another tab. Copy this text before reloading.','הטיוטה השתנתה בחלון אחר. העתיקו את התוכן לפני רענון.'),
  error:p('Local saving unavailable. Copy before leaving.','לא ניתן לשמור במכשיר. העתיקו לפני יציאה.'),
  failed:p('Could not submit. Your text is still here.','השליחה לא הצליחה. התשובות נשארו כאן.'),
  sent:solo?p('Added to your private practice only.','נוסף לתרגול האישי בלבד.'):p('Submitted. Check sync status above.','התשובות הועברו לשליחה. מצב הסנכרון מופיע למעלה.')}
 return <form className="first-form" onSubmit={async e=>{
  e.preventDefault()
  if(active.current||!trimmed.some(Boolean)||oversized||status==='conflict')return
  active.current=true;wait(true)
  try{if(await send(trimmed))update(blank(),'sent');else set('failed')}
  catch{set('failed')}finally{active.current=false;wait(false)}
 }}>
 <p>{solo?p('Practice privately. Nothing will be sent.','זהו תרגול אישי. דבר לא יישלח.'):p('Answer at least one question. Your team can see submitted answers.','אפשר לענות גם על שאלה אחת. לאחר השליחה התשובות גלויות לקבוצה.')}</p>
 <div className="first-fields">{questions.map((q,i)=><label key={i}><span>{i+1}. {q}</span>
 <textarea rows={4} dir="auto" disabled={busy} value={values[i]} maxLength={1350} placeholder={hints[i]} onChange={e=>{const a:Impressions=[...values];a[i]=e.target.value;update(a)}}/></label>)}</div>
 <small role="status">{oversized?p('Shorten the answers before submitting.','קצרו מעט את התשובות לפני השליחה.'):messages[status]||(values.some(Boolean)?p('Draft saved on this device.','הטיוטה נשמרה במכשיר הזה.'):null)}</small>
 <button type="submit" disabled={busy||!trimmed.some(Boolean)||oversized||status==='conflict'}>{busy?p('Submitting…','בשליחה…'):solo?p('Add to private practice','הוספה לתרגול האישי'):p('Send my insights and questions','שליחת התובנות והשאלות שלי')}</button>
 </form>
}

export function FirstBoard({rows,lead,me,name,closed,review,version}:{rows:RecordLine[];lead:boolean;me:string;name:(id:string)=>string;closed:(id:string)=>boolean;review:(id:string)=>ReactNode;version:string}){
 const {pick:p}=useLocalization()
 const [filter,select]=useState(-1),[query,search]=useState('')
 const titles=[p('Winning ideas','מה ינצח'),p('Engineering challenges','אתגרים הנדסיים'),p('Questions','שאלות')]
 const items=rows.filter(x=>(lead||x.actor===me)&&(!x.target||x.target===firstTarget)&&['idea','help'].includes(x.kind))
 const open=items.filter(x=>x.kind==='help'&&!closed(x.id)).length
 const visible=items.filter(x=>{
  if(filter===3&&!(x.kind==='help'&&!closed(x.id)))return false
  if(filter>=0&&filter<3&&!x.answers?.[filter]&&!(filter===2&&x.kind==='help'))return false
  return (name(x.actor)+' '+x.value).toLowerCase().includes(query.trim().toLowerCase())
 })
 return <article className="ko-panel first-board">
 <h3>{lead?p('Team responses','תשובות הקבוצה'):p('My responses','התשובות שלי')}</h3>
 {lead&&<p>{p('Participants','משתתפים')} · {new Set(items.map(x=>x.actor)).size}　{p('Open questions','שאלות פתוחות')} · {open}</p>}
 {lead&&items.length>0&&<div className="night-grid">
 <label>{p('Show','הצגה')}<select value={filter} onChange={e=>select(+e.target.value)}>{[p('All responses','כל התשובות'),...titles,p('Open questions only','שאלות פתוחות בלבד')].map((title,i)=><option key={i} value={i-1}>{title}</option>)}</select></label>
 <label>{p('Search by name or text','חיפוש לפי שם או תוכן')}<input type="search" value={query} onChange={e=>search(e.target.value)}/></label></div>}
 {!visible.length&&<p>{items.length?p('No matching responses.','אין תשובות תואמות.'):p('Submitted answers will appear here after sync.','התשובות יופיעו כאן אחרי הסנכרון.')}</p>}
 {visible.map(x=><section key={x.id}>
 <strong>{name(x.actor)}</strong> {x.version!==version&&<small>{p('Earlier revision','גרסה קודמת')} · {x.version}</small>}
 {x.kind==='help'&&<b>{closed(x.id)?p('Resolved','נפתרה'):p('Open question','שאלה פתוחה')}</b>}
 {x.answers?<div className="first-fields">{x.answers.map((v,i)=>v&&(filter===-1||i===Math.min(2,filter))?<div key={i}><small>{titles[i]}</small><p dir="auto">{v}</p></div>:null)}</div>:<p dir="auto">{x.value}</p>}
 {review(x.id)}
 </section>)}</article>
}
