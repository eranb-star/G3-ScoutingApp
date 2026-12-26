import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import './preview-guided-kickoff.mjs'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({channel:'chrome'})
const origin='http://127.0.0.1:'+(process.env.GUIDE_PORT||4297)+'/'
try{
 for(const width of [360,1366]) for(const en of [true,false]){
 const page=await browser.newPage({viewport:{width,height:820}})
 page.setDefaultTimeout(30000)
 await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort())
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 await page.goto(origin+'?teamdemo'+(en?'&en':''))
 const f=page.locator('.tw-form')
 await f.locator('[name=title]').fill('QA')
 const owner=f.getByRole('combobox',{name:en?'Owner':'אחראי לביצוע',exact:true})
 assert.equal(await owner.locator('option[value=c]').count(),0)
 await owner.selectOption('s')
 await f.locator('[name=due]').fill(en?'2027-01-09T20:45':'2027-07-09T20:45')
 await f.locator('summary').click()
 await f.locator('[name=hours]').fill('2.5')
 await f.getByLabel(/CAD|שרטוט/).check()
 await f.getByRole('checkbox',{name:'Lead'}).check()
 await f.locator('[type=submit]').click()
 const [row]=JSON.parse(await page.locator('output').innerText())
 assert.equal(row.due_at,en?'2027-01-09T18:45:00.000Z':'2027-07-09T17:45:00.000Z')
 assert.equal(row.task_routing.lead_team,'software')
 assert.deepEqual(row.members,['l'])
 assert.deepEqual(row.task_routing.partners,['cad'])
 await page.locator('.tw-summary summary').click()
 const b=page.locator('.tw-grid button')
 assert.match(await b.nth(1).innerText(),/0\/1/)
 assert.match(await b.nth(2).innerText(),/0\/0/)
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 assert.deepEqual(errors,[])
 console.log('PASS',width,en?'EN':'HE')
 await page.close()
 }
}finally{await browser.close()}
process.exit(0)
