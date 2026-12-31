// Input: OpenCascade STEP tessellation in millimetres. No private robot CAD.
const fs=require('node:fs'),assert=require('node:assert/strict')
const pack={}
for(const key of ['systemcore','vh2']){
 const {pts,idx}=JSON.parse(fs.readFileSync('../../../g3-lab.local/'+key+'.raw.json'))
 const axes=[0,1,2].map(j=>pts.filter((_,i)=>i%3===j))
 const center=axes.map(a=>(Math.min(...a)+Math.max(...a))/2)
 const ext=axes.map(a=>Math.max(...a)-Math.min(...a))
 const ref=key==='systemcore'?[135.5,71.5,28.62]:[121.4,52,32.2]
 assert(ext.every((v,i)=>Math.abs(v-ref[i])<.05))
 const n=pts.length/3
 assert(n<65536&&idx.length%3===0&&idx.every(i=>i>=0&&i<n))
 pack[key]=[Buffer.from(Int16Array.from(pts,(p,i)=>Math.round((p-center[i%3])*20)).buffer).toString('base64'),Buffer.from(Uint16Array.from(idx).buffer).toString('base64'),n]
 console.log(key,n,idx.length/3)
}
fs.writeFileSync('src/lib/control2027.json',JSON.stringify(pack))
