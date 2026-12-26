// Local fixtures only. All data adapters use browser storage on this loopback origin.
import {createServer} from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import {fileURLToPath} from 'node:url'
const app=fileURLToPath(new URL('../',import.meta.url))
const root=fs.mkdtempSync(path.join(os.tmpdir(),'g3-guided-'))
const src='/@fs/'+app.replaceAll('\\','/')+'src/'
fs.writeFileSync(root+'/index.html','<html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script type="module" src="/entry.tsx"></script></html>')
fs.writeFileSync(root+'/entry.tsx',`import React from 'react';import{createRoot}from'react-dom/client';import{BrowserRouter}from'react-router-dom'
import TeamDemo from '${src}components/TeamWorkForm.tsx'
import TeamSummary from '${src}components/TeamSummary.tsx'
import Portfolio from '${src}components/Portfolio.tsx'
import {useSearchParams} from 'react-router-dom'
function TeamFixture(){
 const project={id:'p',subteam:'mechanical',partner_teams:['software','cad'],status:'planning',project_kind:'robot'}
 const people=[{id:'s',teams:['software'],display_name:'Software Student'},{id:'c',teams:['cad'],display_name:'CAD Student'},{id:'l',teams:['software'],display_name:'Lead'}]
 const [rows,update]=React.useState([]),[scope,filterWork]=React.useState('all')
 return <main className="hub-page projects-page"><div className="hub-card project-card">
 <TeamSummary project={project} people={people} keys={['mechanical','software','cad']} own={['software']} current={scope} filterWork={filterWork} pending={()=>false} dependencies={[]} tasks={rows} count={rows.length} manage/>
 <TeamDemo project={project} people={people} allowed={['software']} boss={false} saved={task=>update([task])} close={()=>{}}/>
 <output>{JSON.stringify(rows)}</output></div></main>
}
function List(){
const [params,set]=useSearchParams()
const projects=Array.from({length:36},(_,i)=>({id:String(i),name:i===0?'Festival':i===1?'Robot':i===2?'Legacy':'Prototype '+i,work_season:i===0?2026:i===2?null:2027,project_kind:i===0?'event':i===1?'robot':'prototype',subteam:'mechanical',partner_teams:['software'],status:'active'}))
return params.has('project')?<button onClick={()=>{params.delete('project');set(params)}}>Return</button>:<Portfolio projects={projects} tasks={[{project_id:'1',id:'t',title:'Chassis',assignee_id:'me',status:'active'}]} planning={2027} pending={new Set()} people={[]} uid="me" admin={!params.has('student')} reload={()=>{}}/>
}
import Flow from '${src}components/SeasonFlow.tsx'
import {example} from '${src}lib/strategyModel.ts'
import Drill from '${src}components/RebuiltDrill.tsx'
import Night from '${src}components/KickoffNight.tsx'
import '${src}index.css';import '${src}teamHub.css';import '${src}components/kickoff.css'
const q=new URLSearchParams(location.search)
document.documentElement.dir=q.has('en')?'ltr':'rtl'
if(q.has('flow'))localStorage.qakickoff_log_2027=JSON.stringify([{topic:'scenario',actor:'m',item:'m1',seq:1,revision:1,payload:{guided:'G3.session.1 '+JSON.stringify(['model','',JSON.stringify({...example(0),name:'Test plan',action:'QA',ref:'Manual'}),'QA / 1'])}}])
createRoot(document.getElementById("root")).render(<BrowserRouter>{q.has("teamdemo")?<TeamFixture/>:q.has("portfolio")?<main className="hub-page projects-page"><List/></main>:<main className="hub-page season-planning-page"><div className="ko-space">{q.has('flow')?<Flow people={[{id:'m',display_name:'Mentor'}]} milestones={[{id:'ms',title:'Trial'}]} decisions={[{id:'d',title:'Proceed'}]} lead={!q.has('student')}/>:q.has('live')?<Night view={q.get('view')||'game'} decisions={[]} milestones={[]} refreshId={0}/>:<Drill/>}</div></main>}</BrowserRouter>)`)
const mock=`export const useAccessControl=()=>({can:()=>!student})
const q=new URLSearchParams(location.search),student=q.has('student'),id=q.has('leader')?'l':student?(q.has('captain')?'l':'s'):'m'
export const useLocalization=()=>({pick:(a,b)=>q.has('en')?a:b}),useMemberAuth=()=>({profile:{id,role:q.has('leader')?'team_leader':student?'member':q.has('mentor')?'mentor':'admin'}})
const directory=[{id:'s',display_name:'Student',role:'member',active:true},{id:'m',display_name:'Lead',role:'mentor',active:true},{id:'l',display_name:'Captain',role:'team_leader',active:true},{id:'a',display_name:'Another',role:'member',active:true},{id:'qa',display_name:'QA Student',role:'member',active:true}]
const fixture=()=>q.has('linked')?JSON.parse(localStorage.linked||'{}'):{}
export const supabase={rpc:(name,args)=>name==='robot_build_hold_context'?{range:async()=>({data:fixture().holds||[]})}:(async()=>{
 if(name==='save_team_work'&&q.has('teamdemo')){
 const v=args.payload
 return {data:{id:'t',title:v.title,status:'todo',due_at:v.due,assignee_id:v.owner,task_routing:{lead_team:v.team,partners:v.partners,hours:v.hours},members:v.members}}
 }
 if(name==='project_review_context')return {data:fixture().reviews||[]}
 if(name==='save_project_engineering_record'){
 const r=JSON.parse(localStorage.testRecord||'null')
 if(student||args.p_record!=='r'||args.p_expected_revision!==(r?.current_revision||1))return {error:true}
 localStorage.testRecord=JSON.stringify({id:'r',title:'Intake',kind:'requirement',project_id:'p',current_revision:args.p_expected_revision+1,project_engineering_revisions:[...(r?.project_engineering_revisions||[]),{revision:args.p_expected_revision+1,content:args.p_content}]})
 return {data:'r'}
 }
 if(name==='edit_kickoff_group'){
  if(student)return {error:true}
  const history=JSON.parse(localStorage.qakickoff_group_changes||'[]')
  const live=args.p_scope.endsWith('2027'),key=live?'qakickoff_jobs_2027':'qarebuilt_drill'
  const data=JSON.parse(localStorage[key])
  for(const x of args.p_changes){
   if((history.find(h=>h.item===x.id)?.seq||0)!==x.version)return {error:true}
   const row=data.find(d=>(live?d.item:d.token)===x.id)
   if(live){
    const t=row.project_tasks
    t.assignee_id=x.members[0];t.project_task_collaborators=x.members.slice(1).map(member_id=>({member_id}))
    if(x.nextDue)t.due_at=x.nextDue.replace(' ','T')+':00+02:00'
   }else{
    row.assignees=x.members
    if(x.nextDue){row.deadline=x.nextDue.slice(0,10);row.body=row.body.split('🕒')[0]+'🕒 '+x.nextDue+' (Israel)'}
   }
   history.unshift({seq:history.length+1,scope:args.p_scope,item:x.id,actor:id,changed_at:new Date().toISOString(),previous:x.before,current_members:x.members,previous_due:x.due,current_due:x.nextDue||x.due})
  }
  localStorage[key]=JSON.stringify(data);localStorage.qakickoff_group_changes=JSON.stringify(history)
  return {error:null}
 }
 if(name!=='kickoff_assign_timed_2027')return {data:directory}
 const jobs=JSON.parse(localStorage.qakickoff_jobs_2027||'[]')
 if(student||jobs.some(j=>j.item===args.p_item)||!args.p_owner||!args.p_project)return {error:true}
 jobs.push({item:args.p_item,project_tasks:{id:args.p_item,project_id:args.p_project,assignee_id:args.p_owner,due_at:args.p_due+'T'+args.p_time+':00+02:00',project_task_collaborators:args.p_members.map(member_id=>({member_id}))}})
 localStorage.qakickoff_jobs_2027=JSON.stringify(jobs);return {error:null}
})(),from(t){let key='qa'+t,rows=JSON.parse(localStorage.getItem(key)||'[]');
if(t==='team_members')rows=directory;if(t==='team_projects')rows=[{id:'p',work_season:2027,project_kind:'prototype',name:'Demo'}];
if(q.has('published')&&t==='kickoff_log_2027')rows.unshift({topic:'game',actor:'m',item:'demo',seq:0,revision:1,payload:{season:2027,revision:'QA',manual:'https://www.firstinspires.org/',video:'https://www.firstinspires.org/',slides:Array.from({length:14},()=>({he:'דוגמה בלבד',en:'Example only',ref:'Fixture',page:1,state:'summary',owner:'',notes:''}))}})
if(q.has('flow')){
 if(t==='team_projects')rows=[{id:'p',work_season:2027,project_kind:'prototype',title:'Project'}]
 if(t==='project_engineering_records')rows=[JSON.parse(localStorage.testRecord||'null')||{id:'r',title:'Intake',kind:'requirement',project_id:'p',current_revision:1,project_engineering_revisions:[{revision:1,content:{description:'Robot intake',owner_id:'m',allocation:'Intake',acceptance:'Trials',critical:true,method:'test'}}]}]
 if(t==='project_tasks')rows=[{id:'test',title:'Build',project_id:'p',archived:false,status:'blocked',assignee_id:'m'}]
 if(t==='robot_build_subsystems')rows=[{id:'sub',title:'Intake',project_id:'p'}]
 if(q.has('linked')){
 if(t==='kickoff_log_2027')rows.push({item:'proto',topic:'prototype',payload:{title:'QA Roller'}})
 rows=fixture()[t]||rows
 }
}
return {in(k,values){if(q.has('linked'))rows=rows.filter(x=>values.includes(x[k]));return this},or(condition){if(condition!=='is_duplicate.eq.false,is_duplicate.is.null')throw Error(condition);rows=rows.filter(x=>!x.is_duplicate);return this},not(){return this},select(){return this},eq(k,v){rows=rows.filter(x=>x[k]===v);return this},neq(){return this},order(){return this},limit(){return {data:rows}},range(){return {data:rows}},then(cb){cb({data:rows})},insert(v){localStorage.setItem(key,JSON.stringify([...rows.filter(r=>r.item!=='demo'),{actor:id,seq:rows.length+1,...v}]));return {error:null}}}}}`
const server=await createServer({root,configFile:false,publicDir:path.join(app,'public'),plugins:[{name:'fixture',enforce:'pre',resolveId(id){if(/(?:localization|memberAuth|accessControl|supabase)$/.test(id))return '\0fixture'},load(id){if(id==='\0fixture')return mock}},react()],resolve:{dedupe:['react','react-dom'],alias:{react:path.join(app,'node_modules/react'),'react-dom':path.join(app,'node_modules/react-dom'),'react-router-dom':path.join(app,'node_modules/react-router-dom')}},server:{host:'127.0.0.1',port:Number(process.env.GUIDE_PORT||4297),strictPort:true,fs:{allow:[app,root]}}})
await server.listen()
server.printUrls()
setTimeout(async()=>{await server.close();process.exit(0)},900000)
