import {AutoCheckout,supportsAutoCheckout,autoCheckoutGeneration} from '../lib/autoCheckout';
import {enrollAfterCheckIn} from '../lib/autoCheckoutEnrollment';
import AutoCheckoutPanel,{AutoCheckoutAdmin} from '../components/AutoCheckoutPanel';
import WorkshopPlanner from '../components/WorkshopPlanner';
import PersonalAttendance from '../components/PersonalAttendance';
import WorkshopSessionControls,{SessionAudit} from "../components/WorkshopSessionControls";
import {browserLocationAttendance} from '../lib/browserAttendance';
import { FormEvent, useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../supabase";
import { useMemberAuth } from "../lib/memberAuth";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { useLocalization } from "../lib/localization";

const WifiInfo = registerPlugin<{ getCurrentNetwork(): Promise<{ ssid: string }> }>("WifiInfo");

type TeamMeeting = SessionAudit & {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  attendance_closes_at: string;
  status: "scheduled" | "open" | "closed" | "cancelled";
  meeting_type: string;
};

const israelDateTime = new Intl.DateTimeFormat("en-IL", {
  timeZone: "Asia/Jerusalem", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
});

function isMeetingWindowAvailable(meeting: Pick<TeamMeeting,"starts_at"|"ends_at"|"attendance_closes_at">, now = new Date()) {
  const starts = new Date(meeting.starts_at);
  const ends = new Date(meeting.attendance_closes_at??meeting.ends_at);
  return now.getTime() >= starts.getTime() - 60 * 60 * 1000
    && now.getTime() <= ends.getTime();
}

type ActionCardProps = {
  eyebrow: string;
  title: string;
  body: string;
  action: string;
  onClick: () => void;
  tone?: "pink" | "dark" | "plain";
};

function ActionCard({ eyebrow, title, body, action, onClick, tone = "plain" }: ActionCardProps) {
  return (
    <article className={`hub-card hub-action-card hub-tone-${tone}`}>
      <div className="hub-eyebrow">{eyebrow}</div>
      <h2>{title}</h2>
      <p>{body}</p>
      <button type="button" className="hub-button" onClick={onClick}>
        {action}
      </button>
    </article>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="hub-empty">
      <div className="hub-empty-mark" aria-hidden="true">G3</div>
      <h2>{title}</h2>
      <p>{body}</p>
    </div>
  );
}

export function HomePage({ isAdmin }: { isAdmin: boolean }) {
  const navigate = useNavigate();
  const { pick } = useLocalization();
  const { profile } = useMemberAuth();
  const [activeMeeting, setActiveMeeting] = useState<TeamMeeting | null>(null);
  const [sessionRevision,setSessionRevision]=useState(0);
  const [nextMeeting, setNextMeeting] = useState<TeamMeeting | null>(null);
  const [openTasks, setOpenTasks] = useState(0);
  const competitionSeason = new Date().getMonth() <= 4;

  useEffect(() => {
    const now = new Date().toISOString();
    Promise.all([
      supabase.from("team_meetings").select("id,title,starts_at,ends_at,attendance_closes_at,status,meeting_type,opened_by,closed_by,opened_at,closed_at,opened_automatically,closed_automatically").eq("status", "open").lte("starts_at", now).gte("attendance_closes_at", now).order("starts_at").limit(1),
      supabase.from("team_meetings").select("id,title,starts_at,ends_at,attendance_closes_at,status,meeting_type,opened_by,closed_by,opened_at,closed_at,opened_automatically,closed_automatically").eq("status", "scheduled").gt("starts_at", now).order("starts_at").limit(1),
      supabase.from("project_tasks").select("id", { count: "exact", head: true }).neq("status", "done").eq("archived", false),
    ]).then(([openResult, nextResult, taskResult]) => {
      setActiveMeeting((openResult.data?.[0] ?? null) as TeamMeeting | null);
      setNextMeeting((nextResult.data?.[0] ?? null) as TeamMeeting | null);
      setOpenTasks(taskResult.count ?? 0);
    });
  }, [profile?.id,sessionRevision]);

  return (
    <div className="hub-page">
      <section className="hub-hero">
        <div>
          <div className="hub-eyebrow">Glue Gun &amp; Glitter · Team Hub</div>
          <h1>{pick("One team. One place.","קבוצה אחת. מקום אחד.")}</h1>
          <p>{pick("Meetings, attendance, communication and competition operations—connected around the people building G3.","פגישות, נוכחות, תקשורת ותפעול תחרויות — מחוברים סביב האנשים שבונים את G3.")}</p>
        </div>
        <img src="/logoG3.png" alt="Glue Gun and Glitter G3" className="hub-hero-logo" />
      </section>

      <section className="hub-now" aria-label="Current team status">
        <div className="hub-live-dot" aria-hidden="true" />
        <div>
          <strong>{activeMeeting ? pick(`${activeMeeting.title} is open`, `${activeMeeting.title} פתוח`) : pick("Workshop check-in is offline", "דיווח הנוכחות לסדנה אינו פעיל")}</strong>
          <span>{activeMeeting ? pick("Use the center button to check in or out.", "השתמשו בכפתור המרכזי לדיווח כניסה או יציאה.") : nextMeeting ? `${pick("Next:", "הבא:")} ${nextMeeting.title} · ${israelDateTime.format(new Date(nextMeeting.starts_at))}` : pick("Open the schedule for upcoming team activity.", "פתחו את לוח הזמנים לפעילות הקבוצה הקרובה.")}</span>
        </div>
        {activeMeeting ? <button className="hub-button hub-now-action" onClick={() => navigate("/check-in")}>{pick("Check in", "כניסה")}</button> : null}
        {isAdmin ? <span className="hub-role-chip">ADMIN</span> : null}
      </section>

      <div className="hub-card-grid">
        <ActionCard
          eyebrow={pick("Team calendar","יומן הקבוצה")}
          title={pick("Schedule","לוח זמנים")}
          body={pick("See workdays, subteam meetings, competitions and deadlines.","ימי עבודה, מפגשי תתי־קבוצות, תחרויות ומועדי יעד.")}
          action={pick("Open schedule","פתיחת לוח הזמנים")}
          onClick={() => navigate("/schedule")}
          tone="plain"
        />
        <ActionCard
          eyebrow={pick("FRC build operations","תפעול בניית FRC")}
          title={pick("Work","עבודה")}
          body={pick(`${openTasks} open tasks across robot subsystems and team projects.`, `${openTasks} משימות פתוחות במערכות הרובוט ובפרויקטי הקבוצה.`)}
          action={pick("Open workspace","פתיחת מרחב העבודה")}
          onClick={() => navigate("/work")}
          tone="pink"
        />
        <ActionCard
          eyebrow={competitionSeason ? pick("FRC competition season", "עונת תחרויות FRC") : pick("FRC competition archive", "ארכיון תחרויות FRC")}
          title={pick("Competition","תחרות")}
          body={competitionSeason ? pick("Scouting, match readiness, strategy and alliance tools are ready.", "סקאוטינג, מוכנות למשחק, אסטרטגיה וכלי בריתות מוכנים.") : pick("Scouting, analysis and previous event knowledge remain available here.", "סקאוטינג, ניתוח וידע מאירועים קודמים זמינים כאן.")}
          action={pick("Enter competition mode","כניסה למצב תחרות")}
          onClick={() => navigate("/competition")}
          tone="dark"
        />
      </div>
    </div>
  );
}

export function SchedulePage() {
  const { pick, language } = useLocalization();
  const { profile } = useMemberAuth();
  const isAdmin = profile?.role === "admin";
  const [meetings, setMeetings] = useState<TeamMeeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("Special workshop meeting");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");

  async function loadMeetings() {
    setLoading(true);
    await supabase.rpc("ensure_workshop_schedule", { days_ahead: 120 });
    const { data, error } = await supabase.from("team_meetings")
      .select("id,title,starts_at,ends_at,attendance_closes_at,status,meeting_type,opened_by,closed_by,opened_at,closed_at,opened_automatically,closed_automatically")
      .gte("ends_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
      .neq("status", "cancelled").order("starts_at").limit(30);
    setMessage(error?.message ?? "");
    setMeetings((data ?? []) as TeamMeeting[]);
    setLoading(false);
  }

  useEffect(() => { void loadMeetings(); }, []);

  async function setStatus(id: string, status: TeamMeeting["status"]) {
    const { error } = await supabase.rpc("set_meeting_status", { meeting_id: id, next_status: status });
    setMessage(error?.message ?? "");
    if (!error) await loadMeetings();
  }

  async function createSpecial(event: FormEvent) {
    event.preventDefault();
    if (!profile || !start || !end) return;
    const startsAt = new Date(start);
    const endsAt = new Date(end);
    if (endsAt <= startsAt) return setMessage("End time must be after start time.");
    const { error } = await supabase.from("team_meetings").insert({
      title: title.trim(), meeting_date: start.slice(0, 10), starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString(),
      meeting_type: "special", status: "scheduled", created_by: profile.id,
    });
    setMessage(error?.message ?? "Meeting created.");
    if (!error) { setShowCreate(false); setStart(""); setEnd(""); await loadMeetings(); }
  }

  return (
    <div className="hub-page">
      <header className="hub-page-header">
        <div><div className="hub-eyebrow">{pick("Team calendar · Israel time","יומן הקבוצה · שעון ישראל")}</div><h1>{pick("Schedule","לוח זמנים")}</h1><p>{pick("Scheduled workshops open for check-in one hour before their start. Times below follow the configured schedule.","מפגשי סדנה נפתחים לכניסה שעה לפני ההתחלה. הזמנים לפי לוח הזמנים המוגדר.")}</p></div>
        <WorkshopPlanner onUpdated={()=>void loadMeetings()}/>{isAdmin ? <button className="hub-button" onClick={() => setShowCreate((value) => !value)}>{pick("Add special meeting","הוספת מפגש מיוחד")}</button> : null}
      </header>
      {showCreate ? <form className="hub-card schedule-create" onSubmit={createSpecial}>
        <label>{pick("Meeting name","שם המפגש")}<input required value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label>{pick("Starts","התחלה")}<input required type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></label>
        <label>{pick("Ends","סיום")}<input required type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
        <button className="hub-button">{pick("Create meeting","יצירת מפגש")}</button>
      </form> : null}
      {message ? <div className="auth-message" role="status">{message}</div> : null}
      <section className="hub-card schedule-list">
        {loading ? <p>{pick("Loading schedule…","טוען לוח זמנים…")}</p> : meetings.length === 0 ? <EmptyState title={pick("No upcoming meetings","אין מפגשים קרובים")} body={pick("The recurring workshop schedule could not be loaded.","לא ניתן לטעון את לוח מפגשי הסדנה.")} /> : meetings.map((meeting) => (
          <article className="schedule-row" key={meeting.id}>
            <div className={`schedule-date status-${meeting.status}`}><strong>{israelDateTime.format(new Date(meeting.starts_at)).split(",")[0]}</strong><span>{new Intl.DateTimeFormat("en-IL", {timeZone:"Asia/Jerusalem",day:"2-digit",month:"2-digit"}).format(new Date(meeting.starts_at))}</span></div>
            <div className="schedule-info"><strong>{meeting.title}</strong><span>{new Intl.DateTimeFormat(language==="he"?"he-IL":"en-IL", {timeZone:"Asia/Jerusalem",weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}).format(new Date(meeting.starts_at))}–{new Intl.DateTimeFormat(language==="he"?"he-IL":"en-IL", {timeZone:"Asia/Jerusalem",hour:"2-digit",minute:"2-digit"}).format(new Date(meeting.ends_at))}</span><small>{meeting.meeting_type} · {meeting.status}</small><WorkshopSessionControls meeting={meeting} onUpdated={()=>void loadMeetings()}/></div>
            {isAdmin ? <div className="schedule-actions">{meeting.status !== "open" ? <button onClick={() => setStatus(meeting.id, "open")}>{pick("Open","פתיחה")}</button> : null}<button onClick={() => setStatus(meeting.id, "cancelled")}>{pick("Cancel","ביטול")}</button></div> : null}
          </article>
        ))}
      </section>
    </div>
  );
}

export function CheckInPage() {
  const nativeApp=Capacitor.isNativePlatform();
  const requestLock=useRef(false);
  const [attendanceReady,setAttendanceReady]=useState(false);
  const { pick } = useLocalization();
  const { profile,session } = useMemberAuth();
  const [activeMeeting, setActiveMeeting] = useState<TeamMeeting | null>(null);
  const [attendance, setAttendance] = useState<{ id?:string; meeting_id?:string; checked_in_at: string; checked_out_at: string | null } | null>(null);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [locationConfigured, setLocationConfigured] = useState<boolean | null>(null);
  const [sessionRevision,setSessionRevision]=useState(0);
  const [nextMeeting, setNextMeeting] = useState<TeamMeeting | null>(null);

  useEffect(()=>{const refresh=()=>{if(!requestLock.current)setSessionRevision(n=>n+1);};const visible=()=>{if(document.visibilityState==='visible')refresh();};window.addEventListener('focus',refresh);window.addEventListener('g3-attendance-refresh',refresh);document.addEventListener('visibilitychange',visible);return()=>{window.removeEventListener('focus',refresh);window.removeEventListener('g3-attendance-refresh',refresh);document.removeEventListener('visibilitychange',visible);};},[]);
  async function loadAttendance(meeting: TeamMeeting | null) {
    if (!meeting || !profile) { setAttendance(null); return; }
    const { data, error } = await supabase.from("attendance_records").select("id,checked_in_at,checked_out_at").eq("meeting_id", meeting.id).eq("member_id", profile.id).order("checked_in_at", { ascending: false }).limit(1).maybeSingle();
    if(error)throw error;
    setAttendance(data as typeof attendance);
  }

  useEffect(() => {
    setAttendanceReady(false);
    const currentTime = new Date();
    const now = currentTime.toISOString();
    Promise.all([
      supabase.from("team_meetings").select("id,title,starts_at,ends_at,attendance_closes_at,status,meeting_type,opened_by,closed_by,opened_at,closed_at,opened_automatically,closed_automatically").in("status", ["open","scheduled"]).lte("starts_at",new Date(Date.now()+3600000).toISOString()).gte("attendance_closes_at",now).order("opened_at", { ascending: false }),
      supabase.from("team_meetings").select("id,title,starts_at,ends_at,attendance_closes_at,status,meeting_type,opened_by,closed_by,opened_at,closed_at,opened_automatically,closed_automatically").in("status", ["scheduled","open"]).gt("starts_at", now).order("starts_at").limit(1),
      profile ? supabase.from("attendance_records").select("id,meeting_id,checked_in_at,checked_out_at").eq("member_id",profile.id).is("checked_out_at",null).order("checked_in_at",{ascending:false}).limit(1).maybeSingle() : Promise.resolve({data:null}),
    ]).then(async([openResult, nextResult, activeResult]) => {
      if(openResult.error||nextResult.error||('error' in activeResult&&activeResult.error)){setMessage(pick("Attendance could not load. Check your connection and reload before trying again.","לא ניתן לטעון נוכחות. בדקו חיבור ורעננו לפני ניסיון נוסף."));return;}
      const openMeetings=(openResult.data ?? []) as TeamMeeting[],activeRecord=activeResult.data as {id:string;meeting_id:string;checked_in_at:string;checked_out_at:null}|null;
      let meeting = (activeRecord?openMeetings.find(item=>item.id===activeRecord.meeting_id):null) ?? openMeetings.find(item => isMeetingWindowAvailable(item, currentTime)) ?? null;
      if(activeRecord&&!meeting){const{data}=await supabase.from("team_meetings").select("id,title,starts_at,ends_at,attendance_closes_at,status,meeting_type,opened_by,closed_by,opened_at,closed_at,opened_automatically,closed_automatically").eq("id",activeRecord.meeting_id).maybeSingle();meeting=data as TeamMeeting|null;}
      setActiveMeeting(meeting);
      setNextMeeting((nextResult.data?.[0] ?? null) as TeamMeeting | null);
      if(activeRecord&&meeting?.id===activeRecord.meeting_id)setAttendance(activeRecord);else await loadAttendance(meeting);
      setAttendanceReady(true);
    }).catch(()=>setMessage(pick("Attendance could not load. Check your connection and reload.","לא ניתן לטעון נוכחות. בדקו חיבור ורעננו.")));
    if (profile?.role === "admin") supabase.from("workshop_locations").select("id").eq("active", true).maybeSingle().then(({ data }) => setLocationConfigured(Boolean(data)));
  }, [profile?.id,sessionRevision]);

  async function verifyAndRecord(action: "open_workshop" | "check_in" | "check_out", preferred: "location" | "wifi") {
    if (!attendanceReady||requestLock.current||(action !== "open_workshop" && !activeMeeting)) return;
    requestLock.current=true;
    const autoGeneration=autoCheckoutGeneration();
    setWorking(true);
    const refreshSavedAttendance = async (meeting: TeamMeeting | null) => {
      try { await loadAttendance(meeting); }
      catch { setAttendanceReady(false); setMessage(pick("Saved successfully, but the latest attendance could not reload. Refresh this page before another action.","נשמר בהצלחה, אך לא ניתן לרענן את הנוכחות. רעננו את הדף לפני פעולה נוספת.")); }
    };
    const submit = async (verification: "location" | "wifi", details: Record<string, unknown>) => {
      const { data, error } = await supabase.functions.invoke("attendance", { body: { action, meetingId: activeMeeting?.id, attendanceId: action === "check_out" ? attendance?.id : undefined, verification, ...details } });
      if (error || data?.error) {
        const functionContext = (error as { context?: Response } | null)?.context;
        let reason = data?.error as string | undefined;
        if (!reason && functionContext) {
          try { reason = (await functionContext.clone().json())?.error; } catch { /* friendly fallback below */ }
        }
        setAttendanceReady(false);
        return {ok:false,reason:reason || pick("Check-in could not be completed. Confirm that you are at Shvilim High School and try again.","לא ניתן להשלים את דיווח הנוכחות. ודאו שאתם נמצאים בשטח תיכון שבילים ונסו שוב.")};
      }
      else if (action === "open_workshop") {
        const opened = data.meeting as TeamMeeting;
        setActiveMeeting(opened);
        setMessage(data.alreadyOpen ? pick("A workshop session is already open.","מפגש סדנה כבר פתוח.") : pick("Workshop opened. You can now check in.","הסדנה נפתחה. כעת ניתן לדווח כניסה."));
        await refreshSavedAttendance(opened);
      } else { setMessage(action === "check_in" ? pick("Your check-in was saved.","הכניסה שלך נשמרה.") : pick("Your check-out was saved.","היציאה שלך נשמרה.")); await refreshSavedAttendance(activeMeeting); window.dispatchEvent(new Event("g3-attendance-changed"));
        const enrolled=await enrollAfterCheckIn({native:supportsAutoCheckout(),action,saved:true,attendanceId:data?.attendance?.id,memberId:profile?.id,token:session?.access_token,isCurrent:()=>autoGeneration===autoCheckoutGeneration()},AutoCheckout);
        if(enrolled==='active')setMessage(pick('Check-in saved · Automatic checkout is active.','הכניסה נרשמה · צ׳ק־אאוט אוטומטי פעיל.'));
        else if(enrolled==='observe')setMessage(pick('Check-in saved · Automatic checkout is in observation mode and will not close attendance.','הכניסה נרשמה · הזיהוי במצב תצפית ולא יסגור נוכחות.'));
        else if(enrolled==='permission')setMessage(pick('Check-in saved. Automatic checkout is NOT active: allow precise location all the time, then retry inside the workshop.','הכניסה נרשמה. צ׳ק־אאוט אוטומטי אינו פעיל: אשרו מיקום מדויק וכל הזמן, ואז נסו הפעלה מתוך הסדנה.'));
        else if(enrolled==='failed')setMessage(pick('Check-in saved. Automatic checkout could not start. Retry inside the workshop; do not check in again.','הכניסה נרשמה. הצ׳ק־אאוט האוטומטי לא הופעל. נסו הפעלה מתוך הסדנה; אין צורך לדווח כניסה שוב.'));
        window.dispatchEvent(new Event('g3-auto-checkout-changed')); }
      return {ok:true,reason:""};
    };
    if(!nativeApp){
      requestLock.current=true;
      setMessage(pick("Requesting your current location…","מבקש את המיקום הנוכחי…"));
      try{await browserLocationAttendance(navigator.geolocation,async details=>{const result=await submit("location",details);if(!result.ok)throw Error(result.reason);});}
      catch(error){setAttendanceReady(false);setMessage(error instanceof Error?error.message:pick("Attendance could not be confirmed. Check your connection and try again.","לא ניתן לאשר נוכחות. בדקו חיבור ונסו שוב."));}
      finally{requestLock.current=false;setWorking(false);}
      return;
    }
    const verifyWifi = async (fallbackReason?:string) => {
      setMessage(fallbackReason?pick(`${fallbackReason} Trying the trusted school Wi-Fi…`,`${fallbackReason} מנסה לאמת באמצעות רשת בית הספר…`):pick("Reading the connected school Wi-Fi…","קורא את רשת בית הספר המחוברת…"));
      try { const { ssid } = await WifiInfo.getCurrentNetwork(); const result=await submit("wifi", { ssid });if(!result.ok)setMessage(result.reason); }
      catch(error) { setAttendanceReady(false);setMessage(error instanceof Error?error.message:pick("The school Wi-Fi could not be verified. Confirm Wi-Fi is enabled and grant the requested permission.","לא ניתן לאמת את רשת בית הספר. ודאו שה-Wi-Fi פעיל ואשרו את ההרשאה המבוקשת.")); }
      requestLock.current=false;setWorking(false);
    };
    if(preferred==="wifi")return void verifyWifi();
    setMessage(pick("Requesting one precise GPS reading…","מבקש קריאת GPS מדויקת אחת…"));
    if (!navigator.geolocation) return void verifyWifi(pick("GPS is unavailable.","ה-GPS אינו זמין."));
    navigator.geolocation.getCurrentPosition(
      async(position) => {try{const result=await submit("location", { latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy });if(!result.ok)setMessage(result.reason);}catch{setAttendanceReady(false);setMessage(pick("Could not confirm attendance. Check status before trying again.","לא ניתן לאשר נוכחות. בדקו סטטוס לפני ניסיון נוסף."));}finally{requestLock.current=false;setWorking(false);}},
      () => void verifyWifi(pick("GPS could not provide a reliable reading.","ה-GPS לא הצליח לספק קריאה אמינה.")),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }
  return (
    <div className="hub-page">
      <header className="hub-page-header">
        <div><div className="hub-eyebrow">{pick("Attendance","נוכחות")}</div><h1>{pick("My attendance","הנוכחות שלי")}</h1><p>{pick("Manual check-in and checkout verify your location. Optional Android departure detection requires your consent.","צ׳ק־אין וצ׳ק־אאוט ידניים מאמתים את המיקום. זיהוי יציאה אופציונלי ב־Android דורש את הסכמתך.")}</p></div>
      </header>
      <section className="hub-card hub-checkin-card">
        <div className="hub-location-ring" aria-hidden="true"><span /></div>
        <div>
          <div className="hub-status-label">{activeMeeting ? pick("MEETING OPEN","המפגש פתוח") : pick("NO ACTIVE MEETING","אין מפגש פעיל")}</div>
          <h2>{activeMeeting ? activeMeeting.title : pick("Workshop check-in is currently offline","דיווח הנוכחות לסדנה אינו פעיל כרגע")}</h2>
          {!activeMeeting && nextMeeting ? <p className="next-meeting-note"><strong>{pick("Next scheduled meeting:","המפגש המתוכנן הבא:")}</strong> {nextMeeting.title} · {israelDateTime.format(new Date(nextMeeting.starts_at))}. {pick("If you are at school for unscheduled work, you may open an ad-hoc session below.","אם אתם בבית הספר לעבודה שלא תוכננה מראש, ניתן לפתוח מפגש מיוחד למטה.")}</p> : null}
          <p>{pick("The app requests one location reading, verifies that you are at the workshop, and discards the raw coordinates.","האפליקציה מבקשת קריאת מיקום אחת, מאמתת שאתם בסדנה ומוחקת את הקואורדינטות הגולמיות.")}</p>
          <PersonalAttendance meetingId={activeMeeting?.id} busy={working} uncertain={!attendanceReady&&!working}/>
          {activeMeeting&&<WorkshopSessionControls meeting={activeMeeting} onUpdated={()=>setSessionRevision(n=>n+1)}/>}
          <div className="attendance-verification-actions"><button type="button" className="hub-button" disabled={!attendanceReady || working} onClick={() => verifyAndRecord(activeMeeting ? attendance && !attendance.checked_out_at ? "check_out" : "check_in" : "open_workshop","location")}>{working ? pick("Verifying…","מאמת…") : attendance?.checked_out_at ? pick("Check in again","כניסה נוספת") : attendance ? pick("Check out","דיווח יציאה") : activeMeeting ? pick("Check in","דיווח כניסה") : pick("Open workshop","פתיחת סדנה")}</button>{nativeApp&&<button type="button" className="attendance-wifi-button" disabled={!attendanceReady || working} onClick={() => verifyAndRecord(activeMeeting ? attendance && !attendance.checked_out_at ? "check_out" : "check_in" : "open_workshop","wifi")}>{pick("School Wi-Fi","רשת בית הספר")}</button>}</div>
          <small className="attendance-method-help">{!nativeApp?pick("Allow precise location for this website. Check-in and check-out must be at the workshop. If location is unavailable indoors, try near an entrance; browser Wi-Fi verification is not supported.","אפשרו מיקום מדויק לאתר. כניסה ויציאה מחייבות נוכחות בסדנה. אם אין מיקום בתוך המבנה, נסו ליד הכניסה; אימות Wi-Fi אינו נתמך בדפדפן."):pick("Use GPS outdoors. Inside the school, connect to the registered school Wi-Fi and choose School Wi-Fi.","מחוץ למבנה השתמשו ב-GPS. בתוך בית הספר התחברו לרשת הרשומה ובחרו רשת בית הספר.")}</small>
          {message ? <div className="auth-message" role="status">{message}</div> : null}
          {profile?.role === "admin" && locationConfigured === false ? <div className="auth-message auth-error">{pick("Administrator setup required: workshop coordinates are not configured yet.","נדרשת הגדרת מנהל: מיקום הסדנה טרם הוגדר.")}</div> : null}
        </div>
      </section>
      <AutoCheckoutPanel attendanceId={attendance?.id} open={!!attendance&&!attendance.checked_out_at} ready={attendanceReady&&!working}/><AutoCheckoutAdmin/><div className="hub-privacy-note"><strong>{pick("Privacy by design","פרטיות כברירת מחדל")}</strong><span>{pick("Optional Android departure detection requires explicit background-location permission. No route history is stored. Admin corrections are audited.","זיהוי יציאה אופציונלי ב-Android דורש אישור מפורש למיקום ברקע. לא נשמר מסלול תנועה. תיקוני מנהל מתועדים.")}</span></div>
    </div>
  );
}

export function MessagesPage() {
  const { pick } = useLocalization();
  const navigate = useNavigate();
  const { profile } = useMemberAuth();
  const [announcements, setAnnouncements] = useState<Array<{id:string;title:string;body:string;priority:string;published_at:string;meeting_id:string|null;archived:boolean}>>([]);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [showCompose, setShowCompose] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState("normal");
  const [audience, setAudience] = useState("all");
  const [audienceSubteam, setAudienceSubteam] = useState("");
  const [meetingId, setMeetingId] = useState("");
  const [messageMeetings, setMessageMeetings] = useState<TeamMeeting[]>([]);
  const [message, setMessage] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  async function loadMessages() {
    if (!profile) return;
    let announcementsQuery = supabase.from("announcements").select("id,title,body,priority,published_at,meeting_id,archived").order("published_at", { ascending: false });
    announcementsQuery = announcementsQuery.eq("archived", profile.role === "admin" ? showArchived : false);
    const [{ data }, { data: receipts }] = await Promise.all([
      announcementsQuery,
      supabase.from("announcement_reads").select("announcement_id").eq("member_id", profile.id),
    ]);
    setAnnouncements((data ?? []) as typeof announcements);
    setReadIds(new Set((receipts ?? []).map((row) => row.announcement_id as string)));
  }
  useEffect(() => {
    void loadMessages();
    supabase.from("team_meetings").select("id,title,starts_at,ends_at,attendance_closes_at,status,meeting_type,opened_by,closed_by,opened_at,closed_at,opened_automatically,closed_automatically").gte("ends_at", new Date().toISOString()).order("starts_at").limit(20).then(({data}) => setMessageMeetings((data ?? []) as TeamMeeting[]));
  }, [profile?.id, showArchived]);

  async function markRead(id: string) {
    if (!profile || readIds.has(id)) return;
    const {error}=await supabase.from("announcement_reads").upsert({ announcement_id: id, member_id: profile.id },{onConflict:"announcement_id,member_id",ignoreDuplicates:true});
    if(error){setMessage(error.message);return;}
    setReadIds((current) => new Set(current).add(id));
    window.dispatchEvent(new Event("g3-announcements-changed"));
  }

  async function publish(event: FormEvent) {
    event.preventDefault();
    if (!profile) return;
    const { data: announcement, error } = await supabase.from("announcements").insert({ title: title.trim(), body: body.trim(), priority, audience, audience_subteam: audience === "subteam" ? audienceSubteam.trim() : null, meeting_id: meetingId || null, created_by: profile.id }).select("id").single();
    if (error || !announcement) { setMessage(error?.message ?? "Announcement could not be published."); return; }
    const { data: delivery, error: pushError } = await supabase.functions.invoke("send-push", { body: { announcementId: announcement.id } });
    const delivered = typeof delivery?.delivered === "number" ? delivery.delivered : 0;
    setMessage(pushError ? pick("Announcement published. Push delivery could not be completed.","ההודעה פורסמה, אך שליחת ההתראה לא הושלמה.") : pick(`Announcement published. ${delivered} push notification${delivered === 1 ? "" : "s"} delivered.`,`ההודעה פורסמה. נשלחו ${delivered} התראות.`));
    setTitle(""); setBody(""); setPriority("normal"); setAudience("all"); setAudienceSubteam(""); setMeetingId(""); setShowCompose(false); await loadMessages(); window.dispatchEvent(new Event("g3-announcements-changed"));
  }
  async function archiveAnnouncement(id: string) {
    if (!window.confirm(pick("Archive this announcement? Team members will no longer see it.","להעביר את ההודעה לארכיון? חברי הקבוצה לא יראו אותה יותר."))) return;
    const { error } = await supabase.from("announcements").update({ archived: true }).eq("id", id);
    setMessage(error?.message ?? pick("Announcement archived.","ההודעה הועברה לארכיון."));
    if (!error) { await loadMessages(); window.dispatchEvent(new Event("g3-announcements-changed")); }
  }
  async function deleteAnnouncement(id: string) {
    if (!window.confirm(pick("Permanently delete this announcement? This cannot be undone.","למחוק את ההודעה לצמיתות? לא ניתן לבטל פעולה זו."))) return;
    const { error } = await supabase.from("announcements").delete().eq("id", id);
    setMessage(error?.message ?? pick("Announcement deleted.","ההודעה נמחקה."));
    if (!error) { await loadMessages(); window.dispatchEvent(new Event("g3-announcements-changed")); }
  }
  return (
    <div className="hub-page">
      <header className="hub-page-header">
        <div><div className="hub-eyebrow">{pick("Communication","תקשורת")}</div><h1>{pick("Announcements","הודעות")}</h1><p>{pick("Team updates, important notices and event information.","עדכוני קבוצה, הודעות חשובות ומידע על אירועים.")}</p></div>
        {profile?.role === "admin" ? <div className="message-header-actions"><button className="hub-button secondary" onClick={() => setShowArchived((value) => !value)}>{showArchived?pick("Current announcements","הודעות פעילות"):pick("Archive","ארכיון")}</button><button className="hub-button" onClick={() => setShowCompose((value) => !value)}>{pick("New announcement","הודעה חדשה")}</button></div> : null}
      </header>
      {showCompose ? <form className="hub-card announcement-compose" onSubmit={publish}><label>{pick("Title","כותרת")}<input required value={title} onChange={(e) => setTitle(e.target.value)} /></label><label>{pick("Message","תוכן ההודעה")}<textarea required rows={5} value={body} onChange={(e) => setBody(e.target.value)} /></label><div className="announcement-options"><label>{pick("Audience","קהל יעד")}<select value={audience} onChange={(e) => setAudience(e.target.value)}><option value="all">{pick("Entire team","כל הקבוצה")}</option><option value="members">{pick("Members","חברי קבוצה")}</option><option value="mentors">{pick("Mentors","מנטורים")}</option><option value="admins">{pick("Administrators","מנהלים")}</option><option value="subteam">{pick("Specific subteam","תת־צוות מסוים")}</option></select></label>{audience === "subteam" ? <label>{pick("Subteam","תת־צוות")}<input required value={audienceSubteam} onChange={(e) => setAudienceSubteam(e.target.value)} placeholder={pick("Software","תוכנה")} /></label> : null}<label>{pick("Related meeting","מפגש קשור")}<select value={meetingId} onChange={(e) => setMeetingId(e.target.value)}><option value="">{pick("None","ללא")}</option>{messageMeetings.map((meeting) => <option value={meeting.id} key={meeting.id}>{meeting.title} · {israelDateTime.format(new Date(meeting.starts_at))}</option>)}</select></label><label>{pick("Priority","עדיפות")}<select value={priority} onChange={(e) => setPriority(e.target.value)}><option value="normal">{pick("Normal","רגילה")}</option><option value="important">{pick("Important","חשובה")}</option><option value="urgent">{pick("Urgent","דחופה")}</option></select></label></div><button className="hub-button">{pick("Publish announcement","פרסום הודעה")}</button></form> : null}
      {message ? <div className="auth-message">{message}</div> : null}
      <div className="announcement-list">{announcements.length === 0 ? <div className="hub-card"><EmptyState title={showArchived?pick("Archive is empty","הארכיון ריק"):pick("No announcements yet","אין עדיין הודעות")} body={showArchived?pick("Archived announcements will appear here.","הודעות שהועברו לארכיון יופיעו כאן."):pick("New team and event announcements will appear here.","הודעות קבוצה ואירועים חדשות יופיעו כאן.")} /></div> : announcements.map((announcement) => <article className={`hub-card announcement-card priority-${announcement.priority}${readIds.has(announcement.id) ? " is-read" : ""}`} key={announcement.id} onClick={() => markRead(announcement.id)}><div className="announcement-meta"><span>{announcement.priority}</span><time>{israelDateTime.format(new Date(announcement.published_at))}</time>{!announcement.archived&&!readIds.has(announcement.id) ? <i>{pick("NEW","חדש")}</i> : null}</div><h2>{announcement.title}</h2><p>{announcement.body}</p><div className="announcement-actions">{announcement.meeting_id ? <button className="announcement-link" onClick={(event) => { event.stopPropagation(); navigate("/schedule"); }}>{pick("View related meeting →","צפייה במפגש הקשור ←")}</button> : null}{profile?.role === "admin" ? <>{!announcement.archived?<button onClick={(event) => { event.stopPropagation(); void archiveAnnouncement(announcement.id); }}>{pick("Archive","ארכיון")}</button>:null}<button className="danger-link" onClick={(event) => { event.stopPropagation(); void deleteAnnouncement(announcement.id); }}>{pick("Delete","מחיקה")}</button></> : null}</div></article>)}</div>
    </div>
  );
}

export function MorePage({ isAdmin }: { isAdmin: boolean }) {
  const navigate = useNavigate();
  const { t, pick } = useLocalization();
  const rows = [
    [t("updates"),pick("Messages and notifications","הודעות והתראות"),"/updates"],
    [pick("Team operations","תפעול הקבוצה"), pick("Fundraising, inventory and coordination","גיוס כספים, מלאי ותיאום"), "/team-operations"],
    [t("attendance"), pick("Personal history and verified workshop hours","היסטוריה אישית ושעות סדנה מאומתות"), "/attendance"],
    [pick("Team Media","מדיה קבוצתית"), pick("Robot, CAD, workshop and event gallery","גלריית רובוט, CAD, סדנה ואירועים"), "/media"],
    [pick("Feedback Center","מרכז משוב"), pick("Share an idea or report a problem","שליחת רעיון או דיווח על בעיה"), "/feedback"],
    [t("profile"), pick("Team directory, roles and subteams","ספר חברי הקבוצה, תפקידים ותתי־צוותים"), "/profile"],
    [t("settings"), pick("Language, notifications, privacy and account","שפה, התראות, פרטיות וחשבון"), "/settings"],
  ];

  return (
    <div className="hub-page">
      <header className="hub-page-header">
        <div><div className="hub-eyebrow">{t("teamHub")}</div><h1>{t("more")}</h1><p>{t("moreTitle")}</p></div>
      </header>
      <div className="hub-list-card">
        {rows.map(([title, subtitle, path]) => (
          <button type="button" className="hub-list-row" key={title} onClick={() => navigate(path)}>
            <span><strong>{title}</strong><small>{subtitle}</small></span><span aria-hidden="true">→</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function CompetitionPage({ isAdmin }: { isAdmin: boolean }) {
  const navigate = useNavigate();
  const { pick } = useLocalization();
  return (
    <div className="hub-page">
      <section className="hub-competition-hero">
        <div><div className="hub-eyebrow">{pick("FRC competition operations","תפעול תחרות FRC")}</div><h1>{pick("Competition","תחרות")}</h1><p>{pick("The proven scouting workflow remains intact inside the Team Hub.","תהליך הסקאוטינג המוכח נשמר במלואו בתוך מרכז הקבוצה.")}</p></div>
        <img src="/logoG3.png" alt="Glue Gun and Glitter G3" />
      </section>
      <div className="hub-card-grid">
        <ActionCard eyebrow={pick("Match data","נתוני משחק")} title={pick("Scouting","סקאוטינג")} body={pick("Offline-first scouting forms, match selection and automatic synchronization.","טפסי סקאוטינג אופליין, בחירת משחקים וסנכרון אוטומטי.")} action={pick("Start scouting","התחלת סקאוטינג")} onClick={() => navigate("/scouting")} tone="pink" />
        <ActionCard eyebrow={pick("Strategy","אסטרטגיה")} title={pick("Analysis","ניתוח")} body={pick("Team rankings, defense impact, reliability and detailed breakdowns.","דירוגי קבוצות, השפעת הגנה, אמינות וניתוחים מפורטים.")} action={pick("Open analysis","פתיחת ניתוח")} onClick={() => navigate("/analysis")} />
        {isAdmin ? <ActionCard eyebrow={pick("Admin strategy","אסטרטגיית מנהלים")} title={pick("Picklist & alliances","רשימת בחירה ובריתות")} body={pick("Decision center, comparisons, saved alliances and TBA tools.","מרכז החלטות, השוואות, בריתות שמורות וכלי TBA.")} action={pick("Open picklist","פתיחת רשימת בחירה")} onClick={() => navigate("/analysis/picklist")} tone="dark" /> : null}
      </div>
    </div>
  );
}
