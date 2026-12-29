import {useState,useEffect,useRef} from 'react'
import {Link} from 'react-router-dom'
import {useLocalization} from '../lib/localization'
import type {EngineeringProps} from './Systems'
import {useBuildFormDraft} from '../lib/buildFormDraft'
import BuildDraftNotice from './BuildDraftNotice'
import {supabase} from '../supabase'
import {readBuildPages} from '../lib/robotBuildWorkspace'
import {empty,checkLayout,type Layout,type Device,type Wire} from '../lib/wiringPlan'
const catalogue=['PDH','roboRIO 2','Kraken X60','Limelight 4','VH-109','VRM','RSL','PS-12180FR','SB50','CAN','Sensor']
export default function Wiring({project,data,edit,save}:EngineeringProps){
 const {pick:p}=useLocalization()
 const id=project.id,version=data.changes.find(c=>c.project_id===id&&c.kind==='layout')
 type Draft={diagram:Layout,revision:number}
 const draft=useBuildFormDraft('layout:'+project.work_season+':'+id,()=>({diagram:version?.payload.diagram as Layout||empty,revision:version?.revision||0}),(x):x is Draft=>Array.isArray((x as Draft)?.diagram?.devices)&&Array.isArray((x as Draft)?.diagram?.wires),version?.revision)
 const {diagram:l,revision}=draft.value
 const [kind,setKind]=useState('Power')
 const [uid,select]=useState(''),[panel,view]=useState('layout'),[assets,list]=useState<{id:string,name:string}[]>([]),[warn,warning]=useState('')
 const board=useRef<SVGSVGElement>(null),drag=useRef<{x:number,y:number,d:Device}|null>(null)
 useEffect(()=>{let live=true;void readBuildPages<{id:string,name:string}>((a,b)=>supabase.from('robot_components').select('id,name').order('id').range(a,b)).then(x=>{if(live)list(x)}).catch(()=>{if(live)warning(p('Inventory unavailable','המלאי אינו זמין'))});return()=>{live=false}},[id])
 const change=(patch:Partial<Layout>)=>{if(edit)draft.change({diagram:{...l,...patch}})}
 const cur=l.devices.find(d=>d.id===uid)
 const patch=(d:Device,values:Partial<Device>)=>change({devices:l.devices.map(a=>a.id===d.id?{...a,...values}:a)})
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
 <p>{p('Planning only. Enter measured dimensions in mm. Lines show connections, not cable routes. Verify ratings and installation before use.','לתכנון בלבד. הזינו מידות מדודות במ״מ. הקווים מסמנים חיבורים בלבד. יש לאמת נתוני יצרן, נתיבי כבלים והתקנה לפני שימוש.')}</p>
 <BuildDraftNotice {...draft}/>
 {warn&&<p role="alert">{warn}</p>}
 <nav>{[['layout','Panel','לוח פיזי'],['diagram','Connections','תרשים'],['table','Wires','חיווט'],['checks','Checks','בדיקות']].map(([k,en,he])=><button key={k} aria-pressed={panel===k} onClick={()=>view(k)}>{p(en,he)} {k==='checks'?errors.length:''}</button>)}</nav>
 {panel==='layout'&&<fieldset disabled={!edit}>{(['width','height','gap'] as const).map((k,i)=><label key={k}>{[p('Width','רוחב'),p('Height','גובה'),p('Clearance','מרווח')][i]}<input type="number" min={0} max={5000} value={l[k]||''} onChange={e=>change({[k]:Math.min(5000,Math.max(0,+e.target.value))})}/></label>)}</fieldset>}
 {edit&&['layout','diagram'].includes(panel)&&<form onSubmit={e=>{
 e.preventDefault();const label=String(new FormData(e.currentTarget).get('part')).trim();if(!label)return
 const key=crypto.randomUUID()
 const next=l.devices[l.devices.length-1],offset=next?next.x+next.w+Math.max(12,l.gap):0
 change({devices:[...l.devices,{id:key,label,asset:'',x:offset<l.width?offset:0,y:next?(offset<l.width?next.y:next.y+next.h+Math.max(l.gap,12)):0,w:0,h:0,network:'',power:true,can:''}]});select(key);e.currentTarget.reset()
 }}><label>{p('Component model or name','דגם או שם הרכיב')}<input name="part" list="sw-catalogue" required maxLength={70}/></label><datalist id="sw-catalogue">{catalogue.map(c=><option key={c}>{c}</option>)}</datalist><button>＋ {p('Add device','הוספת רכיב')}</button></form>}
 {['layout','diagram'].includes(panel)&&<>
 {width>0&&height>0?<svg ref={board} style={{background:'#210e25',width:'100%',maxHeight:'60vh',marginTop:12,borderRadius:14}} viewBox={'0 0 '+width+' '+height} direction="ltr" onPointerMove={e=>{
 const dragState=drag.current,matrix=board.current?.getScreenCTM()
 if(!dragState||!matrix||logical||!edit)return
 const v=new DOMPoint(e.clientX-dragState.x,e.clientY-dragState.y,0,0).matrixTransform(matrix.inverse())
 const d=dragState.d
 patch(d,{x:Math.round(Math.max(0,Math.min(width-d.w,d.x+v.x))),y:Math.round(Math.max(0,Math.min(height-d.h,d.y+v.y)))})
 }} onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null}>
 {l.wires.map(w=>{const a=l.devices.find(d=>d.id===w.a),b=l.devices.find(d=>d.id===w.b);if(!a||!b)return null;const f=place(a),t=place(b);return <line key={w.id} x1={f.x+f.w/2} y1={f.y+f.h/2} x2={t.x+t.w/2} y2={t.y+t.h/2} stroke={w.kind==='Power'?'#ff748e':'#59dace'} strokeWidth={3}/>})}
 {l.devices.map(d=>{const {x,y,w,h}=place(d);return <g key={d.id} transform={'translate('+x+' '+y+')'} style={{touchAction:'none',cursor:'pointer'}} onPointerDown={e=>{select(d.id);if(!logical&&edit){e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY,d}}}}>
 <rect width={w} height={h} rx={4} fill={uid===d.id?'#c80070':'#f9f2fc'} stroke="#eb72bf"/><text x={w/2} y={h/2} textAnchor="middle" dominantBaseline="middle" fill={uid===d.id?'white':'#311627'} fontSize={Math.min(16,h*.6,w/Math.max(1,d.label.length)*1.4)}>{d.label}</text></g>})}</svg>:<p>{p('Enter panel width and height to start.','הזינו רוחב וגובה של הלוח כדי להתחיל.')}</p>}
 <nav>{l.devices.map(d=><button key={d.id} aria-pressed={uid===d.id} onClick={()=>select(d.id)}>{d.label}</button>)}</nav>
 {cur&&<fieldset disabled={!edit}>
 <label>{p('Label','שם')}<input value={cur.label} maxLength={70} onChange={e=>patch(cur,{label:e.target.value})}/></label>
 <label>{p('Equipment','ציוד')}<select value={cur.asset} onChange={e=>patch(cur,{asset:e.target.value})}><option value="">—</option>{assets.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
 {(['w','h','x','y'] as const).map((k,i)=><label key={k}>{[p('Width','רוחב'),p('Height','גובה'),'X','Y'][i]}<input type="number" min={0} value={cur[k]} onChange={e=>patch(cur,{[k]:Math.max(0,+e.target.value)})}/></label>)}
 {(['volts','amps','limit'] as const).map((k,i)=><label key={k}>{[p('Input V','מתח כניסה V'),p('Estimated A','זרם צפוי A'),p('Total output budget A','תקציב יציאות כולל A')][i]}<input type="number" min="0" step="any" value={cur[k]||''} onChange={e=>patch(cur,{[k]:Math.max(0,+e.target.value)})}/></label>)}
 <label>CAN ID<input type="number" min={0} value={cur.can} onChange={e=>patch(cur,{can:e.target.value})}/></label>
 <label>{p('CAN bus / vendor / type','רשת CAN / יצרן / סוג')}<input value={cur.network} onChange={e=>patch(cur,{network:e.target.value})}/></label>
 <label><input type="checkbox" checked={cur.power} onChange={e=>patch(cur,{power:e.target.checked})}/>{p('Requires supply','נדרשת הזנה')}</label>
 <button disabled={l.wires.some(w=>w.a===uid||w.b===uid)} onClick={()=>change({devices:l.devices.filter(d=>d.id!==uid)})}>{p('Remove unconnected device','הסרת רכיב מנותק')}</button></fieldset>}</>}
 {panel==='checks'&&<><p>{p('Checks use your inputs. Verify specifications and protection separately.','בדיקות המתח והזרם מבוססות על הערכים שהזנתם. נדרש אימות מפרטים והגנות בנפרד.')}</p>{errors.map((v,i)=><p role="alert" key={i}>{v}</p>)}<Link to={'/robot-build?project='+id}>{p('Build inspections','בדיקות הרכבה')}</Link></>}
 {panel!=='checks'&&edit&&l.devices.length>1&&<form onSubmit={e=>{e.preventDefault();const values=Object.fromEntries(new FormData(e.currentTarget)) as unknown as Wire;if(values.a===values.b){warning(p('Choose two devices','בחרו שני רכיבים שונים'));return}change({wires:[...l.wires,{...values,volts:Number(values.volts)||0,limit:Number(values.limit)||0,id:crypto.randomUUID(),checked:false}]});warning('');e.currentTarget.reset()}}>
 <fieldset>{['a','b'].map((k,i)=><div key={k}><label>{i?p('To','אל'):p('From','מאת')}<select required name={k}><option value="">—</option>{l.devices.map((d,j)=><option key={d.id} value={d.id}>{j+1} · {d.label}</option>)}</select></label><label>{p('Port','יציאה / כניסה')}<input required name={i?'input':'out'}/></label></div>)}
 <label>{p('Type','סוג')}<select name="kind" value={kind} onChange={e=>setKind(e.target.value)}>{Object.entries(wireLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 {kind==='Power'&&<><label>{p('Supplied V','מתח מסופק V')}<input type="number" name="volts" min="0" step="any"/></label><label>{p('Verified circuit limit A','מגבלת מעגל מאומתת A')}<input type="number" name="limit" min="0" step="any"/></label></>}
 <label>{p('Wire, connector, length, colour','חוט, מחבר, אורך וצבע')}<input name="note"/></label><button>{p('Connect','חיבור')}</button></fieldset></form>}
 {l.wires.map(w=><p key={w.id}><bdi>{l.devices.find(d=>d.id===w.a)?.label} {w.out} → {l.devices.find(d=>d.id===w.b)?.label} {w.input}</bdi> · {wireLabels[w.kind]} {w.kind==='Power'&&<bdi>{w.volts||'?'} V / {w.limit||'?'} A</bdi>} · {w.note} {edit&&<button onClick={()=>change({wires:l.wires.filter(x=>x.id!==w.id)})}>{p('Disconnect','ניתוק')}</button>}</p>)}
 <footer>{p('Revision','גרסה')} {revision} · {draft.dirty?p('Local draft','טיוטה מקומית'):p('No unsaved edits','אין שינויים ממתינים')}
 {edit&&draft.dirty&&<button className="primary" onClick={async()=>{if(await save('layout',id,id,{diagram:l},revision))draft.saved({diagram:l,revision:revision+1})}}>{p('Save team draft','שמירת טיוטה לצוות')}</button>}</footer></section>
}
