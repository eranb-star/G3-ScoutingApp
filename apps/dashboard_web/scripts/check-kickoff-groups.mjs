import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import './preview-guided-kickoff.mjs'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright')
const b=await chromium.launch({channel:'chrome'})
let code=1
try{
for(const live of [false,true])for(const en of [true,false]){
const ctx=await b.newContext()
const origin='http://127.0.0.1:'+(process.env.GUIDE_PORT||4297)+'/'
await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort())
const m=await ctx.newPage(),errors=[]
m.setDefaultTimeout(8000);m.on('dialog',d=>d.accept());m.on('pageerror',e=>errors.push(e.message))
if(!en)await m.setViewportSize({width:375,height:810})
const url=origin+'?'+(live?'live&published&':'')+(en?'en':'')
await m.goto(url)
await m.getByText(en?'Start together · watch the video':'התחלה עם הקבוצה · צפייה בסרטון',{exact:true}).first().click()
await m.locator('.sg-path button').nth(3).click()
const kg=m.locator('.kg'),card=kg.locator('section').last()
const add=async (i,leader)=>{
 await kg.getByText(/Add group|הוספת קבוצה/).click()
 await card.locator('select').first().selectOption({index:i})
 const owner=card.locator('select').nth(1)
 await owner.selectOption(leader)
 assert.doesNotMatch(await owner.textContent(),/Lead|QA Student/)
 if(live)await card.locator('select').last().selectOption('p')
 await card.locator('input[type=date]').fill('2027-01-09')
 if(i===1)assert.ok(await card.getByText(/Save draft|שמירת טיוטה/).isDisabled())
 await card.locator('input[type=time]').fill(i===1?'20:45':'23:59')
}
const save=()=>card.getByText(/Save draft|שמירת טיוטה/).click()
const send=()=>kg.locator('fieldset>button').last().click()
await add(1,'l')
await card.locator('input[type=search]').fill('Stud')
await card.locator('.kg-people input').check()
await save()
await m.reload()
await kg.getByText(/Captain/).first().waitFor()
await send()
const records=m.locator('article[id^="test-"]')
await records.first().waitFor()
const prev=await records.first().innerText()
assert.match(prev,/Captain/);assert.match(prev,/Student/);assert.match(prev,/20:45/)
await add(2,'s')
await kg.locator('[role=alert]').waitFor()
await card.locator('select').nth(1).selectOption('a')
await save()
await send()
await records.nth(1).waitFor()
assert.ok((await Promise.all([records.first().innerText(),records.nth(1).innerText()])).includes(prev))
assert.equal(await records.count(),2)
assert.match((await records.allTextContents()).join(' '),/23:59/)
assert.ok(await kg.evaluate(x=>x.scrollWidth<=x.clientWidth+2))
for(const suffix of ['&student','&student&captain']){
 const s=await ctx.newPage();s.setDefaultTimeout(8000);await s.setViewportSize({width:375,height:810})
 await s.goto(url+suffix)
 const mine=s.locator('article[id^="test-"]')
 await mine.first().waitFor()
 assert.equal(await mine.count(),1)
 const text=await mine.innerText()
 assert.match(text,/Captain/);assert.match(text,/Student/);assert.match(text,/20:45/)
 assert.equal(await s.locator('.kg').count(),0)
 if(live)assert.equal(await mine.locator('a[href*="project=p"]').count(),1)
}
assert.deepEqual(errors,[])
console.log('PASS groups',live?2027:2026,en?'EN':'HE')
await ctx.close()
}
code=0
}catch(e){console.error(e.stack)}finally{await b.close();process.exit(code)}
