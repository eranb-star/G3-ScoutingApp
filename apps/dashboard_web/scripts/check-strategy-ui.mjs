import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright')
const b=await chromium.launch({channel:'chrome'})
const url='http://127.0.0.1:'+(process.env.GUIDE_PORT||4297)+'/'
try{
for(const live of [false,true])for(const en of [true,false]){
 const ctx=await b.newContext();await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 const page=await ctx.newPage()
 const errors=[]
 const watch=p=>{p.setDefaultTimeout(5500);p.setDefaultNavigationTimeout(30000);p.on('dialog',d=>d.accept());p.on('pageerror',e=>errors.push(e.message))}
 watch(page)
 const path=url+'?'+(live?'live&published&':'')+(en?'en':'')
 await page.goto(path)
 await page.getByText(en?'Start together · watch the video':'התחלה עם הקבוצה · צפייה בסרטון',{exact:true}).click()
 const nav=page.locator('.sg-path button')
 if(en&&!live){
 await nav.nth(3).click()
 await page.locator('.kg button').first().click()
 await page.getByLabel('Suggested topic').selectOption({index:1})
 await page.locator('.kg section select').nth(1).selectOption('l')
 await page.locator('.kg input[type=time]').fill('21:30')
 await page.getByText('Save draft',{exact:true}).click()
 await page.getByText('Distribute remaining students only',{exact:true}).click()
 assert.match(await page.locator('.kg section').innerText(),/Student/)
 await page.locator('.kg section button').first().click()
 assert.equal(await page.locator('.kg section select').nth(1).inputValue(),'l')
 }
 await nav.nth(4).click()
 await page.locator('.lab').waitFor()
 const student=await ctx.newPage();watch(student)
 await student.setViewportSize({width:375,height:810})
 await student.goto(path+'&student')
 await student.locator('.lab').waitFor()
 for(const p of [page,student]){
 const lab=p.locator('.lab').first()
 assert.equal(await lab.getByText(/FUEL per cycle|כדורי FUEL למחזור/).count(),live?0:1)
 if(live){
 const action=lab.getByLabel(en?'Scoring action from the manual':'שם פעולת הניקוד מספר החוקים')
 await action.fill('TEST')
 assert.match(await lab.innerText(),/TEST/)
 }else{
 const drop=lab.getByLabel(en?'Accuracy drop (percentage points)':'ירידה בדיוק (נקודות אחוז)')
 await drop.fill('15')
 assert.match(await lab.locator('.lab-defense').innerText(),/55%/)
 await drop.fill('0')
 }
 for(const i of [1,2,3,0]){
 await p.locator('.lab-tabs button').nth(i).click()
 const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
 assert.ok(overflow<=2,'overflow '+overflow+' '+path+' '+i)
 }
 }
 if(process.env.GUIDE_CAPTURE&&!live&&!en)await student.screenshot({path:process.env.GUIDE_CAPTURE})
 await student.locator('.sg-controls button').first().click()
 await student.locator('.sg-path button').nth(3).locator('b').waitFor()
 await student.getByText(en?'Return to group':'חזרה לקבוצה',{exact:true}).first().click()
 await page.locator('.sg-controls button').first().click()
 await page.locator('.sg-path button[aria-current]').filter({hasText:'4'}).waitFor()
 await nav.nth(4).click()
 await page.locator('.lab').waitFor()
 if(live){
 const inputs=page.locator('.lab input')
 for(const [i,v] of [[0,'Test'],[1,'60'],[2,'10'],[4,'80'],[5,'2']])await inputs.nth(i).fill(v)
 await inputs.last().fill('local fixture')
 }
 await page.getByText(en?'Show estimate to audience':'הצגת האומדן לקהל',{exact:true}).click()
 await page.locator('main[lang] p[dir="auto"]').waitFor()
 await page.keyboard.press('Escape')
 await ctx.setOffline(true)
 await page.getByText(en?'Share a new version':'שיתוף גרסה חדשה',{exact:true}).click()
 await page.waitForFunction(()=>Object.keys(localStorage).some(k=>k.startsWith('g3.outbox.')))
 await ctx.setOffline(false)
 await page.waitForFunction(()=>!Object.keys(localStorage).some(k=>k.startsWith('g3.outbox.')))
 const count=await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('qa')).flatMap(k=>JSON.parse(localStorage[k])).filter(r=>(r.body||r.payload?.guided||'').includes('"model"')).length)
 assert.equal(count,1)
 await page.locator('.lab article button:visible').first().waitFor()
 if(en){
 await page.getByText('Plan a test',{exact:true}).first().click()
 if(live){

 await page.waitForURL('**/season-planning?**')
 const finding=new URL(page.url()).searchParams.get('finding')
 assert.ok(finding)
 await page.goto(path+'&view=prototypes&finding='+finding)
 await page.getByText('Save draft, then assign below',{exact:true}).click()
 await page.getByText('Assign a task',{exact:true}).waitFor()
 await page.goto(path)
 }else{
 await page.locator('select[name=owner]').first().selectOption('s')
 await page.getByText('3. Assign in rehearsal only',{exact:true}).first().click()
 await page.getByText('Back to guided session',{exact:true}).click()
 }
 await nav.nth(6).click()
 await page.getByText('Report measured cycle and accuracy',{exact:true}).first().click()
 const fields=page.locator('article.lab input')
 for(const [i,v] of ['8','9','10'].entries())await fields.nth(i).fill(v)
 await page.getByText('Report for review',{exact:true}).first().click()
 await page.getByText('Approve as a new version',{exact:true}).click()
 await page.getByText('Approved',{exact:true}).first().waitFor()
 await nav.nth(5).click()
 await page.getByText('Measurement accepted by facilitator',{exact:true}).waitFor()
 assert.equal(await page.locator('.lab > article').count(),2)
 }
 for(const i of [5,6,7,1,2,3]){
 if(await nav.nth(i).isEnabled())await nav.nth(i).click()
 await page.locator('.sg-path button[aria-current]').filter({hasText:String(i+1)}).waitFor()
 }
 assert.deepEqual(errors,[])
 console.log('Passed',path,'both roles, navigation, presentation, offline replay')
 await ctx.close()
}
}finally{await b.close()}
