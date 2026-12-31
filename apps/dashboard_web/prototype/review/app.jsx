import React,{useEffect,useRef,useState} from 'react'

import Cards from './Cards'
import {initial,forecast,seedRows,teams,people as fallbackPeople,projects as fallbackProjects,date,num} from './data'

const key='g3-review-6740-v1'
const uid=()=>crypto.randomUUID(),read=()=>{try{return JSON.parse(localStorage.getItem(key))||initial()}catch{return initial()}}
const short=n=>date(n).slice(5).split('-').reverse().join('.')
const palette=['#6f4acc','#087e75','#3772c9','#be5909','#5156bb','#b00067','#1c7a5a','#91408b','#096e86']
function Dialog({children,close,label}){
 const ref=useRef()
 useEffect(()=>{ref.current.showModal();return()=>ref.current?.close()},[])
 return <dialog aria-label={label} ref={ref} onCancel={e=>{e.preventDefault();close()}}><div className="row stick"><h2>{label}</h2><button aria-label="Close" onClick={close}>✕</button></div>{children}</dialog>
}
export default function App({live}){
 const people=live?.people??fallbackPeople,projects=live?.projects??fallbackProjects
 const today=live?num(new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jerusalem'}).format(new Date())):10
 const [db,set]=useState(()=>live?.db??read()),[undo,history]=useState([]),[ok,stored]=useState(true),[en,english]=useState(live?.en||false),[part,setPart]=useState(live?.part||'pdh'),[page,view]=useState(live?live.page:location.hash==='#gantt'?1:0),[student,role]=useState(live?!live.manager:false),[drawer,dialog]=useState(null),[draft,edit]=useState(null),[filter,team]=useState(''),[mode,layout]=useState(innerWidth<740?'agenda':'chart'),[zoom,scale]=useState(21),[fold,collapse]=useState([]),[week,move]=useState(live?0:7),[message,say]=useState(''),[mine,person]=useState(2),[preview,compare]=useState(null),[connect,link]=useState(''),[copy,choose]=useState([]),[anchor,setAnchor]=useState(date(0)),[full,expand]=useState(false)
 const wrap=useRef(),drag=useRef(),hold=useRef(false)
 const L=s=>String(s??'').split('|')[en?1:0]??s
 const rows=forecast(db.rows,db.off)
 function commit(next){if(live&&next.checks!==db.checks){set(next);return}if(live&&!live.save(next))return;history(h=>[db,...h].slice(0,24));set(next)}
 useEffect(()=>{live?.busy(!!drawer)},[drawer]);useEffect(()=>{if(live)return;document.documentElement.lang=en?'en':'he';document.documentElement.dir=en?'ltr':'rtl'},[en])
 useEffect(()=>{if(live)return;try{localStorage.setItem(key,JSON.stringify(db));stored(true)}catch{stored(false)}},[db])
 useEffect(()=>{if(live)return;const fn=()=>{view(location.hash==='#gantt'?1:0);expand(false)};window.addEventListener('hashchange',fn);return()=>window.removeEventListener('hashchange',fn)},[])
 function nav(i){view(i);if(!live)location.hash=i?'gantt':'cards';expand(false)}
 function close(){dialog(null);edit(null);compare(null);say('');link('')}
 function begin(r,patch={}){if(live?.blocked)return;
 const isNew=!r
 const v=r?db.rows.find(x=>x.id===r.id):{id:uid(),title:'',team:+filter||0,project:0,owner:0,start:week,len:4,progress:0,hours:0,goal:'',mile:false,parent:'',deps:[],actual:null}
 edit({...v,...patch});dialog('edit');say('');compare(null);link('')
 }
 const patch=obj=>{edit({...draft,...obj});say('');compare(null)}
 function propose(next){
 try{const calc=forecast(next.rows,next.off)
 const impact=calc.filter(x=>{const old=rows.find(r=>r.id===x.id);return !old||x.from!==old.from||x.to!==old.to||x.start!==old.start||x.len!==old.len})
 compare({next,impact});say('')
 }catch{say('אי אפשר לשמור תלות מעגלית או חסרה. הסירו את הקישור.|Circular or missing dependency. Remove the link.')}
 }
 function review(){
 if(!draft.title.trim()||db.rows.some(x=>x.id!==draft.id&&x.parent===draft.parent&&x.project===draft.project&&L(x.title).trim().toLowerCase()===L(draft.title).trim().toLowerCase()))return say('בחרו שם ייחודי לשלב.|Choose a unique phase name.')
 if(!Number.isFinite(draft.start)||draft.start< -365||draft.start>730||!Number.isInteger(draft.len)||draft.len<1||draft.len>365||draft.hours<0||draft.progress<0||draft.progress>100)return say('בדקו תאריך, משך, שעות ואחוזים.|Check date, duration, hours and progress.')
 const d={...draft,original:draft.original??draft.start+draft.len-1,actual:draft.progress===100?(draft.actual??today):null}
 if(d.actual!=null&&(!Number.isFinite(d.actual)||d.actual<d.start))return say('תאריך הסיום בפועל קודם להתחלה.|Actual finish precedes start.')
 const next={...db,rows:db.rows.some(x=>x.id===d.id)?db.rows.map(x=>x.id===d.id?d:x):[...db.rows,d]}
 propose(next)
 }
 function apply(){commit(preview.next);close();team('');collapse([])}
 function openTask(t){if(live?.blocked)return;if(drawer==='edit'&&JSON.stringify(draft)!==JSON.stringify(db.rows.find(x=>x.id===draft.id)))return say('אשרו את שינויי השלב לפני פתיחת משימה.|Review and apply phase changes before opening a task.');dialog('task');edit({...t});say('')}
 function saveTask(){
 if(!draft.title.trim()||!live&&db.tasks.some(t=>t.id!==draft.id&&t.title.trim().toLowerCase()===draft.title.trim().toLowerCase()))return say('משימה חסרה או כפולה|Missing or duplicate task')
 commit({...db,tasks:[...db.tasks.filter(t=>t.id!==draft.id),{...draft,refs:draft.refs.filter(id=>id!==draft.stage)}]});close()
 }
 function editDep(i,o){patch({deps:draft.deps.map((e,j)=>i===j?Object.assign(e.split(':'),o).join(':'):e)})}
 const rangeStart=Math.min(0,...rows.map(r=>r.start))-2,end=Math.max(46,...rows.map(r=>Math.max(r.to,r.start+r.len)))+4
 const span=end-rangeStart,w=span*zoom,labelWidth=innerWidth<740?144:234
 const assigned=t=>live||!student||t.owner===mine
 const shown=rows.filter(r=>(!filter||r.team===+filter)&&assigned(r))
 const visible=shown.filter(r=>!r.parent||!fold.includes(r.parent)||!shown.some(p=>p.id===r.parent)).flatMap(r=>r.parent&&shown.some(p=>p.id===r.parent)?[]:[r,...shown.filter(q=>q.parent===r.id&&!fold.includes(r.id))])
 const alerts=shown.filter(r=>r.late||live?.milestones.some(m=>m.id===r.milestone&&m.due_at&&date(r.to)>m.due_at.slice(0,10)))
 const loads=Array.from({length:people.length-1},(_,i)=>({owner:i+1,days:new Map()}))
 for(const r of rows)if(!r.actual&&r.owner&&r.hours)for(let i=r.from;i<=r.to;i++)if(!db.off.includes(i)){const a=loads[r.owner-1].days;a.set(i,(a.get(i)||0)+r.hours/r.len)}
 const over=loads.filter(x=>[...x.days.values()].some(n=>n>db.capacity)&&(live||!student||x.owner===mine))
 function pointer(e,r,type){
 if(student||r.actual!=null||connect||e.button!==0)return
 e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,type,r}
 }
 function release(e){
 const d=drag.current;drag.current=null
 if(!d)return
 const n=Math.round((e.clientX-d.x)/zoom);e.currentTarget.style.translate=''
 if(n){hold.current=true;begin(d.r,d.type==='move'?{start:d.r.start+n}:{len:Math.max(1,d.r.len+n)});setTimeout(()=>hold.current=false,180)}
 }
 function barOpen(r){
 if(hold.current)return
 if(connect){if(connect!==r.id&&!r.deps.some(x=>x.split(':')[0]===connect))begin(r,{deps:[...r.deps,connect+':FS:0']});else link('');return}
 begin(r)
 }
 const stageName=id=>L(rows.find(x=>x.id===id)?.title||'ללא שלב|Unassigned')
 const stageTasks=id=>db.tasks.filter(t=>t.stage===id||t.refs.includes(id))
 const selectOptions=list=>list.map((s,i)=><option key={i} value={i}>{L(s)}</option>)
 const field=(k,title,source)=><label>{L(title)}<select value={draft[k]} onChange={e=>patch({[k]:+e.target.value})}>{selectOptions(source)}</select></label>
 const agenda=shown.filter(r=>r.to>=week&&r.from<week+7).sort((a,b)=>a.from-b.from)
 const list=items=>items.map(r=><button className="entry" key={r.id} style={{borderInlineStartColor:palette[r.team]}} onClick={()=>begin(r)}><span><b>{r.mile?'◆ ':''}{L(r.title)}</b><small>{L(teams[r.team])} · {L(people[r.owner])} · {r.progress}%</small>{r.deps.length>0&&<small>{L('תלוי ב־|After ')}{r.deps.map(e=>stageName(e.split(':')[0])).join(', ')}</small>}</span><b dir="ltr">{short(r.from)} – {short(r.to)} {r.late?'⚠':''}</b></button>)
 function reset(kind){
 const use=kind==='copy'?seedRows.filter(x=>copy.includes(x.id)):kind==='blank'?[]:seedRows
 if(live){
 const chosen=use.map(r=>({...r,start:r.start+num(anchor),original:r.original+num(anchor),owner:0,project:0,progress:0,actual:null,deps:r.deps.filter(x=>use.some(y=>y.id===x.split(':')[0]))}))
 propose({...db,rows:chosen});move(num(anchor));return
 }
 const next=kind==='template'?initial():{...db,rows:use.map(r=>({...r,start:r.start+num(anchor),original:r.original+num(anchor),owner:0,progress:0,actual:null,deps:r.deps.filter(x=>copy.includes(x.split(':')[0]))})),off:[],tasks:db.tasks.map(t=>({...t,stage:'',refs:[]}))}
 commit({...next,checks:db.checks});team('');collapse([]);move(kind==='copy'?num(anchor):0);close()
 }
 return <div dir={en?"ltr":"rtl"} className={full?'full':''}><header><div className="brand"><b dir="ltr">G<b>3</b></b><span dir="ltr">6740 <small>ENGINEERING</small></span></div>
 <nav>{['רכיבים|Components','גאנט עונתי|Season Gantt'].map((t,i)=><button key={i} aria-pressed={page===i} onClick={()=>nav(i)}>{L(t)}</button>)}</nav>
 <button onClick={()=>english(!en)}>{en?'עברית':'EN'}</button></header>
 <main><div className="row intro"><div><div className="eyebrow">G3 &nbsp; / &nbsp; {page?'02':'01'} &nbsp; • &nbsp; 2027</div><h1>{L(page?'תוכנית העונה|Season plan':'ספריית רכיבים|Component library')}</h1></div>
 {live?<strong role="status">{live.status}</strong>:<div><strong>{L('אבטיפוס · נתוני דמה|Prototype · Sample data')}</strong><small role="status">{L(ok?'נשמר בדפדפן זה בלבד|Saved in this browser only':'זיכרון זמני בלבד · אין אחסון|Memory only · storage unavailable')}</small></div>}</div>
 <div hidden={page!==0}>{page===0&&<Cards live={live} {...{L,db,commit,part,setPart,student,openTask}}/>}</div>
 {page===1&&<><div className="tools">
 {!live&&<> <select aria-label="Role" value={student?'s':'m'} onChange={e=>{role(e.target.value==='s');layout(e.target.value==='s'?'agenda':'chart');link('');team('')}}><option value="m">{L('מנהל עונה|Season lead')}</option><option value="s">{L('תלמיד|Student')}</option></select></>}
 {!live&&student&&<select aria-label="Student" value={mine} onChange={e=>person(+e.target.value)}>{people.slice(1).map((n,i)=><option value={i+1} key={n}>{L(n)}</option>)}</select>}
 <select aria-label="Team" value={filter} onChange={e=>team(e.target.value)}><option value="">{L('כל הצוותים|All teams')}</option>{selectOptions(teams)}</select>
 {!student&&<><button className="primary" onClick={()=>begin()}>＋ {L('שלב|Phase')}</button>{(!live||!db.rows.length)&&<button onClick={()=>dialog('start')}>{L('תוכנית חדשה|New plan')}</button>}<button disabled={!undo.length} onClick={()=>{if(live&&!live.save(undo.at(-1)))return;set(undo.at(-1));history(undo.slice(0,-1));team('');collapse([])}}>↶ {L('ביטול פעולה|Undo')}</button></>}
 <button onClick={()=>expand(!full)}>{L(full?'חזרה|Exit':'⛶ הרחבה|⛶ Expand')}</button></div>
 <section className="surface board">
 <div className="row"><nav className="tabs">{[['chart','גאנט|Timeline'],['agenda','שבוע|Week'],['work','משימות|Tasks'],['risk','התראות|Alerts']].map(([id,t])=><button aria-pressed={mode===id} key={id} onClick={()=>layout(id)}>{L(t)} {id==='risk'&&alerts.length+over.length>0?'● '+(alerts.length+over.length):''}</button>)}</nav>
 {mode==='chart'&&<div className="cluster"><select aria-label="Zoom" value={zoom} onChange={e=>scale(+e.target.value)}>{[[36,'ימים|Days'],[21,'שבועות|Weeks'],[9,'חודשים|Months']].map(([n,t])=><option value={n} key={n}>{L(t)}</option>)}</select><button onClick={()=>wrap.current.scrollLeft=Math.max(0,(today-rangeStart)*zoom-60)}>{L('היום|Today')}</button></div>}</div>
 {mode==='chart'&&<><p>{L(connect?'לחצו על שלב היעד כדי להוסיף תלות. לחיצה חוזרת מבטלת.|Select the dependent bar. Select the source again to cancel.':student?'בחרו שלב לצפייה במשימות.|Open a phase for its tasks.':'לחצו לעריכה או גררו פס לשינוי תאריך. ↗ מחבר בין שלבים. קו מקווקו מציג תחזית שהשתנתה.|Click to edit or drag to move. ↗ links phases. Dashes mark shifted forecasts.')}</p>
 <div className="timeline" ref={wrap} dir="ltr"><div style={{width:w+labelWidth,'--label':labelWidth+'px','--unit':zoom+'px'}}>
 <div className="track axis"><b>{L('שלב · אחראי|Phase · owner')}</b><div>{Array.from({length:Math.ceil(span/(zoom===9?14:7))},(_,i)=>{const n=i*(zoom===9?14:7);return <small key={i} style={{left:n*zoom}}>{short(rangeStart+n)}</small>})}</div></div>
 <div className="grid" style={{marginLeft:labelWidth,width:w,height:visible.length*62}}>
 {db.off.map(n=><i key={n} className="off" style={{left:(n-rangeStart)*zoom,width:zoom}}/>)}
 <i className="today" style={{left:(today-rangeStart)*zoom}}/>
 <svg width={w} height={visible.length*62}><defs><marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6" fill="#64758d"/></marker></defs>{visible.flatMap((r,i)=>r.deps.map(e=>{const [id,t]=e.split(':'),j=visible.findIndex(p=>p.id===id);if(j<0)return null;const p=visible[j],x=(p.start-rangeStart+(t==='SS'?0:p.len))*zoom,y=j*62+31,u=(r.start-rangeStart+(t==='FF'?r.len:0))*zoom,v=i*62+31;return <path key={r.id+id} d={'M'+x+' '+y+' H'+(x+6)+' V'+(v-24)+' H'+(u-7)+' V'+v+' H'+u} fill="none" stroke="#64758d" strokeWidth="1.4" markerEnd="url(#arrow)"/>}))}</svg></div>
 {visible.map(r=><div key={r.id} className="track"><div className="row" dir={en?'ltr':'rtl'}>
 {rows.some(p=>p.parent===r.id)&&<button onClick={()=>collapse(fold.includes(r.id)?fold.filter(id=>id!==r.id):[...fold,r.id])}>{fold.includes(r.id)?'＋':'−'}</button>}
 <button className="phase" onClick={()=>barOpen(r)}>{r.parent?'↳ ':''}{r.late?'⚠ ':''}{L(r.title)}<small>{L(people[r.owner])} · {r.progress}%</small></button>
 {!student&&<button aria-label={L('קישור מ־|Link from ')+L(r.title)} aria-pressed={connect===r.id} onClick={()=>link(connect===r.id?'':r.id)}>↗</button>}</div>
 <div className="strip" onDoubleClick={e=>{if(student||e.target!==e.currentTarget)return;begin(null,{start:rangeStart+Math.floor(e.nativeEvent.offsetX/zoom)})}}>
 <button className={'bar '+(r.mile?'mile':'')} aria-label={L(r.title)+' '+short(r.start)} style={{backgroundColor:palette[r.team],left:(r.start-rangeStart)*zoom,width:r.mile?20:Math.max(15,r.len*zoom)}} onClick={()=>barOpen(r)} onPointerDown={e=>pointer(e,r,e.target.tagName==='I'?'resize':'move')} onPointerMove={e=>{if(drag.current?.r===r)e.currentTarget.style.translate=(e.clientX-drag.current.x)+'px'}} onPointerUp={release} onPointerCancel={e=>{drag.current=null;e.currentTarget.style.translate=''}}>{!r.mile&&<><span style={{width:r.progress+'%'}}/>{r.len*zoom>64?short(r.start):''}{!student&&<i/>}</>}</button>
 {r.late&&<em style={{left:(r.from-rangeStart)*zoom,width:(r.to-r.from+1)*zoom}}/>}</div></div>)}</div></div>
 {!visible.length&&<p>{L('אין שלבים בתצוגה. בחרו צוות אחר או הוסיפו שלב.|No visible phases. Change filters or add a phase.')}</p>}</>}
 {mode==='agenda'&&<><div className="row"><button onClick={()=>move(week-7)}>{L('הקודם|Previous')}</button><b dir="ltr">{short(week)} – {short(week+6)}</b><button onClick={()=>move(week+7)}>{L('הבא|Next')}</button></div>{list(agenda)}{!agenda.length&&<p>{L('אין שלבים בשבוע הזה|No phases this week')}</p>}<button onClick={()=>move(live?today:7)}>{L('השבוע|Current week')}</button></>}
 {mode==='work'&&<><h3>{L('משימות וקישורים|Tasks and references')}</h3>{db.tasks.filter(t=>shown.some(r=>r.id===t.stage||t.refs.includes(r.id))||(!t.stage)).map(t=><button className="line" key={t.id} onClick={()=>openTask(t)}>{t.done?'✓ ':''}{L(t.title)}<small>{stageName(t.stage)}</small></button>)}{!live&&!student&&<button onClick={()=>openTask({id:uid(),title:'',part:'',stage:'',refs:[]})}>＋ {L('משימה|Task')}</button>}</>}
 {mode==='risk'&&<><h3>{L('חריגה מתאריך היעד|Late forecasts')}</h3>{alerts.length?list(alerts):<p>{L('אין חריגות בתחזית|No predicted delays')}</p>}<h3>{L('עומס יומי משוער|Estimated daily load')}</h3>{over.map(o=><p key={o.owner}>{L(people[o.owner])} · {[...o.days].filter(([,n])=>n>db.capacity).map(([d,h])=>short(d)+' ('+h.toFixed(1)+'h)').join(', ')}</p>)}<p>{L('שעות מתוכננות בחלוקה שווה לימי עבודה. משימות מקושרות אינן נספרות פעמיים. אפס שעות מציין שחסר אומדן.|Phase hours spread across working days. Linked tasks are not counted again. Zero means no estimate.')}</p>
 {!student&&<><label>{L('מגבלת שעות לאדם ביום|Hours per person per day')}<select value={db.capacity} onChange={e=>commit({...db,capacity:+e.target.value})}>{[2,4,6,8,10].map(n=><option key={n}>{n}</option>)}</select></label><label>{L('סגירת סדנה בתאריך|Workshop closure')}<input type="date" min={date(-365)} max={date(730)} onChange={e=>{const v=num(e.target.value);if(Number.isFinite(v)&&!db.off.includes(v))propose({...db,off:[...db.off,v]})}}/></label>{db.off.map(v=><button key={v} onClick={()=>propose({...db,off:db.off.filter(n=>n!==v)})}>{short(v)} ×</button>)}</>}</>}
 </section><p>{L('תאריך הדגמה 19.01.2027 · כל המועדים להמחשה בלבד. שבוע העבודה כולל כל יום שלא הוגדר כסגור.|Sample date 19 Jan 2027 · illustrative calendar. All days open unless marked closed.')}</p></>}
 </main>
 {preview?<Dialog close={()=>compare(null)} label={L('לפני אישור השינוי|Review impact')}>
 <div className="note">{L('תצוגה מקדימה בלבד. תאריכי היעד של השלבים התלויים יישארו כפי שהוגדרו.|Preview only. Dependent targets remain fixed.')}</div>
 {rows.filter(r=>!preview.next.rows.some(x=>x.id===r.id)).map(r=><p key={r.id}>{L('השלב יוסר|Phase to remove')} · {L(r.title)}</p>)}{preview.impact.length?preview.impact.map(x=>{const old=rows.find(r=>r.id===x.id);return <div className="line" key={x.id}><span>{L(x.title)}<small>{L(teams[x.team])} · {L(people[x.owner])}</small></span><span dir="ltr">{old?short(old.from)+'–'+short(old.to):'—'} → {short(x.from)}–{short(x.to)} {x.late?'⚠ +'+(x.to-x.start-x.len+1)+'d':''}</span></div>}):<p>{L('אין שינוי בתחזית התאריכים|No change to forecast dates')}</p>}
 <div className="row"><button onClick={()=>compare(null)}>{L('חזרה|Back')}</button><button className="primary" onClick={apply}>{L(live?'אישור ושמירה לצוות|Save for team':'אישור בדוגמה|Apply to sample')}</button></div></Dialog>:
 drawer==='start'?<Dialog close={close} label={L('איך מתחילים?|Start a plan')}>
 {live?<p>{L('תבנית ללא משימות או אחראים. בדקו לפני שמירה.|Review template before saving.')}</p>:<> <p>{L('בחירה תחליף את תוכנית הדמה בדפדפן הזה. ניתן לבטל לפני רענון. אין השפעה על פרויקטים אמיתיים.|Replaces the local demo. Undo before reloading. No real projects affected.')}</p></>}
 <button className="line" onClick={()=>reset('template')}>{L('תבנית G3|G3 template')} ↗</button>
 {!live&&<> <button className="line" onClick={()=>reset('blank')}>{L('התחלה מאפס · ניתוק משימות קיימות|Blank plan · unlink existing tasks')} ↗</button></>}
 <details><summary>{L('העתקת מבנה מעונה לדוגמה|Copy sample season structure')}</summary>
 <p>{L('ללא אחראים או ביצועים. רק תלויות בין שלבים שנבחרו יועתקו.|No owners or actuals. Only dependencies between selected phases are retained.')}</p>
 <label>{L('פתיחת העונה|Season start')}<input type="date" min={date(-365)} max={date(650)} value={anchor} onChange={e=>setAnchor(e.target.value)}/></label>
 <button onClick={()=>choose(seedRows.map(r=>r.id))}>{L('בחירת הכול|Select all')}</button>
 {seedRows.map(r=><label className="line" key={r.id}><input type="checkbox" checked={copy.includes(r.id)} onChange={e=>choose(e.target.checked?[...copy,r.id]:copy.filter(id=>id!==r.id))}/>{L(r.title)}</label>)}
 <button className="primary" disabled={!copy.length||!anchor||num(anchor)<-365||num(anchor)>650} onClick={()=>reset('copy')}>{L('העתקת השלבים|Copy phases')}</button></details></Dialog>:
 drawer==='task'?<Dialog close={close} label={L('משימה|Task')}>
 <fieldset disabled={student}>
 <label>{L('שם המשימה|Task name')}<input disabled={!!live} value={L(draft.title)} onChange={e=>patch({title:e.target.value})}/></label>
 <label>{L('שלב ראשי|Primary phase')}<select value={draft.stage} onChange={e=>patch({stage:e.target.value})}><option value="">—</option>{rows.map(r=><option key={r.id} value={r.id}>{L(r.title)}</option>)}</select></label>
 <label>{L('רכיב|Component')}<select value={draft.part} onChange={e=>patch({part:e.target.value})}><option value="">—</option>{Object.entries(live?.parts??{pdh:'PDH',rio:'roboRIO',ll4:'Limelight 4',k8out:'Kraken X60'}).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
 <details><summary>{L('הצגה גם בשלבים נוספים|Also show in other phases')}</summary>{rows.filter(r=>r.id!==draft.stage).map(r=><label className="line" key={r.id}><input type="checkbox" checked={draft.refs.includes(r.id)} onChange={e=>patch({refs:e.target.checked?[...draft.refs,r.id]:draft.refs.filter(x=>x!==r.id)})}/>{L(r.title)}</label>)}</details>
 <label className="line"><input type="checkbox" disabled={!!live} checked={draft.done} onChange={e=>patch({done:e.target.checked})}/>{L('הושלמה|Completed')}</label></fieldset>
 {message&&<p role="alert">{L(message)}</p>}
 <div className="cluster">{!student&&<button className="primary" onClick={saveTask}>{L(live?'שמירת שיוך|Save link':'שמירת משימה|Save task')}</button>}
 {live&&live.taskInfo(draft)} {draft.part&&<button onClick={()=>{setPart(draft.part);nav(0);close()}}>{L('לכרטיס הרכיב|Component card')}</button>}
 {draft.stage&&<button onClick={()=>{const r=rows.find(r=>r.id===draft.stage);nav(1);begin(r)}}>{L('לשלב בגאנט|View phase')}</button>}</div></Dialog>:
 drawer==='edit'?<Dialog close={close} label={L(student?'פרטי השלב|Phase details':draft.original==null?'הוספת שלב|Add phase':'עריכת שלב|Edit phase')}>
 <fieldset disabled={student}>
 <label>{L('שם השלב|Phase name')}<input autoFocus value={L(draft.title)} placeholder={L('לדוגמה, שילוב מערכות|For example, integration')} onChange={e=>patch({title:e.target.value})}/></label>
 <div className="fields"><label>{L('התחלה|Start')}<input type="date" min={date(-365)} max={date(730)} value={date(draft.start)} onChange={e=>patch({start:num(e.target.value)})}/></label>
 <label>{L('משך בימי עבודה|Working days')}<input type="number" min="1" disabled={draft.mile} value={draft.len} onChange={e=>patch({len:+e.target.value})}/></label>
 {live&&<label>{L('אבן דרך בעונה|Season milestone')}<select value={draft.milestone||''} onChange={e=>patch({milestone:e.target.value})}><option value="">—</option>{live.milestones.map(m=><option key={m.id} value={m.id}>{m.title} · {m.due_at?.slice(0,10)}</option>)}</select></label>}
 {field('project','פרויקט|Project',projects)}{field('team','צוות מוביל|Lead team',teams)}{field('owner','אחראי|Owner',people)}
 <label>{L('שלב אב|Parent phase')}<select disabled={rows.some(r=>r.parent===draft.id)} value={draft.parent} onChange={e=>patch({parent:e.target.value})}><option value="">—</option>{rows.filter(r=>!r.parent&&!r.mile&&r.id!==draft.id).map(r=><option key={r.id} value={r.id}>{L(r.title)}</option>)}</select></label>
 </div><label className="line"><input type="checkbox" checked={draft.mile} disabled={rows.some(r=>r.parent===draft.id)} onChange={e=>patch({mile:e.target.checked,len:e.target.checked?1:draft.len})}/>{L('אבן דרך · יעד ביום אחד|Milestone · one day')}</label>
 <label>{L('מה צריך להיות מוכן?|What should be ready?')}<input value={draft.goal} onChange={e=>patch({goal:e.target.value})}/></label>
 <h3>{L('תלויות בין צוותים|Cross-team dependencies')}</h3>
 <select aria-label="Prerequisite" value="" onChange={e=>patch({deps:[...draft.deps,e.target.value+':FS:0']})}><option value="" disabled>{L('＋ בחירת שלב מקדים|＋ Add prerequisite')}</option>{rows.filter(r=>r.id!==draft.id&&!draft.deps.some(e=>e.split(':')[0]===r.id)).map(r=><option value={r.id} key={r.id}>{L(r.title)} · {L(teams[r.team])}</option>)}</select>
 {draft.deps.map((e,i)=>{const [id,t,n]=e.split(':');return <div className="line" key={id}><b>{stageName(id)}</b><select aria-label="Relation" value={t} onChange={e=>editDep(i,{1:e.target.value})}><option value="FS">{L('התחלה אחרי סיום|Start after finish')}</option><option value="SS">{L('מההתחלה|From start')}</option><option value="FF">{L('סיום לפי סיום|Finish to finish')}</option></select><label>{L('מרווח בימים|Lag days')}<input type="number" min="0" max="90" value={n} onChange={e=>editDep(i,{2:Math.min(90,Math.max(0,Math.round(+e.target.value)))})}/></label><button onClick={()=>patch({deps:draft.deps.filter(x=>x!==e)})}>×</button></div>})}
 <details><summary>{L('התקדמות, עומס ותאריכים|Progress, effort and dates')}</summary>
 <div className="fields"><label>{L('אחוז ביצוע מדווח|Reported progress %')}<input type="number" min="0" max="100" value={draft.progress} onChange={e=>patch({progress:+e.target.value})}/></label><label>{L('אומדן שעות|Estimated hours')}<input type="number" min="0" value={draft.hours} onChange={e=>patch({hours:+e.target.value})}/></label></div>
 {draft.progress===100&&<label>{L('סיום בפועל|Actual finish')}<input type="date" value={date(draft.actual??today)} onChange={e=>patch({actual:num(e.target.value)})}/></label>}
 {draft.original!=null&&<p>{L('יעד מקורי|Baseline')} {short(draft.original)} · {L('יעד נוכחי|Current target')} {short(draft.start+draft.len-1)} · {L('תחזית שמורה|Saved forecast')} {short(rows.find(r=>r.id===draft.id).to)}</p>}</details>
 </fieldset>
 {draft.original!=null&&<><h3>{L('משימות|Tasks')} · {stageTasks(draft.id).length}</h3>
 {stageTasks(draft.id).map(t=><button key={t.id} className="line" onClick={()=>openTask(t)}>{L(t.title)} ↗</button>)}
 {!student&&<div className="cluster">{!live&&<button onClick={()=>openTask({id:uid(),title:'',stage:draft.id,part:'',refs:[],done:false})}>{L('משימה חדשה|New task')}</button>}
 <select aria-label="Link task" value="" onChange={e=>openTask({...db.tasks.find(t=>t.id===e.target.value),stage:draft.id})}><option value="" disabled>{L('שיוך משימה קיימת|Link existing task')}</option>{db.tasks.filter(t=>t.stage!==draft.id).map(t=><option key={t.id} value={t.id}>{L(t.title)} · {stageName(t.stage)}</option>)}</select></div>}</>}
 {message&&<p className="note" role="alert">{L(message)}</p>}
 {!student&&<div className="row foot"><button className="primary" disabled={!draft.title.trim()} onClick={review}>{L('בדיקת השפעה ואישור|Review changes')}</button>
 {draft.original!=null&&<button onClick={()=>{if(rows.some(r=>r.parent===draft.id||r.deps.some(e=>e.split(':')[0]===draft.id))||stageTasks(draft.id).length)return say('יש לנתק קודם תלויות, תתי־שלבים ומשימות.|Unlink children, dependencies and tasks first.');propose({...db,rows:db.rows.filter(r=>r.id!==draft.id)})}}>{L('הסרה|Remove')}</button>}</div>}</Dialog>:null}
 </div>
}
