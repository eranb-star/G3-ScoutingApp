import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({channel:'chrome'})
const url='http://127.0.0.1:'+(process.env.GUIDE_PORT||4297)+'/'
try{
for(const flow of [true,false])for(const en of [true,false])for(const width of [375,1366]){
 const c=await browser.newContext({viewport:{width,height:840}})
 await c.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 const page=await c.newPage()
 page.on('pageerror',e=>console.error(e.message.slice(0,250)))
 page.setDefaultTimeout(8000)
 const path=url+'?'+(flow?'flow&':'')+(en?'en':'')
 await page.goto(path)
 const box=page.locator('.sf').first()
 const open=async()=>{await box.locator('summary').first().click();if(flow)await box.locator('select').first().selectOption('p')}
 await open()
 await box.locator('select[aria-label]').selectOption(flow?'r':'FUEL')
 const form=box.locator('form')
 await form.locator('select').first().selectOption(flow?'m1':'example')
 await form.locator('[name=owner]').selectOption('m')
 await form.locator('[name=test]').fill('Ten trials')
 await form.locator('[name=allocation]').fill('Intake')
 await form.locator('[name=reason]').fill('Initial goal')
 if(flow)await form.locator('.sf-tasks input').check()
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 await form.getByRole('button').first().click()
 await box.getByText(/Saved\. Review|נשמר\. בדקו/).waitFor()
 await box.locator('summary').filter({hasText:'≤'}).first().click()
 await box.locator('section input[type=number]').first().fill('12')
 await box.locator('section strong[role=status]').first().waitFor()
 if(flow)await box.getByText(/Blocked|חסומה/).last().waitFor()
 await page.goto(path+'&student')
 await open()
 await box.locator('summary').filter({hasText:'≤'}).first().waitFor()
 assert.equal(await box.locator('form').count(),0)
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 await c.close()
 console.log('PASS',flow?'project':'practice',en?'EN':'HE',width)
}
}finally{await browser.close()}