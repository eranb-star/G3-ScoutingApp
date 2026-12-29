import * as T from 'three'
import {stockGeometry,worldMatrix} from '../lib/robotStudioGeometry'
import {activeOption} from '../lib/robotStudio'
import {makePlan,colors} from './routes.mjs'
import {analyze} from './workshop.mjs'

export const roles={deck:'לוח אלקטרוניקה · מישור XY מקומי',block:'שטח שמור',bat:'PS-12180FR',sb:'SB50',main:'120A',pdh:'REV PDH',rio:'roboRIO 2',radio:'VH-109',vrm:'VRM',rsl:'RSL',front:'Limelight 4 · AUX1',back:'Limelight 4 · AUX2',k8out:'Kraken X60',encoder:'CANcoder',imu:'Pigeon 2',di:'CANdi',range:'CANrange',led:'CANdle',bus:'CANivore',limit:'Limit switch'}
const keys={bat:'ORBIT_R7_PS12180FR',sb:'sb8',main:'breaker8',radio:'vh',front:'ll4',back:'ll4'}
const powered=['radio','rio','vrm','front','back','k8out','encoder','imu','di','range','led']
const can=['pdh','k8out','encoder','imu','di','range','led']
const repeat=['k8out','encoder','di','range','led','limit','block']
export const suggest={'darwin-kraken-x60':'k8out','darwin-radio':'radio','darwin-breaker':'main'}
const round=n=>Math.round(n*1000)/1000
const mm=v=>v.toArray().map(n=>round(n*1000))
import {origin} from './revision'
export {origin}
export function assign(scene,bindings,id,role){
 const part=activeOption(scene).parts.find(p=>p.id===id)
 if(!part||!Object.hasOwn(roles,role))throw Error('בחרו חלק ותפקיד')
 const existing=bindings.find(r=>r.id===id)
 if(existing?.role===role)return bindings.map(b=>b===existing?{...b,identity:origin(scene,part)}:b)
 const rest=bindings.filter(r=>r.id!==id)
 if(!repeat.includes(role)&&rest.some(x=>x.role===role))throw Error('התפקיד כבר משויך. הסירו את השיוך הקודם תחילה.')
 const base={id,role,identity:origin(scene,part)}
 for(const [k,start,count,required] of [['ch',0,20,powered.includes(role)],['can',1,40,can.includes(role)],['dio',0,10,role==='limit']]){
  if(!required)continue
  base[k]=Array.from({length:count},(_,i)=>i+start).find(n=>rest.every(r=>r[k]!==n))
  if(base[k]==null)throw Error('אין ערוץ פנוי · '+k)
 }
 return [...rest,base]
}
function box(part,assets){
 if(part.shape){
  const g=stockGeometry(part.shape)
  try{g.computeBoundingBox();return g.boundingBox.clone()}finally{g.dispose()}
 }
 const asset=assets.get(part.assetId)
 if(!asset)return
 return new T.Box3().setFromObject(asset)
}
export function buildHarness(scene,assets,draft){
 const {bindings}=draft,option=activeOption(scene)
 const parts=new Map(option.parts.map(p=>[p.id,p]))
 const problems=[],empty={lines:[],problems}
 const deck=bindings.find(r=>r.role==='deck')
 if(!deck)return {...empty,problems:['בחרו לוח בסצנה ושייכו אותו למישור החיווט']}
 const resolved=[]
 for(const bind of bindings){
  const p=parts.get(bind.id),asset=scene.assets.find(x=>x.id===p?.assetId)
  if(!p||origin(scene,p)!==bind.identity||p.reference||p.nonvisual||p.group||asset?.kind==='onshape'&&(!asset.snapshotId||!asset.sourceId||!['complete','unverified'].includes(asset.coverage))){
   problems.push((p?.name||bind.role)+' · מקור חסר, חלקי או השתנה. נדרש שיוך מחדש');continue
  }
  const bounds=box(p,assets)
  if(!bounds||bounds.isEmpty()){problems.push(p.name+' · הגאומטריה אינה זמינה');continue}
  resolved.push({bind,p,bounds,matrix:worldMatrix(option.parts,p.id)})
 }
 if(problems.length)return empty
 const root=resolved.find(x=>x.bind===deck)
 const mid=root.bounds.getCenter(new T.Vector3())
 mid.z=root.bounds.max.z-.058
 const deckPose=root.matrix.clone().multiply(new T.Matrix4().makeTranslation(mid.x,mid.y,mid.z))
 const worldToDeck=deckPose.clone().invert()
 const [w,h]=mm(root.bounds.getSize(new T.Vector3()))
 if(![w,h].every(x=>Number.isFinite(x)&&x>10))return {...empty,problems:['מידות לוח לא תקינות']}
 const devices=[],zones=[]
 const mapped=new Set(bindings.map(b=>b.id))
 for(const part of parts.values()){
  if(mapped.has(part.id)||part.reference||part.nonvisual||part.group)continue
  const bb=box(part,assets)
  if(!bb||bb.isEmpty()){problems.push(part.name+' · חסרה גאומטריה לבדיקה');continue}
  bb.applyMatrix4(worldToDeck.clone().multiply(worldMatrix(option.parts,part.id)))
  if(bb.max.z<=.058||bb.min.z>.064)continue
  const [x,y]=mm(bb.getCenter(new T.Vector3())),[width,height]=mm(bb.getSize(new T.Vector3()))
  if(Math.abs(x)<(w+width)/2&&Math.abs(y)<(h+height)/2)zones.push({x,y,w:width,h:height})
 }
 for(const {bind,p,bounds,matrix} of resolved){
  if(bind===deck)continue
  const m=worldToDeck.clone().multiply(matrix)
  const b=bounds.clone().applyMatrix4(m)
  const [x,y,z]=mm(b.getCenter(new T.Vector3())),size=mm(b.getSize(new T.Vector3()))
  const role=bind.role
  if(role==='block'){zones.push({x,y,w:size[0],h:size[1]});continue}
  const parent=parts.get(p.parent)
  const swerve=role==='k8out'&&parent&&scene.assets.some(a=>a.id===parent.assetId&&a.catalogueId==='g3-v1-module')
  const edge=swerve&&(Math.abs(x)-size[0]/2>w/2||Math.abs(y)-size[1]/2>h/2)
  if(!edge&&(Math.abs(x)+size[0]/2>w/2||Math.abs(y)+size[1]/2>h/2||b.min.z<.056))problems.push(p.name+' · רכיב מחוץ ללוח או מתחת למישור')
  const yaw=Math.atan2(m.elements[1],m.elements[0])*180/Math.PI
  const cardinal=Math.abs(m.elements[10]-1)<1e-6&&Math.abs(yaw/90-Math.round(yaw/90))<1e-5
  const id=repeat.includes(role)?'studio-'+p.id:role
  devices.push({...bind,edge,identity:JSON.stringify([deck.identity,bind.identity]),approved:[deck,bind].map(r=>[r.identity,...(Array.isArray(r.reviewedSources)?r.reviewedSources:[])]),id,partId:p.id,key:keys[role]||role,label:p.name,x,y,z,pose:m.elements.map(v=>Math.round(v*1e7)/1e7),bounds:size,angle:cardinal?Math.round(yaw/90)*90:0,panel:true,boxAligned:!cardinal})
 }
 if(problems.length)return empty
 for(const d of devices){
  for(const o of devices.slice(devices.indexOf(d)+1)){
   if(['x','y','z'].every((axis,i)=>Math.abs(d[axis]-o[axis])<(d.bounds[i]+o.bounds[i])/2))problems.push(d.label+' · חפיפה עם '+o.label)
  }
 }
 if(problems.length)return empty
 const s={...draft,devices,zones,deck:{w,h}}
 const plan=makePlan(devices,d=>d.bounds,6,zones,{w,h})
 const report=analyze(s,plan,{})
 if(devices.some(d=>d.edge))problems.push('MK4i · הניתוב עד שפת הלוח בלבד. מדדו גם את ההמשך למנועים ואת רזרבת התנועה.')
 for(const {p} of resolved){
  const source=scene.assets.find(a=>a.id===p.assetId)
  if(source?.kind==='onshape'&&source.coverage==='unverified')problems.push(p.name+' · Onshape · שלמות המודל טרם אומתה')
 }
 if(w>610||h>600)problems.push('הניתוב מוגבל למרכז הלוח · 610 × 600 מ״מ')
 if(option.parts.some(p=>!mapped.has(p.id)&&!p.reference&&!p.group&&!p.nonvisual))problems.push('עומסים מחושבים רק לרכיבים משויכים. חלקים אחרים במישור הכבל נשמרים כמכשולים.')
 for(const role of ['bat','sb','main','pdh','rio'])if(!bindings.some(r=>r.role===role))problems.push('חסר שיוך · '+roles[role])
 const lines=report.rows.flatMap(r=>{
  if(!r.points)return []
  const path=r.xyz||r.points.map(([x,y])=>[x,y,61])
  return [{color:colors[r.type],points:path.map(q=>new T.Vector3(...q).multiplyScalar(.001).applyMatrix4(deckPose).toArray())}]
 })
 return {lines,problems,s,plan,report}
}
