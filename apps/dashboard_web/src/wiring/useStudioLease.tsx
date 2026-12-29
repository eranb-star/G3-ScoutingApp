import {useEffect,useRef,useState} from 'react'
import {supabase} from '../supabase'
import {getQaTestSession} from '../lib/qaTestSession'

type Params={id:string;client:string;allowed:boolean;active:boolean;held:boolean;dirty:boolean;busy:boolean;holding:(v:boolean)=>void;pick:(en:string,he:string)=>string;saving:()=>boolean}
export function useStudioLease(p:Params){
 const {id,client,active,allowed,held,dirty,busy,holding,pick}=p
 const latest=useRef(p)
 latest.current=p
 const [paused,pause]=useState(false),[failed,fail]=useState(false)
 const control=useRef<null|{yield:()=>void;claim:()=>void}>(null)
 useEffect(()=>{
  pause(false);fail(false)
  if(!active)return
  if(!allowed){holding(false);return}
  let stopped=false,hidden=false,yielded=false,pending=false,owns=latest.current.held
  let timer:number|undefined
  const args={p_id:id,p_client:client}
  const release=async()=>{
   try{
    const r=await supabase.rpc('claim_robot_studio',{...args,p_release:true})
    if(!stopped&&yielded)fail(!!r.error)
   }catch{if(!stopped&&yielded)fail(true)}
  }
  const claim=async()=>{
   if(stopped||yielded||hidden||pending)return
   if(!owns&&document.hidden){timer=window.setTimeout(claim,5000);return}
   window.clearTimeout(timer)
   pending=true
   let retry=2000
   try{
    const result=await supabase.rpc('claim_robot_studio',args)
    const acquired=!result.error&&result.data===true
    if(stopped||yielded||hidden){
     if(acquired)await release()
     return
    }
    owns=acquired
    holding(acquired)
    fail(!!result.error)
    retry=acquired?35000:result.error?15000:2000
   }catch{if(!stopped){holding(false);fail(true);retry=15000}}
   finally{
    pending=false
    if(!stopped&&!hidden&&!yielded)timer=window.setTimeout(claim,retry)
   }
  }
  control.current={
   yield:()=>{
    if(latest.current.dirty||latest.current.busy||latest.current.saving())return
    yielded=true;pause(true);holding(false);window.clearTimeout(timer)
    owns=false;void release()
   },
   claim:()=>{yielded=false;pause(false);void claim()}
  }
  // At pagehide there may be no further event loop turn to resolve Supabase auth.
  let bearer=''
  const sub=supabase.auth?.onAuthStateChange?.((_event,session)=>{bearer=session?.access_token||''})
  const leave=()=>{
   hidden=true;window.clearTimeout(timer)
   const qa=getQaTestSession()
   if(!owns||yielded||latest.current.saving()||!bearer||qa&&Date.now()>=Date.parse(qa.expiresAt))return
   void fetch(import.meta.env.VITE_SUPABASE_URL+'/rest/v1/rpc/claim_robot_studio',{
    method:'POST',keepalive:true,headers:{'Content-Type':'application/json',apikey:import.meta.env.VITE_SUPABASE_ANON_KEY,Authorization:'Bearer '+bearer},
    body:JSON.stringify({...args,p_release:true})
   }).catch(()=>{})
  }
  const resume=()=>{if(hidden){hidden=false;holding(false);void claim()}}
  const wake=()=>{if(!owns&&!document.hidden)void claim()}
  window.addEventListener('pagehide',leave)
  window.addEventListener('pageshow',resume)
  window.addEventListener('online',wake)
  document.addEventListener('visibilitychange',wake)
  void claim()
  return ()=>{
   stopped=true;window.clearTimeout(timer);control.current=null
   window.removeEventListener('pagehide',leave);window.removeEventListener('pageshow',resume)
   window.removeEventListener('online',wake);document.removeEventListener('visibilitychange',wake)
   sub?.data.subscription.unsubscribe()
   if(owns&&!yielded)void release()
  }
 },[active,allowed,id,client])
 if(!active||!allowed)return null
 return <div className="studio-team-sync">
 {held?<button disabled={dirty||busy} onClick={()=>control.current?.yield()}>{pick('Release editing to the team','שחרור העריכה לצוות')}</button>
 :paused?<button onClick={()=>control.current?.claim()}>{pick('Resume editing','חזרה לעריכה')}</button>
 :<span>{pick('Waiting for editing to be released…','ממתינים לשחרור העריכה…')}</span>}
 {held&&dirty&&<small>{pick('Save before handing over','שמרו לפני העברת העריכה')}</small>}
 {failed&&<span role="alert">{pick('Editor lock could not be confirmed','אין אישור מהשרת למצב הנעילה')}</span>}
 </div>
}
