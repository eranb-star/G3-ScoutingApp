import {HANADIV_PROJECT_ID} from '../lib/festival';
import StudioFollowups from '../components/StudioFollowups';
import ProjectBuildWork from '../components/ProjectBuildWork';
import TaskAssistContext from '../components/TaskAssistContext';
import {assistDraftKey,parseAssistTaskDraft,type AssistTaskDraft} from '../lib/assistDecision';
import TaskCollaborators, {CollaboratorPicker} from "../components/TaskCollaborators";
import {EngineeringRecords} from '../components/EngineeringRecords';
import {projectInView,taskInView} from '../lib/projectArchive';
import ProjectChangeImpact from '../components/ProjectChangeImpact';
import ProjectTaskReview,{type ReviewGate} from "../components/ProjectTaskReview";
import {useProjectRefresh,notifyProjectChange} from "../lib/projectRefresh";
import TaskDependencies, {type TaskDependency} from "../components/TaskDependencies";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAdminStatus } from "../lib/useAdminStatus";
import { useLocalization } from "../lib/localization";
import { useMemberAuth } from "../lib/memberAuth";
import { supabase } from "../supabase";
import { frcTeams, teamByKey, teamMatches } from "../lib/frcTeams";
import { useAccessControl } from "../lib/accessControl";

type Project = { id:string; name:string; status:string; due_at:string|null; subteam:string|null; owner_id:string|null };
import TaskExplanation from "../components/TaskExplanation";

type Task = { description?:string|null; id:string; project_id:string; title:string; status:string; due_at:string|null; archived?:boolean; assignee_id:string|null; created_by:string|null };

const workstreams = frcTeams.map(team=>team.key);

