import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import fs from 'node:fs'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright')
const html='<div id="root"></div><script type="module" src="/assets/entry.js"></script>'
let mismatch=false
const server=createServer((req,res)=>{
 res.setHeader('Cache-Control','no-store')
 if(req.url==='/sw.js'){res.setHeader('Content-Type','application/javascript');return res.end(fs.readFileSync('public/sw.js'))}
 if(req.url.startsWith('/assets/')&&!mismatch){res.setHeader('Content-Type','text/javascript');return res.end('document.getElementById("root").innerText="Ready"')}
 res.setHeader('Content-Type','text/html');res.end(html)
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const b=await chromium.launch({channel:'chrome'})
try{
 const c=await b.newContext(),p=await c.newPage(),url='http://127.0.0.1:'+server.address().port
 await p.goto(url)
 await p.evaluate(async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready;localStorage.setItem('unsent','sample')})
 await p.reload()
 await p.evaluate(async()=>{const cache=await caches.open('g3-team-hub-shell-v3');await cache.put('/assets/entry.js',new Response('<html></html>',{headers:{'Content-Type':'text/html'}}))})
 await p.reload()
 assert.equal(await p.locator('#root').innerText(),'Ready','Must recover from cached navigation fallback')
 mismatch=true
 await p.evaluate(()=>fetch('/assets/missing.js'))
 assert.equal(await p.evaluate(async()=>!!await caches.match('/assets/missing.js')),false)
 await c.setOffline(true)
 await p.goto(url+'/work')
 assert.equal(await p.locator('#root').innerText(),'Ready')
 assert.equal(await p.evaluate(()=>localStorage.getItem('unsent')),'sample')
 console.log('PASS cached HTML recovery, invalid asset refusal, offline reopen and draft preservation')
}finally{await b.close();server.close()}