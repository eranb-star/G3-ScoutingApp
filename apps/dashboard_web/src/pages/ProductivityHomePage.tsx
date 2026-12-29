import {KickoffBanner} from "../components/Kickoff";
import {enrichBuildActions} from '../lib/buildActionGroups';
import PersonalAttendance from '../components/PersonalAttendance';
import MentorReviewQueue from "../components/MentorReviewQueue";
import ProjectChangeImpact from "../components/ProjectChangeImpact";
import {useProjectRefresh} from "../lib/projectRefresh";
import EventRobotChecks from "../components/EventRobotChecks";
import {serviceIsDue} from "../lib/operationsPlanning";
import HomeDependencyBlockers from "../components/HomeDependencyBlockers";
import PurchaseApprovalAging from "../components/PurchaseApprovalAging";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLocalization } from "../lib/localization";
import { useMemberAuth } from "../lib/memberAuth";
import { getUnreadUpdateCounts } from "../lib/unreadUpdates";
import { supabase } from "../supabase";
import HomeActionInbox from "../components/HomeActionInbox";
import {visibleResponsibilities} from "../lib/responsibilityVisibility";

import {useHomeReadiness,HomeEventContext,HomeTeamRisks} from "../components/HomeReadiness";
type Meeting={id:string;title:string;starts_at:string;ends_at:string;attendance_closes_at?:string;status:string};
const time=new Intl.DateTimeFormat("en-IL",{timeZone:"Asia/Jerusalem",weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});

function isUsableOpenMeeting(meeting:Meeting,now:Date){
  const starts=new Date(meeting.starts_at); const ends=new Date(meeting.attendance_closes_at??meeting.ends_at);
  return now.getTime()>=starts.getTime()-60*60*1000&&now.getTime()<=ends.getTime();
}

