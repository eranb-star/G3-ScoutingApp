import {activeOption,newPart,newScene} from '../lib/robotStudio'
import {start} from '../../prototype/auto'
import {g3Parts} from '../lib/g3Parts'

// Only scenes created from the automatic template own these part mappings.
export function stamp(o){
 return JSON.stringify(o.parts.map(p=>[p.id,p.assetId,p.parent,p.position,p.rotation,p.shape?Object.entries(p.shape).sort(([a],[b])=>a<b?-1:a>b?1:0):null,p.name,p.hidden]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0))
}
export function compatible(o){
 const h=o.g3Harness
 return h?.version===1 && stamp(o)===h.stamp && !o.wiring && !o.joints.length
}
export function projectHarness(scene,state){
 const o=activeOption(scene),old=o.g3Harness
 if(old&&!compatible(o))throw Error('המבנה השתנה בסטודיו. פתחו אותו דרך כלי הסטודיו.')
 const ids={},parts=[]
 for(const d of state.devices){
  const found=o.parts.find(p=>p.id===old?.ids[d.id])
  const p=found||newPart('panel')
  ids[d.id]=p.id
  const a=d.angle*Math.PI/180
  p.rotation=[0,0,a]
  p.position=[d.x/1000,d.y/1000,d.z/1000]
  p.name=d.label
  p.locked=!(d.panel||d.extra)
  if(d.key==='frame'){
   Object.assign(p.shape,{width:.62,height:.61,length:.003})
   p.position[2]=.0565
   p.name='G3 · מעטפת לוח'
  }else{
   const catalogueId='g3-v1-'+d.key
   const entry=g3Parts.find(c=>c.id===catalogueId)
   if(!entry)throw Error('Unknown G3 component')
   let asset=scene.assets.find(c=>c.catalogueId===catalogueId)
   if(!asset){
    asset={id:crypto.randomUUID(),name:entry.en,kind:'catalogue',catalogueId,scale:1,sourceUrl:'https://g3-6740.com/workspace?tab=wiring',attribution:'G3 · planning mesh v1',coverage:'team-export'}
    scene.assets.push(asset)
   }
   p.assetId=asset.id;p.shape=null
   if(d.key==='module')p.position=[.24385*Math.cos(a)+.248925*Math.sin(a),.24385*Math.sin(a)-.248925*Math.cos(a),.08685]
  }
  parts.push(p)
 }
 if(old?.cadPart){
  const part=o.parts.find(p=>p.id===old.cadPart)
  if(!part||!old.state.cadZones?.length)throw Error('Missing CAD reference')
  parts.push(part)
  state={...state,cadZones:old.state.cadZones}
 }
 o.parts=parts
 o.g3Harness={version:1,state,ids,stamp:stamp(o),...(old?.cadPart?{cadPart:old.cadPart}:{})}
}
export function autoStarter(name,project){
 const scene=newScene(name,project)
 projectHarness(scene,start())
 return scene
}