import {projectRead,useProjectRead} from '../lib/projectReads'
import {normalizeRoute,type Route} from '../lib/teamWork'
import TeamTransfer from '../components/TeamTransfer'
import {memberTeams} from '../lib/accessControl'
import {israelTimeToUtc} from '../lib/attendanceTime'
import {type Routed,teamKeys,teamLabel,responsible,relevant} from '../lib/teamWork'
import {mine} from '../lib/seasonFlow'
import TeamWorkForm,{type TeamPerson} from '../components/TeamWorkForm'
import TeamSummary from '../components/TeamSummary'
import {HANADIV_PROJECT_ID} from '../lib/festival';
import StudioFollowups from '../components/StudioFollowups';
import ProjectBuildWork from '../components/ProjectBuildWork';
import TaskAssistContext from '../components/TaskAssistContext';
import {assistDraftKey,parseAssistTaskDraft,type AssistTaskDraft} from '../lib/assistDecision';
import TaskCollaborators, {CollaboratorPicker} from "../components/TaskCollaborators";
import {EngineeringRecords} from '../components/EngineeringRecords';
import {taskInView} from '../lib/projectArchive';
import ProjectChangeImpact from '../components/ProjectChangeImpact';
import ProjectTaskReview,{type ReviewGate} from "../components/ProjectTaskReview";
import {useProjectRefresh,notifyProjectChange} from "../lib/projectRefresh";
import TaskDependencies, {type TaskDependency} from "../components/TaskDependencies";
import { FormEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAdminStatus } from "../lib/useAdminStatus";
import { useLocalization } from "../lib/localization";
import { useMemberAuth } from "../lib/memberAuth";
import { supabase } from "../supabase";
import { frcTeams, teamByKey, teamMatches } from "../lib/frcTeams";
import { useAccessControl } from "../lib/accessControl";

import Portfolio from '../components/Portfolio'
import {yearKey,yearName,category,type PortfolioProject as Project} from '../lib/portfolio'
import {readBuildPages} from '../lib/robotBuildWorkspace'
import TaskExplanation from "../components/TaskExplanation";

type Task = Routed & { description?:string|null; id:string; project_id:string; title:string; status:string; due_at:string|null; archived?:boolean; assignee_id:string|null; created_by:string|null };



