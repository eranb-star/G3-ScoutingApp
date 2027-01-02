import {Travel} from './Travel'
import React,{useState} from 'react'
import {path3D,copper} from '../src/wiring/workshop.mjs'
export function estimate(r,s){
 const spec=s.loads?.[r.uid]
 if(r.fixedJunction||!r.xyz||r.layer!=='power'||!spec)return null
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
 {r.fit&&<div>
 <b>מרווח לכיפוף אחרי התקע</b>
 <p>{r.fit.max==null?'אין מסלול':Number.isFinite(r.fit.max)?'רדיוס מרבי לפי אורכי המקטעים בלבד · '+Math.floor(r.fit.max*10)/10+' מ״מ':'מסלול ישר'} · {r.fit.bend?'נדרש '+r.fit.bend+' מ״מ':'חסר רדיוס יצרן'}</p>
 {r.formed&&<p>רדיוס קשת בתכנון · {r.formed.radius} מ״מ. יש לאמת עיגון ומרווח לאורך הצמה.</p>}
 {r.layer==='lan'&&<small>תקע ייחוס בלבד. בהיעדר נתון אישי נבדקים קוטר 6.5 מ״מ מול גופי התקעים ורדיוס 52 מ״מ בהתקנה קבועה. נדרש מפרט נפרד לתנועה.</small>}
 {r.fit.problems.map(msg=><p className="warning" key={msg}>{msg}</p>)}</div>}

 {r.ends.map((end,i)=><div className="socket" key={end.key}>
 <strong><bdi>{by[end.id].label}</bdi> · {end.source}</strong>
 <div><bdi>{r.pair[i]}</bdi></div>
 {r.fit?.registry[i]&&<Terminal info={r.fit.registry[i]}/>}
 {r.fit?.axes[i]&&<div>{by[end.id].key==='rsl'?'מרכזי קצות הלהבים ברובוט · דגם ייחוס am-3583.':'צירי הברגים ברובוט · לפי דגם WCP-0940.'} סדר הקואורדינטות אינו מסמן קוטביות.
 {r.fit.axes[i].map(p=><div key={p.join()} dir="ltr">XYZ {p.map(v=>v.toFixed(2)).join(' / ')} mm</div>)}{by[end.id].key!=='rsl'&&<small>יש לאמת את כיוון העיניות ומרווח הכלי.</small>}</div>}
 {r.fit?.ends[i]?<div>
 <bdi dir="ltr">{r.fit.ends[i].size.join(' × ')} mm</bdi>
 <small>{r.fit.ends[i].atExit?'מעטפת עד יציאת הצמה שנמדדה.':'מעטפת מלאה מנקודת הקצה המשוערת.'} בדקו כיוון, עומק הכנסה ומקום לשליפה.</small>
 </div>:r.fit?.axes[i]?null:<small>מידות התקע בקצה הזה אינן כלולות בבדיקה.</small>}
 {end.basis&&<small>{end.basis}</small>}
 <small dir="ltr">{end.world.join(' / ')} mm · XYZ</small>
 <button aria-pressed={target?.key===end.key} onClick={()=>aim(target?.key===end.key?null:end)}>{target?.key===end.key?'ביטול סימון':'סימון המחבר במודל'}</button>
 {end.local&&<details><summary>מידות ביחס למרכז הרכיב</summary>
 <form key={end.local.join()} onSubmit={e=>{
  e.preventDefault()
  const f=new FormData(e.currentTarget)
  commit({...s,ports:{...s.ports,[end.key]:{local:xyz.map(k=>Number(f.get(k))),source:'מדידה',ref:f.get('ref').trim()}}})
  aim(null)
 }}>
 <p>במ״מ בצירים המקומיים לפני סיבוב. הזינו את מרכז יציאת הצמה שנמדד.</p>
 <div className="coord" dir="ltr">{xyz.map((k,j)=><label key={k}>{k}<input name={k} type="number" step="any" required min={-end.size[j]/2-8} max={end.size[j]/2+8} defaultValue={end.local[j]}/></label>)}</div>
 <label>מקור המדידה<input name="ref" required pattern={".*\\S.*"} maxLength={100} defaultValue={s.ports?.[end.key]?.ref} placeholder="שרטוט ומספר גרסה או מדידה בסדנה"/></label>
 <button>שמירת מדידת מחבר</button></form></details>}</div>)}
 <h3>זיהוי מוליכים לבדיקה</h3>
 {r.pins.map((pin,i)=><div key={i} dir="ltr">{pin.join(' ↔ ')}</div>)}
 {r.xyz&&<>
 <h3>מסלול תלת־ממדי · {r.mm} מ״מ</h3>
 <p>אומדן ציר הצמה, ללא תוספות לקצוות ולתנועה.</p>
 {r.notes.filter(n=>!r.fit?.problems.includes(n)).map(note=><p key={note} className="warning">{note}</p>)}
 </>}
 {r.layer==='power'&&r.xyz&&!r.fixedJunction&&<Drop key={r.signature} {...{r,s,commit}}/>}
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
function Terminal({info}){
 const {kind,url,verify,lug,local}=info
 return <div style={{overflowWrap:'anywhere'}}>{url?<a href={url} target="_blank" rel="noreferrer">{kind} ↗</a>:kind}
 <small>{verify}</small>
 {local.length>0&&<details><summary>מרכזי פתחים משוערים ב־STL · ללא סדר קוטביות</summary>{local.map(p=><div dir="ltr" key={p.join()}>XYZ {p.join(' / ')} mm</div>)}</details>}
 {lug&&<div>עינית ייחוס לבדיקה בלבד · <a target="_blank" rel="noreferrer" href={'https://www.te.com/en/product-'+lug.sku+'.html'}>TE {lug.sku} ↗</a><br/>בורג <bdi>{lug.stud}</bdi> · קדח {lug.hole} מ״מ · אורך {lug.length} מ״מ</div>}</div>
}
export function report(rows,s,by){
 const table=[['מסמך','מקור','יעד','ערוץ','מחברים מוצעים','אותות','קצוות','הערות מקור','אומדן מ״מ','מדידה בתוקף','בדיקות פתוחות','נקודות XYZ במ״מ','תקעי ייחוס במ״מ','רדיוס יעד','רדיוס זמין לפי אורך בלבד','צירי ברגים או קצות להבים XYZ ללא סדר אותות','ממשק מקור','ממשק יעד','מיקום קצוות במודל','אימות קצוות נדרש','רדיוס קשת מתוכנן','גובה שיא כולל מעטפת הכבל במ״מ']]
 for(const r of rows)table.push(['טיוטה בלבד • אסור לחתוך או לחבר מתח',by[r.a].label,by[r.b].label,r.tag,r.pair.join(' ↔ '),r.pins.map(p=>p.join(' ↔ ')).join(' / '),r.ends.map(e=>e.source).join(' / '),r.ends.map(e=>s.ports?.[e.key]?.ref||'—').join(' / '),r.mm||'',r.xyz&&!r.stale?s.paths?.[r.uid]?.measured||'':'',r.reason||r.notes.join(' • '),r.xyz?.map(p=>p.join(' ')).join(' / ')||'',r.fit?.ends.map(p=>p?p.sku+' '+p.size.join('×'):'לא נבדק').join(' / '),r.fit?.bend||'',Number.isFinite(r.fit?.max)?r.fit.max.toFixed(2):'',r.fit?.axes.map(a=>a?.map(p=>p.map(v=>v.toFixed(2)).join(' ')).join(' / ')||'—').join(' ↔ '),...r.fit.registry.map(q=>q.kind+(q.lug?' · TE '+q.lug.sku+' ref':'')),r.ends.map(e=>e.world.join(' ')).join(' ↔ '),r.fit.registry.map(q=>q.verify).join(' / '),r.formed?.radius||'',r.xyz?Math.ceil(Math.max(...r.xyz.map(p=>p[2]))+r.radius):''])
 const quote=v=>'"'+String(v).replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"'
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob(['\uFEFF',table.map(line=>line.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
 link.download='G3-wiring-review.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
