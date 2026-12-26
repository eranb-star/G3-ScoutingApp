import {FirstForm,FirstBoard} from './FirstImpressions'
import {useGuideOutbox} from './useGuideOutbox'
import {StrategyLab,models,Measurement} from './StrategyLab'
import {useState,useEffect,useRef,type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import {Link} from 'react-router-dom'
import {useLocalization} from '../lib/localization'
import {journey,clockState,marker,prompts,firstTarget,decode,resolved,vector,type RecordLine} from '../lib/sessionGuide'
import {estimate,weighted,chapters,summaryParts,download,type Game} from '../lib/kickoffNight'
import './sessionGuide.css'

type Work={source?:string;id:string;title:string;goal:string;members:string[];prototype:boolean;link?:string}
type Props={scope:string;me:string;lead:boolean;ready:boolean;practice:boolean;game:Game;version:string;
 people:{id:string;display_name:string}[];items:Work[];lines:RecordLine[];
 post:(control:boolean,body:string,token?:string)=>Promise<boolean>;deck:(chapter:number,change:(n:number)=>void,preview:boolean,language:[boolean,(he:boolean)=>void])=>ReactNode;
 plan:(line:RecordLine)=>void;tools:(stage:number)=>ReactNode}
function Draft({storage,label,ready,submit,solo,mode}:{mode:'chapter'|'finding'|'result';solo?:boolean;storage:string;label:string;ready:boolean;submit?:(s:string,help:boolean)=>Promise<boolean>}){
 const {pick:p}=useLocalization()
 const [question,ask]=useState(()=>{try{return mode==='chapter'||(!!localStorage.getItem(storage)&&localStorage.getItem(storage+':question')==='1')}catch{return mode==='chapter'}})
 function remember(v:boolean){try{if(v)localStorage.setItem(storage+':question','1');else localStorage.removeItem(storage+':question')}catch{fail(true)}}
 const [text,set]=useState(()=>{try{return localStorage.getItem(storage)||''}catch{return ''}})
 const [error,fail]=useState(false),[conflict,warn]=useState(false),[saved,done]=useState(false)
 const last=useRef(text)
 useEffect(()=>{const listen=(e:StorageEvent)=>{if(e.key===storage&&e.newValue!==last.current)warn(true)}
 window.addEventListener('storage',listen);return()=>window.removeEventListener('storage',listen)},[storage])
 function edit(v:string){
 set(v);done(false)
 try{if((localStorage.getItem(storage)||'')!==last.current){warn(true);return}
 if(v)localStorage.setItem(storage,v);else localStorage.removeItem(storage)
 last.current=v;fail(false);remember(!!v&&question)}catch{fail(true)}
 }
 async function send(help:boolean){
 if(!submit||!text.trim())return
 const sent=text
 if(await submit(sent,help)&&last.current===sent&&!error){edit('');done(true)}
 }
 return <div>{mode!=='chapter'&&<label>{p('What are you sending?','מה שולחים?')}<select value={question?'question':'report'} onChange={e=>{const q=e.target.value==='question';ask(q);if(text)remember(q)}}><option value="report">{mode==='finding'?p('Finding','ממצא'):p('Test result','תוצאת ניסוי')}</option><option value="question">{p('Question for mentors','שאלה למנחים')}</option></select></label>}<label>{question?p('What would you like to ask the mentors?','מה תרצו לשאול את המנחים?'):label}<textarea maxLength={1350} rows={3} value={text} onChange={e=>edit(e.target.value)}/></label>
 <small role="status">{conflict?p('Draft changed elsewhere. Copy your text before reloading.','הטיוטה השתנתה בחלון אחר. העתיקו את הטקסט לפני רענון.'):error?p('Local save failed. Copy before leaving.','השמירה נכשלה. העתיקו לפני יציאה.'):saved?solo?p('Added to this preview','נוסף לתרגול האישי'):p('Submitted. Check sync status above.','הועבר לשליחה. בדקו את מצב הסנכרון למעלה.'):p('Draft on this browser only. Clear it on shared devices.','טיוטה בדפדפן הזה בלבד. מחקו בסיום במכשיר משותף.')}</small>
 <div className="night-tools">{submit&&<><button disabled={!ready||!text.trim()||conflict} onClick={()=>send(question)}>{solo?p('Try adding an answer','הוספת תשובה לתרגול'):question?p('Send question to mentors','שליחת שאלה למנחים'):mode==='finding'?p('Share finding','שיתוף ממצא'):p('Submit test result','שליחת תוצאת הניסוי')}</button></>}
 {text&&<button onClick={()=>edit('')}>{p('Clear draft','מחיקת טיוטה')}</button>}</div></div>
}
export default function SessionGuide({scope,me,lead,ready,practice,game,version,people,items:assigned,lines:shared,post,deck,tools,plan}:Props){
 const {pick:p}=useLocalization(),he=p('en','he')==='he'
 const steps=journey(p,practice)
 const room=clockState(shared.find(r=>r.kind==='room'&&!r.target)?.value||'')
 const [local,browse]=useState<number>(),[page,flip]=useState<number>(),[now,tick]=useState(Date.now),[screen,project]=useState<Window|null>(null),[blocked,block]=useState(false)
 const preview=local!==undefined
 const [sandbox,simulate]=useState<RecordLine[]>([])
 const lines=preview?sandbox:shared
 const find=(kind:string,target='')=>lines.find(r=>r.kind===kind&&r.target===target)
 const stage=local??room.stage
 const chapter=page??(preview?(stage===1?1:stage===2?3:0):room.chapter)
 const [selectedTopic,chooseTopic]=useState(0)
 const questions=prompts(p,practice)
 const items:Work[]=preview?[
 {id:'analysis-'+selectedTopic,title:questions[selectedTopic][0],goal:questions[selectedTopic][1],members:[me],prototype:false},
 {id:'trial',title:p('Example · repeatability','דוגמה · בדיקת עקביות'),goal:p('Try 10 passes. Did at least 9 succeed? Record the failure mode.','נסו לעבור עשר פעמים. האם הצלחתם לפחות תשע פעמים? תארו מה גרם לכשל.'),members:[me],prototype:true}
 ]:assigned
 const top=useRef<HTMLElement>(null)
 useEffect(()=>{if(stage>0)top.current?.scrollIntoView({block:'start'})},[stage])
 useEffect(()=>{if(!preview)flip(undefined)},[room.stage,room.chapter,preview])
 useEffect(()=>{const close=(e:KeyboardEvent)=>{if(e.key==='Escape')expand(false)};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close)},[])

 const [inline,expand]=useState(false)
 const [displayCanvas,display]=useState<HTMLCanvasElement|null>(null)
 useEffect(()=>{if(!displayCanvas||chapter!==3||(!screen&&!inline))return;const mirror=setInterval(()=>{const c=document.querySelector<HTMLCanvasElement>('.sg .night-canvas canvas');if(!c||!c.width||!c.height)return;displayCanvas.width=c.width;displayCanvas.height=c.height;displayCanvas.getContext('2d')?.drawImage(c,0,0)},160);return()=>clearInterval(mirror)},[displayCanvas,chapter,screen,inline])
 const [pending,wait]=useState(false),lock=useRef(false)
 if(!practice&&!game.geometry)steps[2]=[steps[2][0],p('Open official resources. Confirm field dimensions before planning a route.','פתחו את המקורות הרשמיים. אמתו את מידות המגרש לפני תכנון מסלול.'),p('Field pending. Read the official source and write down one question about movement.','המגרש בהכנה. קראו את המקור הרשמי ורשמו שאלה אחת על תנועה.')]
 if(preview){
 steps[1][1]=p('Open the video and return here to try answering.','פתחו את הסרטון וחזרו לכאן כדי להתנסות במענה.')
 steps[3][1]=p('Choose a sample question and answer it as a student.','בחרו שאלת דוגמה וענו עליה כמו תלמידים.')
 steps[6][1]=p('Try recording a result against the sample target.','נסו לדווח תוצאה מול יעד הניסוי לדוגמה.')
 steps[7][1]=p('Review your examples. Exit to return to the team.','בדקו את הדוגמאות שלכם. צאו מהתרגול כדי לחזור לקבוצה.')
 }
 if(!lead&&!preview&&stage===7)steps[7][2]=p('Check your assignments below before leaving.','לפני שיוצאים בדקו למטה את השיבוצים שלכם.')
 const step=steps[stage],left=room.mode===1?Math.max(0,room.end-Math.max(now,Date.now())):room.remaining
 useEffect(()=>{const t=setInterval(()=>{if(room.end>Date.now()-1500)tick(Date.now());if(screen?.closed)project(null)},1000);return()=>clearInterval(t)},[screen,room.end])
 useEffect(()=>()=>{screen?.close()},[screen])
 const outbox=useGuideOutbox(scope,me,version,ready,shared,post)
 const sync=!preview&&(outbox.count||outbox.issue)?<div className="ko-panel" role="status">{outbox.count? p('Saved on device · pending sync','נשמר במכשיר · ממתינים לסנכרון')+' '+outbox.count:''} {outbox.issue&&p('Check storage, access and connection. Keep this session open for retry.','בדקו אחסון, הרשאות וחיבור. השאירו את המפגש פתוח לניסיון חוזר.')}{outbox.pendingText.length>0&&<details><summary>{p('View unsynced work','הצגת עבודה שטרם סונכרנה')}</summary><p>{p('If your assignment changed, copy this for your facilitator.','אם השיבוץ השתנה, העתיקו את התוכן למנחה.')}</p>{outbox.pendingText.map((text,i)=><textarea key={i} readOnly value={text}/>)}</details>}</div>:outbox.synced&&!preview?<small role="status">{p('Synced with team','הסנכרון עם הקבוצה הושלם')}</small>:null
 const writable=(preview||ready)&&!pending
 async function write(kind:string,value:string,target='',control=true){
 if(lock.current||(!writable&&control)||!value.trim()||(control&&!lead))return false
 if(preview&&kind!=='room'){
  const row=decode(crypto.randomUUID(),me,control,marker+JSON.stringify([kind,target,value,version]))[0];if(!row)return false
  simulate(old=>[row,...old]);return true
 }
 if(!control)return outbox.enqueue(marker+JSON.stringify([kind,target,value,version]))
 if(!ready)return false
 lock.current=true;wait(true)
 try{return await post(control,marker+JSON.stringify([kind,target,value,version]))}finally{lock.current=false;wait(false)}
 }
 async function broadcast(n:number,mode=0,ms=0,c=n===1?1:n===2?3:0){
 if(await write('room',[n,mode,mode===1?Date.now()+ms:0,ms,c].join('|'))){browse(undefined);flip(undefined)}
 }
 const follow=()=>{browse(undefined);flip(undefined);expand(false);project(null)}
 const timer=preview?'':room.mode===2?p('Day closed','היום הסתיים'):left?Math.ceil(left/60000)+' '+p('min','דק׳')+(room.mode?'':p(' · paused',' · בהפסקה')):room.mode?p('Time to check in','זמן לסיכום ביניים'):''
 const storage=scope+':'+me+':'+version+':'+(preview?'solo:':'')
 const name=(id:string)=>people.find(j=>j.id===id)?.display_name||p('Team member','חבר קבוצה')
 const slice=items.filter(x=>x.prototype===(stage===6))
 const mine=slice.filter(x=>x.members.includes(me))
 const weights=vector(find('weights')?.value||'')
 const labels=[p('Scoring','ניקוד'),p('Reliability','אמינות'),p('Speed of build','זמן בנייה'),p('Lightness','משקל נמוך'),p('Software simplicity','פשטות תוכנה'),p('Serviceability','תחזוקה'),p('Affordability','עלות נמוכה')]
 const numberInputs=(names:string[],values:number[],max:number)=><div className="night-grid">{names.map((n,i)=><label key={n}>{n}<input name="n" required type="number" min="0" max={max} defaultValue={values[i]}/></label>)}</div>
 const [scenario,change]=useState([60,10,80,1,0,0,0])
 const expected=estimate(scenario[0],scenario[1],scenario[2],scenario[3],scenario[4],scenario[5],scenario[6])
 const slide=game.slides[chapter]
 const [deckHe,setDeckHe]=useState(he)
 const [audience,sendToScreen]=useState('')
 useEffect(()=>sendToScreen(''),[stage,version])
 const showingDeck=stage===1||stage===2
 const parts=summaryParts(deckHe?slide.he:slide.en)
 const structured=slide.state!=='open'&&parts.length===3&&parts.every(x=>x.title)
 const versions=lines.filter(x=>x.kind==='approval')
 function review(id:string,trial=false){
 const history=lines.filter(x=>x.kind==='review'&&x.target===id)
 return <>{history.map(x=><p key={x.id}>{x.value}</p>)}{lead&&<details><summary>{p('Review & next step','משוב וצעד הבא')}</summary>
 <form onSubmit={async e=>{e.preventDefault();const f=e.currentTarget,d=new FormData(f);if(await write('review',[d.get('state'),d.get('reason'),d.get('who'),d.has('test')?'⚑ '+p('Test','לבדיקה'):''].filter(Boolean).join(' · '),id))f.reset()}}>
 <label>{p('Decision','החלטה')}<select name="state">{(trial?[p('Build','בבנייה'),p('Test','בבדיקה'),p('Review','ממתין לסקירה'),p('Repeat','ניסוי חוזר'),p('Stop','נדחה'),p('Approve','אושר')]:[p('Feedback','משוב'),p('Must','חובה'),p('Want','רצוי'),p('Later','בהמשך'),p('Duplicate','כפילות'),p('Conflict','סתירה'),p('Resolved','נפתר')]).map(x=><option key={x}>{x}</option>)}</select></label>
 <label><input name="test" type="checkbox"/>{p('Requires a test','דורש ניסוי')}</label>
 <label>{p('Reason, reference and next action','סיבה, מקור ופעולה הבאה')}<input name="reason" required maxLength={500}/></label>
 <label>{p('Follow-up owner','אחראי להמשך')}<select name="who"><option value="">—</option>{people.map(x=><option key={x.id}>{x.display_name}</option>)}</select></label>
 <button disabled={!writable}>{p('Record review','שמירת משוב')}</button></form></details>}</>
 }
 function entry(x:RecordLine){
 const option=x.kind==='option',scores=x.value.split('\n')[0].split(',').map(Number)
 return <article className="ko-panel" key={x.id}><small>{name(x.actor)} · {x.kind==='help'?closed(x.id)?p('Resolved','נפתרה'):p('Question for mentors','שאלה למנחים'):x.kind==='scenario'?p('Estimate','אומדן'):x.version}</small>
 {x.version!==version&&<strong> · {p('Recheck against current revision','בדקו מול הגרסה החדשה')}</strong>}
 {option&&<h3>{weighted(scores,weights.map(n=>n/10))??'—'} / 10</h3>}
 <p dir="auto" style={{whiteSpace:'pre-wrap'}}>{option?x.value.slice(x.value.indexOf('\n')+1):x.value}</p>
 {option&&<small>{labels.map((l,i)=>l+' '+(scores[i]??'—')).join(' · ')}</small>}
 {review(x.id)}
 {lead&&!preview&&<button disabled={!writable} onClick={()=>plan(x)}>{p('Plan a test from this','תכנון ניסוי מכאן')}</button>}</article>
 }
 const notes=lines.filter(x=>['idea','report','help'].includes(x.kind))
 const closed=(id:string)=>resolved(find('review',id))
 const openQuestions=notes.filter(n=>n.kind==='help'&&!closed(n.id))
 const firstBoard=<FirstBoard rows={notes} lead={lead} me={me} name={name} closed={closed} review={id=>review(id)} version={version}/>
 const show=(i:number)=>{browse(i);flip(undefined)}
 const paused=!preview&&room.mode===2
 useEffect(()=>{if(stage===0||paused){if(screen)project(null);expand(false)}},[stage,screen,paused])
 const [copied,copy]=useState(false),[invite,inviteTeam]=useState(false)
 const join=location.origin+'/season-planning?season=2027&view='+(practice?'rehearsal':'game')
 const joined=[...new Set(lines.filter(x=>x.kind==='join'&&x.version===version&&x.target===(shared.find(y=>y.kind==='room')?.id||'')).map(x=>x.actor))]
 const waiting=!practice&&!game.slides.some(x=>x.state!=='open')

 const jump=<label>{p('Private practice · choose a step','תרגול אישי · בחירת שלב')}<select value={stage} onChange={e=>show(+e.target.value)}>{steps.map(([t],i)=><option value={i} key={i}>{i+1} · {t}</option>)}</select></label>
 const move=(i:number)=>{
  if(preview||!lead){show(i);return}
  if(i!==stage&&writable&&confirm(p('Move everyone to ','להעביר את כולם לשלב ')+steps[i][0]+'?'))void broadcast(i)
 }
 const path=<nav className="sg-path" aria-label={p('Workshop steps','שלבי המפגש')}>{steps.map(([title],i)=><button key={i} type="button" aria-current={i===stage?'step':undefined} disabled={stage===i||(!preview&&lead&&!writable)} onClick={()=>move(i)}><b>{i+1}</b> {title}</button>)}</nav>
 if(stage===0&&!inline)return <section className="sg">{sync}
 <header><div><small>G3 · {practice?p('2026 PRACTICE','חזרה 2026'):p('2027 SEASON','עונת 2027')}</small>
 <h2>{waiting?p('The 2027 game is not ready yet','משחק 2027 עדיין לא זמין'):practice?p('Rehearse with REBUILT','חזרה עם משחק REBUILT'):p('Welcome to kickoff','ברוכים הבאים לקיקאוף')}</h2>
 <p>{waiting?p('Use 2026 to try the video, field and team activities today. Return here after the new material is published.','כדי להתנסות עכשיו בסרטון, במגרש ובפעילות הקבוצתית, עברו לחזרה של 2026. חזרו לכאן אחרי פרסום חומרי המשחק החדש.'):practice?p('The video link, 14 chapters and 3D field are ready. Shared work stays in practice.','הקישור לסרטון, 14 הפרקים ומגרש התלת־ממד מוכנים. כל מה שמשתפים נשאר בחזרה.'):p('Watch together, explore the field, then split into groups.','צופים יחד, מכירים את המגרש ומתחלקים לקבוצות.')}</p></div>
 <aside>{room.stage!==0?<button onClick={follow}>{p('Return to the group','חזרה לקבוצה')} · {steps[room.stage][0]}</button>:waiting?<Link className="sg-start" to="/season-planning?season=2027&view=rehearsal">{p('Open 2026 rehearsal','פתיחת חזרה 2026')}</Link>:lead?<button onClick={()=>show(1)}>{p('Try all steps privately','תרגול אישי בלי לשתף')}</button>:<b>{p('You’re in. Wait for the facilitator to start.','הצטרפתם. המתינו לתחילת המפגש.')}</b>}</aside></header>
 {!waiting&&preview&&<><button onClick={follow}>{p('Exit private practice','יציאה מהתרגול האישי')}</button>{path}</>}
 {!waiting&&!preview&&room.stage===0&&(lead?<details><summary>{p('Ready for this session','אישרו מוכנות למפגש')} · {joined.length}</summary>{joined.map(id=><p key={id}>{name(id)}</p>)}</details>:<button disabled={!writable||joined.includes(me)} onClick={()=>write('join','ready',shared.find(y=>y.kind==='room')?.id||'',false)}>{joined.includes(me)?p('Ready · waiting for start','מוכנים · ממתינים להתחלה'):p('I am ready','אני מוכן/ה להתחיל')}</button>)}
 {!waiting&&lead&&!preview&&room.stage===0&&<article className="ko-panel"><h3>{p('Leading the team?','מנחים את הקבוצה?')}</h3>
 <ol><li>{p('Send this link to the group. Everyone signs in on their phone.','שלחו את הקישור לקבוצה. כל אחד מתחבר בטלפון שלו.')}
 <div className="night-tools"><button onClick={async()=>{inviteTeam(true);try{await navigator.clipboard.writeText(join);copy(true)}catch{copy(false)}}}>{copied?p('Copied · paste in WhatsApp','הועתק · הדביקו בוואטסאפ'):p('Copy student link','העתקת קישור לתלמידים')}</button></div>
 {invite&&<input aria-label={p('Student link','קישור לתלמידים')} dir="ltr" readOnly onFocus={e=>e.target.select()} value={join}/>}</li>
 <li>{p('Start together when everyone is signed in. Their screens will follow within about 15 seconds.','כשכולם מחוברים התחילו יחד. המסכים שלהם יתעדכנו בתוך כ־15 שניות.')}<div className="night-tools"><button disabled={!writable} onClick={()=>broadcast(1,0,0,1)}>{paused?p('Resume with everyone','המשך עם כולם'):p('Start together · watch the video','התחלה עם הקבוצה · צפייה בסרטון')}</button></div></li>
 <li>{p('Open the video on your laptop and share your screen. A second display is optional.','פתחו את הסרטון במחשב ושתפו את המסך. מסך נוסף הוא אופציונלי.')}</li></ol></article>}
 {waiting&&lead&&<article className="ko-panel"><h3>{p('Prepare for 2027','הכנות לעונת 2027')}</h3><p>{p('You can prepare groups before the reveal. Assignments here are real.','אפשר להכין קבוצות לפני החשיפה. השיבוצים כאן אמיתיים.')}</p><Link to="/season-planning?season=2027&view=manage">{p('Manage groups','ניהול קבוצות')}</Link></article>}
 {waiting&&lead&&<details><summary>{p('Prepare official content · organizers','הכנת חומרי המשחק · למארגנים')}</summary>{deck(chapter,flip,false,[deckHe,setDeckHe])}</details>}
 {!waiting&&<details><summary>{p('Try a specific step privately','תרגול אישי של שלב מסוים')}</summary>{jump}</details>}</section>
 const myWork=items.filter(t=>lead||t.members.includes(me))
 const recap=<article className="ko-panel"><h3>{lead?p('Assignments and results','שיבוצים ותוצאות'):p('My next steps','המשך העבודה שלי')}</h3>
 {!myWork.length&&<p>{lead?p('No assignments yet. Revisit analysis or experiments to assign work.','אין עדיין שיבוצים. אפשר לחזור לניתוח או לניסויים כדי לשבץ.'):p('No assignment yet. Ask your team lead what to prepare for the next session.','עדיין לא שובצתם. שאלו את ראש הצוות מה להכין למפגש הבא.')}</p>}
 {myWork.map(t=><p key={t.id}><b>{t.title}</b> · {t.members.map(name).join(', ')}<br/>{t.goal}<br/>{find('review',t.id)?.value||find('report',t.id)?.value||p('Waiting for a report','ממתין לדיווח')} {t.link&&<Link to={t.link}>{p('Open task','פתיחת המשימה')} ↗</Link>}</p>)}
 </article>
 if(paused&&stage>0)return <section className="sg" ref={top}>{sync}
 <header><div><small>G3 · {game.season} / {step[0]}</small><h2>{p('Today’s session has ended','המפגש להיום הסתיים')}</h2>
 <p>{lead?p('Resume from here when the team meets again.','במפגש הבא תוכלו להמשיך עם כולם מאותו שלב.'):p('You can close this page. Use the same link next time.','אפשר לסגור את המסך. במפגש הבא פתחו את אותו הקישור.')}</p></div>
 <aside>{lead?<button disabled={!writable} onClick={()=>broadcast(stage,0,0,chapter)}>{p('Resume together','המשך המפגש עם כולם')}</button>:<b>{step[0]}</b>}</aside></header>
 {recap}
 {lead&&<button onClick={()=>download('G3-'+game.season+'-session.txt',lines.filter(x=>x.kind!=='room').reverse().map(x=>[x.kind,x.version,x.value].join(' · ')).join('\n'),'text/plain;charset=utf-8')}>{p('Download session log','הורדת יומן המפגש')}</button>}
 </section>
 const next=()=>{if(preview){if(stage===7)follow();else show(stage+1);return}
 if(!lead)return
 if(stage===7)void broadcast(stage,2,0,chapter)
 else void broadcast(stage+1)}
 const action=preview?stage===7?p('Finish preview','סיום התרגול האישי'):p('Next · ','המשך · ')+steps[stage+1][0]:stage===7?p('End day','סיום היום'):p('Continue together · ','המשך עם כולם · ')+steps[stage+1][0]
 const nextButton=<button type="button" disabled={!writable} onClick={next}>{action}</button>
 return <section className="sg" ref={top}>
 <header><div><small>{practice?'REBUILT · 2026':'G3 · 2027'} / {lead?p('Facilitator','מנחה'):p('Student','תלמיד')} · {stage+1}/8</small>
 {preview&&<p><b>{p('Private practice · nothing is shared. Examples reset on reload.','תרגול אישי · שום דבר לא נשלח. הדוגמאות מתאפסות ברענון.')}</b></p>}<h2>{step[0]}</h2><p>{step[lead?1:2]}</p>
 {stage===1&&<p><a className="sg-start" href={game.video} target="_blank" rel="noreferrer">{p('Open official video or game page','פתיחת הסרטון או דף המשחק הרשמי')} ↗</a></p>}
 {lead&&!preview&&<p><b>{p('Students','התלמידים')} · </b>{step[2]}</p>}</div>
 <aside><b>{preview?p('Group is on','הקבוצה בשלב'):p('Following the group','עם הקבוצה')} · {steps[room.stage][0]}</b><progress aria-label={p('Step','שלב')} value={stage+1} max={8}/>{!preview&&<span>{timer}</span>}
 {preview&&<button onClick={follow}>{room.stage===0?p('Exit to start','יציאה למסך הפתיחה'):p('Return to group','חזרה לקבוצה')}</button>}
 {!preview&&!lead&&stage!==7&&<small>{p('The facilitator advances your screen. Stay on this page.','המנחה יעביר אתכם לשלב הבא. הישארו במסך הזה.')}</small>}
 </aside></header>
 {sync}<div className="sg-controls">
 <button disabled={!preview&&lead&&!writable} onClick={()=>move(stage-1)}>{preview||!lead?p('Previous privately','הקודם באופן אישי'):p('Previous for everyone','השלב הקודם לכולם')} · {steps[stage-1][0]}</button>
 {(lead||preview)&&nextButton}
 </div>
 {!lead&&!preview&&<small>{p('Browse a step privately. Return to the group to submit work.','לחצו על שלב לתרגול אישי. חזרו לקבוצה כדי לשלוח עבודה.')}</small>}
 {path}
 {!ready&&!preview&&<p role="status">{p('Waiting for connection. Keep your draft here.','ממתינים לחיבור. שמרו את הטיוטה כאן.')}</p>}
 {lead&&<button className="sg-display" onClick={()=>expand(true)}>{p('Present this step here','הצגת השלב לקהל במסך הזה')}</button>}
 <details className="sg-options"><summary>{lead?p('Facilitator tools · display, timing and navigation','כלי הנחיה · תצוגה, זמנים וניווט'):p('Explore privately','תרגול אישי')}</summary>
 {jump}
 {lead&&!preview&&<form className="night-tools" onSubmit={e=>{e.preventDefault();const i=Number(new FormData(e.currentTarget).get('to'));if(confirm(p('Move everyone to ','להעביר את כולם לשלב ')+steps[i][0]+'?'))void broadcast(i)}}>
 <label>{p('Change group step','שינוי שלב לכל הקבוצה')}<select key={stage} name="to" defaultValue={stage}>{steps.map(([title],i)=><option value={i} key={title}>{i+1} · {title}</option>)}</select></label><button disabled={!writable}>{p('Move group','העברת הקבוצה')}</button></form>}
 {lead&&<details><summary>{p('Present to the room · optional','הצגה לקהל · אופציונלי')}</summary>
 <p>{p('For one screen, use this window. With an extended desktop, drag the audience window to the second display. Control it from here. Play the video separately.','במסך אחד הציגו כאן. בשולחן עבודה מורחב גררו את חלון הקהל למסך השני. השליטה נשארת כאן. את הסרטון מפעילים בנפרד.')}</p><div className="night-tools">
 {lead&&<button onClick={()=>{if(screen){screen.focus();return}const w=window.open('','_blank','popup,width=1200,height=760');block(!w);if(w){w.document.title='G3 · '+game.season;w.document.body.style.margin='0';project(w)}}}>{p('Audience window for a second screen','חלון לקהל במסך שני')} ↗</button>}
 {lead&&<button onClick={()=>expand(true)}>{p('Present on this screen','הצגה במסך הזה')}</button>}
 {blocked&&<span role="alert">{p('Allow popups for the projector','אפשרו חלונות קופצים למקרן')}</span>}</div></details>}
 {(inline||screen&&!screen.closed)&&createPortal(<main lang={(showingDeck?deckHe:he)?'he':'en'} dir={(showingDeck?deckHe:he)?'rtl':'ltr'} style={{...(inline?{position:'fixed' as const,inset:0,zIndex:2147483647,overflow:'auto'}:{}),boxSizing:'border-box',minHeight:'100vh',background:'linear-gradient(125deg,#200e27,#680840)',padding:showingDeck?'2vw 3vw':'7vw',font:showingDeck?'clamp(16px,1.6vw,40px)/1.38 system-ui':'3vw/1.4 system-ui',overflowWrap:'anywhere',color:'white'}}>{inline&&<div style={{display:'flex',gap:15}}><button onClick={()=>expand(false)}>{p('Exit','יציאה')}</button>{(stage===1||stage===2)&&<><button disabled={!chapter} onClick={()=>flip(chapter-1)}>{p('Back','הקודם')}</button><button disabled={chapter===13} onClick={()=>flip(chapter+1)}>{p('Next','הבא')}</button></>}</div>}<strong style={{color:'#ffbade'}}>G3 · {game.season} / {step[0]} {timer&&'· '+timer}</strong>
 {stage===1||stage===2?<><h1 style={{fontSize:'4vw',margin:0}}>{chapters[chapter][+deckHe]}</h1>{structured?<div style={{display:'grid',gridTemplateColumns:chapter===3&&game.geometry?'repeat(auto-fit,minmax(min(100%,26rem),1fr))':'1fr',gap:'1vw',alignItems:'center'}}>
 <div style={{fontSize:chapter===3?'clamp(17px,1.35vw,36px)':'clamp(18px,1.85vw,46px)'}}>{parts.map(({title,body},i)=><p key={i} style={{margin:'.65em 0'}}><strong style={{color:'#ffbade'}}>{title}</strong> · {body}</p>)}</div>
 {chapter===3&&game.geometry&&<canvas ref={display} style={{width:'100%',maxHeight:'52vh',objectFit:'contain'}}/>}</div>:chapter===3&&game.geometry?<canvas ref={display} style={{width:'100%',height:'60vh',objectFit:'contain'}}/>:<p>{slide.state==='open'?step[2]:deckHe?slide.he:slide.en}</p>}<small dir="ltr" style={structured?{fontSize:'max(14px,1.3vw)'}:undefined}>{slide.ref}</small></>:<><h1>{step[0]}</h1><p>{step[2]}</p>{audience&&<p dir="auto">{audience}</p>}</>}</main>,inline?document.body:screen!.document.body)}
 {lead&&!preview&&<details><summary>{p('Timing & end of day','זמן לדיון וסיום היום')}</summary><p>{p('Optional. The group never advances automatically.','לבחירתכם. הזמן לא מעביר את הקבוצה אוטומטית.')}</p>
 <form className="night-tools" onSubmit={e=>{e.preventDefault();void broadcast(room.stage,1,60000*Number(new FormData(e.currentTarget).get('minutes')),room.chapter)}}><label>{p('Minutes','דקות')}<input type="number" min={1} max={1440} required name="minutes" defaultValue={stage===3?75:60}/></label><button disabled={!writable}>{p('Start timer','התחלת מדידה')}</button>
 <button type="button" disabled={!writable||!left} onClick={()=>broadcast(room.stage,room.mode?0:1,left,room.chapter)}>{room.mode?p('Pause','עצירה'):p('Resume','המשך')}</button>
 <button type="button" disabled={!writable} onClick={()=>broadcast(room.stage,1,left+600000,room.chapter)}>+10</button>
 <button type="button" disabled={!writable} onClick={()=>broadcast(room.stage,2,0,room.chapter)}>{p('End day here','סיום היום כאן')}</button></form></details>}

 </details>
 {stage===1&&<>
 {lead&&!preview&&firstBoard}
 <article className="ko-panel"><h3>{p('After watching','אחרי הצפייה')}</h3>
 <FirstForm storage={storage+'first'} key={storage} solo={preview} send={a=>write(a[2]?'help':'idea',JSON.stringify(a),firstTarget,false)}/>
 </article>
 {(!lead||preview)&&firstBoard}
 </>}
 {stage===2&&<>
 {deck(chapter,flip,preview,[deckHe,setDeckHe])}
 <details><summary>{p('Add a question from this chapter','הוספת שאלה מהפרק הזה')}</summary><Draft mode="chapter" key={storage+'chapter'+chapter} storage={storage+'chapter'+chapter} solo={preview} label={p('What should we check?','מה צריך לבדוק?')} ready={!pending} submit={v=>write('help',chapters[chapter][he?1:0]+' · '+slide.ref+'\n'+v,'chapter-'+chapter,false)}/></details>
 {notes.filter(n=>n.target==='chapter-'+chapter&&(lead||n.actor===me)).map(entry)}
 {page!==undefined&&!preview&&<div className="night-tools">
 {lead&&<button disabled={!writable} onClick={()=>broadcast(stage,room.mode,left,chapter)}>{p('Show this chapter on student phones','הצגת הפרק הזה בטלפונים של התלמידים')}</button>}
 <button onClick={()=>flip(undefined)}>{p('Return to group chapter','חזרה לפרק של הקבוצה')}</button></div>}
 </>}
 {(stage===3||stage===6)&&<>
 {stage===6&&<article className="ko-panel"><h3>{p('Experiment board','לוח הניסויים')}</h3><p>{p('Define a hypothesis and a pass threshold. Report each iteration separately.','הגדירו השערה וסף הצלחה. דווחו כל ניסיון בנפרד.')}</p>
 {slice.filter(t=>lead||mine.includes(t)).map(t=><p key={t.id}><a href={'#test-'+t.id}>{t.title}</a> · {find('review',t.id)?.value||(!t.members.length?p('Needs owner','מחכה לשיבוץ'):find('report',t.id)?p('Review','ממתין לסקירה'):p('Assigned','שובץ'))}</p>)}</article>}
 {stage===3&&!lead&&mine.length>0&&<div className="night-tools">{mine.map(t=><a key={t.id} href={'#test-'+t.id}>{p('My question','השאלה שלי')} · {t.title}</a>)}</div>}
 {stage===3&&<a href={game.manual} target="_blank" rel="noreferrer">{p('Check the official English source','בדיקה במקור הרשמי באנגלית')} ↗</a>}
 {!preview&&lead&&tools(stage)}
 {preview&&stage===3&&<label>{p('Try a question as a student','בחרו שאלה ונסו לענות כתלמידים')}<select value={selectedTopic} onChange={e=>chooseTopic(+e.target.value)}>{questions.map(([n],i)=><option key={n} value={i}>{n}</option>)}</select></label>}
 {lead&&!preview&&<p>{slice.length?p('Reports received','דיווחים שהתקבלו')+' · '+slice.filter(x=>find('report',x.id)).length+'/'+slice.length:p('No assignments yet. Add the first one above.','עדיין אין שיבוץ. התחילו בשיבוץ הראשון למעלה.')}</p>}
 {lead&&!preview&&<details><summary>{p('Check assignments','בדיקת שיבוצים')} · {slice.length}</summary>
 <p>{p('Directory includes mentors. Check who is present before assigning.','הרשימה כוללת גם מנטורים. בדקו מי נמצא לפני השיבוץ.')}</p>
 {people.filter(x=>!/(^|[\s_-])qa([\s_-]|$)/i.test(x.display_name)||slice.some(t=>t.members.includes(x.id))).map(x=>{const a=slice.filter(t=>t.members.includes(x.id));return <p key={x.id}>{x.display_name} · {a.length>1?'⚠ ':''}{a.map(t=>t.title).join(' / ')||p('Unassigned','ללא שיבוץ')}</p>})}</details>}
 {stage===3&&!preview&&slice.filter(x=>!mine.includes(x)).map(x=>{
 let draft=''
 try{draft=localStorage.getItem(storage+x.id)||''}catch{}
 return draft?<details key={x.id}><summary>{p('Your draft from a previous group','טיוטה שלך מקבוצה קודמת')} · {x.title}</summary><p>{p('Copy before leaving this device.','העתיקו לפני עזיבת המכשיר.')}</p><textarea readOnly value={draft}/></details>:null
 })}
 {!lead&&!mine.length&&<p>{p('No assignment yet. Ask a lead to add you.','עדיין אין שיבוץ. פנו לראש צוות להצטרפות.')}</p>}
 {[...mine,...slice.filter(x=>!mine.includes(x)&&lead)].map(x=><article id={"test-"+x.id} className="ko-panel" key={x.id}>
 <small>{mine.includes(x)?p('My assignment','השיבוץ שלי'):x.members.length?p('Assigned','שובץ'):p('Draft · unassigned','טיוטה ללא שיבוץ')}</small>
 <h3>{x.title}</h3>
 {x.members.length>0&&<p><b>{p('Leader','מוביל')} · {name(x.members[0])}</b>{x.members.length>1&&<>　{p('Members','משתתפים')} · {x.members.slice(1).map(name).join(' / ')}</>}</p>}
 <p style={{whiteSpace:'pre-wrap'}}>{x.goal}</p>{x.link&&<Link to={x.link}>{p('Open project task','פתיחת המשימה בפרויקט')}</Link>}
 {(lead||mine.includes(x))&&<Draft mode={stage===3?'finding':'result'} solo={preview} key={storage+x.id} storage={storage+x.id} ready={!pending} label={stage===3?p('Finding · cite rule and page. What must we test?','ממצא · ציינו חוק ועמוד. מה צריך לבדוק?'):p('Conditions, target, measured outcome and evidence link','תנאים, יעד, תוצאה בפועל וקישור לתיעוד')} submit={(s,h)=>write(h?'help':'report',s,x.id,false)}/>}
 {stage===6&&<Measurement practice={practice} lines={lines} source={x.source} target={x.id} version={version} lead={lead} canReport={mine.includes(x)||lead} disabled={!writable} submit={(kind,v)=>write(kind,v,x.id,kind==='model')}/>}
 {notes.filter(n=>n.target===x.id).map(entry)}
 {lead&&stage===6&&review(x.id,true)}</article>)}
 {stage===3&&lead&&<details><summary>{p('Questions for analysis','שאלות לניתוח')} · {openQuestions.length}</summary>{openQuestions.map(entry)}</details>}
 {stage===3&&<details><summary>{p('Questions by topic','שאלות לפי תחום')}</summary>{prompts(p,practice).map(([t,q])=><p key={t}><b>{t}</b> · {q}</p>)}</details>}
 </>}
 {(stage===4||stage===5)&&<>
 {stage===4&&<details className="ko-panel"><summary>{p('Game analysis · scoring, penalties and limits','תמונת המשחק · ניקוד, עבירות ומגבלות')} · {openQuestions.length} {p('open questions','שאלות פתוחות')}</summary>
 {[9,10,11,12].map(i=><article key={i}><h3>{chapters[i][he?1:0]}</h3><p>{game.slides[i].state==='open'?p('Pending review','טרם נבדק'):he?game.slides[i].he:game.slides[i].en}</p><a target="_blank" rel="noreferrer" href={game.manual}>{game.slides[i].ref||p('Official source','מקור רשמי')}</a></article>)}</details>}
 <StrategyLab key={storage+stage} storage={storage} practice={practice} version={version} lines={lines} ready={!pending} preview={preview} tests={items.filter(t=>t.prototype)} submit={body=>write('model',body,'',false)} plan={lead&&!preview?plan:undefined} compare={stage===5} present={lead?text=>{sendToScreen(text);if(!screen)expand(true)}:undefined}/>
 {audience&&<button onClick={()=>sendToScreen('')}>{p('Remove audience estimate','הסרת האומדן מההקרנה')}</button>}
 </>}
 {stage===4&&<>{lead&&<details><summary>{p('First impressions','תובנות אחרי הצפייה')}</summary>{firstBoard}</details>}<details><summary>{p('Evidence and questions','ממצאים ושאלות')} · {notes.length}</summary>{notes.map(entry)}</details>
 <details className="ko-panel"><summary>{p('Compare scenarios','השוואת תרחישים')}</summary>
 <p>{p('Try a fast cycle, then a slower reliable one. Change the example numbers to your estimates. Compare expected points.','נסו מחזור מהיר ואז מחזור איטי ואמין יותר. החליפו את מספרי הדוגמה באומדנים שלכם והשוו את הניקוד הצפוי.')}</p>
 <div className="night-tools">{[[10,60],[12,90]].map(([seconds,chance],i)=><button key={i} type="button" onClick={()=>change([60,seconds,chance,1,0,0,0])}>{p('Example','דוגמה')} · {seconds}s · {chance}%</button>)}</div>
 <form onSubmit={async e=>{e.preventDefault();const f=e.currentTarget,d=new FormData(f);if(expected&&await write('scenario',[d.get('type'),d.get('role'),scenario.map((n,i)=>[p('Time','זמן'),p('Cycle','מחזור'),p('Success %','הצלחה באחוזים'),p('Points','ניקוד'),p('Bonus','בונוס'),p('Delay','עיכוב'),p('Limit','מגבלה')][i]+' '+n).join(' · '),expected.score+' pts'].join(' · '),'',false))f.reset()}}>
 <label>{p('Stage','שלב')}<select name="type"><option>{p('Qualifications','מוקדמות')}</option><option>{p('Playoffs','פלייאוף')}</option></select></label>
 <label>{p('Our role, partners, defense and alternatives we give up','התפקיד שלנו, שותפים, הגנה ועל מה מוותרים')}<textarea name="role" required maxLength={700}/></label>
 <div className="night-grid">{[p('Seconds','שניות'),p('Cycle (s)','מחזור בשניות'),p('Success %','הצלחה באחוזים'),p('Points per success','נקודות להצלחה'),p('Fixed bonus','בונוס קבוע'),p('Lost seconds','שניות אבודות'),p('Attempt cap (0 = none)','מגבלת ניסיונות (0 ללא)')].map((n,i)=><label key={n}>{n}<input required type="number" step="any" min="0" value={Number.isFinite(scenario[i])?scenario[i]:''} onChange={e=>change(scenario.map((a,j)=>i===j?e.target.valueAsNumber:a))}/></label>)}</div>
 <b>{p('Expected points','צפי נקודות')} · {expected?.score??'—'}</b><button disabled={!writable||!expected}>{preview?p('Try this estimate','ניסיון עם האומדן הזה'):p('Share estimate','שיתוף אומדן')}</button></form></details>
 {lines.filter(x=>x.kind==='scenario').map(entry)}
 {lead&&<details><summary>{p('Approve a strategy revision','אישור גרסת אסטרטגיה')} · {versions.length}</summary>
 <form onSubmit={async e=>{e.preventDefault();const f=e.currentTarget;if(await write('approval',String(new FormData(f).get('a'))))f.reset()}}><label>{p('Goals, evidence, tradeoffs and unresolved risks','מטרות, ראיות, ויתורים וסיכונים פתוחים')}<textarea name="a" maxLength={1500} required/></label><button disabled={!writable}>{p('Approve and retain earlier versions','אישור ושמירת הגרסאות הקודמות')}</button></form></details>}</>}
 {[4,5,7].includes(stage)&&versions.map((x,i)=><p key={x.id}><b>{p('Strategy','אסטרטגיה')} v{versions.length-i} · {x.version}</b> {x.value}{x.version!==version?' ⚠':''}</p>)}
 {stage===5&&<article className="ko-panel"><p>{p('Higher is better. All options use the same current weights.','ציון גבוה עדיף. כל החלופות מחושבות לפי אותם משקלים עדכניים.')}</p>
 {lead&&<details><summary>{p('Team weights','משקלים משותפים')} · {weights.join(' / ')}</summary><form key={weights.join()} onSubmit={e=>{e.preventDefault();const a=new FormData(e.currentTarget).getAll('n').map(Number);if(a.some(Boolean))void write('weights',a.join());else alert(p('Set a positive weight','בחרו לפחות משקל חיובי אחד'))}}>{numberInputs(labels,weights,100)}<button disabled={!writable}>{p('Update comparison','עדכון ההשוואה')}</button></form></details>}
 <form onSubmit={async e=>{e.preventDefault();const f=e.currentTarget,d=new FormData(f);if(await write('option',d.getAll('n').join()+'\n'+d.get('name'),'',false))f.reset()}}>
 <label>{p('Design, rationale and optional photo, sketch or CAD link','חלופה, נימוק וקישור אופציונלי לתמונה, סקיצה או CAD')}<textarea required name="name" maxLength={900}/></label><b>{p('Rate 0–10','דירוג 0–10')}</b>{numberInputs(labels,labels.map(()=>5),10)}
 <button disabled={!writable}>{preview?p('Add to my comparison','הוספה להשוואה אישית'):p('Share for comparison','שיתוף להשוואה')}</button></form>
 {lines.filter(x=>x.kind==='option').map(entry)}</article>}
 {stage===6&&<details><summary>{p('Risks marked for testing','סיכונים שסומנו לניסוי')}</summary>{lines.filter(x=>x.kind==='review'&&x.value.includes('⚑')&&find('review',x.target)===x).map(x=><p key={x.id}>{lines.find(y=>y.id===x.target)?.value} · {x.value}</p>)}</details>}
 {stage===7&&<>{recap}<details><summary>{p('Plans and references','חלופות ומקורות')}</summary>{models(lines).map(({x,a})=><p key={x.id}>{a.name} · {a.ref} · {x.version}</p>)}</details><article className="ko-panel"><h3>{p('Session log','יומן המפגש')}</h3>

 <h4>{p('Open questions','שאלות פתוחות')} · {openQuestions.length}</h4>
 {openQuestions.map(entry)}
 <button onClick={()=>download('G3-'+game.season+'-session.txt',lines.filter(x=>x.kind!=='room').reverse().map(x=>[x.kind,x.version,items.find(t=>t.id===x.target)?.title||x.target,x.value].join(' · ')).join('\n'),'text/plain;charset=utf-8')}>{p('Download session log','הורדת יומן המפגש')}</button></article></>}
 {!preview&&stage!==3&&stage!==6&&tools(stage)}
 {(lead||preview)&&<footer className="sg-next">
 {preview&&<button aria-pressed={false} onClick={()=>stage===1?follow():show(stage-1)}>{p('Back','חזרה')}</button>}
 {!preview&&<span>{stage===3||stage===6?p('Reports','דיווחים')+' · '+slice.filter(x=>find('report',x.id)).length+'/'+slice.length:p('Only continue when the group is ready.','המשיכו כשהקבוצה מוכנה.')}</span>}
 {nextButton}</footer>}
 {stage>=2&&<details><summary>G3 Assist · {p('Prepare a question','הכנת שאלה')}</summary><p>{p('Internet required. Review before sending. Verify against the manual.','נדרש אינטרנט. בדקו לפני שליחה ואמתו מול ספר החוקים.')}</p><div className="night-tools">{[p('Explain a rule and cite its source','הסבר חוק עם מקור'),p('Challenge a design assumption','זהה חולשה בהנחת תכנון'),p('Propose a measurable test','הצע ניסוי עם מדד הצלחה')].map(q=><a key={q} target="_blank" rel="noreferrer" href={'/assistant?season='+game.season+'&question='+encodeURIComponent(game.season+' · '+q+' · '+step[0]+' · '+(showingDeck?slide.ref:''))}>{q} ↗</a>)}</div></details>}
 {!practice&&!preview&&stage>=3&&<details><summary>{p('Related tools','כלים נוספים')}</summary><div className="night-tools">{[['/knowledge','FRC Knowledge'],['/assistant','G3 Assist'],['/engineering/mechanical',p('Calculators','מחשבונים')],['/engineering/cad','CAD Mentor'],['/robot-build/studio','Studio'],['/tools',p('Tools and inventory','כלים ומלאי')],['/robot-build',p('Robot build','בניית רובוט')]].slice(0,stage<5?2:7).map(([url,title])=><Link key={url} to={url}>{title} ↗</Link>)}</div></details>}
 </section>
}
