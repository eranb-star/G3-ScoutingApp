import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Presentation geometry only. End fittings are representative and are not
// surveyed keep-outs. Do not feed this mesh back into the routing audit.
export function dataCable(path,r,net){
 const lan=net.layer==='lan',usb=net.tag==='USB'
 const length=path.getLength()
 if(!Number.isFinite(length)||length<1e-7)return []
 const pieces=[]
 function add(geo,hex){
  const c=new T.Color(hex),attr=geo.attributes.position
  const colors=new Float32Array(attr.count*3)
  for(let i=0;i<attr.count;i++)c.toArray(colors,i*3)
  geo.setAttribute('color',new T.BufferAttribute(colors,3));pieces.push(geo)
 }
 const steps=Math.min(1000,Math.max(20,Math.ceil(length/.0016)))
 const jacket=lan?0x155895:usb?0x343a45:0x302931
 if(lan||usb)add(new T.TubeGeometry(path,steps,r,12,false),jacket)
 else{
  // Transport a stable transverse axis along the route for the insulated leads.
  const a=[],b=[]
  let last,axis
  for(let i=0;i<=steps;i++){
   const t=i/steps,dir=path.getTangentAt(t),center=path.getPointAt(t)
   if(last)axis.applyQuaternion(new T.Quaternion().setFromUnitVectors(last,dir))
   else axis=new T.Vector3().crossVectors(dir,Math.abs(dir.z)<.9?new T.Vector3(0,0,1):new T.Vector3(1,0,0)).normalize()
   a.push(center.clone().addScaledVector(axis,r*.51));b.push(center.clone().addScaledVector(axis,-r*.51));last=dir
  }
  for(const [i,points] of [a,b].entries())add(new T.TubeGeometry(new T.CatmullRomCurve3(points),steps,r*.475,8,false),i?0x21232a:0xffb42b)
 }
 for(const end of [0,1]){
  const origin=path.getPointAt(end),dir=path.getTangentAt(end).multiplyScalar(end?-1:1)
  const straight=(end?path.curves.at(-1):path.curves[0]).getLength()
  const plug=net.fit?.ends[end]
  if(plug&&!lan)continue
  if(plug?.atExit)origin.addScaledVector(new T.Vector3(...plug.axis),-plug.size[2]/1000)
  const scale=plug?1:Math.min(1,straight/(lan?.028:.013),length/.060)
  if(scale<.25)continue
  const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),dir)
  if(plug)rot.setFromRotationMatrix(new T.Matrix4().makeBasis(...[plug.across,plug.up,plug.axis].map(a=>new T.Vector3(...a))))
  function fit(geo,x,y,z,color){
   const k=.001*scale
   geo.translate(x,y,z).scale(k,k,k).applyQuaternion(rot).translate(...origin.toArray())
   add(geo,color)
  }
  if(lan){
   // Clear nose, metal shield, eight conductors and moulded snag guard.
   const colors=[0xf9d8ae,0xe77b26,0xddffe2,0x2355b0,0xcee3ff,0x2f984a,0xf3e9db,0x754432]
   for(let i=0;i<8;i++)fit(new T.CylinderGeometry(.38,.38,6,8).rotateX(Math.PI/2),(i-3.5)*1.016,-3.75,8,colors[i])
   fit(new T.BoxGeometry(11.6,7.6,12),0,0,6,0x80929c)
   fit(new T.BoxGeometry(4,.8,10).rotateX(-.25),0,5.1,7,0xe2edf3)
   for(let i=0;i<8;i++)fit(new T.BoxGeometry(.56,.3,4.8),(i-3.5)*1.016,-3.86,3,0xe3b348)
   fit(new T.BoxGeometry(11.85,8.5,6),0,0,13,0xbfc8cd)
   fit(new T.BoxGeometry(12,10,6),0,0,18,0x0c2848)
   fit(new T.BoxGeometry(6,1.4,9).rotateX(.32),0,5.15,15,0x154674)
   for(const side of [-1,1])for(let i=0;i<3;i++)fit(new T.BoxGeometry(.6,4,1.1),side*5.8,0,16+1.7*i,0x09182a)
   fit(new T.CylinderGeometry(3.25,4.8,plug?20:12,12).rotateX(Math.PI/2),0,0,plug?30:22,jacket)
   for(let i=0;i<7;i++)fit(new T.TorusGeometry(4.65-i*.2,.39,6,18),0,0,21+2.65*i,0x0b2e50)
  }else{
   fit(new T.BoxGeometry(usb?9:5.4,4,7),0,0,3.5,0x22252d)
   for(let i=0;i<3;i++)fit(new T.TorusGeometry(2.15,.35,5,12),0,0,8+i*1.5,0x454850)
  }
 }
 const geometry=mergeGeometries(pieces)
 pieces.forEach(p=>p.dispose())
 geometry.userData.cable=true
 const m=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.49,metalness:.08}))
 m.name=lan?'Ethernet · RJ45':usb?'USB':'Signal pair'
 return [m]
}
