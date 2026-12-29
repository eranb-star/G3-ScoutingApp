import { ReactNode, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useLocalization } from "../lib/localization";
import { useMemberAuth } from "../lib/memberAuth";
import { useAdminStatus } from "../lib/useAdminStatus";
import "./webPortal.css";
import { memberTeams, useAccessControl } from "../lib/accessControl";
import { signOut as signOutAccount } from "../lib/auth";

const links = [
  ["/home", "Home", "בית"],
  ["/work", "Work", "עבודה"],
  ["/robot-build", "Robot & engineering", "רובוט והנדסה"],
  ["/team-operations", "Team operations", "תפעול הקבוצה"],
  ["/growth", "Learning", "למידה וידע"],
  ["/knowledge", "FRC knowledge", "ידע FRC"],
  ["/competition", "Competition", "תחרות"],
  ["/updates", "Updates", "עדכונים"],
  ["/check-in", "Check in / out", "כניסה / יציאה"],
  ["/attendance", "Attendance Center", "מרכז נוכחות"],
  ["/media", "Team Media", "מדיה קבוצתית"],
] as const;

export default function WebPortalShell({children}:{children:ReactNode}) {
  const {profile}=useMemberAuth();
 const {can}=useAccessControl();
  const {pick}=useLocalization();
  const isAdmin=useAdminStatus();
  const location=useLocation();
  const [expanded,setExpanded]=useState(false);
  const [signOutError,setSignOutError]=useState('');
  const signOut=async()=>{setSignOutError('');const result=await signOutAccount();if(result.error)setSignOutError(result.error.message);};
  if(!profile?.active||profile.must_change_password)return <>{children}</>;
  const knowledgeView=location.pathname==="/updates"&&new URLSearchParams(location.search).get("view")==="knowledge";
  const item=(path:string,en:string,he:string)=>{
    const active=path.includes("?")?knowledgeView:(location.pathname===path||(path==='/robot-build'&&location.pathname.startsWith('/robot-build/')))&&!(path==="/updates"&&knowledgeView);
    return <Link to={path} className={active?"active":""} aria-current={active?"page":undefined} onClick={()=>setExpanded(false)}>{pick(en,he)}</Link>;
  };
  return <div className="web-portal">
    <a className="web-skip" href="#web-content">{pick("Skip to content","דילוג לתוכן")}</a>
    <aside className={`web-sidebar${expanded?" is-expanded":""}`}>
      <NavLink to="/home" className="web-brand"><img src="/g3-assistant.png" alt="G3 glue-gun team mark"/><span><strong>G3 6740</strong><small>TEAM HUB</small></span></NavLink>
      <button className="web-menu-toggle" aria-expanded={expanded} aria-controls="web-navigation" onClick={()=>setExpanded(!expanded)}><span aria-hidden="true">{expanded?"×":"☰"}</span> {pick("Full navigation","ניווט מלא")}</button>
      <nav id="web-navigation" aria-label={pick("Team navigation","ניווט הקבוצה")}>
        {[0,1,2,6,3,4,7].map(i=><div key={i}>{item(links[i][0],links[i][1],links[i][2])}</div>)}<details open={[5,8,9,10].some(i=>links[i][0]===location.pathname)}><summary>{pick("Quick links","קיצורים")}</summary>{[5,8,9,10].map(i=><div key={i}>{item(links[i][0],links[i][1],links[i][2])}</div>)}</details>
        {can("view_field_twin")&&<div>{item("/field-twin","Field & robot twin","מודל מגרש ורובוט")}</div>}
        {isAdmin?<section className="web-admin-nav"><small>{pick("ADMINISTRATION","ניהול")}</small>{item("/admin","Workshop dashboard","לוח הסדנה")}{item("/admin/finance","Finance & reimbursements","כספים והחזרים")}{item("/admin/contributions","Leadership analytics","ניתוח ניהולי")}{item("/admin/members","Team members","חברי הקבוצה")}{item("/admin/permissions","Roles & permissions","תפקידים והרשאות")}{item("/admin/security","Security","אבטחה")}</section>:null}
        <div className="web-feedback-link">{item("/feedback","Feedback Center","מרכז משוב")}</div>
      </nav>
      <NavLink className="web-profile" to="/profile"><span>{profile.display_name}</span><small>{memberTeams(profile).join(" · ")||pick("Team member","חבר/ת קבוצה")}</small></NavLink>
      <button className="web-signout" type="button" onClick={()=>void signOut()}>{pick("Sign out","יציאה")}</button>
      {signOutError&&<p role="alert">{signOutError}</p>}
    </aside>
    <div className="web-workspace">
      <header className="web-topbar"><Link className="web-team-signature" to="/home" aria-label={pick("Glue Gun and Glitter home","דף הבית של Glue Gun and Glitter")}><img src="/g3-assistant.png" alt=""/><span><strong>Glue Gun &amp; Glitter</strong><small>FRC 6740 · ONE TEAM</small></span></Link><nav aria-label={pick("Quick tools","כלים מהירים")}><NavLink to="/check-in" aria-label={pick("Attendance","נוכחות")}><b>✓</b><span>{pick("Attendance","נוכחות")}</span></NavLink><NavLink to="/schedule" aria-label={pick("Open calendar","פתיחת יומן")}><b aria-hidden="true">▦</b><span>{pick("Calendar","יומן")}</span></NavLink><NavLink to="/updates?view=inbox" aria-label={pick("Open notifications","פתיחת התראות")}><b aria-hidden="true">●</b><span>{pick("Notifications","התראות")}</span></NavLink><NavLink to="/settings" aria-label={pick("Open settings","פתיחת הגדרות")}><b aria-hidden="true">⚙</b><span>{pick("Settings","הגדרות")}</span></NavLink></nav></header>
      <div id="web-content" tabIndex={-1}>{children}</div>
    </div>
  </div>;
}

