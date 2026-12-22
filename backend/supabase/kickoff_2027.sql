begin;
set local lock_timeout='4s';
insert into public.frc_knowledge_seasons(season,name) values (2027,'BIOCORE') on conflict do nothing;
insert into public.frc_knowledge_watches(season,title,url) values
(2027,'Season materials','https://www.firstinspires.org/resources/library/frc/season-materials'),
(2027,'Playing field','https://www.firstinspires.org/resources/library/frc/playing-field') on conflict do nothing;

-- Existing clients without a year continue writing to their original workspace.
alter table public.season_milestones add column if not exists planning_year integer not null default 2026 check(planning_year between 2026 and 2027);
alter table public.engineering_decisions add column if not exists planning_year integer not null default 2026 check(planning_year between 2026 and 2027);
create table if not exists public.g3_season_control (
 singleton boolean primary key default true check(singleton),
 planning_year int not null default 2027 check(planning_year in (2026,2027)),
 released boolean not null default false check(not released or now() >= timestamptz '2027-01-09 17:00+00')
);
insert into public.g3_season_control(singleton) values(true) on conflict do nothing;
create table if not exists public.kickoff_notes (
 id uuid primary key, planning_year integer not null check(planning_year=2027),
 author uuid not null default auth.uid() references public.team_members(id),
 workstream text not null check(length(workstream) between 1 and 48),
 kind text not null check(kind in ('question','finding','must','want','alternative')),
 body text not null check(length(trim(body)) between 1 and 1800),
 created_at timestamptz not null default now()
);
alter table public.g3_season_control enable row level security;
alter table public.kickoff_notes enable row level security;
revoke all on public.g3_season_control,public.kickoff_notes from public,anon,authenticated;
grant select on public.g3_season_control,public.kickoff_notes to authenticated;
grant update(planning_year,released) on public.g3_season_control to authenticated;
grant insert(id,planning_year,author,workstream,kind,body) on public.kickoff_notes to authenticated;
drop policy if exists season_read on public.g3_season_control;
create policy season_read on public.g3_season_control for select to authenticated using(public.current_team_role() is not null);
drop policy if exists season_admin on public.g3_season_control;
create policy season_admin on public.g3_season_control for update to authenticated using(public.current_team_role()='admin') with check(public.current_team_role()='admin');
drop policy if exists kickoff_read on public.kickoff_notes;
create policy kickoff_read on public.kickoff_notes for select to authenticated using(public.current_team_role() is not null);
drop policy if exists kickoff_write on public.kickoff_notes;
create policy kickoff_write on public.kickoff_notes for insert to authenticated with check(author=auth.uid() and public.current_team_role() is not null);
create or replace function public.guard_planning_year() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
 if tg_op='UPDATE' and old.planning_year<>new.planning_year then raise exception 'Planning year is immutable'; end if;
 if new.planning_year=2027 and current_user='authenticated' and coalesce(public.current_team_role(),'') not in ('admin','mentor','team_leader') then raise exception 'Lead required'; end if;
 if tg_table_name='season_milestones' then
  if new.depends_on is not null and not exists(select from season_milestones where id=new.depends_on and planning_year=new.planning_year) then raise exception 'Dependency outside season'; end if;
 end if;
 return new;
end $$;
drop trigger if exists guard_planning_year on public.season_milestones;
create trigger guard_planning_year before insert or update on public.season_milestones for each row execute function public.guard_planning_year();
drop trigger if exists guard_planning_year on public.engineering_decisions;
create trigger guard_planning_year before insert or update on public.engineering_decisions for each row execute function public.guard_planning_year();
commit;