export default function ProjectsPage() {
  const { pick } = useLocalization();
  const { profile } = useMemberAuth();
  const isAdmin = useAdminStatus();
  const access=useAccessControl();
  const [params, setParams] = useSearchParams();

  const [projects, setProjects] = useState<Project[]>([]);
  const [assistTaskIds,setAssistTaskIds]=useState<Set<string>>(new Set());
  const [tasks, setTasks] = useState<Task[]>([]);
  const [deleteOffer,setDeleteOffer]=useState<string|null>(null);
  const [deletingTask,setDeletingTask]=useState(false);
const [loaded,ready]=useState(false),[planning,plan]=useState(2027)
 useEffect(()=>{void supabase.from('g3_season_control').select('planning_year').single().then(r=>{if(r.data?.planning_year)plan(r.data.planning_year)})},[])


  const [taskProject, setTaskProject] = useState<string|null>(null);
  const [kickDraft,setKickDraft]=useState(false);
  useEffect(()=>{if(!profile||params.get("kickoff")!=="1"||params.has("assistantDraft"))return;
    try{const draft=JSON.parse(sessionStorage.getItem("ko-task:"+profile.id)??"null");
     if(draft?.title&&draft.details){setTaskTitle(draft.title);setTaskDescription(draft.details);setKickDraft(true)}
    }catch{setMessage(pick("Draft unavailable","הטיוטה אינה זמינה"))}
  },[profile?.id]);
  const [taskDescription,setTaskDescription]=useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDue, setTaskDue] = useState("");
  const [taskOwner,setTaskOwner]=useState("");
  const [taskMembers,setTaskMembers]=useState<string[]>([]);
  const [creatingTask,setCreatingTask]=useState(false);
  const [people,setPeople]=useState<TeamPerson[]>([]);
 const [systems,setSystems]=useState<{id:string;name:string;robot_build_subsystem_tasks:{task_id:string}[]}[]>([])
 const [editing,editWork]=useState('')
 const [scope,filterWork]=useState('')
 useEffect(()=>{editWork('');filterWork('')},[params.get('project')])
  const [ownerDrafts,setOwnerDrafts]=useState<Record<string,string>>({});

  const [message, setMessage] = useState("");
  const [taskDrafts,setTaskDrafts]=useState<Record<string,string>>({});
  const [savingTask,setSavingTask]=useState<string|null>(null);
  const [reviews,setReviews]=useState<ReviewGate[]>([]),[reviewsError,setReviewsError]=useState(false);
  const [dependencies,setDependencies]=useState<TaskDependency[]>([]);
  const [dependenciesLoaded,setDependenciesLoaded]=useState(false);
 useProjectRefresh(()=>load());
  const beginLoad=useProjectRead(),beginDependencies=useProjectRead()
  async function loadDependencies(){
    const signal=await beginDependencies(120)
    if(!signal)return
    try{
      const r=await projectRead(signal,()=>supabase.rpc("task_dependency_context",{p_home:false}))
      if(!r||signal.aborted)return
      setDependenciesLoaded(!r.error)
      setDependencies(r.error?[]:r.data??[])
    }catch{if(!signal.aborted)setDependenciesLoaded(false)}
  }
  const [assistantDraft,setAssistantDraft]=useState(false);
  const [assistContext,setAssistContext]=useState<AssistTaskDraft|null>(null);

  async function load() {
    const signal=await beginLoad()
    if(!signal)return
    void loadDependencies();
    void Promise.all([supabase.rpc('scoped_assignee_directory'),supabase.rpc('routing_directory')]).then(([a,b])=>{if(!signal.aborted&&!a.error)setPeople((a.data||[]).map((m:TeamPerson)=>({...m,teams:b.data?.find((x:{id:string})=>x.id===m.id)?.teams||[]})))})
    try{const [reviewResult,rows,items]=await Promise.all([
      projectRead(signal,()=>supabase.rpc("project_review_context",{p_all:true})),
readBuildPages<Project>((a,b)=>supabase.from("team_projects").select("id,name,status,due_at,subteam,owner_id,work_season,continuous_work,project_kind,partner_teams,season_primary,classification_rev,follows_project").order("created_at", { ascending:false }).order("id").range(a,b)),
readBuildPages<Omit<Task,'task_routing'> & {task_routing:Route[]|Route|null;project_task_assist_context:unknown}>((a,b)=>supabase.from("project_tasks").select("id,project_id,title,description,status,due_at,archived,assignee_id,created_by,updated_at,task_routing(lead_team,partners,hours,manual,explicit_team,revision,requested_team),project_task_collaborators(member_id),project_task_assist_context(task_id)").order("created_at").order("id").range(a,b))
    ]);
    if(signal.aborted||!reviewResult)return
    setReviewsError(!!reviewResult.error)
    if(!reviewResult.error)setReviews(reviewResult.data??[])
    setProjects(rows);setTasks(items.map(normalizeRoute));ready(true)


    setAssistTaskIds(new Set(items.filter(t=>Array.isArray(t.project_task_assist_context)?t.project_task_assist_context.length>0:!!t.project_task_assist_context).map(t=>t.id)));}catch{if(!signal.aborted)setMessage(pick('Could not refresh projects. Retry.','לא ניתן לעדכן את הרשימה. נסו שוב.'))}
  }
  useEffect(() => { void load(); }, [profile?.id]);
  useEffect(()=>{if(!profile||params.get('assistantDraft')!=='1')return;try{const draft=parseAssistTaskDraft(sessionStorage.getItem(assistDraftKey(profile.id)),profile.id);if(draft){setAssistContext(draft);setTaskTitle(draft.title);setAssistantDraft(true);}}catch{setMessage(pick('Could not read the saved task draft.','לא ניתן לקרוא את טיוטת המשימה.'));}},[profile?.id]);

  // The shell resets the scroll position on navigation. Reveal the target once,
  // without moving the page underneath a tap that started during loading.
  const revealPending=useRef(false)
  useLayoutEffect(()=>{
    revealPending.current=true
    const cancel=()=>{revealPending.current=false}
    const inputs=['pointerdown','touchstart','wheel','keydown']
    for(const input of inputs)window.addEventListener(input,cancel,{capture:true,passive:true})
    return ()=>{for(const input of inputs)window.removeEventListener(input,cancel,true)}
  },[params])
  useEffect(()=>{
    const projectId=params.get('project'),taskId=params.get('task')
    if(!loaded||!projectId||!revealPending.current)return
    const frame=requestAnimationFrame(()=>{
      if(!revealPending.current)return
      revealPending.current=false
      document.getElementById(taskId?'task-'+taskId:'project-'+projectId)?.scrollIntoView({behavior:'instant',block:'center'})
    })
    return ()=>cancelAnimationFrame(frame)
  },[loaded,params])







  async function createTask(event:FormEvent) {
    event.preventDefault(); if (!profile || !taskProject || !taskOwner || creatingTask) return;
    setCreatingTask(true);
    let dueTime=null
    try{if(taskDue)dueTime=israelTimeToUtc(taskDue)}catch{setCreatingTask(false);setMessage(pick('Choose a valid time in Israel','בחרו שעה תקינה בשעון ישראל'));return}
    const args={p_description:taskDescription,p_project:taskProject,p_title:taskTitle.trim(),p_due:dueTime,p_owner:taskOwner,p_members:taskMembers.filter(id=>id!==taskOwner)};
    let outcome;try{outcome=await supabase.rpc('create_described_project_task',assistContext?{...args,p_message:assistContext.message,p_request:assistContext.request,...(assistContext.reviewedSummary?{p_summary:assistContext.reviewedSummary,p_criterion:assistContext.criterion}:{})}:args);}catch{setCreatingTask(false);setMessage(pick('Connection interrupted. Your draft is retained; retry uses the same request.','החיבור נותק. הטיוטה נשמרה; ניסיון חוזר משתמש באותה בקשה.'));return;}
    const {error,data:createdTask}=outcome;
    setCreatingTask(false);
    setMessage(error?.message ?? pick("Task created.", "המשימה נוצרה."));
    if (!error) { if(kickDraft){setKickDraft(false);try{sessionStorage.removeItem("ko-task:"+profile.id)}catch{/* task saved */}setParams({project:taskProject,task:createdTask})} if(assistContext){try{sessionStorage.removeItem(assistDraftKey(profile.id));}catch{/* Saved task remains durable if browser storage is unavailable. */}setAssistContext(null);setParams({project:taskProject,task:createdTask});}setAssistantDraft(false);setTaskProject(null); setTaskMembers([]); setTaskTitle(""); setTaskDescription(""); setTaskDue(""); await load();notifyProjectChange(); }
  }
  async function updateProject(project:Project, status:string) { if(project.owner_id!==profile?.id&&!access.can("manage_team_projects",project.subteam)){setMessage(pick("Only the project owner or an authorized team leader can change this status.","רק בעלי הפרויקט או מוביל/ת צוות מורשה יכולים לשנות את הסטטוס."));return;} const {error}=await supabase.from("team_projects").update({status,updated_at:new Date().toISOString()}).eq("id",project.id).select("id").single(); setMessage(error?.message??pick("Project updated.","הפרויקט עודכן.")); if(!error){await load();notifyProjectChange();} }
  async function saveOwner(task:Task){const owner=ownerDrafts[task.id];if(!owner)return;const {error}=await supabase.rpc("assign_project_task_owner",{p_task:task.id,p_owner:owner});setMessage(error?.message??pick("Task owner updated.","אחראי המשימה עודכן."));if(!error){setOwnerDrafts(d=>{const n={...d};delete n[task.id];return n;});await load();notifyProjectChange();}}
  async function updateTask(task:Task, status:string) {
    if(savingTask)return;
    if(!isAdmin&&task.assignee_id!==profile?.id&&task.created_by!==profile?.id){setMessage(pick("Only the assignee, task creator or an administrator can update this task.","רק האחראי/ת, יוצר/ת המשימה או מנהל/ת יכולים לעדכן אותה."));return;}
    setSavingTask(task.id);
    try{const {error}=await supabase.from("project_tasks").update({status,completed_at:status==="done"?new Date().toISOString():null,updated_at:new Date().toISOString()}).eq("id",task.id).eq("updated_at",task.updated_at).select("id").single();if(error)throw error;
    setTaskDrafts(d=>{const next={...d};delete next[task.id];return next;});setMessage(pick("Task saved.","המשימה נשמרה."));await load();notifyProjectChange();
    }catch(error){setMessage((error as {message?:string})?.message??pick("Task could not be saved. Your selection is kept; try again.","לא ניתן לשמור את המשימה. הבחירה נשמרה בטופס; נסו שוב."));}finally{setSavingTask(null);}
  }
  async function archiveTask(task:Task, restore=false) { if(!isAdmin)return; const {error}=await supabase.from("project_tasks").update({archived:!restore}).eq("id",task.id).select("id").single(); setMessage(error?.message??(restore?pick("Task restored.","המשימה שוחזרה."):pick("Task archived.","המשימה הועברה לארכיון."))); if(!error){await load();notifyProjectChange();} }
  async function removeProject(project:Project) {
    if(!isAdmin||!confirm(pick(`Delete “${project.name}” and its tasks permanently?`,`למחוק לצמיתות את “${project.name}” ואת המשימות שלו?`)))return;
    const {error}=await supabase.from("team_projects").delete().eq("id",project.id).select("id").single();
    if(error?.code==="23503"){
      const explanation=pick("This project has review records, configurations or linked work. Archive it to remove it from active work and preserve its history.","לפרויקט יש רשומות ביקורת, תצורות או עבודה מקושרת. ניתן להעביר אותו לארכיון כדי להסירו מהעבודה הפעילה ולשמור את ההיסטוריה.");
      setMessage(explanation);
      if(project.status!=="archived"&&confirm(explanation+pick(" Archive this project now?"," להעביר את הפרויקט לארכיון כעת?")))await updateProject(project,"archived");
      return;
    }
    setMessage(error?.message??pick("Project deleted.","הפרויקט נמחק."));if(!error){await load();notifyProjectChange();}
  }
  async function removeTask(task:Task) {
    if(!isAdmin||deletingTask)return;
    setDeletingTask(true);
    try {
      const {error}=await supabase.rpc("admin_delete_project_task",{p_task:task.id});
      if(error){setMessage(error.code==='23503'?pick('This task has linked build or engineering history. Archive it instead to preserve the manufacturing and stock records.','למשימה יש היסטוריית בנייה או הנדסה מקושרת. העבירו אותה לארכיון כדי לשמור את רשומות הייצור והמלאי.'):error.message);return;}
      setDeleteOffer(null);
      setMessage(pick("Task permanently deleted.","המשימה נמחקה לצמיתות."));
      notifyProjectChange();await load();
    } catch {setMessage(pick("Deletion failed. Please try again.","המחיקה נכשלה. יש לנסות שוב."));}
    finally {setDeletingTask(false);}
  }


