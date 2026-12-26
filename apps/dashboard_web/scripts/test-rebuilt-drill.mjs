import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
const {PGlite}=await import(process.env.PGLITE_MODULE?pathToFileURL(process.env.PGLITE_MODULE).href:'../../../docs/staging/ops-qa/node_modules/@electric-sql/pglite/dist/index.js');
const read=p=>fs.readFileSync(p,'utf8');
const source=read('src/lib/rebuiltDrill.ts').replace(/^import .*$/gm,'')
const {drillGame,drillScore,initialRun}=await import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule("const template=()=>({}),planningReference=()=>({revision:'fixture'});"+source,{compilerOptions:{module:99,target:99}}).outputText).toString('base64'))
assert.equal(drillGame().slides.length,14)
for(const lang of ['he','en']){
 const slides=drillGame().slides
 for(const term of ['HUB','TOWER','BUMP','BUMPERS','TRENCH','ALLIANCE ZONE'])assert.ok(slides[3][lang].toUpperCase().includes(term),term)
 for(const term of ['BUMP','16.54','TRENCH','56.52','127.9','DEPOT','OUTPOST'])assert.ok(slides[4][lang].includes(term),term)
 assert.match(slides[11][lang],/BUMPERS/)
}
assert(drillGame().slides.every(x=>x.en&&x.he&&x.ref))
for(const slide of drillGame().slides)for(const summary of [slide.he,slide.en]){
 const parts=summary.split('\n')
 assert.equal(parts.length,3)
 assert(parts.every(line=>line.split(' · ').length===2 && line.split(' · ')[1].length>30))
}
assert.match(drillGame().slides[3].he,/360–408/)
assert.equal(drillScore([120,0,0,1,1,0,169,0],0).rp,5)
assert.equal(drillScore([120,0,0,1,1,0,171,0],0).rp,2)
assert.deepEqual(drillScore([360,2,0,1,0,0,409,55],0),{tower:50,total:410,bonus:3,rp:6,ignored:55})
assert.equal(drillScore([100,0,0,0,0,10,110,0],0).rp,2)
assert.equal(drillScore([100,0,0,0,0,0,101,0],1).rp,0)
assert.equal(drillScore([499,0,0,0,0,0,500,0],2).rp,1)
assert.equal(drillScore([500,0,0,0,0,0,501,0],2).rp,2)
assert.equal(drillScore([360,2,2,2,0,0,0,0],0),null)
const ui=read('src/components/RebuiltDrill.tsx')
assert(!/kickoff_log|project_tasks|attendance_records|kickoff_assign|kickoff_notes|engineering_decisions|team_actions|notifications/.test(ui))
const db=new PGlite()
try{
await db.exec(`create role anon;create role authenticated;create schema auth;grant usage on schema auth to authenticated;
create function auth.uid() returns uuid language sql as $$select current_setting('test.id')::uuid$$;
create function current_team_role() returns text language sql as $$select nullif(current_setting('test.role'),'off')$$;
create function scoped_assignee_directory() returns table(id uuid) language sql as $$select '00000000-0000-0000-0000-000000000001'::uuid$$;
create table project_tasks(id uuid);create table attendance_records(id uuid);create table kickoff_log_2027(id uuid);`)
await db.exec(read('../../backend/supabase/rebuilt_drill.sql'))
const one='00000000-0000-0000-0000-000000000001',two='00000000-0000-0000-0000-000000000002'
const role=(r,u=one)=>db.exec("set test.role='"+r+"'; set test.id='"+u+"'")
const post=async(kind,parent=null,run=initialRun,body=kind==='status'?'2':'test')=> (await db.query("insert into rebuilt_drill(token,run_id,kind,body,parent,assignees,deadline) values(gen_random_uuid(),$1,$2,$6,$3,$4::uuid[],$5) returning token",[run,kind,parent,kind==='task'?'{'+one+'}':'{}',kind==='task'?'2027-01-09':null,body])).rows[0].token
await db.exec('set role anon');await assert.rejects(db.exec('select * from rebuilt_drill'))
await db.exec('set role authenticated');await role('off');await assert.rejects(post('note'))
await role('member');const note=await post('note');await assert.rejects(post('task'));await assert.rejects(post('reset'))
await role('team_leader',two);const task=await post('task',note);await assert.rejects(post('task',note));await assert.rejects(post('reset'))
await role('member',two);await assert.rejects(post('result',task));await assert.rejects(post('decision',task))
await role('member');await post('result',task);await post('status',task);await assert.rejects(post('status',task,initialRun,'3'));await post('plan');await post('route')
await role('admin');await post('decision',task);const next=await post('reset')
await assert.rejects(post('note'));await assert.rejects(post('result',task,next));await post('note',null,next)
await assert.rejects(db.exec('delete from rebuilt_drill'))
await db.exec('reset role')
for(const t of ['project_tasks','attendance_records','kickoff_log_2027'])assert.equal((await db.query('select * from '+t)).rows.length,0)
console.log('PASS: 14 chapters, scoring, isolated roles, task/results, duplicate prevention, stale sessions, reset, no operational writes')
}finally{await db.close()}
