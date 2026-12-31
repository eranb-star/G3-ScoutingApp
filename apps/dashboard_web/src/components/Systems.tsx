import {workspaceRead} from '../lib/workspaceRead'
import ConnectedSystems from './ConnectedSystems'
import type {Row} from '../lib/seasonGraph'
import {useEffect,useState,useRef} from 'react'
import {Link} from 'react-router-dom'
import {supabase} from '../supabase'
import {useLocalization} from '../lib/localization'
import {useAccessControl} from '../lib/accessControl'
import {readBuildPages} from '../lib/robotBuildWorkspace'
import type {Project,Snapshot,Save} from '../lib/seasonData'
import BuildSubsystems from './BuildSubsystems'
import {useBuildFormDraft} from '../lib/buildFormDraft'
import BuildDraftNotice from './BuildDraftNotice'
export type EngineeringProps={project:Project,data:Snapshot,save:Save,edit:boolean}
type Item={id:string,name:string}
type Node={plan?:{name:string,desc:string,type:string},parent:string,owner:string,assets:string[],records:string[],archived:boolean}
type Tree=Record<string,Node>
const blank:Node={parent:'',owner:'',assets:[],records:[],archived:false}
export function validTree(tree:Tree){
 for(const key of Object.keys(tree)){
  const visited=new Set<string>()
  let id=key
  while(id){if(visited.has(id))return false;visited.add(id);id=tree[id]?.parent}
 }
 return true
}
export default function Systems({project,data,save,edit,rows}:EngineeringProps&{rows:Row[]}){
 const manager=useRef<HTMLDetailsElement>(null)
 const openManager=()=>{if(manager.current){manager.current.open=true;manager.current.scrollIntoView({block:'start'})}}
 const {pick:p}=useLocalization(),{can}=useAccessControl(),id=project.id
 const [built,set]=useState<Item[]>([]),[assets,inventory]=useState<Item[]>([]),[records,links]=useState<Item[]>([]),[maps,map]=useState<{task_id:string,subsystem_id:string}[]>([])
 const [selected,choose]=useState(''),[status,state]=useState('loading'),[refresh,update]=useState(0)
 const version=data.changes.find(c=>c.project_id===id&&c.kind==='structure')
 const draft=useBuildFormDraft('structure:'+project.work_season+':'+id,()=>({tree:(version?.payload.tree||{}) as Tree,revision:version?.revision||0}),(x):x is {tree:Tree,revision:number}=>!!x&&typeof (x as any).tree==='object'&&Number.isInteger((x as any).revision),version?.revision)
 const {tree,revision}=draft.value
 const items=built.concat(Object.entries(tree).flatMap(([id,n])=>n.plan&&typeof n.plan.name==='string'&&!built.some(b=>b.id===id)?[{id,name:n.plan.name,description:n.plan.desc}]:[]))
 async function addPlan(entries:Tree){
  if(!edit||draft.dirty||revision!==(version?.revision||0)||Object.keys(entries).some(k=>k in tree||items.some(i=>i.id===k)))return false
  const next={...tree,...entries}
  if(!validTree(next)||!await save('structure',id,id,{tree:next},revision))return false
  draft.saved({tree:next,revision:revision+1})
  return true
 }
 useEffect(()=>{let active=true;state('loading')
 void (async()=>{
 const [systems,parts,engineering]=await Promise.all([
 readBuildPages<Item>((a,b)=>workspaceRead(()=>supabase.from('robot_build_subsystems').select('id,name,description').eq('project_id',id).order('id').range(a,b))),
 readBuildPages<Item>((a,b)=>workspaceRead(()=>supabase.from('robot_components').select('id,name').order('id').range(a,b))),
 readBuildPages<Item>((a,b)=>workspaceRead(()=>supabase.from('project_engineering_records').select('id,name:title').eq('project_id',id).order('id').range(a,b)))])
 const matches:{task_id:string,subsystem_id:string}[]=[]
 for(let i=0;i<systems.length;i+=70)matches.push(...await readBuildPages<{task_id:string,subsystem_id:string}>((a,b)=>workspaceRead(()=>supabase.from('robot_build_subsystem_tasks').select('task_id,subsystem_id').in('subsystem_id',systems.slice(i,i+70).map(s=>s.id)).order('subsystem_id').order('task_id').range(a,b))))
 if(active){set(systems);inventory(parts);links(engineering);map(matches);state('ok')}
 })().catch(()=>{if(active)state('failed')});return()=>{active=false}
 },[id,refresh])
 useEffect(()=>{
  if(status!=='failed')return
  const retry=()=>update(n=>n+1)
  window.addEventListener('online',retry)
  return()=>window.removeEventListener('online',retry)
 },[status])
 const node=tree[selected]||blank
 const change=(patch:Partial<Node>)=>draft.change({tree:{...tree,[selected]:{...node,...patch}}})
 const title=(i:Item)=>{let v=i.name,parent=tree[i.id]?.parent;const visited=new Set<string>();while(parent&&!visited.has(parent)){visited.add(parent);v=(items.find(a=>a.id===parent)?.name||'?')+' / '+v;parent=tree[parent]?.parent}return v}
 const canManage=navigator.onLine&&project.work_season===2027&&project.status!=='completed'&&can('assign_team_work',project.subteam)
 async function saveNode(key:string,patch:object){
  if(!edit||draft.dirty||!items.some(x=>x.id===key)||revision!==(version?.revision||0))return false
  const next={...tree,[key]:{...(tree[key]||blank),...patch}}
  if(!validTree(next)||!await save('structure',id,id,{tree:next},revision))return false
  draft.saved({tree:next,revision:revision+1})
  return true
 }
 return <section>
 {status==='ok'&&<ConnectedSystems {...{project,data,items,tree,maps,rows,edit,canManage,openManager,saveNode,addPlan}} dirty={draft.dirty}/>}
 <details ref={manager} open={draft.dirty||status!=='ok'}><summary>{p('Manage structure, equipment and assignments','ניהול מבנה, ציוד ושיוך משימות')}</summary>
 <h2>{project.name}</h2>
 <nav><Link to={'/workspace?tab=wiring&year='+project.work_season+'&project='+id}>{p('3D model & electronics','מודל תלת־ממד ואלקטרוניקה')} ↗</Link><Link to={'/robot-build?project='+id}>{p('Robot build','בניית הרובוט')}</Link></nav>
 <p>{p('Select a system to see equipment and tasks. Use the same systems as Robot Build.','בחרו מערכת כדי לראות ציוד ומשימות. הרשימה משותפת לבניית הרובוט.')}</p>
 <details open={canManage}><summary>{p('Add or edit a system','הוספה או עריכה של מערכת')}</summary><BuildSubsystems projectId={id} editable={canManage} onSaved={()=>update(n=>n+1)}/></details>
 <BuildDraftNotice {...draft}/>
 <button onClick={()=>update(n=>n+1)}>↻ {p('Reload systems','טעינת מערכות מחדש')}</button>
 {status!=='ok'?<p role="status">{status==='loading'?'…':p('Cannot load systems','טעינת המערכות נכשלה')}</p>:<>
 <nav>{items.slice().sort((a,b)=>title(a).localeCompare(title(b))).map(i=><button key={i.id} aria-pressed={selected===i.id} onClick={()=>choose(i.id)}>{title(i)} {tree[i.id]?.archived?p('(archived)','(בארכיון)'):''}</button>)}</nav>
 {selected&&items.some(x=>x.id===selected)&&<><fieldset disabled={!edit}><label>{p('Parent system','מערכת אב')}<select value={node.parent} onChange={e=>change({parent:e.target.value})}><option value="">{project.name}</option>{items.filter(x=>tree[x.id]?.plan?.type!=='רכיב'&&validTree({...tree,[selected]:{...node,parent:x.id}})).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
 <label>{p('Responsible','אחראי')}<select value={node.owner} onChange={e=>change({owner:e.target.value})}><option value="">—</option>{data.members.map(x=><option key={x.id} value={x.id}>{x.display_name}</option>)}</select></label>
 {(['assets','records'] as const).map(k=><details key={k}><summary>{k==='assets'?p('Installed equipment references','קישורים לציוד'):p('Requirements & interfaces','דרישות וממשקים')} · {node[k].length}</summary>
 {(k==='assets'?assets:records).map(x=><label key={x.id}><input type="checkbox" checked={node[k].includes(x.id)} onChange={e=>change({[k]:e.target.checked?[...node[k],x.id]:node[k].filter(a=>a!==x.id)})}/>{x.name}</label>)}</details>)}
 <label><input type="checkbox" checked={node.archived} onChange={e=>change({archived:e.target.checked})}/>{p('Archive in tree only · keep build and tasks','ארכוב בעץ בלבד · הבנייה והמשימות נשמרות')}</label></fieldset>
 <h3>{p('Linked tasks','משימות מקושרות')}</h3>
 {data.jobs.filter(t=>maps.some(m=>m.subsystem_id===selected&&m.task_id===t.id)).map(t=><p key={t.id}><Link to={'/projects?project='+id+'&task='+t.id}>{t.title}</Link></p>)}</>}
 {edit&&draft.dirty&&<button onClick={async()=>{if(validTree(tree)&&await save('structure',id,id,{tree},revision))draft.saved({tree,revision:revision+1})}}>{p('Save hierarchy','שמירת מבנה')}</button>}</>}

 <footer><Link to={'/projects?project='+id}>{p('Requirements & decisions','דרישות והחלטות')}</Link></footer></details></section>
}
