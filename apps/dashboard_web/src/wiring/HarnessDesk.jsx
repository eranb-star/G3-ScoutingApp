import React,{useState,useEffect,useRef} from 'react'
import {createPortal} from 'react-dom'
import {getG3Pack} from '../lib/g3Parts'
import {initializeMeshes} from '../../prototype/model'
import {thumbnails} from '../../prototype/photos'
import CadLink from './CadLink'
import CadRevisionControl from './CadRevisionControl'
import Desk from '../../prototype/desk'
import style from '../../prototype/desk.css?inline'
import {projectHarness} from './harnessScene'

export default function HarnessDesk({scene=null,assets=null,pick=null,option,editable,modify,initialPart=undefined,initialWire=undefined}){
 const part=option.parts.find(p=>p.id===option.g3Harness.cadPart)
 const host=useRef(null),[root,setRoot]=useState(null),[error,fail]=useState(''),[attempt,retry]=useState(0)
 useEffect(()=>{
  let active=true
  getG3Pack().then(pack=>{
   if(!active)return
   initializeMeshes(pack);thumbnails()
   setRoot(host.current.shadowRoot||host.current.attachShadow({mode:'open'}))
  }).catch(e=>{if(active)fail(e.message)})
  return ()=>{active=false}
 },[attempt])
 return <>
 {error?<p role="alert">{error} <button onClick={()=>{fail('');retry(attempt+1)}}>ניסיון נוסף</button></p>:!root&&<p role="status">טוען רכיבים ומחשב חיווט…</p>}
 {root&&scene&&editable&&!part&&<CadLink {...{scene,option,modify,pick}}/>}
 {root&&scene&&part&&<CadRevisionControl currentObject={assets?.get(part.assetId)} key={part.assetId} {...{scene,option,part,editable,modify,pick}}/>}
 <div dir="rtl" ref={host} style={{minWidth:0,width:'100%'}}/>
 {root&&createPortal(<><style>{style+`
 :host{display:block;background:#eef1f5;color:#172233;font:16px Arial,sans-serif}
 main{height:clamp(610px,calc(100dvh - 112px),950px);padding:0 6px}
 header{padding:4px 0}header strong{display:none}header h1{margin-inline-end:auto}
 @media(max-width:850px){header h1{font-size:15px}main{padding:0 3px}}
 `}</style><Desk cadPart={part} cadObject={assets?.get(part?.assetId)} initialPart={initialPart} initialWire={initialWire} value={option.g3Harness.state} canEdit={editable} onChange={next=>{if(editable)modify(s=>projectHarness(s,next))}}/></>,root)}
 </>
}