import {Box3,Vector3} from 'three'
import {cadEnvelope} from '../../prototype/model'
import {deckEntry} from './routes.mjs'
import {planLab} from '../../prototype/auto'

// Immutable device snapshots are replaced on every move. Never reuse across revisions.
const plans=new WeakMap()
export function planFor(state){
 if(!plans.has(state))plans.set(state,planLab(state))
 return plans.get(state)
}
export function prepareProposal(state,pack){
 let worker,timer,done
 const ready=new Promise(resolve=>{done=resolve})
 function stop(){clearTimeout(timer);worker?.terminate();done()}
 try{
  worker=new Worker(new URL('./robotPlan.worker.js',import.meta.url),{type:'module'})
  timer=setTimeout(stop,15000)
  worker.onerror=stop
  worker.onmessageerror=stop
  worker.onmessage=({data:{rows,faults}})=>{
   try{
    // Structured cloning strips the Box3 and Vector3 prototypes.
    for(const row of rows)for(const end of row.fit?.ends||[]){
     if(end?.box)end.box=new Box3(new Vector3().copy(end.box.min),new Vector3().copy(end.box.max))
    }
    plans.set(state,{rows,faults,by:Object.fromEntries(state.devices.map(d=>[d.id,d]))})
   }finally{stop()}
  }
  worker.postMessage({state,pack,registration:state.devices.map(d=>[d[cadEnvelope],d[deckEntry]])})
 }catch{stop()}
 return {ready,stop}
}
