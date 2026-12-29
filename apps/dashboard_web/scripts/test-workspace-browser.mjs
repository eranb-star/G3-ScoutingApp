import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
import path from 'node:path'
const require=createRequire(import.meta.url)
const esbuild=createRequire(require.resolve('vite'))('esbuild')
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright')
const mock=`
const params=new URLSearchParams(location.search),language=params.get('lang'),role=params.get('role')
export const useLocalization=()=>({language,pick:(en,he)=>language==='he'?he:en})
export const useMemberAuth=()=>({profile:{role,id:'q',active:true}})
export const useAccessControl=()=>({can:()=>role==='admin'||role==='team_leader'})
export const memberTeams=()=>['CAD']
const source={team_projects:[{id:'p',name:'Robot QA',work_season:2027,status:'planned',subteam:'CAD'}],project_tasks:['Design','Manufacture','Install'].map((title,i)=>({id:title,title,project_id:'p',status:'planned',archived:false,due_at:'2027-01-20',assignee_id:'q'})),project_task_dependencies:[{task_id:'Manufacture',prerequisite_id:'Design'}],robot_build_subsystems:[{id:'s',name:'Chassis',project_id:'p'}],team_members:[{id:'q',display_name:'QA',active:true}],season_current:[],project_robot_configurations:[{id:'config',project_id:'p',revision:'r1',name:'QA'}],season_duties:role==='systems'?[{member_id:'q',duty:'systems',project_id:'p',yr:2027}]:[]}
export const supabase={from(table){if(!navigator.onLine)throw Error('Disconnected');let rows=source[table]||[],insert
return {select(){return this},order(){return this},gte(){return this},lt(){return this},eq(k,v){rows=rows.filter(r=>r[k]===v);return this},neq(){return this},in(){return this},range(){return Promise.resolve({data:rows})},insert(item){insert=item;window.saved=item;return this},single(){return Promise.resolve({data:insert})}}}}
`
const result=await esbuild.build({bundle:true,write:false,outdir:'out',jsx:'automatic',stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
import {createRoot} from 'react-dom/client';import {BrowserRouter} from 'react-router-dom';import Board from './src/pages/Workspace';document.documentElement.dir=location.search.includes('lang=he')?'rtl':'ltr';const root=createRoot(document.getElementById('app'));let gen=0;window.mount=()=>root.render(<BrowserRouter key={++gen}><Board/></BrowserRouter>);window.mount()`},plugins:[{name:'fixture',setup(b){
 b.onResolve({filter:/\/(memberAuth|accessControl|localization|supabase)$/},()=>({path:'qa',namespace:'qa'}))
 b.onLoad({filter:/.*/,namespace:'qa'},()=>({contents:mock}))
}}]})
const body='<meta name="viewport" content="width=device-width,initial-scale=1"><style>'+result.outputFiles.find(f=>f.path.endsWith('css')).text+'</style><div id="app"></div><script src="/qa.js"></script>'
const server=createServer((req,res)=>{res.setHeader('content-type',req.url==='/qa.js'?'text/javascript':'text/html; charset=utf-8');res.end(req.url==='/qa.js'?result.outputFiles.find(f=>f.path.endsWith('js')).text:body)})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
try{
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true})
try{
for(const width of [375,1366])for(const lang of ['he','en'])for(const role of ['admin','member','systems','mentor','team_leader']){
 const page=await browser.newPage({viewport:{width,height:820},hasTouch:width===375})
 page.setDefaultTimeout(4500)
 page.on('pageerror',e=>console.error(e.message))
 await page.goto('http://127.0.0.1:'+server.address().port+'/?project=p&lang='+lang+'&role='+role)
 await page.getByRole('button',{name:/Keep plan|שמירת התוכנית/}).click()
 await page.getByRole('button',{name:/Remove tab copy|הסרת עותק/}).waitFor()
 const check=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'width '+width+' '+lang+' '+page.url())
 await page.locator('button.sw-row').first().click()
 await page.locator('dialog').waitFor()
 assert.equal(await page.locator('dialog form').count(),['admin','team_leader'].includes(role)?1:0)
 if(role==='admin'){await page.locator('dialog form button').click();await page.waitForFunction(()=>window.saved?.kind==='estimate')}else await page.locator('dialog button').first().click()
 await check()
 if(role==='admin'&&width>700){
 const bar=page.locator('.sw-row b[draggable=true]').first()
 const before=await page.evaluate(()=>window.saved.payload.start)
 const rect=await bar.boundingBox()
 assert.ok(rect)
 await page.mouse.move(rect.x+2,rect.y+5)
 await page.mouse.down()
 await page.mouse.move(rect.x+50,rect.y+5,{steps:10})
 await page.mouse.up()
 await page.locator('dialog input[type=date]').waitFor()
 assert.ok(await page.locator('dialog input[type=date]').inputValue()>before)
 await page.locator('dialog button').first().click()
 assert.equal(await page.evaluate(()=>window.saved.payload.start),before)
 }
 await page.locator('main>nav button').nth(5).click()
 await page.getByRole('button',{name:'Chassis',exact:true}).click()
 await check()
 await page.locator('main>nav button').nth(6).click()
 await page.locator('section h2').filter({hasText:/Wiring plan|תכנון חיווט/}).waitFor()
 if(['admin','systems'].includes(role)){
 const dims=page.locator('section fieldset').first().locator('input')
 await dims.first().fill('600');await dims.nth(1).fill('400')
 for(const name of ['PDH','X60']){
 await page.locator('[name=part]').fill(name);await page.locator('section form').first().locator('button').click()
 const size=page.locator('fieldset').nth(1).locator('[type=number]')
 await size.first().fill('80');await size.nth(1).fill('100');if(name==='X60'){assert.equal(await size.nth(2).inputValue(),'92');await size.nth(3).fill('120')}
 }
 await page.locator('select[name=a]').selectOption({index:1});await page.locator('select[name=b]').selectOption({index:2})
 await page.locator('[name=out]').fill('CH1');await page.locator('[name=input]').fill('PWR')
 await page.locator('section form').last().locator('button').click()
 await page.locator('svg line').waitFor()
 await page.locator('.sw-wire summary').click()
 await page.locator('.sw-wire details button').click()
 await page.locator('svg polyline').waitFor()
 await page.locator('section nav').first().locator('button').last().click()
 await page.locator('[name=config]').selectOption('config')
 await page.locator('textarea[name=note]').fill('Retest')
 await page.locator('form:has(textarea[name=note]) button').click()
 await page.getByText(/r1.*Retest/).waitFor()
 await page.context().setOffline(true)
 await page.getByRole('button',{name:/Save team draft|שמירת טיוטה לצוות/}).click()
 await page.getByText(/No shared changes|השינויים לא נשמרו/).waitFor()
 await page.evaluate(()=>window.mount())
 await page.getByText(/Connection unavailable|אין חיבור לנתונים/).waitFor()
 await page.locator('svg polyline').waitFor()
 assert.equal(await page.locator('[name=part]').count(),0)
 await page.context().setOffline(false)
 await page.locator('[name=part]').waitFor()
 await page.reload()
 await page.locator('svg polyline').waitFor()
 await page.locator('button.primary').click()
 await page.waitForFunction(()=>window.saved?.kind==='layout')
 }else assert.equal(await page.locator('[name=part]').count(),0)
 await check();await page.close();console.log('passed',width,lang,role)
}
}finally{await browser.close()}
}finally{server.close()}
