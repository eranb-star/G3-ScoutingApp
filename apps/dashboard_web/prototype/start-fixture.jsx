import {createRoot} from 'react-dom/client'
import {createMemoryRouter,RouterProvider,Link,useLocation} from 'react-router-dom'
import {useState,useMemo} from 'react'
import Workspace from '../src/pages/Workspace'
import {autoStarter} from '../src/wiring/harnessScene'
import {activeOption} from '../src/lib/robotStudio'
const scene=autoStarter('G3 · MK4i','p')
const o=activeOption(scene)
const scope={id:'drive',name:'יחידת הנעה ימנית',project_id:'p',revision:1,description:'נסיעה והיגוי בפינה הקדמית'}
const binding={scene:'design',option:o.id,part:o.g3Harness.ids.FR,revision:1}
const tasks=['בדיקת שרטוט התושבת','הרכבת המודול','חיווט המנועים','כיול זווית'].map((title,i)=>({title,id:'job'+i,project_id:'p',status:i===0?'done':'planned',due_at:'2027-01-18',archived:false,assignee_id:'q'}))
window.db={project_tasks:tasks,team_projects:[{id:'p',name:'G3 · רובוט בדיקה',subteam:'מכניקה',work_season:2027,status:'planned',partner_teams:['תוכנה','אלקטרוניקה']}],
 robot_studio_scenes:[{id:'design',name:scene.name,document:scene,revision:1,owner_id:'q'}],
 robot_studio_cad_library:['B','A'].map((name,i)=>({source_id:'cad',snapshot_id:name,name:'MK4i · '+name,approved_at:'2026-12-'+(20-i),revoked_at:null})),
 project_task_dependencies:tasks.slice(1).map((t,i)=>({task_id:t.id,prerequisite_id:tasks[i].id})),
 task_routing:tasks.map((t,i)=>({task_id:t.id,lead_team:['שרטוט','מכניקה','אלקטרוניקה','תוכנה'][i],partners:i===2?['תוכנה']:[]})),
 robot_build_subsystems:[scope,{...scope,id:'angle',name:'מדידת זווית',description:'בדיקת המקודד'}],
 robot_build_subsystem_tasks:tasks.map(t=>({task_id:t.id,subsystem_id:'drive'})).concat([{task_id:'job3',subsystem_id:'angle'}]),
 team_members:[{id:'q',display_name:'G3 QA',active:true}],season_current:[{kind:'structure',target:'p',project_id:'p',yr:2027,revision:1,payload:{tree:{drive:{parent:'',owner:'q',assets:[],records:[],studio:binding,cad:{source:'cad',snapshot:'A'}}}}}]}
const base=window.db
base.team_projects.push({...base.team_projects[0],id:'src',name:'אבות טיפוס'})
base.robot_studio_scenes=[{id:'source',name:'G3 MK4i',revision:3,project:'src',document:autoStarter('G3 MK4i','src')}]
base.robot_build_subsystems=[];base.robot_build_subsystem_tasks=[];base.season_current[0].payload.tree={}
base.project_tasks=[];base.project_task_dependencies=[]
function Target(){return <div>יעד בדיקה · {useLocation().pathname} · בהדגמה אין גישה לשירות חיצוני. <Link to="/workspace?project=p&year=2027&tab=systems">חזרה למערכות</Link></div>}
function Demo(){
 const [role,set]=useState('systems')
 window.role=role
 const router=useMemo(()=>createMemoryRouter([{path:'/workspace',element:<Workspace/>},{path:'*',element:<Target/>}],{initialEntries:['/workspace?project=p&year=2027&tab=systems']}),[role])
 return <><div style={{padding:10,background:'#13283b',color:'white'}}>הדגמה מקומית בלבד · נתוני דמה · רענון מאפס שינויים　<select aria-label="תפקיד בדיקה" value={role} onChange={e=>set(e.target.value)}><option value="systems">מהנדס מערכת</option><option value="member">תלמיד</option><option value="team_leader">ראש צוות</option></select></div><RouterProvider key={role} router={router}/></>
}
createRoot(document.getElementById('root')).render(<Demo/>)
