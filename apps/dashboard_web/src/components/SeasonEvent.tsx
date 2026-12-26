import {useState} from 'react'
import {Link} from 'react-router-dom'
import {useLocalization} from '../lib/localization'
import {supabase} from '../supabase'
import {readBuildPages} from '../lib/robotBuildWorkspace'
type Row={id:string;match_id:string;data:Record<string,unknown>|null}
export function EventResults({event:e}:{event:{event_id:string;events:{name:string}|null;project_robot_configurations:{name:string;revision:string}|null}}){
 const {pick:p}=useLocalization()
 const [rows,set]=useState<Row[]>(),[failed,fail]=useState(false),[busy,load]=useState(false),[metric,choose]=useState('')
 const fields=[...new Set(rows?.flatMap(x=>Object.keys(x.data||{}).filter(k=>Number.isFinite(x.data?.[k])))||[])]
 const matches=new Map<string,Row[]>()
 for(const x of rows||[])if(x.match_id)matches.set(x.match_id,[...matches.get(x.match_id)||[],x])
 const values=Array.from(matches.values()).filter(v=>v.length===1).map(v=>v[0].data?.[metric]).filter((n):n is number=>typeof n==='number'&&Number.isFinite(n))
 return <article>
 <h4>{e.events?.name} · {e.project_robot_configurations?.name} · {e.project_robot_configurations?.revision}</h4>
 <div className="sf-actions"><Link to={'/analysis?event_id='+e.event_id}>{p('Event analysis','ניתוח האירוע')}</Link>
 <button disabled={busy} onClick={async()=>{
 load(true);fail(false)
 try{set(await readBuildPages<Row>((a,b)=>supabase.from('scout_entries').select('id,match_id,data').eq('event_id',e.event_id).eq('team_number',6740).or('is_duplicate.eq.false,is_duplicate.is.null').order('id').range(a,b)))}
 catch{fail(true)}finally{load(false)}
 }}>{p('Read 6740 observations','טעינת תצפיות על 6740')}</button></div>
 {failed?<p role="alert">{p('Could not verify reports','לא ניתן לאמת את הדוחות')}</p>:rows&&<>
 <label>{p('Numeric scouting field','מדד מספרי בסקאוטינג')}<select value={metric} onChange={ev=>choose(ev.target.value)}><option value="">—</option>{fields.map(f=><option key={f}>{f}</option>)}</select></label>
 <p>{values.length?p('Mean','ממוצע')+' '+(values.reduce((a,b)=>a+b,0)/values.length).toFixed(2)+' · '+values.length+'/'+matches.size:p('No unique readings selected','לא נבחרו מדידות חד־משמעיות')}</p>
 <small>{p('Only matches with one report and a numeric reading. Verify configuration per match.','נכללים רק משחקים עם דוח יחיד וערך מספרי. ודאו את תצורת הרובוט בכל משחק.')}</small>
 </>}
 </article>
}