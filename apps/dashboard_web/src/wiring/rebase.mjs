// Recover placement and path from a saved survey without changing the original measurement.
function shift(point,old,d){
 if(d.pose&&old[11]){
  const m=old[11],t=d.pose
  const local=[0,1,2].map(i=>point.reduce((v,x,j)=>v+(x-1000*m[12+j])*m[4*i+j],0))
  return [0,1,2].map(i=>Math.round(1000*local.reduce((v,x,j)=>v+x*t[4*j+i],1000*t[12+i]))/1000)
 }
 const angle=(d.angle-old[4])*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
 const x=point[0]-old[1],y=point[1]-old[2]
 return [d.x+x*c-y*s,d.y+x*s+y*c,d.z+point[2]-old[3]].map(v=>Math.round(v*1000)/1000)
}
const length=p=>p.slice(1).reduce((n,q,i)=>n+Math.hypot(...q.map((v,k)=>v-p[i][k])),0)
function compatible(old,d){
 if(old===d.identity)return true
 if(!d.approved)return false
 try{
  const pair=JSON.parse(old)
  return Array.isArray(pair)&&pair.length===2&&pair.every((item,i)=>d.approved[i].includes(item))
 }catch{return false}
}
export function revised(saved,n,a,b){
 if(!saved)return {}
 const {mechanical,electrical,pinReview,...rest}=saved
 let old
 try{old=JSON.parse(saved.sig)}catch{return {}}
 if(!Array.isArray(old)||![a,b].every((d,i)=>old[i+1]?.[0]===d.key&&compatible(old[i+1][9],d)))return {}
 if([a,b].some((d,i)=>[d.ch,d.can,d.dio,d.network].some((v,j)=>(v??null)!==(old[i+1][5+j]??null))))return {}
 const fallback={...rest,mm:'',xyz:'',estimated:true}
 if(!old[0]?.length||!n.points?.length)return fallback
 const diff=n.mm-Math.round(length(old[0]))
 const vertical=[a,b].reduce((v,d,i)=>v+Math.abs(d.z-61)-Math.abs(old[i+1][3]-61),0)
 const delta=diff+vertical
 const previous=Number(saved.mm)
 const data={...fallback,prior:saved.prior??saved.mm,mm:previous>0?Math.ceil(Math.max(n.mm,previous+delta)):''}
 if(saved.xyz?.trim()){

  const path=saved.xyz.trim().split(/\r?\n/).map(l=>l.trim().split(/[ ,]+/).map(Number))
  if(path.length<2||path.some(p=>p.length!==3||!p.every(Number.isFinite)))return fallback
  const moved=path.map((p,i)=>i===0?shift(p,old[1],a):i===path.length-1?shift(p,old[2],b):p)
  data.xyz=moved.map(p=>p.join(' ')).join('\n')
  if(previous>0)data.mm=Math.ceil(Math.max(length(moved),previous+length(moved)-length(path)))
 }
 return data
}
