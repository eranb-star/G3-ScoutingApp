import React,{useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {newPart,newScene} from '../src/lib/robotStudio'
import Studio from '../src/components/RobotStudioCanvas'
import {useStudioWiring} from '../src/wiring/StudioWiring'
import {meshes,names,sizes} from './model'
import * as T from 'three'
const scene=newScene('חיווט'),assets=new Map()
scene.activeOption=scene.options[0].id='demo'
for(const [key,x,y] of [['deck',0,0],['pdh',-.115,0],['vh',.145,0],['rio',.105,.14]]){
 const p=newPart('panel')
 p.id=key
 p.name=names[key]||'לוח'
 Object.assign(p.shape,{width:.56,height:.46,length:.003})
 p.position=[x,y,-.0015]
 if(key!=='deck'){
  p.position[2]=sizes[key][2]/2000
  p.shape=null
  p.assetId=key
  scene.assets.push({id:key,kind:'catalogue',catalogueId:key==='vh'?'darwin-radio':key,coverage:'complete',scale:1})
  assets.set(key,new T.Mesh(meshes[key],new T.MeshStandardMaterial({color:key==='pdh'?0x373450:0x737988})))
 }
 scene.options[0].parts.push(p)
}
function Demo(){
 const [model,set]=useState(scene),[id,pick]=useState('deck')
 const api=useRef(null)
 React.useEffect(()=>{api.current?.restore({camera:[.18,-.36,.77],target:[0,0,0]},false)},[])
 const wiring=useStudioWiring(model,assets,['demo','v1'],id,pick,true,[['deck','deck'],['pdh','pdh'],['vh','radio'],['rio','rio']])
 function move(key,position){
  if(key==='deck')return
  const next=structuredClone(model)
  const p=next.options[0].parts.find(p=>p.id===key)
  p.position=[position[0],position[1],p.position[2]]
  set(next)
 }
 const parts=model.options[0].parts
 return <main><h2>G3 · התנסות בחיווט ב־Robot Studio</h2>
 <p>דגם מקומי · פתחו תכנון חיווט ולחצו על ״שיוך כל רכיבי הדוגמה״. בחרו רכיב והזיזו אותו בחצים על המודל או בכפתור ההזזה. המיקומים מתאפסים בטעינה מחדש.</p>
 {parts.map(p=><button key={p.id} aria-pressed={p.id===id} onClick={()=>pick(p.id)}>{p.name}</button>)}
 <button disabled={id==='deck'} onClick={()=>{const [x,y]=parts.find(p=>p.id===id).position;move(id,[x+.02,y])}}>הזזה ב־20 מ״מ</button>
 <button onClick={()=>set(scene)}>איפוס מיקומים</button>
 <div className="studio-stage"><Studio ref={api} scene={model} assets={assets} wiring={wiring.lines} selected={id} onSelect={k=>pick(k||'deck')} onTransform={move} onDrop={()=>{}} mode="translate" space="world" snap={.005} present={false} motion={0}/></div>
 {wiring.panel}</main>
}
createRoot(document.getElementById('root')).render(<Demo/>)
