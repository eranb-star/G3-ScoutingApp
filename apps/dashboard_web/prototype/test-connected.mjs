import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE)
const dir=resolve('../../../g3-lab.local')+'/'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{for(const width of [390,1366]){
 const p=await browser.newPage({viewport:{width,height:844},hasTouch:width<500})
 p.setDefaultTimeout(6500)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,160))})
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')})
 const click=async name=>p.getByRole('button',{name,exact:typeof name==='string'}).first().click()
 const see=async text=>p.getByText(text,{exact:false}).first().waitFor()
 const ok=async()=>{assert.deepEqual(errors,[]);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
 try{
 await p.goto(pathToFileURL(dir+'G3-Connected.html').href)
 await see('מפת הרובוט');await see('הנעה ושלדה');await p.screenshot({path:dir+'connected'+width+'.jpg'});await ok()
 await click(/הנעה ושלדה/);await click(/מודול קדמי ימני/);await see('שרטוט שונה')
 await click('Onshape');await p.locator('[name=snapshot]').selectOption('B')
 p.once('dialog',d=>d.accept());await click('אישור ושיוך שרטוט');await see('השיוך נשמר לצוות')
 assert.equal(await p.evaluate(()=>window.db.season_current[0].payload.tree.drive.cad.snapshot),'B')
 await click('מבנה');await click(/חיישן זווית/);await p.locator('[name=scope]').selectOption('angle');await click('שמירת שיוך לצוות')
 await click(/משימות · 1/);await see('כיול זווית');await see('חסומה');await ok()
 await click('מודול קדמי ימני');await click(/משימות · 4/);assert.equal(await p.locator('.sys .job').count(),4)
 await p.getByText('למשימה בגאנט').last().click();await p.locator('dialog').waitFor();await ok()
 for(const role of ['member','team_leader']){
 await p.getByLabel('תפקיד בדיקה').selectOption(role);await see('הנעה ושלדה')
 await click(/הנעה ושלדה/);await click(/מודול קדמי ימני/)
 assert.equal(await p.getByText('ניתוק מהמכלול').count(),0)
 assert.equal(await p.getByText('＋ מערכת או משימות').count(),role==='member'?0:1)
 await click(/חיווט ·/);await p.locator('.wireline').first().click()
 await p.locator('canvas').first().waitFor();await ok();await click(/חזרה ללוח המערכות/)
 }
 await p.getByText('פתיחת התכנון באלקטרוניקה').click()
 await see('הפעלת עריכה כאן');await ok()
 console.log('PASS',width)
 }catch(e){console.log((await p.locator('body').ariaSnapshot()).slice(-950));throw e}
 await p.close()
}}finally{await browser.close()}
