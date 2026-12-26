import assert from 'node:assert/strict'
import ts from 'typescript'
import {readFileSync} from 'node:fs'
const source=['kickoffNight','rebuiltDrill','strategyModel'].map(name=>readFileSync('src/lib/'+name+'.ts','utf8').replace(/^import .*$/gm,'')).join('\n')
const code=ts.transpileModule(source,{compilerOptions:{module:99,target:99}}).outputText
const {pressureCost,example,parseModel,forecast,improvements,crossover,valid,simulate,balanced}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
const a={...example(0),cycle:10,seconds:60,delay:5,defense:5,endTime:10,units:10,success:100,points:1,reliability:100,end:20,endRate:100,mates:0,mate2:0,enemy:0,enemy2:0,enemy3:0}
assert.deepEqual(forecast(a),{shots:40,drive:40,score:60,cycles:4,rate:1})
assert.equal(forecast({...a,cap:13}).score,33)
assert.equal(forecast({...a,reliability:0}).score,0)
assert.equal(crossover(a,40),50)
assert.equal(simulate(a,true).rp,3)
assert.equal(simulate({...a,stock:18},true).low,38)
assert.equal(simulate({...a,playoff:1},true).rp,null)
assert.equal(simulate(a,false).rp,null)
assert.equal(simulate({...a,win:2,tie:1,threshold:40,award:1},false).rp,3)
assert.deepEqual(simulate(example(1),true),simulate(example(1),true))
assert.equal(simulate({...a,seconds:1000,cycle:.1,units:999},false),null)
assert.deepEqual(balanced(['a','b','c','a','d','e'],2),[['a','c','e'],['b','d']])
for(const patch of [{success:101},{cycle:0},{units:1.5},{delay:49},{stock:-1},{reliability:NaN}]){
 assert.equal(valid({...a,...patch}),false)
 assert.equal(parseModel(JSON.stringify({...a,...patch})),null)
}
assert.deepEqual(parseModel(JSON.stringify(a)),a)
assert.ok(improvements(a).every(v=>v.gain>=0))
const guarded={...a,accuracyLoss:15}
assert.equal(pressureCost(guarded).points,6)
assert.equal(forecast(guarded).score,54)
assert.equal(crossover(guarded,54),100)
assert.equal(pressureCost({...guarded,defense:10}).cycles,1)
assert.equal(pressureCost({...guarded,defense:10}).points,14.5)
assert.equal(simulate({...a,accuracyLoss:100},true).low,20)
assert.equal(valid({...a,success:60,accuracyLoss:61}),false)
const {action,accuracyLoss,...legacy}=a
assert.deepEqual(parseModel(JSON.stringify(legacy)),a)
assert.equal(parseModel(JSON.stringify({...guarded,action:'TEST'})).action,'TEST')
console.log('Strategy model checks passed')
