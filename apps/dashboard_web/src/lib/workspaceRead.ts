// Only for idempotent workspace reads. Build a fresh query and signal per attempt.
export async function workspaceRead<T>(query:()=>PromiseLike<T>,deadline=8000):Promise<T>{
 for(let attempt=0;;attempt++){
  const controller=new AbortController()
  let timer:ReturnType<typeof setTimeout>|undefined
  try{
   const request=query() as PromiseLike<T>&{abortSignal?:(signal:AbortSignal)=>PromiseLike<T>}
   const result=await Promise.race([request.abortSignal?.(controller.signal)??request,
    new Promise<never>((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error('Workspace read timed out'))},deadline)})])
   const status=(result as {status?:number})?.status
   if(attempt||!navigator.onLine||![0,408,502,503,504].includes(status??-1))return result
  }catch(error){
   if(attempt||!navigator.onLine||!controller.signal.aborted)throw error
  }finally{clearTimeout(timer)}
 }
}
