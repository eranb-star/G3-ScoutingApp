import React,{useState} from 'react'
import {analyze,refs} from './workshop.mjs'
import {sizes} from './model'
import {kinds,colors} from './routes.mjs'

const fmt=x=>x==null?'—':x.toFixed(3)
function csv(rows){
 const cells=[['DRAFT 2026','from','to','from port','to port','type','Cu AWG','protection','A rating','measured mm','reserve mm','conductors or cables','I A','drop V','W','V load','connector notes','open checks']]
 for(const r of rows)cells.push([r.key,r.a.label,r.b.label,...r.pair,r.type,r.awg,r.guard,r.amps,r.data.mm,r.data.slack,r.count,r.data.current,fmt(r.drop),fmt(r.watts),fmt(r.voltage),r.data.ends,r.errors.join(' · ')])
 const body=cells.map(row=>row.map(x=>'"'+String(x??'').replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff',body],{type:'text/csv;charset=utf-8'}))
 a.download='G3-wiring-DRAFT.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
export default function Workshop({s,plan,d,commit,missing,pick,go}){
 const {rows,total,common,warnings}=analyze(s,plan,sizes)
 const [scope,set]=useState('all')
 const env=s.conditions||{}
 const list=rows.filter(r=>scope==='all'||scope==='mine'&&(r.a===d||r.b===d)||scope==='open'&&r.errors.length||scope===r.type)
 const field=(obj,key,title,save)=><label>{title}<input type="number" min="0" step="any" value={obj[key]??''} onChange={e=>save({[key]:e.target.value})}/></label>
 const conditions=values=>commit({...s,conditions:{...env,...values}},'תרחיש העומס עודכן')
 return <section className="bench"><h2>תיק חיווט · {rows.length} מקטעים</h2>
 <p className="warning">טיוטת מדידה בלבד · חוקי 2026. אין אישור לחיתוך או לחיבור מתח. נדרש אימות מהנדס מול הציוד וחוקי העונה.</p>
 <p>התחילו מהמצבר. פתחו שורה, זהו את שני הקצוות ומדדו עם חוט דמה כשהמצבר מנותק. הנתונים נשמרים בדפדפן זה.</p>
 <details><summary>מה עוד חסר · {missing.length} רכיבים · {rows.filter(r=>r.errors.length).length} מקטעים</summary>
 {missing.map(a=><button key={a.id} onClick={()=>{pick(a.id);go(1)}}>{a.label} ←</button>)}
 {warnings.map(w=><p key={w}>{w}</p>)}
 <p>יש לאמת את דגם מפסק ה־120A, הדקי המצבר, התאמת שני חצאי SB50 והמגעים לגידים, נגישות לניתוק, בידוד, הקלת משיכה ורדיוסי כיפוף בכל מהלך. בדקו רציפות, היעדר קצר וקוטביות בניתוק מתח לפי נוהל המנטור.</p>
 <p>CAN · סדר מוצע מהרובוריו עד PDH. בדקו שרשרת פיזית, סיומות בשני הקצוות והגדרת הסיומת ב־PDH. ערוצי ההזנה כאן מוגבלים ל־0–19. הרדיו והבקר מקבלים ערוצים נפרדים. ודאו ש־PoE כבוי בשתי יציאות המצלמות.</p>
 {Object.entries(refs).map(([k,url])=><a key={k} href={url} target="_blank" rel="noreferrer">{k} ↗ </a>)}</details>
 <details><summary>תרחיש עומס · {total==null?'חסרים זרמים':total.toFixed(1)+' A'}</summary>
 <div className="measure">{field(env,'volts','מתח בהדקי המצבר בעומס (V)',conditions)}{field(env,'temp','טמפרטורת הנחושת (°C, מעל 0 ועד 120)',conditions)}{field(env,'contact','התנגדות נוספת בקו הראשי (mΩ)',conditions)}</div>
 <p>נפילה בקו הראשי · {fmt(common)} V</p>
 <p>מלאו בכל ענף זרם כניסה מה־PDH באותו רגע. חישוב DC לפי נחושת נומינלית, הלוך וחזור, כולל הרזרבה. לא כולל התנגדות מגעי הענפים, זרמי מעבר, שינוי עומס עם מתח, חימום בצמה או עקומת ניתוק. הסכום חלקי אם חסר צרכן.</p>
 {warnings.map(w=><p className="warning" key={w}>{w}</p>)}</details>
 <div className="bar"><select aria-label="סינון מקטעים" value={scope} onChange={e=>set(e.target.value)}>
 {Object.entries({all:'כל המקטעים',mine:d.label,open:'מחכים לבדיקה',...kinds}).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
 <button onClick={()=>window.print()}>הדפסת דף מדידה</button><button onClick={()=>csv(rows)}>ייצוא טיוטה ל־CSV</button></div>
 <div className="survey-print">
 <h2>G3 · מדידה בלבד · ללא אישור חיתוך או הפעלה</h2>
 <p>תצורת תרגול · נתוני ייחוס 2026 · {rows.length} מקטעים · תאריך __________ בודק __________</p>
 <p>לפני מדידה יש לנתק את המצבר. מדדו לאורך העיגונים, עם כניסה למחברים ובכל טווח התנועה. רשמו רזרבה בנפרד. זהו פיזית מחברים, מגעים והגנות. כל הערכים מוצעים לבדיקה.</p>
 <p>רכיבים שדורשים טיפול · {missing.map(v=>v.label).join(' / ')||'אין התרעות רכיבים בתרגיל'}</p>
 {rows.map((r,i)=><section key={r.key}><strong>{i+1} · {kinds[r.type]} · <bdi>{r.key}</bdi></strong>
 <div>מקור · {r.a.label} · <bdi>{r.pair[0]}</bdi></div>
 <div>יעד · {r.b.label} · <bdi>{r.pair[1]}</bdi></div>
 <div>{r.awg&&<bdi>{r.count} × {r.awg} AWG · </bdi>} <bdi>{r.guard}</bdi> {r.amps&&<bdi>{r.amps} A</bdi>} · {r.reason||'בדיקת מסלול פיזית נדרשת'}</div>
 <p>מחברים {r.data.ends||'___________________'} · אורך {r.data.mm||'______'} מ״מ · רזרבה {r.data.slack||'______'} מ״מ · חתימה __________</p></section>)}
 </div>
 {!list.length&&<p>אין מקטע מתאים במסנן הזה. בדקו הקצאות בחיווט.</p>}
 {list.map(r=>{
 const save=changes=>{
 const data={...r.data,sig:r.sig,...changes}
 if(!('electrical'in changes||'mechanical'in changes)){data.electrical=false;data.mechanical=false}
 commit({...s,wires:{...s.wires,[r.key]:data}},'טיוטת המקטע עודכנה')
 }
 return <details key={r.key} style={{borderInlineStart:'5px solid '+colors[r.type]}}>
 <summary>{r.a.label} ← {r.b.label} · {kinds[r.type]}<small>{r.errors.length?'לבדיקה · '+r.errors.length:'נרשם לבדיקה הנדסית'} · {r.mm?r.mm+' מ״מ על הלוח':r.reason}</small></summary>
 <p>מקור · <bdi>{r.a.id}</bdi> · <bdi>{r.pair[0]}</bdi></p>
 <p>יעד · <bdi>{r.b.id}</bdi> · <bdi>{r.pair[1]}</bdi></p>
 <p dir="ltr">{r.awg&&<bdi>{r.count} × {r.awg} AWG · </bdi>} <bdi>{r.guard}</bdi>  {r.amps&&<bdi> · {r.amps} A</bdi>}</p>
 {r.stale&&<p className="warning">רישום קודם אינו תקף · {s.wires[r.key].mm} מ״מ · {s.wires[r.key].ends}</p>}
 <label>דגם מחבר וסימון פיזי בשני הקצוות<input value={r.data.ends||''} onChange={e=>save({ends:e.target.value})}/></label>
 <div className="measure">{field(r.data,'mm','ממחבר למחבר (מ״מ)',save)}{field(r.data,'slack','רזרבה נוספת (מ״מ)',save)}
 {r.amps&&field(r.data,'current','זרם כניסה (A)',save)}{r.amps&&field(r.data,'minV','סף מתח לתכנון (V)',save)}</div>
 {r.awg&&<p dir="ltr">ΔV {fmt(r.drop)} V · {fmt(r.watts)} W {r.amps&&' · Load '+fmt(r.voltage)+' V'}</p>}
 <details><summary>תוואי מדוד בתלת־ממד · אופציונלי</summary>
 <p>מרכזי רכיבים לצורך התמצאות בלבד · <bdi>{[r.a.x,r.a.y,r.a.z].join(' ')} → {[r.b.x,r.b.y,r.b.z].join(' ')}</bdi>. הזינו נקודת מחבר, עיגונים ומחבר יעד. כל שורה X Y Z במ״מ ביחס לראשית המודל, כמו בלוח. התוואי מחליף את ההצעה בתלת־ממד בלבד. בדקו התנגשויות ידנית.</p>
 {r.data.xyz?.trim()&&<small>{r.xyz?'התוואי עבר בדיקת מעטפות בסיסית':'התוואי נפסל · מוצג אומדן הלוח'}</small>}
 <textarea dir="ltr" value={r.data.xyz||''} onChange={e=>save({xyz:e.target.value})}/>
 <button onClick={()=>{pick(r.b.id);go(0)}}>מעבר למודל · הפעילו כבלים</button></details>
 {['mechanical','electrical'].map(k=><label key={k}><input type="checkbox" checked={!!r.data[k]} onChange={e=>save({[k]:e.target.checked})}/>{k==='mechanical'?'נבדקו עיגון, כיפוף וטווח תנועה':'נבדקו הקצוות, הגידים וההגנה'}</label>)}
 {r.errors.map(w=><small key={w}>{w}</small>)}
 </details>})}</section>
}
