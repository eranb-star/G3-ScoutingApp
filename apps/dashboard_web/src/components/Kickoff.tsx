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
export function Kickoff({strategy,owner,decide,assign,refreshId}:Props & {refreshId?:number}){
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
 },[refreshId]);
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
 const streamLabel=(s:string)=>pick(s==="drive_pit"?"Drive & pit":s[0].toUpperCase()+s.slice(1),streamNames[s]);
 const options=streams.map(s=><option key={s} value={s}>{streamLabel(s)}</option>);
 return <section className="ko">
 <div className="ko-stage"><div><small dir="ltr">G3 6740 / BIOCORE 2027</small>
 <h1>{strategy?pick("Robot strategy","אסטרטגיית הרובוט"):pick("Kickoff · 9 Jan · 19:00 Israel","קיקאוף · 9 בינואר · 19:00 שעון ישראל")}</h1>
 {strategy?pick("Describe one capability. Is it essential, optional or an alternative?","הציעו יכולת אחת לרובוט. האם היא חובה, רצויה או חלופה לרעיון קיים?"):remaining>0?<b>{pick("Time to reveal","עד החשיפה")} · {Math.floor(remaining/1440)} {pick("days","ימים")} <bdi>{Math.floor(remaining%1440/60)}:{String(remaining%60).padStart(2,"0")}</bdi></b>:<b>{pick("Check FIRST for published materials","בדקו אילו חומרים פורסמו באתר FIRST")}</b>}</div>
 <a href={official} target="_blank" rel="noreferrer">{pick("Broadcast & official resources","שידור וחומרים רשמיים")}</a></div>
 <div className="ko-links">{evidence?<Link to="/knowledge?view=sources&season=2027">{pick("Manual & updates","חוקים ועדכונים")}</Link>:<a href="https://www.firstinspires.org/resources/library/frc/season-materials" target="_blank" rel="noreferrer">{pick("Official materials","חומרים רשמיים")}</a>}<Link to="/assistant?season=2027">{pick("Ask G3 Assist","שאלו את G3 Assist")}</Link>{!strategy&&<><Link to="/work">{pick("My work","העבודה שלי")}</Link><Link to="/projects">{pick("Projects & tasks","פרויקטים ומשימות")}</Link><Link to="/robot-build">{pick("Robot Build","בניית רובוט")}</Link></>}</div>
 <div className="ko-grid"><form className="ko-compose" onSubmit={e=>{e.preventDefault();void save()}}>
 <h2>{strategy?pick("Propose a capability","הצעת יכולת"):pick("Share a finding or question","שיתוף ממצא או שאלה")}</h2>
 <fieldset disabled={busy}><label>{pick("Team","תחום")}<select value={draft.workstream} onChange={e=>setDraft({...draft,id:crypto.randomUUID(),workstream:e.target.value})}>{options}</select></label>
 <label>{pick("Type","סוג")}<select value={draft.kind} onChange={e=>setDraft({...draft,id:crypto.randomUUID(),kind:e.target.value})}>{Object.entries(kinds).filter(([k])=>!strategy||!["finding","question"].includes(k)).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
 <label className="ko-body">{strategy?pick("How would you test it?","איך נבדוק את זה?"):pick("What did you learn?","מה גיליתם?")}<textarea placeholder={strategy?pick("Describe the benefit, risk, cost and prototype test.","תארו את התועלת, הסיכון, העלות ובדיקת האבטיפוס."):pick("Describe one finding or question. Include the rule number and page if relevant.","כתבו ממצא או שאלה אחת. אם יש חוק רלוונטי, ציינו את מספרו ואת העמוד.")} dir="auto" rows={4} maxLength={1800} required value={draft.body} onChange={e=>{msg("");setDraft({...draft,id:crypto.randomUUID(),body:e.target.value})}}/></label>
 {draft.body&&<small>{stored?pick("Draft on this device only","טיוטה במכשיר זה בלבד"):pick("Local save unavailable","שמירה מקומית אינה זמינה")}</small>}
 <button disabled={!draft.body.trim()}>{pick("Share with team","שיתוף עם הקבוצה")}</button></fieldset><p role="status">{status}</p></form>
 <section className="ko-board"><div className="ko-head"><h2>{pick("Team board","לוח הקבוצה")} <span>{rows.length}</span></h2><select aria-label={pick("Filter by team","סינון לפי תחום")} value={filter} onChange={e=>select(e.target.value)}><option value="">{pick("All teams","כל התחומים")}</option>{options}</select></div>
 {error&&<p role="alert">{pick("Update failed. Showing last loaded notes.","העדכון נכשל. מוצגים הממצאים האחרונים שנטענו.")}</p>}
 {!rows.length&&!error&&<div className="ko-empty">
 <svg width="88" height="74" viewBox="0 0 88 74" fill="none" stroke="#ac0064" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
 <rect x="12" y="15" width="45" height="49" rx="6" fill="#ffdaed" transform="rotate(-12 34 39)"/>
 <g transform="rotate(7 47 36)"><rect x="26" y="9" width="46" height="53" rx="6" fill="white"/><path d="M37 24h14m-14 9h24m-24 9h19"/></g>
 <circle cx="67" cy="54" r="13" fill="#ac0064"/><path d="M61 54h12m-6-6v12" stroke="white"/></svg>
 <strong>{filter?pick("No posts for this team","אין עדיין פרסומים בתחום הזה"):strategy?pick("No proposals yet","עדיין אין הצעות"):pick("No posts yet","עדיין אין פרסומים")}</strong>
 {filter?<button onClick={()=>select("")}>{pick("Show all teams","הצגת כל התחומים")}</button>:<p>{strategy?pick("Share a proposal to compare it with the team's other ideas.","שתפו הצעה כדי להשוות אותה לרעיונות נוספים של הקבוצה."):pick("Choose a team and share a finding or question. Everyone will see it here.","בחרו תחום ושתפו ממצא או שאלה. כל הקבוצה תראה אותם כאן.")}</p>}</div>}
 {rows.map(n=><article key={n.id}><strong>{kinds[n.kind]} · {streamLabel(n.workstream)}</strong> · {owner(n.author)}<p dir="auto">{n.body}</p>
 {canDecide(profile?.role)&&<div className="ko-links"><button onClick={()=>decide(n.body,n.workstream)}>{pick("Draft decision","ניסוח החלטה")}</button><button onClick={()=>assign(n.body.slice(0,70),n.body)}>{pick("Prepare task","הכנת משימה")}</button></div>}</article>)}</section></div>
 <p className="ko-guidance">{pick("Sharing and AI require internet. Download the latest manual before going offline and check rules against it.","שיתוף ובינה מלאכותית דורשים אינטרנט. הורידו את ספר החוקים העדכני לפני ניתוק ואמתו מולו את החוקים.")}</p></section>
}
