import {useEffect,useRef,useState} from 'react'
import {marker,decode,type RecordLine} from '../lib/sessionGuide'
type Outgoing={id:string;body:string}
// Only user-requested, append-only submissions. Never replay approvals or room commands.
export function useGuideOutbox(scope:string,actor:string,version:string,ready:boolean,lines:RecordLine[],post:(control:boolean,body:string,token?:string)=>Promise<boolean>){
 const key='g3.outbox.'+JSON.stringify([scope,actor,version])+':'
 const [count,setCount]=useState(0),[issue,setIssue]=useState(false)
 const [synced,confirm]=useState(false)
 const [tick,update]=useState(0)
 const running=useRef(false)
 const read=():Outgoing[]=>{
 const entries:Outgoing[]=[]
 for(const k of Object.keys(localStorage).filter(k=>k.startsWith(key))){
 const body=localStorage.getItem(k)||'',id=k.slice(key.length)
 const msg=decode(id,actor,false,body)[0]
 if(!msg||msg.version!==version||!/^[a-f0-9-]{36}$/i.test(id))continue
 entries.push({id,body})
 }
 return entries
 }
 useEffect(()=>{
 const wake=()=>update(i=>i+1)
 const t=setInterval(wake,20000)
 window.addEventListener('online',wake);window.addEventListener('storage',wake)
 return()=>{clearInterval(t);window.removeEventListener('online',wake);window.removeEventListener('storage',wake)}
 },[])
 const current=useRef({post,lines})
 current.current={post,lines}
 const retryAt=useRef(0)
 useEffect(()=>{
 if(!actor||running.current)return
 let pending:Outgoing[]
 try{pending=read()}catch{setIssue(true);return}
 setCount(pending.length)
 if(!ready||!navigator.onLine||!pending.length||Date.now()<retryAt.current)return
 const {id,body}=pending[0]
 const msg=decode(id,actor,false,body)[0]
 const old=current.current.lines.find(x=>x.id===id)
 const confirmed=old&&old.actor===actor&&old.kind===msg.kind&&old.target===msg.target&&old.value===msg.value&&old.version===version
 running.current=true
 void (async()=>{
 try{
 if(confirmed||(!old&&await current.current.post(false,body,id))){
 if(localStorage.getItem(key+id)===body)localStorage.removeItem(key+id)
 retryAt.current=0;setIssue(false);confirm(true)
 }else{retryAt.current=Date.now()+15000;setIssue(true)}
 }catch{retryAt.current=Date.now()+15000;setIssue(true)}
 finally{running.current=false;update(i=>i+1)}
 })()
 },[actor,key,tick,ready])
 async function enqueue(body:string){
 if(!actor||!decode('',actor,false,body).length)return false
 if(body.length>3500){setIssue(true);return false}
 const id=crypto.randomUUID()
 try{
 if(!read().some(x=>x.body===body))localStorage.setItem(key+id,body)
 update(i=>i+1);return true
 }catch{setIssue(true);return ready&&navigator.onLine?post(false,body,id):false}
 }
 let pendingText:string[]=[]
 if(count&&issue){try{pendingText=read().flatMap(x=>decode(x.id,actor,false,x.body).map(m=>m.value))}catch{}}
 return {count,issue,enqueue,synced,pendingText}
}
