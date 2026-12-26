import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import './preview-guided-kickoff.mjs'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({channel:'chrome'})
const origin='http://127.0.0.1:'+(process.env.GUIDE_PORT||4297)+'/'
try{
for(const width of [360,1366])for(const en of [true,false]){
 const page=await browser.newPage({viewport:{width,height:800}})
 page.setDefaultTimeout(7500)
 await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort())
 const errors=[]
 page.on('pageerror',e=>{console.error(e.message);errors.push(e)})
 const check=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 await page.goto(origin+'?portfolio'+(en?'&en':''))
 const rows=page.locator('.pf-row')
 await rows.first().waitFor()
 assert.equal(await rows.count(),34)
 await check()
 const year=page.locator('.pf-actions select').first()
 await year.selectOption('2026')
 assert.match(await rows.innerText(),/Festival/)
 await year.selectOption('pending')
 assert.match(await rows.innerText(),/Legacy/)
 await year.selectOption('2027')
 await page.getByRole('searchbox').fill('Chassis')
 assert.equal(await rows.count(),1)
 await rows.locator('[aria-pressed]').click()
 await rows.locator('.pf-title').click()
 await page.getByText('Return',{exact:true}).click()
 assert.equal(await page.getByRole('searchbox').inputValue(),'Chassis')
 assert.equal(await rows.locator('[aria-pressed]').getAttribute('aria-pressed'),'true')
 await page.getByText(en?'Organize':'סידור פרויקטים',{exact:true}).click()
 await page.locator('.pf-edit input').first().check()
 await check()
 await page.locator('.pf-pane form button').first().click()
 await page.getByText(/Confirm changes|אישור שינויים/).waitFor()
 await page.goto(origin+'?portfolio&student'+(en?'&en':''))
 await rows.first().waitFor()
 assert.equal(await page.getByText(/Organize|סידור פרויקטים|פרויקט חדש|New project/).count(),0)
 assert.equal(errors.length,0)
 await page.close()
 console.log('PASS',width,en?'EN':'HE')
}
}finally{await browser.close()}
process.exit(0)
