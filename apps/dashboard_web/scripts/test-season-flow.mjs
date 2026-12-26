import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
const url=name=>'data:text/javascript;base64,'+Buffer.from(ts.transpileModule(fs.readFileSync('src/lib/'+name+'.ts','utf8'),{compilerOptions:{module:99,target:99}}).outputText).toString('base64')
const {progress,grade,mine,validGoal,emptyGoal,drillGoals,rehearsalTag}=await import(url('seasonFlow'))
const {readBuildPages}=await import(url('robotBuildWorkspace'))
const g={...emptyGoal,model:'m',target:12,min:15,stretch:9}
assert.ok(validGoal(g))
assert.deepEqual([9,10,14,16].map(n=>grade(g,n)),[0,1,2,-1])
assert.equal(validGoal({...g,lower:false}),false)
assert.equal(validGoal({...g,metric:'success',min:101}),false)
assert.equal(validGoal({...g,target:NaN}),false)
assert.equal(validGoal({...g,scope:{}}),false)
const jobs=await readBuildPages(async(a,b)=>({data:Array.from({length:1002},(_,i)=>({id:String(i),status:'done',project_task_collaborators:i===1001?[{member_id:'s'}]:[]})).slice(a,b+1)}))
assert.deepEqual(jobs.filter(t=>mine(t,'s')).map(t=>t.id),['1001'])
await assert.rejects(readBuildPages(async()=>({error:Error('denied')})))
const deps=[{task_id:'0',prerequisite_id:'1'}]
assert.ok(progress(['0'],jobs,[],deps,0)[0].done)
const rows=progress(['0','0','missing'],jobs,['1'],deps,0)
assert.equal(rows.length,2)
assert.ok(rows.every(x=>!x.done))
assert.ok(rows[0].blocked)
assert.ok(!progress(['0'],jobs.slice(0,1),[],deps,0)[0].done)
const record={kind:'decision',body:rehearsalTag+JSON.stringify({id:'FUEL',revision:1,title:'FUEL',goal:g,content:{description:'FUEL'}})}
assert.deepEqual(drillGoals([{...record,token:'new'},{...record,token:'old'},{...record,kind:'plan'}]).map(x=>x.token),['new'])
assert.deepEqual(drillGoals([{...record,kind:'plan'},{...record,body:rehearsalTag+'?'}]),[])
console.log('PASS targets, paged collaborations, review holds, missing dependencies, isolated drill revisions')