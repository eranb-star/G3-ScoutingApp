import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE)
const dir=resolve('../../../g3-lab.local')+'/'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
for(const width of [1366,390,320]){
 const p=await b.newPage({viewport:{width,height:844},hasTouch:width<500})
 p.setDefaultTimeout(4500)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,140))})
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')})
 const click=async name=>p.getByRole('button',{name,exact:typeof name==='string'}).first().click()
 const see=async text=>p.getByText(text,{exact:false}).first().waitFor()
 const ok=async()=>{assert.deepEqual(errors,[]);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
 await p.goto(pathToFileURL(dir+'G3-Systems.html').href)
 await see('מפת הרובוט');await ok();await p.screenshot({path:dir+'board'+width+'.jpg'})
 await click('טבלת רכיבים');assert.equal(await p.locator('button.matrix').count(),28);await ok()
 await p.locator('button.matrix').filter({hasText:'CAN · 11'}).first().click();await see('CAN ID 11');await click('כל המערכות')
 await click(/הנעה ושלדה/);await click(/מודול קדמי ימני/);await ok()
 await p.screenshot({path:dir+'drive'+width+'.jpg'})
 await click(/מנוע היגוי/);await see('CAN ID 11');await click(/חיווט ·/);await ok()
 await p.locator('.wireline').first().click();await p.locator('canvas').first().waitFor();await see('חזרה ללוח המערכות');await ok()
 await click(/חזרה ללוח המערכות/);await click('מודול קדמי ימני');await click(/משימות · 6/)
 assert.equal(await p.locator('.job').count(),6)
 await click('סימון ביצוע');await click('סימון ביצוע')
 await click('Onshape');await click('תרגול קבלת גרסה B לבדיקה');await click(/משימות · 6/);await see('ביצוע קודם שמור')
 await click('Onshape');await click('סיום בדיקת השינוי בהדגמה');await click(/משימות · 6/)
 for(let i=0;i<4;i++)await click('סימון ביצוע')
 assert.equal(await p.getByText(/פתיחה מחדש/).count(),6)
 await click('כל המערכות');await click('＋ הוספה ללוח')
 await p.locator('[name=name]').fill('איסוף');await p.locator('[name=desc]').fill('תרגול');await click('שמירה בלוח')
 await see('בתכנון בלבד');await ok();await p.reload();await see('איסוף')
 await p.getByRole('searchbox').fill('Kraken');assert.equal(await p.locator('.line').count(),8)
 await p.getByRole('searchbox').fill('קדמי ימני');await click(/מודול קדמי ימני/);await click('Onshape');await see('גרסה B')
 await click('כל המערכות');await click(/רובוט וחיווט/);await click(/הוספה/);await click(/Kraken X60 מנוע/);await see('Kraken X60 · 1')
 await click(/חזרה ללוח המערכות/);await click('טבלת רכיבים');assert.equal(await p.locator('button.matrix').count(),29)
 await p.reload();await click('טבלת רכיבים');assert.equal(await p.locator('button.matrix').count(),29)
 await ok();console.log('PASS',width);await p.close()
}
}finally{await b.close()}
