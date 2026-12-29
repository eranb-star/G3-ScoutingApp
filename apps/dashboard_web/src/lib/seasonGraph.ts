export type Job={id:string,title:string,project_id:string,status:string,due_at:string|null,assignee_id:string|null,completed_at?:string|null,updated_at:string}
export type Edge={task_id:string,prerequisite_id:string}
export type Estimate={start:string,days:number,baseline:string, milestone?:string,hours?:number}
export const day=(date?:string|null)=> date?new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Jerusalem"}).format(new Date(date)):""
export const stamp=(s:string)=>Date.parse(s+"T00:00:00Z")/86400000
export const iso=(n:number)=>Number.isFinite(n)?new Date(n*86400000).toISOString().slice(0,10):""
export function schedule(tasks:Job[],edges:Edge[],plan:Record<string,Estimate>,today:string,closed:string[]=[],milestones:Record<string,string>={},closures:Record<string,string[]>={}){
 let off=new Set(closed)
 function advance(n:number,d:number){
  if(!Number.isFinite(n))return NaN
  while(off.has(iso(n)))n+=d<0?-1:1
  while(d){const step=Math.sign(d);n+=step;if(!off.has(iso(n)))d-=step}
  return n
 }
 const rows=new Map(tasks.map(t=>[t.id,{...t,done:t.status==='done',due:stamp(day(t.due_at)),before:new Set<string>(),after:new Set<string>(),start:NaN,end:NaN,latest:NaN,unknown:false,blocked:false}]))
 for(const e of edges){
  const t=rows.get(e.task_id),p=rows.get(e.prerequisite_id)
  t?.before.add(e.prerequisite_id)
  p?.after.add(e.task_id)
 }
 const count=new Map([...rows].map(([id,t])=>[id,[...t.before].filter(x=>rows.has(x)).length]))
 const order=[...rows.values()].filter(t=>!count.get(t.id))
 for(const t of order){
  off=new Set([...closed,...(closures[t.project_id]||[])])
  const spec=plan[t.id]
  const deps=[...t.before].map(x=>rows.get(x))
  t.blocked=t.status==='blocked'||deps.some(x=>!x?.done)
  t.unknown=deps.some(x=>!x||!Number.isFinite(x.end))||(!t.done&&(!spec?.start||!Number.isInteger(spec.days)||spec.days<1||spec.days>730))
  if(t.done)t.end=stamp(day(t.completed_at))
  else if(!t.unknown&&t.status!=='blocked'){
   t.start=advance(Math.max(stamp(today),stamp(spec.start),...deps.map(x=>x!.end+1)),0)
   t.end=advance(t.start,spec.days-1)
  }
  for(const id of t.after){const n=count.get(id);if(n===undefined)continue;count.set(id,n-1);if(n===1)order.push(rows.get(id)!)}
 }
 for(const t of order.reverse()){
  if(t.done||!Number.isFinite(t.end))continue
  off=new Set([...closed,...(closures[t.project_id]||[])])
  const limit=milestones[plan[t.id]?.milestone??'']
  const candidates=[t.due,stamp(limit),...[...t.after].map(id=>{const c=rows.get(id);if(!c||!Number.isFinite(c.latest))return NaN;off=new Set([...closed,...(closures[c.project_id]||[])]);const last=advance(c.latest,1-plan[id].days)-1;off=new Set([...closed,...(closures[t.project_id]||[])]);return last})].filter(Number.isFinite)
  if(candidates.length){t.latest=Math.min(...candidates);while(off.has(iso(t.latest)))t.latest--}
 }
 return [...rows.values()].map(t=>({...t,cycle:!!count.get(t.id),slack:t.latest-t.end,late:!t.done&&(t.due<stamp(today)||t.latest<t.end),missing:!t.done&&(!Number.isFinite(t.end)||!t.assignee_id||!t.due)}))
}
export type Row=ReturnType<typeof schedule>[number]
export function downstream(id:string,rows:Row[]){
 const seen=new Set([id]),byId=new Map(rows.map(t=>[t.id,t]))
 for(const key of seen)byId.get(key)?.after.forEach(child=>seen.add(child))
 return rows.filter(t=>t.id!==id&&seen.has(t.id))
}
