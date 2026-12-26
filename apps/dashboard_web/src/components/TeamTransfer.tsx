import {useState} from 'react'
import {useLocalization} from '../lib/localization'
import {supabase} from '../supabase'
import {notifyProjectChange} from '../lib/projectRefresh'
import {teamLabel,type Routed} from '../lib/teamWork'
export default function TeamTransfer({task,keys,boss,mayRequest}:{task:Routed;keys:string[];boss:boolean;mayRequest:boolean}){
 const {pick:p}=useLocalization()
 const [target,set]=useState(''),[busy,wait]=useState(false),[error,tell]=useState('')
 const r=task.task_routing
 if(!r||keys.length<2||(!mayRequest&&!r.requested_team))return null
 async function request(destination:string|null){
 if(busy)return
 wait(true)
 try{const res=await supabase.rpc('request_work_transfer',{work_id:task.id,destination,expected:r?.revision})
 if(res.error)throw res.error
 set('');tell('');notifyProjectChange()
 }catch{tell(p('Check access and refresh before retrying','בדקו הרשאות ורעננו לפני ניסיון נוסף'))}finally{wait(false)}
 }
 return <div className="pf-actions">{r.requested_team?<><strong>{p('Transfer requested','בקשה להעברה')} · {teamLabel(r.requested_team,p)}</strong>
 {boss&&<><small>{p('Review the team and owner in assignment settings before changing responsibility.','בדקו את הצוות והאחראי בעריכת השיבוץ לפני העברה.')}</small>
 <button disabled={busy} onClick={()=>void request(null)}>{p('Close request','סגירת הבקשה')}</button></>}</>:<details><summary>{p('Request team transfer','בקשת העברה לצוות אחר')}</summary>
 <select aria-label={p('Destination team','צוות יעד')} value={target} onChange={e=>set(e.target.value)}><option value="">—</option>{keys.filter(k=>k!==r.lead_team).map(k=><option value={k} key={k}>{teamLabel(k,p)}</option>)}</select>
 <button disabled={busy||!target} onClick={()=>void request(target)}>{p('Send to project owner','שליחה למנהל הפרויקט')}</button></details>}{error&&<p role="alert">{error}</p>}</div>
}
