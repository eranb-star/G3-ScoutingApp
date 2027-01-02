// Millimetres on the G3 demonstration deck. Ends are perimeter handoffs, not surveyed terminals.
const step=5,N=129,size=N*N,dirs=[1,N,-1,-N]
// Ephemeral routing hint. Never taken from a saved design.
export const deckEntry=Symbol('deck entry')
const xy=i=>[(i%N-64)*step,(Math.floor(i/N)-64)*step]
const index=(x,y)=>Math.round(x/step)+64+(Math.round(y/step)+64)*N
export const kinds={feed:'הספק ראשי',negative:'חזרת מצבר',power:'חלוקת חשמל',can:'CAN',signal:'תקשורת וחיווי'}
export const colors={feed:'#ff9a52',negative:'#b6a6ff',power:'#ff526c',can:'#4ee6be',signal:'#59bcff'}
export function makePlan(devices,dims,margin=6,zones=[],deck=null,connector=null){
 const byId=Object.fromEntries(devices.map(d=>[d.id,d]))
 const boxes=devices.filter(d=>d.panel).map(d=>{const [w,h]=d.bounds||dims(d);return {...d,w:w/2,h:h/2}})
 const blocked=new Uint8Array(size),usage=new Uint8Array(size),edges=new Uint8Array(size)
 for(let i=0;i<size;i++){
  const [x,y]=xy(i),a=Math.abs(x),b=Math.abs(y)
  blocked[i]=a>305||b>300||(deck?(a>deck.w/2-5||b>deck.h/2-5):(a>140&&b>140))||zones.some(z=>Math.abs(x-z.x)<=z.w/2+margin&&Math.abs(y-z.y)<=z.h/2+margin)||boxes.some(o=>Math.abs(x-o.x)<o.w+margin&&Math.abs(y-o.y)<o.h+margin)
  edges[i]=Math.min(305-a,300-b,Math.max(140-a,140-b))<=15?1:0
 }
 function anchor(d,other,type,lane){
  if(!d||d.pending)return null
  const entry=d[deckEntry]?.[type]??(type==='can'&&d[deckEntry]?.[lane<0?'incoming':'outgoing'])
  if(entry){
   const [x,y]=entry
   if(x%step||y%step||Math.abs(x)>305||Math.abs(y)>300||blocked[index(x,y)])return null
   const p=[x,y]
   if(d.panel)p.terminal=[d.x,d.y]
   return p
  }
  if(deck&&d.edge){
   // Only route to the accessible edge, never through the moving module.
   const ex=Math.min(300,Math.floor((deck.w/2-5)/step)*step)
   const ey=Math.min(295,Math.floor((deck.h/2-5)/step)*step)
   const side=Math.abs(d.x)-deck.w/2>=Math.abs(d.y)-deck.h/2
   const limit=side?ey:ex
   const centre=Math.max(-limit+10,Math.min(limit-10,Math.round((side?d.y:d.x)/step)*step))
   const along=centre+(type==='power'?0:Math.sign(lane)*10)
   return side?[Math.sign(d.x)*ex,along]:[along,Math.sign(d.y)*ey]
  }
  if(!d.panel){
   if(d.parent){
    // Reserve the whole swerve corner. Bundle ends before entering the moving assembly.
    const offset=type==='power'?0:Math.sign(lane)*10
    return Math.abs(d.x)>Math.abs(d.y)?[Math.sign(d.x)*Math.min(300,Math.round(Math.abs(d.x)/5)*5)+offset,Math.sign(d.y)*140]:[Math.sign(d.x)*140,Math.sign(d.y)*Math.min(290,Math.round(Math.abs(d.y)/5)*5)+offset]
   }
   if(d.extra&&['ll4','k8out'].includes(d.key)){
    const clamp=v=>Math.max(-125,Math.min(125,Math.round(v/5)*5))
    const offset=type==='power'?0:10*Math.sign(lane)
    return Math.abs(d.x)>Math.abs(d.y)?[Math.sign(d.x)*305,clamp(d.y)+offset]:[clamp(d.x)+offset,(Math.sign(d.y)||1)*300]
   }
   if(d.id==='front'||d.id==='back')return [type==='power'?-15:15,Math.sign(d.y)*300]
   return null
  }
  const box=boxes.find(b=>b.id===d.id)
  if(Math.abs(d.x)+box.w>310||Math.abs(d.y)+box.h>305||(!deck&&Math.abs(d.x)+box.w>144&&Math.abs(d.y)+box.h>144))return null
  const [w,h]=!d.boxAligned&&d.angle%180?[box.h,box.w]:[box.w,box.h]
  const r=(d.boxAligned?0:d.angle)*Math.PI/180,cos=Math.round(Math.cos(r)),sin=Math.round(Math.sin(r))
  let x=0,y=0
  const port=connector?.(d,other,type,lane)
  if(port){
   const [u,v]=port
   if(w-Math.abs(u)<h-Math.abs(v)){x=Math.sign(u||1)*w;y=Math.max(-h+1,Math.min(h-1,v))}
   else{y=Math.sign(v||1)*h;x=Math.max(-w+1,Math.min(w-1,u))}
  }else if(d.id==='pdh'){
   if(type==='power'){x=((other.ch%10)-4.5)*Math.min(19,w/5);y=other.ch<10?-h:h}
   else{x=type==='can'?w:-w;y=type==='negative'?Math.min(h,12):0}
  }else{
   const dx=other.x-d.x,dy=other.y-d.y
   const sx=dx*cos+dy*sin,sy=-dx*sin+dy*cos
   if(Math.abs(sx)*h>Math.abs(sy)*w){x=Math.sign(sx)*w;y=lane*Math.min(10,h/2)}
   else{y=(Math.sign(sy)||1)*h;x=lane*Math.min(10,w/2)}
  }
  const px=d.x+cos*x-sin*y,py=d.y+sin*x+cos*y
  const vx=Math.abs(x)===w?Math.sign(x)*cos:-Math.sign(y)*sin
  const vy=Math.abs(x)===w?Math.sign(x)*sin:Math.sign(y)*cos
  const i=index(px+vx*(margin+2.5),py+vy*(margin+2.5))
  if(blocked[i]||i<0||i>=size)return null
  const end=xy(i)
  for(const o of boxes)if(o.id!==d.id&&Math.min(px,end[0])<o.x+o.w+2&&Math.max(px,end[0])>o.x-o.w-2&&Math.min(py,end[1])<o.y+o.h+2&&Math.max(py,end[1])>o.y-o.h-2)return null
  if(zones.some(o=>Math.min(px,end[0])<=o.x+o.w/2+margin&&Math.max(px,end[0])>=o.x-o.w/2-margin&&Math.min(py,end[1])<=o.y+o.h/2+margin&&Math.max(py,end[1])>=o.y-o.h/2-margin))return null
  return Object.assign(end,{terminal:[px,py]})
 }
 function search(start,end){
  const src=index(...start),dst=index(...end)
  if(blocked[src]||blocked[dst]||src===dst)return null
  const cost=new Float32Array(size).fill(Infinity),parent=new Int32Array(size).fill(-1)
  const heap=[]
  function put(i,g){
   const f=g+Math.abs(i%N-dst%N)+Math.abs(Math.floor(i/N)-Math.floor(dst/N))
   let n=heap.length
   while(n>0){const j=(n-1)>>1;if(heap[j].f<=f)break;heap[n]=heap[j];n=j}
   heap[n]={i,g,f}
  }
  cost[src]=0;put(src,0)
  while(heap.length){
   const {i,g}=heap[0],last=heap.pop()
   if(heap.length){
    let n=0
    while(2*n+1<heap.length){
     let j=2*n+1
     if(j+1<heap.length&&heap[j+1].f<heap[j].f)j++
     if(heap[j].f>=last.f)break
     heap[n]=heap[j];n=j
    }
    heap[n]=last
   }
   if(g>cost[i])continue
   if(i===dst){
    const result=[]
    for(let k=i;k!==-1;k=parent[k]){result.push(xy(k));usage[k]++}
    return result.reverse()
   }
   for(const delta of dirs){
    const j=i+delta
    if(blocked[j])continue
    const score=g+(edges[j]?1:2)+(parent[i]>=0&&i-parent[i]!==delta?12:0)+usage[j]*4
    if(score>=cost[j])continue
    cost[j]=score;parent[j]=i;put(j,score)
   }
  }
  return null
 }
 const links=[]
 function route(a,b,type){
  const left=byId[a],right=byId[b]
  if(!left||!right)return
  const from=anchor(left,right,type,type==='power'?0:1),to=anchor(right,left,type,type==='power'?0:-1)
  const points=from&&to?search(from,to):null
  if(points&&from.terminal)points.unshift(from.terminal)
  if(points&&to.terminal)points.push(to.terminal)
  links.push({a,b,type,points,mm:points?Math.round(points.slice(1).reduce((n,[x,y],i)=>n+Math.hypot(x-points[i][0],y-points[i][1]),0)):0,reason:points?'':!from||!to?'חסרה נקודת גישה פנויה או מיקום מאושר':'אין מעבר פנוי על הלוח'})
 }
 route('bat','sb','feed');if(connector)route('bat','sb','return');route('sb','main','feed');route('main','pdh','feed');route('sb','pdh','negative')
 for(const d of devices.filter(d=>d.ch!=null).sort((a,b)=>a.ch-b.ch))route('pdh',d.id,'power')
 // Nearest-neighbour proposal with fixed ends, independent of CAN addresses.
 const bus=devices.find(d=>d.key==='bus'&&!d.logical)
 for(const start of [byId.rio,bus].filter(Boolean)){
 let prev=start
 const rest=devices.filter(d=>!d.logical&&d.can!=null&&d.id!=='pdh'&&(d.network||'rio')===start.id)
 while(rest.length){
  const dist=d=>Math.hypot(d.x-prev.x,d.y-prev.y)
  rest.sort((a,b)=>dist(a)-dist(b)||a.id.localeCompare(b.id))
  const next=rest.shift();route(prev.id,next.id,'can');prev=next
 }
 if(start.id==='rio')route(prev.id,'pdh','can')
 }
 for(const d of devices)if(!d.logical&&(d.key==='bus'||d.key==='limit'&&d.dio!=null||d.key==='beam'&&(d.emitter||d.dio!=null)))route('rio',d.id,'signal')
 for(const [a,b] of [['rio','radio'],['radio','front'],['radio','back'],['rio','rsl']])route(a,b,'signal')
 return links
}
export function visible(net,filter,selected){
 return filter==='all'||filter===net.type||(filter==='selected'&&(net.a===selected||net.b===selected))
}
