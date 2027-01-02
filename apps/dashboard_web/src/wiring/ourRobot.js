import {Box3, Group, Vector3} from 'three'
import {deckEntry} from './routes.mjs'
import {compatible} from './harnessScene'
import {newPart} from '../lib/robotStudio'
import {loadUpload} from '../lib/robotStudioGeometry'
import {renderData,cadEnvelope,sizes} from '../../prototype/model'

// Each plan creates new row identities on movement. Studio clones these assets before display.
const wireCache=new WeakMap()
export const reviewName='D · Q70 · תכנון חיווט בלבד'
export function sources(doc){
 const unique=items=>items.length===1?items[0]:null
 const wiring=unique(doc.options.filter(o=>o.name===reviewName&&compatible(o)))
 const model=unique(doc.options.filter(o=>o.name==='C'))?.parts.filter(p=>p.name==='Q70-43-overlaps-review-only.glb')
 const asset=doc.assets.find(a=>a.id===unique(model||[])?.assetId)
 if(!wiring||!asset||asset.kind!=='upload'||asset.format!=='glb'||asset.nodePath?.length)throw Error('לא נמצאה התאמה חד־משמעית בין ההרכבה לחיווט בגרסה זו')
 const {state,ids}=wiring.g3Harness
 if(new Set(state.devices.map(d=>ids[d.id])).size!==state.devices.length||state.devices.some(d=>!wiring.parts.some(p=>p.id===ids[d.id])))throw Error('חסר שיוך רכיב בתכנון')
 return {asset,state}
}
// Q70 registration from native70, in metres. Use the immutable GLB datum,
// never the presentation transform or the old static cable asset.
export const datum=[-.00000932486,.01278831,.08328819]
const ports={pickup:[239.99,627.01,225.35],feed:[-308.51,434.79,205.33],deploy:[155.2,79.78,233.11],lip:[-308.51,243.69,380.34]}
export function combine(root,original){
 const state=structuredClone(original)
 const mapped=new Map([['57:102','bat']])
 for(const d of state.devices.filter(d=>d.q70Source)){
  if(mapped.has(d.q70Source))throw Error('קיים שיוך מכני כפול')
  mapped.set(d.q70Source,d.id)
 }
 if(mapped.size!==8)throw Error('נדרשת התאמת מנועי Q70')
 const items=[],seen=new Set()
 root.updateMatrixWorld(true)
 root.traverse(mesh=>{
  if(!mesh.isMesh)return
  const tag=mesh.userData.q70, key=tag?.id
  if(!key||seen.has(key))throw Error('זיהוי חלקים חסר או כפול')
  seen.add(key)
  const id=mapped.get(key)
  const group=key.startsWith('70:')?'intake':key.startsWith('support:')?'support':'base'
  const center=new Box3().setFromObject(mesh).getCenter(new Vector3()).toArray().map((v,i)=>(v+datum[i])*1000)
  if(id){
   const device=state.devices.find(d=>d.id===id)
   if(!device)throw Error('רכיב חסר')
   if(id==='bat')Object.assign(device,{x:center[0],y:center[1],z:center[2]})
   else if(Math.hypot(...center.map((v,i)=>v-device['xyz'[i]]))>1)throw Error('מיקום המנוע השתנה. נדרשת התאמת ההרכבה')
   if(ports[id]){
    state.ports??={}
    for(const role of ['power','can:in','can:out']){
     const k=id+':'+role
     state.ports[k]??={local:ports[id].map((v,i)=>v-device['xyz'[i]]),source:'מרכז מעטפת מחבר משוער'}
    }
   }
  }
  items.push({key,id,group,mesh,box:new Box3().setFromObject(mesh).translate(new Vector3(...datum)),review:!!tag.volumeReview?.length})
 })
 if(items.length!==614||[...mapped.keys()].some(k=>!seen.has(k)))throw Error('חסרים חלקים בגרסת ההרכבה')
 // Edge of the routing grid next to the rear pack. Not connector coordinates.
 for(const d of state.devices){
  if(d.id==='bat')d[deckEntry]={feed:[110,-285],return:[-110,-285]}
  if(d.id==='back')d[deckEntry]={power:[-115,-300],signal:[-125,-300]}
 }
 const part=i=>items.find(m=>m.key==='57:'+i)
 for(const {id,mesh,key} of items.filter(i=>i.id)){
  const d=state.devices.find(o=>o.id===id)
  const box=new Box3().setFromObject(mesh,true).translate(new Vector3(...datum))
  const size=box.getSize(new Vector3()).multiplyScalar(1000).toArray()
  d[cadEnvelope]={size}
  d.bounds=size
  if(['70:deployKraken','70:feed_motor','70:motor'].includes(key)){
   const mount=box.getCenter(new Vector3()).multiplyScalar(1000).toArray()
   d[cadEnvelope].mount=mount
   d[deckEntry]={
    deploy:{power:[305,80],incoming:[305,70],outgoing:[305,90]},
    feed:{power:[-125,300],incoming:[-135,300],outgoing:[-115,300]},
    pickup:{power:[125,300],incoming:[115,300],outgoing:[135,300]}
   }[id]
  }
 }
 registerDeck(state,part,102,317,[['EFR',438,1,-1],['EBR',243,-1,-1],['EFL',2,1,1],['EBL',372,-1,1]])
 const back=state.devices.find(d=>d.id==='back')
 if(back){
  back.z=Math.max(back.z,Math.ceil(part(102).box.max.z*1000)+42)
  back.raisedForPack=true
 }
 return {state,items,mapped:new Set(mapped.values())}
}
export async function readOriginal(glb){
 // Occurrence numbers and registration are specific to this exact private export.
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',glb)),n=>n.toString(16).padStart(2,'0')).join('')
 if(hash!=='f028ec31bda55e6581b0d7dbb72a48e4158a8ef0f846d66b50df86e890011380')throw Error('קובץ המקור השתנה. יש לאמת את שיוכי הרכיבים לפני הצגת החיווט.')
 return loadUpload(glb,'glb',1,true)
}
// Minimum Y of the actual tilted battery below the top of the rear rail.
// Include edge intersections, not just the vertices below the cutting plane.
function rearAtRail(mesh,z){
 const {index,attributes}=mesh.geometry
 const point=i=>new Vector3().fromBufferAttribute(attributes.position,index.getX(i)).applyMatrix4(mesh.matrixWorld).add(new Vector3(...datum)).multiplyScalar(1000)
 let rear=Infinity
 for(let i=0;i<index.count;i+=3){
  const tri=[point(i),point(i+1),point(i+2)]
  for(let j=0;j<3;j++){
   const a=tri[j],b=tri[(j+1)%3]
   if(a.z<=z)rear=Math.min(rear,a.y)
   if((a.z<=z)!==(b.z<=z))rear=Math.min(rear,a.y+(b.y-a.y)*(z-a.z)/(b.z-a.z))
  }
 }
 if(!Number.isFinite(rear))throw Error('חתך מצבר חסר')
 return rear
}
function registerDeck(state,part,batteryId,railId,plates){
 const bat=state.devices.find(d=>d.id==='bat'),rail=part(railId).box
 if(Math.abs(rail.max.y*1000+305)>.1)throw Error('מיקום הקורה השתנה')
 bat[cadEnvelope].rearAtRail=rearAtRail(part(batteryId).mesh,rail.max.z*1000+.1)
 // Concentric steering bores measured in the four registered MK4i plates.
 for(const [id,i,sx,sy] of plates){
  const d=state.devices.find(d=>d.id===id),plate=part(i)
  if(d?.key!=='encoder'||!plate.mesh.name.includes('MK4i'))throw Error('חסר שיוך מקודד')
  const points=plate.mesh.geometry.attributes.position
  const arc=new Set()
  for(let j=0;j<points.count;j++){
   const p=new Vector3().fromBufferAttribute(points,j).applyMatrix4(plate.mesh.matrixWorld).add(new Vector3(...datum)).multiplyScalar(1000)
   const x=p.x-sx*293.3,y=p.y-sy*258.3
   if(Math.abs(Math.hypot(x,y)-12.35)<.3)arc.add(Math.floor(Math.atan2(y,x)*4/Math.PI))
  }
  if(arc.size<8)throw Error('מרכז הקדח של המקודד אינו תואם לשרטוט')
  Object.assign(d,{x:sx*293.3,y:sy*258.3,z:plate.box.max.z*1000+sizes.encoder[2]/2})
  if(id==='EBR')d[deckEntry]={power:[-180,-140]}
 }
}
export function originalAssembly(root,proposal){
 const state=structuredClone(proposal.state)
 const matches=new Map([[90,'bat'],[104,'old118'],[135,'old161'],[265,'old321'],[14,'original14'],[233,'original233']])
 const mapped=new Set(matches.values())
 state.devices=state.devices.filter(d=>!d.q70Source||mapped.has(d.id))
 for(const [id,x,y,ch,can] of [['original14',-263,20,19,24],['original233',212,45,14,25]]){
  if(state.devices.some(d=>d.ch===ch||d.can===can||d.id===id))throw Error('ערוץ מוצע תפוס. השיוכים הקיימים נשמרו.')
  state.devices.push({id,key:'k8out',extra:true,panel:false,angle:0,x,y,z:475,ch,can,group:state.groups[0],label:'Kraken X60 · '+(x<0?'X−':'X+')+' · '+id.slice(8)})
 }
 const items=[]
 root.updateMatrixWorld(true)
 root.traverse(mesh=>{
  if(!mesh.isMesh)return
  const index=mesh.userData.original,id=matches.get(index)
  const box=new Box3().setFromObject(mesh,true).translate(new Vector3(...datum))
  const center=box.getCenter(new Vector3()).multiplyScalar(1000)
  if(id){
   const d=state.devices.find(d=>d.id===id)
   if(!d||Math.hypot(center.x-d.x,center.y-d.y,center.z-d.z)>4)throw Error('יש לבדוק את שיוך הרכיב המקורי '+index)
   if(id==='bat')d[deckEntry]=proposal.state.devices.find(o=>o.id===id)[deckEntry]
   Object.assign(d,{x:center.x,y:center.y,z:center.z})
   d[cadEnvelope]={size:box.getSize(new Vector3()).multiplyScalar(1000).toArray()}
   d.bounds=d[cadEnvelope].size
  }
  const group=/MK4i/.test(mesh.name)?'drive':/0940|Battery|1903/.test(mesh.name)?'hardware':'base'
  items.push({key:'original:'+index,mesh,group,box,id})
 })
 const part=i=>items.find(m=>m.key==='original:'+i)
 registerDeck(state,part,90,263,[['EFR',356,1,-1],['EBR',199,-1,-1],['EFL',2,1,1],['EBL',298,-1,1]])
 const bat=state.devices.find(d=>d.id==='bat')
 state.ports??={}
 for(const [i,adapter] of [[14,36],[233,179],[104,362],[135,133],[265,149]]){
  const id=matches.get(i),d=state.devices.find(o=>o.id===id),plug=part(adapter)
  const c=plug.box.getCenter(new Vector3()).multiplyScalar(1000)
  if(!part(i).mesh.name.includes('0940')||!plug.mesh.name.includes('1903')||Math.abs(Math.abs(c.x-d.x)-41)>4||Math.abs(c.y-d.y)>3||Math.abs(c.z-d.z+26)>2)throw Error('אי התאמה בין המנוע למתאם')
  for(const [role,offset] of [['power',-12],['can:in',8],['can:out',14]]){
   state.ports[id+':'+role]??={local:[c.x-d.x,c.y-d.y+offset,plug.box.min.z*1000-d.z],estimated:true,source:'אומדן יציאה במתאם WCP-1903'}
  }
 }
 const back=state.devices.find(d=>d.id==='back')
 if(back){
  back[deckEntry]=proposal.state.devices.find(d=>d.id==='back')[deckEntry]
  back.z=Math.max(back.z,Math.ceil(bat.z+bat.bounds[2]/2)+42)
  back.raisedForPack=true
 }
 if(items.length!==291||new Set(items.map(m=>m.key)).size!==291||items.filter(i=>i.id).length!==6)throw Error('חלקים חסרים בייצוא המקורי')
 return {state,items,mapped,original:true}
}
export function compose(source,s,rows,group,wiring,selected,shell=true,bare=false,hidden=[]){
 const {items,mapped}=source
 const data=renderData(bare?{...s,devices:[]}:s,selected,!bare,rows,'all',wireCache),o=data.scene.options[0]
 // The real frame, battery and assigned motors belong to C. The remaining
 // electrical devices and computed wire pairs belong to D.
 const mechanical=new Set(['frame',...mapped,...s.devices.filter(d=>d.key==='module').map(d=>d.id)])
 const devices=new Set(s.devices.map(d=>d.id))
 o.parts=o.parts.filter(p=>!mechanical.has(p.id)&&(!devices.has(p.id)||group==='all'||rows.some(r=>r.a===p.id||r.b===p.id)))
 const groups=new Map()
 for(const item of items){
  if(!bare&&!shell&&!item.id)continue
  if(hidden.some(prefix=>item.key.startsWith('70:'+prefix)))continue
  if(group!=='all'&&item.group!==group)continue
  const id=item.id||'cad-'+item.group
  if(!groups.has(id))groups.set(id,new Group())
  const mesh=item.mesh.clone(false)
  mesh.matrix.copy(item.mesh.matrixWorld)
  mesh.matrixAutoUpdate=false
  if(!bare&&wiring&&item.id!==selected){
   mesh.material=mesh.material.clone()
   mesh.material.transparent=true
   mesh.material.opacity=item.id ? .55 : .045
   mesh.material.depthWrite=false
  }
  groups.get(id).add(mesh)
 }
 for(const [id,obj] of groups){
  data.assets.set(id,obj)
  o.parts.push({...newPart('panel'),id,assetId:id,shape:null,position:[...datum],locked:true})
 }
 return data
}
