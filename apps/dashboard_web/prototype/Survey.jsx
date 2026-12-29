import {Travel} from './Travel'
import React,{useState} from 'react'
import {path3D,copper} from '../src/wiring/workshop.mjs'
export function estimate(r,s){
 const spec=s.loads?.[r.uid]
 if(!r.xyz||r.layer!=='power'||!spec)return null
 const i=Number(spec?.amps)
 const resistance=spec?copper(Number(spec.awg),r.mm*(r.type==='power'?2:1),Number(spec.temp)):0
 return {volts:(resistance*i).toFixed(3),watts:(resistance*i*i).toFixed(2)}
}
function Drop({r,s,commit}){
 const spec=s.loads?.[r.uid]
 const [changed,reset]=useState(false)
 const value=!changed&&estimate(r,s)
 return <details><summary>אומדן נפילת מתח וחימום מוליכים</summary>
 <p>לנחושת בלבד לפי אורך המסלול המחושב. לא כולל מגעים, הסתעפויות או שינויי עומס. אין כאן חישוב טמפרטורת שיווי משקל או אישור מפסק.</p>
 <form onChange={()=>reset(true)} onSubmit={e=>{
 e.preventDefault()
 const values=Object.fromEntries(new FormData(e.currentTarget))
 commit({...s,loads:{...s.loads,[r.uid]:values}})
 reset(false)
 }}>
 <label>עובי מוליך ב־AWG<input name="awg" defaultValue={spec?.awg} type="number" min="0" max="30" required/></label>
 <label>זרם באמפר<input name="amps" defaultValue={spec?.amps} type="number" min="0" max="1000" step="any" required/></label>
 <label>טמפרטורת מוליך ב־°C<input name="temp" defaultValue={spec?.temp} type="number" min="-40" max="150" required/></label>
 <button>חישוב</button>
 {value&&<p role="status">{r.type==='power'?'הלוך וחזור':'מוליך אחד'} · {value.volts} V · {value.watts} W</p>}
 </form></details>
}
const xyz=['X','Y','Z']
export function Survey({wire:r,s,by,commit,aim,target}){
 const [error,fail]=useState('')
 const profile=s.paths?.[r.uid]||{}
 function save(e){
  e.preventDefault()
  const data=new FormData(e.currentTarget),raw=data.get('via').trim()
  const via=raw?path3D('0 0 0\n'+raw+'\n0 0 0')?.slice(1,-1):[]
  if(!via||via.some(p=>Math.abs(p[0])>350||Math.abs(p[1])>350||p[2]<0||p[2]>1000))return fail('נדרשות שלוש מידות בכל שורה. X ו־Y עד 350 מ״מ לכל צד, Z בין 0 ל־1000 מ״מ.')
  const diameter=Number(data.get('diameter')),bend=Number(data.get('bend'))
  const next={via,diameter,bend}
  fail('')
  commit({...s,paths:{...s.paths,[r.uid]:{...profile,...next}}})
 }
 return <div className="survey">
 <h3>קצות הכבל</h3>
 {r.ends.map((end,i)=><div className="socket" key={end.key}>
 <strong><bdi>{by[end.id].label}</bdi> · {end.source}</strong>
 <div><bdi>{r.pair[i]}</bdi></div>
 {end.basis&&<small>{end.basis}</small>}
 <small dir="ltr">{end.world.join(' / ')} mm · XYZ</small>
 <button aria-pressed={target?.key===end.key} onClick={()=>aim(target?.key===end.key?null:end)}>{target?.key===end.key?'ביטול סימון':'סימון המחבר במודל'}</button>
 <details><summary>מידות ביחס למרכז הרכיב</summary>
 <form key={end.local.join()} onSubmit={e=>{
  e.preventDefault()
  const f=new FormData(e.currentTarget)
  commit({...s,ports:{...s.ports,[end.key]:{local:xyz.map(k=>Number(f.get(k))),source:'מדידה',ref:f.get('ref').trim()}}})
  aim(null)
 }}>
 <p>במ״מ בצירים המקומיים לפני סיבוב. הזינו את מרכז יציאת הצמה שנמדד.</p>
 <div className="coord" dir="ltr">{xyz.map((k,j)=><label key={k}>{k}<input name={k} type="number" step="any" required min={-end.size[j]/2-8} max={end.size[j]/2+8} defaultValue={end.local[j]}/></label>)}</div>
 <label>מקור המדידה<input name="ref" required pattern={".*\\S.*"} maxLength={100} defaultValue={s.ports?.[end.key]?.ref} placeholder="שרטוט ומספר גרסה או מדידה בסדנה"/></label>
 <button>שמירת מדידת מחבר</button></form></details></div>)}
 <h3>זיהוי מוליכים לבדיקה</h3>
 {r.pins.map((pin,i)=><div key={i} dir="ltr">{pin.join(' ↔ ')}</div>)}
 {r.xyz&&<>
 <h3>מסלול תלת־ממדי · {r.mm} מ״מ</h3>
 <p>אומדן ציר הצמה, ללא תוספות לקצוות ולתנועה.</p>
 {r.notes.map(note=><p key={note} className="warning">{note}</p>)}
 </>}
 {r.layer==='power'&&r.xyz&&<Drop key={r.signature} {...{r,s,commit}}/>}
 <details><summary>קוטר, כיפוף ונקודות עיגון</summary>
 <form onSubmit={save}>
 <label>קוטר חיצוני במ״מ<input type="number" step="any" min="0.1" max="40" name="diameter" defaultValue={profile.diameter||''}/></label>
 <label>רדיוס כיפוף מינימלי במ״מ<input type="number" step="any" min="0.1" max="500" name="bend" defaultValue={profile.bend||''}/></label>
 <label>מעברים קבועים במקום הניתוב האוטומטי</label>
 <p>כל שורה היא X Y Z במ״מ ביחס לראשית הרובוט. הקצוות יזוזו עם הרכיבים. מחקו את השורות לחזרה לאוטומטי.</p>
 {r.xyz&&<button type="button" onClick={e=>{e.currentTarget.form.elements.via.value=r.xyz.slice(1,-1).map(p=>p.map(v=>+v.toFixed(2)).join(' ')).join('\n')}}>העתקת המסלול הנוכחי לעריכה</button>}
 <textarea aria-label="נקודות מעבר" dir="ltr" name="via" defaultValue={profile.via?.map(p=>p.join(' ')).join('\n')||''}/>
 {error&&<p role="alert">{error}</p>}
 <button>עדכון המסלול</button>
 </form></details>
 {r.xyz&&<>
 <Travel key={r.signature+JSON.stringify(s.devices)} {...{s,r,by,commit}}/>
 <details><summary>תיעוד מדידת הצמה בסדנה</summary>
 <form key={r.signature} onSubmit={e=>{
 e.preventDefault()
 const measured=Number(new FormData(e.currentTarget).get('measured'))
 commit({...s,paths:{...s.paths,[r.uid]:{...profile,signature:r.signature,measured}}})
 }}>
 <label>אורך שנמדד בפועל במ״מ<input type="number" name="measured" min="1" max="20000" step="any" required defaultValue={r.stale?'':profile.measured}/></label>
 <button>שמירת אורך שנמדד</button>
 </form></details>
 {profile.measured&&!r.stale&&<b>נמדדו {profile.measured} מ״מ · הפרש {Math.round(profile.measured-r.mm)} מ״מ</b>}
 </>}
 </div>
}
export function report(rows,s,by){
 const table=[['מסמך','מקור','יעד','ערוץ','מחברים מוצעים','אותות','קצוות','הערות מקור','אומדן מ״מ','מדידה בתוקף','בדיקות פתוחות','נקודות XYZ במ״מ']]
 for(const r of rows)table.push(['טיוטה בלבד • אסור לחתוך או לחבר מתח',by[r.a].label,by[r.b].label,r.tag,r.pair.join(' ↔ '),r.pins.map(p=>p.join(' ↔ ')).join(' / '),r.ends.map(e=>e.source).join(' / '),r.ends.map(e=>s.ports?.[e.key]?.ref||'—').join(' / '),r.mm||'',r.xyz&&!r.stale?s.paths?.[r.uid]?.measured||'':'',r.reason||r.notes.join(' • '),r.xyz?.map(p=>p.join(' ')).join(' / ')||''])
 const quote=v=>'"'+String(v).replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"'
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob(['\uFEFF',table.map(line=>line.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
 link.download='G3-wiring-review.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
