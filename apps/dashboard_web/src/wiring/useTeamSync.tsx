import {useEffect,useRef,useState} from 'react'
import {supabase} from '../supabase'
import {cadCall,studioOpen,type SavedStudio} from '../lib/robotStudioApi'
import type {StudioScene} from '../lib/robotStudio'

type Params={id:string;revision:number;scene:StudioScene|null;dirty:boolean;pending:boolean;blocked:boolean;enabled:boolean;editor:boolean;saving:()=>boolean;save:()=>Promise<void>;receive:(row:SavedStudio)=>void;pick:(en:string,he:string)=>string}
export function useTeamSync(p:Params){
 const {id,revision,scene,dirty,pending,blocked,enabled,editor,pick}=p
 const [automatic,toggle]=useState(false),[warning,warn]=useState(''),[cad,setCad]=useState('')
 const [probe,probeAgain]=useState(0)
 const [conflict,setConflict]=useState(false)
 const [failure,fail]=useState('')
 const latest=useRef(p)
 latest.current=p
 const active=!!(enabled&&scene&&revision>0)
 useEffect(()=>{toggle(false);warn('');setConflict(false);setCad('');fail('')},[id,enabled,editor])
 useEffect(()=>{
  if(!active)return
  let alive=true,running=false
  async function follow(){
   if(!alive||running||document.hidden||latest.current.saving())return
   running=true
   try{
    const head=await supabase.from('robot_studio_scenes').select('revision').eq('id',id).maybeSingle()
    if(!alive)return
    if(head.error)throw head.error
    if(!head.data){toggle(false);warn(pick('Access unavailable. Reopen the design.','אין גישה. פתחו את התכנון מחדש.'));return}
    const valid=()=>alive&&latest.current.id===id&&!latest.current.saving()
    if(!valid())return
    if(head.data.revision<=latest.current.revision){warn('');setConflict(false);return}
    const row=await studioOpen(id)
    if(!valid()||row.revision<=latest.current.revision)return
    const now=latest.current
    if(now.dirty||now.pending){toggle(false);setConflict(true);return}
    if(now.blocked)return
    now.receive(row);warn('');setConflict(false)
   }catch{if(alive)warn(pick('Sync unavailable. Retrying…','אין אישור סנכרון. מנסה שוב…'))}
   finally{running=false}
  }
  const timer=setInterval(follow,8000)
  window.addEventListener('online',follow)
  document.addEventListener('visibilitychange',follow)
  return ()=>{alive=false;clearInterval(timer);window.removeEventListener('online',follow);document.removeEventListener('visibilitychange',follow)}
 },[active,id])
 useEffect(()=>{
  if(!active||!editor||!automatic||!dirty||pending||blocked||conflict)return
  const timer=setTimeout(async()=>{
   const n=latest.current
   if(n.scene!==scene||n.id!==id||n.pending||n.blocked||!n.editor||n.saving())return
   try{await n.save()}catch{if(latest.current.id===id){toggle(false);fail(pick('Automatic save stopped. Check the draft and save again.','השמירה האוטומטית נעצרה. בדקו את הטיוטה ושמרו שוב.'))}}
  },2600)
  return ()=>clearTimeout(timer)
 },[active,editor,automatic,dirty,pending,blocked,conflict,scene,revision,id])
 const sources=JSON.stringify(scene?.assets.filter(a=>a.kind==='onshape'&&a.sourceId).map(a=>[a.sourceId,a.snapshotId,a.name])||[])
 useEffect(()=>{
  if(!active||!editor||!automatic||sources==='[]'){setCad('');return}
  let alive=true,busy=false
  const queue=JSON.parse(sources) as [string,string,string][]
  const ids=[...new Set(queue.map(a=>a[0]))]
  const updates=new Map<string,string>()
  let index=0
  async function check(){
   if(!alive||busy)return
   if(document.hidden||!navigator.onLine){setCad(pick('Onshape check deferred','בדיקת Onshape נדחתה'));return}
   busy=true
   const sourceId=ids[index++%ids.length]
   try{
    const response=await cadCall('snapshot',{sourceId})
    if(!response?.snapshot?.id)throw Error()
    if(!alive)return
    updates.set(sourceId,response.snapshot.id)
    const changed=queue.filter(([src,version])=>updates.has(src)&&updates.get(src)!==version)
    setCad(changed.length?pick('New CAD revision. Select the part and review before replacing','גרסת CAD חדשה. בחרו בחלק ובדקו לפני החלפה')+' · '+changed.map(a=>a[2]).join(', '):pick('Onshape checked','נבדק מול Onshape')+' '+updates.size+'/'+ids.length+' · '+new Date().toLocaleTimeString())
   }catch{if(alive)setCad(pick('Onshape check incomplete. Imported revision retained.','בדיקת Onshape לא הושלמה. הגרסה המיובאת נשמרה.'))}
   finally{busy=false}
  }
  setCad(pick('Checking Onshape…','בודק מול Onshape…'))
  const initial=setTimeout(check,800)
  const timer=setInterval(check,Math.max(60000,300000/ids.length))
  return ()=>{alive=false;clearTimeout(initial);clearInterval(timer)}
 },[active,editor,automatic,sources,probe])
 if(!active)return null
 return <div className="studio-team-sync" role="status">
 {editor&&<label><input type="checkbox" checked={automatic} disabled={conflict||(!automatic&&dirty)} onChange={e=>{fail('');toggle(e.target.checked)}}/>{pick('Auto-save design and wiring · check Onshape','שמירה אוטומטית של התכנון והחיווט · בדיקת Onshape')}</label>}
 <span>{conflict?pick('Newer version available. Your draft was preserved.','יש גרסה חדשה יותר. הטיוטה שלך נשמרה מקומית.'):warning|| (dirty?automatic&&!pending?pick('Waiting to save','ממתין לשמירה'):pick('Unsaved changes · save to share','שינויים מקומיים · שמרו כדי לשתף'):pick('Following saved changes','מעקב אחרי גרסאות משותפות')+' · v'+revision)}</span>
 {failure&&dirty&&<span role='alert'>{failure}</span>}
 {cad&&<><span>{cad}</span><button type='button' disabled={cad.endsWith('…')} onClick={()=>probeAgain(v=>v+1)}>{pick('Check Onshape now','בדיקה עכשיו מול Onshape')}</button></>}</div>
}
