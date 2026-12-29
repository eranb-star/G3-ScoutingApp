import {useState,useEffect,useRef} from 'react'
import {Link} from 'react-router-dom'
import {useLocalization} from '../lib/localization'
import type {EngineeringProps} from './Systems'
import {useBuildFormDraft} from '../lib/buildFormDraft'
import BuildDraftNotice from './BuildDraftNotice'
import {supabase} from '../supabase'
import {readBuildPages} from '../lib/robotBuildWorkspace'
import {empty,checkLayout,route,ports,type Layout,type Device,type Wire} from '../lib/wiringPlan'
const catalogue=['PDH','roboRIO 2','Kraken X60','Limelight 4','VH-109','VRM','RSL','PS-12180FR','SB50','CAN','Sensor']
export default function Wiring({project,data,edit,save}:EngineeringProps){
 const {pick:p}=useLocalization()
 const id=project.id,version=data.changes.find(c=>c.project_id===id&&c.kind==='layout')
 type Draft={diagram:Layout,revision:number}
 const draft=useBuildFormDraft('layout:'+project.work_season+':'+id,()=>({diagram:version?.payload.diagram as Layout||empty,revision:version?.revision||0}),(x):x is Draft=>Array.isArray((x as Draft)?.diagram?.devices)&&Array.isArray((x as Draft)?.diagram?.wires),version?.revision)
 const {diagram:l,revision}=draft.value
 const [kind,setKind]=useState('Power')
 const [uid,select]=useState(''),[panel,view]=useState('layout'),[assets,list]=useState<{id:string,name:string}[]>([]),[warn,warning]=useState('')
 const [configs,setConfigs]=useState<{id:string,name:string,revision:string}[]>([])
 const [ends,setEnds]=useState<Record<string,string>>({})
 useEffect(()=>{let live=true;void readBuildPages<{id:string,name:string,revision:string}>((a,b)=>supabase.from('project_robot_configurations').select('id,name,revision').eq('project_id',id).order('id').range(a,b)).then(rows=>{if(live)setConfigs(rows)}).catch(()=>{if(live)warning(p('Build versions unavailable','גרסאות בנייה לא זמינות'))});return()=>{live=false}},[id])
 const board=useRef<SVGSVGElement>(null),drag=useRef<{x:number,y:number,d:Device}|null>(null)
 useEffect(()=>{let live=true;void readBuildPages<{id:string,name:string}>((a,b)=>supabase.from('robot_components').select('id,name').order('id').range(a,b)).then(x=>{if(live)list(x)}).catch(()=>{if(live)warning(p('Inventory unavailable','המלאי אינו זמין'))});return()=>{live=false}},[id])
 const change=(patch:Partial<Layout>)=>{if(edit)draft.change({diagram:{...l,review:undefined,...patch}})}
 const cur=l.devices.find(d=>d.id===uid)
 const patch=(d:Device,values:Partial<Device>)=>change({devices:l.devices.map(a=>a.id===d.id?{...a,...values}:a)})
 const adjust=(w:Wire,via:Wire['via'])=>change({wires:l.wires.map(x=>x.id===w.id?{...x,via,checked:false}:x)})
 const errors=checkLayout(l,p)
 const logical=panel==='diagram'
 function place(d:Device){
 const i=l.devices.indexOf(d)
 return logical?{x:20+(i%3)*210,y:22+Math.floor(i/3)*110,w:170,h:60}:d
 }
 const width=logical?640:l.width,height=logical?Math.max(140,Math.ceil(l.devices.length/3)*110):l.height
 const wireLabels:Record<string,string>={Power:p('Supply','הזנה'),CAN:'CAN',Ethernet:'Ethernet',Signal:p('Signal','אות')}
 return <section>
 <h2>{project.name} · {p('Wiring plan','תכנון חיווט')}</h2>
 <p>{p('Planning only. Enter measured dimensions in mm. Routes are 2D estimates between centres. Verify ratings and installation before use.','לתכנון בלבד. הזינו מידות מדודות במ״מ. נתיבי הכבלים הם אומדן דו־ממדי בין מרכזי הרכיבים. יש לאמת נתוני יצרן, נתיבי כבלים והתקנה לפני שימוש.')}</p>
 <BuildDraftNotice {...draft}/>
 {warn&&<p role="alert">{warn}</p>}
 <nav>{[['layout','Panel','לוח פיזי'],['diagram','Connections','תרשים'],['table','Wires','חיווט'],['checks','Checks','בדיקות']].map(([k,en,he])=><button key={k} aria-pressed={panel===k} onClick={()=>view(k)}>{p(en,he)} {k==='checks'?errors.length:''}</button>)}</nav>
 {panel==='layout'&&<fieldset disabled={!edit}>{(['width','height','gap'] as const).map((k,i)=><label key={k}>{[p('Width','רוחב'),p('Height','גובה'),p('Clearance','מרווח')][i]}<input type="number" min={0} max={5000} value={l[k]||''} onChange={e=>change({[k]:Math.min(5000,Math.max(0,+e.target.value))})}/></label>)}</fieldset>}
 {edit&&['layout','diagram'].includes(panel)&&<form onSubmit={e=>{
 e.preventDefault();const label=String(new FormData(e.currentTarget).get('part')).trim();if(!label)return
 const key=crypto.randomUUID()
 const next=l.devices[l.devices.length-1],offset=next?next.x+next.w+Math.max(12,l.gap):0
 change({devices:[...l.devices,{id:key,label,model:catalogue.find(c=>c===label),asset:'',x:offset<l.width?offset:0,y:next?(offset<l.width?next.y:next.y+next.h+Math.max(l.gap,12)):0,w:0,h:0,network:'',power:label!=='PS-12180FR',can:''}]});select(key);e.currentTarget.reset()
 }}><label>{p('Component model or name','דגם או שם הרכיב')}<input name="part" list="sw-catalogue" required maxLength={70}/></label><datalist id="sw-catalogue">{catalogue.map(c=><option key={c}>{c}</option>)}</datalist><button>＋ {p('Add device','הוספת רכיב')}</button></form>}
 {['layout','diagram'].includes(panel)&&<>
 {width>0&&height>0?<svg ref={board} style={{background:'#210e25',width:'100%',maxHeight:'60vh',marginTop:12,borderRadius:14}} viewBox={'0 0 '+width+' '+height} direction="ltr" onPointerMove={e=>{
 const dragState=drag.current,matrix=board.current?.getScreenCTM()
 if(!dragState||!matrix||logical||!edit)return
 const v=new DOMPoint(e.clientX-dragState.x,e.clientY-dragState.y,0,0).matrixTransform(matrix.inverse())
 const d=dragState.d
 patch(d,{x:Math.round(Math.max(0,Math.min(width-d.w,d.x+v.x))),y:Math.round(Math.max(0,Math.min(height-d.h,d.y+v.y)))})
 }} onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null}>
 {l.wires.map(w=>{const a=l.devices.find(d=>d.id===w.a),b=l.devices.find(d=>d.id===w.b);if(!a||!b)return null;const f=place(a),t=place(b);if(!logical&&w.via?.length)return <polyline key={w.id} points={route(l,w).map(v=>v.x+','+v.y).join(' ')} stroke={w.kind==='Power'?'#ff748e':'#59dace'} fill="none" strokeWidth={3}/>;return <line key={w.id} x1={f.x+f.w/2} y1={f.y+f.h/2} x2={t.x+t.w/2} y2={t.y+t.h/2} stroke={w.kind==='Power'?'#ff748e':'#59dace'} strokeWidth={3}/>})}
 {l.devices.map(d=>{const {x,y,w,h}=place(d);return <g key={d.id} transform={'translate('+x+' '+y+')'} style={{touchAction:'none',cursor:'pointer'}} onPointerDown={e=>{select(d.id);if(!logical&&edit){e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY,d}}}}>
 <rect width={w} height={h} rx={4} strokeDasharray={d.zone?'5 3':undefined} fill={uid===d.id?'#c80070':d.zone?'#ffca82':'#f9f2fc'} stroke="#eb72bf"/><text x={w/2} y={h/2} textAnchor="middle" dominantBaseline="middle" fill={uid===d.id?'white':'#311627'} fontSize={Math.min(16,h*.6,w/Math.max(1,d.label.length)*1.4)}>{d.label}</text></g>})}</svg>:<p>{p('Enter panel width and height to start.','הזינו רוחב וגובה של הלוח כדי להתחיל.')}</p>}
 <nav>{l.devices.map(d=><button key={d.id} aria-pressed={uid===d.id} onClick={()=>select(d.id)}>{d.label}</button>)}</nav>
 {cur&&<fieldset disabled={!edit}>
 <label>{p('Label','שם')}<input value={cur.label} maxLength={70} onChange={e=>patch(cur,{label:e.target.value})}/></label>
 <label>{p('Model','דגם')}<select value={cur.model||''} onChange={e=>patch(cur,{model:e.target.value})}><option value="">—</option>{catalogue.map(c=><option key={c}>{c}</option>)}</select></label>
 {cur.model==='PDH'&&<><a href="https://www.revrobotics.com/rev-11-1850/" target="_blank" rel="noreferrer">REV-11-1850</a><button onClick={()=>patch(cur,{w:225.425,h:111.125})}>{p('Set PDH footprint','מילוי מידות PDH')} 225.425 × 111.125</button></>}
 <label><input type="checkbox" disabled={l.wires.some(w=>w.a===uid||w.b===uid)} checked={!!cur.zone} onChange={e=>patch(cur,{zone:e.target.checked,power:false})}/>{p('Reserve space for motion or access','שמירת שטח לתנועה או גישה')}</label>
 <label>{p('Equipment','ציוד')}<select value={cur.asset} onChange={e=>patch(cur,{asset:e.target.value})}><option value="">—</option>{assets.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
 {(['w','h','x','y'] as const).map((k,i)=><label key={k}>{[p('Width','רוחב'),p('Height','גובה'),'X','Y'][i]}<input type="number" min={0} value={cur[k]} onChange={e=>patch(cur,{[k]:Math.max(0,+e.target.value)})}/></label>)}
 {(['volts','amps','limit'] as const).map((k,i)=><label key={k}>{[p('Input V','מתח כניסה V'),p('Estimated A','זרם צפוי A'),p('Total output budget A','תקציב יציאות כולל A')][i]}<input type="number" min="0" step="any" value={cur[k]||''} onChange={e=>patch(cur,{[k]:Math.max(0,+e.target.value)})}/></label>)}
 <label>CAN ID<input type="number" min={0} value={cur.can} onChange={e=>patch(cur,{can:e.target.value})}/></label>
 <label>{p('CAN bus / vendor / type','רשת CAN / יצרן / סוג')}<input value={cur.network} onChange={e=>patch(cur,{network:e.target.value})}/></label>
 <label><input type="checkbox" checked={cur.power} onChange={e=>patch(cur,{power:e.target.checked})}/>{p('Requires supply','נדרשת הזנה')}</label>
 <button disabled={l.wires.some(w=>w.a===uid||w.b===uid)} onClick={()=>change({devices:l.devices.filter(d=>d.id!==uid)})}>{p('Remove unconnected device','הסרת רכיב מנותק')}</button></fieldset>}</>}
 {panel==='checks'&&<><p>{p('Checks use your inputs. Verify specifications and protection separately.','בדיקות המתח והזרם מבוססות על הערכים שהזנתם. נדרש אימות מפרטים והגנות בנפרד.')}</p>{errors.map((v,i)=><p role="alert" key={i}>{v}</p>)}<Link to={'/robot-build?project='+id}>{p('Build inspections','בדיקות הרכבה')}</Link></>}
 {panel!=='checks'&&edit&&l.devices.length>1&&<form onSubmit={e=>{e.preventDefault();const values=Object.fromEntries(new FormData(e.currentTarget)) as unknown as Wire;if(values.a===values.b){warning(p('Choose two devices','בחרו שני רכיבים שונים'));return}change({wires:[...l.wires,{...values,volts:Number(values.volts)||0,limit:Number(values.limit)||0,id:crypto.randomUUID(),checked:false}]});warning('');setEnds({});e.currentTarget.reset()}}>
 <fieldset>{['a','b'].map((k,i)=><div key={k}><label>{i?p('To','אל'):p('From','מאת')}<select required name={k} onChange={e=>setEnds({...ends,[k]:e.target.value})}><option value="">—</option>{l.devices.filter(d=>!d.zone).map((d,j)=><option key={d.id} value={d.id}>{j+1} · {d.label}</option>)}</select></label><label>{p('Port','יציאה / כניסה')}<input required list={'ports-'+k} name={i?'input':'out'}/><datalist id={'ports-'+k}>{(ports[l.devices.find(d=>d.id===ends[k])?.model||'']||[]).map(port=><option key={port}>{port}</option>)}</datalist></label></div>)}
 <label>{p('Type','סוג')}<select name="kind" value={kind} onChange={e=>setKind(e.target.value)}>{Object.entries(wireLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 {kind==='Power'&&<><label>{p('Supplied V','מתח מסופק V')}<input type="number" name="volts" min="0" step="any"/></label><label>{p('Verified circuit limit A','מגבלת מעגל מאומתת A')}<input type="number" name="limit" min="0" step="any"/></label></>}
 <label>{p('Wire, connector, length, colour','חוט, מחבר, אורך וצבע')}<input name="note"/></label><button>{p('Connect','חיבור')}</button></fieldset></form>}
 {l.wires.map(w=><div key={w.id} className="sw-wire"><bdi>{l.devices.find(d=>d.id===w.a)?.label} {w.out} → {l.devices.find(d=>d.id===w.b)?.label} {w.input}</bdi> · {wireLabels[w.kind]} {w.kind==='Power'&&<bdi>{w.volts||'?'} V / {w.limit||'?'} A</bdi>} · {w.note} {edit&&<button onClick={()=>change({wires:l.wires.filter(x=>x.id!==w.id)})}>{p('Disconnect','ניתוק')}</button>}
 {panel!=='checks'&&<details><summary>{p('Route via points in mm','נקודות מעבר במ״מ')} · {Math.round(route(l,w).reduce((sum,v,i,arr)=>i?sum+Math.hypot(v.x-arr[i-1].x,v.y-arr[i-1].y):sum,0))} mm</summary>
 {(w.via||[]).map((v,i,arr)=><fieldset disabled={!edit} key={i}>{(['x','y'] as const).map(axis=><label key={axis}>{axis.toUpperCase()}<input type="number" value={v[axis]} onChange={e=>adjust(w,arr.map((pt,j)=>i===j?{...pt,[axis]:+e.target.value}:pt))}/></label>)}<button onClick={()=>adjust(w,arr.filter((_,j)=>i!==j))}>{p('Remove point','הסרת נקודה')}</button></fieldset>)}
 {edit&&<button type="button" onClick={()=>adjust(w,[...w.via??[],{x:Math.round(l.width/2),y:Math.round(l.height/2)}])}>{p('Add point','הוספת נקודה')}</button>}</details>}</div>)}
 {panel==='checks'&&<section><h3>{p('Compare with installation','השוואה להתקנה בפועל')}</h3>
 {l.review&&<p>{configs.find(c=>c.id===l.review?.configuration)?.name||p('Verify version','בדקו גרסה')} · {l.review.revision} · {l.review.when} · {l.review.note}</p>}
 <p>{p('Any change requires a new comparison. Record findings here and approve inspections in Robot Build.','כל שינוי מחייב השוואה חוזרת. תעדו ממצאים כאן ואשרו בדיקות בבניית הרובוט.')}</p>
 {edit&&!!configs.length&&!!l.wires.length&&<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget),c=configs.find(c=>c.id===f.get('config')),note=String(f.get('note')).trim();if(c&&note)change({review:{configuration:c.id,revision:String(c.revision),note,when:new Date().toISOString()}})}}>
 <label>{p('Build version','גרסת בנייה')}<select required name="config"><option value="">—</option>{configs.map(c=><option key={c.id} value={c.id}>{c.name} · {c.revision}</option>)}</select></label>
 <label>{p('Differences and retest results','פערים ותוצאות בדיקה חוזרת')}<textarea name="note" required maxLength={1000}/></label><button>{p('Record in draft','תיעוד בטיוטה')}</button></form>}</section>}
 <footer>{p('Revision','גרסה')} {revision} · {draft.dirty?p('Local draft','טיוטה מקומית'):p('No unsaved edits','אין שינויים ממתינים')}
 {edit&&draft.dirty&&<button className="primary" onClick={async()=>{if(await save('layout',id,id,{diagram:l},revision))draft.saved({diagram:l,revision:revision+1})}}>{p('Save team draft','שמירת טיוטה לצוות')}</button>}</footer></section>
}
