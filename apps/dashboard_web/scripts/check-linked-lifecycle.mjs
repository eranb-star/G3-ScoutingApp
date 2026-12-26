import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import './preview-guided-kickoff.mjs'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({channel:'chrome'})
const origin='http://127.0.0.1:'+(process.env.GUIDE_PORT||4297)+'/'
const ctx=await browser.newContext({serviceWorkers:'block'})
await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort())
const errors=[]
const page=async(role,width)=>{
 const t=await ctx.newPage()
 t.on('pageerror',e=>errors.push(e.message))
 t.setDefaultTimeout(5500)
 await t.setViewportSize({width,height:812})
 await t.goto(origin+'?flow&linked&en&'+role+'&flowProject=p')
 return t
}
const fresh=async t=>{await t.reload();await t.locator('.sf-kpi').waitFor()}
const open=async t=>t.locator('.sf summary').filter({hasText:'≤'}).click()
const select=async t=>t.locator('.sf select[aria-label]').selectOption('r')
const gate=(id,value)=>({project_id:'p',task_id:'test',submission:{status:'approved',valid_current:true,engineering_snapshot:{id,revision:2},requirement_results:{timing:{result:'passed',configuration:'R2',measurement:{asset:'Bench',conditions:'Loaded',value,unit:'s',samples:10,evidence_class:'physical'}}}}})
const task=(id,title)=>({id,title,project_id:'p',status:'done',assignee_id:'m',archived:false})
const data={
 project_tasks:[task('test','Cycle QA'),task('part','Roller QC')],
 project_task_dependencies:[{task_id:'test',prerequisite_id:'part'}],
 holds:[{task_id:'part',held:true}],
 reviews:[{project_id:'p',task_id:'test',submission:{status:'pending'}}],
 robot_build_boms:[{id:'bom',revision:1,project_id:'p',robot_build_bom_lines:[{id:'roller',name:'Roller',disposition:'buy'}]}],
 robot_build_purchases:[{line_id:'roller',purchase_id:'buy'}],
 frc_purchase_requests:[{id:'buy',status:'ordered',item_name:'QA order'},{id:'other',status:'approved',item_name:'Unrelated'}],
 robot_build_event_handoffs:[{project_id:'p',configuration_id:'c',event_id:'event',events:{name:'QA Cup'},project_robot_configurations:{name:'Robot',revision:'R2'}}],
 scout_entries:[10,14,40,80,75,99,60,null].map((cycle,i)=>({id:String(i),match_id:i===3?'2':String(i),event_id:i===6?'other':'event',team_number:i===5?111:6740,is_duplicate:i===4,data:{cycle}}))
}
try{
 const lead=await page('leader',1366)
 const seed=()=>lead.evaluate(d=>localStorage.linked=JSON.stringify(d),data)
 await seed();await fresh(lead)
 const mentor=await page('mentor',1366)
 const student=await page('student',375)
 for(const t of [lead,mentor]){
  await select(t)
  const f=t.locator('.sf form')
  await f.locator('select').first().selectOption('m1')
  await f.locator('[name=owner]').selectOption('m')
  await f.locator('[name=test]').fill('10 trials loaded')
  await f.locator('[name=reason]').fill('QA baseline')
  const links=f.locator('fieldset').nth(1).locator('select')
  await links.nth(1).selectOption('adopt')
  assert.ok(await f.getByRole('button').first().isDisabled())
  for(const [i,id] of ['proto','adopt','d','sub','ms'].entries())await links.nth(i).selectOption(id)
  await f.locator('.sf-tasks input').first().check()
 }
 const submit=t=>t.locator('.sf form').getByRole('button').first().click()
 await submit(lead)
 await lead.getByText(/Saved\. Review/).waitFor()
 await submit(mentor)
 await mentor.getByText(/Save unconfirmed/).waitFor()
 const record=await lead.evaluate(()=>JSON.parse(localStorage.testRecord))
 assert.equal(record.current_revision,2)
 assert.deepEqual(record.project_engineering_revisions[0].content.season2027.tasks,['test'])
 await fresh(student);await open(student)
 const box=student.locator('.sf')
 assert.equal(await box.locator('form').count(),0)
 for(const text of ['QA Roller','Proceed','Waiting for','Roller QC','Review pending','0/1 linked'])await box.getByText(text,{exact:false}).first().waitFor()
 assert.match(await box.getByText('Open task',{exact:true}).getAttribute('href'),/project=p&task=test/)
 await box.getByText(/Parts to source/).click()
 await box.getByText(/QA order/).waitFor()
 assert.doesNotMatch(await box.innerText(),/Unrelated/)
 await box.getByText(/Read 6740/).click()
 await box.locator('article select').selectOption('cycle')
 await box.getByText(/Mean 12.00 · 2\/4/).waitFor()
 assert.ok(await student.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 console.log('PASS linked plan, adoption gate, stale edit, student scope, dependency, purchase and event mean')
 data.reviews=[gate('wrong',9)]
 await seed();await fresh(student);await open(student)
 await box.getByText(/Waiting for/).first().waitFor()
 assert.equal(await box.getByText('Use this reading').count(),0,'unrelated requirement reading')
 for(const variant of ['old','unbound','wrong-unit','failed','stale']){
  const review=gate('r',9),s=review.submission
  if(variant==='old')s.engineering_snapshot.revision=1
  if(variant==='unbound')delete s.engineering_snapshot
  if(variant==='wrong-unit')s.requirement_results.timing.measurement.unit='N'
  if(variant==='failed')s.requirement_results.timing.result='failed'
  if(variant==='stale')s.valid_current=false
  data.reviews=[review]
  await seed();await fresh(student);await open(student)
  assert.equal(await box.getByText('Use this reading').count(),0,variant)
 }
 data.reviews=[gate('r',11)];data.holds=[];data.frc_purchase_requests[0].status='received'
 data.robot_build_boms[0].revision++
 await seed();await fresh(student);await open(student)
 await box.getByText(/1\/1 linked/).waitFor()
 await box.getByText(/Review changed/).waitFor()
 await box.getByText('Use this reading').click()
 assert.equal(await box.locator('section input').inputValue(),'11')
 await box.getByText(/Parts to source/).click()
 assert.doesNotMatch(await box.innerText(),/QA order/)
 assert.deepEqual(errors,[])
 console.log('PASS approved reading, milestone, release hold, BOM change and receipt')
 process.exitCode=0
}catch(e){console.error(e,errors);process.exitCode=1}finally{await browser.close();process.exit(process.exitCode)}
