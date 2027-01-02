import React from 'react'
import {deviceName,listConnections} from '../wiring/connectionIndex.mjs'

export function Summary({card,by,layer='all'}){
 const {d,channel,position,previous,next,links,shared}=card
 return <div className="ob-summary">
 {channel!=null&&<strong className="ob-feed"><bdi dir="ltr">PDH {channel}</bdi>{shared.length>0&&<> · משותף עם {shared.map(deviceName).join(', ')}</>}</strong>}
 {position!=null&&<strong className="ob-bus">תחנה {position} · {d.can!=null?<bdi dir="ltr">CAN ID {d.can}</bdi>:'תחילת הרשת'}</strong>}
 {position!=null&&layer!=='power'&&<div>
 {previous&&<div>מגיע מ־<bdi>{deviceName(previous)}</bdi></div>}
 {next?<div>ממשיך אל <bdi>{deviceName(next)}</bdi></div>:<div>סוף השרשרת</div>}
 </div>}
 {layer!=='can'&&links.filter(r=>r.type!=='power'&&r.layer!=='can'&&(layer==='all'||r.layer===layer)).map(r=>
 <div key={r.uid}><bdi>{r.layer==='lan'?'Ethernet ':r.layer==='power'?'חשמל ':''}{r.tag}</bdi> · {r.a===d.id?'אל ':'מ־'}<bdi>{deviceName(by[r.a===d.id?r.b:r.a])}</bdi></div>)}
 {d.id==='pdh'&&<div>חלוקת חשמל · {links.filter(r=>r.type==='power').length} צרכנים</div>}
 {!links.length&&<div>ללא חיבור בתכנון</div>}
 {links.some(r=>!r.xyz)&&<div>חסר מסלול</div>}
 </div>
}
export function Directory({cards,by,layer,search,find,pick}){
 const list=listConnections(cards,layer,search)
 return <>
 <input type="search" aria-label="חיפוש רכיב או ערוץ" placeholder="שם רכיב, PDH 8 או CAN 24" value={search} onChange={e=>find(e.target.value)}/>
 <strong>{layer==='can'?'סדר החיבור מהבקר ל־PDH':layer==='power'?'הזנה ראשית וערוצי PDH':'רשימת רכיבים'} · {list.length}</strong>
 <p>{layer==='can'?'תחנה היא המיקום בשרשרת. CAN ID הוא מזהה הרכיב בתוכנה.':layer==='power'?'מספר PDH מציין את ערוץ היציאה. פיצול מסומן בשני הרכיבים.':'בחרו רכיב כדי לראות את הכבלים שלו על הרובוט.'} השיוכים מוצעים לבדיקה.</p>
 {!list.length&&<button onClick={()=>find('')}>אין תוצאות · ניקוי החיפוש</button>}
 {list.map(card=><button key={card.d.id} className="ob-connection" onClick={()=>pick(card.d.id)}>
 <strong><bdi>{deviceName(card.d)}</bdi> ‹</strong>
 <Summary card={card} by={by} layer={layer}/>
 </button>)}
 </>
}
