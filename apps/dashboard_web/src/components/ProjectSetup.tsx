import {useState} from 'react'
import {supabase} from '../supabase'
import {frcTeams,teamMatches} from '../lib/frcTeams'
import {yearName,yearKey,kinds,category,engineering,type Classification,type PortfolioProject as Project,type PickText} from '../lib/portfolio'
import {HANADIV_PROJECT_ID} from '../lib/festival'

export const blank=(year:string):Classification=>({work_season:Number(year)||null,continuous_work:year==='ongoing',project_kind:null,partner_teams:[],season_primary:false})
export function Fields({p,x,team,onChange,admin,years}:{p:PickText;x:Classification;team:string;onChange:(v:Classification)=>void;admin:boolean;years:string[]}){
 const y=yearKey(x)
 return <div className="pf-fields">
 <label>{p('Season','עונה')}<select required value={y==='pending'?'':y} onChange={e=>onChange({...x,work_season:Number(e.target.value)||null,continuous_work:e.target.value==='ongoing',season_primary:false})}>
 <option value="">{p('Choose season','בחירת עונה')}</option>{[...years,'ongoing'].map(k=><option key={k} value={k}>{yearName(k,p)}</option>)}</select></label>
 <label>{p('Category','סוג פרויקט')}<select required value={x.project_kind||''} onChange={e=>onChange({...x,project_kind:e.target.value as Classification['project_kind'],season_primary:false})}>
 <option value="">{p('Choose category','בחירת סוג')}</option>{Object.keys(kinds).map(k=><option value={k} key={k}>{category({project_kind:k as keyof typeof kinds},p)}</option>)}</select></label>
 {admin&&engineering(x)&&x.work_season&&<label className="pf-check"><input type="checkbox" checked={!!x.season_primary} onChange={e=>onChange({...x,season_primary:e.target.checked})}/>{p('Primary for this category and season','פרויקט ראשי לסוג ולעונה אלה')}</label>}
 <details><summary>{p('Participating teams','צוותים משתתפים')} · {x.partner_teams?.length||0}</summary>
 <small>{p('For filtering. Permissions stay with the owning team.','לסינון במרחבי העבודה. ההרשאות נשארות לפי הצוות האחראי.')}</small>
 {frcTeams.filter(t=>!teamMatches(team,t)).map(t=><label key={t.key} className="pf-check"><input type="checkbox" checked={!!x.partner_teams?.includes(t.key)} onChange={e=>onChange({...x,partner_teams:e.target.checked?[...x.partner_teams||[],t.key]:x.partner_teams?.filter(k=>k!==t.key)})}/>{p(t.name,t.nameHe)}</label>)}</details>
 </div>
}
export function ProjectSetup({rows,p,admin,years,finish}:{rows:Project[];p:PickText;admin:boolean;years:string[];finish:()=>void}){
 const [draft,set]=useState<Record<string,Classification>>({}),[busy,wait]=useState(false),[error,tell]=useState(''),[preview,review]=useState(false)
 const changes=Object.entries(draft)
 const name=(x:Classification)=>yearName(yearKey(x),p)+' · '+category(x,p)+(x.season_primary?' ★':'')
 const suggest=(x:Project):Classification=>{
 const guessed=x.id===HANADIV_PROJECT_ID?{work_season:2026,project_kind:'event' as const}:/2026/.test(x.name)?{work_season:2026}:{}
 return {...blank('pending'),...x, ...(!x.work_season&&!x.continuous_work?guessed:{})}
 }
 async function save(){
 if(busy)return
 wait(true)
 try{
 const {error}=await supabase.rpc('classify_projects',{changes:changes.map(([id,x])=>({id,classification_rev:x.classification_rev,work_season:x.work_season,continuous_work:x.continuous_work,project_kind:x.project_kind,partner_teams:x.partner_teams,season_primary:x.season_primary}))})
 if(error)throw error
 finish()
 }catch(err){tell((err as Error)?.message?.includes("Reassign open work")?p('Reassign open tasks and classify unlabeled work before removing a team.','לפני הסרת צוות יש להעביר משימות פתוחות ולסווג משימות ללא צוות.'):p('Save unconfirmed. Refresh and check permission, 2027 links and primary conflicts.','השמירה לא אושרה. רעננו ובדקו הרשאות, שיוכים קיימים ל־2027 וכפל פרויקט ראשי.'))}finally{wait(false)}
 }
 return <section className="pf-pane"><h2>{p('Organize projects','סידור פרויקטים')}</h2>
 <p>{p('Select projects to classify. Review changes before saving. Uncheck the previous primary when replacing it.','סמנו פרויקטים, בחרו עונה וסוג ובדקו לפני השמירה. בהחלפת פרויקט ראשי יש להסיר את הסימון מהקודם באותה שמירה.')}</p>
 <form onSubmit={e=>{e.preventDefault();if(!preview)review(true);else void save()}}>
 {rows.map(x=>preview?(draft[x.id]&&<p key={x.id}><b>{x.name}</b> · {name(x)} → {name(draft[x.id])} · {frcTeams.filter(t=>draft[x.id].partner_teams?.includes(t.key)).map(t=>p(t.name,t.nameHe)).join(', ')}</p>):
 <div className="pf-edit" key={x.id}><label className="pf-check"><input type="checkbox" checked={!!draft[x.id]} onChange={e=>{const next={...draft};if(e.target.checked)next[x.id]=suggest(x);else delete next[x.id];set(next)}}/>{x.name} · {name(x)}</label>
 {draft[x.id]&&<Fields {...{p,admin,years}} x={draft[x.id]} team={x.subteam||''} onChange={v=>set({...draft,[x.id]:v})}/>}</div>)}
 {error&&<p role="alert">{error}</p>}
 <div className="pf-actions"><button disabled={!changes.length||busy}>{preview?p('Confirm changes','אישור שינויים'):p('Preview','תצוגה מקדימה')} · {changes.length}</button>
 <button type="button" disabled={busy} onClick={()=>preview?review(false):finish()}>{preview?p('Edit','עריכה'):p('Cancel','ביטול')}</button></div>
 </form></section>
}
