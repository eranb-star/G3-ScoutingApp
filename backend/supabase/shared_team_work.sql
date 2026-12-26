begin;
set local lock_timeout='5s';

-- Optional routing. No historical task is rewritten.
create table public.task_routing(
 task_id uuid primary key references public.project_tasks on delete cascade,
 lead_team text, partners text[] not null default '{}',
 hours numeric(6,2) check(hours>0 and hours<=1000),
 manual boolean not null default false,
 explicit_team boolean not null default false,
 revision int not null default 1,
 request_key uuid, actor uuid, request_body jsonb,
 unique(actor,request_key)
);
alter table public.task_routing enable row level security;
revoke all on public.task_routing from public,anon,authenticated;
grant select(task_id,lead_team,partners,hours,manual,explicit_team,revision) on public.task_routing to authenticated;
create policy visible_routing on public.task_routing for select to authenticated using(exists(select from public.project_tasks t where t.id=task_id));
create function public.routing_teams(p public.team_projects) returns text[] language sql immutable set search_path='' as $$
 select array(select distinct x from unnest(array_prepend(public.normalize_team(p.subteam),p.partner_teams)) x where x<>'')
$$;
create function public.routing_members(m public.team_members) returns text[] language sql immutable set search_path='' as $$
 select array(select distinct public.normalize_team(x) from unnest(array_prepend(m.subteam,m.subteams)) x where coalesce(trim(x),'')<>'')
$$;
create function public.routing_directory() returns table(id uuid,teams text[]) language sql stable security definer set search_path='' as $$
 select m.id,public.routing_members(m) from public.scoped_assignee_directory() a join public.team_members m on m.id=a.id
$$;
revoke all on function public.routing_members(public.team_members), public.routing_teams(public.team_projects),public.routing_directory() from public,anon,authenticated;
grant execute on function public.routing_directory() to authenticated;

create function public.route_new_work() returns trigger language plpgsql security definer set search_path='' as $$
declare choices text[]; allowed text[];
begin
 select public.routing_teams(p) into allowed from public.team_projects p where p.id=new.project_id for share;
 if cardinality(allowed)=1 then choices:=allowed;
 else
 select array(select x from public.team_members m cross join lateral unnest(public.routing_members(m)) x where m.id=new.assignee_id and m.active and x=any(allowed)) into choices;
 end if;
 if tg_op='INSERT' then
 insert into public.task_routing(task_id,lead_team) values(new.id,case when cardinality(choices)=1 then choices[1] end);
 elsif new.assignee_id is distinct from old.assignee_id then
 update public.task_routing set lead_team=case when explicit_team then lead_team when cardinality(choices)=1 then choices[1] end,revision=revision+1 where task_id=new.id;
 end if;
 return new;
end $$;
create trigger route_new_work after insert or update of assignee_id on public.project_tasks for each row execute function public.route_new_work();

create function public.guard_project_teams() returns trigger language plpgsql security definer set search_path='' as $$
declare removed text[];
begin
 removed:=array(select unnest(public.routing_teams(old)) except select unnest(public.routing_teams(new)));
 if cardinality(removed)>0 and exists(select from public.project_tasks t left join public.task_routing r on r.task_id=t.id where t.project_id=old.id and not t.archived and t.status<>'done' and (r.lead_team is null or r.lead_team=any(removed) or r.partners&&removed)) then raise exception 'Reassign open work before removing a team';end if;
 return new;
