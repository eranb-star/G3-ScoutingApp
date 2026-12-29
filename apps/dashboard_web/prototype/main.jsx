import {analyze} from '../src/wiring/workshop.mjs'
import Workshop from '../src/wiring/Workshop.jsx'
import {makePlan,visible,kinds,colors} from '../src/wiring/routes.mjs'
import React,{useEffect,useMemo,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import Studio from '../src/components/RobotStudioCanvas'
import {fixed,seed,renderData,groups,names,checks,motor,powered,wantsCAN,free,tasks,diff,dims} from './model'
import * as T from 'three'
import {meshes,sizes} from './model'
const photos={}
function thumbnails(){
 try{
 const r=new T.WebGLRenderer({antialias:true,alpha:true});r.setSize(210,150)
 for(const key of Object.keys(names).filter(k=>meshes[k])){
 const obj=new T.Mesh(meshes[key],new T.MeshStandardMaterial({color:0x79869a,metalness:.26,roughness:.6,side:T.DoubleSide}))
 const sc=new T.Scene();sc.add(obj,new T.HemisphereLight(0xffffff,0x7d91ae,1.7))
 const light=new T.DirectionalLight(0xffffff,3);light.position.set(.9,-.5,1.9);sc.add(light)
 const box=new T.Box3().setFromObject(obj),center=box.getCenter(new T.Vector3()),z=box.getSize(new T.Vector3()).length()*.46
 const cam=new T.OrthographicCamera(-z*1.4,z*1.4,z,-z,.001,12)
 cam.up.set(0,0,1);cam.position.copy(center).add(new T.Vector3(.75,-1,1.55));cam.lookAt(center);r.render(sc,cam)
 photos[key]=r.domElement.toDataURL()
 }
 r.dispose();r.forceContextLoss()
 }catch{}
}
thumbnails()
const cache='g3.prototype.offline.v2'
const tabs=['רובוט 3D','חיווט','לוח פיזי','רשת CAN','משימות','שינויי CAD']
const initial=()=>{try{return JSON.parse(localStorage.getItem(cache))||seed()}catch{return seed()}}
function Pic({k}){return photos[k]?<img alt="" draggable="false" src={photos[k]}/>:<small>{meshes[k]?'CAD':'תכנון בלבד'}</small>}
function Layers({routing}){
 const {filter,setFilter}=routing
 return <select aria-label="שכבת חיווט" value={filter} onChange={e=>setFilter(e.target.value)}>{Object.entries({all:'כל הצמות',selected:'רק הרכיב הנבחר',...kinds}).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
}
function Viewer({s,d,pick,go,update,routing}){
 const [move,enable]=useState(false),api=useRef(),[wire,show]=useState(false),[solo,isolate]=useState(false)
 const {filter,plan}=routing
 const data=useMemo(()=>renderData(s,d.id,wire,plan,filter),[s,d.id,wire,plan,filter])
 const count=plan.filter(n=>visible(n,filter,d.id)&&!n.points).length
 const home=()=>api.current?.restore({camera:[.69,-.91,.98].map(x=>x*(innerWidth<570?1.18:1)),target:[0,0,.075]},false)
 useEffect(()=>{if(solo)api.current?.focus(d.id);else home()},[solo])
 useEffect(()=>{enable(false);if(d.logical)isolate(false);else if(solo)api.current?.focus(d.id)},[d.id])
 const [fail,fallback]=useState(false)
 useEffect(()=>{if(!document.querySelector('.studio-canvas canvas'))fallback(true)},[])
 return <div className="viewer">
 <Studio ref={api} {...data} selected={d.id} onSelect={id=>{if(id!=='nets')pick(id)}} onTransform={(key,pos)=>{if(move&&key===d.id){update(key,{x:Math.round(pos[0]*1000),y:Math.round(pos[1]*1000),z:d.panel?d.z:Math.round(pos[2]*1000)});enable(false)}}} onDrop={()=>{}} mode="translate" space="world" snap={.005} present={!move} motion={0} isolated={solo}/>
 <div className="camera"><button onClick={()=>{isolate(false);home()}}>מבט כללי</button><button onClick={()=>api.current?.view('top')}>מבט על</button><button disabled={d.logical} aria-pressed={solo} onClick={()=>isolate(!solo)}>{solo?'כל הרובוט':'בידוד'}</button><button aria-pressed={wire} onClick={()=>{isolate(false);show(!wire)}}>כבלים</button>{!d.logical&&(d.panel||d.extra)&&<button aria-pressed={move} onClick={()=>enable(!move)}>{move?'סיום':'הזזה'}</button>}</div>
 {wire&&<div className="overlay"><Layers routing={routing}/><button onClick={()=>go(2)}>מפת נתיבים {count===1?'· נתיב חסום':count?'· '+count+' חסומים':'←'}</button></div>}
 {fail&&<div className="fallback">התלת־ממד דורש WebGL 2. אפשר להמשיך דרך רשימת הרכיבים.<button onClick={()=>go(2)}>פתיחת הלוח</button></div>}
 <div className="caption">{move?(d.panel?'גררו את ציר X או Y · הגובה נעול ללוח':'גררו את אחד הצירים למיקום הרכיב'):wire?'נתיבי לוח משוערים · צמות חיצוניות עד לשפת הלוח בלבד':'גרירה לסיבוב · גלילה לקירוב · לחיצה לבחירת רכיב'}</div>
 </div>
}
function Board({s,d,pick,update,routing,commit}){
 const {plan,filter}=routing
 const [zone,mark]=useState(false),[sketch,draw]=useState(null)
 const zones=s.zones||[]
 const svg=useRef(),drag=useRef(),[local,set]=useState(null)
 const point=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.current.getScreenCTM().inverse())
 const placed=s.devices.map(a=>local?.id===a.id?{...a,...local}:a)
 const paths=useMemo(()=>local?makePlan(placed,dims,6,zones):plan,[local,plan])
 const shown=paths.filter(t=>visible(t,filter,d.id))
 const cur=placed.find(o=>o.id===d.id)
 return <><h2>סידור לוח האלקטרוניקה</h2><p>גררו רכיב או בחרו אותו והשתמשו בחצים. המיקום מתעדכן גם בתלת־ממד. המידות במ״מ.</p>
 <div className="bar"><Layers routing={routing}/><button aria-pressed={zone} onClick={()=>mark(!zone)}>{zone?'ביטול סימון':'＋ שטח אסור'}</button>{zones.length>0&&<button onClick={()=>commit({...s,zones:zones.slice(0,-1)},'השטח הוסר')}>הסרת סימון אחרון</button>}</div>
 {zone&&<p>גררו מלבן להשארת מעבר פנוי למחבר, לשליפת המצבר או לתנועת מנגנון.</p>}
 <svg className="pan" onPointerDown={e=>{if(zone){e.currentTarget.setPointerCapture(e.pointerId);const a=point(e);draw({x:a.x,y:a.y,w:0,h:0,start:a})}}} viewBox="-320 -315 640 630" ref={svg} onPointerMove={e=>{if(sketch){const a=point(e),b=sketch.start;draw({start:b,x:(a.x+b.x)/2,y:-(a.y+b.y)/2,w:Math.abs(a.x-b.x),h:Math.abs(a.y-b.y)});return}if(!drag.current)return;const a=point(e),b=drag.current;set({id:b.id,x:Math.round(a.x-b.x),y:Math.round(b.y-a.y)})}} onPointerCancel={()=>{drag.current=null;set(null);draw(null)}} onPointerUp={()=>{if(sketch){const {x,y,w,h}=sketch;if(w>=5&&h>=5)commit({...s,zones:[...zones,{x,y,w,h}]},'נתיבי הכבלים חושבו מחדש');draw(null);mark(false);return}if(drag.current&&local)update(local.id,{x:local.x,y:local.y});drag.current=null;set(null)}}>
 <path d="M-144 -305H144V-144H310V144H144V305H-144V144H-310V-144H-144Z" fill="#30445b" stroke="#8ca2b7" strokeWidth="2"/>
 {shown.map(n=>n.points&&<polyline key={n.a+n.b+n.type} points={n.points.map(([x,y])=>x+','+(-y)).join(' ')} fill="none" stroke={colors[n.type]} strokeWidth={n.type==='feed'?5:3} strokeLinejoin="round" opacity={filter==='all'&&![n.a,n.b].includes(d.id)?.68:1}/>)}
 {placed.filter(a=>a.panel).map(a=>{const [w,h]=dims(a);return <g key={a.id} transform={'translate('+a.x+' '+(-a.y)+')'} onPointerDown={e=>{if(zone)return;pick(a.id);svg.current.setPointerCapture(e.pointerId);const p=point(e);drag.current={x:p.x-a.x,y:p.y+a.y,id:a.id}}}>
 <rect x={-w/2} y={-h/2} width={w} height={h} fill={d.id===a.id?'#ffbfde':'#f0f4f8'} stroke={checks({...s,devices:placed},a).length?'#ff6847':d.id===a.id?'#ff007c':'#93acc0'} strokeWidth="4" rx="6"/>
 <image href={photos[a.key]} x={-w/2} y={-h/2} width={w} height={h*.81}/><text y={h*.40} textAnchor="middle" fontSize={Math.min(w/names[a.key].length*1.6,15)}>{names[a.key]}</text></g>})}
 {[...zones,...sketch?[sketch]:[]].map((z,i)=><rect key={i} x={z.x-z.w/2} y={-z.y-z.h/2} width={z.w} height={z.h} strokeDasharray="5 4" stroke="#ff8052" strokeWidth="3" fill="#ff663354" pointerEvents="none"/>)}</svg>
 {cur.panel?<div className="bar" dir="ltr">{[['←',-5,0],['↑',0,5],['↓',0,-5],['→',5,0]].map(([text,x,y])=><button key={text} onClick={()=>update(d.id,{x:d.x+x,y:d.y+y})}>{text}</button>)}<button onClick={()=>update(d.id,{angle:(d.angle+90)%360})}>↻ 90°</button><b>{cur.x}, {cur.y}</b></div>:<p>הרכיב הנבחר נמצא מחוץ ללוח. בחרו רכיב על הלוח להזזה.</p>}
 <div className="legend">{Object.entries(kinds).map(([key,name])=><span key={key}><i style={{background:colors[key]}}/>{name}</span>)}</div>
 <details className="routes" open={shown.some(x=>!x.points)}><summary>מקטעי לוח · {shown.length} · {shown.filter(n=>!n.points).length} חסומים</summary>
 <p>אומדן מ״מ בין נקודות גישה משוערות בלבד. ללא ירידה למחבר, רזרבה או אורך לחיתוך. קו אחד מייצג צמה. סדר CAN הוא הצעה לפי מרחק.</p>
 {shown.map(n=><div key={n.a+n.b+n.type} className={'row '+(!n.points?'warning':'')}><button onClick={()=>pick(n.a)}>{placed.find(a=>a.id===n.a).label}</button><small>{kinds[n.type]} · {n.mm?n.mm+' מ״מ':n.reason}</small><button onClick={()=>pick(n.b)}>{placed.find(a=>a.id===n.b).label}</button></div>)}</details>
 {checks({...s,devices:placed},cur).map(x=><p key={x} className="warning">{x}</p>)}</>
}
function App(){
 const [s,set]=useState(initial),[id,choose]=useState('DFL'),[tab,open]=useState(0),[modal,dialog]=useState(''),[term,search]=useState(''),[query,find]=useState(''),[history,back]=useState([]),[message,notify]=useState(''),[saved,status]=useState(true)
 const [group,target]=useState(groups[0]),[model,which]=useState('k8out'),[all,expand]=useState([groups[0]]),[undo,remember]=useState([])
 const d=s.devices.find(a=>a.id===id)||s.devices[0],items=s.devices
 const plan=useMemo(()=>makePlan(items,dims,6,s.zones),[items,s.zones])
 const summary=useMemo(()=>analyze(s,plan,sizes),[s,plan])
 const issues=a=>checks(s,a).concat(plan.some(n=>!n.points&&[n.a,n.b].includes(a.id))&&!a.pending?['חסר נתיב על הלוח']:[]),missing=items.filter(a=>issues(a).length),jobs=tasks(s,d)
 const stock=s.stock||{},serial=stock[id],pit=s.pit||{},units=items.filter(a=>a.key===d.key).map((a,i)=>d.key.toUpperCase()+'-QA-'+(i+1))
 const passed=jobs.every(r=>r.done)&&!issues(d).length
 const ready=passed&&serial&&pit[id]===serial
 function install(unit){
  if(!unit||Object.values(stock).includes(unit))return
  const old={...s.done[id]}
  commit({...s,stock:{...stock,[id]:unit},pit:{...pit,[id]:null},replacements:[...s.replacements||[],{id,old:serial,unit,checks:old}],done:{...s.done,[id]:serial?{0:old[0]}:old}},serial?'היחידה הוחלפה · נדרשת בדיקה חוזרת':'היחידה שויכה לדוגמה')
 }
 const [filter,setFilter]=useState('all')
 const routing={plan,filter,setFilter}
 const editor=useRef(),toast=useRef(),small=()=>matchMedia('(max-width:860px)').matches
 useEffect(()=>{try{localStorage.setItem(cache,JSON.stringify(s))}catch{status(false)}},[s])
 useEffect(()=>{if(modal){editor.current.showModal()}},[modal])
 const say=text=>{notify(text);clearTimeout(toast.current);toast.current=setTimeout(()=>notify(''),3300)}
 const pick=(v,close=false)=>{choose(v);const a=items.find(x=>x.id===v);if(a&&!all.includes(a.group))expand([...all,a.group]);if(close)dialog('')}
 const go=t=>{if(t!==tab){back([...history,[tab,id]]);open(t)}if(small())window.scrollTo(0,0)}
 function commit(next,note){
  if((next.devices!==items||next.zones!==s.zones)&&next.done){
   const after=makePlan(next.devices,dims,6,next.zones)
   const footprint=(paths,key)=>JSON.stringify(paths.filter(n=>n.a===key||n.b===key))
   for(const [key,steps] of Object.entries(next.done)){
    if(!steps[2]||footprint(plan,key)===footprint(after,key))continue
    next={...next,pit:{...next.pit,[key]:null},done:{...next.done,[key]:{0:steps[0],1:steps[1]}}}
   }
  }
  remember([...undo.slice(-12),s]);set(next);say(note)}
 function update(key,values,note='השינוי נשמר בדוגמה'){
  const rows=items.map(a=>a.id===key?{...a,...values}:a)
  const prev=s.done[key]||{}
  const from='ch'in values?2:'can'in values?3:1
  commit({...s,devices:rows,pit:{...pit,[key]:null},done:{...s.done,[key]:Object.fromEntries(Object.entries(prev).filter(([k])=>+k<from))}},note)
 }
 const channels=free(s,'ch'),ids=free(s,'can')
 const digital=['beam','limit'].includes(d.key)&&!d.emitter&&!d.logical
 const ports=Array.from({length:10},(_,i)=>i).filter(i=>items.every(o=>o.id===id||o.dio!==i))
 const suggestion=()=>({...(digital&&d.dio==null?{dio:ports[0]}:{}),...(powered(d)&&d.ch==null?{ch:channels[0]}:{}),...(wantsCAN(d)&&d.can==null?{can:ids[0]}:{})})
 const need=Object.keys(suggestion()).length>0
 const connect=()=>{if(!need)return;if(Object.values(suggestion()).some(x=>x==null))return say('אין מקום פנוי. יש לעבור על ההקצאות');update(id,suggestion(),'החיבורים עודכנו גם במפת התוכנה ובמשימות');dialog('');go(1)}
 const nav=()=>{if(history.length){const [t,i]=history.at(-1);open(t);pick(items.some(x=>x.id===i)?i:items[0].id);back(history.slice(0,-1))}else{open(0);pick('DFL')}}
 const [lookup,lookupChange]=useState('')
 const recommended=g=>[['k8out','module','encoder','imu','frame'],['vrm','pdh','breaker8','sb8','ORBIT_R7_PS12180FR'],['rsl','rio','vh','bus','di','led'],['ll4','range','beam']][groups.indexOf(g)]||['k8out','encoder','limit','beam']
 const selectGroup=g=>{target(g);which(recommended(g)[0]);lookupChange('');find('')}
 const showAdd=()=>{selectGroup(d.group);dialog('add')}
 const existing=['frame','module','pdh','vh','rio','sb8','breaker8','ORBIT_R7_PS12180FR'].includes(model)
 const catalog=[...new Set([...recommended(group),...Object.keys(names)])].filter(k=>[names[k],...items.filter(i=>i.key===k).map(i=>i.label),({encoder:'אנקודר',range:'מרחק',limit:'מפסק',beam:'חיישן',imu:'גירו',bus:'רשת',led:'תאורה'})[k]].join(' ').toLowerCase().includes(lookup.trim().toLowerCase()))
 const create=e=>{
  e.preventDefault()
  const f=new FormData(e.currentTarget),label=String(f.get('name')).trim()
  if(label.length<2)return say('הזינו שם ברור')
  if(modal==='group'){
   if(s.groups.includes(label))return
   commit({...s,groups:[...s.groups,label]},'המערכת נוספה לעץ');selectGroup(label);expand([...all,label]);dialog('add');return
  }
  if(items.some(a=>a.label.toLowerCase()===label.toLowerCase()))return
  if(existing)return
  if(model==='bus'&&items.some(a=>a.key==='bus'))return say('כבר קיימת רשת CANivore בדוגמה')
  const logical=!meshes[model],key='part'+s.next,part={logical,id:key,key:model,x:0,y:0,z:200+10*s.next,angle:0,group,label,extra:true,pending:!logical,panel:!logical&&!['k8out','ll4'].includes(model)}
  if(part.panel){part.z=60+Math.ceil(dims3(model)/2);outer:for(let y=-270;y<300;y+=12)for(let x=-290;x<300;x+=12){part.x=x;part.y=y;if(checks(s,part).every(t=>!t.includes('התנגשות')&&!t.includes('חריגה')&&!t.includes('סוורב')))break outer}}
  const additions=[part]
  if(model==='beam'){
   const tx={...part,id:key+'TX',label:label+' · TX',angle:180,emitter:true}
   part.label+=' · RX'
   tx.x+=45
   additions.push(tx)
  }
  commit({...s,devices:[...items,...additions],next:s.next+1},model==='beam'?'נוספו משדר ומקלט · בדקו קו ראייה':'נוסף מופע אחד לכל התצוגות');choose(key);dialog('');expand([...new Set([...all,group])]);go(logical?1:part.panel?2:0)
 }
 const tree=<><div className="line"><h3>מערכות הרובוט</h3><button aria-label="הוספת מערכת" onClick={()=>dialog('group')}>＋</button></div>
 <input type="search" placeholder="חיפוש רכיב או מערכת" value={term} onChange={e=>search(e.target.value)}/>
 {s.groups.map(g=>{const list=items.filter(a=>a.group===g&&(names[a.key]+a.label+g+a.id).toLowerCase().includes(term.toLowerCase()))
 if(term&&!list.length)return null
 const show=term||all.includes(g)
 return <div key={g} className="group"><button aria-expanded={!!show} onClick={()=>expand(show?all.filter(v=>v!==g):[...all,g])}><span>{show?'⌄':'‹'}　{g}</span><small>{list.length}</small></button>
 {show&&list.map(a=><button className={a.parent?'sub':''} key={a.id} aria-pressed={d.id===a.id} onClick={()=>{pick(a.id,true);if(tab===2&&!a.panel)go(0)}}><span>{a.label}</span><i className={issues(a).length?'warn':''}/></button>)}
 {show&&!list.length&&<button onClick={()=>{showAdd();target(g)}}>＋ הוספת רכיב</button>}</div>})}
 <button className="outline" onClick={showAdd}>＋ הוספת רכיב</button></>
 const card=<><div className="line"><small>הרכיב שבחרת</small><bdi>{d.id}</bdi></div>
 <div className="identity"><Pic k={d.key}/><div><h2><bdi>{names[d.key]}</bdi></h2><b>{d.label}</b></div></div>
 <div className="line"><span>מערכת</span><b>{d.group}</b></div>
 {d.parent&&<div className="line"><span>מכלול</span><button onClick={()=>{pick(d.parent);go(0)}}>MK4i · {d.parent} ‹</button></div>}
 {powered(d)&&<div className="line"><span>הזנה</span><bdi>{d.ch==null?'טרם חובר':'PDH · CH '+d.ch}</bdi></div>}
 {digital&&<label>DIO<select value={d.dio??''} onChange={e=>update(id,{dio:e.target.value===''?null:+e.target.value})}><option value="">ללא</option>{ports.map(k=><option key={k}>{k}</option>)}</select></label>}
 {d.logical&&d.key==='beam'&&<p>רשומה ישנה · הוסיפו זוג קרן חדש למדידה</p>}
 {d.key==='beam'&&<p>2168 · מעטפת משוערת. לאמת מרחק, קו ראייה, מתח ומשיכה.</p>}
 {d.key==='encoder'&&<p>CAD בית CANcoder · לא כולל לוח פנימי או חיווט.</p>}
 {d.logical&&d.key!=='beam'&&meshes[d.key]&&<button onClick={()=>update(id,{logical:false,panel:true,pending:true,z:60+Math.ceil(dims3(d.key)/2)})}>המרת הרשומה למודל לבדיקה</button>}
 {wantsCAN(d)&&d.id!=='pdh'&&items.some(o=>o.key==='bus'&&!o.logical)&&<label>רשת CAN<select value={d.network||'rio'} onChange={e=>update(id,{network:e.target.value})}><option value="rio">roboRIO</option>{items.filter(a=>a.key==='bus'&&!a.logical).slice(0,1).map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select></label>}
 {wantsCAN(d)&&<div className="line"><span>מזהה CAN</span><bdi>{d.can??'טרם הוגדר'}</bdi></div>}
 {plan.some(n=>!n.points&&[n.a,n.b].includes(d.id))&&<button className="warning" onClick={()=>{setFilter('selected');go(2)}}>נתיב חסום · בדיקת הלוח</button>}
 {issues(d).length>0&&<div className="warning">{issues(d).map(x=><div key={x}>{x}</div>)}</div>}
 {need?<button className="primary" onClick={()=>dialog('proposal')}>הצעת חיבורים ←</button>:<button className="primary" onClick={()=>go(tab===0?1:0)}>{tab===0?'הצגת החיבורים':'איתור ברובוט'} ←</button>}
 {d.extra&&!d.logical&&!d.panel&&<p>נתיב הלוח מסתיים בקצה הקרוב. יש לתכנן את ההמשך עד המחבר בנפרד.</p>}{d.extra&&!d.logical&&d.pending&&<p>הצבה ראשונית בלבד. בחרו ״הזזה״ במודל לפני אישור.</p>}{d.pending&&<button disabled={checks(s,d).some(x=>!x.includes('טרם נקבע חיבור רשת')&&!x.includes('מיקום התקנה טרם אושר'))} onClick={()=>update(id,{pending:false})}>אישור מיקום בדוגמה</button>}
 {d.panel&&tab!==2&&<button onClick={()=>go(2)}>מיקום על הלוח</button>}
 <button onClick={()=>go(tab===4?0:4)}>{tab===4?'חזרה למודל':'משימות ובדיקות'} · {jobs.filter(r=>r.done).length}/5</button>
 <details><summary>כרטיס הנדסי</summary><p>ממשק מכני · {d.panel?'לוח אלקטרוניקה':d.parent||d.label}</p><p>אחריות · {motor(d)?'הנעה, אלקטרוניקה ותוכנה':d.group}</p><p>מלאי · {serial||'טרם שויכה יחידה פיזית'}</p><p>מקור · {d.logical?'ללא מודל':id==='bat'?'מעטפת משוערת':'גאומטריה מקומית מופחתת'} · לבדיקה בלבד</p><p>קישור לבנייה · <bdi>G3/{d.id}</bdi></p></details>
 <button className="alertlink" onClick={()=>go(6)}>מסלולים זמינים {plan.filter(n=>n.points).length}/{plan.length} · {plan.reduce((v,n)=>v+n.mm,0)} מ״מ על הלוח · {summary.rows.filter(r=>r.stale||r.data.prior).length} למדידה חוזרת</button>
 {missing.length>0&&<button className="alertlink" onClick={()=>{pick((missing.find(x=>x.id!==id)||missing[0]).id);go(0)}}>רכיבים לבדיקה · {missing.length}</button>}</>
 const mapped=(a,k)=> <select aria-label={(k==='ch'?'PDH ':'CAN ')+a.id} value={a[k]??''} onChange={e=>update(a.id,{[k]:e.target.value===''?null:+e.target.value})}><option value="">ללא</option>{[...new Set([...free(s,k),a[k]])].filter(v=>v!=null).sort((a,b)=>a-b).map(v=><option key={v} value={v}>{k==='ch'?'CH ':''}{v}</option>)}</select>
 const cad=diff(s)
 const driver=items.find(a=>a.id==='DFL')
 function taskAction(r,i){if(r.hold||r.done)return;commit({...s,done:{...s.done,[id]:{...s.done[id],[i]:true}}},'המשימה הושלמה בתרחיש')}
 const [layer,mode]=useState('ch')
 const timeline=tab===4
 return <><header><div className="logo" dir="ltr">G3 <em>6740</em></div><b>מעבדת הרובוט</b><span>אבטיפוס מבודד</span><div className="spacer"/><small>{saved?'נשמר במכשיר':'זמני בלשונית'}</small><button disabled={!undo.length} onClick={()=>{const prior=undo.at(-1);set(prior);remember(undo.slice(0,-1));if(!prior.devices.some(a=>a.id===id))choose('DFL')}}>ביטול פעולה</button><button onClick={()=>dialog('reset')}>איפוס</button></header>
 <main><div className="hero"><div><button className="link" onClick={()=>history.length?nav():dialog('hub')}>→ {history.length?(tabs[history.at(-1)[0]]||'תיק חיווט'):'רובוט והנדסה'}</button><h1>רובוט התחרות <bdi>2027</bdi></h1></div>
 <div className="bar"><button onClick={()=>dialog('guide')}>איך מתחילים?</button><button className="primary" onClick={showAdd}>＋ הוספת רכיב</button></div></div>
 <nav>{tabs.map((t,i)=><button key={t} aria-pressed={tab===i||tab===6&&i===1} onClick={()=>go(i)}>{t}</button>)}</nav>
 <div className="mobile"><button onClick={()=>dialog('tree')}>☰ מערכות ורכיבים</button><b>{d.label}</b></div>
 <div className="grid"><aside className="tree">{tree}</aside>
 <article className={tab===0?'canvas':''}>
 {tab===0&&<Viewer routing={routing} update={update} s={s} d={d} pick={pick} go={go}/>}
 {tab===1&&<><button className="primary" onClick={()=>go(6)}>תיק חיווט לסדנה · מדידות וחישובים ←</button><h2>מפת החיבורים</h2><p>בחרו רכיב כדי לראות את החיבורים שלו. בכל רשימה מופיעים רק ערוצים פנויים והערך הנוכחי.</p>
 {d.logical&&<p>הגדרה לתכנון בלבד · לא משולב בצמה</p>}{!d.logical&&(powered(d)||wantsCAN(d))?<div className="path"><button onClick={()=>pick('pdh')}><Pic k="pdh"/>PDH</button>{powered(d)?<button className="port" onClick={()=>dialog(d.ch==null?'proposal':'ports')}>{d.ch!=null?'CH '+d.ch:'+ הזנה'}</button>:<span>·</span>}<button onClick={()=>go(0)}><Pic k={d.key}/>{d.label}</button>{wantsCAN(d)?<><button className="port" onClick={()=>dialog(d.can==null?'proposal':'ports')}>CAN {d.can??'+'}</button><button onClick={()=>go(3)}>שרשרת CAN</button></>:null}</div>:null}
 {['limit','beam','bus'].includes(d.key)&&<p>{d.key==='bus'?'USB-C · רשת CAN משנית':d.emitter?'משדר · נדרש מקור מתח מאומת':'roboRIO · DIO '+(d.dio??'—')}</p>}
 {fixed.filter(([a,b])=>a===id||b===id).map(([a,b,k])=><div className="row" key={a+b}><button onClick={()=>pick(a)}>{items.find(x=>x.id===a).label}</button><small>{k}</small><button onClick={()=>pick(b)}>{items.find(x=>x.id===b).label}</button></div>)}
 {!powered(d)&&!wantsCAN(d)&&!['limit','beam','bus'].includes(d.key)&&!fixed.some(([a,b])=>a===id||b===id)&&<p className="note">לפריט הזה אין חיבור ישיר בדוגמה. בחרו רכיב חשמלי מהרשימה.</p>}
 <div className="bar"><button aria-pressed={layer==='ch'} onClick={()=>mode('ch')}>ערוצי PDH</button><button aria-pressed={layer==='data'} onClick={()=>mode('data')}>קשרים נוספים</button></div>
 {layer==='ch'?items.filter(powered).map(a=><div key={a.id} className={'row '+(a.id===id?'active':'')}><button onClick={()=>pick(a.id)}><Pic k={a.key}/>{a.label}</button>{mapped(a,'ch')}</div>):fixed.filter(([a,b])=>a!==id&&b!==id).map(([a,b,k])=><div className="row" key={a+b}><button onClick={()=>pick(a)}>{items.find(x=>x.id===a).label}</button><small>{k}</small><button onClick={()=>pick(b)}>{items.find(x=>x.id===b).label}</button></div>)}</>}
 {tab===6&&<><button onClick={()=>go(1)}>חזרה לחיווט</button><Workshop sizes={sizes} {...{s,plan,d,commit,missing,pick,go}}/></>}
 {tab===2&&<Board routing={routing} commit={commit} {...{s,d,pick,update}}/>}
 {tab===3&&<><h2>רשת CAN · roboRIO</h2><p>מספור לדוגמה ברשת אחת. שינוי כאן מעדכן גם את מפת התוכנה. מזהים תפוסים מוסתרים.</p>
 <div className="bar"><button className="primary" onClick={()=>dialog('code')}>תצוגת תוכנה</button></div>
 {items.filter(o=>o.id==='rio'||o.key==='bus'&&!o.logical).map(o=><p dir="ltr" key={o.id}>{[o.id,...plan.filter(r=>r.type==='can'&&(items.find(t=>t.id===r.b).network||'rio')===o.id).map(r=>r.b)].join(' → ')}</p>)}
 {items.filter(wantsCAN).map(a=><div key={a.id} className={'row '+(a.id===id?'active':'')}><button onClick={()=>pick(a.id)}><Pic k={a.key}/>{a.label}</button><bdi>{a.id}</bdi>{mapped(a,'can')}</div>)}</>}
 {timeline&&<><h2>תוכנית עבודה · {d.label}</h2><button className="link" onClick={()=>dialog('pit')}>רשימת הפיט</button><p>שבוע הקיקאוף · ינואר 2027 · סמנו שלבים שהושלמו בתרגיל. משימה תלויה נפתחת אחרי השלמת קודמותיה.</p>
 {jobs.map((r,i)=><section key={r.id}><div className="row"><div><b>{r.title}</b><p>{r.assignee_id} · {r.date||'ממתין לתכנון'}</p></div>
 <button disabled={r.done||r.hold} onClick={()=>taskAction(r,i)}>{r.done?'✓ הושלם':r.hold?'בהמתנה':'סימון ביצוע'}</button></div>
 <div dir="ltr" className="track"><div style={{marginLeft:((r.start||20828)-Date.parse('2027-01-10')/86400000)*12+'%',width:i===1?'24%':'12%',background:r.done?'#00997b':r.hold?'#adbac8':'#db006e'}}/></div>
 {r.hold&&<small>{[...r.before].map(a=>jobs.find(t=>t.id===a)).filter(a=>!a.done).map(a=>a.title).concat(i>=2?issues(d):[]).join(' · ')}</small>}</section>)}
 <section className="kit"><h3>בנייה ומלאי · יחידה פיזית</h3><p>שורת בנייה <bdi>G3/{id}</bdi> · כמות 1 · {serial||'ללא שיוך'}</p>
 <select aria-label="יחידה מהמלאי" value="" onChange={e=>install(e.target.value)}><option value="">{serial?'החלפת יחידה ובדיקה חוזרת':'בחירה ממלאי התרגיל'}</option>{units.concat([d.key.toUpperCase()+'-QA-SPARE']).filter(v=>!Object.values(stock).includes(v)).map(v=><option key={v}>{v}</option>)}</select>
 <details><summary>היסטוריית התקנות</summary>{(s.replacements||[]).filter(a=>a.id===id).map((a,i)=><p dir="ltr" key={i}>{a.old||'—'} → {a.unit}</p>)}</details>
 </section><div className="note">{ready?'נמסר לפיט בדוגמה · '+serial:passed?(serial?'הבדיקות הושלמו':'לבחירת יחידה לפני מסירה'):'יש להשלים את הבדיקות לפני מסירת הרכיב'}</div>
 <button disabled={!passed||!serial||ready} onClick={()=>commit({...s,pit:{...pit,[id]:serial}},'הכרטיס מופיע ברשימת הפיט')}>מסירת הרכיב לפיט</button> <button onClick={()=>dialog('pit')}>רשימת הפיט</button></>}
 {tab===5&&<><h2>בדיקת שינוי מ־Onshape</h2><p>תרחיש מדומה · התקבלה גרסה חדשה לתושבת מנוע ההנעה הקדמי השמאלי. אין חיבור לחשבון שלכם.</p>
 <section><bdi>MK4i / Drive FL　 V{s.rev} → V{s.rev+1}</bdi><h3>{cad.length} רכיבים מושפעים ישירות</h3>
 <button onClick={()=>{pick('DFL');go(0)}}>איתור מנוע FL בתלת־ממד</button>
 <p>זהות המנוע והקצאת הערוצים נשמרות. יש לבצע שוב סקירת CAD, הרכבה, חיווט ואינטגרציה. בדיקת התוכנה נשארת אם הושלמה.</p>
 <button className="primary" onClick={()=>dialog('cad')}>סקירה ואישור שינוי</button></section>
 <h3>היסטוריית החלטות</h3>{!s.history.length?'טרם אושרו שינויים':s.history.map(x=><p key={x.rev}>גרסה {x.rev} · {x.count} אישורי ביצוע נשמרו בהיסטוריה · {x.label}</p>)}</>}
 </article><aside className="card">{card}</aside></div>
 <footer>G3 · נתוני תרגול בלבד. החיבורים, הערוצים והמיקומים להמחשה. אין להשתמש בהם כהוראות התקנה או חיווט.</footer></main>
 {modal&&<dialog ref={editor} onCancel={()=>dialog('')}><div className="line"><h2>{{pit:'רשימת הפיט · תרגיל',hub:'רובוט והנדסה',ports:'עריכת חיבור',add:'הוספת רכיב',group:'מערכת חדשה',cad:'אישור בדוגמה',code:'מפת חומרה לתוכנה',tree:'בחירת רכיב',reset:'איפוס הדוגמה',proposal:'הצעת חיבורים',guide:'מסלול ניסיון קצר'}[modal]}</h2><button aria-label="סגירה" onClick={()=>dialog('')}>×</button></div>
 {modal==='pit'&&<><p>רק רכיבים שנמסרו והבדיקות שלהם בתוקף מופיעים כאן.</p>
 {items.filter(a=>pit[a.id]&&!issues(a).length&&tasks(s,a).every(r=>r.done)).map(a=><button key={a.id} className="row" onClick={()=>{pick(a.id,true);go(0)}}>{a.label} · {pit[a.id]} · CAN {a.can??'—'} · CH {a.ch??'—'}</button>)}
 <button onClick={()=>dialog('')}>חזרה לבדיקות</button></>}
 {modal==='hub'&&<><p>רובוט התחרות · 2027 · גרסה {s.rev}</p><div className="catalog">{tabs.map((t,i)=><button key={t} onClick={()=>{dialog('');go(i)}}>{t}</button>)}</div><h3>ממתינים לטיפול</h3>{missing.map(a=><button className="row" key={a.id} onClick={()=>{pick(a.id,true);go(0)}}>{a.label} · {issues(a).join(' / ')}</button>)}{!missing.length&&<p>אין חוסרים בהקצאות שנבדקו. נדרש אימות פיזי.</p>}</>}
 {modal==='tree'&&tree}
 {modal==='guide'&&<><ol><li>בחרו את מנוע ההנעה FL. הוא מסומן בוורוד.</li><li>אשרו הצעת חיבורים. עברו לרשת CAN ופתחו את תצוגת התוכנה.</li><li>הזיזו את הרדיו בלוח הפיזי וחזרו למודל.</li><li>סמנו משימות ובדקו מה משתנה לאחר אישור גרסת CAD חדשה.</li></ol><button className="primary" onClick={()=>{pick('DFL',true);go(0)}}>בחירת מנוע FL</button></>}
 {modal==='ports'&&<><p>בחירת ערוץ מעדכנת את כל התצוגות</p>{powered(d)&&<label>PDH {mapped(d,'ch')}</label>} {wantsCAN(d)&&<label>CAN {mapped(d,'can')}</label>}<button className="primary" onClick={()=>dialog('')}>סיום</button></>}
 {modal==='proposal'&&<><h3>{d.label} · {names[d.key]}</h3><p>ההצעה משתמשת בכתובות פנויות בתרגיל בלבד. יש לבדוק התאמה חשמלית בפועל.</p>{Object.entries(suggestion()).map(([k,v])=><div className="row" key={k}>{k==='ch'?'ערוץ PDH':k==='dio'?'DIO':'מזהה CAN'}<b>{v??'אין מקום'}</b></div>)}<button className="primary" onClick={connect}>אישור ועדכון בכל התצוגות</button></>}
 {modal==='reset'&&<><p>להחזיר את תרחיש G3 למצב ההתחלתי? השינויים המקומיים בדוגמה יימחקו.</p><button onClick={()=>{set(seed());choose('DFL');remember([]);dialog('');open(0);back([]);search('');setFilter('all');expand([groups[0]])}}>איפוס והתחלה מחדש</button></>}
 {modal==='cad'&&<><p>החלפת גרסה בתרגיל תפתח מחדש את הבדיקות שהושפעו. לא ייווצר מנוע נוסף.</p><button className="primary" onClick={()=>{
 const prior=s.done.DFL||{};commit({...s,rev:s.rev+1,pit:{...pit,DFL:null},history:[{rev:s.rev,count:Object.keys(prior).length,prior,label:driver.label},...s.history],done:{...s.done,DFL:prior[3]?{3:true}:{}}},'הגרסה עודכנה');choose('DFL');dialog('');go(4)}}>אישור ומעבר למשימות</button></>}
 {modal==='code'&&<><p>המחשה בלבד · לא נכתב קוד לרובוט</p><pre dir="ltr">{JSON.stringify(Object.fromEntries(items.filter(wantsCAN).map(a=>[a.id,{CAN:a.can??null,PDH:a.ch??null,network:a.network||'rio'}])),null,2)}</pre></>}
 {['add','group'].includes(modal)&&<form key={modal} onSubmit={create}>{modal==='add'&&<><label>שיוך למערכת<select value={group} onChange={e=>selectGroup(e.target.value)}>{s.groups.map(g=><option key={g}>{g}</option>)}</select></label>
 <input type="search" aria-label="חיפוש בקטלוג" placeholder="חיפוש בכל הקטלוג · CAN, מנוע, מצלמה…" value={lookup} onChange={e=>{lookupChange(e.target.value);which('')}}/>
 <small>{lookup?'תוצאות חיפוש':'מומלצים למערכת בראש הרשימה · כל הקטלוג'} · {catalog.length}</small>
 <div className="catalog choices" key={group+lookup}>{catalog.map(k=><button key={k} type="button" aria-pressed={model===k} onClick={()=>which(k)}><Pic k={k}/><bdi>{names[k]}</bdi></button>)}</div>
 {!catalog.length&&<p>אין דגם מתאים. נסו שם באנגלית או חלק ממספר הדגם.</p>}
 {existing&&<><p>כבר מותקן בדוגמה · בחרו לאיתור בלי ליצור כפילות</p>{items.filter(a=>a.key===model).map(a=><button type="button" key={a.id} onClick={()=>{dialog('');pick(a.id,true);go(0)}}>{a.label}</button>)}</>}
 {model&&!existing&&<b>{names[model]} · {meshes[model]?'מופע חדש':'רשומת תכנון ללא מודל וחיווט פיזי'}</b>}</>}
 {(modal==='group'||model&&!existing)&&<><label>שם ייחודי<input name="name" required minLength={2} maxLength={38} placeholder={modal==='add'?'לדוגמה מנוע איסוף':'לדוגמה איסוף'} onChange={e=>find(e.target.value.trim())}/></label>
 {(modal==='group'?s.groups:items.map(a=>a.label)).some(v=>v.toLowerCase()===query.toLowerCase())&&<p className="warning">השם כבר קיים. בחרו שם אחר או פתחו את הרכיב הקיים.</p>}<button className="primary">{modal==='add'?'הוספה לרובוט':'יצירה ובחירת רכיב'}</button></>}</form>}
 </dialog>}
 {message&&<div className="toast" role="status">{message}</div>}</>
}
function dims3(k){return Math.ceil(meshes[k].boundingBox.getSize(new T.Vector3()).z*1000)}
createRoot(document.getElementById('root')).render(<App/>)
