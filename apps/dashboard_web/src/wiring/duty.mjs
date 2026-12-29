// Broad outward-rounded readings from Bussmann BIF 2065 Rev A p1, series 180.
// Nonuniform time axis. Between readings return the union of adjacent windows.
export const band=[[150,16,85],[175,12,55],[200,9,40],[250,6,25],[300,4,13],[350,3,9],[400,2,7],[450,1,6],[500,.8,4],[550,.6,3.5],[600,.5,3.5]]
export function mainWindow(i){
 const x=i*100/120
 if(!Number.isFinite(x)||x<150||x>600)return
 const j=band.findIndex(([v])=>v>=x)
 return [band[j][1],band[band[j][0]===x?j:j-1][2]]
}
const valid=(x,min,max)=>x!=null&&String(x).trim()!==''&&Number.isFinite(+x)&&+x>=min&&+x<=max
export function cycle(rows,env,total,peak){
 const {temp,seconds,between,repeats}=env
 if(!valid(temp,1,120)||!valid(seconds,.001,3600)||!valid(between,0,3600)||!valid(repeats,1,500)||!Number.isInteger(+repeats))return []
 const groups=new Map()
 for(const r of rows.filter(r=>r.awg)){
  const name=r.data.bundle?.trim()||r.key
  const group=groups.get(name)||[]
  group.push(r);groups.set(name,group)
 }
 function model(list){
  let cap=0,p0=0,p1=0
  for(const r of list){
   const low=r.amps?+r.data.current:total,high=r.amps?+r.data.peak:peak
   if(!(r.resistance>0&&low>0&&high>=low&&r.length>0&&+r.data.gauge===r.awg))return
   const area=Math.PI*(.127*92**((36-r.awg)/39))**2/4
   cap+=area*1000*r.count*.00896*.385
   const rm=r.resistance*1000/r.length
   p0+=low*low*rm;p1+=high*high*rm
  }
  const energy=(p0*between+p1*seconds)*repeats
  const alpha=.00393/(1+.00393*(temp-20))
  // No cooling between peaks. Constant current, linear copper R(T).
  return {max:Number(temp)+Math.expm1(alpha*energy/cap)/alpha,watts:p1,joules:energy}
 }
 return [...groups].map(([name,list])=>{
  const mixed=model(list)
  const single=list.map(r=>model([r]))
  if(!mixed||single.some(x=>!x))return {name,missing:true}
  const worst=Math.max(mixed.max,...single.map(r=>r.max))
  for(let k=0;k<list.length;k++){
   const r=list[k]
   r.thermal=Math.max(single[k].max,mixed.max)
   if(r.thermal>=+r.data.insulation||r.thermal>150)r.errors.push('חימום מחזורי חורג מהסף או מטווח המודל')
  }
  return {name,count:list.length,...mixed,worst}
 })
}
