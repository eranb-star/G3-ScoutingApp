import {createRequire} from 'node:module'
const {transform}=createRequire(createRequire(import.meta.url).resolve('vite'))('esbuild')
import assert from 'node:assert/strict'
import fs from 'node:fs'
const src=fs.readFileSync('src/lib/workspaceRead.ts','utf8')
const {code}=await transform(src,{loader:'ts',format:'cjs'})
const browser={onLine:true},mod={exports:{}}
new Function('module','navigator',code)(mod,browser)
const read=mod.exports.workspaceRead
let attempts=0,aborted=0
const stuck=()=>({abortSignal(signal){
 signal.addEventListener('abort',()=>aborted++)
 return new Promise(()=>{})
}})
assert.deepEqual(await read(()=>++attempts===1?stuck():Promise.resolve({status:200}),10),{status:200})
assert.equal(attempts,2)
assert.equal(aborted,1)
await assert.rejects(read(stuck,10),/timed out/)
assert.equal(aborted,3)
for(const status of [0,408,502,503,504,401,403,404,429,200]){
 attempts=0
 await read(async()=>{attempts++;return {status}})
 assert.equal(attempts,[0,408,502,503,504].includes(status)?2:1)
}
browser.onLine=false
attempts=0
await read(async()=>{attempts++;return {status:0}})
assert.equal(attempts,1)
const boundary=fs.readFileSync('src/components/OfflineCompetitionBoundary.tsx','utf8')
const route=new Function('location','readOfflineAccess',boundary.slice(0,boundary.indexOf('import {'))+';return competitionRoute()')
for(const path of ['/workspace','/robot-build','/scouting','/competition-other','/login'])assert.equal(route({pathname:path},()=>true),false)
for(const path of ['/competition','/competition/display','/'])assert.equal(route({pathname:path},()=>true),true)
assert.equal(route({pathname:'/'},()=>null),false)
console.log('PASS workspace timeouts, retry boundaries and competition routing')
