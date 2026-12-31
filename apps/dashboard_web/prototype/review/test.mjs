import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE)
const dir=resolve('../../../g3-lab.local')+'/'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{for(const width of [1366,390,320]){
 const p=await browser.newPage({viewport:{width,height:900},hasTouch:width<500,offline:true})
 p.setDefaultTimeout(7500)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,160))})
 const click=async l=>width<500?l.tap():l.click()
 const b=name=>p.getByRole('button',{name}).first(),go=name=>click(b(name)),field=s=>p.getByLabel(s).first()
 const fit=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('dialog[open]')].every(d=>d.scrollWidth<=d.clientWidth+1)))
 try{
 await p.goto(pathToFileURL(dir+'G3-Review.html').href)
 await p.locator('canvas').waitFor()
 await fit()
 await p.screenshot({path:dir+'card'+width+'.png'})
 for(const name of [/REV PDH/,/roboRIO/,/Kraken/,/Limelight/]){
 await go(name);await go(/^חיבורים$/);await fit()
 if(name.source==='REV PDH'){
 await p.screenshot({path:dir+'ports'+width+'.png'})
 if(width===1366)await click(p.locator('button.dot').first())
 }
 if(name.source==='roboRIO')await go(/^DIO 0$/)
 await go(/^ברובוט$/);await p.locator('.gl canvas').waitFor();await fit()
 if(name.source==='REV PDH')await p.screenshot({path:dir+'robot'+width+'.png'})
 await click(p.locator('.info button.line').first())
 await go(/^מפרט$/);await go(/^בדיקות$/);await click(p.locator('.info input').first())
 }
 await go(/גאנט עונתי/);await fit()
 await p.waitForTimeout(350);await p.screenshot({path:dir+'plan'+width+'.png'})
 if(width===1366){
 const box=await p.locator('.bar[aria-label*="תכנון מפורט"]').boundingBox()
 await p.mouse.move(box.x+30,box.y+14);await p.mouse.down();await p.mouse.move(box.x+156,box.y+14,{steps:8});await p.mouse.up()
 await go(/בדיקת השפעה/);assert((await p.locator('dialog[open] .line').count())>=2)
 await go(/אישור בדוגמה/);await go(/ביטול פעולה/)
 }
 await go(/תוכנית חדשה/);await go(/התחלה מאפס/);await go(/＋ שלב/)
 await field('שם השלב').fill('Alpha');await fit()
 await go(/בדיקת השפעה/);await go(/אישור בדוגמה/)
 await p.reload();await go(/^גאנט$/)
 await p.locator('.phase').filter({hasText:'Alpha'}).waitFor()
 await go(/＋ שלב/);await field('שם השלב').fill('Beta')
 await field('Prerequisite').selectOption({index:1})
 await go(/בדיקת השפעה/);await go(/אישור בדוגמה/)
 await go(/^Alpha/);await field('Prerequisite').selectOption({index:1});await go(/בדיקת השפעה/)
 await p.getByRole('alert').waitFor();await go('Close')
 await go(/^Beta/);await field('Link task').selectOption({index:1});await go(/שמירת משימה/)
 await go(/^משימות$/);await go(/בדיקת ערוצי/);await go(/לכרטיס הרכיב/);await go(/בדיקת ערוצי/);await go(/לשלב בגאנט/);assert.equal(await field('שם השלב').inputValue(),'Beta');await field('שם השלב').fill('Pending');await go(/משימה חדשה/);await p.getByRole('alert').waitFor();await go('Close')
 await field('Role').selectOption('s');assert.equal(await b(/＋ שלב/).count(),0)
 await go('EN');await fit()
 assert.deepEqual(errors,[])
 console.log('PASS',width)
 }catch(e){await p.screenshot({path:dir+'fail.png'});console.log((await p.locator('body').innerText()).slice(-220));throw e}
 await p.close()
}}finally{await browser.close()}