const selectedTask=params.get('task'),focus=tasks.find(t=>t.id===selectedTask)
 const selectedProject=params.get('project')||focus?.project_id
 useEffect(()=>{
 let live=true;setSystems([])
 if(selectedProject)void readBuildPages<{id:string;name:string;robot_build_subsystem_tasks:{task_id:string}[]}>((a,b)=>supabase.from('robot_build_subsystems').select('id,name,robot_build_subsystem_tasks(task_id)').eq('project_id',selectedProject).order('id').range(a,b)).then(rows=>{if(live)setSystems(rows)}).catch(()=>{if(live)setMessage(pick('Subsystems unavailable','שיוך המערכות אינו זמין'))})
 return ()=>{live=false}
 },[selectedProject,tasks])
 const archived=params.get('archived')==='1'||projects.find(x=>x.id===selectedProject)?.status==='archived'||!!focus?.archived
 const back=new URLSearchParams(params)
 for(const k of ['project','task','build','requirements'])back.delete(k)
const visible=projects.filter(x=>x.id===selectedProject)

  const workspaceName=(key:string)=>{const team=teamByKey(key)??frcTeams.find(item=>teamMatches(key,item));return team?pick(team.name,team.nameHe):key;};

  return <main className="hub-page projects-page">
 {kickDraft&&<section className="hub-card"><strong>BIOCORE 2027 · {taskTitle}</strong><p>{pick("Select an existing project, then Add task. Check the assignment, due date and description before saving.","בחרו פרויקט קיים ולחצו על הוספת משימה. בדקו את השיבוץ, התאריך והתיאור לפני שמירה.")}</p><button className="hub-button" onClick={()=>{setTaskTitle("");setTaskDescription("");setKickDraft(false);setParams({});sessionStorage.removeItem("ko-task:"+profile?.id)}}>{pick("Discard draft","ביטול הטיוטה")}</button></section>}
{selectedProject?<><div className="pf-actions"><button onClick={()=>setParams(back)}>{pick('Back to projects','חזרה לפרויקטים')}</button>
 {visible.map(x=><strong key={x.id}>{yearName(yearKey(x),pick)} · {category(x,pick)}</strong>)}
 {visible[0]?.follows_project&&<Link to={'/projects?project='+visible[0].follows_project}>{pick('Previous project','פרויקט קודם')}</Link>}
 {isAdmin&&tasks.some(t=>t.project_id===selectedProject&&t.archived)&&visible[0]?.status!=='archived'&&<button onClick={()=>{const next=new URLSearchParams(params);next.set('archived',archived?'0':'1');next.delete('task');setParams(next)}}>{archived?pick('Active tasks','משימות פעילות'):pick('Archived tasks','משימות בארכיון')}</button>}</div>
 {loaded&&!visible.length&&<p>{pick('Project unavailable','הפרויקט אינו זמין')}</p>}<ProjectChangeImpact/></>:loaded&&profile?<Portfolio projects={projects} tasks={tasks} pending={new Set(reviews.filter(r=>r.submission?.status==='pending').map(r=>r.task_id))} people={people} uid={profile.id} admin={isAdmin} planning={planning} reload={()=>{void load();notifyProjectChange()}}/>:<button className="hub-button" onClick={()=>void load()}>{pick('Load projects','טעינת פרויקטים')}</button>}




    {assistContext?.reviewedSummary&&<section className="hub-card"><h3>{pick('Reviewed text to share','טקסט שנבדק לשיתוף')}</h3><p style={{whiteSpace:'pre-wrap'}}>{assistContext.reviewedSummary}</p><strong>{pick('Acceptance criterion','תנאי קבלה')}</strong><p style={{whiteSpace:'pre-wrap'}}>{assistContext.criterion}</p><small>{pick('Private code and the original answer are not copied.','קוד פרטי והתשובה המקורית אינם מועתקים.')}</small></section>}{assistantDraft?<div className="workspace-guidance assistant-task-draft"><span>✦</span><div><strong>{pick("G3 Assist task draft is ready","טיוטת משימה מ-G3 Assist מוכנה")}</strong><p>{pick("Choose a project and task owner. Saving shares the prepared task context shown below with people who can access the task. It does not submit a mentor review or mark a test passed.","בחרו פרויקט ואחראי/ת. השמירה תשתף את ההקשר המוצג למטה עם מי שיכול לגשת למשימה. היא אינה מגישה ביקורת מנטור או מסמנת בדיקה שעברה.")}</p></div><button onClick={()=>{if(profile)try{sessionStorage.removeItem(assistDraftKey(profile.id));}catch{/* Saved task remains durable if browser storage is unavailable. */}setAssistContext(null);setAssistantDraft(false);setTaskTitle('');}}>×</button></div>:null}
    {message?<div className="auth-message" role="status">{message}</div>:null}
    {reviewsError?<p role="status">{pick("Review checkpoints could not be loaded. Refresh after setup.","לא ניתן לטעון נקודות ביקורת. רעננו לאחר ההגדרה.")}</p>:null}
    <div className="projects-grid" style={{gridTemplateColumns:"minmax(0,1fr)"}}>{visible.map(project=>{const projectTasks=tasks.filter(task=>task.project_id===project.id&&taskInView(project,task,archived));
 const keys=teamKeys(project)
 const boss=access.can("assign_team_work",project.subteam)
 const allowed=boss?keys:keys.filter(k=>profile?.role==='team_leader'&&access.can('assign_team_work',k))
 const own=keys.filter(k=>memberTeams(profile).some(v=>teamMatches(v,k))||profile?.leader_subteams?.some(v=>teamMatches(v,k)))
 const editable=!archived&&!['completed','archived'].includes(project.status)
 const managed=allowed.length>0&&editable
 const showTeams=!!systems.length||!!project.partner_teams?.length||projectTasks.some(t=>t.task_routing?.manual)
 const current=scope||(selectedTask||!showTeams||archived||isAdmin||profile?.role==='mentor'?'all':profile?.role==='team_leader'&&own.length?'team':projectTasks.some(t=>mine(t,profile?.id||''))?'mine':'all')
 const pending=(id:string)=>reviews.some(r=>r.task_id===id&&r.submission?.status==='pending')
 const match=(t:Task)=>current==='all'||(current==='mine'?mine(t,profile?.id||''):current==='team'?relevant(t,project,own):current==='shared'?!!t.task_routing?.partners.length:current==='missing'?!t.assignee_id||!responsible(t,project):current==='waiting'?dependencies.some(d=>d.waiting&&d.task_id===t.id):current==='blocking'?dependencies.some(d=>d.waiting&&d.prerequisite_id===t.id):current==='review'?pending(t.id):current==='late'?!!t.due_at&&Date.parse(t.due_at)<Date.now()&&t.status!=='done':current==='blocked'?t.status==='blocked':current.startsWith('system:')?systems.some(s=>s.id===current.slice(7)&&s.robot_build_subsystem_tasks.some(a=>a.task_id===t.id)):current.startsWith('person:')?t.assignee_id===current.slice(7):responsible(t,project)===current)
 const shown=projectTasks.filter(t=>t.id===editing||match(t))
 const formProps={project,boss,allowed,people,close:()=>editWork(''),saved:(id:string)=>{editWork('');filterWork('all');setTaskTitle('');setTaskDescription('');if(kickDraft){setKickDraft(false);try{sessionStorage.removeItem("ko-task:"+profile?.id)}catch{}}const q=new URLSearchParams(params);q.set('task',id);q.delete('kickoff');setParams(q,{replace:true});setMessage(pick("Saved","נשמר"));notifyProjectChange();void load()}}
 const isFestival=project.id===HANADIV_PROJECT_ID;const completed=projectTasks.filter(task=>task.status==="done").length;return <section id={`project-${project.id}`} className={`hub-card project-card${selectedProject===project.id?" is-focused":""}`} key={project.id}><div className="project-card-top"><select aria-label={pick("Project status","סטטוס הפרויקט")} value={project.status} disabled={project.status==="archived"||(project.owner_id!==profile?.id&&!access.can("manage_team_projects",project.subteam))} onChange={event=>void updateProject(project,event.target.value)}><option value="planning">{pick("Planned","מתוכנן")}</option><option value="active">{pick("In progress","בתהליך")}</option><option value="blocked">{pick("Blocked","חסום")}</option><option value="completed">{pick("Completed","הושלם")}</option><option value="archived">{pick("Archived","בארכיון")}</option></select><span>{workspaceName(project.subteam??"")}</span></div><h2>{project.name}</h2>{isFestival?<div className="festival-project-entry"><p>{pick("Programme, sales points and student shifts — all in this project.","התוכנייה, מוקדי המכירה ומשמרות התלמידים — כולם בפרויקט הזה.")}</p><Link className="hub-button" to={`/projects/festival?project=${project.id}`}>{pick("Manage festival & shifts","ניהול הפסטיבל והמשמרות")}</Link></div>:<details open={params.has("build")||params.has("requirements")}><summary>{pick("Engineering and robot build","הנדסה ובניית רובוט")}</summary><StudioFollowups project={project.id}/><EngineeringRecords tasks={projectTasks} projectId={project.id} canManage={access.can("assign_team_work",project.subteam)} people={people}/><ProjectBuildWork initiallyOpen={params.get("build")==="1"&&selectedProject===project.id} canStock={access.can("manage_inventory",project.subteam)} canBuy={access.can("submit_purchase_requests")} projectId={project.id} focusedTask={selectedTask} tasks={projectTasks} canManage={!archived&&access.can("assign_team_work",project.subteam)}/></details>}{isFestival&&<h3>{pick("Preparation tasks","משימות הכנה")}</h3>}<div className="project-progress"><span style={{width:`${projectTasks.length?Math.round(completed/projectTasks.length*100):0}%`}}/><small>{completed}/{projectTasks.length} {isFestival?pick("preparation tasks complete","משימות הכנה הושלמו"):pick("tasks complete","משימות הושלמו")}</small></div>{isFestival&&<p className="festival-project-note">{pick("Shift staffing and confirmations are shown in Manage festival & shifts.","שיבוץ המשמרות ואישורי התלמידים מופיעים בניהול הפסטיבל והמשמרות.")}</p>}{project.due_at?<p className="project-due">{pick("Target:","יעד:")} {new Date(`${project.due_at}T12:00:00`).toLocaleDateString()}</p>:null}
 {showTeams&&!archived&&<TeamSummary {...{systems,project,people,keys,own,current,dependencies,filterWork,pending}} tasks={projectTasks} count={shown.length} manage={managed}/>}
 {managed&&!assistContext&&<div className="pf-actions"><button disabled={!!editing} onClick={()=>editWork('new')}>+ {pick('Add task','הוספת משימה')}</button></div>}
 {editing==='new'&&managed&&<TeamWorkForm {...formProps} seed={kickDraft?{title:taskTitle,description:taskDescription}:undefined}/>}
 <div className="task-list">{shown.map(task=><article id={`task-${task.id}`} className={`task-row${task.status==="done"?" is-done":""}${selectedTask===task.id?" is-focused":""}`} key={task.id}><div><strong>{task.title}</strong>
 {showTeams&&<small>{teamLabel(responsible(task,project),pick)}{task.task_routing?.partners.map(k=>' + '+teamLabel(k,pick))}{task.assignee_id===profile?.id?pick(' · Your task',' · באחריותך'):mine(task,profile?.id||'')?pick(' · Contributor',' · בהשתתפותך'):''}{pending(task.id)?pick(' · Awaiting approval',' · ממתין לאישור'):''}</small>}
 {task.due_at?<small>{new Date(task.due_at).toLocaleString('en-GB',{timeZone:'Asia/Jerusalem',dateStyle:'short',timeStyle:'short',hourCycle:'h23'})}</small>:null}{showTeams&&systems.filter(s=>s.robot_build_subsystem_tasks.some(v=>v.task_id===task.id)).map(s=><small key={s.id}>{s.name}</small>)}</div>
 <div className="task-status-editor"><select aria-label={pick("Task status","סטטוס משימה")} disabled={(!isAdmin&&task.assignee_id!==profile?.id&&task.created_by!==profile?.id)||savingTask!==null||task.archived||project.status==="archived"} value={taskDrafts[task.id]??task.status} onChange={event=>setTaskDrafts(d=>({...d,[task.id]:event.target.value}))}><option value="todo">{pick("To do","לביצוע")}</option><option value="in_progress">{pick("In progress","בתהליך")}</option><option value="blocked">{pick("Blocked","חסום")}</option><option value="done" disabled={reviews.some(g=>g.task_id===task.id)&&task.status!=="done"}>{reviews.some(g=>g.task_id===task.id)?pick("Completed by mentor approval","הושלם באישור מנטור"):pick("Completed","הושלם")}</option></select><button type="button" disabled={savingTask!==null||!taskDrafts[task.id]||taskDrafts[task.id]===task.status} onClick={()=>void updateTask(task,taskDrafts[task.id])}>{savingTask===task.id?pick("Saving…","שומר…"):pick("Save","שמירה")}</button>{taskDrafts[task.id]&&taskDrafts[task.id]!==task.status?<small>{pick("Unsaved change","שינוי שלא נשמר")}</small>:null}</div><details className="tw-row" open={selectedTask===task.id||editing===task.id||params.has('review')}><summary>{pick('Details, assignment and review','פרטים, שיבוץ ואישור')} · {people.find(p=>p.id===task.assignee_id)?.display_name??pick('Check owner','בדקו אחראי')}</summary>
 {isAdmin?<div className="row-admin-actions">{!task.archived?<button onClick={()=>void archiveTask(task)}>{pick("Archive","ארכיון")}</button>:project.status!=="archived"?<button onClick={()=>void archiveTask(task,true)}>{pick("Restore task","שחזור משימה")}</button>:null}<button className="danger-link" onClick={()=>setDeleteOffer(task.id)}>{pick("Delete","מחיקה")}</button></div>:null}{deleteOffer===task.id?<section className="task-archive-offer" role="alert" aria-label={pick("Confirm permanent deletion","אישור מחיקה לצמיתות")}><strong>{pick(`Permanently delete “${task.title}”?`,`למחוק לצמיתות את “${task.title}”?`)}</strong><p>{pick("This permanently deletes the task, its review history, evidence records, assignments and dependency links. Other tasks and externally linked files are not deleted. This cannot be undone.","המשימה, היסטוריית הביקורת, רשומות הראיות, ההקצאות וקישורי התלות יימחקו לצמיתות. משימות אחרות וקבצים חיצוניים לא יימחקו. לא ניתן לבטל פעולה זו.")}</p><div className="review-buttons"><button className="hub-button" disabled={deletingTask} onClick={()=>void removeTask(task)}>{deletingTask?pick("Deleting…","מוחק…"):pick("Delete permanently","מחיקה לצמיתות")}</button><button className="hub-button secondary" disabled={deletingTask} onClick={()=>setDeleteOffer(null)}>{pick("Cancel","ביטול")}</button></div></section>:null}
 {managed&&task.status!=='done'&&(boss||(task.task_routing?.manual&&allowed.includes(task.task_routing.lead_team||'')&&!reviews.some(g=>g.task_id===task.id)))&&<div className="pf-actions">
 {editing===task.id?<TeamWorkForm {...formProps} task={task} source={reviews.some(g=>g.task_id===task.id)}/>:<button disabled={!!editing} onClick={()=>editWork(task.id)}>{task.task_routing?.manual&&!reviews.some(g=>g.task_id===task.id)?pick('Edit assignment','עריכת שיבוץ'):pick('Team and effort','צוות ומאמץ')}</button>}</div>}
 {editable&&task.status!=='done'&&<TeamTransfer task={task} keys={keys} boss={boss} mayRequest={mine(task,profile?.id||'')||(!boss&&allowed.includes(responsible(task,project)||''))}/>}
 <div className="task-owner-editor"><span>{pick("Task owner","אחראי/ת המשימה")}: {people.find(p=>p.id===task.assignee_id)?.display_name??pick("Unassigned","לא הוקצה")}</span>{(!task.task_routing?.manual||reviews.some(g=>g.task_id===task.id))&&boss?<details><summary>{pick("Change task owner","שינוי אחראי/ת")}</summary><label>{pick("Accountable person","מי מבצע/ת את העבודה")}<select value={ownerDrafts[task.id]??task.assignee_id??""} onChange={e=>setOwnerDrafts(d=>({...d,[task.id]:e.target.value}))}><option value="">{pick("Choose owner","בחירת אחראי/ת")}</option>{people.map(p=><option key={p.id} value={p.id}>{p.display_name}</option>)}</select></label><button className="hub-button" disabled={!ownerDrafts[task.id]||ownerDrafts[task.id]===task.assignee_id} onClick={()=>void saveOwner(task)}>{pick("Save owner","שמירת אחראי/ת")}</button></details>:null}</div><TaskExplanation task={task} canEdit={!task.archived&&!["archived","completed"].includes(project.status)&&access.can("assign_team_work",project.subteam)} onSaved={()=>{void load();notifyProjectChange();}}/><TaskCollaborators taskId={task.id} ownerId={task.assignee_id} people={people} canManage={(!task.task_routing?.manual||reviews.some(g=>g.task_id===task.id))&&!task.archived&&project.status!=="archived"&&project.status!=="completed"&&access.can("assign_team_work",project.subteam)}/>{assistTaskIds.has(task.id)?<TaskAssistContext task={task.id}/>:null}<ProjectTaskReview task={task} gate={reviews.find(g=>g.task_id===task.id)} canManage={!reviewsError&&access.can("assign_team_work",project.subteam)} autoOpen={params.get("review")==="1"&&params.get("task")===task.id} onChanged={load}/><TaskDependencies taskId={task.id} edges={dependencies} candidates={tasks} projects={projects} canManage={access.can("assign_team_work",project.subteam)} loaded={dependenciesLoaded} onChanged={loadDependencies}/></details></article>)}</div>{editable&&boss&&(assistContext||!keys.length)&&(taskProject===project.id?<form className="task-create-form" onSubmit={createTask}><label><span>{pick("Task name","שם המשימה")}</span><input autoFocus required value={taskTitle} onChange={event=>setTaskTitle(event.target.value)}/></label><label style={{gridColumn:"1 / -1"}}><span>{pick("Task explanation","הסבר המשימה")}</span><textarea rows={4} maxLength={10000} value={taskDescription} onChange={e=>setTaskDescription(e.target.value)} placeholder={pick("Explain what needs to be done, the expected result, and any useful instructions or links.","הסבירו מה נדרש לבצע, מהי התוצאה המצופה והוסיפו הנחיות או קישורים מועילים.")}/></label><label><span>{pick("Task owner — accountable person","אחראי/ת המשימה — מי שמבצע/ת")}</span><select required value={taskOwner} onChange={e=>setTaskOwner(e.target.value)}><option value="">{pick("Choose owner","בחירת אחראי/ת")}</option>{people.map(p=><option value={p.id} key={p.id}>{p.display_name}</option>)}</select></label><CollaboratorPicker people={people} ownerId={taskOwner} selected={taskMembers} onChange={setTaskMembers}/><label><span>{pick("Due · Israel time","יעד · שעון ישראל")}</span><input type="datetime-local" value={taskDue} onChange={event=>setTaskDue(event.target.value)}/></label><div><button className="hub-button" disabled={creatingTask}>{pick("Save task","שמירת משימה")}</button><button type="button" onClick={()=>setTaskProject(null)}>{pick("Cancel","ביטול")}</button></div></form>:<button className="announcement-link" onClick={()=>{if(taskProject&&taskProject!==project.id&&!kickDraft&&!assistantDraft){if(!confirm(pick("Discard your other task draft?","למחוק את טיוטת המשימה מהפרויקט הקודם?")))return;setTaskTitle("");setTaskDescription("");setTaskDue("");setTaskOwner("");setTaskMembers([])}setTaskProject(project.id)}}>+ {pick("Add task","הוספת משימה")}</button>)}{isAdmin?<div className="project-admin-actions">{project.status!=="archived"?<button onClick={()=>void updateProject(project,"archived")}>{pick("Archive project","העברה לארכיון")}</button>:<button onClick={()=>void updateProject(project,"planning")}>{pick("Restore project","שחזור פרויקט")}</button>}<button className="danger-link" onClick={()=>void removeProject(project)}>{pick("Delete project","מחיקת פרויקט")}</button></div>:null}</section>})}</div>
  </main>;
}
