import * as T from 'three'
const graphite=0x14171b,black=0x080a0c,al=0xadb4b9,steel=0x697681,brass=0xc89039,orange=0xf16405,red=0xc0121e
const cache=new WeakMap()
// Face finishes on the existing CAD. Decorative only, never a pin identifier.
function shade(k,x,y,z){
 const X=Math.abs(x),Y=Math.abs(y),r=Math.hypot(x,y)
 switch(k){
 case 'frame':return 0x87929c
 case 'pdh':
  if(x>90&&y>10&&z>0)return y>28?black:red
  if(x<59&&Y>34&&z>-6||x>=59&&x<93&&y<-40&&z>-8)return orange
  if(x>95&&y<-10&&y>-33)return z>0?orange:0x115633
  return z<-14?black:0x191b20
 case 'systemcore':return z<-8?al:z>10&&((x>40&&Y<9)||(x>2&&y<-13))?steel:z>10&&y>18?black:0x292d35
 case 'vh2':return X>56&&z<3?black:y<-14&&x>-33&&x<6&&z>10?0x538590:graphite
 case 'rio':
  if((X>60&&y<48||y<-58&&X<52)&&z>0)return black
  if(y>42&&X<32&&z>7)return z>14?steel:al
  if(y>43&&x<-33&&z>0)return graphite
  return z<-6?0x24272e:0x545c66
 case 'vh':return X>51&&z<4?(z<-7?black:0x272b2f):0x101214
 case 'll4':return y>9&&Math.hypot(x,z+8)<7?0x082135:0x111317
 case 'k8out':return z>16&&r<8?al:z<-25&&y<-8&&X<19?steel:z<-28?black:0x191a1c
 case 'module':return z>105?0x1b1e23:z>86?steel:0x34383b
 case 'wheel':return Math.hypot(X-273,Y-278,z-51)>41?black:steel
 case 'ORBIT_R7_PS12180FR':
  if(y<-65&&z<0&&X>49&&X<85)return Math.abs(X-67)<6?brass:x>0?red:black
  if(z>38||X>91||z<-38)return steel
  return y<-61?0x222428:0x11151a
 case 'sb8':return Y>18&&X<14&&Math.abs(z)<4?steel:red
 case 'breaker8':return z>10?red:X>24&&z>-7?brass:graphite
 case 'vrm':return X>20&&z>0?0x195a82:z>6?0x1a2632:graphite
 case 'rsl':return z>1?0xff8300:z<-34?brass:graphite
 case 'imu':case 'encoder':case 'di':case 'bus':case 'range':case 'led':return z>0?0x202227:black
 default:return graphite
 }
}
export function finished(key,geometry,selected=false){
 let g=cache.get(geometry)
 if(!g){
  g=geometry.index?geometry.toNonIndexed():geometry.clone()
  const p=g.attributes.position,colors=new Float32Array(3*p.count),tint=new T.Color()
  for(let i=0;i<p.count;i+=3){
   const mean=f=>(p[f](i)+p[f](i+1)+p[f](i+2))*1000/3
   const wide=key==='rio'&&[0,1,2].some(j=>{
    const a=i+j,b=i+(j+1)%3
    return Math.hypot(p.getX(a)-p.getX(b),p.getY(a)-p.getY(b))>.046
   })
   tint.setHex(wide?0x545c66:shade(key,mean('getX'),mean('getY'),mean('getZ')))
   for(let j=0;j<3;j++)tint.toArray(colors,(i+j)*3)
  }
  g.setAttribute('color',new T.BufferAttribute(colors,3))
  cache.set(geometry,g)
 }
 const metal=['frame','wheel','module','ll4','k8out'].includes(key)
 return new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,metalness:metal?.54:.08,roughness:metal?.36:.59,side:T.DoubleSide,emissive:selected?0x5e1230:key==='rsl'?0x280c00:0}))
}

// Parallel transport avoids flipping strands at bends. Both insulated conductors
// remain inside the same planning envelope. Twist pitch is illustrative only.
export function wirePair(points,radius,can){
 const curves=[[],[]]
 let last,normal,phase=0
 for(let i=1;i<points.length;i++){
  const delta=points[i].clone().sub(points[i-1]),length=delta.length()
  if(length<1e-9)continue
  const t=delta.normalize()
  if(last)normal.applyQuaternion(new T.Quaternion().setFromUnitVectors(last,t))
  else normal=new T.Vector3().crossVectors(t,Math.abs(t.z)<.9?new T.Vector3(0,0,1):new T.Vector3(1,0,0)).normalize()
  const bin=new T.Vector3().crossVectors(t,normal).normalize()
  const n=Math.max(1,Math.ceil(length/.002))
  for(let j=last?1:0;j<=n;j++){
   const angle=can?phase+2*Math.PI*length*j/n/.032:0
   const offset=normal.clone().multiplyScalar(Math.cos(angle)).addScaledVector(bin,Math.sin(angle)).multiplyScalar(radius*.51)
   const center=points[i-1].clone().lerp(points[i],j/n)
   curves[0].push(center.clone().add(offset));curves[1].push(center.sub(offset))
  }
  phase+=2*Math.PI*length/.032;last=t
 }
 return curves.map((path,i)=>{
  const color=can?(i?0x008a39:0xffd200):(i?0x151519:0xd81216)
  const curve=new T.CatmullRomCurve3(path,false,'catmullrom',0)
  // Sample at knots to prevent overshoot beyond the audited envelope.
  curve.getPointAt=t=>curve.getPoint(t)
  curve.getTangentAt=t=>curve.getTangent(t)
  const geo=new T.TubeGeometry(curve,path.length-1,radius*.48,8,false)
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.5,emissive:color,emissiveIntensity:.18}))
  mesh.name=can?(i?'CAN L':'CAN H'):(i?'negative':'positive')
  return mesh
 })
}
