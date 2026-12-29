import {useLocalization} from '../lib/localization'
import {day} from '../lib/seasonGraph'
import type {Meeting,Snapshot,Save,Change} from '../lib/seasonData'

export function workshopCalendar(meetings:Meeting[]|null){
 const limits:Record<string,number>={}
 // Merge overlaps instead of adding the same time twice
 let until=0
 for(const m of [...meetings??[]].sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at))){
  const date=day(m.starts_at),start=Math.max(until,Date.parse(m.starts_at)),end=Date.parse(m.ends_at)
  if(!date||!(end>start)||day(m.ends_at)!==date)continue
  limits[date]=(limits[date]||0)+(end-start)/3600000
  until=end
 }
 return {sessions:Object.keys(limits),limits}
}
export default function WorkshopCapacity({data,change,save,id}:{data:Snapshot,change?:Change,save:Save,id:string}){
 const {pick:p}=useLocalization(),v=change?.payload??{days:[]}
 const {sessions}=workshopCalendar(data.meetings)
 const actors=new Set(data.jobs.filter(j=>j.project_id===id&&j.status!=='done').map(j=>j.assignee_id))
 return <details><summary>{p('Workshop calendar and daily capacity','יומן הסדנה ושעות זמינות')}</summary>
 <p>{p('Use scheduled workshop dates only. Unassigned work, missing estimates or insufficient dates leave the finish unknown.','תכנון לפי מפגשי הסדנה שנקבעו ביומן בלבד. ללא אחראי, הערכת שעות או מספיק מפגשים, אין תחזית סיום.')}</p>
 <p>{data.meetings===null?p('Calendar unavailable','היומן לא זמין'):sessions.length+' '+p('workshop days','ימי סדנה')}</p>
 <form key={change?.revision||0} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget),capacities={...v.capacities}
 for(const a of data.members.filter(a=>actors.has(a.id))){const n=f.get(a.id);if(n==='')delete capacities[a.id];else capacities[a.id]=Number(n)}
 void save('closures',id,id,{...v,workshop:f.has('workshop'),daily:Number(f.get('daily')),capacities},change?.revision||0)}}>
 <label><input type="checkbox" name="workshop" defaultChecked={v.workshop}/>{p('Limit forecasts to workshop sessions','הגבלת התחזית למפגשי הסדנה')}</label>
 <label>{p('Default hours per person per day','שעות ברירת מחדל לאדם ביום')}<input type="number" required min=".25" max="24" step=".25" name="daily" defaultValue={v.daily??3}/></label>
 {data.members.filter(a=>actors.has(a.id)).map(a=><label key={a.id}>{a.display_name}<input type="number" min="0" max="24" step=".25" name={a.id} placeholder={p('Default','ברירת מחדל')} defaultValue={v.capacities?.[a.id]}/></label>)}
 <button>{p('Save capacity','שמירת זמינות')}</button></form></details>
}
