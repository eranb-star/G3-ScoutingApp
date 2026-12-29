import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
const require=createRequire(import.meta.url)
const es=createRequire(require.resolve('vite'))('esbuild')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE)
const build=await es.build({define:{'import.meta.env':'{}'},bundle:true,write:false,outdir:'out',jsx:'automatic',plugins:[{name:'test',setup(b){
 b.onResolve({filter:/\/(supabase|localization|memberAuth)$/},()=>({path:'api',namespace:'fixture'}))
 b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:`
 export const useMemberAuth=()=>({profile:{id:'owner'}});export const startQaTest=end,endQaTest=end,returnToAdminLocally=end;function end(){};export function useLocalization(){return {language:'he',pick:(en,he)=>he}}
 export const supabase={storage:{from:()=>({download:async()=>({data:await (await fetch("/studio/test.bin")).blob()})})},rpc:async(n,v)=>{if(n==="save_robot_studio"){window.row={id:v.p_id,owner_id:"owner",revision:v.p_expected+1,document:v.p_document,name:v.p_document.name};window.rows=[window.row];return {data:window.row.revision}}return {data:true}},from(table){if(table==="robot_studio_cad_library")return {select:()=>({is:()=>({data:[]})})};if(table==="robot_studio_members")return {select:()=>({eq:()=>({data:[]})})};if(table!=='robot_studio_scenes')throw Error(table);return {select(){return this},eq(k,v){if(k==='document->>projectId'&&v!==window.project.id)throw Error('project');return this},order(){return this},range(){return {data:window.rows||[],error:null}},maybeSingle(){return {data:window.row}},single(){return {data:window.row}}}}}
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
 if(location.search)window.rows=[row]
 const router=createMemoryRouter([{path:'/',element:<Electronics project={project} data={{changes:[]}}/>},{path:'/robot-build/studio',element:<RobotStudioPage/>},{path:'/workspace',element:<div>Returned</div>}])
 createRoot(document.getElementById('app')).render(<RouterProvider router={router}/>)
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
 for(const suffix of ['','?saved']){
 await page.goto('https://localhost/'+suffix)
 await page.addStyleTag({path:'src/pages/workspace.css'})
 for(const f of build.outputFiles)if(f.path.endsWith('.css'))await page.addStyleTag({content:f.text})
 for(const f of build.outputFiles)if(f.path.endsWith('.js'))await page.addScriptTag({content:f.text})
 try{
 await page.locator('canvas').waitFor()
 if(!suffix)assert.deepEqual(await page.evaluate(()=>window.checkModels()),[18,8,8,8])
 const body=await page.locator('body').innerText()
 console.log(width,suffix,body.slice(-220))
 assert.match(body,/4\/4/)
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 for(const label of ['תרשים','חיווט','בדיקות','מודל 3D'])await page.getByRole('button',{name:label,exact:true}).click()
 await page.locator('canvas').waitFor()
 const press=name=>page.getByRole('button',{name,exact:true}).click()
 await page.locator('.ew-primary').click()
 await page.getByText(/4 מתוך 4/).waitFor({state:'attached'})
 await page.locator('.ew-inline canvas').first().waitFor()
 await page.getByRole('button',{name:/הציוד שלנו/}).click()
 const card=name=>page.locator('.studio-catalogue-card').filter({hasText:name})
 await card('Limelight 4').waitFor()
 console.log('editor',width,await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]))
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await card('Limelight 4').click()
 await page.getByText(/המיקום והערוצים/).waitFor()
 const ribbon=page.locator('.g3-ribbon')
 await ribbon.getByText(/6\/6/).waitFor()
 const previous=await ribbon.innerText()
 await press('X +')
 assert.notEqual(previous,await ribbon.innerText())
 assert.match(await ribbon.innerText(),/6\/6/)
 {
 await press('סגירה עם טיוטה')
 await page.locator('.ew-primary').click()
 await page.getByText(/שוחזרה טיוטת|הטיוטה שוחזרה/).waitFor()
 }
 await page.getByRole('button',{name:/הציוד שלנו/}).click()
 await card('Limelight 4').click()
 await page.getByText(/שיוכים וערוצים מוצעים .6/).waitFor({state:'attached'})
 await page.getByRole('button',{name:/הציוד שלנו/}).click()
 await card('SDS MK4i').click()
 await page.getByText(/שיוכים וערוצים מוצעים .8/).waitFor({state:'attached'})
 const counts=page.locator('.g3-ribbon small')
 await counts.filter({hasText:/12\/12/}).waitFor({timeout:3000}).catch(async()=>{await press('חיווט');console.log(await page.locator('.g3-ribbon').innerText());throw Error('Missing module routes')})
 await press('Y +')
 const after=await counts.innerText()
 assert.match(after,/12\/12/);console.log(after)
 await press('שמירת גרסה')
 await page.getByText(/גרסה שמורה [13]/).first().waitFor()
 const [count,roles,ch,can]=await page.evaluate(()=>{const o=window.row.document.options[0],a=o.wiring.bindings;return [o.parts.length,a.map(b=>b.role),a.map(b=>b.ch).filter(Number.isInteger),a.map(b=>b.can).filter(Number.isInteger)]})
 assert.equal(count,9);assert(roles.includes("back"));assert.equal(roles.filter(x=>x==='k8out').length,2);assert(roles.includes('front'))
 for(const a of [ch,can])assert.equal(new Set(a).size,a.length)
 await press('סיום עריכה')
 await page.locator('.ew-parts').getByText(/SDS MK4i/).waitFor()
 if(suffix){
 await page.locator('.ew-primary').click()
 await page.getByRole('button',{name:/הציוד שלנו/}).click()
 await card('Pigeon 2').click()
 await page.getByText(/שיוכים וערוצים מוצעים .9/).waitFor({state:'attached'})
 await press('סגירה עם טיוטה')
 await page.evaluate(()=>{window.row.revision++})
 await page.locator('.ew-primary').click()
 await press('שחזור כחלופה')
 await page.getByText(/שיוכים וערוצים מוצעים .9/).waitFor({state:'attached'})
 assert.equal(await page.evaluate(()=>window.row.document.options[0].parts.length),9)
 }
 console.log('inline editing, bindings, save & reopen passed')
 }catch(e){console.log((await page.locator('body').innerText()).slice(-430));throw e}
 }
 await page.close()
 }
}finally{await browser.close()}
