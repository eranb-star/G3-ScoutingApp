import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const origin='https://example.test'
const events={}
let delay=0, available=true, fallback=0
vm.runInNewContext(readFileSync('public/sw.js','utf8'),{
 self:{location:{origin},addEventListener:(name,fn)=>events[name]=fn},
 URL,Response,AbortSignal:{timeout:ms=>ms},
 caches:{match:()=>{fallback++;return new Response('old shell')}},
 fetch:async(req,{signal})=>{
  if(delay>signal)throw Error('timeout')
  return available?new Response(req.url):new Response('error',{status:502})
 }
})
function visit(path){
 let result
 events.fetch({request:{url:origin+path,mode:'navigate',method:'GET'},respondWith:r=>result=r})
 return result
}
delay=7500
assert.equal(await (await visit('/work')).text(),'old shell')
for(const path of ['/robot-build/our-robot?design=abc','/robot-build/our-robot/']){
 available=true
 delay=7500
 assert.equal(await (await visit(path)).text(),origin+path)
 for(const [ms,ok] of [[21000,true],[0,false]]){
  delay=ms
  available=ok
  const failure=await visit(path)
  assert.equal(failure.status,503)
  assert.match(await failure.text(),/href=""/)
 }
 available=true
 assert.equal(await (await visit(path)).text(),origin+path)
}
assert.equal(fallback,1)
console.log('PASS late navigation, timeout, failed response, retry and separate competition fallback')
