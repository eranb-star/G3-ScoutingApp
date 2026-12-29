import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE)
const out=resolve('../../../../../docs/staging/g3-lab.local')+'/'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 for(const width of [390,1366]){
  const p=await browser.newPage({viewport:{width,height:844},hasTouch:width===390})
  p.setDefaultTimeout(4000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(pathToFileURL(out+'G3-Studio-Wiring.html').href)
  const btn=name=>p.getByRole('button',{name,exact:true})
  await btn('תכנון חיווט בתלת־ממד').click()
  const info=p.locator('[aria-live]')
  if(width===390)await btn('שיוך כל רכיבי הדוגמה').click()
  else for(const [i,k] of ['deck','pdh','radio','rio'].entries()){
   await p.locator('main > button').nth(i).click()
   await p.getByLabel('תפקיד בחיווט').selectOption(k)
   await btn('שיוך לחיווט').click()
  }
  const before=await info.innerText()
  console.log(width,before)
  assert.match(before,/4 מתוך 4/)
  await p.locator('main > button').nth(2).click()
  await btn('הזזה ב־20 מ״מ').click()
  assert.notEqual(await info.innerText(),before)
  await p.getByText('מקטעים, מדידות, עומסים ובדיקות',{exact:true}).click()
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  await p.screenshot({path:out+'studio'+width+'.jpg'})
  await p.reload()
  await btn('תכנון חיווט בתלת־ממד').click()
  assert.equal(await info.innerText(),before)
  assert.deepEqual(errors,[])
  await p.close()
 }
}finally{await browser.close()}
