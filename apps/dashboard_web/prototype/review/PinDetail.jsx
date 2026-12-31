import {housing} from '../housings'
import {useState} from 'react'

// Connector-local coordinates, no invented transform into simplified vendor CAD.
export function PinDetail({part,port,data,L}){
 const [chosen,pick]=useState(0)
 const sl=part==='systemcore'&&data.code?.startsWith('SL ')
 const bridge=part==='systemcore'&&port==='PWR/BRIDGE'
 if(!sl&&!bridge&&port!=='MXP')return null
 const cols=sl?data.pins.length:data.pins.length/2
 const pitch=sl?2.54:bridge?3:null
 const mate=sl||bridge?housing(data.pins.length,bridge):null
 const step=cols>5?36:54
 const w=step*cols+54
 const index=Math.min(chosen,data.pins.length-1)
 const src=bridge?'2068320402':sl?'171971010'+cols:null
 return <div style={{marginBlock:10}}>
 <b>{L('תקריב מחבר · לפי מספר פין|Connector detail · select a pin')}</b>
 <div dir="ltr" style={{overflowX:'auto',borderRadius:12,background:'#112234'}}>
 <svg width="100%" style={{display:'block',minWidth:w,maxHeight:172}} viewBox={'0 0 '+w+' 148'} role="group" aria-label={port}>
 <path d={`M9 25 H${w-32} L${w-8} 106 V124 H32 L9 43Z`} fill="#10151c" stroke="#62758b"/>
 <path d={`M9 25 H${w-32} L${w-8} 106 H32Z`} fill="#364457"/>
 {data.pins.map((pin,i)=>{
 const col=sl?i:bridge?i%2:Math.floor(i/2),row=sl?.5:bridge?Math.floor(i/2):i%2
 const x=step*(col+.5)+16+row*13,y=48+row*40
 return <g key={i} transform={`translate(${x} ${y})`} role="button" tabIndex={0} aria-label={'Pin '+(i+1)+' '+pin} aria-pressed={i===index} style={{cursor:'pointer'}} onClick={()=>pick(i)} onKeyDown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();pick(i)}}}>
 <rect x="-17" y="-22" width="34" height="39" rx="6" fill={index===i?'#b30067':'#192537'}/>
 <path d="M-4 0v-14h8V0l-4 3Z" fill="#c28828"/><path d="M-4 -14l4 -3 4 3 -4 3Z" fill="#ffe1a0"/>
 <text y="14" fontSize="12" fontWeight="bold" textAnchor="middle" fill="white">{i+1}</text></g>
 })}
 </svg></div>
 <strong dir="ltr" aria-live="polite">#{index+1} · {data.pins[index]}</strong>
 {mate&&<div><a href={mate.url} target="_blank" rel="noreferrer">Molex {mate.sku} ↗</a> · <bdi dir="ltr">XYZ {mate.pins[index].join(" / ")} mm</bdi><br/><small>{L("מרכז תא ביחס לפין 1 במישור החיבור. X לכיוון פין 2, Y לשורה השנייה. עומק המגע וכיוון ההתקנה טרם אומתו.|Cavity centre relative to pin 1 on mating plane. X toward pin 2, Y toward second row. Contact depth and mounting orientation unverified.")}</small></div>}
 {src&&<div><a href={'https://www.molex.com/en-us/products/part-detail/'+src} target="_blank" rel="noreferrer">{L('מרווח בין מרכזים בשורה|Row pitch')} · {pitch} mm ↗</a></div>}
 <small>{L('תרשים זיהוי מוגדל בלבד. לאימות כיוון ומיקום בהרכבה פתחו את שרטוט היצרן.|Enlarged reference only. Confirm installed orientation and position in the manufacturer drawing.')}</small></div>
}
