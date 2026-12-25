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
import Drill from '${src}components/RebuiltDrill.tsx'
import Night from '${src}components/KickoffNight.tsx'
import '${src}index.css';import '${src}teamHub.css';import '${src}components/kickoff.css'
const q=new URLSearchParams(location.search)
document.documentElement.dir=q.has('en')?'ltr':'rtl'
createRoot(document.getElementById("root")).render(<BrowserRouter><main className="hub-page season-planning-page"><div className="ko-space">{q.has('live')?<Night view={q.get('view')||'game'} decisions={[]} milestones={[]} refreshId={0}/>:<Drill/>}</div></main></BrowserRouter>)`)
const mock=`const q=new URLSearchParams(location.search),student=q.has('student'),id=student?(q.has('captain')?'l':'s'):'m'
export const useLocalization=()=>({pick:(a,b)=>q.has('en')?a:b}),useMemberAuth=()=>({profile:{id,role:student?'member':'admin'}})
const directory=[{id:'s',display_name:'Student',role:'member',active:true},{id:'m',display_name:'Lead',role:'mentor',active:true},{id:'l',display_name:'Captain',role:'team_leader',active:true},{id:'a',display_name:'Another',role:'member',active:true},{id:'qa',display_name:'QA Student',role:'member',active:true}]
export const supabase={rpc:async(name,args)=>{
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
},from(t){let key='qa'+t,rows=JSON.parse(localStorage.getItem(key)||'[]');
if(t==='team_members')rows=directory;if(t==='team_projects')rows=[{id:'p',name:'Demo'}];
if(q.has('published')&&t==='kickoff_log_2027')rows.unshift({topic:'game',actor:'m',item:'demo',seq:0,revision:1,payload:{season:2027,revision:'QA',manual:'https://www.firstinspires.org/',video:'https://www.firstinspires.org/',slides:Array.from({length:14},()=>({he:'דוגמה בלבד',en:'Example only',ref:'Fixture',page:1,state:'summary',owner:'',notes:''}))}})
return {select(){return this},eq(k,v){rows=rows.filter(x=>x[k]===v);return this},neq(){return this},order(){return this},limit(){return {data:rows}},range(){return {data:rows}},then(cb){cb({data:rows})},insert(v){localStorage.setItem(key,JSON.stringify([...rows.filter(r=>r.item!=='demo'),{actor:id,seq:rows.length+1,...v}]));return {error:null}}}}}`
const server=await createServer({root,configFile:false,publicDir:path.join(app,'public'),plugins:[{name:'fixture',enforce:'pre',resolveId(id){if(/(?:localization|memberAuth|supabase)$/.test(id))return '\0fixture'},load(id){if(id==='\0fixture')return mock}},react()],resolve:{dedupe:['react','react-dom'],alias:{react:path.join(app,'node_modules/react'),'react-dom':path.join(app,'node_modules/react-dom'),'react-router-dom':path.join(app,'node_modules/react-router-dom')}},server:{host:'127.0.0.1',port:Number(process.env.GUIDE_PORT||4297),strictPort:true,fs:{allow:[app,root]}}})
await server.listen()
server.printUrls()
setTimeout(async()=>{await server.close();process.exit(0)},900000)
