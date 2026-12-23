begin;
set local lock_timeout='4s';
create table if not exists public.kickoff_log_2027(
 seq bigint generated always as identity primary key,
 request_id uuid unique not null,
 topic text not null check(topic in ('game','priority','scenario','concept','route','prototype','answer','trial','group')),
 item uuid not null, revision int not null check(revision between 1 and 99999),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=240000),
 actor uuid not null default auth.uid() references public.team_members(id),
 created_at timestamptz not null default now(),
 unique(topic,item,revision),
 check(topic='game' or octet_length(payload::text)<=12000),
 check(topic<>'game' or (item='00000000-0000-0000-0000-000000002027' and now()>=timestamptz '2027-01-09 17:00+00'))
);
alter table public.kickoff_log_2027 enable row level security;
revoke all on public.kickoff_log_2027 from public,anon,authenticated;
grant select,insert(request_id,topic,item,revision,payload) on public.kickoff_log_2027 to authenticated;
drop policy if exists kl_read on public.kickoff_log_2027;
create policy kl_read on public.kickoff_log_2027 for select to authenticated using (public.current_team_role() is not null);
drop policy if exists kl_write on public.kickoff_log_2027;
create policy kl_write on public.kickoff_log_2027 for insert to authenticated with check(
 actor=auth.uid() and public.current_team_role() is not null and (
 (topic='game' and public.current_team_role()='admin' and exists(select from public.g3_season_control where released and planning_year=2027))
 or (topic<>'game' and public.current_team_role() in ('admin','mentor','team_leader'))
 or (topic in ('scenario','concept','route') and revision=1 and item=request_id)
 ));
create or replace function public.kickoff_revision_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.revision>1 and not exists(select from public.kickoff_log_2027 where topic=new.topic and item=new.item and revision=new.revision-1) then raise exception 'Missing prior version'; end if;
 return new;
end $$;
revoke all on function public.kickoff_revision_guard() from public,anon;
drop trigger if exists kl_guard on public.kickoff_log_2027;
create trigger kl_guard before insert on public.kickoff_log_2027 for each row execute function public.kickoff_revision_guard();
create table if not exists public.kickoff_jobs_2027(
 item uuid primary key, task_id uuid unique not null references public.project_tasks(id) on delete cascade,
 actor uuid not null default auth.uid() references public.team_members(id)
);
alter table public.kickoff_jobs_2027 enable row level security;
revoke all on public.kickoff_jobs_2027 from public,anon,authenticated;
grant select,insert(item,task_id) on public.kickoff_jobs_2027 to authenticated;
drop policy if exists kj_read on public.kickoff_jobs_2027;
create policy kj_read on public.kickoff_jobs_2027 for select to authenticated using (public.current_team_role() is not null and exists(select from public.project_tasks t where t.id=task_id));
drop policy if exists kj_insert on public.kickoff_jobs_2027;
create policy kj_insert on public.kickoff_jobs_2027 for insert to authenticated with check(public.current_team_role() in ('admin','mentor','team_leader') and actor=auth.uid() and exists(select from public.project_tasks t where t.id=task_id and t.created_by=auth.uid()) and exists(select from public.kickoff_log_2027 l where l.item=kickoff_jobs_2027.item and l.topic in ('prototype','group')));
create or replace function public.kickoff_assign_2027(p_item uuid,p_project uuid,p_owner uuid,p_members uuid[],p_due date,p_revision int)
returns uuid language plpgsql security invoker set search_path='' as $$
declare job uuid; doc jsonb;
begin
 if coalesce(public.current_team_role(),'') not in ('admin','mentor','team_leader') or p_due is null or p_owner is null or p_project is null then raise exception 'Missing assignment or permission';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_item::text,0));
 select task_id into job from public.kickoff_jobs_2027 where item=p_item;
 if job is not null then raise exception 'Already assigned' using errcode='23505';end if;
 select payload into doc from public.kickoff_log_2027 where item=p_item and topic in ('prototype','group') and revision=p_revision and not exists(select from public.kickoff_log_2027 where item=p_item and topic in ('prototype','group') and revision>p_revision);
 if doc is null or nullif(trim(doc->>'title'),'') is null or nullif(trim(doc->>'criteria'),'') is null then raise exception 'Refresh draft';end if;
 job:=public.create_described_project_task(p_project,left(doc->>'title',100),p_owner,(p_due+time '18:00') at time zone 'Asia/Jerusalem',p_members,concat_ws(chr(10),'BIOCORE 2027',doc->>'goal',doc->>'criteria'));
 insert into public.kickoff_jobs_2027(item,task_id) values(p_item,job);
 return job;
end $$;
revoke all on function public.kickoff_assign_2027(uuid,uuid,uuid,uuid[],date,int) from public,anon;
grant execute on function public.kickoff_assign_2027(uuid,uuid,uuid,uuid[],date,int) to authenticated;
commit;
