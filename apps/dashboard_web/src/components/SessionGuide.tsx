import {useState,useEffect,useRef,type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import {Link} from 'react-router-dom'
import {useLocalization} from '../lib/localization'
import {journey,clockState,marker,prompts,vector,type RecordLine} from '../lib/sessionGuide'
import {estimate,weighted,chapters,download,type Game} from '../lib/kickoffNight'
import './sessionGuide.css'

type Work={id:string;title:string;goal:string;members:string[];prototype:boolean;link?:string}
type Props={scope:string;me:string;lead:boolean;ready:boolean;practice:boolean;game:Game;version:string;
 people:{id:string;display_name:string}[];items:Work[];lines:RecordLine[];
 post:(control:boolean,body:string)=>Promise<boolean>;deck:(chapter:number,change:(n:number)=>void)=>ReactNode;
 plan:(line:RecordLine)=>void;tools:(stage:number)=>ReactNode}
function Draft({storage,label,ready,submit}:{storage:string;label:string;ready:boolean;submit?:(s:string,help:boolean)=>Promise<boolean>}){
 const {pick:p}=useLocalization()
 const [text,set]=useState(()=>{try{return localStorage.getItem(storage)||''}catch{return ''}})
 const [error,fail]=useState(false),[conflict,warn]=useState(false),[saved,done]=useState(false)
 const last=useRef(text)
 useEffect(()=>{const listen=(e:StorageEvent)=>{if(e.key===storage&&e.newValue!==last.current)warn(true)}
 window.addEventListener('storage',listen);return()=>window.removeEventListener('storage',listen)},[storage])
 function edit(v:string){
 set(v);done(false)
 try{if((localStorage.getItem(storage)||'')!==last.current){warn(true);return}
 if(v)localStorage.setItem(storage,v);else localStorage.removeItem(storage)
 last.current=v;fail(false)}catch{fail(true)}
 }
 async function send(help:boolean){
 if(!submit||!text.trim())return
 const sent=text
 if(await submit(sent,help)&&last.current===sent&&!error){edit('');done(true)}
 }
 return <div><label>{label}<textarea maxLength={1350} rows={3} value={text} onChange={e=>edit(e.target.value)}/></label>
 <small role="status">{conflict?p('Draft changed elsewhere. Copy your text before reloading.','הטיוטה השתנתה בחלון אחר. העתיקו את הטקסט לפני רענון.'):error?p('Local save failed. Copy before leaving.','השמירה נכשלה. העתיקו לפני יציאה.'):saved?p('Shared','שותף עם הקבוצה'):p('Draft on this browser only. Clear it on shared devices.','טיוטה בדפדפן הזה בלבד. מחקו בסיום במכשיר משותף.')}</small>
 <div className="night-tools">{submit&&<><button disabled={!ready||!text.trim()} onClick={()=>send(false)}>{p('Share with team','שיתוף עם הקבוצה')}</button><button disabled={!ready||!text.trim()} onClick={()=>send(true)}>{p('Ask mentors on board','בקשת עזרה בלוח')}</button></>}
 {text&&<button onClick={()=>edit('')}>{p('Clear draft','מחיקת טיוטה')}</button>}</div></div>
}
export default function SessionGuide({scope,me,lead,ready,practice,game,version,people,items,lines,post,deck,tools,plan}:Props){
 const {pick:p}=useLocalization(),he=p('en','he')==='he'
 const steps=journey(p,practice),find=(kind:string,target='')=>lines.find(r=>r.kind===kind&&r.target===target)
 const room=clockState(find('room')?.value||'')
 const [local,browse]=useState<number>(),[page,flip]=useState<number>(),[now,tick]=useState(Date.now),[screen,project]=useState<Window|null>(null),[blocked,block]=useState(false)
 const stage=local??room.stage,chapter=page??(stage===room.stage?room.chapter:stage===1?1:stage===2?3:0)
 const [inline,expand]=useState(false)
 const [displayCanvas,display]=useState<HTMLCanvasElement|null>(null)
 useEffect(()=>{if(!displayCanvas||chapter!==3||(!screen&&!inline))return;const mirror=setInterval(()=>{const c=document.querySelector<HTMLCanvasElement>('.sg .night-canvas canvas');if(!c||!c.width||!c.height)return;displayCanvas.width=c.width;displayCanvas.height=c.height;displayCanvas.getContext('2d')?.drawImage(c,0,0)},160);return()=>clearInterval(mirror)},[displayCanvas,chapter,screen,inline])
 const [pending,wait]=useState(false),lock=useRef(false)
 if(!practice&&!game.geometry)steps[2]=[steps[2][0],p('Open official resources. Confirm field dimensions before planning a route.','פתחו את המקורות הרשמיים. אמתו את מידות המגרש לפני תכנון מסלול.'),p('Field pending. Read the official source and write down one question about movement.','המגרש בהכנה. קראו את המקור הרשמי ורשמו שאלה אחת על תנועה.')]
 const step=steps[stage],left=room.mode===1?Math.max(0,room.end-Math.max(now,Date.now())):room.remaining
 useEffect(()=>{const t=setInterval(()=>{if(room.end>Date.now()-1500)tick(Date.now());if(screen?.closed)project(null)},1000);return()=>clearInterval(t)},[screen,room.end])
 useEffect(()=>()=>{screen?.close()},[screen])
 const writable=ready&&!pending
 async function write(kind:string,value:string,target='',control=true){
 if(lock.current||!ready||!value.trim()||(control&&!lead))return false
 lock.current=true;wait(true)
 try{return await post(control,marker+JSON.stringify([kind,target,value,version]))}finally{lock.current=false;wait(false)}
 }
 async function broadcast(n:number,mode=0,ms=0,c=n===1?1:n===2?3:0){
 if(await write('room',[n,mode,mode===1?Date.now()+ms:0,ms,c].join('|'))){browse(undefined);flip(undefined)}
 }
 const follow=()=>{browse(undefined);flip(undefined)}
 const timer=room.mode===2?p('Day closed','היום הסתיים'):left?Math.ceil(left/60000)+' '+p('min','דק׳')+(room.mode?'':p(' · paused',' · בהפסקה')):room.mode?p('Time to check in','זמן לסיכום ביניים'):''
 const storage=scope+':'+me+':'+version+':'
 const name=(id:string)=>people.find(j=>j.id===id)?.display_name||p('Team member','חבר קבוצה')
 const slice=items.filter(x=>x.prototype===(stage===6))
 const mine=slice.filter(x=>x.members.includes(me))
 const weights=vector(find('weights')?.value||'')
 const labels=[p('Scoring','ניקוד'),p('Reliability','אמינות'),p('Speed of build','זמן בנייה'),p('Lightness','משקל נמוך'),p('Software simplicity','פשטות תוכנה'),p('Serviceability','תחזוקה'),p('Affordability','עלות נמוכה')]
 const numberInputs=(names:string[],values:number[],max:number)=><div className="night-grid">{names.map((n,i)=><label key={n}>{n}<input name="n" required type="number" min="0" max={max} defaultValue={values[i]}/></label>)}</div>
 const [scenario,change]=useState([60,10,80,1,0,0,0])
 const expected=estimate(scenario[0],scenario[1],scenario[2],scenario[3],scenario[4],scenario[5],scenario[6])
 const slide=game.slides[chapter]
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
 return <article className="ko-panel" key={x.id}><small>{name(x.actor)} · {x.kind==='help'?p('Help requested','בקשת עזרה'):x.kind==='scenario'?p('Estimate','אומדן'):x.version}</small>
 {x.version!==version&&<strong> · {p('Recheck against current revision','בדקו מול הגרסה החדשה')}</strong>}
 {option&&<h3>{weighted(scores,weights.map(n=>n/10))??'—'} / 10</h3>}
 <p dir="auto">{option?x.value.slice(x.value.indexOf('\n')+1):x.value}</p>
 {option&&<small>{labels.map((l,i)=>l+' '+(scores[i]??'—')).join(' · ')}</small>}
 {review(x.id)}
 {lead&&<button disabled={!writable} onClick={()=>plan(x)}>{p('Plan a test from this','תכנון ניסוי מכאן')}</button>}</article>
 }
 const notes=lines.filter(x=>['idea','report','help'].includes(x.kind))
 const show=(i:number)=>{browse(i);flip(undefined)}
 const paused=room.mode===2
 return <section className="sg">
 <header><div><small>{practice?'REBUILT · 2026':'G3 · 2027'} / {lead?p('Facilitator','מנחה'):p('Student','תלמיד')} · {stage+1}/8</small>
 <h2>{step[0]}</h2><p>{step[lead?1:2]}</p>
 {lead&&<p><b>{p('Students','התלמידים')} · </b>{step[2]}</p>}</div>
 <aside><b>{p('Together now','עכשיו בקבוצה')} · {steps[room.stage][0]}</b><span>{timer}</span>
 {local!==undefined||page!==undefined?<button onClick={follow}>{p('Rejoin group','חזרה לשלב הקבוצתי')}</button>:null}
 {lead&&<button disabled={!writable} onClick={()=>broadcast(local!==undefined||page!==undefined||paused?stage:Math.min(7,stage+1),stage===7&&local===undefined&&!paused?2:0,0,local!==undefined||page!==undefined||paused?chapter:stage===0?1:stage===1?3:0)}>{paused?p('Resume together','המשך יחד'):local!==undefined||page!==undefined?p('Show this to everyone','הצגה לכולם'):stage===7?p('End day','סיום היום'):p('Move everyone to ','מעבר משותף אל ')+steps[stage+1][0]}</button>}</aside></header>
 <div className="night-tools"><label>{p('Browse independently','עיון עצמאי')}<select value={stage} onChange={e=>show(+e.target.value)}>{steps.map(([t],i)=><option value={i} key={i}>{i+1} · {t}</option>)}</select></label>
 {lead&&<button onClick={()=>{if(screen){screen.focus();return}const w=window.open('','_blank','popup,width=1200,height=760');block(!w);if(w){w.document.title='G3 · '+game.season;w.document.body.style.margin='0';project(w)}}}>{p('Open projector','פתיחת מקרן')} ↗</button>}
 {lead&&<button onClick={()=>expand(true)}>{p('Present here','הקרנה במסך הזה')}</button>}
 {blocked&&<span role="alert">{p('Allow popups for the projector','אפשרו חלונות קופצים למקרן')}</span>}</div>
 {(inline||screen&&!screen.closed)&&createPortal(<main dir={he?'rtl':'ltr'} style={{...(inline?{position:'fixed' as const,inset:0,zIndex:2147483647,overflow:'auto'}:{}),boxSizing:'border-box',minHeight:'100vh',background:'linear-gradient(125deg,#200e27,#680840)',padding:'7vw',font:'3vw/1.4 system-ui',color:'white'}}>{inline&&<div style={{display:'flex',gap:15}}><button onClick={()=>expand(false)}>{p('Exit','יציאה')}</button>{(stage===1||stage===2)&&<><button disabled={!chapter} onClick={()=>flip(chapter-1)}>{p('Back','הקודם')}</button><button disabled={chapter===13} onClick={()=>flip(chapter+1)}>{p('Next','הבא')}</button></>}</div>}<strong style={{color:'#ffbade'}}>G3 · {game.season} / {step[0]} · {timer}</strong>
 {stage===1||stage===2?<><h1 style={{fontSize:'4vw',margin:0}}>{chapters[chapter][+he]}</h1>{chapter===3&&game.geometry?<canvas ref={display} style={{width:'100%',height:'60vh',objectFit:'contain'}}/>:<p>{slide.state==='open'?step[2]:he?slide.he:slide.en}</p>}<small>{slide.ref}</small></>:<><h1>{step[0]}</h1><p>{step[2]}</p></>}</main>,inline?document.body:screen!.document.body)}
 {lead&&<details><summary>{p('Timing & end of day','זמן לדיון וסיום היום')}</summary><p>{p('Optional. The group never advances automatically.','לבחירתכם. הזמן לא מעביר את הקבוצה אוטומטית.')}</p>
 <form className="night-tools" onSubmit={e=>{e.preventDefault();void broadcast(room.stage,1,60000*Number(new FormData(e.currentTarget).get('minutes')),room.chapter)}}><label>{p('Minutes','דקות')}<input type="number" min={1} max={1440} required name="minutes" defaultValue={stage===3?75:60}/></label><button disabled={!writable}>{p('Start timer','התחלת מדידה')}</button>
 <button type="button" disabled={!writable||!left} onClick={()=>broadcast(room.stage,room.mode?0:1,left,room.chapter)}>{room.mode?p('Pause','עצירה'):p('Resume','המשך')}</button>
 <button type="button" disabled={!writable} onClick={()=>broadcast(room.stage,1,left+600000,room.chapter)}>+10</button>
 <button type="button" disabled={!writable} onClick={()=>broadcast(room.stage,2,0,room.chapter)}>{p('End day here','סיום היום כאן')}</button></form></details>}

 {stage===0&&<article className="ko-panel"><h3>{p('Tonight','הערב')}</h3><p>{p('Watch → explore → split into groups → agree on first tests. Leave strategy open for tomorrow.','צופים יחד ← מכירים את המגרש ← מתחלקים לקבוצות ← קובעים ניסויים ראשונים. את האסטרטגיה ממשיכים מחר.')}</p>
 <p>{practice?p('The 2026 field and chapters are included. For a short run try one question and one test.','המגרש והפרקים של 2026 כבר כאן. בחזרה קצרה תרגלו שאלה אחת וניסוי אחד.'):p('After reveal an admin publishes reviewed material once. Start with official resources.','אחרי החשיפה מנהל מפרסם את החומר הבדוק פעם אחת. התחילו מהמקורות הרשמיים.')}</p>
 <button onClick={()=>show(1)}>{p('Preview the game','צפייה במשחק')}</button> {lead&&<button onClick={()=>show(3)}>{p('Prepare groups','הכנת קבוצות')}</button>}</article>}
 {stage===1&&<article className="ko-panel"><a href={game.video} target="_blank" rel="noreferrer">{p('Open official video or game page','פתיחת הסרטון או דף המשחק הרשמי')} ↗</a><Draft key={storage} storage={storage+'first'} label={p('My first idea and question','הרעיון והשאלה שלי')} ready={writable} submit={(v,h)=>write(h?'help':'idea',v,'',false)}/></article>}
 {(stage===1||stage===2)&&deck(chapter,flip)}
 {(stage===3||stage===6)&&<>
 {stage===6&&<article className="ko-panel"><h3>{p('Experiment board','לוח הניסויים')}</h3><p>{p('Define a hypothesis and a pass threshold. Report each iteration separately.','הגדירו השערה וסף הצלחה. דווחו כל ניסיון בנפרד.')}</p>
 {slice.map(t=><p key={t.id}><a href={'#test-'+t.id}>{t.title}</a> · {find('review',t.id)?.value||(!t.members.length?p('Needs owner','מחכה לשיבוץ'):find('report',t.id)?p('Review','ממתין לסקירה'):p('Assigned','שובץ'))}</p>)}</article>}
 {stage===3&&<a href={game.manual} target="_blank" rel="noreferrer">{p('Check the official English source','בדיקה במקור הרשמי באנגלית')} ↗</a>}
 {tools(stage)}
 {lead&&<details><summary>{p('Check assignments','בדיקת שיבוצים')} · {slice.length}</summary>
 <p>{p('Directory includes mentors. Check who is present before assigning.','הרשימה כוללת גם מנטורים. בדקו מי נמצא לפני השיבוץ.')}</p>
 {people.map(x=>{const a=slice.filter(t=>t.members.includes(x.id));return <p key={x.id}>{x.display_name} · {a.length>1?'⚠ ':''}{a.map(t=>t.title).join(' / ')||p('Unassigned','ללא שיבוץ')}</p>})}</details>}
 {!lead&&!mine.length&&<p>{p('No assignment yet. Ask a lead to add you.','עדיין אין שיבוץ. פנו לראש צוות להצטרפות.')}</p>}
 {[...mine,...slice.filter(x=>!mine.includes(x)&&lead)].map(x=><article id={"test-"+x.id} className="ko-panel" key={x.id}>
 <small>{mine.includes(x)?p('My assignment','השיבוץ שלי'):x.members.length?x.members.map(name).join(' · '):p('Draft · unassigned','טיוטה ללא שיבוץ')}</small>
 <h3>{x.title}</h3><p>{x.goal}</p>{x.link&&<Link to={x.link}>{p('Open project task','פתיחת המשימה בפרויקט')}</Link>}
 {(lead||mine.includes(x))&&<Draft key={storage+x.id} storage={storage+x.id} ready={writable} label={stage===3?p('Finding or uncertainty · cite rule and page. What must we test?','ממצא או שאלה · ציינו חוק ועמוד. מה צריך לבדוק?'):p('Conditions, target, measured outcome and evidence link','תנאים, יעד, תוצאה בפועל וקישור לתיעוד')} submit={(s,h)=>write(h?'help':'report',s,x.id,false)}/>}
 {notes.filter(n=>n.target===x.id).map(entry)}
 {lead&&stage===6&&review(x.id,true)}</article>)}
 {stage===3&&<details><summary>{p('Questions by topic','שאלות לפי תחום')}</summary>{prompts(p,practice).map(([t,q])=><p key={t}><b>{t}</b> · {q}</p>)}</details>}
 </>}
 {stage===4&&<><details open><summary>{p('Evidence and questions','ממצאים ושאלות')} · {notes.length}</summary>{notes.map(entry)}</details>
 <article className="ko-panel"><h3>{p('Compare scenarios','השוואת תרחישים')}</h3>
 <form onSubmit={async e=>{e.preventDefault();const f=e.currentTarget,d=new FormData(f);if(expected&&await write('scenario',[d.get('type'),d.get('role'),scenario.join(' / '),expected.score+' pts'].join(' · '),'',false))f.reset()}}>
 <label>{p('Stage','שלב')}<select name="type"><option>{p('Qualifications','מוקדמות')}</option><option>{p('Playoffs','פלייאוף')}</option></select></label>
 <label>{p('Our role, partners, defense and alternatives we give up','התפקיד שלנו, שותפים, הגנה ועל מה מוותרים')}<textarea name="role" required maxLength={700}/></label>
 <div className="night-grid">{[p('Seconds','שניות'),p('Cycle (s)','מחזור בשניות'),p('Success %','הצלחה באחוזים'),p('Points per success','נקודות להצלחה'),p('Fixed bonus','בונוס קבוע'),p('Lost seconds','שניות אבודות'),p('Attempt cap (0 = none)','מגבלת ניסיונות (0 ללא)')].map((n,i)=><label key={n}>{n}<input required type="number" step="any" min="0" value={Number.isFinite(scenario[i])?scenario[i]:''} onChange={e=>change(scenario.map((a,j)=>i===j?e.target.valueAsNumber:a))}/></label>)}</div>
 <b>{p('Expected points','צפי נקודות')} · {expected?.score??'—'}</b><button disabled={!writable||!expected}>{p('Save estimate','שמירת אומדן')}</button></form></article>
 {lines.filter(x=>x.kind==='scenario').map(entry)}
 {lead&&<details><summary>{p('Approve a strategy revision','אישור גרסת אסטרטגיה')} · {versions.length}</summary>
 <form onSubmit={async e=>{e.preventDefault();const f=e.currentTarget;if(await write('approval',String(new FormData(f).get('a'))))f.reset()}}><label>{p('Goals, evidence, tradeoffs and unresolved risks','מטרות, ראיות, ויתורים וסיכונים פתוחים')}<textarea name="a" maxLength={1500} required/></label><button disabled={!writable}>{p('Approve and retain earlier versions','אישור ושמירת הגרסאות הקודמות')}</button></form></details>}</>}
 {[4,5,7].includes(stage)&&versions.map((x,i)=><p key={x.id}><b>{p('Strategy','אסטרטגיה')} v{versions.length-i} · {x.version}</b> {x.value}{x.version!==version?' ⚠':''}</p>)}
 {stage===5&&<article className="ko-panel"><p>{p('Higher is better. All options use the same current weights.','ציון גבוה עדיף. כל החלופות מחושבות לפי אותם משקלים עדכניים.')}</p>
 {lead&&<details><summary>{p('Team weights','משקלים משותפים')} · {weights.join(' / ')}</summary><form key={weights.join()} onSubmit={e=>{e.preventDefault();const a=new FormData(e.currentTarget).getAll('n').map(Number);if(a.some(Boolean))void write('weights',a.join());else alert(p('Set a positive weight','בחרו לפחות משקל חיובי אחד'))}}>{numberInputs(labels,weights,100)}<button disabled={!writable}>{p('Update comparison','עדכון ההשוואה')}</button></form></details>}
 <form onSubmit={async e=>{e.preventDefault();const f=e.currentTarget,d=new FormData(f);if(await write('option',d.getAll('n').join()+'\n'+d.get('name'),'',false))f.reset()}}>
 <label>{p('Design, rationale and optional photo, sketch or CAD link','חלופה, נימוק וקישור אופציונלי לתמונה, סקיצה או CAD')}<textarea required name="name" maxLength={900}/></label><b>{p('Rate 0–10','דירוג 0–10')}</b>{numberInputs(labels,labels.map(()=>5),10)}
 <button disabled={!writable}>{p('Add to comparison','הוספה להשוואה')}</button></form>
 {lines.filter(x=>x.kind==='option').map(entry)}</article>}
 {stage===6&&<details><summary>{p('Risks marked for testing','סיכונים שסומנו לניסוי')}</summary>{lines.filter(x=>x.kind==='review'&&x.value.includes('⚑')&&find('review',x.target)===x).map(x=><p key={x.id}>{lines.find(y=>y.id===x.target)?.value} · {x.value}</p>)}</details>}
 {stage===7&&<article className="ko-panel"><h3>{p('Review together','סיכום משותף')}</h3>
 {items.map(t=><p key={t.id}>{t.title} · {t.members.map(name).join(', ')} · {find('review',t.id)?.value||find('report',t.id)?.value||p('Pending','ממתין')}{t.link&&<Link to={t.link}> ↗</Link>}</p>)}
 {notes.filter(n=>n.kind==='help'&&!find('review',n.id)).map(entry)}
 <button onClick={()=>download('G3-'+game.season+'-session.txt',lines.filter(x=>x.kind!=='room').reverse().map(x=>[x.kind,x.version,items.find(t=>t.id===x.target)?.title||x.target,x.value].join(' · ')).join('\n'),'text/plain;charset=utf-8')}>{p('Download session log','הורדת יומן המפגש')}</button></article>}
 {stage!==3&&stage!==6&&tools(stage)}
 {stage<7&&<button onClick={()=>{show(stage+1);document.querySelector('.sg')?.scrollIntoView()}}>{p('Explore next step','עיון בשלב הבא')} · {steps[stage+1][0]}</button>}
 {!practice&&stage>=3&&<div className="night-tools">{[['/knowledge','FRC Knowledge'],['/assistant','G3 Assist'],['/engineering/mechanical',p('Calculators','מחשבונים')],['/engineering/cad','CAD Mentor'],['/robot-build/studio','Studio'],['/tools',p('Tools and inventory','כלים ומלאי')],['/robot-build',p('Robot build','בניית רובוט')]].slice(0,stage<5?2:7).map(([url,title])=><Link key={url} to={url}>{title} ↗</Link>)}</div>}
 </section>
}
