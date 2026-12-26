import assert from 'node:assert/strict'
import ts from 'typescript'
import {readFileSync} from 'node:fs'
const code=readFileSync('src/lib/sessionGuide.ts','utf8')
const {journey,prompts,decode,clockState,marker,vector,factors,firstTarget,resolved,readAnswers}=await import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(code,{compilerOptions:{module:99,target:99}}).outputText).toString('base64'))
for(const p of [(a,b)=>a,(a,b)=>b]) for(const practice of [true,false]){
 const plan=journey(p,practice)
 assert.equal(plan.length,8)
 assert.ok(plan.every(row=>row.length===3&&row.every(Boolean)))
 assert.equal(prompts(p,practice).length,8)
 for(const term of ['BUMP','TRENCH','BUMPERS','TOWER','FUEL'])assert.equal(JSON.stringify(prompts(p,practice)).includes(term),practice)
}
const answers=['accuracy','intake','חוק?']
const response=(kind,a)=>decode('id','student',false,marker+JSON.stringify([kind,firstTarget,JSON.stringify(a),'v']))
assert.deepEqual(response('help',answers)[0].answers,answers)
assert.equal(response('idea',answers).length,0)
assert.equal(response('idea',['ok','','']).length,1)
assert.equal(readAnswers('[""," ",""]'),null)
assert.equal(readAnswers('bad'),null)
for(const value of ['Resolved · yes','נפתר · כן','Feedback · Resolved']){
 assert.equal(resolved({kind:'review',control:true,value}),!value.startsWith('Feedback'))
 assert.equal(resolved({kind:'review',control:false,value}),false)
}
const msg=kind=>marker+JSON.stringify([kind,'','3|1|60000|0|4','v1'])
for(const kind of ['approval','review','room','weights']){
 assert.deepEqual(decode('x','student',false,msg(kind)),[])
 assert.equal(decode('x','lead',true,msg(kind)).length,1)
}
assert.equal(decode('x','student',false,msg('report')).length,1)
assert.deepEqual(decode('x','student',false,marker+'['),[])
assert.equal(clockState('7|2|0|0|13').mode,2)
assert.equal(clockState('4|1|60000|0|3').chapter,3)
assert.equal(clockState('9|1|60000|0|3').stage,0)
assert.deepEqual(vector('0,0,0,0,0,0,0'),factors)
assert.deepEqual(vector('1,2,3,4,5,6,7'),[1,2,3,4,5,6,7])
console.log('Session guide passed')
