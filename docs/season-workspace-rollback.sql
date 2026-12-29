begin;
do $$
declare a uuid:=(select id from public.team_members where active and role='admin' limit 1); m uuid:=(select id from public.team_members where active and role='member' limit 1); p uuid:=gen_random_uuid(); t uuid:=gen_random_uuid(); t2 uuid:=gen_random_uuid(); u timestamptz;
begin
if a is null or m is null then raise exception 'No QA users';end if;
perform set_config('request.jwt.claim.sub',a::text,true);
insert into public.team_projects(id,name,subteam,created_by,work_season,project_kind) values(p,'Season QA rollback','Software',a,2027,'robot');
insert into public.project_tasks(id,project_id,title,created_by,due_at) values(t,p,'QA schedule',a,now()+interval '3 days') returning updated_at into u;
insert into public.project_tasks(id,project_id,title,created_by,assignee_id) values(t2,p,'QA downstream',a,a);
insert into public.project_task_dependencies(task_id,prerequisite_id,created_by) values(t2,t,a);
set local role authenticated;
insert into public.season_duties(yr,member_id,duty) values (2027,m,'manager');
perform set_config('request.jwt.claim.sub',m::text,true);
for i in 1..2 loop
insert into public.season_changes(yr,project_id,kind,target,revision,payload) values(2027,p,'estimate',t,i,jsonb_build_object('source',u,'days',i,'start','2027-01-09'));
end loop;
if not exists(select from public.season_current where target=t and revision=2 and payload->>'baseline' is not null) then raise exception 'missing baseline';end if;
begin
insert into public.season_changes(yr,project_id,kind,target,revision,payload) values(2027,p,'estimate',t,1,jsonb_build_object('source',u,'days',2,'start','2027-01-09'));
raise exception 'stale accepted';
exception when raise_exception then if sqlerrm<>'Stale plan' then raise;end if;end;
begin
insert into public.season_changes(yr,project_id,kind,target,revision,payload) values(2027,p,'layout',p,1,'{}');
raise exception 'wrong scope';
exception when insufficient_privilege then null;end;
perform set_config('request.jwt.claim.sub',a::text,true);
if (select count(*) from public.team_actions where source_id=t2 and source_table='season_forecast' and target_value=a::text)<>1 then raise exception 'inbox failure';end if;
delete from public.season_duties where member_id=m and yr=2027;
perform set_config('request.jwt.claim.sub',m::text,true);
begin
insert into public.season_changes(yr,project_id,kind,target,revision,payload) values(2027,p,'estimate',t,3,jsonb_build_object('source',u,'days',2,'start','2027-01-09'));
raise exception 'revoked accepted';
exception when insufficient_privilege then null;end;
end $$;
select 'checks passed' result;
rollback;
