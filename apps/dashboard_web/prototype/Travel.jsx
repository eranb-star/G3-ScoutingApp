import React,{useState} from 'react'
import {sweep} from '../src/wiring/screen.mjs'
import {survey} from '../src/wiring/workshop.mjs'
import {sizes} from './model'

export function Travel({r,s,by,commit}){
 const profile=s.paths?.[r.uid]||{}
 const saved=profile.travel||{}
 const [mode,choose]=useState(saved.mode||'slide')
 const [result,show]=useState(null)
 const [changed,mark]=useState(false)
 const ready=profile.bend&&profile.diameter&&r.xyz.length<=120
 function calculate(event){
  event.preventDefault()
  const data=Object.fromEntries(new FormData(event.currentTarget))
  const move={...data,radius:profile.bend,od:profile.diameter}
  const row={fit:r.fit,data:move,xyz:r.xyz,a:by[r.a],b:by[r.b],length:+data.length}
  const test=sweep(row,s,sizes,survey)
  if(!test){show(null);mark(true);return}
  commit({...s,paths:{...s.paths,[r.uid]:{...profile,travel:data}}})
  mark(false);show(test)
 }
 const n=(k,label,min=-1500,max=1500,value='')=><label key={k}>{label}
 <input type="number" required name={k} step="any" min={min} max={max} defaultValue={saved[k]??value}/></label>
 return <details><summary>בדיקת צמה בתנועה</summary>
 {!ready?<p>נדרש קוטר צמה ורדיוס כיפוף במסלול של עד 120 נקודות.</p>:
 <form onSubmit={calculate} onChange={()=>{show(null);mark(false)}}>
 <p>הקצה הנע הוא <bdi>{by[r.b].label}</bdi> בלבד. בדיקה גאומטרית של כבל בודד, ללא דינמיקת הצמה ושאר המכלול.</p>
 <select aria-label="סוג תנועה" name="mode" value={mode} onChange={e=>choose(e.target.value)}>
 <option value="slide">הזזה בקו ישר</option>
 {['X','Y','Z'].map(axis=><option key={axis} value={'turn'+axis}>סיבוב סביב {axis}</option>)}</select>
 <label>הנקודה הראשונה שנעה עם הרכיב<select name="anchor" defaultValue={saved.anchor||r.xyz.length}>
 {r.xyz.slice(1).map((p,i)=><option key={i} value={i+2}>{i+2} · {p.map(Math.round).join(' / ')}</option>)}</select></label>
 {n('length','אורך כבל זמין שנמדד במ״מ',1,20000)}
 <p>{mode==='slide'?'שינוי במיקום במ״מ':'מרכז הסיבוב במ״מ ביחס לראשית הרובוט'}</p>
 <div className="coord" dir="ltr">{['x','y','z'].map(k=>n((mode==='slide'?'d':'c')+k,k.toUpperCase(),-1000,1000,0))}</div>
 {mode!=='slide'&&n('degrees','זווית סיבוב במעלות',-720,720)}
 <button>בדיקת טווח תנועה</button>
 {changed&&<p role="alert">נדרשת תנועה שאינה אפס ובטווח החישוב.</p>}
 {r.layer==="lan"&&<p>לתנועה נדרש רדיוס דינמי לפי דגם הכבל. מפרט ההתקנה הקבועה אינו מספיק.</p>}
 {result&&<div role="status">
 <b>{result.steps} מצבים · אורך מרבי {Math.ceil(result.max)} מ״מ</b>
 <p>{result.slack<0?'חסר אורך':'עודף גאומטרי'} · {Math.floor(Math.abs(result.slack))} מ״מ</p>
 {[[result.first,'בדקו מעבר, גובה ועיגון'],[result.connector,'מעטפת תקע בתנועה מול רכיב או תקע'],[result.tight,'כיפוף צפוף או יציאה לא ישרה מהתקע'],[result.taut,'כבל קצר'],[result.body?.t,'התנגשות גוף']].map(([t,label])=>t!=null&&<p key={label} className="warning">{label} · {Math.round(t*100)}% מהמהלך</p>)}
 </div>}
 </form>}
 </details>
}
