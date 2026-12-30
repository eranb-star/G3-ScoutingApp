import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE)
const dir=resolve('../../../g3-lab.local')+'/'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{for(const width of [320,390,1366]){
 const p=await browser.newPage({viewport:{width,height:844},hasTouch:width<500})
 p.setDefaultTimeout(6500)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,160))})
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')})
 const click=async name=>p.getByRole('button',{name,exact:typeof name==='string'}).first().click()
 const see=async text=>p.locator('.sys').getByText(text,{exact:false}).first().waitFor()
 const ok=async()=>{assert.deepEqual(errors,[]);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
 try{
 await p.goto(pathToFileURL(dir+'G3-Systems-Start.html').href)
 await see('איך תרצו');await p.locator('.choices img').first().waitFor();await ok()
 const tree=()=>p.evaluate(()=>window.db.season_current[0].payload.tree)
 const save=async()=>{await click('שמירה בלוח המערכות');await see('נשמר בלוח')}
 const menu=()=>click(/הוספה למפת/)
 await click(/מתכנון קיים/);await p.getByLabel('תכנון מקור').selectOption('source')
 await p.locator('.begin details summary').first().click()
 await p.locator('.begin .pick').filter({hasText:'מודול קדמי ימני'}).locator('input').first().check()
 await save();assert.equal(Object.keys(await tree()).length,5)
 await menu();await click(/תבנית הרובוט/);await click(/הצגת רובוט G3/);await p.locator('canvas').first().waitFor();await ok();await click('סגירת ההדמיה');await save();await ok()
 const n=Object.keys(await tree()).length;console.log(width,n)
 assert.equal(n,32);await see('הנעה ושלדה');await p.locator('.overview img').first().waitFor()
 await menu();await click(/תבנית הרובוט/);assert(await p.getByText('שמירה בלוח המערכות').first().isDisabled())
 await click('ביטול וחזרה ללוח')
 await menu();await click(/התחלה מאפס/);await p.getByLabel('שם במפה').fill('איסוף');await save();await see('איסוף')
 assert.equal(Object.keys(await tree()).length,n+1)
 await p.getByLabel('תפקיד בדיקה').selectOption('member');await see('איסוף');await ok()
 assert.equal(await p.locator('.overview img').count(),4)
 assert.equal(await p.getByText('＋ הוספה למפת הרובוט').count(),0)
 assert.equal(await p.evaluate(()=>window.db.robot_studio_scenes.length),1)
 await click(/הצגת רובוט G3/);await p.locator('canvas').first().waitFor();await click('סגירת ההדמיה')
 await p.locator('.overview button').filter({hasText:'הנעה ושלדה'}).click()
 await see('מודול קדמי ימני');await ok()
 }catch(e){console.log((await p.locator('.sys').first().innerText({timeout:1000}).catch(()=>'' )).slice(0,480));throw e}finally{await p.close()}
}}finally{await browser.close()}
