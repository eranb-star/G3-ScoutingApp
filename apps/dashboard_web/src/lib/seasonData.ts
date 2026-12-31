import {workspaceRead} from './workspaceRead'
import {supabase} from '../supabase'
import {readBuildPages} from './robotBuildWorkspace'
import type {Job,Edge} from './seasonGraph'
export type Project={id:string,name:string,subteam:string,partner_teams:string[],status:string,work_season:number,project_kind:string}
export type Change={kind:string,target:string,revision:number,project_id:string,payload:any}
type Duty={id:string,member_id:string,duty:string,project_id:string|null}
export type Meeting={id:string,starts_at:string,ends_at:string}
export type Snapshot={meetings:Meeting[]|null,projects:Project[],jobs:Job[],edges:Edge[],members:{id:string,display_name:string}[],milestones:{id:string,title:string,due_at:string,status:string,depends_on:string|null}[],changes:Change[],duties:Duty[],extended:boolean,when:string}
function valid(c:Change){
 const a=c.payload,strings=(x:unknown)=>Array.isArray(x)&&x.every(y=>typeof y==='string')
 const text=(x:any)=>typeof x==='string',short=(n:any)=>Number.isFinite(n)&&Math.abs(n)<100000
 if(!a||typeof a!=='object')return false
 if(c.kind==='closures')return strings(a.days)
 if(c.kind==='estimate')return text(a.start)&&Number.isInteger(a.days)&&a.days>0&&a.days<=730&&(!a.hours||short(a.hours))
 if(c.kind==='layout'){
 const l=a.diagram
 return l&&[l.width,l.height,l.gap].every(short)&&Array.isArray(l.devices)&&Array.isArray(l.wires)&&
 l.devices.every((d:any)=>d&&[d.x,d.y,d.w,d.h].every(short)&&[d.label,d.id,d.can,d.network,d.asset].every(text))&&
 (!l.review||[l.review.configuration,l.review.when,l.review.note,l.review.revision].every(text))&&l.wires.every((w:any)=>w&&(!w.via||(Array.isArray(w.via)&&w.via.every((v:any)=>v&&short(v.x)&&short(v.y))))&&[w.a,w.b,w.out,w.input,w.kind,w.note,w.id].every(text))
 }
 return c.kind==='structure'&&a.tree&&typeof a.tree==='object'&&Object.values(a.tree).every((n:any)=>n&&text(n.owner)&&text(n.parent)&&strings(n.assets)&&strings(n.records))
}
export async function loadPlan(year:number):Promise<Snapshot>{
 const read=async(table:string,cols:string,keys:string[],filter:(q:any)=>any=(q)=>q)=>readBuildPages<any>((a,z)=>workspaceRead<any>(()=>keys.reduce((q,k)=>q.order(k),filter(supabase.from(table).select(cols))).range(a,z)))
 const [projects,members,milestones,meetings,extra]=await Promise.all([
 read('team_projects','id,name,subteam,partner_teams,status,work_season,project_kind',['id'],q=>q.eq('work_season',year).neq('status','archived')),
 read('team_members','id,display_name',['display_name','id'],q=>q.eq('active',true)),
 read('season_milestones','id,title,due_at,status,depends_on',['due_at','id'],q=>q.eq('planning_year',year)),
 read('team_meetings','id,starts_at,ends_at',['starts_at','id'],q=>q.eq('status','scheduled').eq('meeting_type','workshop').gte('starts_at',(year-1)+'-09-01').lt('starts_at',(year+1)+'-01-01')).catch(()=>null),
 Promise.all([read('season_current','project_id,kind,target,revision,payload',['project_id','kind','target'],q=>q.eq('yr',year)),read('season_duties','id,member_id,duty,project_id',['id'],q=>q.eq('yr',year))]).catch(()=>null)])
 if(extra&&!extra[0].every(valid))throw Error("Unexpected season record")
 const jobs:Job[]=[],edges:Edge[]=[]
 for(let i=0;i<projects.length;i+=80)jobs.push(...await read('project_tasks','id,title,status,project_id,assignee_id,due_at,updated_at,completed_at',['id'],q=>q.in('project_id',projects.slice(i,i+80).map(p=>p.id)).eq('archived',false)))
 for(let i=0;i<jobs.length;i+=80)edges.push(...await read('project_task_dependencies','task_id,prerequisite_id',['task_id','prerequisite_id'],q=>q.in('task_id',jobs.slice(i,i+80).map(j=>j.id))))
 return {meetings,projects,members,milestones,jobs,edges,extended:!!extra,changes:extra?.[0]??[],duties:extra?.[1]??[],when:new Date().toISOString()}
}
export type Save=(kind:string,project_id:string,target:string,payload:object,revision:number,push?:boolean)=>Promise<boolean>
