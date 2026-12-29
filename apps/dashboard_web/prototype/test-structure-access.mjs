import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '../../../../ops-qa/node_modules/@electric-sql/pglite/dist/index.js'
const db=new PGlite()
const [admin,engineer,student,project,other]=[1,2,3,4,5].map(i=>'00000000-0000-0000-0000-00000000000'+i)
await db.exec(`create schema auth;create role authenticated;create role anon;
create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid')::uuid $$;
create function public.current_team_role() returns text language sql stable as $$ select 'member'::text $$;
create function public.is_admin() returns boolean language sql stable as $$ select auth.uid()='${admin}'::uuid $$;
create function public.has_permission(text,text) returns boolean language sql stable as $$ select false $$;
create table team_members(id uuid primary key, active boolean default true);
create table team_projects(id uuid primary key,work_season int,status text,subteam text);
create table project_tasks(id uuid primary key,project_id uuid,archived boolean,status text,updated_at timestamptz,due_at timestamptz);
grant usage on schema auth to authenticated;
grant select on team_members,team_projects,project_tasks to authenticated;
insert into team_members(id) values ('${admin}'),('${engineer}'),('${student}');
insert into team_projects values ('${project}',2027,'planned','CAD'),('${other}',2027,'planned','CAD');`)
await db.exec(readFileSync('../../backend/supabase/season_workspace.sql','utf8'))
const as=id=>db.exec("set role authenticated;set test.uid='"+id+"'")
const save=(id,revision)=>db.query("insert into season_changes(yr,project_id,kind,target,revision,payload)values(2027,$1,'structure',$1,$2,$3)",[id,revision,JSON.stringify({tree:{drive:{parent:'',owner:'',records:[],assets:[],studio:{scene:'s',part:'m',option:'o',revision:1},cad:{source:'c',snapshot:'v'}}}})])
await as(admin)
await db.query("insert into season_duties(yr,member_id,duty,project_id)values(2027,$1,'systems',$2)",[engineer,project])
await as(engineer);await save(project,1)
await assert.rejects(save(project,1),/Stale/)
await assert.rejects(save(other,1),/row-level/)
await as(student);await assert.rejects(save(project,2),/row-level/)
assert.equal((await db.query("select payload from season_current")).rows[0].payload.tree.drive.studio.part,'m')
await as(admin);await db.exec("delete from season_duties")
await as(engineer);await assert.rejects(save(project,2),/row-level/)
await db.close()
console.log('PASS season policy: engineer, other project, student, stale revision, revocation')
