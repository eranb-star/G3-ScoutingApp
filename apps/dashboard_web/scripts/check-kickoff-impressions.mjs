import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import './preview-guided-kickoff.mjs'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright')
const b=await chromium.launch({channel:'chrome'})
let code=1
try{
for(const live of [false,true])for(const en of [false,true]){
const ctx=await b.newContext()
const origin='http://127.0.0.1:'+(process.env.GUIDE_PORT||4297)+'/'
await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort())
const m=await ctx.newPage(),s=await ctx.newPage(),errors=[]
for(const t of [s,m]){t.setDefaultTimeout(9000);t.on('dialog',d=>d.accept());t.on('pageerror',e=>errors.push(e.message))}
await s.setViewportSize({width:375,height:812})
const url=origin+'?'+(live?'live&published&':'')+(en?'en':'')
await m.goto(url)
await m.getByText(en?'Start together · watch the video':'התחלה עם הקבוצה · צפייה בסרטון',{exact:true}).first().click()
await m.locator('.first-board').waitFor()
await s.goto(url+'&student')
const fields=s.locator('.first-form textarea'),send=s.locator('.first-form button')
await send.waitFor()
assert.equal(await fields.count(),3)
assert.equal(await send.count(),1)
assert.ok(await send.isDisabled())
for(const [i,v] of ['cycles','intake','חוק?'].entries())await fields.nth(i).fill(v)
await s.reload()
assert.equal(await fields.last().inputValue(),'חוק?')
await ctx.setOffline(true)
await send.click()
const queue=flag=>s.waitForFunction(f=>Object.keys(localStorage).some(k=>k.startsWith('g3.outbox.'))===f,flag)
await queue(true)
await fields.first().fill('draft2')
await ctx.setOffline(false)
await queue(false)
await m.reload()
const item=m.locator('.first-board>section')
await item.first().waitFor()
assert.equal(await item.count(),1)
assert.equal(await item.locator('.first-fields p').count(),3)
await m.locator('.first-board input[type=search]').fill('intake')
await m.locator('.first-board select').first().selectOption('3')
await item.locator('summary').click()
await item.locator('select[name=state]').selectOption(en?'Resolved':'נפתר')
await item.locator('input[name=reason]').fill('answered')
await item.locator('form button').click()
await item.waitFor({state:'detached'})
await s.reload()
await s.getByText(/answered/).first().waitFor()
assert.equal(await fields.first().inputValue(),'draft2')
for(const t of [s,m])assert.ok(await t.evaluate(()=>[...document.querySelectorAll('.first-form,.first-board')].every(el=>el.scrollWidth<=el.clientWidth+1)))
await m.locator('.sg-path button').nth(7).click()
await m.getByText(en?'Open questions · 0':'שאלות פתוחות · 0',{exact:true}).first().waitFor()
assert.deepEqual(errors,[])
console.log('PASS',live?2027:2026,en?'English':'Hebrew')
await ctx.close()
}
code=0
}catch(e){console.error(e.stack)}finally{await b.close();process.exit(code)}
