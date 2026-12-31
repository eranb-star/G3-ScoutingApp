import {schedule,stamp,iso} from '../../src/lib/seasonGraph'
export const base=stamp('2027-01-09'),date=n=>iso(base+n),num=v=>stamp(v)-base
export const teams=['אסטרטגיה|Strategy','מכניקה|Mechanical','שרטוט|CAD','אלקטרוניקה|Electronics','תוכנה|Software','קבוצה|Team','קהילה|Outreach','מדיה|Media','נהגים|Drive']
export const people=['—','גל |Gal','שי |Shai','טל |Tal','נועם |Noam']
export const projects=['רובוט התחרות|Competition robot','אבות טיפוס|Prototypes','פעילות הקבוצה|Operations']
export const seedRows=[
 ['game','ניתוח האתגר|Game analysis',0,4,0,[],1,100],
 ['proto','ניסויי מנגנונים|Mechanism tests',3,10,1,['game:SS:3'],1,55],
 ['freeze','אישור קונספט|Concept approval',13,1,5,['proto:FS:0'],1,0,true],
 ['cad','תכנון מפורט|Detailed CAD',14,7,2,['freeze:FS:0']],
 ['make','ייצור והרכבה|Fabrication',21,9,1,['cad:FS:0']],
 ['power','לוח חשמל וחיווט|Power and wiring',17,10,3,['cad:SS:3']],
 ['code','בקרת הנעה וראייה|Drive and vision',10,18,4,['game:FS:0']],
 ['test','אינטגרציה|Integration',30,5,5,['power:FS:0','make:FS:0','code:FS:0']],
 ['drive','אימוני נהגים|Driver practice',35,7,8,['test:FS:0']],
 ['ready','מוכנות לתחרות|Competition ready',42,1,5,['drive:FS:0'],0,0,true],
 ['scout','הכשרת סקאוטרים|Scout training',16,15,0,[],2],
 ['community','פעילות קהילה|Community events',7,19,6,[],2],
 ['awards','פרסים ומדיה|Awards and media',6,26,7,[],2],
 ['log','לוגיסטיקה ותקציב|Logistics and budget',23,12,5,[],2]
].map(([id,title,start,len,team,deps=[],project=0,progress=0,mile=false],i)=>({id,title,start,len,team,deps,project,progress,mile,owner:1+i%4,original:start+len-1,goal:'',hours:len*2,parent:'',actual:progress===100?start+len-1:null}))
export const tasks=[['בדיקת ערוצי הספק|Check power channels','pdh','power'],['מיפוי כניסות דיגיטליות|Map digital inputs','rio','code'],['בדיקת כיוון ההנעה|Check drive direction','k8out','test'],['כיול מצלמה קדמית|Calibrate front camera','ll4','code'],['הכנת תושבת מצלמה|Camera bracket','ll4','']].map(([title,part,stage],i)=>({title,part,stage,id:'t'+i,done:false,refs:[]}))
export const initial=()=>({rows:seedRows,tasks,off:[],checks:{},capacity:6})
export function forecast(rows,off=[]){
 const ordered=[],seen=new Set(),pending=new Set(),by=new Map(rows.map(r=>[r.id,r]))
 function visit(r){
  if(!r||pending.has(r.id))throw Error('cycle')
  if(seen.has(r.id))return
  pending.add(r.id)
  r.deps.forEach(e=>visit(by.get(e.split(':')[0])))
  pending.delete(r.id);seen.add(r.id);ordered.push(r)
 }
 rows.forEach(visit)
 const days=(n,d)=>{while(off.includes(n))n--;while(d-->1){n--;while(off.includes(n))n--}return n}
 const calc={},jobs=[],edges=[],plan={}
 for(const r of ordered){
  let min=r.start
  for(const dep of r.deps){
   const [id,type,gap]=dep.split(':'),p=calc[id]
   const at=(type==='SS'?p.from:p.to)+Number(gap)+(type==='FS'?1:0)
   min=Math.max(min,type==='FF'?days(at,r.len):at)
   if(type==='FS')edges.push({task_id:r.id,prerequisite_id:id})
  }
  jobs.push({id:r.id,project_id:String(r.project),status:r.actual!=null?'done':'open',assignee_id:r.owner||null,due_at:date(r.start+r.len-1),completed_at:r.actual!=null?date(r.actual):null})
  plan[r.id]={start:date(min),days:r.len}
  const t=schedule(jobs,edges,plan,date(Math.min(0,...rows.map(x=>x.start))),off.map(date)).find(x=>x.id===r.id)
  calc[r.id]={...r,from:r.actual!=null?r.start:t.start-base,to:t.end-base}
 }
 const all=schedule(jobs,edges,plan,date(Math.min(0,...rows.map(x=>x.start))),off.map(date))
 return rows.map(r=>({...calc[r.id],late:calc[r.id].to>r.start+r.len-1,slack:all.find(x=>x.id===r.id).slack}))
}