end $$;
create trigger guard_project_teams before update of subteam,partner_teams on public.team_projects for each row execute function public.guard_project_teams();
revoke all on function public.route_new_work(),public.guard_project_teams() from public,anon,authenticated;
create function public.save_team_work(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare
 who uuid:=auth.uid(); k uuid:=(payload->>'key')::uuid; tid uuid:=(payload->>'task')::uuid;
 team text:=payload->>'team'; owner_key uuid:=(payload->>'owner')::uuid;
 due_time timestamptz:=(payload->>'due')::timestamptz; effort numeric:=(payload->>'hours')::numeric;
 partners_in text[]:=array(select distinct jsonb_array_elements_text(payload->'partners'));
 members uuid[]:=array(select distinct jsonb_array_elements_text(payload->'members')::uuid);
 body text:=payload->>'description'; title_in text:=trim(payload->>'title');
 p public.team_projects; t public.project_tasks; r public.task_routing;
 boss boolean; delegated boolean; role_name text; creating boolean:=tid is null; prev uuid[];
begin
 select role into role_name from public.team_members where id=who and active;
 if role_name is null or k is null then raise exception 'Inactive or missing request';end if;
 perform pg_advisory_xact_lock(hashtextextended(who::text||k::text,0));
 select * into p from public.team_projects where id=(payload->>'project')::uuid and status not in ('completed','archived') for share;
 if not found or (role_name='limited_mentor' and not public.current_member_has_team(p.subteam)) then raise exception 'Project unavailable';end if;
 boss:=coalesce(public.has_permission('assign_team_work',p.subteam),false);
 delegated:=coalesce(role_name='team_leader' and public.has_permission('assign_team_work',team) and public.current_member_leads_team(team),false);
 if not (boss or delegated) then raise exception 'No team permission';end if;
 if team is null or team='' or not (team=any(public.routing_teams(p))) or team=any(partners_in) or not (partners_in <@ public.routing_teams(p)) or array_position(partners_in,null) is not null then raise exception 'Choose project teams';end if;
 select * into r from public.task_routing where actor=who and request_key=k;
 if found then
  if r.request_body is distinct from payload then raise exception 'Request changed';end if;
  return r.task_id;
 end if;
 if not creating then
  select * into t from public.project_tasks where id=tid and project_id=p.id and not archived and status<>'done' for update;
  if not found then raise exception 'Task unavailable';end if;
  select * into r from public.task_routing where task_id=tid for update;
  if not boss and (r.lead_team is distinct from team or not coalesce(r.manual,false)) then raise exception 'Only your own team work';end if;
  if t.updated_at is distinct from (payload->>'updated')::timestamptz or coalesce(r.revision,0) is distinct from (payload->>'revision')::int then raise exception 'Stale task';end if;
  prev:=array(select member_id from public.project_task_collaborators where task_id=tid order by member_id);
  if prev is distinct from array(select v::uuid from jsonb_array_elements_text(payload->'previous') v order by v::uuid) then raise exception 'Stale contributors';end if;
  if payload->>'mode'='route' then
   if not boss then raise exception 'Project manager only';end if;
   insert into public.task_routing(task_id,lead_team,partners,hours,explicit_team) values(tid,team,partners_in,effort,true)
   on conflict(task_id) do update set lead_team=excluded.lead_team,partners=excluded.partners,hours=excluded.hours,explicit_team=true,revision=public.task_routing.revision+1;
   return tid;
  end if;
  if not coalesce(r.manual,false) or exists(select from public.kickoff_jobs_2027 where task_id=tid)
   or public.robot_build_package_for_task(tid) is not null
   or exists(select from public.robot_build_jobs where tid in (task_id,release_task_id))
   or exists(select from public.robot_build_lots where task_id=tid)
   or exists(select from public.project_review_gates where task_id=tid and enabled)
   then raise exception 'Use source workflow';end if;
  if not boss and exists(select from unnest(prev) v where v<>owner_key and not v=any(members) and not exists(select from public.team_members m where m.id=v and team=any(public.routing_members(m)))) then raise exception 'Cannot remove another team member';end if;
 end if;
 if not exists(select from public.scoped_assignee_directory() a join public.team_members m on m.id=a.id where m.id=owner_key and m.active and (boss or team=any(public.routing_members(m)))) then raise exception 'Choose an eligible owner';end if;
 members:=array_remove(members,owner_key);
 if exists(select from unnest(members) v where not exists(select from public.scoped_assignee_directory() a join public.team_members m on m.id=a.id where m.id=v and m.active and (boss or team=any(public.routing_members(m)) or v=any(coalesce(prev,'{}'::uuid[]))))) then raise exception 'Ineligible contributor';end if;
 if coalesce(title_in,'')='' or length(body)>10000 then raise exception 'Invalid task';end if;
 if creating then
  if boss then
   tid:=public.create_described_project_task(p.id,title_in,owner_key,due_time,members,body);
  else
   insert into public.project_tasks(project_id,title,description,assignee_id,due_at,created_by,status) values(p.id,title_in,body,owner_key,due_time,who,'todo') returning id into tid;
   insert into public.project_task_collaborators(task_id,member_id) select tid,v from unnest(members) v;
  end if;
  update public.task_routing set manual=true,actor=who,request_key=k,request_body=payload where task_id=tid;
  if not found then raise exception 'Missing task routing';end if;
 else
  update public.project_tasks set assignee_id=owner_key,due_at=due_time,title=title_in,description=body,updated_at=clock_timestamp() where id=tid;
  delete from public.project_task_collaborators where task_id=tid and not member_id=any(members);
  insert into public.project_task_collaborators(task_id,member_id) select tid,v from unnest(members) v on conflict(task_id,member_id) do nothing;
 end if;
 update public.task_routing set explicit_team=true,lead_team=team,partners=partners_in,hours=effort,revision=revision+1 where task_id=tid;
 return tid;
end $$;
revoke all on function public.save_team_work(jsonb) from public,anon,authenticated;
grant execute on function public.save_team_work(jsonb) to authenticated;
notify pgrst,'reload schema';
alter table public.task_routing add column requested_team text;
grant select(requested_team) on public.task_routing to authenticated;

create function public.request_work_transfer(work_id uuid, destination text, expected int)
returns void language plpgsql security definer set search_path='' as $$
declare t public.project_tasks; p public.team_projects; r public.task_routing; who uuid:=auth.uid();
begin
 select * into t from public.project_tasks where id=work_id and not archived and status<>'done' for update;
 if not found or not exists(select from public.team_members where id=who and active) then raise exception 'Unavailable';end if;
 select * into p from public.team_projects where id=t.project_id and status not in ('completed','archived') for share;
 if not found or p.owner_id is null or (public.current_team_role()='limited_mentor' and not public.current_member_has_team(p.subteam)) then raise exception 'No manager';end if;
 select * into r from public.task_routing where task_id=t.id for update;
 if not found or expected is distinct from r.revision then raise exception 'Stale task';end if;
 if destination is null then
  if not coalesce(public.has_permission('assign_team_work',p.subteam),false) then raise exception 'Only manager';end if;
 elsif not (destination=any(public.routing_teams(p))) or destination=r.lead_team or r.requested_team is not null or not coalesce(
 t.assignee_id=who or exists(select from public.project_task_collaborators where task_id=t.id and member_id=who) or (public.current_team_role()='team_leader' and public.has_permission('assign_team_work',r.lead_team)),false)
 then raise exception 'Not authorized';end if;
 update public.task_routing set requested_team=destination,revision=revision+1 where task_id=t.id;
 perform public.sync_team_action('task_transfer',t.id,t.title,'Team transfer · '||coalesce(destination,''),'other','member',p.owner_id::text,t.due_at,'normal','/projects?project='||p.id||'&task='||t.id,who,destination is null);
end $$;
revoke all on function public.request_work_transfer(uuid,text,int) from public,anon;
grant execute on function public.request_work_transfer(uuid,text,int) to authenticated;

create function public.route_notice() returns trigger language plpgsql security definer set search_path='' as $$
declare job public.project_tasks; target uuid; cancelled boolean;
begin
 if tg_table_name='task_routing' then
  if old.requested_team is not null and old.lead_team is distinct from new.lead_team then
   new.requested_team:=null;
   update public.team_actions set cancelled=true where source_table='task_transfer' and source_id=new.task_id;
  end if;
  return new;
 end if;
 if tg_op='DELETE' then
  update public.team_actions set cancelled=true where source_table in ('task_transfer','team_block','team_unblocked') and source_id=old.id;
  return old;
 end if;
 if new.archived or new.status='done' then
  update public.team_actions set cancelled=true where source_table in ('task_transfer','team_block','team_unblocked') and source_id=new.id;
  update public.task_routing set requested_team=null,revision=revision+1 where task_id=new.id and requested_team is not null;
 end if;
 if (new.status='blocked' or old.status='blocked') and (new.status,new.archived) is distinct from (old.status,old.archived) then
  select owner_id into target from public.team_projects where id=new.project_id and status not in ('completed','archived');
  if target is not null then
   perform public.sync_team_action('team_block',new.id,new.title,'Blocked · חסום','other','member',target::text,new.due_at,'high','/projects?project='||new.project_id||'&task='||new.id,new.created_by,new.status<>'blocked' or new.archived);
  end if;
 end if;
 if new.status is distinct from old.status and (old.status='done' or new.status='done') then
  for job in select t.* from public.project_task_dependencies d join public.project_tasks t on t.id=d.task_id join public.team_projects p on p.id=t.project_id where d.prerequisite_id=new.id and t.status<>'done' and not t.archived and t.assignee_id is not null and p.status not in ('completed','archived') loop
   cancelled:=new.archived or exists(select from public.project_task_dependencies d join public.project_tasks u on u.id=d.prerequisite_id where d.task_id=job.id and (u.status<>'done' or u.archived));
   if not cancelled or exists(select from public.team_actions where source_table='team_unblocked' and source_id=job.id) then
    perform public.sync_team_action('team_unblocked',job.id,job.title,'Prerequisite update · בדקו את התלויות','other','member',job.assignee_id::text,job.due_at,'normal','/projects?project='||job.project_id||'&task='||job.id,job.created_by,cancelled);
   end if;
  end loop;
 end if;
 if new.assignee_id is distinct from old.assignee_id then
  update public.team_actions set cancelled=true where source_table='team_unblocked' and source_id=new.id;
 end if;
 return new;
end $$;
revoke all on function public.route_notice() from public,anon,authenticated;
create trigger routing_transfer_close before update of lead_team on public.task_routing for each row execute function public.route_notice();
create trigger routing_notice after update of status,archived,assignee_id or delete on public.project_tasks for each row execute function public.route_notice();
notify pgrst,'reload schema';
commit;
