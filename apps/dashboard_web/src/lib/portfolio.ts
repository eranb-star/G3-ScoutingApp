import {teamMatches} from './frcTeams'
export type PickText=(en:string,he:string)=>string
export const kinds={robot:['Robot','רובוט'],prototype:['Prototypes','אבות טיפוס'],field:['Field','מגרש'],event:['Event','אירוע'],community:['Community','קהילה'],training:['Training','הכשרה'],infrastructure:['Infrastructure','תשתיות'],other:['General','כללי']} as const
export type Classification={work_season?:number|null;continuous_work?:boolean;partner_teams?:string[];project_kind?:keyof typeof kinds|null;season_primary?:boolean;classification_rev?:number;follows_project?:string|null}
export type PortfolioProject=Classification & {id:string;name:string;status:string;due_at:string|null;subteam:string|null;owner_id:string|null}
export type PortfolioTask={id:string;title:string;status:string;project_id:string;due_at:string|null;archived?:boolean;assignee_id:string|null;project_task_collaborators?:{member_id:string}[]}
export function yearKey(x:Classification){return x.continuous_work?'ongoing':String(x.work_season||'pending')}
export function yearName(key:string,p:PickText){return key==='ongoing'?p('Ongoing','מתמשך'):key==='pending'?p('Unclassified','ממתין לסיווג'):key==='all'?p('All seasons','כל העונות'):key}
export function category(x:Classification,p:PickText){const pair=x.project_kind&&kinds[x.project_kind];return pair?p(pair[0],pair[1]):p('Unclassified','ממתין לסיווג')}
export function inTeam(x:Classification&{subteam:string|null},team:string){return !team||teamMatches(x.subteam,team)||x.partner_teams?.includes(team)}
export function engineering(x:Classification){return x.project_kind==='robot'||x.project_kind==='prototype'}
export function forKickoff(x:Classification){return x.work_season===2027&&engineering(x)}
export function preference(key:string,fallback:string){
 try{return localStorage.getItem(key)??fallback}catch{return fallback}
}
export function remember(key:string,value:string){try{localStorage.setItem(key,value)}catch{/* private browsing */}}
export function seasonKey(id?:string){return 'g3.projectSeason.'+id}
export const todayIL=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jerusalem'}).format(new Date())
export function metrics(x:PortfolioProject,tasks:PortfolioTask[],pending:Set<string>,today:string,now:number){
 const active=tasks.filter(t=>!t.archived),open=active.filter(t=>t.status!=='done')
 const blocked=x.status==='blocked'||open.some(t=>t.status==='blocked')
 const late=!!x.due_at&&x.due_at.slice(0,10)<today&&x.status!=='completed'
 const issue=open.find(t=>t.status==='blocked')||active.find(t=>pending.has(t.id))||open.find(t=>t.due_at&&Date.parse(t.due_at)<now)
 const state=x.status==='archived'?'archive':x.status==='completed'?'done':blocked?'blocked':late?'late':issue?'attention':!active.length?'empty':'ok'
 return {blocked,late,issue,state,done:active.length-open.length,total:active.length,attention:blocked||late||!!issue}
}

export function projectLabel(x:Classification&{name:string},p:PickText){return [x.name,yearName(yearKey(x),p),x.project_kind?category(x,p):'',x.season_primary?'★':''].filter(Boolean).join(' · ')}
