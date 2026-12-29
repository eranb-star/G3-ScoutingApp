import CadReview from './CadReview'
import React,{useEffect,useMemo,useState} from 'react'
import {supabase} from '../supabase'
import {studioLoadAsset} from '../lib/robotStudioApi'
import {disposeObject} from '../lib/robotStudioGeometry'
import {planLab} from '../../prototype/auto'
import {previewCadHarness} from './previewCadHarness'

export default function CadRevisionControl({currentObject,scene,option,part,editable,modify,pick}){
 const asset=scene.assets.find(a=>a.id===part.assetId)
 const [pending,set]=useState(null)
 useEffect(()=>()=>{if(pending?.object)disposeObject(pending.object)},[pending])
 const rows=useMemo(()=>planLab(option.g3Harness.state).rows,[option.g3Harness.state])
 const label=list=>list.filter(r=>r.xyz).length+'/'+list.length
 const review=async()=>{
  set({loading:true})
  try{
   const {data,error}=await supabase.from('robot_studio_cad_library').select('snapshot_id,name,approved_at')
    .eq('source_id',asset.sourceId).is('revoked_at',null).order('approved_at',{ascending:false})
   if(error)throw error
   const current=data.find(x=>x.snapshot_id===asset.snapshotId)
   if(!current)throw Error()
   if(data[0].approved_at<=current.approved_at)return set({message:pick('No newer approved version','אין גרסה מאושרת חדשה יותר')})
   const next={...asset,id:crypto.randomUUID(),snapshotId:data[0].snapshot_id,name:data[0].name,sourceUrl:''}
   const object=await studioLoadAsset(next)
   try{
    const draft=previewCadHarness(scene,next,object,null,{part:part.id,asset:asset.id})
    const after=planLab(draft.options.find(o=>o.id===option.id).g3Harness.state).rows
    const changed=after.filter(r=>r.xyz&&rows.some(b=>b.uid===r.uid&&b.xyz&&b.mm!==r.mm)).length
    set({scene,draft,next,object,changed,count:label(after),blocked:after.filter(r=>!r.xyz).map(r=>r.uid)})
   }catch(e){disposeObject(object);throw e}
  }catch{set({message:pick('Could not verify the approved revision. Design unchanged.','לא ניתן לאמת את הגרסה המאושרת. התכנון נשאר ללא שינוי.')})}
 }
 return <section aria-label="Onshape" style={{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap',padding:'10px 4px',overflowWrap:'anywhere'}}>
  <strong>Onshape · <bdi>{asset.name}</bdi></strong>
  <span>{pick('Routed','מסלולים מחושבים')} <bdi>{label(rows)}</bdi></span>
  {rows.some(r=>!r.xyz)&&<span role="alert">{pick("Blocked wiring","חיווט חסום")} <bdi>{rows.filter(r=>!r.xyz).map(r=>r.uid).join(", ")}</bdi></span>}
  {editable&&!pending?.draft&&<button disabled={pending?.loading} onClick={review}>{pick('Check for approved update','בדיקת גרסה מאושרת חדשה')}</button>}
  <span role="status">{pending?.loading?pick('Checking wiring…','בודק חיווט…'):pending?.message}</span>
  {pending?.draft&&editable&&<>
   {pending.scene!==scene?<span role="alert">{pick('Design changed. Cancel and retry.','התכנון השתנה. בטלו ובדקו שוב.')}</span>:<>
    {!currentObject&&<span role="status">{pick("Waiting for the original model","ממתינים למודל המקורי להשוואה")}</span>}
    {currentObject&&<CadReview pick={pick} before={{object:currentObject,part,state:option.g3Harness.state,name:asset.name}} after={{object:pending.object,part,state:pending.draft.options.find(o=>o.id===option.id).g3Harness.state,name:pending.next.name}}/>}
    <strong>{pick('Proposed','גרסה מוצעת')} <bdi>{pending.next.name}</bdi> · <bdi>{pending.count}</bdi> · {pick('Changed lengths','אורכים שהשתנו')} {pending.changed}</strong>

    <span>{pick('Check mounts and connectors. Save version to share.','בדקו תושבות ומחברים. לשיתוף לחצו על שמירת גרסה.')}</span>
    <button disabled={!currentObject} onClick={()=>{modify(s=>Object.assign(s,pending.draft));set(null)}}>{pick('Apply to draft','אישור לטיוטה')}</button>
   </>}
   <button onClick={()=>set(null)}>{pick('Cancel replacement','ביטול ההחלפה')}</button>
  </>}
 </section>
}
