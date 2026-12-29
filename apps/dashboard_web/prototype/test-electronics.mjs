import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
const require=createRequire(import.meta.url)
const es=createRequire(require.resolve('vite'))('esbuild')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE)
const build=await es.build({define:{'import.meta.env':'{}'},bundle:true,write:false,outdir:'out',jsx:'automatic',plugins:[{name:'test',setup(b){
 b.onResolve({filter:/desk\.css\?inline$/},()=>({path:'style',namespace:'sheet'}))
 b.onLoad({filter:/.*/,namespace:'sheet'},()=>({contents:readFileSync('prototype/desk.css','utf8'),loader:'text'}))
 b.onResolve({filter:/\/(supabase|localization|memberAuth)$/},()=>({path:'api',namespace:'fixture'}))
 b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:`
 export const useMemberAuth=()=>({profile:{id:'owner'}});export const startQaTest=end,endQaTest=end,returnToAdminLocally=end;function end(){};export function useLocalization(){return {language:'he',pick:(en,he)=>he}}
 export const supabase={storage:{from:()=>({download:async()=>({data:await (await fetch("/studio/test.bin")).blob()})})},rpc:async(n,v)=>{if(n==="save_robot_studio"){window.row={id:v.p_id,owner_id:"owner",revision:v.p_expected+1,document:JSON.parse(JSON.stringify(v.p_document),(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.length-b.length||a.localeCompare(b))):v),name:v.p_document.name};window.rows=[window.row];return {data:window.row.revision}}return {data:true}},from(table){if(table==="robot_studio_cad_library")return {select:()=>({is:()=>({data:[]})})};if(table==="robot_studio_members")return {select:()=>({eq:()=>({data:[]})})};if(table!=='robot_studio_scenes')throw Error(table);return {select(){return this},eq(k,v){if(k==='document->>projectId'&&v!==window.project.id)throw Error('project');return this},order(){return this},range(){return {data:window.rows||[],error:null}},maybeSingle(){return {data:window.row}},single(){return {data:window.row}}}}}
 `}))
}}],stdin:{resolveDir:process.cwd(),loader:'jsx',contents:`
 import {createRoot} from 'react-dom/client'
 import RobotStudioPage from './src/pages/RobotStudioPage'
 import {createMemoryRouter,RouterProvider} from 'react-router-dom'
 import Electronics,{starter} from './src/wiring/Electronics'
 import {validateScene} from './src/lib/robotStudio'
 const project=window.project={name:'QA G3',id:crypto.randomUUID(),work_season:2027}
 const scene=starter('G3',project.id)
 import {g3Parts,loadG3,placeG3} from './src/lib/g3Parts'
 import {Box3,Vector3} from 'three'
 window.checkModels=async()=>{
  const test=structuredClone(scene)
  for(const c of g3Parts){
   const mesh=await loadG3(c.id),box=new Box3().setFromObject(mesh)
   if(box.isEmpty()||box.getCenter(new Vector3()).length()>1e-5||!box.getSize(new Vector3()).toArray().every(v=>v>0&&v<1))throw Error(c.id)
  }
  for(let i=0;i<4;i++)placeG3(test,'g3-v1-module',[i*.2,0,0])
  validateScene(test)
  const b=test.options[0].wiring.bindings.filter(b=>b.role==='k8out')
  return [g3Parts.length,b.length,new Set(b.map(r=>r.can)).size,new Set(b.map(r=>r.ch)).size]
 }
 validateScene(scene)
 const row=window.row={id:crypto.randomUUID(),revision:2,owner_id:'owner',name:'QA saved',document:scene}
 if(location.search&&location.search!=='?empty')window.rows=[row]
 if(location.search==='?legacy'){
 project.work_season=2026
 scene.options[0].parts[0].name='Belly pan'
 delete scene.options[0].wiring
 }
 const root=createRoot(document.getElementById('app'));window.mount=()=>{const router=createMemoryRouter([{path:'/',element:<Electronics project={project} data={{changes:[]}}/>},{path:'/robot-build/studio',element:<RobotStudioPage/>},{path:'/workspace',element:<div>Returned</div>}])
 root.render(<RouterProvider key={crypto.randomUUID()} router={router}/>)};window.mount()
`}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 for(const width of [390,1366]){
 const page=await browser.newPage({viewport:{width,height:844}})
 page.setDefaultTimeout(6500)
 page.on('pageerror',e=>console.log('error',e.message))
 await page.route('**/*',r=>{
 const path=new URL(r.request().url()).pathname
 if(path==='/studio/test.bin')return r.fulfill({path:resolve(process.env.G3_PACK||'../../../g3-lab.local/g3-parts-v1.bin')})
 if(path==='/')return r.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><main dir="rtl" id="app" class="sw"></main>'})
 if(path.includes('..')||!/^\/(studio|twin)\//.test(path))return r.abort()
 return r.fulfill({path:resolve('public'+path)})
 })
 for(const suffix of process.env.AUTO_ONLY?['?auto']:['?auto','?empty','','?saved','?legacy']){
 await page.goto('https://localhost/'+suffix)
 await page.addStyleTag({path:'src/pages/workspace.css'})
 for(const f of build.outputFiles)if(f.path.endsWith('.css'))await page.addStyleTag({content:f.text})
 for(const f of build.outputFiles)if(f.path.endsWith('.js'))await page.addScriptTag({content:f.text})
 try{
 page.setDefaultTimeout(14000)
 if(suffix==='?auto'||suffix==='?empty'){
 const press=name=>page.getByRole('button',{name,exact:true}).first().click()
 const metric=()=>page.locator('.metric').innerText()
 const prev=await page.evaluate(()=>JSON.stringify(window.row))
 if(suffix==='?auto')await press('＋ G3 חדש · חיווט אוטומטי')
 await page.locator('.robot canvas').waitFor()
 assert.match(await metric(),/41 \/ 41/)
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await press('CAN')
 assert.equal(await page.locator('.cable').count(),14)
 await press('＋ הוספה')
 await page.locator('.catalog button').filter({hasText:'Kraken X60'}).click()
 await page.locator('.cable').filter({hasText:'CH '}).first().click()
 await page.getByText(/אומדן נפילת מתח/).click()
 for(const [k,v] of [['awg','12'],['amps','20'],['temp','25']])await page.locator('[name='+k+']').fill(v)
 await press('חישוב')
 await page.locator('.component').last().click()
 const load=()=>page.locator('.load').innerText()
 const volts=await load()
 const before=await metric()
 await press('↑')
 assert.notEqual(volts,await load())
 console.log('load',volts,await load())
 assert.notEqual(before,await metric())
 await press('הצגת הכול')
 const after=await metric()
 assert.match(after,/43 \/ 43/)
 assert.equal(prev,await page.evaluate(()=>JSON.stringify(window.row)))
 await press('שמירת גרסה')
 await page.getByText(/גרסה שמורה 1/).waitFor()
 assert.equal(await page.getByText('המשך טיוטת חיווט אוטומטי').count(),0)
 await page.getByText('＋ G3 חדש · חיווט אוטומטי').waitFor()
 assert(await page.evaluate(()=>window.row.document.options[0].g3Harness.version===1))
 assert.notEqual(JSON.parse(prev).id,await page.evaluate(()=>window.row.id))
 await page.evaluate(()=>window.mount())
 await page.getByRole('button',{name:'הפעלת עריכה כאן'}).waitFor()
 await page.locator('.robot canvas').waitFor()
 assert.equal(await metric(),after)
 await press('חשמל')
 assert.equal(await load(),'0.132 V · 2.64 W')
 const snapshot=await page.evaluate(()=>JSON.stringify(window.row))
 await press('הפעלת עריכה כאן')
 await press('רכיבים')
 const selectMotor=()=>page.locator('.component').filter({hasText:'Kraken X60 · 1'}).click()
 const clean=async()=>{
  await page.getByText('גרסה שמורה 1',{exact:true}).waitFor()
  assert(await page.getByRole('button',{name:'שמירת גרסה',exact:true}).isDisabled())
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('g3-studio-draft:owner:'+window.row.id)),null)
 }
 await selectMotor()
 await press('↓')
 await page.getByText(/טיוטה נשמרה בלשונית/).waitFor()
 await press('↑')
 await clean()
 await press('↓')
 await press('ביטול')
 await clean()
 await selectMotor()
 await press('סיבוב 90°')
 await press('↓')
 await press('↑')
 await page.getByText(/טיוטה נשמרה בלשונית/).waitFor()
 assert(await page.evaluate(()=>!!sessionStorage.getItem('g3-studio-draft:owner:'+window.row.id)))
 assert.equal(snapshot,await page.evaluate(()=>JSON.stringify(window.row)))
 console.log('automatic save and reopen',width,before,after)
 continue
 }
 if(!suffix){
 await page.getByText('תכנונים נוספים').click()
 await page.getByRole('button',{name:'לוח בסיסי'}).click()
 }
 await page.locator('.desk-model canvas').waitFor()
 if(!suffix)assert.deepEqual(await page.evaluate(()=>window.checkModels()),[18,8,8,8])
 if(suffix==='?legacy'){
 const press=name=>page.getByRole('button',{name,exact:true}).click()
 await press('חיווט')
 await press('הפעלת עריכה כאן')
 await press('אישור השיוכים בטיוטה')
 await page.locator('.desk-total').getByText(/4\/4/).waitFor()
 assert.equal(await page.evaluate(()=>window.row.document.options[0].wiring),undefined)
 console.log('unbound 2026 draft mapped without writes',width)
 continue
 }
 await page.locator(".desk-total").getByText(/4\/4/).waitFor()
 const body=await page.locator('body').innerText()
 console.log(width,suffix,body.slice(-220))
 assert.match(body,/4\/4/)
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 const press=name=>page.getByRole('button',{name,exact:true}).click()
 const model=page.locator('.desk-model canvas')
 const mark=async()=>model.evaluate(el=>window.firstModel=el).then(()=>{})
 const check=async()=>assert(await model.evaluate(el=>el===window.firstModel&&Math.abs(el.clientHeight-el.parentElement.parentElement.clientHeight)<2&&el.clientHeight>135&&el.clientWidth>200))
 const resume=async()=>{await page.evaluate(()=>window.mount());await page.waitForFunction(()=>document.querySelector('.desk-model canvas')&&window.firstModel!==document.querySelector('.desk-model canvas'));await mark();if(suffix)await press('הפעלת עריכה כאן')}
 await mark()
 for(const label of ['חיווט','בדיקות','רכיבים','＋ הוספה']){await press(label);await check()}
 const card=name=>page.locator('.studio-catalogue-card').filter({hasText:name})
 await card('Limelight 4').waitFor();if(process.env.G3_CAPTURE)await page.screenshot({path:'../../../g3-lab.local/desk'+width+'.png'})
 console.log('editor',width,await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]))
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await card('Limelight 4').click()
 await page.getByText(/המיקום והערוצים/).waitFor()
 const ribbon=page.locator('.desk-total')
 await ribbon.getByText(/6\/6/).waitFor()
 const previous=await ribbon.innerText()
 await press('X +')
 assert.notEqual(previous,await ribbon.innerText())
 assert.match(await ribbon.innerText(),/6\/6/)
 {
 await resume()
 await page.getByText(/שוחזרה טיוטת|הטיוטה שוחזרה/).waitFor()
 }
 await press('＋ הוספה')
 await card('Limelight 4').click()
 await press('＋ הוספה')
 await card('SDS MK4i').click()
 const counts=page.locator('.desk-total small')
 await counts.filter({hasText:/12\/12/}).waitFor({timeout:3000}).catch(async()=>{await press('חיווט');console.log(await page.locator('.desk-total').innerText());throw Error('Missing module routes')})
 await press('Y +')
 const after=await counts.innerText()
 assert.match(after,/12\/12/);console.log(after)
 await press('שמירת גרסה')
 await page.getByText(/גרסה שמורה [13]/).first().waitFor()
 const [count,roles,ch,can]=await page.evaluate(()=>{const o=window.row.document.options[0],a=o.wiring.bindings;return [o.parts.length,a.map(b=>b.role),a.map(b=>b.ch).filter(Number.isInteger),a.map(b=>b.can).filter(Number.isInteger)]})
 assert.equal(count,9);assert(roles.includes("back"));assert.equal(roles.filter(x=>x==='k8out').length,2);assert(roles.includes('front'))
 for(const a of [ch,can])assert.equal(new Set(a).size,a.length)
 await check()
 await press('חיווט')
 await check()
 if(process.env.G3_CAPTURE)await page.screenshot({path:"../../../g3-lab.local/wires"+width+".png"})
 assert.equal(await page.locator('.desk-scroll>.ew-row').count(),12)
 await resume()
 await page.locator('.desk-part').filter({hasText:'SDS MK4i'}).first().waitFor()
 if(suffix){
 await press('＋ הוספה')
 await card('Pigeon 2').click()
 await page.locator('.desk-part').filter({hasText:'Pigeon'}).first().waitFor()
 await page.evaluate(()=>{window.row.revision++})
 await resume()
 await press('שחזור כחלופה')
 await page.locator('.desk-part').filter({hasText:'Pigeon'}).first().waitFor()
 assert.equal(await page.evaluate(()=>window.row.document.options[0].parts.length),9)
 }
 console.log('inline editing, bindings, save & reopen passed')
 }catch(e){console.log((await page.locator('body').innerText()).slice(-430));throw e}
 }
 await page.close()
 }
}finally{await browser.close()}
