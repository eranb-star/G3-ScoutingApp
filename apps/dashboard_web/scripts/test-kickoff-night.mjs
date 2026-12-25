import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
const {PGlite}=await import(process.env.PGLITE_MODULE?pathToFileURL(process.env.PGLITE_MODULE).href:'../../../docs/staging/ops-qa/node_modules/@electric-sql/pglite/dist/index.js');
const read=p=>fs.readFileSync(p,'utf8');
const url=(name,dep='')=>'data:text/javascript;base64,'+Buffer.from(ts.transpileModule(read('src/lib/'+name+'.ts').replace('./seasonPackage',dep),{compilerOptions:{module:99,target:99}}).outputText).toString('base64')
const {parseGame,template,estimate,offlineDeck,weighted,summaryIssues}=await import(url('kickoffNight',url('seasonPackage')))
const review=template()
const slide=review.slides[2]
slide.he='משפט קצר'
assert.deepEqual(summaryIssues(review),['3 (draft)'])
slide.state='summary'
slide.page=2
slide.ref='§2'
slide.en='One sentence'
assert.deepEqual(summaryIssues(review),['3 (HE)','3 (EN)'])
slide.he=['עיקרון','משמעות','ניסוי'].map(title=>title+' · '+title+' לצורך בדיקת המסך בלבד עם תוכן לדוגמה באורך מתאים ובשפה הנכונה. התלמידים צריכים להבין איך הכלל משפיע על החלטה הנדסית ומה כדאי לבדוק.').join('\n')
slide.en=['Rule','Impact','Test'].map(title=>title+' · '+title+' for verifying the publishing checks with a sufficiently detailed explanation. This sample connects a decision to a concrete test of the design during the workshop.').join('\n')
assert.deepEqual(summaryIssues(parseGame(review)),[])
slide.he=slide.en
assert.deepEqual(summaryIssues(review),['3 (HE)'])
slide.en=Array(3).fill(slide.en.split('\n')[0]).join('\n')
assert.deepEqual(summaryIssues(review),['3 (HE)','3 (EN)'])
const game=parseGame(template())
assert.equal(game.slides.length,14)
assert.throws(()=>parseGame({...game,video:'javascript:alert(1)'}))
game.slides[0].state='official';assert.throws(()=>parseGame(game))
game.slides[0].he='<script>alert(1)</script>'
assert(!offlineDeck(game,true,'',game.slides.map(s=>s.state)).includes('<script>'))
assert.deepEqual(estimate(100,10,50,4,1,10,0),{attempts:9,score:19})
assert.equal(estimate(100,0,100,3,1,0,0),null)
assert.equal(weighted([4,8],[3,1]),5)
const db=new PGlite()
try{
await db.exec(`create role anon;create role authenticated;create schema auth;
create function auth.uid() returns uuid language sql as $$ select '00000000-0000-0000-0000-000000000001'::uuid $$;
create function current_team_role() returns text language sql as $$select current_setting('test.role')$$;
create table team_members(id uuid primary key);insert into team_members values(auth.uid());
create table g3_season_control(planning_year int,released boolean);insert into g3_season_control values(2027,false);
create table project_tasks(id uuid primary key,created_by uuid,due_at timestamptz);
grant usage on schema auth to authenticated;grant select on g3_season_control,project_tasks to authenticated;
create function create_described_project_task(uuid,text,uuid,timestamptz,uuid[],text) returns uuid language sql security definer as $$ insert into public.project_tasks values(gen_random_uuid(),auth.uid(),$4) returning id $$;`)
const sql=read('../../backend/supabase/kickoff_night.sql')
await db.exec(sql);await db.exec(sql)
await db.exec("set role authenticated;set test.role='member'")
const write=(topic,r=1)=>db.exec("insert into kickoff_log_2027(request_id,item,topic,revision,payload) values(gen_random_uuid(),auth.uid(),'"+topic+"',"+r+",'{\"title\":\"test\",\"criteria\":\"check\"}')")
await db.exec("insert into kickoff_log_2027(request_id,item,topic,revision,payload) values(auth.uid(),auth.uid(),'concept',1,'{}')");await assert.rejects(write('prototype'));await assert.rejects(write('concept',2))
await db.exec("set test.role='mentor'")
await write('prototype');await assert.rejects(write('prototype',3))
const assign=()=>db.exec("select kickoff_assign_2027(auth.uid(),auth.uid(),auth.uid(),'{}'::uuid[],current_date,1)")
await assign();await assert.rejects(assign())
await db.exec("set test.role='admin'")
await assert.rejects(db.exec("insert into kickoff_log_2027(request_id,item,topic,revision,payload) values(gen_random_uuid(),'00000000-0000-0000-0000-000000002027','game',1,'{}')"))
assert.equal((await db.query('select * from project_tasks')).rows.length,1)
await db.exec('reset role')
const migration=read('../../backend/supabase/kickoff_assignment_time.sql')
const before=await db.query('select * from project_tasks')
await db.exec(migration);await db.exec(migration)
assert.deepEqual((await db.query('select * from project_tasks')).rows,before.rows)
await db.exec("set role authenticated;set test.role='mentor'")
for(const [day,time,utc] of [['2027-01-09','20:45','18:45'],['2027-07-09','23:59','20:59'],['2027-01-10','00:15','22:15']]){
 const item=crypto.randomUUID()
 await db.query("insert into kickoff_log_2027(request_id,item,topic,revision,payload) values(gen_random_uuid(),$1,'group',1,$2)",[item,{title:'group',criteria:'test'}])
 const timed=v=>db.query("select kickoff_assign_timed_2027($1,auth.uid(),auth.uid(),'{}'::uuid[],$2,1,$3) as id",[item,day,v])
 await assert.rejects(timed(null))
 await db.exec("set test.role='member'");await assert.rejects(timed(time));await db.exec("set test.role='mentor'")
 const job=(await timed(time)).rows[0].id
 await assert.rejects(timed(time))
 const saved=(await db.query("select to_char(due_at at time zone 'Asia/Jerusalem','YYYY-MM-DD HH24:MI') as local_due,to_char(due_at at time zone 'UTC','HH24:MI') as utc from project_tasks where id=$1",[job])).rows[0]
 assert.equal(saved.local_due,day+' '+time);assert.equal(saved.utc,utc)
}
console.log('PASS Israel deadlines and unchanged legacy tasks')
console.log('PASS package, offline escape, scenario, comparison, privileges, revision, release guard and atomic assignment')
}finally{await db.close()}
