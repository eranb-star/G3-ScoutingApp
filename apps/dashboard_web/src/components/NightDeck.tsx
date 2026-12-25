import {Link} from 'react-router-dom'
import {lazy,Suspense,useRef,useState} from 'react'
import {useLocalization} from '../lib/localization'
import {template,parseGame,summaryIssues,summaryParts,chapters,download,offlineDeck,gameId,type Game} from '../lib/kickoffNight'
import type {Workspace} from './KickoffNight'
const Field=lazy(()=>import('./NightField'))
export default function NightDeck({w,admin,drill,chapter,onChapter,language,solo=false}:{language?:[boolean,(he:boolean)=>void];solo?:boolean;chapter?:number;onChapter?:(i:number)=>void;w:Workspace;admin:boolean;drill?:Game}){
 const {pick:p}=useLocalization(),stage=useRef<HTMLDivElement>(null)
 const versions=w.list.filter(x=>x.topic==='game'),version=versions[0]?.revision||0
 const [draft,set]=useState<Game>(),[base,at]=useState(0),[localPage,localGo]=useState(0),[localHe,localLang]=useState(p('en','he')==='he'),[file,model]=useState<ArrayBuffer>(),[msg,say]=useState('')
 const [he,lang]=language??[localHe,localLang]
 const index=chapter??localPage,go=onChapter??localGo
 const [blank]=useState(()=>template())
 const current=()=>{try{return parseGame(versions[0]?.payload)}catch{return blank}}
 const g=drill||draft||current(),s=g.slides[index], rehearsal=g.season===2026
 const edit=(game:Game)=>{if(!draft)at(version);set(game);say('')}
 const load=(game?:Game)=>{set(game);at(version);model(undefined);say('');go(game?.geometry?3:0)}
 const status:Record<string,string>={open:p('Pending review','ממתין לבדיקה'),official:p('Verified rule','חוק מאומת'),summary:p('Summary','תקציר'),interpretation:p('Interpretation','פרשנות'),strategy:p('Strategy','אסטרטגיה')}
 const labels=g.slides.map(x=>status[x.state])
 const change=(patch:Partial<typeof s>)=>edit({...g,slides:g.slides.map((x,i)=>i===index?{...x,...patch}:x)})
 const invalid=p('Check sources, both languages, page and field revision','בדקו מקורות, שתי שפות, מספר עמוד וגרסת מגרש')
 const issues=drill?[]:summaryIssues(g)
 async function publish(){
 try{if(issues.length)return;const game=parseGame(g);if(!game.slides.some(x=>x.state!=='open'))throw Error()
 if(confirm(p('Has a second reviewer checked the facts, implications, examples and sources in both languages? Publish to everyone?','האם בודק נוסף אימת את העובדות, המשמעות, הדוגמאות והמקורות בשתי השפות? לפרסם לכולם?'))&&await w.save('game',game,gameId,base+1))load()
 }catch{say(invalid)}
 }
 const paths=solo?[]:w.latest('route').filter(x=>x.payload.version===version&&Array.isArray(x.payload.points)&&x.payload.points.every((v:unknown)=>Array.isArray(v)&&v.length===2&&v.every(Number.isFinite))).map(x=>({name:String(x.payload.name),points:x.payload.points}))
 return <>
 <article className="night-stage" ref={stage} tabIndex={0} onKeyDown={e=>{if((e.target as Element).matches('input,select,textarea'))return;if(e.key==='ArrowRight'||e.key==='ArrowLeft')go(Math.max(0,Math.min(13,index+((e.key==='ArrowRight')!==he?1:-1))))}}>
 <div className="night-tools"><b>G3 · {g.season} / {solo?p('Private practice','תרגול אישי'):drill?p('Shared rehearsal','חזרה משותפת'):rehearsal?p('Local rehearsal','חזרה מקומית'):draft?p('Preview','טיוטה'):version?'v'+version:p('Awaiting reveal','ממתינים לחשיפה')}</b>
 <button onClick={()=>lang(!he)}>{he?'English':'עברית'}</button><button onClick={()=>document.fullscreenElement?document.exitFullscreen():stage.current?.requestFullscreen?.()}>{p('Fullscreen','מסך מלא')}</button></div>
 <div className="night-tools"><button disabled={!index} onClick={()=>go(index-1)}>{p('Previous chapter','הפרק הקודם')}</button><select aria-label={p("Chapter","פרק")} value={index} onChange={e=>go(+e.target.value)}>{chapters.map((c,i)=><option key={i} value={i}>{i+1}. {c[+he]} · {labels[i]}</option>)}</select><button disabled={index===13} onClick={()=>go(index+1)}>{p('Next chapter','הפרק הבא')}</button></div>
 <div dir={he?'rtl':'ltr'}><small>{index+1}/14 · {labels[index]} · {g.revision}</small>
 <h2>{chapters[index][+he]}</h2>
 {(drill||s.state!=='open')&&summaryParts(he?s.he:s.en).every(x=>x.title)&&summaryParts(he?s.he:s.en).length===3?<div className="rebuilt-brief" lang={he?'he':'en'}>{summaryParts(he?s.he:s.en).map(({title,body},i)=>{
 return <section key={i}><strong>{title}</strong><p>{body}</p></section>
 })}</div>:<p>{(he?s.he:s.en)||(he?'טרם הוזן תוכן. בדקו את המקור הרשמי ורשמו שאלות בלוח הקיקאוף.':'Content pending. Read the source and post questions on the kickoff board.')}</p>}</div>
 <a href={g.manual.split('#')[0]+(s.page?'#page='+s.page:'')} target="_blank" rel="noreferrer">{p('English manual','ספר החוקים באנגלית')} <bdi dir="ltr">{s.ref} {s.page||''}</bdi> ↗</a> · <a href={g.video} target="_blank" rel="noreferrer">{p('Video / game resources','סרטון ומשאבי המשחק')} ↗</a>
 {index===3&&(g.geometry?<Suspense fallback="3D…"><Field key={g.revision+version} geo={g.geometry} file={file} paths={draft?[]:paths} save={draft||solo?undefined:(points,name)=>void w.save('route',{points,name,version})}/></Suspense>:<p>{p('Waiting for verified field dimensions','ממתינים למידות המגרש')}</p>)}
 {admin&&s.notes&&<details><summary>{p('Presenter notes','הערות למנחה')}</summary>{s.notes}</details>}
 </article>
 <details><summary>{p('Presentation backup & resources','גיבוי המצגת ומשאבים')}</summary><p>{p('Download a local HTML file. Open it in your browser without internet. Includes chapter text and references. For a field image, download from chapter 4 after the model loads. Save video and manual separately. No live controls or interactive 3D.','אין צורך להעלות קובץ. הורידו קובץ HTML ופתחו בדפדפן גם בלי אינטרנט. הוא כולל פרקים ומקורות. לתמונת מגרש הורידו מפרק 4 אחרי טעינת המודל. שמרו סרטון וספר חוקים בנפרד. תפעול קבוצתי ותלת־ממד אינטראקטיבי אינם כלולים.')}</p>
  <div className="night-tools">{!drill&&<><Link className="ko-drill-link" to="/season-planning?season=2027&view=rehearsal">{p("Shared rehearsal · 2026","חזרה גנרלית משותפת · 2026")}</Link><button onClick={async()=>{const ref=(await import('../lib/planningReference')).planningReference();load({...template(2026),geometry:ref,revision:ref.revision})}}>{p('Field only · local','מגרש בלבד · מקומי')}</button></>}
 {draft&&<button onClick={()=>load()}>{p('Discard preview · back to 2027','סגירת התצוגה המקדימה וחזרה ל־2027')}</button>}
 <button onClick={()=>download('G3-'+g.season+'.html',offlineDeck(g,he,stage.current?.querySelector('canvas')?.toDataURL()||'',labels),'text/html')}>{p('Download presentation backup','הורדת מצגת גיבוי למכשיר')}</button></div>
 <small>{p('Save on the field chapter to include a snapshot. Download video and manual separately.','שמירה בפרק המגרש תכלול תמונה שלו. הורידו את הסרטון וספר החוקים בנפרד.')}</small>
</details>
 <div>{g.slides.filter(x=>x.state!=='open').length}/14 · {p('Prepared chapters','פרקים שהוכנו')} · {s.owner||p('No chapter owner','אין אחראי לפרק')}</div>
 {admin&&index===3&&g.geometry&&<details><summary>{p('Optional local model · advanced','מודל מקומי חלופי · מתקדם')}</summary><label>{p('Local field GLB · metres · 40 MB max','מודל GLB מקומי במטרים עד 40MB')}<input type="file" accept=".glb" onChange={async e=>{const f=e.target.files?.[0];if(f&&f.size<=40000000){model(await f.arrayBuffer());go(3)}else say('40 MB max')}}/></label></details>}
 {!drill&&admin&&!rehearsal&&<details className="ko-panel"><summary>{p('Prepare, preview and publish','הכנה, תצוגה מקדימה ופרסום')}</summary>
 <div className="night-tools"><button onClick={()=>download('game.json',JSON.stringify(g,null,2))}>{p('Export JSON template / draft','הורדת תבנית או טיוטה')}</button>
 <label>{p('Import JSON','טעינת חבילה')}<input type="file" accept=".json" onChange={async e=>{try{const f=e.target.files![0];if(f.size>500000)throw Error();const data=parseGame(JSON.parse(await f.text()));if(data.season!==2027)throw Error();load(data)}catch{say(invalid)}}}/></label></div>
 <p>{p("Write three lines per language. Explain the rule or idea, its impact on the robot or strategy, and a worked example or test. Start each line with a heading followed by ‘ · ’. Use at least 35 characters per explanation and a total of 300 in Hebrew or 360 in English. Leave pending chapters blank.", "כתבו שלוש שורות בכל שפה. הסבירו את העיקרון, את המשמעות לרובוט או לאסטרטגיה ותנו דוגמה או ניסוי. התחילו כל שורה בכותרת ואחריה ״ · ״. נדרשים לפחות 35 תווים להסבר ובסך הכול 300 בעברית או 360 באנגלית. השאירו פרקים שממתינים לבדיקה ריקים.")}</p>
 {!!issues.length&&<p role="status">{p("Complete before publishing (draft = text still pending review)","להשלמה לפני פרסום (draft מציין תוכן שעדיין ממתין לבדיקה)")} <bdi dir="ltr">{issues.join(", ")}</bdi></p>}
 {versions.map(v=><button key={v.seq} onClick={()=>{try{load(parseGame(v.payload))}catch{say(invalid)}}}>{p('Preview / restore','תצוגה ושחזור')} v{v.revision}</button>)}
 <div className="night-grid">{(['revision','manual','video'] as const).map((k,i)=><label key={k}>{[p('Revision','גרסה'),p('Manual URL','קישור לספר'),p('Video URL','קישור לסרטון')][i]}<input value={g[k]} onChange={e=>edit({...g,[k]:e.target.value})}/></label>)}</div>
 <h3>{chapters[index][+he]}</h3>
 <div className="night-grid">{(['he','en','ref','owner','notes'] as const).map((k,i)=><label key={k}>{['עברית','English',p('Rule / reference','חוק או מקור'),p('Chapter owner','אחראי פרק'),p('Presenter notes','הערות למנחה')][i]}<textarea value={s[k]} onChange={e=>change({[k]:e.target.value})}/></label>)}
 <label>{p('Page','עמוד')}<input type="number" value={s.page} onChange={e=>change({page:+e.target.value})}/></label><select aria-label="Status" value={s.state} onChange={e=>change({state:e.target.value})}>{Object.entries(status).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></div>
 {!g.geometry&&<form className="night-tools" onSubmit={e=>{e.preventDefault();const d=new FormData(e.currentTarget);edit({...g,geometry:{schema:1,season:2027,revision:g.revision,name:'Sketch',frame:'centered-x-forward-z-up',units:'m',field:{length:Number(d.get('length')),width:Number(d.get('width')),geometry:'proxy',obstacles:[],tags:[]},sources:[],rules:[],autonomous:{seconds:0,reviewed:false},supportedInteractions:[]}});go(3)}}>
 <label>{p('Length (m)','אורך במטרים')}<input required name="length" type="number" min=".1" max="100" step="any"/></label><label>{p('Width (m)','רוחב במטרים')}<input required name="width" type="number" min=".1" max="100" step="any"/></label><button>{p('Sketch field','שרטוט מגרש')}</button></form>}
 <p>{p('Export before leaving. Publish only after reveal and review.','שמרו טיוטה לפני היציאה. פרסום אפשרי רק לאחר חשיפה ובדיקה.')}</p>
 <button disabled={!draft||base!==version||!w.ready||!!issues.length||!g.slides.some(x=>x.state!=='open')} onClick={publish}>{p('Publish new revision','פרסום גרסה חדשה')}</button></details>}
 <strong role="alert">{msg}</strong></>
}
