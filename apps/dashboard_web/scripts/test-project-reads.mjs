import {createServer} from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}})
try{
  const {projectRead}=await server.ssrLoadModule('/src/lib/projectReads.ts')
  const stale=new AbortController(),current=new AbortController(),pending=new AbortController()
  const events=[]
  const first=projectRead(stale.signal,()=>({
    abortSignal(signal){
      events.push('first')
      return new Promise(resolve=>signal.addEventListener('abort',()=>resolve({data:'old'})))
    }
  }))
  const skipped=projectRead(pending.signal,async()=>events.push('obsolete'))
  const next=projectRead(current.signal,async()=>events.push('next'))
  await Promise.resolve()
  assert.deepEqual(events,['first'])
  pending.abort()
  stale.abort()
  assert.deepEqual(await Promise.all([first,skipped,next]),[undefined,undefined,2])
  for(const [code,recover,expected] of [['57014',true,2],['57014',false,2],['42501',false,1]]){
    let calls=0
    const result=await projectRead(current.signal,async()=>++calls===2&&recover?{data:'new'}:{error:{code}})
    assert.equal(calls,expected)
    assert.deepEqual(result,recover?{data:'new'}:{error:{code}})
  }
  await assert.rejects(projectRead(current.signal,async()=>{throw Error('connection')}))
  assert.equal(await projectRead(current.signal,async()=>42),42)
  console.log('PASS project read serialization, cancellation, stale results, bounded retry, permission failure and queue recovery')
}finally{await server.close()}
