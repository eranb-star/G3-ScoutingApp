import {terminals,wago} from '../housings'
import {PinDetail} from './PinDetail'
import {contacts,sides,photosV2} from './contacts'
export function RadioMap({value,onPick,L}){
 return <section><h3>{L('מבט ישר אל השקעים · נוריות למעלה|Facing the sockets · LEDs up')}</h3>
 {sides.map((side,i)=><div key={i}>
 <a href={photosV2[i]} target="_blank" rel="noreferrer">{L(i?'צד תחנת הנהג · תצלום WCP ↗|Driver station side · WCP photo ↗':'צד ההזנה · תצלום Vivid ↗|Power side · Vivid photo ↗')}</a>
 <div data-ports dir="ltr" style={{display:'flex',gap:6,background:'#132639',borderRadius:10,padding:10,margin:'6px 0 12px'}}>{side.map(n=><button key={n} style={{minWidth:0,flex:1,padding:4,minHeight:46}} aria-pressed={n===value} onClick={()=>onPick(n)}>{n==='DC'?'12V':n}</button>)}</div>
 </div>)}</section>
}
export function ContactMap({part,port,L}){
 const data=contacts(part,port)
 if(!data)return <p data-contact={port}>{L('ממשק מכני או אופטי · אין פיני חיווט לבחירה זו|Mechanical or optical interface · no electrical pins here')}</p>
 const numbered=data.numbered
 const block=part==="pdh"&&wago(port)
 return <section data-contact={port} style={{marginBlock:12,overflowWrap:'anywhere'}}>
 <strong>{L(numbered?'מספרי הפינים לפי היצרן|Manufacturer pin numbers':'סימוני חיבור · ללא מספור פיזי|Terminal labels · no pin numbering')}</strong>
 {block&&<div><a href={block.url} target="_blank" rel="noreferrer">WAGO {block.series}-1102 ↗ · {block.pitch} mm</a>
 <p>{L('מרווח פינים בדוגמה דו־קוטבית מאותה סדרה. REV מזהה את הסדרה בלבד. זה אינו מיקום כניסת המוליך על הלוח.|Pin pitch on a two-pole reference in the series listed by REV. Exact variant and wire entry position unverified.')}</p></div>}
 {part==='k8out'&&<div>
 <a href="https://docs.wcproducts.com/welcome/electronics/kraken-x60/kraken-x60-%2B-talonfx/overview-and-features/wiring-and-modularity" target="_blank" rel="noreferrer">WCP-0940 · {port==='POWER'?'#6-32':'#4-40'} ↗</a>
 <p>{L('מרכזי ברגים במודל ביחס למרכז המנוע. אין להסיק את סדר האותות מהמיקום.|Screw axes relative to motor bounding centre. Locations do not imply signal order.')}</p>
 {terminals(port).map(p=><div dir="ltr" key={p[0]}>XYZ {p.map(v=>v.toFixed(2)).join(' / ')} mm</div>)}</div>}
 <PinDetail key={part+port} {...{part,port,data,L}}/>
 {data.code&&<div dir="ltr">{data.code}</div>}
 <div dir="ltr" style={{display:'grid',gap:5,gridTemplateColumns:data.pins.length>1?'repeat(2,minmax(0,1fr))':'1fr',marginBlock:8}}>
 {data.pins.map((name,i)=><div key={i} style={{background:'#edf3f9',color:'#142538',borderRadius:7,padding:'8px 6px',fontSize:14,border:port===name?'2px solid #b50065':'1px solid #c2d2e0'}}>{numbered&&<b style={{color:'#990050'}}>#{i+1} </b>}{name}</div>)}</div>
 {numbered&&<small>{L('המספר מזהה את הפין. בדקו כיוון ומפתח בשרטוט לפני חיבור.|Identify by number. Check connector orientation in drawing.')}</small>}
 {part==='systemcore'&&(/^I²C|^Smart/.test(port))&&<p>{L('כל שקעי Smart I/O ו־I²C חולקים מגבלת זרם אחת. סדר SDA ו־SCL שונה מ־roboRIO.|Shared Smart I/O and I²C current limit. SDA and SCL order differs from roboRIO.')}</p>}
 {part==='systemcore'&&['S0','PWR/BRIDGE'].includes(port)&&<p>{L('אותה רשת CAN בשני שקעים. פין 1 הוא H ב־S0 ו־L בגשר.|One shared bus. Pin 1 is H on S0 and L on the bridge.')}</p>}
 {part==='vh2'&&<p>{L('בתכנון G3 הרשת משמשת לנתונים. למצלמות הזנה נפרדת. DS שמור לתחנת הנהג.|G3 routes data only. Cameras use separate power. DS is reserved for the driver station.')}</p>}
 {data.source&&<div><a href={data.source} target="_blank" rel="noreferrer">{L('שרטוט היצרן ↗|Manufacturer drawing ↗')}</a></div>}
 </section>
}
