import * as T from 'three'
import {supabase} from '../supabase'
import type {CatalogueEntry} from './robotStudioCatalogue'
import {activeOption,newPart,type StudioScene,type Vec3} from './robotStudio'
import {assign} from '../wiring/assembly.mjs'

const items: [string,string,string,number][]=[
 ['systemcore','Limelight Systemcore','',0x33383e],['vh2','VH-109 V2','',0x23282e],
 ['module','SDS MK4i · Billet + 2 × Kraken X60','',0x728597],
 ['ll4','Limelight 4','front',0x313943],
 ['k8out','Kraken X60','k8out',0x353946],
 ['pdh','REV PDH','pdh',0x373745],['rio','roboRIO 2','rio',0x474957],
 ['vh','VH-109','radio',0xe5e4e2],['vrm','VRM','vrm',0x276d94],
 ['rsl','RSL','rsl',0xf58e08],['sb8','Anderson SB50','sb',0xc52440],
 ['breaker8','120 A · Main breaker','main',0x3a4152],
 ['ORBIT_R7_PS12180FR','PS-12180FR · reference','bat',0x303742],
 ['encoder','CANcoder · housing','encoder',0x34353d],['imu','Pigeon 2','imu',0x2e3345],
 ['bus','CANivore','bus',0x354357],['di','CANdi','di',0x414656],
 ['range','CANrange','range',0x3b4653],['led','CANdle','led',0x45465b],
 ['limit','Zippy 817 · limit switch','limit',0x232638]
]
export const g3Parts:CatalogueEntry[]=items.map(([key,label])=>({id:'g3-v1-'+key,en:label,he:label,node:0,category:'G3'}))
type Pack=Record<string,[string,string,number]>
let cache:Promise<Pack>|undefined
supabase.auth?.onAuthStateChange?.(event=>{if(event==='SIGNED_OUT')cache=undefined})
async function fetchPack():Promise<Pack>{
 const {data,error}=await supabase.storage.from('g3-studio-library').download('g3-parts-v1.bin')
 if(error||!data)throw Error('G3 · ספריית הרכיבים לא זמינה. בדקו חיבור והרשאה.')
 const bytes=await data.arrayBuffer()
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
 if(digest!=='bd8511096750ed9b5c9d5d4adcaf08eaf9d1aa8ce9c2c39b929d7cd3d1e0596d')throw Error('G3 model version mismatch')
 const original=await new Response(data.stream().pipeThrough(new DecompressionStream('gzip'))).json()
 return {...original,...(await import('./control2027.json')).default} as Pack
}
export const getG3Pack=()=>cache??=fetchPack().catch(e=>{cache=undefined;throw e})
const decode=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer
export async function loadG3(id:string){
 const key=id.slice(6)
 const item=items.find(x=>x[0]===key)
 if(!item)throw Error('Unknown G3 part')
 const pack=await getG3Pack()
 const root=new T.Group()
 for(const k of key==='module'?['module','wheel']:[key]){
  const [points,faces,count]=pack[k]
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(Float32Array.from(new Int16Array(decode(points)),v=>v/20000),3))
  g.setIndex(new T.BufferAttribute(count>=65536?new Uint32Array(decode(faces)):new Uint16Array(decode(faces)),1))
  if(['vrm','rsl','breaker8'].includes(k))g.rotateX(Math.PI/2)
  if(k==='pdh')g.rotateZ(Math.PI/2)
  g.computeVertexNormals()
  root.add(new T.Mesh(g,new T.MeshStandardMaterial({color:k==='wheel'?0x202431:item[3],metalness:.36,roughness:.5,side:T.DoubleSide})))
 }
 const center=new T.Box3().setFromObject(root).getCenter(new T.Vector3())
 for(const child of root.children)child.position.sub(center)
 root.updateMatrixWorld(true)
 return root
}
export function placeG3(scene:StudioScene,key:string,pos:Vec3){
 const o=activeOption(scene)
 const w:import("./robotStudio").StudioWiring=o.wiring??={bindings:[],conditions:{},wires:{}}
 function insert(id:string,position:Vec3,parent:string|null=null,suffix=''){
  const c=g3Parts.find(x=>x.id===id)!
  const part=newPart('panel')
  let asset=scene.assets.find(a=>a.kind==='catalogue'&&a.catalogueId===id&&!a.nodePath)
  if(!asset){
   asset={id:crypto.randomUUID(),name:c.en,kind:'catalogue',catalogueId:id,scale:1,sourceUrl:'https://g3-6740.com/workspace?tab=wiring',attribution:'G3 · planning mesh v1',coverage:'team-export'}
   scene.assets.push(asset)
  }
  const n=o.parts.filter(x=>x.assetId===asset.id).length
  Object.assign(part,{name:c.en+suffix+(n?' #'+(n+1):''),assetId:asset.id,shape:null,parent,position})
  o.parts.push(part)
  let role=items.find(x=>x[0]===id.slice(6))![2]
  if(role==='front'&&w.bindings.some(x=>x.role==='front'))role='back'
  if(role)w.bindings=assign(scene,w.bindings,part.id,role)
  return part
 }
 const p=insert(key,pos)
 if(key==='g3-v1-module'){
  // Module + wheel bounds in the reduced FR assembly, motor centres in the same datum.
  insert('g3-v1-k8out',[-.06285,-.040075,-.02685],p.id,' · Drive')
  insert('g3-v1-k8out',[.03915,.062925,-.02685],p.id,' · Steer')
 }
 return p.id
}