export default function ProjectsPage() {
  const { pick } = useLocalization();
  const { profile } = useMemberAuth();
  const isAdmin = useAdminStatus();
  const access=useAccessControl();
  const [params, setParams] = useSearchParams();
  const selected = params.get("subteam") ?? "";
  const [projects, setProjects] = useState<Project[]>([]);
  const [assistTaskIds,setAssistTaskIds]=useState<Set<string>>(new Set());
  const [tasks, setTasks] = useState<Task[]>([]);
  const [deleteOffer,setDeleteOffer]=useState<string|null>(null);
  const [deletingTask,setDeletingTask]=useState(false);
  const [name, setName] = useState("");
  const [subteam, setSubteam] = useState(selected || profile?.subteam?.toLowerCase() || "");
  const [due, setDue] = useState("");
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
  const [people,setPeople]=useState<{id:string;display_name:string}[]>([]);
  const [ownerDrafts,setOwnerDrafts]=useState<Record<string,string>>({});
  const [archived, setArchived] = useState(params.get('archived')==='1');
  const [message, setMessage] = useState("");
  const [taskDrafts,setTaskDrafts]=useState<Record<string,string>>({});
  const [savingTask,setSavingTask]=useState<string|null>(null);
  const [reviews,setReviews]=useState<ReviewGate[]>([]),[reviewsError,setReviewsError]=useState(false);
  const [dependencies,setDependencies]=useState<TaskDependency[]>([]);
  const [dependenciesLoaded,setDependenciesLoaded]=useState(false);
 useProjectRefresh(()=>load());
  async function loadDependencies(){try{const r=await supabase.rpc("task_dependency_context",{p_home:false});setDependenciesLoaded(!r.error);setDependencies(r.error?[]:r.data??[]);}catch{setDependenciesLoaded(false);}}
  const [assistantDraft,setAssistantDraft]=useState(false);
  const [assistContext,setAssistContext]=useState<AssistTaskDraft|null>(null);

  async function load() {
    void loadDependencies();
    void supabase.rpc('scoped_assignee_directory').then(({data,error})=>{if(!error)setPeople(data??[]);});
    const reviewResult=await supabase.rpc("project_review_context",{p_all:true});setReviewsError(!!reviewResult.error);if(!reviewResult.error)setReviews(reviewResult.data??[]);
    const [projectResult, taskResult] = await Promise.all([
      supabase.from("team_projects").select("id,name,status,due_at,subteam,owner_id").order("created_at", { ascending:false }),
      supabase.from("project_tasks").select("id,project_id,title,description,status,due_at,archived,assignee_id,created_by,project_task_assist_context(task_id)").order("created_at"),
    ]);
    if (projectResult.error || taskResult.error) setMessage(projectResult.error?.message ?? taskResult.error?.message ?? pick("Projects could not be loaded.", "לא ניתן לטעון את הפרויקטים."));
    setProjects((projectResult.data ?? []) as Project[]);
    setTasks((taskResult.data ?? []) as Task[]);
    setAssistTaskIds(new Set((taskResult.data??[]).filter(t=>Array.isArray(t.project_task_assist_context)?t.project_task_assist_context.length>0:!!t.project_task_assist_context).map(t=>t.id)));
  }
  useEffect(() => { void load(); }, []);
  useEffect(()=>{if(!profile||params.get('assistantDraft')!=='1')return;try{const draft=parseAssistTaskDraft(sessionStorage.getItem(assistDraftKey(profile.id)),profile.id);if(draft){setAssistContext(draft);setTaskTitle(draft.title);setAssistantDraft(true);}}catch{setMessage(pick('Could not read the saved task draft.','לא ניתן לקרוא את טיוטת המשימה.'));}},[profile?.id]);
  useEffect(() => { if (selected) setSubteam(selected); }, [selected]);
  useEffect(() => {
    const projectId=params.get("project");
    if (!projectId || projects.length===0) return;
    const taskId=params.get("task");
    window.setTimeout(()=>document.getElementById(taskId?`task-${taskId}`:`project-${projectId}`)?.scrollIntoView({behavior:"smooth",block:"center"}),80);
  },[projects.length,params]);

  async function createProject(event:FormEvent) {
    event.preventDefault(); if (!profile) return;
    const { error } = await supabase.from("team_projects").insert({ name:name.trim(), subteam, due_at:due||null, status:"planning", owner_id:profile.id, created_by:profile.id });
    setMessage(error?.message ?? pick("Project created.", "הפרויקט נוצר."));
    if (!error) { setName(""); setDue(""); await load();notifyProjectChange(); }
  }
  async function createTask(event:FormEvent) {
    event.preventDefault(); if (!profile || !taskProject || !taskOwner || creatingTask) return;
    setCreatingTask(true);
    const args={p_description:taskDescription,p_project:taskProject,p_title:taskTitle.trim(),p_due:taskDue?new Date(`${taskDue}T18:00:00+03:00`).toISOString():null,p_owner:taskOwner,p_members:taskMembers.filter(id=>id!==taskOwner)};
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
    try{const {error}=await supabase.from("project_tasks").update({status,completed_at:status==="done"?new Date().toISOString():null,updated_at:new Date().toISOString()}).eq("id",task.id).select("id").single();if(error)throw error;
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

  const visible = projects.filter((project) => projectInView(project,tasks,archived) && (!selected || (project.subteam??"").toLowerCase().includes(selected)));
  const selectedProject=params.get("project");
  const selectedTask=params.get("task");
  const workspaceCounts=useMemo(()=>Object.fromEntries(workstreams.map(item=>[item,projects.filter(project=>project.status!=="archived"&&teamMatches(project.subteam,item)).length])),[projects]);
  const workspaceName=(key:string)=>{const team=teamByKey(key)??frcTeams.find(item=>teamMatches(key,item));return team?pick(team.name,team.nameHe):key;};

  return <main className="hub-page projects-page"><ProjectChangeImpact/>
 {kickDraft&&<section className="hub-card"><strong>BIOCORE 2027 · {taskTitle}</strong><p>{pick("Select an existing project, then Add task. Check the assignment, due date and description before saving.","בחרו פרויקט קיים ולחצו על הוספת משימה. בדקו את השיבוץ, התאריך והתיאור לפני שמירה.")}</p><button className="hub-button" onClick={()=>{setTaskTitle("");setTaskDescription("");setKickDraft(false);setParams({});sessionStorage.removeItem("ko-task:"+profile?.id)}}>{pick("Discard draft","ביטול הטיוטה")}</button></section>}
    <header className="hub-page-header"><div><div className="hub-eyebrow">{pick("Work / Projects", "עבודה / פרויקטים")}</div><h1>{selected ? pick(`${workspaceName(selected)} workspace`, `מרחב ${workspaceName(selected)}`) : pick("Project portfolio", "תיק הפרויקטים")}</h1><p>{selected?pick("Create and run projects inside this FRC workspace.","יצירה וניהול של פרויקטים בתוך מרחב FRC זה."):pick("A team-wide overview. Choose a workspace before creating new work.","סקירה כלל־קבוצתית. יש לבחור מרחב עבודה לפני יצירת עבודה חדשה.")}</p></div>{isAdmin?<button className="hub-button secondary" onClick={()=>setArchived(value=>!value)}>{archived?pick("Active projects","פרויקטים פעילים"):pick("Archive","ארכיון")}</button>:null}</header>
    <section className="workspace-picker" aria-label={pick("Choose a workspace","בחירת מרחב עבודה")}><button className={!selected?"is-active":""} onClick={()=>setParams({})}><span>ALL</span><strong>{pick("Portfolio","תיק פרויקטים")}</strong><small>{projects.filter(project=>project.status!=="archived").length} {pick("active","פעילים")}</small></button>{workstreams.map(item=><button className={selected===item?"is-active":""} key={item} onClick={()=>setParams({subteam:item})}><span>{item.slice(0,4).toUpperCase()}</span><strong>{workspaceName(item)}</strong><small>{workspaceCounts[item]} {pick("projects","פרויקטים")}</small></button>)}</section>
    {!archived&&selected&&access.can("manage_team_projects",selected)?<form className="hub-card operations-form project-create-form" onSubmit={createProject}><div className="project-form-heading"><small>{pick("New deliverable in","תוצר חדש בתוך")}</small><strong>{workspaceName(selected)}</strong></div><label><span>{pick("Project name","שם הפרויקט")}</span><input required value={name} onChange={event=>setName(event.target.value)}/></label><input type="hidden" value={subteam}/><label><span>{pick("Target date","תאריך יעד")}</span><input type="date" value={due} onChange={event=>setDue(event.target.value)}/></label><button className="hub-button">{pick("Create project","יצירת פרויקט")}</button></form>:null}
    {!archived&&selected&&!access.can("manage_team_projects",selected)?<p className="workspace-guidance">{pick("You can view this workspace. Creating projects requires project-management permission for this team.","ניתן לצפות במרחב זה. יצירת פרויקטים דורשת הרשאת ניהול פרויקטים לצוות זה.")}</p>:null}
    {!archived&&!selected?<div className="workspace-guidance"><span>↖</span><div><strong>{pick("Projects start in a workspace","פרויקטים מתחילים במרחב עבודה")}</strong><p>{pick("Select Mechanical, Electrical, Software or another FRC workspace above to create a project.","בחרו מכניקה, אלקטרוניקה, תוכנה או מרחב FRC אחר למעלה כדי ליצור פרויקט.")}</p></div></div>:null}
    {assistContext?.reviewedSummary&&<section className="hub-card"><h3>{pick('Reviewed text to share','טקסט שנבדק לשיתוף')}</h3><p style={{whiteSpace:'pre-wrap'}}>{assistContext.reviewedSummary}</p><strong>{pick('Acceptance criterion','תנאי קבלה')}</strong><p style={{whiteSpace:'pre-wrap'}}>{assistContext.criterion}</p><small>{pick('Private code and the original answer are not copied.','קוד פרטי והתשובה המקורית אינם מועתקים.')}</small></section>}{assistantDraft?<div className="workspace-guidance assistant-task-draft"><span>✦</span><div><strong>{pick("G3 Assist task draft is ready","טיוטת משימה מ-G3 Assist מוכנה")}</strong><p>{pick("Choose a project and task owner. Saving shares the prepared task context shown below with people who can access the task. It does not submit a mentor review or mark a test passed.","בחרו פרויקט ואחראי/ת. השמירה תשתף את ההקשר המוצג למטה עם מי שיכול לגשת למשימה. היא אינה מגישה ביקורת מנטור או מסמנת בדיקה שעברה.")}</p></div><button onClick={()=>{if(profile)try{sessionStorage.removeItem(assistDraftKey(profile.id));}catch{/* Saved task remains durable if browser storage is unavailable. */}setAssistContext(null);setAssistantDraft(false);setTaskTitle('');}}>×</button></div>:null}
    {message?<div className="auth-message" role="status">{message}</div>:null}
    {reviewsError?<p role="status">{pick("Review checkpoints could not be loaded. Refresh after setup.","לא ניתן לטעון נקודות ביקורת. רעננו לאחר ההגדרה.")}</p>:null}
    <div className="projects-grid">{visible.map(project=>{const projectTasks=tasks.filter(task=>task.project_id===project.id&&taskInView(project,task,archived));const isFestival=project.id===HANADIV_PROJECT_ID;const completed=projectTasks.filter(task=>task.status==="done").length;return <section id={`project-${project.id}`} className={`hub-card project-card${selectedProject===project.id?" is-focused":""}`} key={project.id}><div className="project-card-top"><select aria-label={pick("Project status","סטטוס הפרויקט")} value={project.status} disabled={project.status==="archived"} onChange={event=>void updateProject(project,event.target.value)}><option value="planning">{pick("Planned","מתוכנן")}</option><option value="active">{pick("In progress","בתהליך")}</option><option value="blocked">{pick("Blocked","חסום")}</option><option value="completed">{pick("Completed","הושלם")}</option><option value="archived">{pick("Archived","בארכיון")}</option></select><span>{workspaceName(project.subteam??"")}</span></div><h2>{project.name}</h2>{isFestival?<div className="festival-project-entry"><p>{pick("Programme, sales points and student shifts — all in this project.","התוכנייה, מוקדי המכירה ומשמרות התלמידים — כולם בפרויקט הזה.")}</p><Link className="hub-button" to={`/projects/festival?project=${project.id}`}>{pick("Manage festival & shifts","ניהול הפסטיבל והמשמרות")}</Link></div>:<><StudioFollowups project={project.id}/><EngineeringRecords tasks={projectTasks} projectId={project.id} canManage={access.can("assign_team_work",project.subteam)} people={people}/><ProjectBuildWork initiallyOpen={params.get("build")==="1"&&selectedProject===project.id} canStock={access.can("manage_inventory",project.subteam)} canBuy={access.can("submit_purchase_requests")} projectId={project.id} focusedTask={selectedTask} tasks={projectTasks} canManage={!archived&&access.can("assign_team_work",project.subteam)}/></>}{isFestival&&<h3>{pick("Preparation tasks","משימות הכנה")}</h3>}<div className="project-progress"><span style={{width:`${projectTasks.length?Math.round(completed/projectTasks.length*100):0}%`}}/><small>{completed}/{projectTasks.length} {isFestival?pick("preparation tasks complete","משימות הכנה הושלמו"):pick("tasks complete","משימות הושלמו")}</small></div>{isFestival&&<p className="festival-project-note">{pick("Shift staffing and confirmations are shown in Manage festival & shifts.","שיבוץ המשמרות ואישורי התלמידים מופיעים בניהול הפסטיבל והמשמרות.")}</p>}{project.due_at?<p className="project-due">{pick("Target:","יעד:")} {new Date(`${project.due_at}T12:00:00`).toLocaleDateString()}</p>:null}<div className="task-list">{projectTasks.map(task=><article id={`task-${task.id}`} className={`task-row${task.status==="done"?" is-done":""}${selectedTask===task.id?" is-focused":""}`} key={task.id}><div><strong>{task.title}</strong>{task.due_at?<small>{new Date(task.due_at).toLocaleString('en-GB',{timeZone:'Asia/Jerusalem',dateStyle:'short',timeStyle:'short',hourCycle:'h23'})}</small>:null}</div><div className="task-status-editor"><select aria-label={pick("Task status","סטטוס משימה")} disabled={savingTask!==null||task.archived||project.status==="archived"} value={taskDrafts[task.id]??task.status} onChange={event=>setTaskDrafts(d=>({...d,[task.id]:event.target.value}))}><option value="todo">{pick("To do","לביצוע")}</option><option value="in_progress">{pick("In progress","בתהליך")}</option><option value="blocked">{pick("Blocked","חסום")}</option><option value="done" disabled={reviews.some(g=>g.task_id===task.id)&&task.status!=="done"}>{reviews.some(g=>g.task_id===task.id)?pick("Completed by mentor approval","הושלם באישור מנטור"):pick("Completed","הושלם")}</option></select><button type="button" disabled={savingTask!==null||!taskDrafts[task.id]||taskDrafts[task.id]===task.status} onClick={()=>void updateTask(task,taskDrafts[task.id])}>{savingTask===task.id?pick("Saving…","שומר…"):pick("Save","שמירה")}</button>{taskDrafts[task.id]&&taskDrafts[task.id]!==task.status?<small>{pick("Unsaved change","שינוי שלא נשמר")}</small>:null}</div>{isAdmin?<div className="row-admin-actions">{!task.archived?<button onClick={()=>void archiveTask(task)}>{pick("Archive","ארכיון")}</button>:project.status!=="archived"?<button onClick={()=>void archiveTask(task,true)}>{pick("Restore task","שחזור משימה")}</button>:null}<button className="danger-link" onClick={()=>setDeleteOffer(task.id)}>{pick("Delete","מחיקה")}</button></div>:null}{deleteOffer===task.id?<section className="task-archive-offer" role="alert" aria-label={pick("Confirm permanent deletion","אישור מחיקה לצמיתות")}><strong>{pick(`Permanently delete “${task.title}”?`,`למחוק לצמיתות את “${task.title}”?`)}</strong><p>{pick("This permanently deletes the task, its review history, evidence records, assignments and dependency links. Other tasks and externally linked files are not deleted. This cannot be undone.","המשימה, היסטוריית הביקורת, רשומות הראיות, ההקצאות וקישורי התלות יימחקו לצמיתות. משימות אחרות וקבצים חיצוניים לא יימחקו. לא ניתן לבטל פעולה זו.")}</p><div className="review-buttons"><button className="hub-button" disabled={deletingTask} onClick={()=>void removeTask(task)}>{deletingTask?pick("Deleting…","מוחק…"):pick("Delete permanently","מחיקה לצמיתות")}</button><button className="hub-button secondary" disabled={deletingTask} onClick={()=>setDeleteOffer(null)}>{pick("Cancel","ביטול")}</button></div></section>:null}<div className="task-owner-editor"><span>{pick("Task owner","אחראי/ת המשימה")}: {people.find(p=>p.id===task.assignee_id)?.display_name??pick("Unassigned","לא הוקצה")}</span>{access.can("assign_team_work",project.subteam)?<details><summary>{pick("Change task owner","שינוי אחראי/ת")}</summary><label>{pick("Accountable person","מי מבצע/ת את העבודה")}<select value={ownerDrafts[task.id]??task.assignee_id??""} onChange={e=>setOwnerDrafts(d=>({...d,[task.id]:e.target.value}))}><option value="">{pick("Choose owner","בחירת אחראי/ת")}</option>{people.map(p=><option key={p.id} value={p.id}>{p.display_name}</option>)}</select></label><button className="hub-button" disabled={!ownerDrafts[task.id]||ownerDrafts[task.id]===task.assignee_id} onClick={()=>void saveOwner(task)}>{pick("Save owner","שמירת אחראי/ת")}</button></details>:null}</div><TaskExplanation task={task} canEdit={!task.archived&&!["archived","completed"].includes(project.status)&&access.can("assign_team_work",project.subteam)} onSaved={()=>{void load();notifyProjectChange();}}/><TaskCollaborators taskId={task.id} ownerId={task.assignee_id} people={people} canManage={!task.archived&&project.status!=="archived"&&project.status!=="completed"&&access.can("assign_team_work",project.subteam)}/>{assistTaskIds.has(task.id)?<TaskAssistContext task={task.id}/>:null}<ProjectTaskReview task={task} gate={reviews.find(g=>g.task_id===task.id)} canManage={!reviewsError&&access.can("assign_team_work",project.subteam)} autoOpen={params.get("review")==="1"&&params.get("task")===task.id} onChanged={load}/><TaskDependencies taskId={task.id} edges={dependencies} candidates={tasks} projects={projects} canManage={access.can("assign_team_work",project.subteam)} loaded={dependenciesLoaded} onChanged={loadDependencies}/></article>)}</div>{!archived&&(taskProject===project.id?<form className="task-create-form" onSubmit={createTask}><label><span>{pick("Task name","שם המשימה")}</span><input autoFocus required value={taskTitle} onChange={event=>setTaskTitle(event.target.value)}/></label><label style={{gridColumn:"1 / -1"}}><span>{pick("Task explanation","הסבר המשימה")}</span><textarea rows={4} maxLength={10000} value={taskDescription} onChange={e=>setTaskDescription(e.target.value)} placeholder={pick("Explain what needs to be done, the expected result, and any useful instructions or links.","הסבירו מה נדרש לבצע, מהי התוצאה המצופה והוסיפו הנחיות או קישורים מועילים.")}/></label><label><span>{pick("Task owner — accountable person","אחראי/ת המשימה — מי שמבצע/ת")}</span><select required value={taskOwner} onChange={e=>setTaskOwner(e.target.value)}><option value="">{pick("Choose owner","בחירת אחראי/ת")}</option>{people.map(p=><option value={p.id} key={p.id}>{p.display_name}</option>)}</select></label><CollaboratorPicker people={people} ownerId={taskOwner} selected={taskMembers} onChange={setTaskMembers}/><label><span>{pick("Due date","תאריך יעד")}</span><input type="date" value={taskDue} onChange={event=>setTaskDue(event.target.value)}/></label><div><button className="hub-button" disabled={creatingTask}>{pick("Save task","שמירת משימה")}</button><button type="button" onClick={()=>setTaskProject(null)}>{pick("Cancel","ביטול")}</button></div></form>:<button className="announcement-link" onClick={()=>setTaskProject(project.id)}>+ {pick("Add task","הוספת משימה")}</button>)}{isAdmin?<div className="project-admin-actions">{project.status!=="archived"?<button onClick={()=>void updateProject(project,"archived")}>{pick("Archive project","העברה לארכיון")}</button>:<button onClick={()=>void updateProject(project,"planning")}>{pick("Restore project","שחזור פרויקט")}</button>}<button className="danger-link" onClick={()=>void removeProject(project)}>{pick("Delete project","מחיקת פרויקט")}</button></div>:null}</section>})}</div>
  </main>;
}
