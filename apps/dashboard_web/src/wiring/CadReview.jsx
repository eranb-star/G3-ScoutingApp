import React,{useEffect,useRef,useState,useMemo} from 'react'
import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {renderData} from '../../prototype/model'
import {planLab} from '../../prototype/auto'
import {intrusion,suggest} from './cadDetour'
import './cadReview.css'

function Model({view,route,focus,problem,mode,wide}){
 const ref=useRef(null),refRenderer=useRef(null)
 useEffect(()=>()=>{refRenderer.current?.dispose();refRenderer.current=null},[])
 useEffect(()=>{
  const host=ref.current,scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.005,25)
  const renderer=refRenderer.current??(refRenderer.current=new T.WebGLRenderer({antialias:true}))
  renderer.setClearColor(0x102033)
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
  host.appendChild(renderer.domElement)
  const orbit=new OrbitControls(camera,renderer.domElement)
  camera.up.set(0,0,1)
  const sun=new T.DirectionalLight(0xffffff,2.2)
  sun.position.set(1,-2,4)
  scene.add(sun,new T.HemisphereLight(0xffffff,0xafbdda,2.1))
  const stage=renderData(view.state,'',true,view.plan.rows,'all')
  for(const p of stage.scene.options[0].parts){
   const model=stage.assets.get(p.assetId)
   model.position.fromArray(p.position)
   model.rotation.set(...p.rotation)
   scene.add(model)
  }
  const cyan=new T.MeshStandardMaterial({color:0x16bcc8,transparent:true,opacity:wide?.93:.44})
  if(view.object){
   const obj=view.object.clone()
   obj.traverse(x=>{if(x.isMesh)x.material=cyan})
   const holder=new T.Group()
   holder.add(obj);holder.position.fromArray(view.part.position);holder.rotation.set(...view.part.rotation)
   scene.add(holder)
  }
  const bounds=new T.Box3().setFromObject(scene)
  const vec=p=>new T.Vector3(...p).multiplyScalar(.001)
  const hot=mode==='after'&&problem
  const color=hot?0xff344e:mode==='alt'?0x51ffc8:0xffdb57
  const paint=new T.MeshBasicMaterial({color,transparent:true,depthTest:false,depthWrite:false})
  const mark=(shape,pos)=>{const m=new T.Mesh(shape,paint);m.renderOrder=20;if(pos)m.position.copy(pos);scene.add(m);return m}
  const points=route?.xyz?.map(vec)||[]
  for(let i=1;i<points.length;i++){
   const d=points[i].clone().sub(points[i-1])
   if(!d.length())continue
   const m=mark(new T.CylinderGeometry(.003,.003,d.length(),10),points[i].clone().lerp(points[i-1],.5))
   m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())
  }
  for(const p of points.length?[points[0],points.at(-1)]:[])mark(new T.SphereGeometry(.006,16,10),p)
  if(hot&&focus){
   const ring=mark(new T.TorusGeometry(.022,.0026,10,48),vec(focus))
   ring.renderOrder=21
   const halo=new T.Mesh(new T.SphereGeometry(.036,24,18),new T.MeshBasicMaterial({color,transparent:true,opacity:.23,depthTest:false,depthWrite:false}))
   halo.position.copy(ring.position);halo.renderOrder=19;scene.add(halo)
  }
  const zoom=!wide&&focus
  orbit.target.copy(zoom?vec(focus):bounds.getCenter(new T.Vector3()))
  const resize=()=>{
   const w=host.clientWidth,h=host.clientHeight
   if(!w||!h)return
   renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
   const dist=(zoom ? .56:bounds.getSize(new T.Vector3()).length()*1.34)/Math.min(1,camera.aspect)
   camera.position.copy(orbit.target).addScaledVector(new T.Vector3(.35,-.7,1.55).normalize(),dist)
   orbit.update();draw()
  }
  function draw(){renderer.render(scene,camera)}
  const observer=new ResizeObserver(resize)
  observer.observe(host);orbit.addEventListener('change',draw);resize()
  let frame
  if(hot&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const start=performance.now()
   function pulse(t){const dt=t-start;paint.opacity=dt>4200?1:.72+.28*Math.cos(dt*.005);draw();if(dt<4200)frame=requestAnimationFrame(pulse)}
   frame=requestAnimationFrame(pulse)
  }
  return ()=>{cancelAnimationFrame(frame);observer.disconnect();orbit.dispose()
   scene.traverse(x=>{if(x.material===paint||x.renderOrder===19){x.geometry.dispose();x.material.dispose()}})
   cyan.dispose();renderer.renderLists.dispose();renderer.domElement.remove()}
 },[view,route,focus,problem,mode,wide])
 return <div className="cr-model" ref={ref}/>
}

