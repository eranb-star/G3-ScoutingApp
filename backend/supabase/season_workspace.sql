-- Additive only. Source tasks, milestones, build records and their policies stay untouched.
create table public.season_duties(
 yr integer not null check(yr between 2000 and 2100),
 member_id uuid not null references public.team_members,
 duty text not null check(duty in ('manager','systems')),
 project_id uuid references public.team_projects on delete cascade,
 id uuid primary key default gen_random_uuid(),
 check((duty='manager')=(project_id is null)),
 unique nulls not distinct (yr,member_id,duty,project_id)
);
alter table public.season_duties enable row level security;
revoke all on public.season_duties from public,anon,authenticated;
grant select,insert,delete on public.season_duties to authenticated;
create policy duty_read on public.season_duties for select to authenticated using(public.is_admin() or (member_id=auth.uid() and public.current_team_role() is not null));
create policy duty_admin on public.season_duties for insert to authenticated with check(public.is_admin() and exists(select from public.team_members where id=member_id and active) and (project_id is null or exists(select from public.team_projects where id=project_id and work_season=yr and status not in ('archived','completed'))));
create policy duty_revoke on public.season_duties for delete to authenticated using(public.is_admin());

create table public.season_changes(
 yr integer not null check(yr between 2000 and 2100),
 project_id uuid not null references public.team_projects on delete cascade,
 kind text not null check(kind in ('estimate','layout','structure','closures')),
 target uuid not null,
 revision integer not null check(revision>0),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=250000),
 author uuid not null default auth.uid(),
 saved_at timestamptz not null default now(),
 primary key(yr,project_id,kind,target,revision)
);
alter table public.season_changes enable row level security;
revoke all on public.season_changes from public,anon,authenticated;
grant select,insert(yr,project_id,kind,target,revision,payload) on public.season_changes to authenticated;
create policy change_read on public.season_changes for select to authenticated using(
 public.current_team_role() is not null and exists(select from public.team_projects p where p.id=season_changes.project_id and p.work_season=yr)
 and (kind<>'estimate' or exists(select from public.project_tasks t where t.id=target and t.project_id=season_changes.project_id and not t.archived)));
create policy change_append on public.season_changes for insert to authenticated with check(
 public.current_team_role() is not null and author=auth.uid() and
 exists(select from public.team_projects p where p.id=season_changes.project_id and p.work_season=yr and p.status not in ('archived','completed') and
 (public.is_admin() or (kind='estimate' and public.has_permission('assign_team_work',p.subteam)) or exists(
 select from public.season_duties d where d.yr=season_changes.yr and d.member_id=auth.uid()
 and ((d.duty='manager' and kind in ('estimate','closures')) or (d.duty='systems' and d.project_id=p.id and kind in ('layout','structure'))))))
 and ((kind='estimate' and exists(select from public.project_tasks t where t.id=target and t.project_id=season_changes.project_id and not t.archived and t.status<>'done' and t.updated_at=(payload->>'source')::timestamptz)
 and (payload->>'days')::integer between 1 and 730 and (payload->>'start')::date is not null)
 or (kind<>'estimate' and target=project_id)));
create function public.check_season_revision() returns trigger language plpgsql security invoker set search_path='' as $$
declare prev public.season_changes;
begin
 select * into prev from public.season_changes where yr=new.yr and project_id=new.project_id and kind=new.kind and target=new.target order by revision desc limit 1;
 if new.revision<>coalesce(prev.revision,0)+1 then raise exception 'Stale plan'; end if;
 if new.kind='estimate' then
 new.payload:=new.payload||jsonb_build_object('baseline',case when prev.revision is null then (select due_at from public.project_tasks where id=new.target) else (prev.payload->>'baseline')::timestamptz end);
 end if;
 return new;
end $$;
revoke all on function public.check_season_revision() from public,anon,authenticated;
create trigger check_season_revision before insert on public.season_changes for each row execute function public.check_season_revision();
create view public.season_current with(security_invoker=true) as select distinct on(yr,project_id,kind,target) * from public.season_changes order by yr,project_id,kind,target,revision desc;
revoke all on public.season_current from public,anon;
grant select on public.season_current to authenticated;
-- One inbox entry per affected task. No private titles or background pushes.
create function public.season_forecast_inbox() returns trigger language plpgsql security definer set search_path='' as $$
declare r record;
begin
 if new.kind<>'estimate' then return new;end if;
 for r in
  with recursive affected(id) as (
   select new.target union
   select e.task_id from public.project_task_dependencies e join affected a on a.id=e.prerequisite_id
   join public.project_tasks s on s.id=e.task_id and not s.archived and s.status<>'done'
   join public.team_projects p on p.id=s.project_id and p.work_season=new.yr and p.status not in ('completed','archived')
  )
  select t.id,t.assignee_id from affected a join public.project_tasks t on a.id=t.id
  join public.team_members m on m.id=t.assignee_id and m.active
  where t.assignee_id<>new.author
 loop
  perform public.sync_team_action('season_forecast',r.id,'עדכון תחזית · Schedule update',
   'בדקו את התלויות ומועד היעד · Review dependencies and due date','other','member',r.assignee_id::text,null,'normal',
   '/workspace?year='||new.yr||'&task='||r.id,new.author,false);
 end loop;
 return new;
end $$;
revoke all on function public.season_forecast_inbox() from public,anon,authenticated;
create trigger season_forecast_inbox after insert on public.season_changes for each row execute function public.season_forecast_inbox();
