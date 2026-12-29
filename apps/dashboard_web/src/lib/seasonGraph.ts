export type Job={id:string,title:string,project_id:string,status:string,due_at:string|null,assignee_id:string|null,completed_at?:string|null,updated_at:string}
export type Edge={task_id:string,prerequisite_id:string}
export type Estimate={start:string,days:number,baseline:string, milestone?:string,hours?:number}
export const day=(date?:string|null)=> date&&Number.isFinite(Date.parse(date))?jerusalem.format(new Date(date)):""
const jerusalem=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jerusalem'})
export const stamp=(s:string)=>Date.parse(s+"T00:00:00Z")/86400000
export const iso=(n:number)=>Number.isFinite(n)?new Date(n*86400000).toISOString().slice(0,10):""
export function schedule(tasks:Job[],edges:Edge[],plan:Record<string,Estimate>,today:string,closed:string[]=[],milestones:Record<string,string>={},closures:Record<string,string[]>={},calendar:Record<string,{sessions:string[],capacities:Record<string,number>,daily:number,limits?:Record<string,number>}>={}){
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
 const order=[...rows.values()].filter(t=>!count.get(t.id)).sort((a,b)=>(Number.isFinite(a.due)?a.due:Infinity)-(Number.isFinite(b.due)?b.due:Infinity))
 const booked=new Map<string,number>()
 const windows=new Map<string,number[]>()
 function allocate(t:typeof order[number],earliest:number){
  const conf=calendar[t.project_id],spec=plan[t.id]
  if(!conf)return false
  if(!t.assignee_id||!spec.hours||!Number.isFinite(spec.hours)||spec.hours<=0)return true
  const cap=Number(conf.capacities[t.assignee_id]??conf.daily)
  if(!Number.isFinite(cap)||cap<=0)return true
  let hours=spec.hours
  const sessionSet=new Set(conf.sessions)
  const window:number[]=[]
  for(let date=earliest;date<earliest+730&&hours>0;date++){
   const key=t.assignee_id+':'+date,when=iso(date)
   if(!sessionSet.has(when)||off.has(when))continue
   const available=Math.min(cap,Number(conf.limits?.[when]??cap))-(booked.get(key)||0)
   if(!(available>0))continue
   const used=Math.min(hours,available,hours/Math.max(1,spec.days-window.length))
   hours-=used
   if(hours<1e-7)hours=0
   booked.set(key,(booked.get(key)||0)+used)
   window.push(date)
  }
  windows.set(t.id,window)
  if(!hours){t.start=window[0];t.end=window[window.length-1]}
  return true
 }
 for(const t of order){
  off=new Set([...closed,...(closures[t.project_id]||[])])
  const spec=plan[t.id]
  const deps=[...t.before].map(x=>rows.get(x))
  t.blocked=t.status==='blocked'||deps.some(x=>!x?.done)
  t.unknown=deps.some(x=>!x||!Number.isFinite(x.end))||(!t.done&&(!spec?.start||!Number.isInteger(spec.days)||spec.days<1||spec.days>730))
  if(t.done)t.end=stamp(day(t.completed_at))
  else if(!t.unknown&&t.status!=='blocked'){
   t.start=advance(Math.max(stamp(today),stamp(spec.start),...deps.map(x=>x!.end+1)),0)
   if(calendar[t.project_id]){const earliest=t.start;t.start=NaN;allocate(t,earliest)}else t.end=advance(t.start,spec.days-1)
  }
  for(const id of t.after){const n=count.get(id);if(n===undefined)continue;count.set(id,n-1);if(n===1)order.push(rows.get(id)!)}
 }
 for(const t of order.reverse()){
  if(t.done||!Number.isFinite(t.end))continue
  off=new Set([...closed,...(closures[t.project_id]||[])])
  if(calendar[t.project_id])continue // finite, shared resources: do not invent float beyond the published calendar
  const limit=milestones[plan[t.id]?.milestone??'']
  const candidates=[t.due,stamp(limit),...[...t.after].map(id=>{const c=rows.get(id);if(!c||!Number.isFinite(c.latest))return NaN;off=new Set([...closed,...(closures[c.project_id]||[])]);const last=advance(c.latest,1-plan[id].days)-1;off=new Set([...closed,...(closures[t.project_id]||[])]);return last})].filter(Number.isFinite)
  if(candidates.length){t.latest=Math.min(...candidates);while(off.has(iso(t.latest)))t.latest--}
 }
 return [...rows.values()].map(t=>({...t,reserved:windows.get(t.id),cycle:!!count.get(t.id),slack:t.latest-t.end,late:!t.done&&(t.due<stamp(today)||t.due<t.end||stamp(milestones[plan[t.id]?.milestone??''])<t.end||t.latest<t.end),missing:!t.done&&(!Number.isFinite(t.end)||!t.assignee_id||!t.due)}))
}
export type Row=ReturnType<typeof schedule>[number]
export function downstream(id:string,rows:Row[]){
 const seen=new Set([id]),byId=new Map(rows.map(t=>[t.id,t]))
 for(const key of seen)byId.get(key)?.after.forEach(child=>seen.add(child))
 return rows.filter(t=>t.id!==id&&seen.has(t.id))
}
