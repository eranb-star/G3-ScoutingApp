export type Job={id:string;title:string;status:string;project_id:string;due_at:string|null;assignee_id:string|null;project_task_collaborators?:{member_id:string}[]}
export type Option={id:string;title:string}
export type Goal={
 model:string;metric:'cycle'|'success'|'units'|'custom';unit:string;lower:boolean;min:number;target:number;stretch:number
 prototype:string;decision:string;milestone:string;scope:string;tasks:string[];outcome:string;basis:string
}
export function validGoal(g:Goal){
 const [a,b,c]=[g?.min,g?.target,g?.stretch]
 return typeof g?.model==='string'&&!!g.model&&['prototype','decision','scope','milestone','basis'].every(k=>typeof g[k as keyof Goal]==='string') && ['cycle','success','units','custom'].includes(g.metric)&&typeof g.lower==='boolean'&&typeof g.unit==='string'&&!!g.unit.trim()&&
 [a,b,c].every(v=>Number.isFinite(v)&&v>=0&&(g.metric!=='success'||v<=100)&&(g.metric!=='cycle'||v>0))&&
 (g.lower?a>=b&&b>=c:a<=b&&b<=c)&&Array.isArray(g.tasks)&&g.tasks.every(x=>typeof x==='string')&&
 ['test','adopt','revise','alternative','backup','reject'].includes(g.outcome)
}
export function grade(g:Goal,n:number){
 const sign=g.lower?-1:1
 return [g.stretch,g.target,g.min].findIndex(v=>n*sign>=v*sign)
}
export function mine(t:Job,id:string){
 return t.assignee_id===id||!!t.project_task_collaborators?.some(x=>x.member_id===id)
}
export function progress(ids:string[],tasks:Job[],holds:string[],deps:{task_id:string;prerequisite_id:string}[],now:number){
 const map=new Map(tasks.map(t=>[t.id,t]))
 return [...new Set(ids)].map(id=>{
 const task=map.get(id)
 const waiting=deps.filter(x=>x.task_id===id&&(map.get(x.prerequisite_id)?.status!=='done'||holds.includes(x.prerequisite_id))).map(x=>x.prerequisite_id)
 const blocked=!!waiting.length||holds.includes(id)||task?.status==='blocked'
 const done=task?.status==='done'&&!blocked
 return {id,task,blocked,waiting,done,late:!done&&!!task?.due_at&&Date.parse(task.due_at)<now}
 })
}
export const emptyGoal:Goal={model:'',metric:'cycle',unit:'s',lower:true,min:0,target:0,stretch:0,prototype:'',decision:'',scope:'',tasks:[],milestone:'',outcome:'test',basis:''}
export const rehearsalTag='G3.season.goal.1 '
export function drillGoals(rows:{token:string;kind:string;body:string}[]){
 const seen=new Set<string>()
 return rows.flatMap(r=>{
 if(r.kind!=='decision'||!r.body.startsWith(rehearsalTag))return []
 try{
 const d=JSON.parse(r.body.slice(rehearsalTag.length))
 if(!validGoal(d.goal)||!Number.isInteger(d.revision)||d.revision<1||typeof d.id!=='string'||typeof d.title!=='string'||seen.has(d.id)||typeof d.content?.description!=='string')return []
 seen.add(d.id)
 return [{...d,token:r.token}]
 }catch{return []}
 })
}