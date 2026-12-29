import {activeOption,type StudioScene,type StudioAsset,type StudioPart} from '../lib/robotStudio'
export function origin(scene:StudioScene,p:StudioPart){
 const a=scene.assets.find(x=>x.id===p.assetId)
 return JSON.stringify([p.id,p.assetId,a?.kind,a?.sourceId,a?.snapshotId,a?.nodePath,a?.catalogueId,a?.scale,a?.coverage])
}

// Explicit approval only. A matching display name never establishes identity.
export function acceptRevision(scene:StudioScene,partId:string,oldId:string,next:StudioAsset){
 const o=activeOption(scene)
 const p=o.parts.find(x=>x.id===partId)
 const old=scene.assets.find(a=>a.id===oldId)
 if(!p||p.assetId!==oldId||!old||old.kind!=='onshape'||next.kind!=='onshape'||!old.sourceId||next.sourceId!==old.sourceId||
    !old.snapshotId||!next.snapshotId||next.snapshotId===old.snapshotId||old.nodePath||next.nodePath||
    old.scale!==next.scale||scene.assets.some(a=>a.id===next.id))throw Error('CAD source changed. Review again.')
 const previous=origin(scene,p)
 const b=o.wiring?.bindings.find(x=>x.id===partId)
 if(b&&b.identity!==previous)throw Error('Wiring assignment changed. Review the component first.')
 scene.assets.push(next)
 p.assetId=next.id
 p.massKg=null
 p.massSource=''
 p.attachment='unresolved'
 if(b){
  const history=Array.isArray(b.reviewedSources)?b.reviewedSources:[]
  b.reviewedSources=[...new Set([...history,previous])].slice(-16)
  b.identity=origin(scene,p)
 }
 const note='CAD revision changed · verify inventory, connectors, wiring and mounting.'
 if(!p.note.includes(note))p.note=(p.note+' '+note).trim()
}
