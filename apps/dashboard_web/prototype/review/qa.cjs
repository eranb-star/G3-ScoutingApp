const assert=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE)
const dir='../../../g3-lab.local/',ref='cyooubycafubbnkjcqlw',a=require(process.cwd()+'/../../../reviewer-access.local.json'),cfg=require(process.cwd()+'/../../../review-public-key.local.json')
assert(a.projectRef===ref&&cfg.projectRef===ref)
const origin=process.env.REVIEW_ORIGIN||'http://127.0.0.1:4196'
assert(/^https:\/\/g3-scouting-app-[a-z0-9-]+\.vercel\.app$/.test(origin)||origin==='http://127.0.0.1:4196')
const clients={},errors=[]
async function main(){
await Promise.all(a.accounts.map(async creds=>{
 const db=require('@supabase/supabase-js').createClient('https://'+ref+'.supabase.co',cfg.key,{auth:{persistSession:false,autoRefreshToken:false}})
 const {data,error}=await db.auth.signInWithPassword(creds)
 if(error)throw Error('QA login failed '+error.status)
 let m
 for(let i=0;i<3;i++){
 const result=await db.from('team_members').select('role').eq('id',data.user.id).single()
 if(result.data?.role){m=result.data;break}
 console.log('profile request',result.status,result.error?.code)
 if(result.status&&result.status<500&&result.status!==429)break
 await new Promise(resolve=>setTimeout(resolve,1500*(i+1)))
 }
 if(!m)throw Error('QA profile unavailable')
 clients[m.role]={db,session:data.session}
}))
const read=async()=>{const x=await clients.admin.db.from('g3_phase_plans').select('*').maybeSingle();if(x.error)throw Error(x.error.code);return x.data}
const before=await read()
console.log('revision',before?.revision)
if(process.env.CHECK_PROFILES)return
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
let p
async function open(role,width){
const page=await browser.newPage({viewport:{width,height:860},hasTouch:width===390,serviceWorkers:'block',storageState:{cookies:[],origins:[{origin,localStorage:[{name:'g3-language',value:'he'},{name:'sb-'+ref+'-auth-token',value:JSON.stringify(clients[role].session)}]}]}})
if(process.env.QA_PREVIEW_AUTOMATION){
 assert(origin.startsWith('https://'))
 await page.route(origin+'/**',async route=>{
 const req=route.request()
 if(new URL(req.url()).origin!==origin)return route.abort()
 try{
 const response=await route.fetch({headers:{...req.headers(),'x-vercel-protection-bypass':process.env.QA_PREVIEW_AUTOMATION},maxRedirects:0,timeout:60000})
 await route.fulfill({response})
 }catch{await route.abort().catch(()=>{})}
 })
}
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,110))})
page.setDefaultTimeout(45000)
p=page
await page.goto(origin+'/workspace?year=2027&tab=global')
await page.locator('[data-global-host] h1').waitFor()
return page
}
try{
const admin=await open('admin',1366)
const button=(pg,name)=>pg.locator('[data-global-host]').getByRole('button',{name}).first()
const go=async name=>button(p,name).click()
if(!process.env.ONLY_HW){
const student=await open('member',390)
assert.equal(await button(student,/＋ שלב/).count(),0)
p=admin
if(!before){
 await go(/תוכנית חדשה/);await go(/תבנית G3/);await go(/אישור ושמירה/)
 await p.getByText(/משותף לצוות.*v1/).waitFor()
 await student.getByText(/צפייה בלבד.*v1/).waitFor()
}
const current=await read()
assert(current.plan.rows.length>0)
for(const role of ['member','limited_mentor','team_leader','mentor']){
 const c=clients[role].db
 const {data:d,error:e}=await c.from('season_duties').select('duty').eq('member_id',clients[role].session.user.id).eq('yr',2027)
 if(e||d.some(r=>r.duty==='manager'))continue
 const res=await c.from('g3_phase_plans').update({revision:current.revision+1,plan:current.plan}).eq('yr',2027).eq('revision',current.revision).select('revision')
 assert(!res.data?.length);console.log('denied',role)
}
if(process.env.LINK_QA==='1'&&!Object.keys(current.plan.links).length){
 await go(/^לוח חשמל וחיווט/)
 const tasks=p.getByLabel('Link task')
 const id=await tasks.locator('option').nth(1).getAttribute('value')
 assert(id)
 await tasks.selectOption(id)
 await p.locator('dialog[open] select').nth(1).selectOption('systemcore')
 await go(/שמירת שיוך/)
 await student.getByText(new RegExp('צפייה בלבד.*v'+(current.revision+1))).waitFor()
 const saved=await read()
 assert.equal(saved.plan.links[id].part,'systemcore')
 assert.equal(saved.plan.links[id].stage,'power')
 const stale=await clients.admin.db.from('g3_phase_plans').update({revision:saved.revision,plan:current.plan}).eq('yr',2027).eq('revision',current.revision).select('revision')
 assert(!stale.data?.length)
 const bad=structuredClone(saved.plan)
 bad.rows.find(r=>r.id==='game').deps=['power:FS:0']
 const invalid=await clients.admin.db.from('g3_phase_plans').update({revision:saved.revision+1,plan:bad}).eq('yr',2027).eq('revision',saved.revision).select('revision')
 assert(invalid.error)
 assert.equal((await read()).revision,saved.revision)
 console.log('PASS link conflict cycle')
 await admin.reload();await admin.locator('[data-global-host] h1').waitFor()
}
for(const pg of [admin,student]){
 p=pg
 await go(/^גאנט$/);await p.locator('.bar').first().waitFor()
 await p.screenshot({path:dir+'qa-gantt'+p.viewportSize().width+'.png'})
 await go(/^רכיבים$/)
 await p.locator('[data-global-host] canvas').first().waitFor()
 const tiles=p.locator('[data-global-host] .catalog button')
 const total=await tiles.count()
 let count=0
 assert.equal(total,22)
 for(let i=0;i<total;i++){
 await tiles.nth(i).click()
 await p.locator('[data-global-host] .product h2').waitFor()
 const root=p.locator('[data-global-host]')
 const explore=root.getByRole('button',{name:/חקירת חיבורים/})
 if(await explore.count())await explore.first().click()
 const ports=root.locator('.info .pins button,.info [data-ports] button')
 const len=await ports.count()
 assert(len>0,'no ports '+i)
 for(let j=0;j<len;j++){
 const b=ports.nth(j)
 const name=await b.evaluate(el=>el.firstChild.textContent)
 await b.dispatchEvent('click')
 await root.locator('[data-contact="'+(name==='12V'?'DC':name)+'"]').first().waitFor({state:'attached',timeout:3500})
 assert.equal(await b.getAttribute('aria-pressed'),'true')
 count++
 }
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+i)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 }
 console.log('cards',total,'ports',count)
 for(const key of ['Systemcore','VH-109 V2','MK4i','Limelight 4','Kraken','roboRIO','REV PDH']){
 await go(new RegExp(key))
 if(key==='Systemcore'&&Object.keys((await read()).plan.links).length)await p.locator('.info button.line').first().waitFor()
 if(['Systemcore','VH-109 V2'].includes(key)&&await p.getByText('הצגת המסלול ברובוט',{exact:true}).count()){
 await p.getByText('הצגת המסלול ברובוט',{exact:true}).first().click()
 await p.locator('.info canvas').waitFor()
 await p.getByText('סגירת מסלול',{exact:true}).click()
 console.log('trace',key)
 }
 if(['Systemcore','VH-109 V2'].includes(key)){
 await p.locator('.product canvas').waitFor()
 await p.locator('.product canvas').scrollIntoViewIfNeeded()
 await p.locator('.product img').evaluate(el=>el.decode())
 await p.screenshot({path:dir+'qa-'+key+p.viewportSize().width+'.png'})
 }
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 }
 await go(/^חיבורים$/);await go(/^ברובוט$/);await p.locator('.info button.line').first().waitFor()
 console.log('PASS',pg.viewportSize().width)
}
}
if(process.env.HARDWARE){
 p=admin
 await p.goto(origin+'/workspace?year=2027&tab=wiring&project=6740cafe-2027-4aae-a001-123400003041')
 await p.getByRole('button',{name:/הוספה/}).first().waitFor()
 const sel=p.getByLabel('תכנוני הפרויקט')
 const plus=p.getByRole('button',{name:/G3 חדש/})
 if(await sel.inputValue())await plus.click()
 await p.getByRole('button',{name:/＋ הוספה/}).first().waitFor()
 assert.equal(await sel.inputValue(),'')
 for(const [label,key] of [['Systemcore','systemcore'],['VH-109','vh2']]){
 await p.getByRole('button',{name:/＋ הוספה/}).first().click()
 await p.getByRole('button',{name:new RegExp('החלפת .*'+label)}).first().click()
 await p.locator('select').filter({has:p.locator('option[value="'+key+'"]')}).first().selectOption(key)
 await p.locator('aside h2').filter({hasText:key==='vh2'?'VH-109 V2':'Systemcore'}).first().waitFor()
 }
 await p.getByRole('button',{name:'שמירת גרסה',exact:true}).click()
 await p.waitForFunction(()=>document.querySelector('.ew-bar select')?.value)
 const sceneId=await sel.inputValue()
 console.log('new QA design',sceneId.slice(-6))
 await p.reload()
 await p.getByRole('button',{name:/＋ הוספה/}).first().waitFor()
 assert.equal(await sel.inputValue(),sceneId)
 await p.locator('aside').getByText(/Systemcore/).first().waitFor()
 await p.locator('aside').getByText(/VH-109 V2/).first().waitFor()
 console.log('PASS save and reload')
 await p.setViewportSize({width:390,height:844})
 await p.reload()
 await p.locator('aside').getByText(/VH-109 V2/).first().waitFor()
 assert.equal(await sel.inputValue(),sceneId)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 console.log('PASS narrow reload')

}
assert.deepEqual(errors,[])
}catch(e){if(p){console.log(p.url().split('?')[0],(await p.locator('body').innerText()).slice(0,140));await p.screenshot({path:dir+'phasefail.png'})}throw e}finally{await browser.close()}
}
main().catch(e=>{console.log(e.stack.replaceAll(process.env.QA_PREVIEW_AUTOMATION||'__none__','[redacted]').slice(0,450));process.exitCode=1})
