// Segment/segment closest points in millimetres (clamped finite segments).
const clamp=t=>Math.max(0,Math.min(1,t))
export function gap(a,b,c,d){
 const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2]
 const vx=d[0]-c[0],vy=d[1]-c[1],vz=d[2]-c[2]
 const wx=a[0]-c[0],wy=a[1]-c[1],wz=a[2]-c[2]
 const A=ux*ux+uy*uy+uz*uz,B=ux*vx+uy*vy+uz*vz,C=vx*vx+vy*vy+vz*vz
 const D=ux*wx+uy*wy+uz*wz,E=vx*wx+vy*wy+vz*wz,H=A*C-B*B
 let t=H>1e-10?clamp((B*E-C*D)/H):0
 const h=C?(B*t+E)/C:0
 if(A&&(h<0||h>1||!C))t=clamp((clamp(h)*B-D)/A)
 const u=clamp(h)
 const x=wx+t*ux-u*vx,y=wy+t*uy-u*vy,z=wz+t*uz-u*vz
 return {t,u,x,y,z,mm:Math.sqrt(x*x+y*y+z*z)}
}
function legs(r){
 const p=r.xyz
 return p.slice(1).map((b,i)=>{
 const a=p[i]
 return {a,b,i,x:Math.min(a[0],b[0]),X:Math.max(a[0],b[0]),y:Math.min(a[1],b[1]),Y:Math.max(a[1],b[1]),z:Math.min(a[2],b[2]),Z:Math.max(a[2],b[2])}
 })
}
function find(a,b,limit){
 let hit
 for(const p of a)for(const q of b){
 if(q.x>p.X+limit||p.x>q.X+limit||q.y>p.Y+limit||p.y>q.Y+limit||q.z>p.Z+limit||p.z>q.Z+limit)continue
 const g=gap(p.a,p.b,q.a,q.b)
 if(g.mm<limit){hit={...g,i:p.i,j:q.i};limit=g.mm}
 }
 return hit
}
function joint(a,b){
 if(a.type!=='can'||b.type!=='can')return false
 return a.b===b.a&&a.xyz.at(-1).every((n,i)=>n===b.xyz[0][i])||b.b===a.a&&b.xyz.at(-1).every((n,i)=>n===a.xyz[0][i])
}
function trim(p,reverse){
 const pts=reverse?p.slice().reverse():p.slice()
 let left=12
 while(pts.length>1){
 const [a,b]=pts,l=Math.hypot(...b.map((v,i)=>v-a[i]))
 if(l>left){pts[0]=a.map((v,i)=>v+(b[i]-v)*left/l);break}
 pts.shift();left-=l
 }
 return legs({xyz:pts})
}
export function audit(rows){
 const all=rows.filter(r=>r.xyz),paths=all.map(legs),pairs=[]
 for(let x=0;x<all.length;x++)for(let y=0;y<x;y++){
 const a=all[x],b=all[y],sum=a.radius+b.radius
 const hit=find(paths[x],paths[y],Infinity)
 const shared=joint(a,b)
 const outside=shared?find(trim(a.xyz,a.b===b.a),trim(b.xyz,b.b===a.a),Infinity):hit
 pairs.push({a:a.uid,b:b.uid,clearance:hit.mm-sum,shared,free:outside?outside.mm-sum:null})
 }
 return pairs
}
function subdivide(xyz){
 const ps=[xyz[0].slice()]
 for(let i=1;i<xyz.length;i++){
 const a=xyz[i-1],b=xyz[i],n=Math.ceil(Math.hypot(...a.map((v,j)=>v-b[j]))/32)
 if(i===1&&Math.hypot(...a.map((v,j)=>v-b[j]))>13)ps.push(a.map((v,j)=>v+(b[j]-v)*9/Math.hypot(...a.map((v,j)=>v-b[j]))))
 for(let k=1;k<n;k++)ps.push(a.map((v,j)=>v+k*(b[j]-v)/n))
 if(i===xyz.length-1&&Math.hypot(...a.map((v,j)=>v-b[j]))>13)ps.push(b.map((v,j)=>v+(a[j]-v)*9/Math.hypot(...a.map((v,j)=>v-b[j]))))
 ps.push(b.slice())
 }
 return ps
}
export function separate(rows,s,obstacles){
 const all=rows.filter(r=>r.xyz)
 for(const r of all){
 r.lock=!!r.fixedJunction||!!r.formed||!!s.paths?.[r.uid]?.via?.length
 if(!r.lock)r.xyz=subdivide(r.xyz)
 }
 const pairs=[]
 for(const [i,a] of all.entries())for(const b of all.slice(0,i))pairs.push([a,b,joint(a,b)])
 for(let round=0;round<75;round++){
 for(const r of all)r.box=legs(r)
 let count=0
 for(const [a,b,shared] of pairs){
 if(a.lock&&b.lock)continue
 // Reserve the connector diagonal on rigid leads, including neighbouring wires.
 const margin=(r,i)=>r.formed&&r.layer==='lan'&&(i===0||i===r.xyz.length-2)?Math.max(r.radius,9.6):r.radius
 const need=a.radius+b.radius+(shared?7.5:a.a==='bat'&&b.a==='bat'?4:2.5)
 const A=a.box,B=b.box
 let hit=find(shared?(a.b===b.a?A.slice(0,-1):A.slice(1)):A,shared?(b.b===a.a?B.slice(0,-1):B.slice(1)):B,need-.02)
 let distance=need
 if(!shared)for(const [x,y,flip] of [[a,b,false],[b,a,true]]){
  if(!x.formed||x.layer!=='lan')continue
  for(const l of [x.box[0],x.box.at(-1)]){
   const target=margin(x,l.i)+y.radius+1.5
   const h=flip?find(y.box,[l],target-.02):find([l],y.box,target-.02)
   if(h){hit=h;distance=target}
  }
 }
 if(!hit)continue
 count++
 const {i,j,t,u,mm}=hit
 const list=[[a,i,1-t],[a,i+1,t],[b,j,u-1],[b,j+1,-u]].filter(([r,k])=>!r.lock&&k>0&&k<r.xyz.length-1)
 const total=list.reduce((n,[,,w])=>n+w*w,0)
 if(total<.001)continue
 const vec=mm>.001?[hit.x/mm,hit.y/mm,hit.z/mm]:[0,0,1]
 for(const [r,k,w] of list){
 const p=r.xyz[k]
 for(let axis=0;axis<3;axis++)p[axis]+=Math.max(-4,Math.min(4,(distance-mm)*w*vec[axis]/total))
 }
 }
 if(!count&&round>10)break
 for(const r of all)if(!r.lock){
 const pts=r.xyz
 for(let i=1;i<pts.length-2;i++){
  const p=pts[i],q=pts[i+1]
  for(const {c,h,owner} of obstacles){
   if(owner===r)continue
   const pad=r.radius+.25
   if(c.some((v,k)=>Math.min(p[k],q[k])>v+h[k]+pad||Math.max(p[k],q[k])<v-h[k]-pad))continue
   let lo=0,hi=1
   for(let k=0;k<3;k++){
    const delta=q[k]-p[k]
    if(!delta)continue
    const a=(c[k]-h[k]-pad-p[k])/delta,b=(c[k]+h[k]+pad-p[k])/delta
    lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))
   }
   if(hi<=lo)continue
   if(owner)count++
   let best=Infinity,axis=0
   for(let k=0;k<3;k++)for(const sign of [-1,1]){
    const depth=sign*(h[k]+pad+.2)-((p[k]-c[k])+(q[k]-p[k])*(lo+hi)/2)
    if(Math.abs(depth)<Math.abs(best)){best=depth;axis=k}
   }
   const t=(lo+hi)/2
   p[axis]+=best*(1-t);q[axis]+=best*t
  }
 }
 for(const [i,p] of r.xyz.entries()){
 if(!i||i===r.xyz.length-1)continue
 for(const {c,h} of obstacles){
 const dx=h[0]+r.radius+.7-Math.abs(p[0]-c[0])
 if(dx<=0)continue
 const dy=h[1]+r.radius+.7-Math.abs(p[1]-c[1])
 if(dy<=0)continue
 const dz=h[2]+r.radius+.7-Math.abs(p[2]-c[2])
 if(dz<=0)continue
 const k=dx<dy&&dx<dz?0:dy<dz?1:2
 p[k]=c[k]+(Math.sign(p[k]-c[k])||1)*(h[k]+r.radius+.7)
 }
 if(i===1&&r.a==='pdh'&&r.type==='power'&&s.devices.find(d=>d.id===r.b)?.ch>=20){
   const axis=s.devices.find(d=>d.id==='pdh').angle%180?1:0
   p[axis]=pts[0][axis]
 }
 p[2]=Math.max(p[2],r.radius+4)
 if(Math.abs(p[0])<144||Math.abs(p[1])<144)p[2]=Math.max(58+r.radius+1,p[2])
 }
 }
 }
 for(const r of all){delete r.box;delete r.lock}
}