export default function ProductivityHomePage({isAdmin,allowCheckIn=true}:{isAdmin:boolean;allowCheckIn?:boolean}){
  void isAdmin; const readiness=useHomeReadiness();
  const {pick}=useLocalization(); const {profile}=useMemberAuth(); const navigate=useNavigate();
  const [active,setActive]=useState<Meeting|null>(null); const [next,setNext]=useState<Meeting|null>(null); const [responsibilityCount,setResponsibilityCount]=useState(0); const [presence,setPresence]=useState(0); const [unread,setUnread]=useState(0); const [blockers,setBlockers]=useState(0); const [maintenance,setMaintenance]=useState(0); const [robotMaintenance,setRobotMaintenance]=useState(0);
 useProjectRefresh(()=>load());
  async function load(){if(!profile)return;const now=new Date();const nowIso=now.toISOString();const [activeResult,nextResult,actionResult,stateResult,presenceResult,blockerProjects,blockerTasks,maintenanceResult,counts]=await Promise.all([supabase.from("team_meetings").select("id,title,starts_at,ends_at,attendance_closes_at,status").eq("status","open").order("starts_at"),supabase.from("team_meetings").select("id,title,starts_at,ends_at,attendance_closes_at,status").in("status",["scheduled","open"]).gt("starts_at",nowIso).order("starts_at").limit(1),supabase.from("team_actions").select("id,action_type,due_at,priority,source_table,source_id,destination"),supabase.from("team_action_states").select("action_id,status,snoozed_until").eq("member_id",profile.id),supabase.from("attendance_records").select("id",{count:"exact",head:true}).is("checked_out_at",null),supabase.from("team_projects").select("id",{count:"exact",head:true}).eq("status","blocked"),supabase.from("project_tasks").select("id,team_projects(status)").eq("status","blocked").eq("archived",false),supabase.from("tool_maintenance").select("id",{count:"exact",head:true}).neq("status","resolved"),getUnreadUpdateCounts(profile.id)]);const openMeetings=(activeResult.data??[]) as Meeting[];const validBlockedTasks=((blockerTasks.data??[]) as unknown as Array<{team_projects?:{status?:string}|null}>).filter(task=>task.team_projects?.status!=="archived");setActive(openMeetings.find(meeting=>isUsableOpenMeeting(meeting,now))??null);setNext((nextResult.data?.[0]??null) as Meeting|null);setResponsibilityCount(visibleResponsibilities(await enrichBuildActions(actionResult.data??[]) as Array<{id:string;action_type:string;due_at:string|null;priority:string}>,(stateResult.data??[]) as Array<{action_id:string;status:string;snoozed_until:string|null}>,"work").length);setPresence(presenceResult.count??0);setBlockers((blockerProjects.count??0)+validBlockedTasks.length);setMaintenance(maintenanceResult.count??0);setUnread(counts.announcements+counts.channels+counts.actions);}
  useEffect(()=>{void load();},[profile?.id]);
  useEffect(()=>{if(!profile)return;void Promise.all([supabase.from("robot_components").select("id,status,service_interval_days,last_serviced_at,first_service_due").in("status",["installed","service_due","failed"]),supabase.from("robot_batteries").select("id",{count:"exact",head:true}).in("status",["service_due","quarantined"])]).then(([components,batteries])=>{const componentAlerts=(components.data??[]).filter(item=>item.status==="failed"||serviceIsDue(item)).length;setRobotMaintenance(componentAlerts+(batteries.count??0));});},[profile?.id]);
  return <main className="hub-page productivity-home"><KickoffBanner/><nav className="season-shortcuts"><button onClick={()=>navigate("/workspace?filter=mine")}>{pick("My deadlines","היעדים שלי")}</button>{profile?.role!=="member"&&<button onClick={()=>navigate("/workspace?tab=risks")}>{pick("Season risks","סיכונים בעונה")}</button>}<button onClick={()=>navigate("/competition")}>{pick("Competition","תחרות")}</button></nav><section className="home-command"><div><div className="hub-eyebrow">Glue Gun &amp; Glitter · FRC 6740</div><h1>{pick(`Ready, ${profile?.display_name?.split(" ")[0]??"G3"}?`,`מוכנים, ${profile?.display_name?.split(" ")[0]??"G3"}?`)}</h1><HomeEventContext data={readiness.data} error={readiness.error}/></div><img src="/logoG3.png" alt="G3 6740"/></section>
  <section className="home-now-panel"><span className={`home-live-indicator${active?" is-live":""}`}/><div><strong>{active?pick(`${active.title} is open`,`${active.title} פתוח`):pick("No workshop session is open","אין מפגש סדנה פתוח")}</strong><small>{active?pick(`${presence} people currently checked in`,`${presence} אנשים נמצאים כרגע`):next?`${pick("Next","הבא")}: ${next.title} · ${time.format(new Date(next.starts_at))}`:pick("No upcoming meeting loaded","לא נטען מפגש קרוב")}</small></div><button className="hub-button" onClick={()=>navigate(allowCheckIn?"/check-in":"/schedule")}>{allowCheckIn?pick("Check in / out","כניסה / יציאה"):pick("Team schedule","לוח הקבוצה")}</button></section>
  {allowCheckIn&&<PersonalAttendance link/>}<section className="home-metrics"><button onClick={()=>navigate("/updates?view=inbox")}><strong>{unread}</strong><span>{pick("Unread updates","עדכונים שלא נקראו")}</span></button><button onClick={()=>navigate("/work")}><strong>{responsibilityCount}</strong><span>{pick("My responsibilities","האחריות שלי")}</span></button><button onClick={()=>navigate("/work?focus=blockers")}><strong>{blockers}</strong><span>{pick("Team blockers","חסמי קבוצה")}</span><small>{pick("Open blocker desk","פתיחת שולחן חסמים")} →</small></button><button onClick={()=>robotMaintenance?navigate("/robot-maintenance"):navigate("/tools")}><strong>{maintenance+robotMaintenance}</strong><span>{pick("Maintenance alerts","התראות תחזוקה")}</span></button></section>
  <div className="home-workspace"><div className="home-primary"><HomeActionInbox overdueTasks={readiness.error?[]:readiness.data?.overdue_tasks??[]} risks={readiness.error?[]:readiness.data?.risks??[]}/>
  <ProjectChangeImpact/><HomeDependencyBlockers edges={readiness.data?.task_dependencies} error={readiness.error}/></div><aside className="home-sidebar"><MentorReviewQueue/><EventRobotChecks/><PurchaseApprovalAging data={readiness.data?.approval_aging} error={readiness.error}/><HomeTeamRisks data={readiness.data} error={readiness.error}/>
  </aside></div><button className="home-competition-card home-competition-banner" onClick={()=>navigate("/competition")}><span><small>{pick("FRC competition","תחרות FRC")}</small><strong>{pick("Competition center","מרכז התחרות")}</strong><em>{pick("Scouting, live analysis and alliance strategy","סקאוטינג, ניתוח חי ואסטרטגיית בריתות")}</em></span><b>{pick("Open","פתיחה")} →</b></button>
  </main>;
}
