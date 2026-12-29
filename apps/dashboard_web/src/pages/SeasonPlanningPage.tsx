import {lazy,Suspense} from 'react';
const SeasonFlow=lazy(()=>import('../components/SeasonFlow'));
const RebuiltDrill=lazy(()=>import('../components/RebuiltDrill'));
const Night=lazy(()=>import('../components/KickoffNight'));
import {useSearchParams,Link,useNavigate} from "react-router-dom";
import {useSeasonControl,Kickoff} from "../components/Kickoff";
import {canDecide,reveal,streamNames} from "../lib/kickoff";
import {FormEvent,useEffect,useState} from "react";import {useLocalization} from "../lib/localization";import {useMemberAuth} from "../lib/memberAuth";import {supabase} from "../supabase";
type Milestone={id:string;title:string;workstream:string;status:string;due_at:string|null;owner_id:string|null;depends_on:string|null;details:string|null};type Decision={id:string;title:string;problem:string;decision:string;rationale:string;alternatives:string|null;workstream:string;status:string;created_at:string};type Person={id:string;display_name:string};const workstreams=["mechanical","electrical","software","strategy","drive_pit","business","team"];
export default function SeasonPlanningPage(){
 const {control,set,failed}=useSeasonControl(),{profile}=useMemberAuth(),{pick}=useLocalization();
 const [params,change]=useSearchParams();
 const year=Number(params.get("season"))===2026?2026:params.get("season")==="2027"?2027:control?.planning_year??2026;
 const [warning,warn]=useState(""),[saving,save]=useState(false);
 async function update(planning_year:number,released:boolean){
  if(!control||saving)return;
  save(true);const {data,error}=await supabase.from("g3_season_control").update({planning_year,released}).eq("singleton",true).eq("planning_year",control.planning_year).eq("released",control.released).select().single();
  save(false);if(error||!data)warn(pick("Update failed. Reload and check the season.","העדכון נכשל. טענו מחדש ובדקו את העונה."));else {set(data);warn("")}
 }
 if(params.get("view")==="rehearsal")return <Suspense fallback="…"><RebuiltDrill key={profile?.id}/></Suspense>;
 if(!control&&!failed)return <p role="status">{pick("Loading season…","טעינת העונה…")}</p>;
 if(!control&&year===2027)return <p role="alert">{pick("Connect to load 2027. No data changed.","התחברו כדי לטעון את 2027. לא בוצעו שינויים.")}</p>;
 return <main className="hub-page season-planning-page">
 <nav className="season-shortcuts"><Link to={"/workspace?year="+year}>{pick("Season plan · Gantt","תוכנית העונה · גאנט")}</Link></nav><div className="ko-nav ko-season"><label>{pick("Planning season","עונת תכנון")}<select value={year} onChange={e=>change({season:e.target.value})}><option value="2027">2027 · BIOCORE</option><option value="2026">2026 · REBUILT</option></select></label>
 {control&&<strong>{year!==control.planning_year?pick("History","היסטוריה"):year===2027&&!control.released?pick("Pre-kickoff","הכנה לקיקאוף"):pick("Active season","עונה פעילה")}</strong>}
 {profile?.role==="admin"&&control&&<div className="ko-links">{year!==control.planning_year?<button disabled={saving} onClick={()=>{if(window.confirm(pick("Change the default for everyone?","לשנות את ברירת המחדל לכל הקבוצה?")))void update(year,control.released)}}>{pick("Make default","הגדרה כברירת מחדל")}</button>:year===2027&&<button disabled={saving||(!control.released&&Date.now()<reveal)} onClick={()=>{if(window.confirm(pick("Change kickoff status for everyone?","לעדכן סטטוס לכל הקבוצה?")))void update(year,!control.released)}}>{control.released?pick("Back to preparation","חזרה להכנות"):pick("Activate after review","הפעלה אחרי בדיקה")}</button>}</div>}</div>
 {warning&&<p role="alert">{warning}</p>}
 {failed&&<p role="alert">{pick("Season unavailable. Refresh online.","העונה אינה זמינה. רעננו עם חיבור לרשת.")}</p>}
 {control&&<Workspace key={year+":" +profile?.id} year={year} initial={params.get("view")}/>}</main>
}
function Workspace({year,initial}:{year:number;initial:string|null}){const {pick}=useLocalization(),{profile}=useMemberAuth();const navigate=useNavigate();const [params,change]=useSearchParams();
 const views=year===2027?["overview","game","kickoff","strategy","prototypes","decisions","roadmap",...(canDecide(profile?.role)?["manage"]:[])]:["roadmap","decisions"];
 const tab=initial&&views.includes(initial)?initial:views[0];
 function setTab(view:string){const next=new URLSearchParams(params);next.set("season",String(year));next.set("view",view);next.delete("finding");change(next);setMessage("")}
 useEffect(()=>{const reset=()=>setShow(false);window.addEventListener("popstate",reset);return ()=>window.removeEventListener("popstate",reset)},[]);
 const [refreshId,refresh]=useState(0);
 const [loaded,ready]=useState(false), [loadError,fail]=useState(false);
 const [milestones,setMilestones]=useState<Milestone[]>([]),[decisions,setDecisions]=useState<Decision[]>([]),[people,setPeople]=useState<Person[]>([]),[show,setShow]=useState(false),[message,setMessage]=useState("");const [m,setM]=useState({title:"",workstream:"mechanical",due_at:"",owner_id:"",depends_on:"",details:""}),[d,setD]=useState({title:"",problem:"",decision:"",rationale:"",alternatives:"",workstream:"mechanical"});async function load(){const [a,b,p]=await Promise.all([supabase.from("season_milestones").select("*").eq("planning_year",year).order("due_at",{ascending:true,nullsFirst:false}),supabase.from("engineering_decisions").select("*").eq("planning_year",year).order("created_at",{ascending:false}),supabase.from("team_members").select("id,display_name").eq("active",true)]);fail(!!(a.error||b.error||p.error));if(a.error||b.error||p.error)return;ready(true);setMilestones((a.data??[]) as Milestone[]);setDecisions((b.data??[]) as Decision[]);setPeople((p.data??[]) as Person[]);}useEffect(()=>{void load();},[]);async function addMilestone(e:FormEvent){e.preventDefault();const {error}=await supabase.from("season_milestones").insert({...m,planning_year:year,due_at:m.due_at||null,owner_id:m.owner_id||null,depends_on:m.depends_on||null,details:m.details||null,created_by:profile?.id});setMessage(error?.message??pick("Milestone created.","אבן הדרך נוצרה."));if(!error){setM({title:"",workstream:"mechanical",due_at:"",owner_id:"",depends_on:"",details:""});setShow(false);await load();}}async function addDecision(e:FormEvent){e.preventDefault();const {error}=await supabase.from("engineering_decisions").insert({...d,planning_year:year,alternatives:d.alternatives||null,created_by:profile?.id,decided_by:profile?.id});setMessage(error?.message??pick("Engineering decision recorded.","ההחלטה ההנדסית תועדה."));if(!error){setD({title:"",problem:"",decision:"",rationale:"",alternatives:"",workstream:"mechanical"});setShow(false);await load();}}async function status(item:Milestone,value:string){const {error}=await supabase.from("season_milestones").update({status:value,updated_at:new Date().toISOString()}).eq("id",item.id);setMessage(error?.message??pick("Roadmap updated.","מפת הדרך עודכנה."));if(!error)await load();}const owner=(id:string|null)=>people.find(x=>x.id===id)?.display_name??pick("Unassigned","ללא שיוך");const blocked=milestones.filter(x=>x.status==="blocked").length,atRisk=milestones.filter(x=>x.status==="at_risk").length;function assign(title:string,details:string){
 try{sessionStorage.setItem("ko-task:"+profile?.id,JSON.stringify({title:title.slice(0,100),details:("BIOCORE 2027\n"+details).slice(0,1800)}));navigate("/projects?kickoff=1")}catch{setMessage(pick("Draft unavailable","לא ניתן להכין טיוטה"))}
 }
 function decide(problem:string,workstream:string){setD({...d,problem,workstream,title:problem.slice(0,80),decision:"",rationale:"",alternatives:""});setTab("decisions");setShow(true);window.scrollTo(0,0)}
 const lead=canDecide(profile?.role);

 const stream=(s:string)=>pick(s==="drive_pit"?"Drive & pit":s.charAt(0).toUpperCase()+s.slice(1),streamNames[s]??s);
 const states:Record<string,string>={planned:pick("Planned","בתכנון"),in_progress:pick("In progress","בביצוע"),at_risk:pick("At risk","בסיכון"),blocked:pick("Blocked","חסומה"),completed:pick("Completed","הושלמה")};
 const verdict:Record<string,string>={proposed:pick("Proposed","הצעה"),approved:pick("Approved","אושרה"),superseded:pick("Superseded","הוחלפה")};
 const names:Record<string,string>={game:pick("Guided kickoff","קיקאוף מודרך"),prototypes:pick("Prototypes","אבות טיפוס"),manage:pick("Groups & assignments","קבוצות ושיבוצים"),overview:pick("Overview","סקירה"),kickoff:pick("Findings & questions","ממצאים ושאלות"),strategy:pick("Strategy center","מרכז אסטרטגיה"),roadmap:pick("Milestones","אבני דרך"),decisions:pick("Decisions","החלטות")};
 const hints:Record<string,string>={game:pick("Present rules and explore the field","הצגת החוקים והמגרש"),prototypes:pick("Assign experiments and review results","שיבוץ לניסויים ובדיקת תוצאות"),manage:pick("Groups, questions and summary","קבוצות, שאלות וסיכום"),
 kickoff:pick("Read the rules and share a question or finding.","קראו את החוקים ושתפו שאלה או ממצא."),
 strategy:pick("Suggest a capability and a way to test it.","הציעו יכולת לרובוט ודרך לבדוק אותה."),
 decisions:pick("See what the team chose and why.","בדקו מה הקבוצה בחרה ולמה."),
 roadmap:pick("Find your target, owner and due date.","בדקו מה צריך להיות מוכן, מי אחראי ועד מתי.")};
 const mine=milestones.filter(x=>x.owner_id===profile?.id&&x.status!=="completed");
 const road=tab==="roadmap", manage=lead||year===2026;
 const date=(v:string|null)=>v?v.slice(0,10).split("-").reverse().join("."):pick("No date","ללא תאריך");
 function open(v:string){setShow(false);setTab(v)}
 const seasonNav=<nav className="ko-nav ko-tabs" aria-label={pick("Season planning","תכנון העונה")}>
 {views.filter(v=>year!==2027||["game","strategy","prototypes","decisions"].includes(v)).map(v=><button key={v} aria-pressed={v===tab} onClick={()=>{if(v!==tab)open(v)}}>{names[v]}</button>)}
 {year===2027&&<label>{pick("More","עוד")} <select value={["overview","kickoff","manage","roadmap"].includes(tab)?tab:""} onChange={e=>open(e.target.value)}><option value="" disabled>…</option>{views.filter(v=>["overview","kickoff","manage","roadmap"].includes(v)).map(v=><option key={v} value={v}>{names[v]}</option>)}</select></label>}
 <button className="ko-reload" onClick={()=>{refresh(i=>i+1);void load()}}>↻ {pick("Refresh","רענון")}</button></nav>;
 return <div className="ko-space">
 {year===2027&&tab==="overview"&&<div className="ko-links"><button onClick={()=>open("game")}>{pick("Open guided kickoff","פתיחת הקיקאוף המודרך")}</button><button onClick={()=>open("rehearsal")}>{pick("Shared rehearsal · REBUILT 2026","חזרה גנרלית משותפת · REBUILT 2026")}</button></div>}
 {tab==="game"?<details><summary>{pick("Season navigation","ניווט בעונה")}</summary>{seasonNav}</details>:seasonNav}
 {year===2027&&loaded&&!loadError&&["overview","strategy","roadmap","prototypes","decisions"].includes(tab)&&<Suspense fallback="…"><SeasonFlow key={profile?.id} lead={lead} people={people} milestones={milestones} decisions={decisions}/></Suspense>}
 {message&&<p role="status">{message}</p>}
 {loadError&&<p role="alert">{pick("Could not load all planning data. Refresh.","שגיאה בטעינת התכנון. רעננו.")}</p>}
 {["game","manage","prototypes","strategy"].includes(tab)&&<Suspense fallback="…"><Night decisions={decisions} milestones={milestones} key={tab} view={tab} refreshId={refreshId} decide={decide}/></Suspense>}{["game","manage","prototypes"].includes(tab)?null:tab==="kickoff"||tab==="strategy"?<Kickoff key={tab} refreshId={refreshId} strategy={tab==="strategy"} owner={owner} decide={decide} assign={assign}/>:!loaded?(!loadError&&<p role="status">{pick("Loading…","בטעינה…")}</p>):tab==="overview"?
 <section className="ko">
 <div className="ko-stage"><div><small dir="ltr">G3 6740 / BIOCORE 2027</small><h1>{pick("Season overview","סקירת העונה")}</h1>
 {milestones.length} {pick("milestones","אבני דרך")} · {blocked+atRisk} {pick("need attention","דורשות טיפול")} · {decisions.length} {pick("decisions","החלטות")}</div>
 <button onClick={()=>open("game")}>{pick("Open guided kickoff","כניסה לקיקאוף המודרך")}</button></div>
 <div className="ko-path">{views.slice(1).map((v,i)=><button key={v} onClick={()=>open(v)}><b>{i+1}</b><strong>{names[v]}</strong><span>{hints[v]}</span></button>)}</div>
 <section className="ko-panel"><h2>{pick("My milestones","אבני הדרך שלי")}</h2>
 {mine.length?mine.map(x=><button className="ko-mine" key={x.id} onClick={()=>open("roadmap")}>{x.title} · {date(x.due_at)} · {states[x.status]}</button>):<p>{pick("You have no open milestones. Check your tasks in My work.","אין לכם אבני דרך פתוחות. משימות אישיות מופיעות בעבודה שלי.")}</p>}
 <Link to="/work">{pick("My work","העבודה שלי")}</Link></section>
 <details className="ko-panel" open={lead}><summary>{pick("Team tools","כלי הקבוצה")}</summary>
  <div className="ko-links"><Link to="/projects">{pick("Tasks & projects","משימות ופרויקטים")}</Link><Link to="/robot-build">{pick("Robot Build","בניית רובוט")}</Link><Link to="/engineering/cad">Onshape</Link><Link to="/engineering">{pick("Robot software","תוכנת הרובוט")}</Link><Link to="/attendance">{pick("Attendance","נוכחות")}</Link>{profile?.role==="admin"&&<Link to="/admin/finance">{pick("Budget","תקציב")}</Link>}</div>
 {lead&&<button onClick={()=>assign(pick("Prototype","אבטיפוס"),pick("Goal • Alternatives • Materials • Success criteria • Measured result","מטרה • חלופות • חומרים • תנאי הצלחה • תוצאה מדודה"))}>{pick("Prepare prototype task","הכנת משימת אבטיפוס")}</button>}

 </details></section>:
 <section className="ko ko-records" key={tab}>
 <header className="ko-stage"><div><small>FRC 6740 / {year}</small>
 <h1>{names[tab]} · {road?milestones.length:decisions.length}</h1>
 {road?(manage?pick("Set a target, assign an owner and update progress.","הגדירו יעד, בחרו אחראי ועדכנו את מצב ההתקדמות."):pick("Find your name and due date. Tell your lead if you are blocked.","חפשו את שמכם ואת תאריך היעד. אם נתקעתם, עדכנו את ראש הצוות.")):
 manage?pick("Record an agreed choice and explain why.","תעדו מה הוחלט ומדוע. שמרו רק אחרי שהקבוצה הסכימה."):hints.decisions}
 </div>{manage&&<button aria-expanded={show} onClick={()=>setShow(!show)}>{show?pick("Close form","סגירת הטופס"):road?pick("+ Add milestone","+ הוספת אבן דרך"):pick("+ Record decision","+ תיעוד החלטה")}</button>}</header>
 {show&&tab==="roadmap"?<form className="ko-editor" onSubmit={addMilestone}><label>{pick("What needs to be ready?","מה צריך להיות מוכן?")}<input required value={m.title} onChange={e=>setM({...m,title:e.target.value})}/></label><label>{pick("Workstream","תחום עבודה")}<select value={m.workstream} onChange={e=>setM({...m,workstream:e.target.value})}>{workstreams.map(x=><option key={x} value={x}>{stream(x)}</option>)}</select></label><label>{pick("Due date","תאריך יעד")}<input type="date" value={m.due_at} onChange={e=>setM({...m,due_at:e.target.value})}/></label><label>{pick("Owner","אחראי/ת")}<select value={m.owner_id} onChange={e=>setM({...m,owner_id:e.target.value})}><option value="">{pick("Unassigned","ללא שיוך")}</option>{people.map(x=><option value={x.id} key={x.id}>{x.display_name}</option>)}</select></label><label>{pick("Depends on","תלוי ב")}<select value={m.depends_on} onChange={e=>setM({...m,depends_on:e.target.value})}><option value="">{pick("No dependency","ללא תלות")}</option>{milestones.map(x=><option value={x.id} key={x.id}>{x.title}</option>)}</select></label><label>{pick("How will we know it is done?","איך נדע שהיעד הושג?")}<input value={m.details} onChange={e=>setM({...m,details:e.target.value})}/></label><button className="ko-save">{pick("Save milestone","שמירת אבן דרך")}</button></form>:null}{show&&tab==="decisions"?<form className="ko-editor decision-form" onSubmit={addDecision}><label>{pick("Decision title","כותרת ההחלטה")}<input required value={d.title} onChange={e=>setD({...d,title:e.target.value})}/></label><label>{pick("Workstream","תחום עבודה")}<select value={d.workstream} onChange={e=>setD({...d,workstream:e.target.value})}>{workstreams.map(x=><option key={x} value={x}>{stream(x)}</option>)}</select></label><label>{pick("What problem are we solving?","איזו בעיה פותרים?")}<textarea required rows={2} value={d.problem} onChange={e=>setD({...d,problem:e.target.value})}/></label><label>{pick("What did we choose?","מה בחרנו?")}<textarea required rows={2} value={d.decision} onChange={e=>setD({...d,decision:e.target.value})}/></label><label>{pick("Why this approach?","למה בחרנו בדרך הזו?")}<textarea required rows={3} value={d.rationale} onChange={e=>setD({...d,rationale:e.target.value})}/></label><label>{pick("Alternatives considered","חלופות שנשקלו")}<textarea rows={2} value={d.alternatives} onChange={e=>setD({...d,alternatives:e.target.value})}/></label><button className="ko-save">{pick("Save approved decision","שמירת החלטה מאושרת")}</button></form>:null}
 {!show&&!(road?milestones:decisions).length&&<div className="ko-panel ko-empty"><strong>{road?pick("No milestones yet","עדיין אין אבני דרך"):pick("No decisions yet","עדיין אין החלטות")}</strong>
 <p>{manage?(road?pick("Example goal • Test the first prototype by Friday.","דוגמה ליעד · להשלים בדיקה של אבטיפוס ראשון עד יום שישי."):pick("Start with a proposal from Strategy or record a choice above.","אפשר להתחיל מהצעה באסטרטגיה או לתעד החלטה בכפתור למעלה.")):pick("Team leads will post updates here. You can suggest an idea in Strategy.","ראשי הצוותים יפרסמו כאן עדכונים. בינתיים תוכלו להציע רעיון באסטרטגיה.")}</p>
 {year===2027&&<button onClick={()=>open(road&&lead?"decisions":"strategy")}>{road&&lead?pick("Review decisions","לעיון בהחלטות"):pick("Open strategy","מעבר לאסטרטגיה")}</button>}</div>}
 {road?workstreams.map(s=>{
 const rows=milestones.filter(x=>x.workstream===s);
 return rows.length?<section className="ko-panel" key={s}><h2>{stream(s)} · {rows.length}</h2>
 {rows.map(x=><article key={x.id} className="ko-row"><div><h3>{x.title}</h3>
 <span>{owner(x.owner_id)} · {date(x.due_at)}</span>
 {x.depends_on&&<p>{pick("Depends on","תלוי ב")} · {milestones.find(y=>y.id===x.depends_on)?.title??"—"}</p>}
 {x.details&&<p dir="auto">{x.details}</p>}</div>
 {manage?<select aria-label={pick("Status","מצב")+" · "+x.title} value={x.status} onChange={e=>void status(x,e.target.value)}>{Object.entries(states).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select>:<b>{states[x.status]}</b>}</article>)}</section>:null}):
 decisions.map(x=><article key={x.id} className="ko-panel"><small>{stream(x.workstream)} · {date(x.created_at)} · {verdict[x.status]}</small>
 <h2>{x.title}</h2><p dir="auto">{x.decision}</p>
 <details><summary>{pick("Why we chose this","למה בחרנו כך")}</summary>
 <dl>{[[pick("Problem","בעיה"),x.problem],[pick("Reason","נימוק"),x.rationale],[pick("Alternatives","חלופות"),x.alternatives]].map(([label,value])=>value&&<div key={label}><dt>{label}</dt><dd dir="auto">{value}</dd></div>)}</dl></details>
 {year===2027&&lead&&<div className="ko-links"><button onClick={()=>assign(x.title,[x.decision,x.rationale,x.alternatives].filter(Boolean).join("\n"))}>{pick("Prepare task","הכנת משימה")}</button></div>}</article>)}
 </section>}</div>
}
