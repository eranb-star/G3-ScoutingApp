import {useAccessControl} from "../lib/accessControl";
import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {useLocalization} from "../lib/localization";
import {useMemberAuth} from "../lib/memberAuth";
import {supabase} from "../supabase";
import {canDecide,official,planning,reveal,streamNames,streams,type Control} from "../lib/kickoff";
import "./kickoff.css";

export function useSeasonControl(){
 const [control,set]=useState<Control|null>(null);
 const [failed,fail]=useState(false);
 useEffect(()=>{
  let alive=true,seq=0;
  function load(){const id=++seq;void supabase.from("g3_season_control").select("planning_year,released").single().then(({data,error})=>{
   if(alive&&id===seq){fail(!!error||!data);if(data)set(data as Control)}
  })}
  load();window.addEventListener("focus",load);
  return ()=>{alive=false;window.removeEventListener("focus",load)}
 },[]);
 return {control,set,failed};
}
export function KickoffBanner(){
 const {control}=useSeasonControl(),{pick}=useLocalization();
 if(control?.planning_year!==2027||control.released)return null;
 return <Link className="ko-banner" to={planning}><strong dir="ltr">BIOCORE · 2027</strong><span>{pick("Season kickoff · 9 Jan · 19:00 Israel","פתיחת העונה · 9 בינואר · 19:00 שעון ישראל")}</span><b>{pick("Open kickoff","כניסה לקיקאוף")}</b></Link>
}
type Note={id:string;author:string;body:string;kind:string;workstream:string};
type Props={strategy:boolean;owner:(id:string)=>string;decide:(body:string,stream:string)=>void;assign:(title:string,details:string)=>void};
export function Kickoff({strategy,owner,decide,assign}:Props){
 const evidence=useAccessControl().can("view_evidence_search");const {profile}=useMemberAuth(),{pick}=useLocalization();
 const kinds:Record<string,string>={question:pick("Open question","שאלה פתוחה"),finding:pick("Finding","ממצא"),must:pick("Must have","יכולת חובה"),want:pick("Nice to have","יכולת רצויה"),alternative:pick("Alternative","חלופה")};
 const key="g3:kickoff:2027:"+profile?.id+":"+strategy;
 const [draft,setDraft]=useState(()=>{try{const saved=JSON.parse(localStorage.getItem(key)??"null");if(saved?.id&&typeof saved.body==="string"&&streams.includes(saved.workstream)&&saved.kind in kinds)return saved as Omit<Note,"author">}catch{/* storage unavailable */}
 return {body:"",kind:strategy?"must":"finding",workstream:"strategy",id:crypto.randomUUID()}});
 const [notes,setNotes]=useState<Note[]>([]),[error,setError]=useState(false),[busy,setBusy]=useState(false),[stored,store]=useState(false),[status,msg]=useState(""),[now,tick]=useState(Date.now),[filter,select]=useState("");
 useEffect(()=>{try{if(draft.body)localStorage.setItem(key,JSON.stringify(draft));else localStorage.removeItem(key);store(true)}catch{store(false)}},[draft,key]);
 useEffect(()=>{
  let alive=true,seq=0;
  function refresh(){if(document.hidden)return;const id=++seq;void supabase.from("kickoff_notes").select("id,author,body,kind,workstream").eq("planning_year",2027).order("created_at",{ascending:false}).then(({data,error})=>{
    if(alive&&id===seq){setError(!!error);if(data)setNotes(data as Note[])}
  })}
  refresh();const t=setInterval(()=>{tick(Date.now());refresh()},30000);
  window.addEventListener("online",refresh);window.addEventListener("focus",refresh);
  return ()=>{alive=false;clearInterval(t);window.removeEventListener("online",refresh);window.removeEventListener("focus",refresh)}
 },[]);
 async function save(){
  if(!profile||busy||!draft.body.trim())return;
  setBusy(true);msg("");
  try{
   const row={...draft,planning_year:2027,author:profile.id,body:draft.body.trim()};
   const {error}=await supabase.from("kickoff_notes").insert(row);
   if(error){if(error.code!=="23505")throw error;
    const {data}=await supabase.from("kickoff_notes").select("body,author,kind,workstream").eq("id",draft.id).single();
    if(!data||data.author!==row.author||data.body!==row.body||data.kind!==row.kind||data.workstream!==row.workstream)throw error}
   setNotes(list=>[row,...list.filter(n=>n.id!==row.id)]);setDraft({...draft,id:crypto.randomUUID(),body:""});msg(pick("Shared with the team","שותף עם הקבוצה"));
  }catch{msg(pick("Not confirmed. Check your connection and retry.","השיתוף לא אושר. בדקו חיבור ונסו שוב."))}
  finally{setBusy(false)}
 }
 const remaining=Math.max(0,Math.ceil((reveal-now)/60000));
 const rows=notes.filter(n=>(!filter||n.workstream===filter)&&(!strategy||!["finding","question"].includes(n.kind)));
 const options=streams.map(s=><option key={s} value={s}>{pick(s,streamNames[s])}</option>);
 return <section className="ko">
 <div className="ko-stage"><div><small dir="ltr">G3 6740 / BIOCORE 2027</small>
 <h2>{strategy?pick("Compare approaches","השוואת חלופות"):pick("Kickoff · 9 Jan · 19:00 Israel","קיקאוף · 9 בינואר · 19:00 שעון ישראל")}</h2>
 {remaining>0?<b>{pick("Time to reveal","עד החשיפה")} · {Math.floor(remaining/1440)} {pick("days","ימים")} <bdi>{Math.floor(remaining%1440/60)}:{String(remaining%60).padStart(2,"0")}</bdi></b>:<b>{pick("Check FIRST for published materials","בדקו אילו חומרים פורסמו באתר FIRST")}</b>}</div>
 <a href={official} target="_blank" rel="noreferrer">{pick("Broadcast & official resources","שידור וחומרים רשמיים")}</a></div>
 <div className="ko-links">{evidence?<Link to="/knowledge?view=sources&season=2027">{pick("Manual & updates","חוקים ועדכונים")}</Link>:<a href="https://www.firstinspires.org/resources/library/frc/season-materials" target="_blank" rel="noreferrer">{pick("Official materials","חומרים רשמיים")}</a>}<Link to="/work">{pick("My work","העבודה שלי")}</Link><Link to="/assistant?season=2027">{pick("Ask G3 Assist","שאלו את G3 Assist")}</Link><Link to="/projects">{pick("Projects & tasks","פרויקטים ומשימות")}</Link><Link to="/robot-build">{pick("Robot Build","בניית רובוט")}</Link></div>
 <p>{pick("Download official files before going offline. Shared updates and AI require internet. Verify rules against the current manual.","שמרו קבצים רשמיים לפני ניתוק. עדכונים משותפים ובינה מלאכותית דורשים אינטרנט. אמתו חוקים מול הספר העדכני.")}</p>
 <div className="ko-grid"><form className="hub-card" onSubmit={e=>{e.preventDefault();void save()}}>
 <h2>{strategy?pick("Propose a capability","הצעת יכולת"):pick("What did you learn?","מה גיליתם?")}</h2>
 <fieldset disabled={busy}><label>{pick("Team","תחום")}<select value={draft.workstream} onChange={e=>setDraft({...draft,id:crypto.randomUUID(),workstream:e.target.value})}>{options}</select></label>
 <label>{pick("Type","סוג")}<select value={draft.kind} onChange={e=>setDraft({...draft,id:crypto.randomUUID(),kind:e.target.value})}>{Object.entries(kinds).filter(([k])=>!strategy||!["finding","question"].includes(k)).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
 <label>{strategy?pick("Benefit, risk, cost and prototype test","תועלת, סיכון, עלות ובדיקת אבטיפוס"):pick("Finding or question · include rule and page","ממצא או שאלה · צרפו מספר חוק ועמוד")}<textarea dir="auto" rows={5} maxLength={1800} required value={draft.body} onChange={e=>{msg("");setDraft({...draft,id:crypto.randomUUID(),body:e.target.value})}}/></label>
 {draft.body&&<small>{stored?pick("Draft on this device only","טיוטה במכשיר זה בלבד"):pick("Local save unavailable","שמירה מקומית אינה זמינה")}</small>}
 <button disabled={!draft.body.trim()}>{pick("Share with team","שיתוף עם הקבוצה")}</button></fieldset><p role="status">{status}</p></form>
 <div><label>{pick("Team board","לוח הקבוצה")}<select value={filter} onChange={e=>select(e.target.value)}><option value="">{pick("All teams","כל התחומים")}</option>{options}</select></label>
 {error&&<p role="alert">{pick("Update failed. Showing last loaded notes.","העדכון נכשל. מוצגים הממצאים האחרונים שנטענו.")}</p>}
 {!rows.length&&!error&&<p>{pick("No entries yet","עדיין אין רשומות")}</p>}
 {rows.map(n=><article className="hub-card" key={n.id}><strong>{kinds[n.kind]} · {pick(n.workstream,streamNames[n.workstream])}</strong> · {owner(n.author)}<p dir="auto">{n.body}</p>
 {canDecide(profile?.role)&&<div className="ko-links"><button onClick={()=>decide(n.body,n.workstream)}>{pick("Draft decision","ניסוח החלטה")}</button><button onClick={()=>assign(n.body.slice(0,70),n.body)}>{pick("Prepare task","הכנת משימה")}</button></div>}</article>)}</div></div></section>
}
