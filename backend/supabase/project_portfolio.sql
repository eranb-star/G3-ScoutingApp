begin;
set local lock_timeout='4s';
alter table public.team_projects
 add column work_season integer check(work_season between 2000 and 2100),
 add column continuous_work boolean not null default false,
 add column project_kind text check(project_kind in ('robot','prototype','field','event','training','community','infrastructure','other')),
 add column partner_teams text[] not null default '{}',
 add column season_primary boolean not null default false,
 add column classification_rev int not null default 0,
 add column follows_project uuid references public.team_projects(id) on delete set null,
 add constraint season_fields_valid check(
 (not continuous_work or work_season is null)
 and (not season_primary or (work_season is not null and project_kind is not null and project_kind in ('robot','prototype')))
 and partner_teams <@ array['mechanical','cad','electrical','software','strategy','field','pit','business','publicity']
 and follows_project is distinct from id);
create unique index team_project_primary on public.team_projects(work_season,project_kind) where season_primary and status not in ('completed','archived');
create table public.project_classifications(
 project_id uuid not null references public.team_projects on delete cascade,
 revision int not null, actor uuid, changed_at timestamptz not null default now(), classification jsonb not null, primary key(project_id,revision));
alter table public.project_classifications enable row level security;
revoke all on public.project_classifications from public,anon,authenticated;
grant select on public.project_classifications to authenticated;
create policy classification_read on public.project_classifications for select to authenticated using(exists(select from public.team_projects p where p.id=project_id));

create function public.portfolio_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare v int:=1; pid uuid; yr int; category text;
begin
 if tg_table_name='team_projects' then
  if tg_op='UPDATE' then
   if (new.work_season,new.continuous_work,new.project_kind,new.partner_teams,new.season_primary) is not distinct from (old.work_season,old.continuous_work,old.project_kind,old.partner_teams,old.season_primary) then
    new.classification_rev:=old.classification_rev;return new;
   end if;
   v:=old.classification_rev+1;
   if auth.uid() is not null and not coalesce(public.has_permission('manage_team_projects',old.subteam) or public.is_admin(),false) then raise exception 'Project manager required';end if;
   if (new.work_season is distinct from 2027 or coalesce(new.project_kind,'') not in ('robot','prototype')) and
    (exists(select from public.kickoff_jobs_2027 j join public.project_tasks t on t.id=j.task_id where t.project_id=old.id) or
     exists(select from public.project_engineering_records e join public.project_engineering_revisions r on r.record_id=e.id and r.revision=e.current_revision where e.project_id=old.id and r.content ? 'season2027')) then raise exception 'Linked to 2027';end if;
  elsif new.work_season is null and not new.continuous_work and new.project_kind is null and not new.season_primary and cardinality(new.partner_teams)=0 then
   new.classification_rev:=0;return new;
  end if;
  if (new.season_primary or (tg_op='UPDATE' and old.season_primary)) and auth.uid() is not null and not coalesce(public.is_admin(),false) then raise exception 'Administrator required';end if;
  new.classification_rev:=v;
  return new;
 elsif tg_table_name='kickoff_jobs_2027' then
  select project_id into pid from public.project_tasks where id=new.task_id;
 else
  if not (new.content ? 'season2027') then return new;end if;
  select project_id into pid from public.project_engineering_records where id=new.record_id;
 end if;
 select work_season,project_kind into yr,category from public.team_projects where id=pid for share;
 if yr is distinct from 2027 or coalesce(category,'') not in ('robot','prototype') then raise exception 'Choose a 2027 robot or prototype project';end if;
 return new;
end $$;
create function public.portfolio_history() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.classification_rev>0 and (tg_op='INSERT' or new.classification_rev<>old.classification_rev) then
 insert into public.project_classifications(project_id,revision,actor,classification) values(new.id,new.classification_rev,auth.uid(),jsonb_build_object('year',new.work_season,'continuous',new.continuous_work,'kind',new.project_kind,'teams',new.partner_teams,'primary',new.season_primary));
 end if;return new;
end $$;
revoke all on function public.portfolio_guard(),public.portfolio_history() from public,anon,authenticated;
create trigger portfolio_guard before insert or update on public.team_projects for each row execute function public.portfolio_guard();
create trigger portfolio_history after insert or update on public.team_projects for each row execute function public.portfolio_history();
create trigger portfolio_2027 before insert on public.kickoff_jobs_2027 for each row execute function public.portfolio_guard();
create trigger portfolio_target before insert on public.project_engineering_revisions for each row execute function public.portfolio_guard();
create function public.classify_projects(changes jsonb) returns void language plpgsql security invoker set search_path='' as $$
declare item jsonb;
begin
 if jsonb_typeof(changes)<>'array' or jsonb_array_length(changes)>500 then raise exception 'Invalid selection';end if;
 for item in select value from jsonb_array_elements(changes) order by (value->>'season_primary')::boolean,value->>'id' loop
 update public.team_projects set work_season=(item->>'work_season')::int,continuous_work=(item->>'continuous_work')::boolean,project_kind=item->>'project_kind',
 partner_teams=array(select jsonb_array_elements_text(item->'partner_teams')),season_primary=(item->>'season_primary')::boolean
 where id=(item->>'id')::uuid and classification_rev=(item->>'classification_rev')::int;
 if not found then raise exception 'Stale classification or permission denied';end if;
 end loop;
end $$;
revoke all on function public.classify_projects(jsonb) from public,anon;
grant execute on function public.classify_projects(jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
