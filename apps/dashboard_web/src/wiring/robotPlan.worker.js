import {planLab} from '../../prototype/auto'
import {initializeMeshes,cadEnvelope} from '../../prototype/model'
import {deckEntry} from './routes.mjs'

self.onmessage=({data:{state,pack,registration}})=>{
 initializeMeshes(pack)
 state.devices.forEach((device,i)=>{
  const [mount,entry]=registration[i]
  if(mount)device[cadEnvelope]=mount
  if(entry)device[deckEntry]=entry
 })
 const {rows,faults}=planLab(state)
 self.postMessage({rows,faults})
}
