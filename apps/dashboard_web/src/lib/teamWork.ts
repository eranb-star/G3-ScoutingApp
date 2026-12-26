import {frcTeams,teamMatches} from './frcTeams'
import type {Classification,PickText} from './portfolio'
export type TeamProject=Classification & {id:string;subteam:string|null;status:string}
export type Route={requested_team?:string|null;lead_team:string|null;partners:string[];hours:number|null;manual:boolean;explicit_team:boolean;revision:number}
export type Routed={task_routing?:Route|null;updated_at?:string;project_id:string;assignee_id:string|null;id:string;status:string;due_at:string|null;title:string;description?:string|null;project_task_collaborators?:{member_id:string}[]}
export const teamKeys=(x:TeamProject)=>frcTeams.filter(t=>teamMatches(x.subteam,t)||x.partner_teams?.includes(t.key)).map(t=>t.key)
export function teamLabel(k:string|null,p:PickText){const t=frcTeams.find(a=>a.key===k);return t?p(t.name,t.nameHe):p('Choose team','נדרש שיוך צוות')}
export function responsible(t:Routed,x:TeamProject){return t.task_routing?t.task_routing.lead_team:!x.partner_teams?.length?teamKeys(x)[0]||null:null}
export function relevant(t:Routed,x:TeamProject,keys:string[]){
 const lead=responsible(t,x)
 return keys.some(k=>lead===k||t.task_routing?.partners.includes(k))
}
export function summary(tasks:Routed[],project:TeamProject,key:string){
 const own=tasks.filter(t=>responsible(t,project)===key)
 const open=own.filter(t=>t.status!=='done')
 return {total:own.length,done:own.length-open.length,partners:tasks.filter(t=>t.task_routing?.partners.includes(key)).length,estimated:open.filter(t=>t.task_routing?.hours).length,hours:open.reduce((a,t)=>a+Number(t.task_routing?.hours||0),0)}
}

export function normalizeRoute<T extends {task_routing?:Route|Route[]|null}>(item:T){
 const {task_routing,...rest}=item
 return {...rest,task_routing:Array.isArray(task_routing)?task_routing[0]??null:task_routing}
}
