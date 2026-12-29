import React,{useMemo,useState,useEffect} from 'react'
import {assign,buildHarness,roles,suggest} from './assembly.mjs'
import Workshop from './Workshop.jsx'
import './studioWiring.css'

class WireGuard extends React.Component{
 state={failed:false}
 static getDerivedStateFromError(){return {failed:true}}
 render(){return this.state.failed?<p role="alert">לא ניתן להציג את המדידות בגרסה זו</p>:this.props.children}
}
function safe(d){
 return Array.isArray(d?.bindings)&&d.bindings.length<=500&&d.bindings.every(b=>typeof b?.id==='string'&&typeof b.role==='string'&&Object.hasOwn(roles,b.role)&&typeof b.identity==='string'&&['ch','dio','can'].every(k=>b[k]==null||Number.isInteger(b[k])))&&d.wires&&typeof d.wires==='object'&&d.conditions&&typeof d.conditions==='object'
}
function load(key){
 try{const d=JSON.parse(sessionStorage.getItem(key));if(Array.isArray(d?.bindings))return d}catch{}
 return {bindings:[],wires:{},conditions:{}}
}
export function useStudioWiring(scene,assets,scope,selected,pick,enabled,presets,shared){
 const key='g3.wiring.v1:'+JSON.stringify([...scope,scene?.projectId,scene?.activeOption])
 const [session,set]=useState(null)
 useEffect(()=>{
  if(shared?.initial&&scene)set({key,drawing:scope[1],draft:{bindings:[],wires:{},conditions:{}}})
 },[key,shared?.initial,!!scene])
 const active=enabled&&scene&&session?.key===key&&session?.drawing===scope[1]
 const option=scene?.options.find(o=>o.id===scene.activeOption)
 const readonly=shared&&!shared.write
 const draft=active?(shared?option.wiring||session.draft:session.draft):null
 const result=useMemo(()=>{
  if(!draft||!safe(draft))return
  try{return buildHarness(scene,assets,draft)}
  catch(e){return {problems:['החישוב נעצר · '+e.message],lines:[]}}
 },[draft,scene,assets])
 if(!enabled||!scene)return {}
 if(active&&!safe(draft))return {panel:<p role='alert'>טיוטת חיווט לא תקינה · בדקו את היסטוריית התכנון</p>}
 function update(patch){
  if(readonly)return
 const next={...draft,...patch}
 if(shared){shared.write(next);set({...session,error:''});return}
  let error=''
  try{sessionStorage.setItem(key,JSON.stringify(next))}catch{error='שמירת הלשונית נכשלה. השינויים זמניים.'}
  set({...session,draft:next,error})
 }
 const parts=scene.options.find(o=>o.id===scene.activeOption).parts
 const part=parts.find(p=>p.id===selected)
 const binding=draft?.bindings.find(x=>x.id===selected)
 const known={'kitbot-component-73':'pdh','manta-roborio':'rio','darwin-component-220':'rsl','g3-v1-pdh':'pdh','g3-v1-rio':'rio','g3-v1-vh':'radio','g3-v1-rsl':'rsl','g3-v1-vrm':'vrm'}
 const proposed=p=>{
  const key=scene.assets.find(a=>a.id===p.assetId)?.catalogueId
  return suggest[key]||(shared?.desk&&(known[key]||(/^belly pan$/i.test(p.name.trim())&&p.shape?.kind==='panel'?'deck':'')))
 }
 const hints=shared?.desk&&draft?parts.map(p=>[p,proposed(p)]).filter(([p,r])=>r&&!draft.bindings.some(b=>b.id===p.id||b.role===r)):[]
 const unique=hints.filter(([,r])=>hints.filter(([,v])=>v===r).length===1)
 const hint=part&&proposed(part)
 const moduleSelected=shared?.desk&&part?.assetId&&scene.assets.some(a=>a.id===part.assetId&&a.catalogueId==='g3-v1-module')
 const role=session?.target===selected&&active?session.role:binding?.role||hint||(!draft?.bindings.some(x=>x.role==='deck')&&part?.shape?.kind==='panel'?'deck':'')
 const device=result?.s?.devices.find(d=>d.partId===selected)||result?.s?.devices[0]
 const back=()=>!shared?.desk&&document.querySelector('.studio-stage')?.scrollIntoView({block:'center'})
 return {report:result,lines:result?.lines,panel:<section className="studio-wiring" dir="rtl">
 {!shared?.desk&&<button aria-expanded={!!active} onClick={()=>set(active?null:{key,drawing:scope[1],draft:shared?{bindings:[],wires:{},conditions:{}}:load(key)})}>{active?'סגירת תכנון החיווט':'תכנון חיווט בתלת־ממד'}</button>}
 {active&&<>
 {shared?.desk&&!readonly&&unique.length>0&&<div className="desk-match">
 <b>הצעת שיוך לפי המודל</b>
 {unique.map(([p,r])=><div key={p.id}>{p.name} ← {roles[r]}</div>)}
 <button onClick={()=>{try{update({bindings:unique.reduce((a,[p,r])=>assign(scene,a,p.id,r),draft.bindings)})}catch(e){set({...session,error:e.message})}}}>אישור השיוכים בטיוטה</button>
 </div>}
 {shared?.desk&&!readonly?<p>{!draft.bindings.some(b=>b.role==='deck')?'בחרו את פלטת האלקטרוניקה ושייכו אותה כלוח.':moduleSelected?'ל־MK4i שני מנועים. בחרו מנוע מהרשימה כדי לבדוק את הערוץ שלו.':'בחרו רכיב ברשימה או במודל. המסלולים מתעדכנים אחרי הזזה.'}</p>:readonly?<p>צפייה בלבד · כדי לשנות נדרשת הרשאת עריכה ונעילה פנויה.</p>:<p>בחרו בלוח במודל, שייכו אותו ללוח אלקטרוניקה ואז בחרו רכיב ותפקיד. אחרי שחרור הגרירה המסלולים מתעדכנים. {!shared?.desk&&<button onClick={back}>למודל</button>}</p>}
 {!shared?.desk&&<small>{shared?'החיווט נשמר עם גרסת התכנון ונגיש למורשים':'טיוטה בלשונית זו בלבד'} · לפי גרסת Onshape שנטענה בסטודיו. מישור החיווט הוא פני הלוח המקומיים. נקודות החיבור והערוצים הם הצעה לבדיקה.</small>}
 {!readonly&&part&&!moduleSelected&&<div><strong>{part.name}</strong> <select aria-label="תפקיד בחיווט" value={role} onChange={e=>set({...session,target:selected,role:e.target.value})}>
 <option value="">בחירת תפקיד</option>{Object.entries(roles).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>
 <button disabled={!role} onClick={()=>{try{update({bindings:assign(scene,draft.bindings,selected,role)})}catch(e){set({...session,error:e.message})}}}>{binding?'עדכון שיוך':'שיוך לחיווט'}</button></div>}
 {presets&&!draft.bindings.length&&<button onClick={()=>update({bindings:presets.reduce((list,[id,role])=>assign(scene,list,id,role),[])})}>שיוך כל רכיבי הדוגמה</button>}
 {session.error&&<p role="alert">{session.error}</p>}
 <div aria-live="polite">{(shared?.desk?result.problems.slice(0,1):result.problems).map((p,i)=><div key={i}>{p}</div>)}
 {result.report&&<b>{result.lines.length} מתוך {result.plan.length} מסלולים · אורך מישורי משוער {result.plan.reduce((n,r)=>n+(r.mm||0),0)} מ״מ · {result.report.rows.filter(r=>r.errors.length).length} לבדיקה</b>}</div>
 {shared?.desk&&result.problems.length>1&&<details><summary>כל ההערות ({result.problems.length})</summary>{result.problems.map((p,i)=><p key={i}>{p}</p>)}</details>}
 <details><summary>שיוכים וערוצים מוצעים ({draft.bindings.length})</summary>
 {draft.bindings.map(b=><div key={b.id}><button onClick={()=>{pick(b.id);back()}}>{parts.find(p=>p.id===b.id)?.name||'חסר'} · {roles[b.role]}</button>
 {['ch','can','dio'].filter(k=>b[k]!=null).map(k=><label key={k}>{k==='ch'?'PDH':k.toUpperCase()}<select disabled={readonly} value={b[k]} onChange={e=>update({bindings:draft.bindings.map(x=>x===b?{...x,[k]:+e.target.value}:x)})}>
 {Array.from({length:k==='ch'?20:k==='can'?40:10},(_,i)=>i+(k==='can'?1:0)).map(n=><option key={n} disabled={draft.bindings.some(x=>x!==b&&x[k]===n)}>{n}</option>)}</select></label>)}
 <button disabled={readonly} onClick={()=>update({bindings:draft.bindings.filter(x=>x!==b)})}>הסרת שיוך בלבד</button></div>)}</details>
 {!!device&&!!result.plan.length&&<details><summary>מקטעים, מדידות, עומסים ובדיקות</summary>
 <WireGuard key={key}><fieldset disabled={readonly} style={{border:0,padding:0,minWidth:0}}><Workshop key={key} sizes={{}} s={result.s} plan={result.plan} d={device} commit={next=>update({wires:next.wires,conditions:next.conditions})} missing={[]} pick={id=>pick(result.s.devices.find(x=>x.id===id)?.partId)} go={back}/></fieldset></WireGuard></details>}
 </>}
 </section>}
}
