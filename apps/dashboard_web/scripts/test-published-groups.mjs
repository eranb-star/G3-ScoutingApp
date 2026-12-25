import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const {PGlite}=await import(process.env.PGLITE_MODULE?pathToFileURL(process.env.PGLITE_MODULE).href:'@electric-sql/pglite')
const db=new PGlite()
const sql=n=>readFileSync('../../backend/supabase/'+n+'.sql','utf8')
const [a,b,c,x,y,t,u]=Array.from({length:7},()=>crypto.randomUUID())
const rehearsal='00000000-0000-0000-0000-000000002026',live='00000000-0000-0000-0000-000000002027'
try{
await db.exec(`create role authenticated;create role anon;create schema auth;
 create function auth.uid() returns uuid language sql as $$select '${a}'::uuid$$;
 create function current_team_role() returns text language sql as $$select current_setting('test.role')$$;
 create function has_permission(text,text) returns boolean language sql as $$select current_setting('test.access')='yes'$$;
 create function scoped_assignee_directory() returns table(id uuid) language sql as $$select unnest(array['${a}','${b}','${c}']::uuid[])$$;
 create table team_projects(id uuid primary key,status text,subteam text);
 create table project_tasks(id uuid primary key,project_id uuid,assignee_id uuid,due_at timestamptz,updated_at timestamptz,archived boolean,status text);
 create table project_task_collaborators(task_id uuid,member_id uuid,unique(task_id,member_id));
 create function set_task_collaborators(k uuid,m uuid[]) returns void language sql as $$delete from public.project_task_collaborators where task_id=k;insert into public.project_task_collaborators select k,unnest(m)$$;
 create table kickoff_log_2027(item uuid,topic text);create table kickoff_jobs_2027(item uuid,task_id uuid);
 grant select on kickoff_jobs_2027 to authenticated;
 set test.role='mentor';set test.access='yes';
 insert into team_projects values('${a}','active','mechanical');
 insert into project_tasks values('${t}','${a}','${a}','2027-01-09 18:45Z',now(),false,'in_progress'),('${u}','${a}','${c}','2027-01-09 18:45Z',now(),false,'done');
 insert into project_task_collaborators values('${t}','${b}');
 insert into kickoff_jobs_2027 values('${x}','${t}'),('${y}','${u}');
 insert into kickoff_log_2027 values('${x}','group'),('${y}','group');`)
await db.exec(sql('rebuilt_drill'))
await db.exec(`insert into rebuilt_drill(run_id,token,kind,body,assignees,deadline) values
 ('${rehearsal}','${x}','task','🔍 A 🕒 2027-01-09 20:45 (Israel)',array['${a}','${b}']::uuid[],'2027-01-09'),
 ('${rehearsal}','${y}','task','🔍 B 🕒 2027-01-09 20:45 (Israel)',array['${c}']::uuid[],'2027-01-09');
 insert into rebuilt_drill(token,run_id,parent,kind,body) values(gen_random_uuid(),'${rehearsal}','${x}','result','original'),(gen_random_uuid(),'${rehearsal}','${x}','status','2');`)
await db.exec(sql('kickoff_group_changes'));await db.exec(sql('kickoff_group_changes'))
for(const scope of [rehearsal,live]){
 const due='2027-01-09 20:45',instant='2027-01-09T18:45:00Z'
 const src={id:x,task:t,instant,due,version:0,before:[a,b],members:[b,a],nextDue:'2027-07-09 23:59'}
 const dst={id:y,task:u,instant,due,version:0,before:[c],members:[c,a]}
 const edit=(arr,m=null)=>db.query('select edit_kickoff_group($1,$2,$3)',[scope,JSON.stringify(arr),m])
 await db.exec("set role authenticated;set test.role='member'");await assert.rejects(edit([src]))
 await db.exec("set test.role='mentor'")
 await assert.rejects(edit([{...src,members:[]}]))
 await assert.rejects(edit([{...src,members:[a,a]}]))
 if(scope===live){await db.exec("set test.access='no'");await assert.rejects(edit([src]));await db.exec("set test.access='yes'")}
 await edit([src]);await assert.rejects(edit([src]),/STALE/)
 const history=async()=> (await db.query("select * from kickoff_group_changes where scope=$1 order by seq",[scope])).rows
 const log=await history();assert.equal(log.length,1)
 const move={...src,version:log[0].seq,instant:'2027-07-09T20:59:00Z',due:src.nextDue,before:[b,a],members:[b]}
 await assert.rejects(edit([move,{...dst,version:99}],a),/STALE/)
 assert.equal((await history()).length,1)
 await edit([move,dst],a);await assert.rejects(edit([move,dst],a),/STALE/)
 assert.equal((await history()).length,3)
 await db.exec('reset role')
}
assert.equal((await db.query("select count(*)::int n from rebuilt_drill where kind='task'")).rows[0].n,2)
assert.equal((await db.query("select count(*)::int n from rebuilt_drill where parent=$1 and body in ('original','2')",[x])).rows[0].n,2)
assert.equal((await db.query("select count(*)::int n from project_tasks")).rows[0].n,2)
assert.equal((await db.query("select status from project_tasks where id=$1 and assignee_id=$2 and due_at='2027-07-09 20:59Z'",[t,b])).rows[0].status,'in_progress')
assert.equal((await db.query('select member_id from project_task_collaborators where task_id=$1',[u])).rows[0].member_id,a)
console.log('PASS both modes: permissions, original records, deadlines, transfer rollback, stale and duplicate protection, history')
}finally{await db.close()}
