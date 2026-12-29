import React,{useEffect,useState} from 'react'
import {supabase} from '../supabase'
import {studioLoadAsset} from '../lib/robotStudioApi'
import {disposeObject} from '../lib/robotStudioGeometry'
import {previewCadHarness} from './previewCadHarness'
import CadReview from './CadReview'

export default function CadLink({scene,option,modify,pick}){
 const [list,setList]=useState(null),[id,select]=useState(''),[pose,setPose]=useState(['0','0','0','0'])
 const [preview,show]=useState(null),[busy,wait]=useState(false),[error,fail]=useState(false)
 useEffect(()=>()=>{if(preview)disposeObject(preview.object)},[preview])
 async function begin(){
  wait(true);fail(false)
  try{
   const {data,error}=await supabase.from('robot_studio_cad_library').select('snapshot_id,source_id,name,approved_at').is('revoked_at',null).order('approved_at',{ascending:false})
   if(error)throw error
   setList(data)
  }catch{fail(true)}finally{wait(false)}
 }
 async function check(){
  wait(true);fail(false)
  let object
  try{
   const src=list.find(x=>x.snapshot_id===id)
   const asset={id:crypto.randomUUID(),sourceId:src.source_id,snapshotId:id,kind:'onshape',name:src.name,scale:1,coverage:'complete',sourceUrl:'',attribution:'Onshape'}
   object=await studioLoadAsset(asset)
   const draft=previewCadHarness(scene,asset,object,{position:pose.slice(0,3).map(v=>Number(v)/1000),rotation:[0,0,Number(pose[3])*Math.PI/180]})
   const o=draft.options.find(x=>x.id===option.id)
   show({scene,draft,object,state:o.g3Harness.state,part:o.parts.find(p=>p.id===o.g3Harness.cadPart),name:src.name})
  }catch{if(object)disposeObject(object);fail(true)}finally{wait(false)}
 }
 return <div className="cr-link">
 {!list?<button disabled={busy} onClick={begin}>{pick('Link an approved Onshape assembly','קישור מכלול מאושר מ־Onshape')}</button>:<>
 <b>{pick('Select the installed revision first. Check the placement before applying.','בחרו תחילה את הגרסה המותקנת. בדקו את המיקום ביחס למרכז הלוח לפני האישור.')}</b>
 {!list.length?<span>{pick('No approved models. Publish a revision in Studio first.','אין מודלים מאושרים זמינים. נדרש פרסום גרסה לספריית הסטודיו.')}</span>:<>
 <select disabled={busy} aria-label="Onshape" value={id} onChange={e=>{select(e.target.value);show(null)}}>
 <option value="">{pick('Choose a model','בחירת מודל')}</option>
 {list.map(x=><option key={x.snapshot_id} value={x.snapshot_id}>{x.name} · {new Date(x.approved_at).toLocaleString()} · {x.snapshot_id.slice(-6)}</option>)}</select>
 {['X mm','Y mm','Z mm','Z °'].map((label,i)=><label key={label}>{label}<input type="number" disabled={busy} value={pose[i]} onChange={e=>{show(null);setPose(pose.map((v,j)=>i===j?e.target.value:v))}}/></label>)}
 {!preview?<button disabled={busy||!id||pose.some(v=>!v||!Number.isFinite(+v)||Math.abs(+v)>5000)} onClick={check}>{pick('Preview wiring','תצוגה מקדימה של החיווט')}</button>:preview.scene===scene?<>
 <CadReview before={{state:option.g3Harness.state,name:pick('Original','מקור')}} after={preview} pick={pick}/>
 <button onClick={()=>modify(s=>Object.assign(s,preview.draft))}>{pick('Link in draft','קישור בטיוטה')}</button>
 </>:<span role="alert">{pick('Design changed. Start again.','התכנון השתנה. בטלו והתחילו שוב.')}</span>}
 </>}
 <button disabled={busy} onClick={()=>{setList(null);select('');show(null);fail(false)}}>{pick('Cancel link','ביטול הקישור')}</button>
 </>}
 {busy&&<span role="status">{pick('Loading…','טוען…')}</span>}
 {error&&<span role="alert">{pick('Could not verify this model. Nothing changed.','אימות המודל נכשל. התכנון נשאר ללא שינוי.')}</span>}
 </div>
}
