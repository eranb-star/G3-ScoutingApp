import {useEffect,useRef} from 'react'

// Only for read-only project queries. Never retain results across requests or accounts.
let tail:Promise<void> = Promise.resolve()
export function projectRead<T extends {error?:{code?:string}|null}>(
  signal:AbortSignal, read:()=>PromiseLike<T> & {abortSignal?:(signal:AbortSignal)=>PromiseLike<T>}
):Promise<T|undefined>{
  const result=tail.then(async()=>{
    for(let attempt=0;attempt<2;attempt++){
      if(signal.aborted)return
      // A stalled connection must not hold the queue indefinitely.
      const active=new AbortController()
      const cancel=()=>active.abort()
      const deadline=setTimeout(cancel,15000)
      signal.addEventListener('abort',cancel,{once:true})
      let response:T
      try{
        const request=read()
        response=await (request.abortSignal?.(active.signal)??request)
      }catch(error){
        if(signal.aborted)return
        throw error
      }finally{
        clearTimeout(deadline)
        signal.removeEventListener('abort',cancel)
      }
      if(signal.aborted)return
      if(response.error?.code!=='57014'||attempt===1)return response
      await new Promise(resolve=>setTimeout(resolve,350))
    }
  })
  tail=result.then(()=>{},()=>{})
  return result
}

// Collapse repeated mounts, refresh events and superseded navigation.
export function useProjectRead(){
  const current=useRef<AbortController|null>(null)
  const mounted=useRef(true)
  useEffect(()=>{
    mounted.current=true
    return ()=>{mounted.current=false;current.current?.abort()}
  },[])
  return async (delay=0)=>{
    current.current?.abort()
    if(!mounted.current)return
    const controller=current.current=new AbortController()
    await new Promise(resolve=>setTimeout(resolve,delay))
    if(!controller.signal.aborted)return controller.signal
  }
}
