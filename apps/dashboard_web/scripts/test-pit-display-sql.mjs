import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {PGlite}=await import(process.env.PGLITE_MODULE?pathToFileURL(process.env.PGLITE_MODULE).href:'../../../docs/staging/ops-qa/node_modules/@electric-sql/pglite/dist/index.js');
const db=new PGlite(),id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create function current_team_role() returns text language sql as $$select nullif(current_setting('test.role',true),'')$$;
 create function can_control_competition(uuid) returns boolean language sql as $$select current_team_role() in ('admin','mentor','team_leader')$$;
 create table competition_command_state(event_id uuid primary key,active_match_id uuid,controller_id uuid,controller_device_id text,lease_expires_at timestamptz);
 insert into competition_command_state values('${id(1)}','${id(2)}','${id(3)}','device',now()+interval '2 minutes');
 grant usage on schema public,auth to authenticated;set test.uid='${id(3)}';set test.role='admin';`);
 await db.exec(await fs.readFile(new URL('../../../backend/supabase/pit_display_public_20261212.sql',import.meta.url),'utf8'));
 await db.exec('set role authenticated');
 const settings={mode:'team',home:6740,team:1690,language:'he',seconds:20};
 const publish=(device='device',s=settings,event=id(1))=>db.query('select set_pit_display_settings($1,$2,$3)',[event,device,JSON.stringify(s)]);
 await publish();
 await assert.rejects(publish('other'),/lease/);await assert.rejects(publish('device',settings,id(99)),/lease/);
 await assert.rejects(publish('device',{...settings,seconds:0}),/Invalid/);
 await db.exec("set test.role='member'");await assert.rejects(publish(),/access/);
 await db.exec("set test.role='';set test.uid=''");await assert.rejects(publish(),/access/);
 await db.exec('reset role');
 const {rows}=await db.query('select active_match_id,pit_settings from competition_command_state');assert.equal(rows[0].active_match_id,id(2));assert.deepEqual(rows[0].pit_settings,settings);
 const privileges=await db.query("select has_function_privilege('anon','set_pit_display_settings(uuid,text,jsonb)','execute') allowed");assert.equal(privileges.rows[0].allowed,false);
 await db.exec(`set test.uid='${id(3)}';set test.role='admin';update competition_command_state set lease_expires_at=now()-interval '1 second';set role authenticated`);await assert.rejects(publish(),/lease/);
 console.log('PASS: authorized holder, wrong device/event, invalid settings, student/anonymous denial, expired lease, unchanged active match.');
}finally{await db.close();}
