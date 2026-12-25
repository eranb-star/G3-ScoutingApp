import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import ts from 'typescript'
const source=readFileSync(new URL('../src/lib/qaTestSession.ts',import.meta.url),'utf8')
const {qaStorageKey,migrateQaStorage,QA_AUTH_KEY}=await import('data:text/javascript;base64,'+Buffer.from(ts.transpile(source,{module:ts.ModuleKind.ESNext})).toString('base64'))
const storage=()=>{
  const data=new Map()
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
}
const mentor={id:'session1',targetId:'mentor'}, student={id:'session2',targetId:'student'}
const old=JSON.stringify({user:{id:'mentor'}})
for(const value of [old,'invalid','{"user":{"id":"student"}}']){
  const s=storage()
  s.setItem('admin','unchanged')
  s.setItem(QA_AUTH_KEY,value)
  migrateQaStorage(mentor,s)
  assert.equal(s.getItem(qaStorageKey(mentor)),value===old?old:null)
  assert.equal(s.getItem(QA_AUTH_KEY),null)
  assert.equal(s.getItem('admin'),'unchanged')
}
assert.notEqual(qaStorageKey(mentor),qaStorageKey({...mentor,id:'another'}))
globalThis.window={location:{href:'https://fixture.invalid/'},addEventListener(){},removeEventListener(){}}
globalThis.document={visibilityState:'visible'}
const {AuthClient}=await import('@supabase/supabase-js')
const clients=[]
async function tab(storageKey,id){
  const s=storage()
  s.setItem(storageKey,JSON.stringify({user:{id},access_token:'fixture',refresh_token:'fixture',expires_at:Date.now()/1000+3600}))
  const auth=new AuthClient({storageKey,storage:s,detectSessionInUrl:false,autoRefreshToken:false,fetch:()=>{throw Error('offline fixture')}})
  clients.push(auth)
  const events=[]
  auth.onAuthStateChange((event,session)=>events.push([event,session?.user.id]))
  await auth.getSession()
  return events
}
try{
  const legacy=await tab(QA_AUTH_KEY,'mentor')
  const isolated=await tab(qaStorageKey(mentor),'mentor')
  const regular=await tab('normal-user-fixture','regular')
  await tab(qaStorageKey(student),'student')
  await tab(QA_AUTH_KEY,'student')
  await new Promise(r=>setTimeout(r,150))
  assert.ok(legacy.some(([,id])=>id==='student'),'old key must reproduce cross-tab event')
  for(const [events,owner] of [[isolated,'mentor'],[regular,'regular']]){
    assert.ok(events.length && events.every(([,id])=>id===owner))
  }
  console.log('PASS: reproduced legacy cross-tab sign-in, isolated QA and normal sessions, checked migration')
}finally{for(const c of clients)c.dispose()}
