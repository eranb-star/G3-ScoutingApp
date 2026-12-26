import {FlowBoard} from './SeasonFlow'
import {israelTimeToUtc} from '../lib/attendanceTime'
function practiceDue(day:string|null,body:string){
 if(!day)return null
 const time=body.match(/🕒 [0-9-]+ ([0-9]{2}:[0-9]{2}) \(Israel\)$/)?.[1]
 try{
  const instant=israelTimeToUtc(day+'T'+(time||'23:59'))
  return time?instant:new Date(Date.parse(instant)+59000).toISOString()
 }catch{return null}
}
import {evidence} from '../lib/seasonProject'
import {drillGoals,rehearsalTag} from '../lib/seasonFlow'
import PublishedGroups from './PublishedGroups'
import KickoffGroups from './KickoffGroups'
import SessionGuide from './SessionGuide'
import {decode,prompts,marker} from '../lib/sessionGuide'
import {useState,useEffect,useRef} from 'react'
import {Link} from 'react-router-dom'
import {supabase as db} from '../supabase'
import {useLocalization} from '../lib/localization'
import {useMemberAuth} from '../lib/memberAuth'
import {canDecide} from '../lib/kickoff'
import {download,weighted,estimate} from '../lib/kickoffNight'
import {initialRun,experiments,drillGame,drillScore,levels} from '../lib/rebuiltDrill'
import NightDeck from './NightDeck'
import './night.css'
import './drill.css'
type Row={seq:number;kind:string;token:string;body:string;parent:string|null;assignees:string[];deadline:string|null;actor:string}
type Person={id:string;display_name:string}
const uid=()=>crypto.randomUUID()
function route(x:Row){
 try{const a=JSON.parse(x.body);if(typeof a.name==='string'&&a.version===0&&Array.isArray(a.points)&&a.points.length<=60&&a.points.every((p:unknown)=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<=20)))return [{...x,topic:'route',revision:1,item:x.token,payload:a}]}catch{return []}
 return []
}
export default function RebuiltDrill(){
 const {pick:p}=useLocalization(),{profile}=useMemberAuth(),lead=canDecide(profile?.role),admin=profile?.role==='admin'
 const [room,setRoom]=useState<{run:string;rows:Row[]}>(),[people,setPeople]=useState<Person[]>([]),[err,error]=useState(false),[busy,writing]=useState(false),[msg,tell]=useState(''),[stale,warn]=useState(false)
 const lock=useRef(false),seq=useRef(0),retry=useRef({key:'',token:''})
 const [step,go]=useState(0),[game]=useState(drillGame)
 const [trialGoal,setGoal]=useState('')
 const [source,from]=useState(''),[linkedTitle,fill]=useState(''),[category,choose]=useState(0)
 const [stage,select]=useState(0),[nums,calc]=useState([0,0,0,0,0,0,0,0]),[weights,weigh]=useState([4,3,2,1]),[ratings,rate]=useState([5,5,5,5]),[cycle,time]=useState([25,8,70,5])
 const tabs=[p('Guided rehearsal','חזרה מודרכת'),p('Analysis','ניתוח וחלוקה'),p('Strategy','אסטרטגיה'),p('Prototypes','אבות טיפוס'),p('My tasks','המשימות שלי'),p('Decisions & recap','החלטות וסיכום')]

 async function refresh(){
 const current=++seq.current
 try{
 const r=await db.from('rebuilt_drill').select('token').eq('kind','reset').order('seq',{ascending:false}).limit(1)
 if(r.error)throw r.error
 const run=r.data[0]?.token||initialRun
 const rows:Row[]=[]
 for(let i=0;;i+=500){
 const page=await db.from('rebuilt_drill').select('seq,kind,token,body,parent,assignees,deadline,actor').eq('run_id',run).neq('kind','reset').order('seq').range(i,i+499)
 if(page.error)throw page.error
 rows.push(...page.data);if(page.data.length<500)break
 }
 if(current!==seq.current)return
 if(room&&run!==room.run){warn(true);return}
 setRoom({run,rows:rows.reverse()});error(false)
 }catch{if(current===seq.current)error(true)}
 }
 useEffect(()=>{let active=true;void db.rpc('scoped_assignee_directory').then(r=>{if(active)setPeople(r.data||[])})
 return()=>{active=false}},[])
 useEffect(()=>{void refresh();const tick=()=>{if(!document.hidden&&!lock.current)void refresh()};const timer=setInterval(tick,15000);document.addEventListener('visibilitychange',tick);window.addEventListener('online',tick);return()=>{seq.current++;clearInterval(timer);document.removeEventListener('visibilitychange',tick);window.removeEventListener('online',tick)}},[room?.run])
 const ready=!!room&&!err&&!stale&&!busy
 async function save(kind:string,body:string,parent:string|null=null,assignees:string[]=[],deadline:string|null=null,stable?:string){
 if(!ready||!room||lock.current||!body.trim())return false
 const data={kind,body:body.trim(),parent,assignees,deadline,run_id:room.run},key=JSON.stringify(data)
 if(stable||retry.current.key!==key)retry.current={key:stable?"":key,token:stable||uid()}
 lock.current=true;writing(true);tell('')
 try{
 const r=await db.from('rebuilt_drill').insert({...data,token:retry.current.token})
 if(r.error){const old=await db.from('rebuilt_drill').select('token,body,run_id').eq('token',retry.current.token).maybeSingle();if(!old.data||old.data.body!==data.body||old.data.run_id!==data.run_id)throw r.error}
 retry.current.key='';tell(p('Saved in rehearsal only','נשמר בחזרה בלבד'))
 if(kind==='reset'){location.reload();return true}
 await refresh();return true
 }catch{tell(p('Not confirmed. Check assignment, access and connection.','השמירה לא אושרה. בדקו שיבוץ, הרשאות וחיבור.'));await refresh();return false}
 finally{writing(false);lock.current=false}
 }
 const rows=(room?.rows||[]).filter(x=>!x.body.startsWith(rehearsalTag)),all=(kind:string)=>rows.filter(x=>x.kind===kind),name=(id:string)=>people.find(x=>x.id===id)?.display_name||'—'
 const lines=rows.flatMap(x=>['decision','plan','result'].includes(x.kind)?decode(x.token,x.actor,x.kind==='decision',x.body):[])
 const history=all('task'),tasks=history.filter(t=>!history.some(n=>n.parent===t.token)),myTasks=tasks.filter(x=>x.assignees.includes(profile?.id||'')),related=(x:Row,k:string)=>all(k).filter(y=>y.parent===x.token)
 const labels:Record<string,string>={task:p('Assignment','שיבוץ'),result:p('Result','תוצאה'),decision:p('Decision','החלטה'),note:p('Finding / question','ממצא או שאלה'),answer:p('Answer','תשובה'),plan:p('Strategy','אסטרטגיה'),priority:p('Priority','עדיפות'),status:p('Progress','מצב'),route:p('Route','מסלול')}
 function summary(){download('REHEARSAL-2026.txt',['G3 · REBUILT · '+p('Rehearsal only','חזרה בלבד'),...rows.filter(x=>!x.body.startsWith(marker)||x.kind==='result').reverse().map(x=>[labels[x.kind],name(x.actor),rows.find(y=>y.token===x.parent)?.body,x.kind==='status'?statuses[Number(x.body)]:decode(x.token,x.actor,false,x.body)[0]?.value||x.body,x.assignees.map(name).join(', '),x.deadline].filter(Boolean).join(' · '))].join('\n\n'),'text/plain;charset=utf-8')}
 const score=drillScore(nums,stage),expected=estimate(cycle[0],cycle[1],cycle[2],cycle[3],0,0,0),rating=weighted(ratings,weights)
 const fields=(names:string[],v:number[],update:(x:number[])=>void,max=9999)=><div className="night-grid">{names.map((n,i)=><label key={n}>{n}<input type="number" value={Number.isFinite(v[i])?v[i]:''} min="0" max={max} onChange={e=>update(v.map((a,j)=>j===i?e.target.valueAsNumber:a))}/></label>)}</div>
 function compose(kind:string,label:string,parent:string|null=null,prefix=''){
 return <form onSubmit={async e=>{e.preventDefault();const f=e.currentTarget;const text=String(new FormData(f).get('body')).trim();if(text&&await save(kind,prefix+text,parent))f.reset()}}>
 <label>{label}<textarea required name="body" maxLength={1200}/></label><button disabled={!ready}>{p('Save to rehearsal','שמירה בחזרה')} · {labels[kind]}</button></form>
 }
 function switchTo(i:number){if(step!==i&&i!==3&&i!==1){fill('');from('')}go(i);tell('');window.scrollTo(0,0)}
 const [analysisTitle,setAnalysisTitle]=useState('')
 const [testTitle,setTestTitle]=useState('')
 function assign(group:boolean){
 if(group&&lead&&room){
 const groups=tasks.filter(t=>t.body.startsWith('🔍')).map(t=>({id:t.token,title:t.body.split('\n')[0],members:t.assignees,due:(t.deadline+' '+(t.body.match(/🕒 [0-9-]+ ([0-9]{2}:[0-9]{2}) \(Israel\)$/)?.[1]||'')).trim()}))
 return <><PublishedGroups key={room.run+'published'} scope={room.run} groups={groups} people={people} ready={ready} refresh={refresh}/><KickoffGroups key={room.run} scope={room.run+':'+profile?.id} people={people} ready={ready}
 existing={groups}
 publish={(g,goal)=>save('task','🔍 '+g.title.trim()+'\n'+goal,null,[g.owner,...g.members],g.date,g.id)}/></>}
 const [title,changeTitle]=step!==0?[linkedTitle,fill]:group?[analysisTitle,setAnalysisTitle]:[testTitle,setTestTitle]

 const samples=group?prompts(p,true):experiments.map(([en,he])=>[p(en,he),p('Run repeated trials and record actual vs target','בצעו סדרת ניסויים ותעדו תוצאה מול היעד')])
 const prior=history.find(x=>x.token===source)
 const sample=samples.find(x=>x[0]===title)
 return lead?<details className="ko-panel" open={!!source||!tasks.some(t=>t.body.startsWith(group?'🔍':'🛠'))}><summary>{group?p('Assign analysis','שיבוץ לניתוח'):p('Assign a prototype','שיבוץ לאבטיפוס')}</summary>
 <form key={String(group)+source} onSubmit={async e=>{e.preventDefault();const f=e.currentTarget,d=new FormData(f),owner=String(d.get('owner')),members=[owner,...d.getAll('member').map(String).filter(id=>id!==owner)]
 if(title.trim()&&await save('task',(group?'🔍 ':'🛠 ')+title+'\n'+d.get('goal'),source||null,members,String(d.get('due')))){changeTitle('');from('');f.reset()}}}>
 <label>{group?p('1. Choose the question','1. בחרו שאלה לקבוצה'):p('1. Choose a test','1. בחרו ניסוי')}<select value={sample?.[0]||""} onChange={e=>changeTitle(e.target.value)}><option value="">{p("Choose a topic or write your own","בחרו נושא או כתבו בעצמכם")}</option>{samples.map(([n])=><option key={n}>{n}</option>)}</select></label>
 <label>{p('Assignment','משימה')}<input required maxLength={240} value={title} onChange={e=>changeTitle(e.target.value)}/></label>
 <label>{group?p('What should the students investigate?','מה התלמידים צריכים לבדוק?'):p('What counts as success?','מה נחשב להצלחה?')}<textarea name="goal" required maxLength={1050} key={sample?.[0]} defaultValue={prior?.body.split('\n').slice(1).join('\n')||(!group&&source?trialGoal:'')||sample?.[1]||''}/></label>
 {prior?<p>{p('Replace the current assignment. Earlier results stay in history.','השיבוץ יוחלף. התוצאות הקודמות נשמרות בהיסטוריה.')}</p>:source&&<button type="button" onClick={()=>{from('');fill('')}}>{p('Remove source','ביטול הקישור לממצא')}</button>}
 <div className="night-grid"><label>{p('2. Who leads?','2. מי אחראי?')}<select required name="owner" defaultValue={prior?.assignees[0]||""}><option value="">—</option>{people.map(x=><option key={x.id} value={x.id}>{x.display_name}</option>)}</select></label>
 <label>{p('Due','יעד')}<input type="date" name="due" defaultValue={prior?.deadline||new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Jerusalem"})} required/></label></div>
 <details><summary>{p('Add teammates','צירוף תלמידים')}</summary><div className="night-grid">{people.map(x=><label key={x.id}><input type="checkbox" name="member" value={x.id} defaultChecked={prior?.assignees.slice(1).includes(x.id)}/>{x.display_name}</label>)}</div></details>
 {!people.length&&<p>{p('Directory unavailable','רשימת המשתתפים אינה זמינה')}</p>}
 <button disabled={!ready||!people.length}>{p('3. Assign in rehearsal only','3. שיבוץ בחזרה בלבד')}</button></form></details>:null
 }
 const statuses=[p('Assigned','שובץ'),p('In progress','בביצוע'),p('Ready for review','מוכן לבדיקה'),p('Reviewed','נבדק')]
 function card(x:Row){
 const status=related(x,'status')[0],can=lead||myTasks.includes(x)
 return <article className="ko-panel" key={x.token}><b>{statuses[Number(status?.body||0)]} · {x.deadline}</b><h3>{x.body}</h3><p>{p('Leader','מוביל')} · {name(x.assignees[0])}　{p('Members','משתתפים')} · {x.assignees.slice(1).map(name).join(' / ')||'—'}</p>
 {related(x,'result').map(y=><p key={y.token}>{name(y.actor)} · {decode(y.token,y.actor,false,y.body)[0]?.value||y.body}</p>)}
 {lead&&x.body.startsWith('🛠')&&<button onClick={()=>{from(x.token);fill(x.body.split('\n')[0].slice(3));switchTo(x.body.startsWith('🔍')?1:3)}}>{p('Reassign','שינוי שיבוץ')}</button>}
 {can&&<details><summary>{p('Update or report a result','עדכון מצב ותיעוד תוצאה')}</summary>
 <div className="night-tools">{statuses.slice(1,lead?4:3).map(s=><button disabled={!ready} key={s} onClick={()=>save('status',String(statuses.indexOf(s)),x.token)}>{s}</button>)}</div>
 {compose('result',p('Measured result vs. target','תוצאה מדודה ביחס ליעד'),x.token)}
 {lead&&compose('decision',p('Proceed, revise or stop? Explain.','להתקדם, לשפר או לעצור? נמקו.'),x.token)}</details>}</article>
 }
 if(stale)return <div className="ko-panel"><h2>{p('A new rehearsal started','התחילה חזרה חדשה')}</h2><button onClick={()=>location.reload()}>{p('Join new round','כניסה לסבב החדש')}</button></div>
 return <main className="hub-page season-planning-page"><div className="ko-space"><section className="night drill26">
 <header><b>REBUILT 2026 · {p('REHEARSAL ONLY','תרגול בלבד')}</b><Link to="/season-planning?season=2027&view=game">{p('Exit to 2027','יציאה ל־2027')} ↗</Link>
 <small>{p('Separate from real tasks and attendance','נפרד מהמשימות ומהנוכחות האמיתיות')}</small></header>
 {room&&<details className="sf"><summary>{p('Practice · strategy to robot','תרגול · מאסטרטגיה לרובוט')}</summary>
 <FlowBoard key={room.run} lead={lead&&!stale&&!err} practice people={people} project={room.run}
 decisions={all('decision').filter(x=>!x.body.startsWith(marker)).map(x=>({id:x.token,title:x.body.slice(0,90)}))}
 milestones={[{id:'bench',title:p('Bench test','בדיקת מנגנון')},{id:'robot',title:p('Robot test','בדיקת רובוט')}]}
 data={{lines,version:undefined,readings:[],reviews:[],pending:[],holds:[],deps:[],events:[],buy:[p('Sample motor · rehearsal','מנוע לדוגמה · תרגול')],basis:'2026',
 scopes:['Intake','Shooter','Climber'].map(id=>({id,title:id})),
 prototypes:tasks.filter(x=>x.body.startsWith('🛠')).map(t=>({id:t.token,title:t.body.split('\n')[0]})),
 tasks:tasks.map(t=>({id:t.token,title:t.body.split('\n')[0],project_id:room.run,due_at:practiceDue(t.deadline,t.body),assignee_id:t.assignees[0],status:related(t,'status')[0]?.body==='3'?'done':'open'})),
 requirements:['FUEL','HUB','TOWER'].map(id=>drillGoals(room.rows).map(x=>({...x,evidence:room.rows.flatMap(y=>drillGoals([y]).filter(z=>z.id===x.id).flatMap(z=>evidence(z.content,z.revision)))})).find(x=>x.id===id)||{id,title:id,revision:0,content:{description:id+' · REBUILT',critical:true}})}}
 save={async(r,goal,c,why)=>{
 const revision=r.revision+1
 const body=rehearsalTag+JSON.stringify({id:r.id,title:r.title,revision,goal,content:{...r.content,...c},why})
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode([room.run,r.id,revision].join('/'))))
 const id=Array.from(bytes.slice(0,16),v=>v.toString(16).padStart(2,'0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5')
 if(body.length>3500||!await save('decision',body,r.token||null,[],null,id))throw Error()
 }}/>
 <button onClick={()=>switchTo(4)}>{p('My practice tasks','המשימות שלי בחזרה')}</button> {lead&&<button onClick={()=>switchTo(5)}>{p('Record decision','תיעוד החלטה')}</button>}
 </details>}
 {step!==0&&<button onClick={()=>switchTo(0)}>{p("Back to guided session","חזרה למפגש המודרך")}</button>}
 {(busy||err||!room||msg)&&<div className="night-tools"><span role="status">{err?p('Connection lost. Sharing paused.','אין חיבור. השיתוף מושהה.'):busy||!room?p('Loading…','טוען…'):msg}</span>{err&&<button onClick={()=>void refresh()}>{p('Retry','ניסיון חוזר')}</button>}</div>}
 {step===0&&room&&<SessionGuide practice scope={room.run} me={profile?.id||''} lead={lead} ready={ready} game={game} version={game.revision} people={people} lines={lines}
 items={tasks.map(t=>({id:t.token,source:t.parent||'',title:t.body.split('\n')[0],goal:t.body.split('\n').slice(1).join('\n')+' · '+t.deadline,members:t.assignees,prototype:t.body.startsWith('🛠')}))}
 plan={x=>{if(history.some(t=>t.parent===x.id)){switchTo(3);tell(p('Already assigned. Review the existing test.','כבר שובץ. בדקו את הניסוי הקיים.'));return}from(x.id);setGoal(x.kind==='model'?x.value.slice(0,900):'');fill(x.value.split('\n')[0].slice(0,170));switchTo(3)}}
 post={(control,body,token)=>{const x=decode('', '',control,body)[0];return !control&&x?.target&&tasks.some(t=>t.token===x.target)?save('result',body,x.target,[],null,token):save(control?'decision':'plan',body,null,[],null,token)}}
 deck={(chapter,onChapter,solo,language)=><NightDeck language={language} solo={solo} chapter={chapter} onChapter={onChapter} drill={game} admin={false} w={{list:[],latest:()=>all('route').flatMap(route),ready,save:async(kind,data)=>kind==='route'&&save('route',JSON.stringify(data))}}/>}
 tools={i=><>{(i===3||i===6)&&<div key={i}>{assign(i===3)}</div>}
 {i>=3&&<details><summary>{p("More tools","כלים נוספים")}</summary><button onClick={()=>switchTo(i===3?1:i===4||i===5?2:i===6?3:5)}>{[p('Open findings board','פתיחת לוח הממצאים'),p('Scoring calculator','מחשבון ניקוד'),p('Robot estimates','אומדני רובוט'),p('Manage test status','ניהול מצב הניסוי'),p('Decisions and reset','החלטות ואיפוס')][i-3]}</button></details>}</>}/>}

 {step===1&&<div key="analysis" className="drill-cards">{assign(true)}{tasks.filter(x=>x.body.startsWith('🔍')).map(card)}
 <div className="ko-panel"><label>{p('Contribute','הוספה ללוח')}<select value={category} onChange={e=>choose(+e.target.value)}>{[p('Finding','ממצא'),p('Question','שאלה'),p('Required capability','יכולת חובה')].map((s,i)=><option key={i} value={i}>{s}</option>)}</select></label>
 {compose('note',p('Add team, finding and rule','רשמו צוות, תוכן וסעיף חוק'),null,['💡 ','❓ ','🎯 '][category])}</div>
 {all('note').map(x=><article key={x.token} className="ko-panel"><b>{name(x.actor)}</b><p>{x.body}</p>
 {related(x,'answer').map(a=><p key={a.token}>✓ {a.body}</p>)}
 <strong>{related(x,'priority')[0]?.body}</strong>
 {lead&&<><div className="night-tools">{[p('Must','חובה'),p('Want','רצוי'),p('Later','בהמשך')].map(s=><button disabled={!ready} key={s} onClick={()=>save('priority',s,x.token)}>{s}</button>)}
 {!related(x,'task').length&&<button onClick={()=>{from(x.token);fill(x.body.slice(0,180));switchTo(3)}}>{p('Test this','הפיכה לניסוי')}</button>}</div>
 {x.body.startsWith('❓')&&compose('answer',p('Answer and rule','תשובה וסעיף'),x.token)}</>}</article>)}</div>}

 {step===2&&<>
 <article className="ko-panel"><h2>{p('Qualification scoring','ניקוד במוקדמות')}</h2><label>{p('Event level','סוג תחרות')}<select value={stage} onChange={e=>select(+e.target.value)}>{[p('Regional / District','רגילה / מחוזית'),p('District Championship','אליפות מחוז'),p('FIRST Championship','אליפות העולם')].map((s,i)=><option key={s} value={i}>{s}</option>)}</select></label>
 <p>ENERGIZED ≥ {levels[stage][0]} · SUPERCHARGED ≥ {levels[stage][1]} · TRAVERSAL ≥ 50</p>
 {fields([p('Active FUEL','כדורים במטרה פעילה'),p('AUTO L1 (0–2)','טיפוס אוטונומי (0–2)'), 'TELEOP L1','TELEOP L2','TELEOP L3',p('Awarded foul points','נקודות מעבירות היריב'),p('Opponent total','ניקוד היריב'),p('Inactive FUEL (0 pts)','כדורים במטרה כבויה (0)')],nums,calc)}
 <strong>{score?p('Total / tower / bonus RP / total RP','סה״כ / מגדל / בונוס דירוג / סך נקודות דירוג')+' · '+[score.total,score.tower,score.bonus,score.rp].join(' / '):p('Check counts. Up to 3 teleop climbs.','בדקו כמויות. עד 3 מטפסים בנהיגה.')}</strong>
 <p>{p('Normal match without overrides. Use official field results for competition.','תרגיל ללא פסילות או חריגים. בתחרות קובעת התוצאה הרשמית.')}</p></article>
 <article className="ko-panel"><h2>{p('Compare robot designs','השוואת חלופות רובוט')}</h2>
 <div className="night-tools">{[[8,70],[12,90],[15,85]].map(([c,a],i)=><button key={i} onClick={()=>time([cycle[0],c,a,cycle[3]])}>{'ABC'[i]} · {c}s · {a}%</button>)}</div>
 {fields([p('Active seconds','שניות פעילות'),p('Cycle seconds','שניות למחזור'),p('Accuracy %','דיוק באחוזים'),p('Shots per cycle','כדורים למחזור')],cycle,time)}
 {([weights,ratings]).map((arr,i)=><div key={i}><b>{i?p('Rating 0–10','הערכה 0–10'):p('Weights 0–10','משקולות 0–10')}</b>{fields([p('Impact','תרומה'),p('Reliability','אמינות'),p('Build ease','קלות בנייה'),p('Drive ease','קלות נהיגה')],arr,i?rate:weigh,10)}</div>)}
 <p>{p('Expected active FUEL / weighted rating','צפי כדורים פעילים / הערכה משוקללת')} · {expected?.score??'—'} / {rating??'—'}</p>
 {expected&&score&&rating!==null&&compose('plan',p('Option name and rationale','שם החלופה ונימוק'),null,'FUEL '+expected.score+' · '+rating+'/10 · '+cycle.join('/')+' · W '+weights.join('/')+' · '+ratings.join('/')+' · '+score.total+' pts · '+score.rp+' RP\n')}
 </article>
 {all('plan').filter(x=>!x.body.startsWith(marker)).map(x=><article key={x.token} className="ko-panel">{x.body}</article>)}</>}
 {step===3&&<>{assign(false)}{tasks.filter(x=>x.body.startsWith('🛠')).map(card)}</>}
 {step===4&&(myTasks.length?myTasks.map(card):<p>{p('Ask a lead to assign you in this rehearsal.','עדיין אין שיבוץ בחזרה. בקשו מראש צוות לשבץ אתכם.')}</p>)}
 {step===5&&<><article className="ko-panel"><h2>{p('Rehearsal recap','סיכום החזרה')}</h2>
 <p>{p('Tasks','משימות')} · {tasks.length} / {p('Without results','ללא תוצאה')} · {tasks.filter(x=>!related(x,'result').length).length} / {p('Open questions','שאלות פתוחות')} · {all('note').filter(x=>x.body.startsWith('❓')&&!related(x,'answer').length).length}</p>
 {lead&&compose('decision',p('Decision and next step','החלטה והצעד הבא'))}
 {all('decision').filter(x=>!x.body.startsWith(marker)).map(x=><p key={x.token}>{rows.find(y=>y.token===x.parent)?.body} · {x.body}</p>)}
 <button disabled={!room} onClick={summary}>{p('Download practice summary','הורדת סיכום תרגול')}</button></article>
 {admin&&<details className="ko-panel"><summary>{p('Reset rehearsal','איפוס חזרה')}</summary><p>{p('Archive this round for everyone and start an empty one.','הסבב הנוכחי יישמר בארכיון ולכולם ייפתח סבב ריק.')}</p>
 <button disabled={!ready} onClick={()=>{if(confirm(p('Start a fresh rehearsal for everyone?','לפתוח סבב חדש לכל הקבוצה?')))void save('reset','REBUILT 2026')}}>{p('Start new round','פתיחת סבב חדש')}</button></details>}</>}
 <details open={step!==0}><summary>{p('More tools & my tasks','כלים נוספים והמשימות שלי')} ({myTasks.length})</summary><nav className="night-tools">{tabs.map((t,i)=><button key={i} aria-pressed={step===i} onClick={()=>{if(i!==step){fill('');from('');switchTo(i)}}}>{t}{i===4?' ('+myTasks.length+')':''}</button>)}<button disabled={busy} onClick={()=>void refresh()}>↻ {p('Refresh','רענון')}</button></nav></details>
 </section></div></main>
}
