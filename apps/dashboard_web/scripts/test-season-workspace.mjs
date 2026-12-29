import assert from 'node:assert/strict'
import {schedule,downstream} from '../src/lib/seasonGraph.ts'
import {checkLayout} from '../src/lib/wiringPlan.ts'
const jobs=['a','b','c','d'].map(id=>({id,title:id,project_id:id,status:'planned',assignee_id:'x',due_at:'2027-01-15T20:00:00Z'}))
const edges=['ab','ac','cd','bd','ab'].map(([prerequisite_id,task_id])=>({task_id,prerequisite_id}))
const plan=Object.fromEntries(jobs.map(j=>[j.id,{days:2,start:'2027-01-09'}]))
const run=(e=edges,s=plan)=>schedule(jobs,e,s,'2027-01-09',[],{},{b:['2027-01-11']})
const rows=run()
assert.equal(rows[3].slack,0)
assert.equal(rows[0].slack,1) // a may finish on Jan 11 because b is closed that day
assert.equal(rows[1].slack,0)
assert.equal(downstream('a',rows).length,3)
assert.ok(run(edges,{}).every(x=>x.missing))
assert.ok(run([...edges,{task_id:'a',prerequisite_id:'d'}]).every(x=>x.cycle))
assert.ok(run([...edges,{task_id:'b',prerequisite_id:'foreign'}])[3].missing)
assert.ok(run(edges,{...plan,a:{...plan.a,days:4}})[3].late)
const devices=['a','b'].map(id=>({id,label:id,w:60,h:60,x:0,y:0,can:'2',network:'S',power:true}))
const issues=checkLayout({devices,width:50,height:100,wires:[],gap:2},x=>x)
assert.equal(issues.length,6)
const supply=checkLayout({devices:[{...devices[0],limit:5},{...devices[1],volts:5,amps:10}],width:100,height:100,gap:0,wires:[{a:'a',b:'b',out:'1',input:'supply',kind:'Power',volts:12,limit:8}]},x=>x)
for(const label of ['Combined load','Voltage mismatch','Expected load'])assert.ok(supply.some(x=>x.includes(label)))
console.log('Graph, delays, missing dependencies, cycles, duplicate CAN, clearance and supply passed')

const conf={sessions:['2027-01-09','2027-01-10','2027-01-11'],capacities:{x:3},daily:5,limits:{'2027-01-09':2}}
const resource=(calendar)=>schedule(jobs.slice(0,2),[],{a:{...plan.a,hours:5},b:{...plan.b,hours:2,days:1}},'2027-01-09',[],{},{},{a:conf,b:calendar})
assert.equal(resource(conf)[1].start,resource(conf)[0].end+1)
assert.ok(resource({...conf,capacities:{x:0}})[1].missing)
const routePlan={width:400,height:300,gap:1,devices:[{...devices[0],x:0},{...devices[1],x:300},{...devices[0],zone:true,id:'z',label:'zone',x:130}],wires:[{a:'a',b:'b',kind:'Signal',out:'a',input:'b'}]}
assert.ok(checkLayout(routePlan,x=>x).some(x=>x.includes('route near')))
routePlan.wires[0].via=[{x:160,y:180}]
assert.ok(!checkLayout(routePlan,x=>x).some(x=>x.includes('route near')))
