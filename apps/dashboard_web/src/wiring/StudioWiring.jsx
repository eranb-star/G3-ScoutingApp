import React,{useMemo,useState} from 'react'
import {assign,buildHarness,roles,suggest} from './assembly.mjs'
import Workshop from './Workshop.jsx'
import './studioWiring.css'

function load(key){
 try{const d=JSON.parse(sessionStorage.getItem(key));if(Array.isArray(d?.bindings))return d}catch{}
 return {bindings:[],wires:{},conditions:{}}
}
export function useStudioWiring(scene,assets,scope,selected,pick,enabled,presets){
 const key='g3.wiring.v1:'+JSON.stringify([...scope,scene?.projectId,scene?.activeOption])
 const [session,set]=useState(null)
 const active=enabled&&scene&&session?.key===key&&session?.drawing===scope[1]
 const draft=active?session.draft:null
 const result=useMemo(()=>{
  if(!draft)return
  try{return buildHarness(scene,assets,draft)}
  catch(e){return {problems:['החישוב נעצר · '+e.message],lines:[]}}
 },[draft,scene,assets])
 if(!enabled||!scene)return {}
 function update(patch){
  const next={...draft,...patch}
  let error=''
  try{sessionStorage.setItem(key,JSON.stringify(next))}catch{error='שמירת הלשונית נכשלה. השינויים זמניים.'}
  set({...session,draft:next,error})
 }
 const parts=scene.options.find(o=>o.id===scene.activeOption).parts
 const part=parts.find(p=>p.id===selected)
 const binding=draft?.bindings.find(x=>x.id===selected)
 const hint=suggest[scene.assets.find(a=>a.id===part?.assetId)?.catalogueId]
 const role=session?.target===selected&&active?session.role:binding?.role||hint||(!draft?.bindings.some(x=>x.role==='deck')&&part?.shape?.kind==='panel'?'deck':'')
 const device=result?.s?.devices.find(d=>d.partId===selected)||result?.s?.devices[0]
 const back=()=>document.querySelector('.studio-stage')?.scrollIntoView({block:'center'})
 return {lines:result?.lines,panel:<section className="studio-wiring" dir="rtl">
 <button aria-expanded={!!active} onClick={()=>set(active?null:{key,drawing:scope[1],draft:load(key)})}>{active?'סגירת תכנון החיווט':'תכנון חיווט בתלת־ממד'}</button>
 {active&&<>
 <p>בחרו בלוח במודל, שייכו אותו ללוח אלקטרוניקה ואז בחרו רכיב ותפקיד. אחרי שחרור הגרירה המסלולים מתעדכנים. <button onClick={back}>למודל</button></p>
 <small>טיוטה בלשונית זו בלבד · לפי גרסת Onshape שנטענה בסטודיו. מישור החיווט הוא פני הלוח המקומיים. נקודות החיבור והערוצים הם הצעה לבדיקה.</small>
 {part&&<div><strong>{part.name}</strong> <select aria-label="תפקיד בחיווט" value={role} onChange={e=>set({...session,target:selected,role:e.target.value})}>
 <option value="">בחירת תפקיד</option>{Object.entries(roles).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>
 <button disabled={!role} onClick={()=>{try{update({bindings:assign(scene,draft.bindings,selected,role)})}catch(e){set({...session,error:e.message})}}}>{binding?'עדכון שיוך':'שיוך לחיווט'}</button></div>}
 {presets&&!draft.bindings.length&&<button onClick={()=>update({bindings:presets.reduce((list,[id,role])=>assign(scene,list,id,role),[])})}>שיוך כל רכיבי הדוגמה</button>}
 {session.error&&<p role="alert">{session.error}</p>}
 <div aria-live="polite">{result.problems.map((p,i)=><div key={i}>{p}</div>)}
 {result.report&&<b>{result.lines.length} מתוך {result.plan.length} מסלולים · אורך מישורי משוער {result.plan.reduce((n,r)=>n+(r.mm||0),0)} מ״מ · {result.report.rows.filter(r=>r.errors.length).length} לבדיקה</b>}</div>
 <details><summary>שיוכים וערוצים מוצעים ({draft.bindings.length})</summary>
 {draft.bindings.map(b=><div key={b.id}><button onClick={()=>{pick(b.id);back()}}>{parts.find(p=>p.id===b.id)?.name||'חסר'} · {roles[b.role]}</button>
 {['ch','can','dio'].filter(k=>b[k]!=null).map(k=><label key={k}>{k==='ch'?'PDH':k.toUpperCase()}<select value={b[k]} onChange={e=>update({bindings:draft.bindings.map(x=>x===b?{...x,[k]:+e.target.value}:x)})}>
 {Array.from({length:k==='ch'?20:k==='can'?40:10},(_,i)=>i+(k==='can'?1:0)).map(n=><option key={n} disabled={draft.bindings.some(x=>x!==b&&x[k]===n)}>{n}</option>)}</select></label>)}
 <button onClick={()=>update({bindings:draft.bindings.filter(x=>x!==b)})}>הסרת שיוך בלבד</button></div>)}</details>
 {!!device&&!!result.plan.length&&<details><summary>מקטעים, מדידות, עומסים ובדיקות</summary>
 <Workshop key={key} sizes={{}} s={result.s} plan={result.plan} d={device} commit={next=>update({wires:next.wires,conditions:next.conditions})} missing={[]} pick={id=>pick(result.s.devices.find(x=>x.id===id)?.partId)} go={back}/></details>}
 </>}
 </section>}
}
