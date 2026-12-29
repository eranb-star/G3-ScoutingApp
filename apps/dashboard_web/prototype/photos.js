import * as T from 'three'
import {names,meshes} from './model'
const photos={}
function thumbnails(){
 try{
 const r=new T.WebGLRenderer({antialias:true,alpha:true});r.setSize(210,150)
 for(const key of Object.keys(names).filter(k=>meshes[k])){
 const obj=new T.Mesh(meshes[key],new T.MeshStandardMaterial({color:0x79869a,metalness:.26,roughness:.6,side:T.DoubleSide}))
 const sc=new T.Scene();sc.add(obj,new T.HemisphereLight(0xffffff,0x7d91ae,1.7))
 const light=new T.DirectionalLight(0xffffff,3);light.position.set(.9,-.5,1.9);sc.add(light)
 const box=new T.Box3().setFromObject(obj),center=box.getCenter(new T.Vector3()),z=box.getSize(new T.Vector3()).length()*.46
 const cam=new T.OrthographicCamera(-z*1.4,z*1.4,z,-z,.001,12)
 cam.up.set(0,0,1);cam.position.copy(center).add(new T.Vector3(.75,-1,1.55));cam.lookAt(center);r.render(sc,cam)
 photos[key]=r.domElement.toDataURL()
 }
 r.dispose();r.forceContextLoss()
 }catch{}
}
thumbnails()
export {photos}
