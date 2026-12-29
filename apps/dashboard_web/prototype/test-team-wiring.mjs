import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const require=createRequire(import.meta.url)
const es=createRequire(require.resolve('vite'))('esbuild')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE)
process.env.STUDIO_PROPOSAL_FIXTURE='1'
const {db,owner,viewer,as}=await import('../scripts/test-robot-studio-storage.mjs')
const id=randomUUID(),client=randomUUID()
await db.exec('reset role')
await db.query('update team_members set active=true where id=$1',[viewer])
const build=await es.build({bundle:true,write:false,outdir:'out',jsx:'automatic',plugins:[{name:'testTransport',setup(b){
 b.onResolve({filter:/\/(robotStudioApi|supabase)$/},()=>({path:'api',namespace:'fixture'}))
 b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:`
 export const supabase={from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:await window.read()})})})})}
 export const studioOpen=()=>window.read()
 export const cadCall=()=>{throw Error('No CAD network in isolated test')}
 `}))
}}],stdin:{resolveDir:process.cwd(),loader:'jsx',contents:`
 import React,{useState} from 'react'
 import {createRoot} from 'react-dom/client'
 import {useTeamSync} from './src/wiring/useTeamSync'
 import {useStudioWiring} from './src/wiring/StudioWiring'
 import {newScene,newPart} from './src/lib/robotStudio'
 const model=newScene()
 for(const [id,w,x,z] of [['deck',.5,0,-.002],['pdh',.12,-.1,.002],['radio',.06,.1,.002]]){
  const p=newPart('panel')
  Object.assign(p,{id,name:id,position:[x,0,z]});Object.assign(p.shape,{width:w,height:w,length:.004})
  model.options[0].parts.push(p)
 }
 window.start=async editor=>{
  if(editor)await window.persist(0,model)
  const row=await window.read()
  function App(){
   const [s,set]=useState(row),[dirty,change]=useState(false)
   const update=f=>{let n=structuredClone(s);f(n.document.options[0]);set(n);change(true)}
   const sync=useTeamSync({...s,scene:s.document,dirty,editor,enabled:true,saving:()=>false,save:async()=>{const revision=await window.persist(s.revision,s.document);set({...s,revision});change(false)},receive:set,pick:(a,b)=>b})
   const w=useStudioWiring(s.document,new Map(),['qa',s.id],'radio',()=>{},true,editor?[['deck','deck'],['pdh','pdh'],['radio','radio']]:null,{write:editor?draft=>update(o=>o.wiring=draft):undefined})
   return <>{sync}{w.panel}{editor&&<button onClick={()=>update(o=>o.parts[2].position[0]+=.04)}>move</button>}</>
  }
  createRoot(document.body.appendChild(document.createElement('main'))).render(<App/>)
 }`}})
const browser=await chromium.launch({channel:'chrome'})
try{
 let queue=Promise.resolve()
 const serial=fn=>{const p=queue.then(fn);queue=p.catch(()=>{});return p}
 const errors=[]
 async function page(editor){
  const p=await browser.newPage({viewport:{width:editor?1366:390,height:844}})
  p.on('pageerror',e=>errors.push(e.message))
  const user=editor?owner:viewer
  await p.exposeFunction('persist',(revision,doc)=>serial(async()=>{
   await as(user)
   const result=await db.query('select save_robot_studio($1,$2,$3,$4,$5) as n',[id,revision,doc,randomUUID(),client])
   if(!revision)await db.query('select share_robot_studio($1,$2,$3)',[id,viewer,'viewer'])
   return result.rows[0].n
  }))
  await p.exposeFunction('read',()=>serial(async()=>{await as(user);return (await db.query('select * from robot_studio_scenes where id=$1',[id])).rows[0]}))
  await p.route('https://studio.test/',route=>route.fulfill({contentType:'text/html',body:'<body></body>'}))
  await p.goto('https://studio.test/')
  await p.addScriptTag({content:build.outputFiles.find(f=>f.path.endsWith('.js')).text})
  assert.deepEqual(errors,[])
  await p.evaluate(editor=>window.start(editor),editor)
  await p.getByText('תכנון חיווט בתלת־ממד').click({timeout:3000})
  return p
 }
 const a=await page(true),b=await page(false)
 await a.getByRole('checkbox').check()
 await a.getByText('שיוך כל רכיבי הדוגמה').click()
 const status=b.locator('[aria-live]')
 await status.getByText(/1 מתוך 1/).waitFor({timeout:15500})
 const first=await status.innerText()
 await a.getByText('move',{exact:true}).click()
 await b.getByText(/v3/).waitFor({timeout:15500})
 assert.notEqual(await status.innerText(),first)
 assert.equal(await b.getByText('עדכון שיוך').count(),0)
 assert.deepEqual(errors,[])
 await as(owner)
 assert.equal((await db.query('select revision from robot_studio_versions where scene_id=$1',[id])).rows.length,3)
 console.log('Chrome desktop writer -> SQL versions 1/2/3 -> phone read-only follower passed')
}finally{await browser.close();await db.close()}
