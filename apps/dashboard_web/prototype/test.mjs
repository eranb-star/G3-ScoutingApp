import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE)
const out=resolve('../../../../../docs/staging/g3-lab.local')+'/'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
for(const width of [1366,390]){
 const p=await browser.newPage({viewport:{width,height:width===390?844:850},hasTouch:width===390})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,250))})
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,180))})
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')})
 p.setDefaultTimeout(6000)
 const click=async name=>p.getByRole('button',{name,exact:true}).first().click()
 const fits=async()=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
 await p.goto(pathToFileURL(out+'G3-Robot-Lab.html').href)
 await p.locator('canvas').waitFor()
 await p.waitForFunction(()=>document.querySelector('canvas').width>300)
 await p.screenshot({path:out+'home'+width+'.jpg'})
 await fits()
 console.log(width,await p.locator('.card').innerText())
 if(process.argv.includes('--photo'))continue
 const canvas=await p.locator('canvas').boundingBox()
 const cx=canvas.x+canvas.width*.46,cy=canvas.y+canvas.height*.54
 if(width===390)await p.touchscreen.tap(cx,cy);else await p.mouse.click(cx,cy)
 await p.getByText('PS-12180FR',{exact:true}).first().waitFor()
 if(width===390)await click('☰ מערכות ורכיבים')
 await click('הנעה · FL')
 await click('הצעת חיבורים ←');await click('אישור ועדכון בכל התצוגות')
 await fits()
 await click('רשת CAN');await p.locator('[aria-label="CAN DFL"]').selectOption('22')
 await click('תצוגת תוכנה');assert.match(await p.locator('pre').innerText(),/DFL[^}]*22/);await click('סגירה')
 await click('לוח פיזי');await p.locator('.pan g').nth(6).click();await click('→');await fits()
 const area=await p.locator('.pan g').nth(6).boundingBox(),x=area.x+area.width/2,y=area.y+area.height/2
 const read=()=>p.locator('.pan+.bar b').textContent()
 const before=await read()
 if(width===390){
  const cdp=await p.context().newCDPSession(p)
  for(const type of ['touchStart','touchMove','touchEnd'])await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:type==='touchMove'?x+12:x,y}]})
 }else{await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+16,y,{steps:4});await p.mouse.up()}
 await p.waitForFunction(t=>document.querySelector('.pan+.bar b').textContent!==t,before)
 const after=await read()
 console.log('panel',before,after)
 await click('רובוט 3D');await click('הזזה');if(width===1366){const b=await p.locator('canvas').boundingBox()
 await p.mouse.move(b.x+368,b.y+273);await p.mouse.down();await p.mouse.move(b.x+387,b.y+282,{steps:5});await p.mouse.up()
 await p.getByRole('button',{name:'הזזה',exact:true}).waitFor()
 }else await click('סיום');await click('לוח פיזי')
 if(width===1366){console.log('3D move',after,await read());assert.notEqual(await read(),after)}else assert.equal(await read(),after)
 await p.screenshot({path:out+'pan'+width+'.jpg'})
 await click('שינויי CAD');await click('סקירה ואישור שינוי');await click('אישור ומעבר למשימות')
 await fits()
 for(let i=0;i<5;i++)await click('סימון ביצוע')
 await p.getByLabel('יחידה מהמלאי').selectOption({index:1})
 await click('מסירת הרכיב לפיט');await click('רשימת הפיט');await p.locator('dialog button.row').waitFor()
 await click('חזרה לבדיקות')
 await click('שינויי CAD');await click('סקירה ואישור שינוי');await click('אישור ומעבר למשימות')
 assert.equal(await p.getByText('✓ הושלם').count(),1)
 assert.equal(await p.getByRole('button',{name:'מסירת הרכיב לפיט'}).isEnabled(),false)
 await click('רשת CAN');assert.equal(await p.locator('[aria-label="CAN DFL"]').inputValue(),'22')
 await p.reload();await click('רשת CAN');assert.equal(await p.locator('[aria-label="CAN DFL"]').inputValue(),'22')
 if(width===390)await click('☰ מערכות ורכיבים')
 await click('הוספת מערכת');await p.locator('dialog input').fill('איסוף');await click('יצירה ובחירת רכיב')
 await p.locator('dialog input').fill('מנוע איסוף');await click('הוספה לרובוט')
 await click('הצעת חיבורים ←');await click('אישור ועדכון בכל התצוגות');await click('רשת CAN')
 assert.equal(await p.locator('article select').count(),10)
 await click('איפוס');await click('איפוס והתחלה מחדש');await click('רשת CAN')
 assert.equal(await p.locator('article select').count(),9)
 assert.deepEqual(errors,[]);console.log('passed',width)
 await p.close()
}
}finally{await browser.close()}
