import React,{useState} from 'react'
import {analyze,refs} from './workshop.mjs'

import {kinds,colors} from './routes.mjs'

const fmt=x=>x==null?'—':x.toFixed(3)
function Travel({motion,mode}){
 const [step,seek]=useState(0)
 const {frames,first,tight,body,taut}=motion
 const f=frames[Math.min(frames.length-1,step)]
 const [view,change]=useState('')
 const projection=view||(mode==='turnX'?'YZ':mode==='turnY'?'XZ':'XY')
 const [x,y]=projection.split('').map(n=>'XYZ'.indexOf(n))
 const points=p=>p.map(q=>q[x]+','+(-q[y])).join(' ')
 const danger=[first,tight,body?.t,taut].filter(t=>t!=null&&t<=f.t).length>0
 const box=f.box,center=f.centerAt
 const ext=frames.flatMap(k=>[...k.p,k.centerAt.map((v,i)=>v+k.box[i]),k.centerAt.map((v,i)=>v-k.box[i])])
 const ax=ext.map(q=>q[x]),ay=ext.map(q=>-q[y])
 const bounds=[Math.min(...ax)-60,Math.min(...ay)-60,Math.max(...ax)-Math.min(...ax)+120,Math.max(...ay)-Math.min(...ay)+120]
 return <div><select aria-label="מבט על הצמה" value={projection} onChange={e=>change(e.target.value)}><option value="XY">מבט על · XY</option><option value="XZ">מבט צד · XZ</option><option value="YZ">מבט צד · YZ</option></select><svg viewBox={bounds.join(' ')} width="100%" height="205" style={{background:'#122135',borderRadius:12}}>
 {frames.filter((_,i)=>i%8===0).map(k=><polyline key={k.t} points={points(k.p)} stroke="#738597" strokeWidth="1" fill="none"/>)}
 <rect x={center[x]-box[x]} y={-center[y]-box[y]} width={2*box[x]} height={2*box[y]} fill="#40566a" stroke="#94adc6"/>
 <polyline points={points(f.p)} stroke={danger?'#ff7759':'#6ee3eb'} strokeWidth="4" fill="none"/>
 {f.p.map((p,i)=><circle key={i} cx={p[x]} cy={-p[y]} r="4" fill="white"/>)}
 </svg><label>תצוגת מהלך · {'XYZ'[x]}{'XYZ'[y]} · {Math.round(f.t*100)}% · {Math.ceil(f.mm)} מ״מ
 <input dir="ltr" type="range" value={Math.min(frames.length-1,step)} min={0} max={frames.length-1} onChange={e=>seek(+e.target.value)}/></label>
 {danger&&<small>זוהתה אזהרה עד לנקודה זו</small>}</div>
}
function csv(rows){
 const cells=[['DRAFT 2026','from','to','from port','to port','type','Cu AWG','protection','A rating','length mm (see estimate status)','reserve mm','conductors or cables','I A','drop V','W','V load','connector notes','actual protection','actual A','actual AWG','peak A','peak V','rise K','pulse check','motion max mm','branch contacts mOhm','bundle','peak temperature C','terminal map (source to destination)','open checks']]
 for(const r of rows)cells.push([r.key,r.a.label,r.b.label,...r.pair,r.type,r.awg,r.guard,r.amps,r.data.mm,r.data.slack,r.count,r.data.current,fmt(r.drop),fmt(r.watts),fmt(r.voltage),r.data.ends,r.data.protection,r.data.rating,r.data.gauge,r.pulse?.i,fmt(r.peakLoad),fmt(r.pulse?.rise),r.pulse?.trip,r.motion?.max,r.data.contacts,r.data.bundle,fmt(r.thermal),r.pins.map(([l,h],i)=>l+' ['+(r.data.pins?.[i]?.[0]||'?')+'] → '+h+' ['+(r.data.pins?.[i]?.[1]||'?')+']').join(' | '),r.errors.join(' · ')])
 const body=cells.map(row=>row.map(x=>'"'+String(x??'').replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff',body],{type:'text/csv;charset=utf-8'}))
 a.download='G3-wiring-DRAFT.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
export default function Workshop({sizes,s,plan,d,commit,missing,pick,go}){
 const {rows,total,common,warnings,peak,peakDrop,groups}=analyze(s,plan,sizes)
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
 <p>פרופיל SB50 אדום בלבד · אין להסיק התאמת בית ורוד לפי צבע. יש לבדוק גרסת WAGO ומק״ט מחבר, מידת מגע וסוג גיד בקרימפר המתאים. החישוב מניח את חתך הייחוס ומושהה אם מוזן חתך שונה.</p>
 <p>יש לאמת את דגם מפסק ה־120A, הדקי המצבר, התאמת שני חצאי SB50 והמגעים לגידים, נגישות לניתוק, בידוד, הקלת משיכה ורדיוסי כיפוף בכל מהלך. בדקו רציפות, היעדר קצר וקוטביות בניתוק מתח לפי נוהל המנטור.</p>
 <p>CAN · סדר מוצע מהרובוריו עד PDH. בדקו שרשרת פיזית, סיומות בשני הקצוות והגדרת הסיומת ב־PDH. ערוצי ההזנה כאן מוגבלים ל־0–19. הרדיו והבקר מקבלים ערוצים נפרדים. ודאו ש־PoE כבוי בשתי יציאות המצלמות.</p>
 {Object.entries(refs).map(([k,url])=><a key={k} href={url} target="_blank" rel="noreferrer">{k} ↗ </a>)}</details>
 <details><summary>תרחיש עומס · {total==null?'חסרים זרמים':total.toFixed(1)+' A'}</summary>
 <div className="measure">{field(env,'volts','מתח בהדקי המצבר בעומס (V)',conditions)}{field(env,'temp','טמפרטורת הנחושת (°C, מעל 0 ועד 120)',conditions)}{field(env,'peakV','מתח מצבר בשיא (V)',conditions)}{field(env,'seconds','משך שיא משותף (שניות)',conditions)}{field(env,'contact','התנגדות נוספת בקו הראשי (mΩ)',conditions)}</div>
 <p>שיא בו־זמני · {peak??'—'} A · נפילה בקו הראשי {fmt(peakDrop)} V</p>
 <div className="measure">{field(env,'repeats','מספר מחזורים (1–500)',conditions)}{field(env,'between','זמן בזרם עבודה בכל מחזור (שניות)',conditions)}</div>
 <p>כל מחזור כולל שיא ואחריו זרם עבודה. שייכו מקטעים לצמה בשם משותף. האומדן ללא קירור משווה גיד עצמאי לצמה בטמפרטורה אחידה למטר. לא נכללים חימום מגעים, אוורור וחום חיצוני.</p>
 {groups.map(g=><p key={g.name}><bdi>{g.name}</bdi> · {g.missing?'חסרים נתונים':g.count+' מקטעים · '+fmt(g.watts)+' W/m בשיא · אומדן מחמיר בין שני התרחישים '+(g.worst>150?'מחוץ לטווח':fmt(g.worst)+'°C')}</p>)}
 <p>הזינו בכל ענף זרם באותו חלון זמן. חלון הניתוק נבחן לשיא יחיד בלבד. CB185‑120 משתמש בקריאה מקורבת של תחום סדרה 180 ממסמך BIF 2065. אין תחזית לחימום מוקדם או לניתוק חוזר.</p>
 <p>נפילה בקו הראשי · {fmt(common)} V</p>
 <p>מלאו בכל ענף זרם כניסה מה־PDH באותו רגע. חישוב DC לפי נחושת נומינלית, הלוך וחזור, כולל הרזרבה. ללא הזנת התנגדות מגעים האומדן אינו כולל אותם, זרמי מעבר, שינוי עומס עם מתח, חימום בצמה או עקומת ניתוק. הסכום חלקי אם חסר צרכן.</p>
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
 {r.pins.map(([l,h],i)=><div dir="ltr" key={i}>{l} [{r.data.pins?.[i]?.[0]||'________'}] → {h} [{r.data.pins?.[i]?.[1]||'________'}]</div>)}
 <p>מחברים {r.data.ends||'___________________'} · {r.data.estimated?'אומדן בלבד':'אורך'} {r.data.mm||'______'} מ״מ · רזרבה {r.data.slack||'______'} מ״מ · חתימה __________</p></section>)}
 </div>
 {!list.length&&<p>אין מקטע מתאים במסנן הזה. בדקו הקצאות בחיווט.</p>}
 {list.map(r=>{
 const save=changes=>{
 const data={...r.data,sig:r.sig,...changes}
 if('mm'in changes){data.estimated=false;delete data.prior}
 if('pins'in changes||'ends'in changes)data.pinReview=false
 if(!('electrical'in changes||'mechanical'in changes)){data.electrical=false;data.mechanical=false}
 commit({...s,wires:{...s.wires,[r.key]:data}},'טיוטת המקטע עודכנה')
 }
 return <details key={r.key} style={{borderInlineStart:'5px solid '+colors[r.type]}}>
 <summary>{r.a.label} ← {r.b.label} · {kinds[r.type]}<small>{r.errors.length?'לבדיקה · '+r.errors.length:'נרשם לבדיקה הנדסית'} · {r.mm?r.mm+' מ״מ על הלוח':r.reason}</small></summary>
 <p>מקור · <bdi>{r.a.id}</bdi> · <bdi>{r.pair[0]}</bdi></p>
 <p>יעד · <bdi>{r.b.id}</bdi> · <bdi>{r.pair[1]}</bdi></p>
 <p dir="ltr">{r.awg&&<bdi>{r.count} × {r.awg} AWG · </bdi>} <bdi>{r.guard}</bdi>  {r.amps&&<bdi> · {r.amps} A</bdi>}</p>
 {r.data.estimated&&<p className="warning">אומדן לתכנון {r.data.prior?' · אורך קודם '+r.data.prior+' מ״מ':''} · יש למדוד לפני שימוש</p>}
 {r.stale&&!r.data.estimated&&<p className="warning">רישום קודם אינו תקף · {s.wires[r.key].mm} מ״מ · {s.wires[r.key].ends}</p>}
 <details><summary>מיפוי הדקים · {r.pins.length} חיבורים</summary>
 <p>הסדר מציג אותות בלבד. רשמו את הסימון המדויק ממבט אל פני המגע, כולל זיהוי הבית. סימן שאלה מחייב בדיקת מפרט.</p>
 {r.b.key==='rsl'&&<p>גשר La/Lb ב־R709 מתייחס לדגם 855PB-B12ME522. יש לאמת את מחבר AndyMark בנפרד.</p>}
 {r.pins.map((pair,i)=><div className="measure" key={i}>{pair.map((pin,j)=><label key={j}>{j?'יעד':'מקור'} · <bdi>{pin}</bdi>
 <input dir="ltr" maxLength={60} value={r.data.pins?.[i]?.[j]||''} onChange={e=>{const pins=r.pins.map((_,k)=>[...r.data.pins?.[k]||['','']]);pins[i][j]=e.target.value;save({pins})}}/></label>)}</div>)}
 <label><input type="checkbox" disabled={r.pins.some((_,i)=>[0,1].some(j=>!r.data.pins?.[i]?.[j]?.trim()))} checked={!!r.data.pinReview} onChange={e=>save({pinReview:e.target.checked})}/>בדקתי כיוון וסימונים מול התיעוד והחומרה</label></details>
 {r.awg&&<label>שם הצמה המשותפת<input maxLength={40} placeholder="למשל מסילה ימנית" value={r.data.bundle||''} onChange={e=>save({bundle:e.target.value})}/></label>}
 <label>דגם מחבר וסימון פיזי בשני הקצוות<input value={r.data.ends||''} onChange={e=>save({ends:e.target.value})}/></label>
 {r.awg&&<><label>הגנה מותקנת · לפי סימון פיזי<select value={r.data.protection||''} onChange={e=>save({protection:e.target.value})}><option value="">טרם אומתה</option><option value="rev">REV ATO 1860 / 1863</option><option value="glow">Littelfuse ATO Smart Glow</option><option value="main">Eaton CB185-120</option><option value="other">דגם אחר · נדרשת התאמה</option></select></label>
 <div className="measure">{field(r.data,'rating','דירוג שהותקן (A)',save)}{field(r.data,'gauge','מוליך ראשי או ענף (AWG)',save)}</div></>}
 <div className="measure">{field(r.data,'mm','ממחבר למחבר (מ״מ)',save)}{field(r.data,'slack','רזרבה נוספת (מ״מ)',save)}
 {r.awg&&field(r.data,'insulation','טמפרטורה מרבית מותרת (°C)',save)}{r.amps&&field(r.data,'contacts','מגעי ענף בלבד (mΩ)',save)}{r.amps&&field(r.data,'peak','זרם בשיא (A)',save)}{r.amps&&field(r.data,'current','זרם כניסה (A)',save)}{r.amps&&field(r.data,'minV','סף מתח לתכנון (V)',save)}</div>
 {r.pulse&&<p>שיא · {fmt(100*r.pulse.ratio)}% · {fmt(r.pulse.energy)} J בהתנגדות התחלתית · עליית טמפרטורה משוערת {r.pulse.rise<150?fmt(r.pulse.rise)+'°C':'מחוץ לטווח החישוב'} · מתח לצרכן {fmt(r.peakLoad)} V<br/>{({rev:'REV ATO',glow:'Littelfuse ATO Smart Glow',main:'120A'})[r.pulse.family]} · {r.pulse.trip}</p>}
 {r.awg&&<p dir="ltr">ΔV {fmt(r.drop)} V · {fmt(r.watts)} W {r.amps&&' · Load '+fmt(r.voltage)+' V'}</p>}
 <details><summary>תוואי מדוד בתלת־ממד · אופציונלי</summary>
 <p>מרכזי רכיבים לצורך התמצאות בלבד · <bdi>{[r.a.x,r.a.y,r.a.z].join(' ')} → {[r.b.x,r.b.y,r.b.z].join(' ')}</bdi>. הזינו נקודת מחבר, עיגונים ומחבר יעד. כל שורה X Y Z במ״מ ביחס לראשית המודל, כמו בלוח. התוואי מחליף את ההצעה בתלת־ממד בלבד. בדקו התנגשויות ידנית.</p>
 {r.motion&&<small>מדידה זו תלויה בטווח התנועה שהוזן</small>}
 {r.data.xyz?.trim()&&<small>{r.xyz?'התוואי עבר בדיקת מעטפות בסיסית':'התוואי נפסל · מוצג אומדן הלוח'}</small>}
 <textarea dir="ltr" value={r.data.xyz||''} onChange={e=>save({xyz:e.target.value})}/>
 <button onClick={()=>{pick(r.b.id);go(0)}}>מעבר למודל · הפעילו כבלים</button></details>
 <details><summary>בדיקת תנועת הצמה</summary>
 <p>הזינו תוואי XYZ במצב ההתחלתי. המקור נשאר קבוע. מהנקודה הנבחרת ועד היעד כל העיגונים נעים יחד. הבדיקה דוגמת אורך, מעטפות רכיבים ורדיוסי כיפוף. המלבן מייצג את מעטפת היעד בלבד. נדרשת בדיקה של גוף המנגנון המלא, פיתול ורפיון.</p>
 <select aria-label="תנועת צמה" value={r.data.mode||''} onChange={e=>save({mode:e.target.value})}><option value="">ללא בדיקת תנועה</option><option value="slide">הזזה בקו ישר</option><option value="turn">סיבוב סביב ציר Z</option><option value="turnX">סיבוב סביב ציר X</option><option value="turnY">סיבוב סביב ציר Y</option></select>
 {r.data.mode&&<div className="measure">{Object.entries({anchor:'נקודה נעה ראשונה (מ־2)',od:'קוטר הצמה במ״מ',radius:'רדיוס כיפוף מזערי במ״מ',...r.data.mode.startsWith('turn')?{...r.data.mode!=='turnX'?{cx:'מרכז X'}:{},...r.data.mode!=='turnY'?{cy:'מרכז Y'}:{},...r.data.mode!=='turn'?{cz:'מרכז Z'}:{},degrees:'זווית במעלות'}:{dx:'שינוי X במ״מ',dy:'שינוי Y במ״מ',dz:'שינוי Z במ״מ'}}).map(([k,v])=><label key={k}>{v}<input type="number" step="any" value={r.data[k]??''} onChange={e=>save({[k]:e.target.value})}/></label>)}</div>}
 {r.motion&&<Travel motion={r.motion} mode={r.data.mode}/>}
 {r.motion&&<p>{r.motion.steps} מצבים · אורך מרבי {Math.ceil(r.motion.max)} מ״מ · יתרה {Math.floor(r.motion.slack)} מ״מ {r.motion.first!=null&&'· חסימה ב־'+Math.round(100*r.motion.first)+'%'} {r.motion.tight!=null&&'· כיפוף ב־'+Math.round(100*r.motion.tight)+'%'}</p>}</details>
 {['mechanical','electrical'].map(k=><label key={k}><input type="checkbox" checked={!!r.data[k]} onChange={e=>save({[k]:e.target.checked})}/>{k==='mechanical'?'נבדקו עיגון, כיפוף וטווח תנועה':'נבדקו הקצוות, הגידים וההגנה'}</label>)}
 {r.errors.map(w=><small key={w}>{w}</small>)}
 </details>})}</section>
}