export default function CadReview({before,after,pick}){
 const [mode,set]=useState('after'),[wide,all]=useState(false),[selected,choose]=useState('')
 const pair=useMemo(()=>[before,after].map(v=>({...v,plan:planLab(v.state)})),[before.state,after.state,before.object,after.object])
 const [a,b]=pair
 const prior=r=>a.plan.rows.find(x=>x.uid===r.uid)
 const blocked=b.plan.rows.filter(r=>!r.xyz)
 const risks=b.plan.rows.filter(r=>intrusion(r,b.state.cadZones))
 const problems=[...blocked,...risks]
 const changed=b.plan.rows.filter(r=>r.xyz&&prior(r)?.xyz&&prior(r).mm!==r.mm)
 const options=[...problems,...changed.filter(r=>!problems.includes(r))]
 const r=options.find(r=>r.uid===selected)||options[0]
 const old=r&&prior(r),problem=problems.includes(r)
 const alt=useMemo(()=>suggest(b.state,b.plan,r),[b,r])
 const view=mode==='before'?a:mode==='alt'&&alt?{...b,...alt}:b
 const route=mode==='alt'?alt?.row:mode==='before'?old:r?.xyz?r:old
 const focus=useMemo(()=>intrusion(r?.xyz?r:old,b.state.cadZones)||r?.ends?.[0]?.world,[b,r,old])
 const title=x=>x.uid==='can|SFR|EFR'?pick('Front right · steering motor to CANcoder','קדמי ימני · כבל CAN ממנוע ההיגוי לאנקודר'):[x.tag,b.plan.by[x.a]?.label,b.plan.by[x.b]?.label].join(' · ')
 const stats=view.plan.rows
 const delta=stats.filter(x=>x.xyz&&prior(x)?.xyz&&prior(x).mm!==x.mm).length
 const btn=(k,t)=><button aria-pressed={mode===k} onClick={()=>{set(k);all(false)}}>{t}</button>
 return <div className="cr">
  <div className="cr-scene">
   <Model {...{view,route,focus,problem,mode,wide}}/>
   <b>{view.name} · {view.plan.rows.filter(x=>x.xyz).length}/{view.plan.rows.length} {pick('routed','מסלולים')}</b>
   {focus&&<button onClick={()=>all(!wide)}>{wide&&focus?pick('Focus on cable','מיקוד בכבל'):pick('Full robot','כל הרובוט')}</button>}
  </div>
  <div className="cr-panel">
   <nav>{btn('before',pick('Before','לפני'))}{btn('after',pick('After','אחרי'))}{alt&&btn('alt',pick('Try detour','הצגת מעקף'))}</nav>
   <div aria-live="polite">
   <h3>{mode==='before'?pick('Original route','לפני ההחלפה'):mode==='alt'?pick('Proposed route only','מעקף מוצע לבדיקה'):blocked.includes(r)?pick('No route found','אין מעבר פנוי לכבל'):problem?pick('Check clearance','בדקו מרווח ליד המכלול'):pick('Routing calculated','החיווט חושב מחדש')}</h3>
   {r&&<strong>{title(r)}</strong>}
   <p>{mode==='alt'?pick('Mint shows the proposal. Check mounts, bend radius, moving parts and shared terminals.','בטורקיז בהיר מוצג הנתיב המוצע. בדקו את הפיצול במחבר, מרווח מתחת ללוח, כיפוף ותנועת המודול. ההצעה אינה נשמרת בטיוטה.'):mode==='before'?pick('Yellow marks the previous cable.','בצהוב מסומן המסלול הקודם.'):problem?intrusion(route,b.state.cadZones)?pick('The red cable enters the projected CAD clearance. Check its height and anchors.','הכבל האדום נכנס למרווח השמור למכלול במבט על. הטבעת מסמנת היכן לבדוק גובה ועיגון.'):pick('Check access at the connector.','בדקו את הגישה למחבר המסומן.'):pick('Verify clearances on the robot.','בדקו מרווחים על הרובוט.')}</p>
   {route?.xyz&&<b>{mode==='after'&&!r?.xyz?pick('Previous path','המסלול הקודם'):pick('Estimated length','אורך משוער')} · {route.mm} {pick('mm','מ״מ')}</b>}
   {blocked.includes(r)&&!alt&&<p>{pick('No verified detour. Check connector or part placement.','לא נמצא מעקף בבדיקות. בדקו שינוי מיקום המחבר או המכלול.')}</p>}
   </div>
   <p>{pick('Blocked','ללא מסלול')} {stats.filter(x=>!x.xyz).length} · {pick('Check clearance','לבדיקת מרווח')} {stats.filter(x=>intrusion(x,view.state.cadZones)).length} · {pick('Lengths changed','אורכים שהשתנו')} {delta}</p>
   {options.length>1&&<label>{pick('Inspect another cable','בדיקת כבל נוסף')}<select value={r.uid} onChange={e=>{choose(e.target.value);set('after');all(false)}}>{options.map(x=><option key={x.uid} value={x.uid}>{blocked.includes(x)?'✕ ':risks.includes(x)?'⚠ ':'↔ '}{title(x)}</option>)}</select></label>}
  </div>
 </div>
}
