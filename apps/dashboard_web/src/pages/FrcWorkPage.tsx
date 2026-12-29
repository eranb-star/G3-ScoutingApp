import {normalizeRoute,type Route} from '../lib/teamWork'
import {responsible,teamLabel,relevant,type Routed} from '../lib/teamWork'
import {projectLabel} from '../lib/portfolio'
import {frcTeams as routingTeams} from "../lib/frcTeams"
import {inTeam,type Classification} from '../lib/portfolio'
import {readBuildPages} from '../lib/robotBuildWorkspace'
import {mine,type Job} from '../lib/seasonFlow'
import {useAccessControl} from '../lib/accessControl'
import {useRef as useRequestRef} from 'react'
import '../components/seasonFlow.css'
import MentorReviewQueue from "../components/MentorReviewQueue";
import ProjectChangeImpact from "../components/ProjectChangeImpact";
import {useProjectRefresh} from "../lib/projectRefresh";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useLocalization } from "../lib/localization";
import { useMemberAuth } from "../lib/memberAuth";
import "../styles/workOverview.css";
import { supabase } from "../supabase";
import HomeActionInbox from "../components/HomeActionInbox";
import { frcTeams, teamMatches } from "../lib/frcTeams";
import { memberTeams } from "../lib/accessControl";


const workIcons = {
  academy: 'M3 4h6a4 4 0 0 1 3 1 4 4 0 0 1 3-1h6v15h-6a4 4 0 0 0-3 1 4 4 0 0 0-3-1H3z M12 5v15',
  projects: 'M3 7h7l2 2h9v11H3z M3 7V4h7l2 3h7v2',
  build: 'M12 3 3 8l9 5 9-5-9-5z M3 8v9l9 5 9-5V8 M12 13v9 M7 5l9 5',
  engineering: 'm8 7-5 5 5 5 M16 7l5 5-5 5 M14 4l-4 16',
  health: 'M3 12h4l3-7 4 14 3-7h4',
};
function WorkIcon({kind}:{kind:keyof typeof workIcons}) {
  return <span className="work-destination-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={workIcons[kind]}/></svg></span>;
}
type Project=Classification & {id:string;name:string;status:string;subteam:string|null;due_at:string|null};
type Task={id:string;project_id:string;title:string;status:string;due_at:string|null;assignee_id:string|null};
type Course={id:string;title:string};
type Module={id:string;course_id:string};
type Enrollment={id:string;course_id:string;status:string;due_at:string|null};
type Evidence={enrollment_id:string;module_id:string;status:string};
type Issue={id:string;severity:string;status:string};
type Component={id:string;name:string;status:string;service_interval_days:number|null;last_serviced_at:string|null};

const frcAreas=frcTeams;
function areaMatches(subteam:string|null|undefined,key:string){return teamMatches(subteam,key);}

