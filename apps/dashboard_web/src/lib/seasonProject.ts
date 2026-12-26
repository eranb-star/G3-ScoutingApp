import {supabase as db} from '../supabase'
import {readBuildPages as pages} from './robotBuildWorkspace'
import {validGoal,type Goal,type Job,type Option} from './seasonFlow'
import {decode} from './sessionGuide'

export type Evidence={rev:number;stage:string;config:string;n:number;value:number;conditions:string;unit:string;date:string}
export function evidence(c:Record<string,unknown>,rev:number):Evidence[]{
 const e=c.seasonEvidence as Evidence
 if(!e||!['stage','config','conditions','unit','date'].every(k=>typeof e[k as keyof Evidence]==='string')||!Number.isFinite(e.value)||!Number.isInteger(e.n)||e.n<1)return []
 return [{...e,rev}]
}
export type Requirement=Option & {revision:number;evidence?:Evidence[];content:Record<string,unknown>;goal?:Goal;token?:string}
type RecordRow=Option & {current_revision:number;project_engineering_revisions:{revision:number;content:Record<string,unknown>}[]}
export async function projectFlow(project:string){
 const [records,tasks,scopes,holds,deps,boms,events,review]=await Promise.all([
 pages<RecordRow>((a,b)=>db.from('project_engineering_records').select('id,title,current_revision,project_engineering_revisions(revision,content)').eq('project_id',project).eq('kind','requirement').order('id').range(a,b)),
 pages<Job>((a,b)=>db.from('project_tasks').select('id,project_id,title,status,due_at,assignee_id').eq('project_id',project).eq('archived',false).order('id').range(a,b)),
 pages<Option>((a,b)=>db.from('robot_build_subsystems').select('id,title:name').eq('project_id',project).order('id').range(a,b)),
 pages<{task_id:string;held:boolean}>((a,b)=>db.rpc('robot_build_hold_context',{p_project:project}).range(a,b)),
 pages<{task_id:string;prerequisite_id:string}>((a,b)=>db.from('project_task_dependencies').select('task_id,prerequisite_id').order('task_id').order('prerequisite_id').range(a,b)),
 pages<{id:string;revision:number;robot_build_bom_lines:{id:string;disposition:string;name:string;revision:number}[]}>((a,b)=>db.from('robot_build_boms').select('id,revision,robot_build_bom_lines(id,disposition,name,revision)').eq('project_id',project).not('shared_at','is',null).order('id').range(a,b)),
 pages<{event_id:string;configuration_id:string;events:{name:string}|{name:string}[]|null;project_robot_configurations:{name:string;revision:string}|{name:string;revision:string}[]|null}>((a,b)=>db.from('robot_build_event_handoffs').select('event_id,configuration_id,events(name),project_robot_configurations(name,revision)').eq('project_id',project).order('id').range(a,b)),
 db.rpc('project_review_context',{p_all:true})
 ])
 const reviews:string[]=(review.data||[]).filter((g:{project_id:string;submission?:{status:string;valid_current?:boolean}})=>g.project_id===project&&(!['approved','overridden'].includes(g.submission?.status||'')||g.submission?.valid_current===false)).map((g:{task_id:string})=>g.task_id)
 if(review.error)throw review.error
 const readings:{task:string;requirement:string;revision:number;configuration:string;value:number;unit:string;asset:string;samples:number;conditions:string}[]=[]
 for(const gate of review.data||[]){
 const s=gate.submission
 if(gate.project_id!==project||s?.status!=='approved'||s.valid_current===false)continue
 const snapshot=s.engineering_snapshot
 if(snapshot && (typeof snapshot.id!=='string'||!Number.isInteger(snapshot.revision)))continue
 for(const result of Object.values(s.requirement_results||{}) as {result?:string;configuration?:string;measurement?:Record<string,unknown>}[]){
 const m=result?.measurement
 if(result.result==='passed'&&m?.evidence_class==='physical'&&typeof m.value==='number'&&Number.isFinite(m.value)&&typeof m.unit==='string'&&typeof m.samples==='number'&&Number.isInteger(m.samples)&&m.samples>=1)
 readings.push({task:gate.task_id,requirement:snapshot?.id||'',revision:snapshot?.revision||0,configuration:result.configuration||'',value:m.value,unit:m.unit,asset:String(m.asset||''),samples:m.samples,conditions:String(m.conditions||'')})
 }
 }
 const requirements:Requirement[]=records.map(r=>{
 const content=r.project_engineering_revisions.find(x=>x.revision===r.current_revision)?.content
 if(!content)throw Error('Revision unavailable')
 const goal=content.season2027 as Goal
 return {id:r.id,title:r.title,content,evidence:r.project_engineering_revisions.flatMap(x=>evidence(x.content,x.revision)).sort((a,b)=>b.rev-a.rev),revision:r.current_revision,goal:validGoal(goal)?goal:undefined}
 })
 const lines=boms.flatMap(b=>b.robot_build_bom_lines)
 const pending:string[]=[]
 const ids=lines.filter(x=>x.disposition==='buy').map(x=>x.id)
 for(let i=0;i<ids.length;i+=80){
 const links=await pages<{purchase_id:string}>((a,b)=>db.from('robot_build_purchases').select('purchase_id').in('line_id',ids.slice(i,i+80)).order('line_id').order('purchase_id').range(a,b))
 const p=[...new Set(links.map(l=>l.purchase_id))]
 for(let k=0;k<p.length;k+=80){
 const r=await db.from('frc_purchase_requests').select('item_name').in('id',p.slice(k,k+80)).in('status',['requested','approved','ordered'])
 if(r.error)throw r.error
 pending.push(...r.data.map(x=>x.item_name))
 }
 }
 return {requirements,readings,tasks,scopes,reviews,pending,holds:[...holds.filter(x=>x.held).map(x=>x.task_id),...reviews],deps,
 basis:boms.map(x=>x.id+':'+x.revision).join(','),buy:lines.filter(x=>x.disposition==='buy').map(x=>x.name),events:events.map(e=>({...e,events:Array.isArray(e.events)?e.events[0]:e.events,project_robot_configurations:Array.isArray(e.project_robot_configurations)?e.project_robot_configurations[0]:e.project_robot_configurations}))}
}
export async function plans(){
 const log=await pages<{item:string;actor:string;topic:string;revision:number;payload:{guided?:string;title?:string}}>((a,b)=>db.from('kickoff_log_2027').select('item,actor,topic,revision,payload').in('topic',['scenario','answer','prototype','game']).order('seq',{ascending:false}).range(a,b))
 const lines=log.flatMap(x=>decode(x.item,x.actor,x.topic==='answer',x.payload.guided))
 const prototypes=[...new Map(log.filter(x=>x.topic==='prototype'&&typeof x.payload.title==='string').reverse().map(x=>[x.item,{id:x.item,title:x.payload.title!}])).values()]
 return {lines,prototypes,version:log.find(x=>x.topic==='game')?.revision}
}
export async function commitGoal(project:string,record:Requirement,goal:Goal,content:Record<string,unknown>,reason:string){
 if(!validGoal(goal)||!record.id||!record.revision)throw Error('Invalid revision')
 const r=await db.rpc('save_project_engineering_record',{p_project:project,p_record:record.id,p_expected_revision:record.revision,p_kind:'requirement',p_title:record.title,p_content:{...record.content,...content,season2027:goal},p_reason:reason})
 if(r.error||r.data!==record.id)throw Error('Check permission and revision')
}
