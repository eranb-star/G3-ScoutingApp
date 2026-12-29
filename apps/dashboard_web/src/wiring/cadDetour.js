import {planLab} from '../../prototype/auto'

// Clip the entire segment to the projected keep-out, including the cable jacket.
export function intrusion(row,zones){
 if(!row?.xyz?.length)return null
 const pts=row.xyz
 for(const zone of zones||[]){
  const extra=6+(row.radius??0)
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i]
   let start=0,end=1
   for(const [k,c,r] of [[0,zone.x,zone.w/2+extra],[1,zone.y,zone.h/2+extra]]){
    const d=b[k]-a[k]
    if(!d){if(Math.abs(a[k]-c)>r)end=-1;continue}
    const lo=(c-r-a[k])/d,hi=(c+r-a[k])/d
    start=Math.max(start,Math.min(lo,hi))
    end=Math.min(end,Math.max(lo,hi))
   }
   if(start<=end)return a.map((v,k)=>v+(b[k]-v)*(start+end)/2)
  }
 }
 return null
}

// Preview only. Keep the same connectors, channel, and measured cable profile.
export function suggest(state,plan,row){
 if(!row?.ends||row.xyz||state.paths?.[row.uid]?.via?.length||row.type!=='can')return null
 const [a,b]=row.ends.map(e=>e.world)
 if(!a||!b||!a.concat(b).every(Number.isFinite))return null
 const sign=Math.sign(b[0]-a[0])||1
 for(const offset of [33,25,42,18]){
  const via=[[a[0]+sign*offset,Math.round((a[1]+b[1])/20)*10,a[2]],[b[0]+sign*25,Math.round(b[1]/10)*10,Math.round((a[2]+2*b[2])/30)*10]]
  const profile=state.paths?.[row.uid]||{}
  const trial={...state,paths:{...state.paths,[row.uid]:{...profile,via}}}
  const result=planLab(trial),candidate=result.rows.find(r=>r.uid===row.uid)
  if(!candidate?.xyz||intrusion(candidate,state.cadZones)||candidate.notes.some(n=>/בדיקת מרווח|חסר מרווח|חפיפה/.test(n)))continue
  if(result.pairs.some(p=>(p.a===row.uid||p.b===row.uid)&&!(p.free>=1)))continue
  if(plan.rows.some(r=>r.xyz&&!result.rows.some(q=>q.uid===r.uid&&q.xyz)))continue
  return {plan:result,row:candidate,state:trial}
 }
 return null
}
