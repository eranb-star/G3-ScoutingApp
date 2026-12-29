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
 export const supabase={from(table){if(table!=='robot_studio_scenes')throw Error(table);return {select(){return this},eq(k,v){if(k==='document->>projectId'&&v!==window.project.id)throw Error('project');return this},order(){return this},range(){return {data:window.rows||[],error:null}},single(){return {data:window.row}}}}}
 `}))
}}],stdin:{resolveDir:process.cwd(),loader:'jsx',contents:`
 import {createRoot} from 'react-dom/client'
 import RobotStudioPage from './src/pages/RobotStudioPage'
 import {createMemoryRouter,RouterProvider} from 'react-router-dom'
 import Electronics,{starter} from './src/wiring/Electronics'
 import {validateScene} from './src/lib/robotStudio'
 const project=window.project={name:'QA G3',id:crypto.randomUUID(),work_season:2027}
 const scene=starter('G3',project.id)
 validateScene(scene)
 const row=window.row={id:crypto.randomUUID(),revision:2,name:'QA saved',document:scene}
 if(location.search)window.rows=[row]
 const router=createMemoryRouter([{path:'/',element:<Electronics project={project} data={{changes:[]}}/>},{path:'/robot-build/studio',element:<RobotStudioPage/>},{path:'/workspace',element:<div>Returned</div>}])
 createRoot(document.getElementById('app')).render(<RouterProvider router={router}/>)
`}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 for(const width of [390,1366]){
 const page=await browser.newPage({viewport:{width,height:844}})
 page.setDefaultTimeout(12000)
 page.on('pageerror',e=>console.log('error',e.message))
 await page.route('**/*',r=>{
 const path=new URL(r.request().url()).pathname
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
 const body=await page.locator('body').innerText()
 console.log(width,suffix,body.slice(-220))
 assert.match(body,/4\/4/)
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 assert.match(await page.locator('.ew-primary').getAttribute('href'),suffix?/design=/:/start=kit/)
 for(const label of ['תרשים','חיווט','בדיקות','מודל 3D'])await page.getByRole('button',{name:label,exact:true}).click()
 await page.locator('canvas').waitFor()
 if(!suffix){
 await page.locator('.ew-primary').click()
 await page.getByText(/4 מתוך 4/).waitFor()
 const link=page.locator('.studio-header a').first()
 assert.match(await link.getAttribute('href'),/tab=wiring&year=2027&project=.+/)
 page.once('dialog',d=>d.accept())
 await link.click()
 await page.getByText('Returned').waitFor()
 console.log('Studio starter, automatic wiring panel and contextual return passed')
 }
 }catch(e){console.log((await page.locator('body').innerText()).slice(-430));throw e}
 }
 await page.close()
 }
}finally{await browser.close()}
