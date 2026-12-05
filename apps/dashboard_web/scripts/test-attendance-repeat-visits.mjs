import fs from 'node:fs/promises';import assert from 'node:assert/strict';
const {PGlite}=await import(process.env.PGLITE_MODULE||'../../../docs/staging/ops-qa/node_modules/@electric-sql/pglite/dist/index.js');const db=new PGlite();
try {
await db.exec(`create role anon;create role authenticated;create schema auth;
create function auth.uid() returns uuid language sql as $$select '00000000-0000-0000-0000-000000000001'::uuid$$;
create function auth.role() returns text language sql as $$select 'service_role'::text$$;
create function current_team_role() returns text language sql as $$select 'admin'::text$$;
create function has_permission(text) returns boolean language sql as $$select true$$;
create table team_members(id uuid primary key,active boolean default true,must_change_password boolean default false);
create table team_meetings(id uuid primary key default gen_random_uuid(),meeting_date date,title text,starts_at timestamptz,ends_at timestamptz,attendance_closes_at timestamptz,status text default 'scheduled',meeting_type text default 'workshop',is_ad_hoc boolean default false,created_by uuid,opened_by uuid);
create table attendance_records(id uuid primary key default gen_random_uuid(),meeting_id uuid,member_id uuid,checked_in_at timestamptz default now(),checked_out_at timestamptz,check_in_method text,check_out_method text,corrected_by uuid,correction_reason text,unique(meeting_id,member_id));
create table attendance_audit_log(attendance_id uuid,actor_id uuid,action text,reason text,previous_values jsonb,new_values jsonb);`);
const id='00000000-0000-0000-0000-000000000001';await db.exec(`insert into team_members(id) values('${id}');`);
const m=(await db.query(`insert into team_meetings(title,starts_at,ends_at,attendance_closes_at,status) values('History','2026-11-01T12:00Z','2026-11-01T17:00Z','2026-11-01T21:00Z','closed') returning id`)).rows[0].id;
await db.exec(`insert into attendance_records(meeting_id,member_id,checked_in_at,checked_out_at,check_in_method) values('${m}','${id}','2026-11-01T12:00Z','2026-11-01T14:00Z','location')`);
const before=(await db.query('select * from attendance_records')).rows,historical=(await db.query('select * from team_meetings')).rows;
const sql=await fs.readFile(new URL('../../../backend/supabase/attendance_repeat_visits_20261205.sql',import.meta.url),'utf8');await db.exec(sql);await db.exec(sql);
assert.deepEqual((await db.query('select * from attendance_records')).rows,before);assert.deepEqual((await db.query('select * from team_meetings')).rows,historical);
await db.exec(`insert into attendance_records(meeting_id,member_id,checked_in_at,checked_out_at,check_in_method) values('${m}','${id}','2026-11-01T15:00Z','2026-11-01T17:00Z','location');select save_meeting_attendance_roster('${m}',array['${id}']::uuid[],'Preserve visits');`);
assert.equal((await db.query('select count(*)::int as n from attendance_records')).rows[0].n,2);
assert.equal(Number((await db.query('select sum(extract(epoch from checked_out_at-checked_in_at))/3600 as hours from attendance_records')).rows[0].hours),4);
await db.exec(`insert into attendance_records(meeting_id,member_id,check_in_method) values('${m}','${id}','location')`);
await assert.rejects(db.exec(`insert into attendance_records(meeting_id,member_id,check_in_method) values('${m}','${id}','location')`),/attendance_one_open_visit/);
for(const day of ['2027-01-03','2027-01-04','2027-01-05','2027-01-06','2027-01-07','2027-01-08','2027-01-09','2027-07-04']){
 const row=(await db.query(`insert into team_meetings(title,starts_at,ends_at,attendance_closes_at) values('Future','${day} 14:00'::timestamp at time zone 'Asia/Jerusalem','${day} 19:00'::timestamp at time zone 'Asia/Jerusalem','${day} 19:00'::timestamp at time zone 'Asia/Jerusalem') returning to_char(attendance_closes_at at time zone 'Asia/Jerusalem','HH24:MI') as cutoff`)).rows[0];assert.equal(row.cutoff,'23:59');
}
assert.ok((await db.query(`select (open_verified_workshop('${id}')).id`)).rows[0].id);
console.log('PASS repeated visits; duplicate active rejected; gap excluded; roster preserves visits; migration rerunnable/history unchanged; all weekdays/summer/winter 23:59; verified opening.');
} finally {await db.close();}