export default function FrcWorkPage(){
  const {pick}=useLocalization(),{profile}=useMemberAuth(),navigate=useNavigate(),[params,setParams]=useSearchParams();
  const [projects,setProjects]=useState<Project[]>([]),[tasks,setTasks]=useState<(Job & Routed)[]>([]),[courses,setCourses]=useState<Course[]>([]),[modules,setModules]=useState<Module[]>([]),[enrollments,setEnrollments]=useState<Enrollment[]>([]),[evidence,setEvidence]=useState<Evidence[]>([]),[issues,setIssues]=useState<Issue[]>([]),[components,setComponents]=useState<Component[]>([]);

  const access=useAccessControl()
  const request=useRequestRef(0)
  const [problem,setProblem]=useState(false),[filter,choose]=useState('mine')
  function loadWork(){if(!profile)return;const key=++request.current;return Promise.all([
    readBuildPages<Project>((a,b)=>supabase.from("team_projects").select("id,name,status,subteam,due_at,work_season,continuous_work,partner_teams,project_kind,season_primary").neq("status","archived").order("updated_at",{ascending:false}).order("id").range(a,b)),
    readBuildPages<Job & {task_routing:Route[]|Route|null}>((a,b)=>supabase.from("project_tasks").select("id,project_id,title,status,due_at,assignee_id,task_routing(lead_team,partners,hours,manual,explicit_team,revision,requested_team),project_task_collaborators(member_id)").eq("archived",false).order("due_at",{ascending:true,nullsFirst:false}).order("id").range(a,b)),
    supabase.from("training_courses").select("id,title").eq("active",true).order("created_at"),supabase.from("training_modules").select("id,course_id").order("sort_order"),
    supabase.from("training_enrollments").select("id,course_id,status,due_at").eq("member_id",profile.id),supabase.from("training_evidence").select("enrollment_id,module_id,status").eq("member_id",profile.id),
    supabase.from("robot_issues").select("id,severity,status").eq("archived",false).neq("status","resolved"),supabase.from("robot_components").select("id,name,status,service_interval_days,last_serviced_at").neq("status","retired"),
  ]).then(([p,t,c,m,n,e,i,r])=>{if(key!==request.current)return;setProblem(false);setProjects(p);setTasks([...new Map(t.map(x=>[x.id,normalizeRoute(x)])).values()]);setCourses((c.data??[]) as Course[]);setModules((m.data??[]) as Module[]);setEnrollments((n.data??[]) as Enrollment[]);setEvidence((e.data??[]) as Evidence[]);setIssues((i.data??[]) as Issue[]);setComponents((r.data??[]) as Component[]);}).catch(()=>{if(request.current===key)setProblem(true)});}
  useEffect(()=>{setProjects([]);setTasks([]);choose("mine");void loadWork();return ()=>{request.current++}},[profile?.id]);
  useProjectRefresh(()=>loadWork());

  const myAreas=frcAreas.filter(area=>memberTeams(profile).some(team=>areaMatches(team,area.key)));
  const myArea=myAreas[0];
  const myProjects=useMemo(()=>projects.filter(project=>project.status!=="completed"&&myAreas.some(area=>inTeam(project,area.key))),[projects,myAreas]);
  const myProjectIds=useMemo(()=>new Set(myProjects.map(project=>project.id)),[myProjects]);
  const teamScope=routingTeams.filter(t=>[...memberTeams(profile),...(profile?.leader_subteams||[])].some(v=>teamMatches(v,t))).map(t=>t.key)
  const myWorkspaceTasks=tasks.filter(task=>task.status!=="done"&&projects.some(x=>x.id===task.project_id&&x.status!=='completed'&&relevant(task,x,teamScope)));
  const assignedCourseIds=new Set(enrollments.map(item=>item.course_id)),assignedModules=modules.filter(item=>assignedCourseIds.has(item.course_id));
  const approvedModules=new Set(evidence.filter(item=>item.status==="approved").map(item=>item.module_id));
  const nextCourse=enrollments.map(item=>({enrollment:item,course:courses.find(course=>course.id===item.course_id)})).filter(item=>item.course&&item.enrollment.status!=="qualified").sort((a,b)=>(a.enrollment.due_at?new Date(a.enrollment.due_at).getTime():Number.MAX_SAFE_INTEGER)-(b.enrollment.due_at?new Date(b.enrollment.due_at).getTime():Number.MAX_SAFE_INTEGER))[0]?.course;
  const skillPercent=assignedModules.length?Math.round(assignedModules.filter(item=>approvedModules.has(item.id)).length/assignedModules.length*100):0,underway=enrollments.filter(item=>item.status!=="qualified");
  const criticalIssues=issues.filter(issue=>["critical","high"].includes(issue.severity)).length;
  const serviceAlerts=components.filter(component=>component.status==="failed"||(component.status==="installed"&&component.service_interval_days&&component.last_serviced_at&&Date.now()-new Date(component.last_serviced_at).getTime()>component.service_interval_days*864e5)).length;
  const activeProjectIds=new Set(projects.map(project=>project.id));
  const blockedProjects=projects.filter(project=>project.status==="blocked");
  const blockedTasks=tasks.filter(task=>task.status==="blocked"&&activeProjectIds.has(task.project_id));
  const showBlockers=params.get("focus")==="blockers";

  const personal=tasks.filter(t=>t.status!=="done"&&mine(t,profile?.id||'')&&projects.some(x=>x.id===t.project_id&&x.status!=='completed'))
  const managed=new Set(projects.filter(x=>x.status!=='completed'&&access.can('assign_team_work',x.subteam)).map(x=>x.id))
  const teamTasks=profile?.role==='admin'||profile?.role==='mentor'?tasks.filter(t=>t.status!=='done'&&managed.has(t.project_id)):myWorkspaceTasks
  const shown=filter==='mine'?personal:teamTasks.filter(t=>filter==='team'||(filter==='blocked'?t.status==='blocked':filter==='late'?t.due_at&&Date.parse(t.due_at)<Date.now():!t.assignee_id))
  return <main className="hub-page work-page work-command-center work-overview">
    <nav className="season-shortcuts"><button onClick={()=>navigate("/workspace")}>{pick("Season plan · Gantt","תוכנית העונה · גאנט")}</button><button onClick={()=>navigate("/season-planning")}>{pick("Kickoff & strategy","קיקאוף ואסטרטגיה")}</button></nav><header className="work-command-header work-command-header-compact"><div><div className="hub-eyebrow">G3 6740</div><h1>{pick("Work","עבודה")}</h1><p>{pick("Your priorities and team workspaces.","סדרי העדיפויות ומרחבי העבודה של הצוות.")}</p></div></header>
    <section aria-label={pick('Personal command','מרכז אישי')}>
      <details className="sf" open={personal.length>0}><summary>{pick('My open tasks','המשימות הפתוחות שלי')} · {problem?'—':personal.length}</summary>
      {problem?<button onClick={()=>void loadWork()}>{pick('Could not refresh · Retry','הרענון נכשל · נסו שוב')}</button>:<>
      {(managed.size>0||teamScope.length>0)&&<div className="sf-actions">{[['mine',pick('Mine','שלי')],['team',pick('Team','צוות')],['blocked',pick('Blocked','חסומות')],['late',pick('Overdue','באיחור')],['free',pick('No owner','ללא אחראי')]].map(([v,l])=><button key={v} aria-pressed={filter===v} onClick={()=>choose(v)}>{l}</button>)}</div>}
      <button className="hub-button" onClick={()=>navigate("/projects?view=mine&season=all")}>{pick("My projects","הפרויקטים שלי")}</button>
      {!shown.length&&<p>{pick('No matching tasks','אין משימות מתאימות')}</p>}
      {shown.map(t=><article className="sf-row" key={t.id}><div><strong>{t.title}</strong><small>{projects.filter(x=>x.id===t.project_id).map(x=>projectLabel(x,pick)+' · '+teamLabel(responsible(t,x),pick)).join('')} · {t.status==='blocked'?pick('Blocked · ','חסום · '):''}{t.due_at?new Date(t.due_at).toLocaleString('en-GB',{timeZone:'Asia/Jerusalem',dateStyle:'short',timeStyle:'short'}):pick('No deadline','ללא יעד')}</small></div>
      <button onClick={()=>navigate('/projects?project='+t.project_id+'&task='+t.id)}>{pick('Open task','פתיחת משימה')}</button></article>)}</>}</details>
      <HomeActionInbox mode="work" />
      {(criticalIssues>0||blockedProjects.length>0||blockedTasks.length>0)&&<div className="work-priority-alerts" aria-label={pick('Blockers needing attention','חסמים הדורשים טיפול')}>
        {criticalIssues>0&&<button onClick={()=>navigate('/robot-reliability')}>{criticalIssues} {pick('critical/high robot issues · Review','תקלות רובוט חמורות · לבדיקה')} →</button>}
        {(blockedProjects.length>0||blockedTasks.length>0)&&<button onClick={()=>setParams({focus:'blockers'})}>{blockedProjects.length+blockedTasks.length} {pick('blocked projects or tasks · Review','פרויקטים או משימות חסומים · לבדיקה')} →</button>}
      </div>}
      <MentorReviewQueue includePlanned/><ProjectChangeImpact/>
    {showBlockers?<section className="work-blocker-desk" aria-labelledby="blocker-desk-title"><header><div><div className="hub-eyebrow">{pick("Mentor & team-lead focus","מיקוד למנטורים ומובילי צוות")}</div><h2 id="blocker-desk-title">{pick("Team blocker desk","שולחן חסמי הקבוצה")}</h2><p>{pick("Projects and tasks that cannot move forward. Open the exact record to resolve ownership, decisions or dependencies.","פרויקטים ומשימות שאינם יכולים להתקדם. פתחו את הרשומה המדויקת כדי לפתור אחריות, החלטות או תלויות.")}</p></div><button type="button" onClick={()=>setParams({})} aria-label={pick("Close blocker desk","סגירת שולחן החסמים")}>×</button></header>{blockedProjects.length||blockedTasks.length?<div>{blockedProjects.map(project=><button key={`project-${project.id}`} onClick={()=>navigate(`/projects?subteam=${(project.subteam??"").toLowerCase()}&project=${project.id}`)}><span>PROJECT</span><strong>{projectLabel(project,pick)}</strong><small>{project.subteam??pick("Cross-team","חוצה־צוותים")} · {pick("Blocked project","פרויקט חסום")}</small><b>→</b></button>)}{blockedTasks.map(task=>{const project=projects.find(item=>item.id===task.project_id);return <button key={`task-${task.id}`} onClick={()=>navigate(`/projects?subteam=${(project?.subteam??"").toLowerCase()}&project=${task.project_id}&task=${task.id}`)}><span>TASK</span><strong>{task.title}</strong><small>{project?projectLabel(project,pick):pick("Team project","פרויקט קבוצתי")}{task.due_at?` · ${new Date(task.due_at).toLocaleDateString()}`:""}</small><b>→</b></button>})}</div>:<div className="work-blocker-clear"><span>✓</span><strong>{pick("No active team blockers","אין חסמי קבוצה פעילים")}</strong><small>{pick("Blocked projects and tasks will collect here automatically.","פרויקטים ומשימות חסומים ייאספו כאן אוטומטית.")}</small></div>}</section>:null}


    </section>
    <section className="work-project-entry" aria-labelledby="work-academy"><WorkIcon kind="academy"/><div><h2 id="work-academy">{pick('Skills Academy','אקדמיית מיומנויות')}</h2><p>{nextCourse?pick('Next: ','הבא: ')+nextCourse.title:pick('No course currently assigned','אין קורס מוקצה כרגע')}</p>{underway.length>0&&<small>{underway.length} {pick('courses in progress','קורסים בתהליך')} · {skillPercent}% {pick('assigned modules approved','מהמודולים המוקצים אושרו')}</small>}</div><button className="work-destination-action" onClick={()=>navigate(nextCourse?'/growth?course='+encodeURIComponent(nextCourse.id):'/growth')}>{nextCourse?pick('Continue learning','המשך למידה'):pick('Open Academy','פתיחת האקדמיה')}</button></section>
    <section className="work-project-entry" aria-labelledby="work-projects"><WorkIcon kind="projects"/><div><h2 id="work-projects">{pick('Team Projects','פרויקטי צוות')}</h2><p>{myAreas.length?myAreas.map(area=>pick(area.name,area.nameHe)).join(' · '):pick('Projects across all team workspaces','פרויקטים בכל מרחבי הצוות')}</p>{myAreas.length>0&&<small>{myProjects.length} {pick('active projects in your teams','פרויקטים פעילים בצוותים שלכם')} · {myWorkspaceTasks.length} {pick('open tasks','משימות פתוחות')}</small>}</div><button className="work-destination-action" onClick={()=>navigate(myAreas.length===1?`/projects?subteam=${myArea.key}`:'/projects')}>{pick('Open team projects','פתיחת פרויקטי צוות')}</button></section>
    <section className="work-project-entry" aria-labelledby="work-build"><WorkIcon kind="build"/><div><h2 id="work-build">{pick('Robot Build','בניית הרובוט')}</h2><p>{pick('Choose a build to review parts, manufacturing and installation.','בחרו בנייה לבדיקת חלקים, ייצור והתקנה.')}</p></div><button className="work-destination-action" onClick={()=>navigate('/robot-build')}>{pick('Open Robot Build','פתיחת בניית הרובוט')}</button></section>
    <section className="work-project-entry" aria-labelledby="work-engineering"><WorkIcon kind="engineering"/><div><h2 id="work-engineering">{pick('Engineering Hub','מרכז הנדסה')}</h2><p>{pick('Code review, log diagnosis, autonomous planning and CAD.','סקירת קוד, אבחון לוגים, תכנון אוטונומי ו-CAD.')}</p></div><button className="work-destination-action" onClick={()=>navigate('/engineering')}>{pick('Open Engineering Hub','פתיחת מרכז ההנדסה')}</button></section>
    <section className="work-project-entry" aria-labelledby="work-health"><WorkIcon kind="health"/><div><h2 id="work-health">{pick('Robot Health','בריאות הרובוט')}</h2><p>{issues.length} {pick('open issues','תקלות פתוחות')} · {serviceAlerts} {pick('service alerts','התראות שירות')}</p></div><button className="work-destination-action" onClick={()=>navigate('/robot-reliability')}>{pick('Open Robot Health','פתיחת בריאות הרובוט')}</button></section>
  </main>;
}
