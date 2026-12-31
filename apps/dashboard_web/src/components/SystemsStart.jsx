import React,{useState} from 'react'
import {supabase} from '../supabase'
import {activeOption,validateScene} from '../lib/robotStudio'
import HarnessDesk from '../wiring/HarnessDesk'
import {compatible} from '../wiring/harnessScene'
import {readBuildPages} from '../lib/robotBuildWorkspace'
import {start} from '../../prototype/auto'
import {groups,names} from '../../prototype/model'
import {photos} from '../../prototype/photos'
import {role,title,purposes,team} from '../../prototype/SystemMap'


const system='מערכת',sub='תת־מערכת',part='רכיב'
const icons=['module','pdh','rio','ll4']
const norm=s=>s.trim().replace(/\s+/g,' ').toLowerCase()
function fromG3(devices){
 const roots=groups.map((name,i)=>({slot:'group'+i,name,desc:purposes[i],type:system,photo:icons[i]}))
 const rows=devices.map(d=>({name:title(d)||d.label,slot:'device:'+d.id,parent:d.parent?'device:'+d.parent:'group'+groups.indexOf(d.group),photo:d.key,model:names[d.key],type:d.key==='module'?sub:part,desc:role(d),team:team(d)}))
 return [...roots.filter(r=>rows.some(x=>x.parent===r.slot)),...rows]
}
function fromScene(doc){
 validateScene(doc)
 const o=activeOption(doc)
 if(compatible(o))return fromG3(o.g3Harness.state.devices)
 return o.parts.map(p=>({name:p.name,slot:'studio:'+p.id,parent:p.parent?'studio:'+p.parent:'',type:p.parent?(p.group?sub:part):p.group?system:part,model:doc.assets.find(a=>a.id===p.assetId)?.name}))
}
function prepare(rows,selected,items,tree){
 const entries={},ids=new Map(),skipped=[],seen=new Set()
 function add(r){
  if(ids.has(r.slot))return ids.get(r.slot)
  if(seen.has(r.slot))throw Error()
  seen.add(r.slot)
  const parent=r.host||(r.parent?add(rows.find(x=>x.slot===r.parent)):'')
  const same=items.filter(x=>{const n=tree[x.id];return (n?.parent||'')===parent&&(norm(x.name)===norm(r.name)||r.slot.startsWith('device:')&&n?.plan?.slot===r.slot)})
  if(same.length>1||same.some(x=>tree[x.id]?.archived||tree[x.id]?.plan&&tree[x.id].plan.type!==r.type||tree[x.id]?.plan?.model&&r.model&&tree[x.id].plan.model!==r.model))throw Error()
  if(same.length){ids.set(r.slot,same[0].id);skipped.push(r.name);return same[0].id}
  if(!r.name.trim()||Object.values(entries).some(x=>x.parent===parent&&norm(x.plan.name)===norm(r.name)))throw Error()
  const id='plan-'+crypto.randomUUID()
  const {name,photo,model,desc,type,slot,team}=r
  entries[id]={parent,owner:'',assets:[],records:[],archived:false,plan:{name,photo,model,desc,type,slot,team}}
  ids.set(slot,id)
  return id
 }
 for(const r of rows)if(selected.includes(r.slot))add(r)
 return {entries,skipped}
}
export default function SystemsStart({items,tree,project,data,addPlan,dirty,empty,edit}){
 const [preview,show]=useState(null)
 const [mode,set]=useState(''),[rows,list]=useState([]),[selected,select]=useState([]),[models,options]=useState([]),[source,choose]=useState(''),[msg,say]=useState(''),[busy,spin]=useState(false),[parent,under]=useState(''),[name,type]=useState(''),[key,model]=useState('')
 const parents=items.filter(x=>!tree[x.id]?.archived&&tree[x.id]?.plan?.type!==part)
 function path(x,seen=[]){const p=items.find(y=>y.id===tree[x.id]?.parent);return p&&!seen.includes(p)?path(p,[...seen,p])+' / '+x.name:x.name}
 async function begin(m){
  show(null);set(m);say('');list([]);select([]);choose('');under('');type('');model('');options([])
  if(m==='g3'){const all=fromG3(start().devices);list(all);select(all.map(x=>x.slot))}
  if(m==='copy'){
   spin(true)
   try{
    const ids=data.projects.filter(p=>p.id!==project.id&&p.work_season===project.work_season).map(p=>p.id)
    const a=ids.length?await readBuildPages((i,j)=>supabase.from('robot_studio_scenes').select('id,name,revision,project:document->>projectId').in('document->>projectId',ids).order('id').range(i,j)):[]
    options(a);if(!a.length)say('אין תכנונים זמינים בפרויקטים אחרים בעונה הזו. אפשר להתחיל מתבנית G3.')
   }catch{say('לא ניתן לטעון את התכנונים. נסו שוב.')}finally{spin(false)}
  }
 }
 async function load(id){
  choose(id);list([]);select([]);say('');if(!id)return
  spin(true)
  try{
   const src=models.find(x=>x.id===id)
   const {data:r,error}=await supabase.from('robot_studio_scenes').select('id,document,revision').eq('id',id).eq('revision',src.revision).eq('document->>projectId',src.project).single()
   if(error||!r||r.document.projectId!==src.project)throw Error()
   const access=await supabase.rpc('studio_source_access',{p_document:r.document})
   if(access.error||access.data!==true)throw Error()
   const a=fromScene(r.document);list(a);if(!a.length)say('אין מכלולים בתכנון הזה.')
  }catch{say('התכנון השתנה או שאין הרשאה. בחרו מחדש.')}finally{spin(false)}
 }
 const manual=mode==='manual',label=name.trim()
 let result
 try{result=manual?prepare(label?[{slot:'custom',name:label,host:parent,type:parent?key==='sub'?sub:part:system,photo:key,model:names[key]}]:[],['custom'],items,tree):prepare(rows,selected,items,tree)}catch{}
 const count=result&&Object.keys(result.entries).length
 async function save(){
  if(!count||busy||dirty)return
  spin(true)
  try{if(!await addPlan(result.entries))throw Error()
   show(null);set('');say('נשמר בלוח המערכות · נוספו '+count+' פריטים. החיווט והתכנונים נשארו ללא שינוי.')
  }catch{say('השמירה לא אושרה. בדקו חיבור, גרסה והרשאות לפני ניסיון נוסף.')}finally{spin(false)}
 }
 function branch(r,depth=0){
  const children=rows.filter(x=>x.parent===r.slot)
  const all=[r.slot]
  for(const id of all)for(const x of rows)if(x.parent===id&&!all.includes(x.slot))all.push(x.slot)
  const parentsOfRow=new Set()
  for(let n=r;n?.parent&&!parentsOfRow.has(n.parent);n=rows.find(x=>x.slot===n.parent))parentsOfRow.add(n.parent)
  const checked=all.every(k=>selected.includes(k))
  return <div key={r.slot} style={{paddingInlineStart:depth?12:0}}><label className="pick">
   <input type="checkbox" checked={checked} ref={el=>{if(el)el.indeterminate=!checked&&all.some(k=>selected.includes(k))}} onChange={()=>select(checked?selected.filter(k=>!all.includes(k)&&!parentsOfRow.has(k)):[...new Set([...selected,...all])])}/>
   {photos[r.photo]&&<img alt="" src={photos[r.photo]}/>}<span>{r.name} {r.model!==r.name&&<bdi>{r.model}</bdi>}</span></label>
   {names[r.photo]&&<a target="_blank" rel="noopener noreferrer" href={"/workspace?year=2027&tab=parts&part="+encodeURIComponent(r.photo)+"&project="+encodeURIComponent(project?.id||project)}>מפרט וחיבורים ↗</a>}
   {!!children.length&&<details><summary>פירוט ובחירה · {children.length}</summary>{children.map(c=>branch(c,depth+1))}</details>}</div>
 }
 const reference=<><button onClick={()=>show(preview?null:{parts:[],g3Harness:{state:start()}})}>{preview?'סגירת ההדמיה':'הצגת רובוט G3 בתלת־ממד'}</button>
 {preview&&<><p>דוגמת G3 מלאה להמחשה בלבד · החיווט בדוגמה אינו משויך לפרויקט.</p><HarnessDesk option={preview} editable={false}/></>}</>
 return <div className="begin"><style>{'.begin{padding:16px;background:white;border-radius:16px;margin:12px auto;width:96%}.begin .choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:10px}.begin .choices button{display:grid;text-align:start;gap:6px;padding:15px;background:#f6f8fc;border:1px solid #d5dfeb}.begin small{font-weight:400}.begin img{width:64px;height:46px;object-fit:contain}.begin .pick{display:flex;align-items:center;gap:10px;min-height:50px}.begin .pick input{width:20px;height:20px;flex:none;margin:0}.begin fieldset{min-width:0;margin:0;border:0;padding:0}.begin summary{cursor:pointer;padding:8px;color:#97004c}.begin select,.begin input{max-width:100%;width:100%;margin:6px 0 12px}.begin .tools{flex-wrap:wrap}.begin h2{margin:0 0 10px}.begin{overflow-wrap:anywhere}'}</style>
 <fieldset disabled={busy}>
 {!mode&&empty&&<h2>איך תרצו להתחיל את מפת הרובוט?</h2>}
 {!mode&&!empty&&<>{edit&&<button onClick={()=>begin('menu')}>＋ הוספה למפת הרובוט</button>}{items.some(x=>tree[x.id]?.plan?.slot?.startsWith('device:'))&&reference}</>}
 {(!mode&&empty||mode==='menu')&&<div className="choices">{[['g3','תבנית הרובוט של G3','ארבעה מודולי MK4i, חשמל, בקרה ומצלמות','module'],['copy','מתכנון קיים','בחירת מכלולים מפרויקט אחר בעונה הזו','rio'],['manual','התחלה מאפס','בנו מערכת משלכם, גם בלי שרטוט','ll4']].map(([k,t,s,i])=><button key={k} onClick={()=>begin(k)}>{photos[i]&&<img alt="" src={photos[i]}/>}<strong>{t}</strong><small>{s}</small></button>)}</div>}
 {mode&&mode!=='menu'&&<>
 <h2>{manual?'הוספת פריט ללוח':mode==='g3'?'תבנית G3 · בחירת מכלולים':'בחירת מכלולים מתכנון קיים'}</h2>
 <p>יעד · {project.name} — מבנה בלבד. בלי העתקת חיווט, שרטוטים או משימות.</p>
 {mode==='g3'&&<>{reference}</>}
 {mode==='copy'&&<select aria-label="תכנון מקור" value={source} onChange={e=>load(e.target.value)}><option value="">בחרו תכנון מקור</option>{models.map(x=><option key={x.id} value={x.id}>{data.projects.find(p=>p.id===x.project)?.name} · {x.name} v{x.revision}</option>)}</select>}
 {manual?<><label>מיקום במפה<select value={parent} onChange={e=>{under(e.target.value);model('')}}><option value="">מערכת ראשית חדשה</option>{parents.map(x=><option key={x.id} value={x.id}>{path(x)}</option>)}</select></label>
 {parent&&<label>מה מוסיפים?<select value={key} onChange={e=>model(e.target.value)}><option value="">רכיב אחר</option><option value="sub">תת־מערכת</option>{Object.entries(names).map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></label>}
 <label>שם במפה<input maxLength={120} value={name} onChange={e=>type(e.target.value)} placeholder={parent?'למשל מנוע איסוף ימני':'למשל מערכת איסוף'}/></label></>:rows.length>0&&<>
 <button onClick={()=>select(selected.length?[]:rows.map(x=>x.slot))}>{selected.length?'ניקוי הבחירה':'בחירת הכול'}</button>
 {rows.filter(x=>!x.parent).map(x=>branch(x))}
 <small>מערכות האב ייכללו אוטומטית.</small></>}
 {!result?<p role="alert">יש התנגשות בשמות או פריט בארכיון. בדקו את המבנה לפני ההוספה.</p>:<p>{count||0} פריטים חדשים {result.skipped.length>0&&' · כבר קיימים ויישארו ללא שינוי — '+result.skipped.join(', ')}</p>}
 {dirty&&<p>שמרו את שינויי המבנה תחילה.</p>}
 {edit?<button className="primary" disabled={!count||dirty} onClick={save}>שמירה בלוח המערכות</button>:<p>צפייה בלבד · שמירה בידי עורך המערכות.</p>}
 </>}
 {mode&&<button onClick={()=>begin('')}>ביטול וחזרה ללוח</button>}
 </fieldset><div role="status">{busy?'טוען…':msg}</div></div>
}
