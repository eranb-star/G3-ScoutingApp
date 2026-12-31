begin;
create table public.g3_phase_plans (
 yr integer primary key check(yr=2027),
 revision integer not null default 1,
 plan jsonb not null check(jsonb_typeof(plan->'rows')='array' and jsonb_typeof(plan->'links')='object' and octet_length(plan::text)<750000),
 updated_at timestamptz not null default now(),
 author uuid not null default auth.uid()
);
alter table public.g3_phase_plans enable row level security;
revoke all on public.g3_phase_plans from public,anon,authenticated;
grant select,insert(plan,yr),update(plan,revision) on public.g3_phase_plans to authenticated;
create policy phase_read on public.g3_phase_plans for select to authenticated using(public.current_team_role()::text in ('admin','mentor','team_leader','member'));
create policy phase_create on public.g3_phase_plans for insert to authenticated with check(public.is_admin() or exists(select from public.season_duties d where d.yr=g3_phase_plans.yr and d.member_id=auth.uid() and d.duty='manager' and public.current_team_role()::text in ('mentor','team_leader','member')));
create policy phase_edit on public.g3_phase_plans for update to authenticated using(public.is_admin() or exists(select from public.season_duties d where d.yr=g3_phase_plans.yr and d.member_id=auth.uid() and d.duty='manager' and public.current_team_role()::text in ('mentor','team_leader','member')));
create function public.check_g3_phase_plan() returns trigger language plpgsql security invoker set search_path='' as $$
declare p jsonb; k text;
begin
 if tg_op='UPDATE' and new.revision<>old.revision+1 then raise exception 'revision'; end if;
 new.updated_at=now(); new.author=auth.uid();
 if not new.plan ?& array['rows','links','off','capacity'] or jsonb_typeof(new.plan->'off')<>'array' then raise exception 'fields';end if;
 if exists(select 1 from jsonb_array_elements(new.plan->'rows') a group by a->>'id' having count(*)>1) then raise exception 'duplicate phase';end if;
 for p in select value from jsonb_array_elements(new.plan->'rows') loop
 if coalesce(p->>'title','')='' or coalesce(p->>'id','')='' or (p->>'len')::int not between 1 and 365 or (p->>'start')::int not between -365 and 730 then raise exception 'phase'; end if;
 if nullif(p->>'project','') is not null and not exists(select from public.team_projects where id=(p->>'project')::uuid and work_season=new.yr) then raise exception 'project';end if;
 for k in select split_part(value,':',1) from jsonb_array_elements_text(p->'deps') loop
 if not exists(select from jsonb_array_elements(new.plan->'rows') x where x->>'id'=k) then raise exception 'missing dependency';end if;
 end loop;
 end loop;
 if exists(with recursive edges(a,b) as (select r->>'id',split_part(d,':',1) from jsonb_array_elements(new.plan->'rows') r cross join lateral jsonb_array_elements_text(r->'deps') d), reach(a,b) as (select * from edges union select r.a,e.b from reach r join edges e on r.b=e.a) select from reach where a=b) then raise exception 'dependency cycle';end if;
 for k,p in select key,value from jsonb_each(new.plan->'links') loop
 if tg_op='UPDATE' and old.plan->'links'->k=p then continue;end if;
 if not exists(select from public.project_tasks t join public.team_projects j on j.id=t.project_id where t.id=k::uuid and j.work_season=new.yr and not t.archived) then raise exception 'task';end if;
 end loop;
 return new;
end $$;
revoke all on function public.check_g3_phase_plan() from public,anon,authenticated;
create trigger check_phase before insert or update on public.g3_phase_plans for each row execute function public.check_g3_phase_plan();
commit;
