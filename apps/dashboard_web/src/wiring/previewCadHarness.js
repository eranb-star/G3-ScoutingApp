import {Box3,Vector3} from 'three'
import {activeOption,newPart,validateScene} from '../lib/robotStudio'
import {worldMatrix} from '../lib/robotStudioGeometry'
import {acceptRevision} from './revision'
import {compatible,stamp} from './harnessScene'

// Explicitly link one complete fixed assembly. Project conservatively onto the routing plane.
// Work on a copy: a failed load, stale approval or mismatched revision leaves the caller intact.
export function previewCadHarness(original,next,object,pose,previous){
 const scene=structuredClone(original),o=activeOption(scene),h=o.g3Harness
 if(!compatible(o)||!object||next.kind!=='onshape'||next.nodePath||next.coverage!=='complete'||next.scale!==1)throw Error('A complete G3 assembly is required')
 let p
 if(previous){
  if(!h.cadPart||previous.part!==h.cadPart)throw Error('Wrong attachment')
  p=o.parts.find(x=>x.id===previous.part)
  if(!p||p.assetId!==previous.asset)throw Error('Stale attachment')
  acceptRevision(scene,p.id,previous.asset,next)
 }else{
  if(h.cadPart||h.state.cadZones?.length)throw Error('Assembly already attached')
  p=newPart('panel')
  Object.assign(p,{name:next.name,assetId:next.id,shape:null,position:[...pose.position],rotation:[...pose.rotation],locked:true,attachment:'unresolved'})
  o.parts.push(p)
  scene.assets.push(next)
  h.cadPart=p.id
 }
 validateScene(scene)
 const box=new Box3().setFromObject(object).applyMatrix4(worldMatrix(o.parts,p.id))
 const mid=box.getCenter(new Vector3()).multiplyScalar(1000),size=box.getSize(new Vector3()).multiplyScalar(1000)
 if(box.isEmpty()||![...mid.toArray(),...size.toArray()].every(Number.isFinite)||size.toArray().some(v=>v<=0))throw Error('Invalid CAD envelope')
 h.state.cadZones=[{x:mid.x,y:mid.y,w:size.x,h:size.y}]
 h.stamp=stamp(o)
 return scene
}
