begin;
set local lock_timeout='4s';
create table if not exists public.kickoff_group_changes(
 seq bigint generated always as identity primary key,
 scope uuid not null, item uuid not null, actor uuid not null,
 changed_at timestamptz not null default clock_timestamp(),
 previous uuid[] not null, current_members uuid[] not null,
 previous_due text, current_due text, transfer uuid
);
create index if not exists kickoff_group_history on public.kickoff_group_changes(scope,item,seq desc);
alter table public.kickoff_group_changes enable row level security;
revoke all on public.kickoff_group_changes from public,anon,authenticated;
grant select on public.kickoff_group_changes to authenticated;
drop policy if exists kickoff_history_read on public.kickoff_group_changes;
create policy kickoff_history_read on public.kickoff_group_changes for select to authenticated using (
 public.current_team_role() in ('admin','mentor','team_leader') and
 (scope<>'00000000-0000-0000-0000-000000002027' or exists(select from public.kickoff_jobs_2027 j where j.item=kickoff_group_changes.item))
);

-- A single transaction locks and checks both groups before committing a transfer.
create or replace function public.edit_kickoff_group(p_scope uuid,p_changes jsonb,p_move uuid default null)
returns void language plpgsql security definer set search_path='' as $$
declare
 live boolean:=p_scope='00000000-0000-0000-0000-000000002027'::uuid;
 c jsonb; k uuid; n int:=0; ver bigint;
 r public.rebuilt_drill; t public.project_tasks;
 old_ids uuid[]; new_ids uuid[]; expected uuid[]; old_due text; new_due text;
 when_due timestamptz; body_text text; changed boolean:=false;
begin
 if auth.uid() is null or coalesce(public.current_team_role(),'') not in ('admin','mentor','team_leader')
 or p_scope is null or jsonb_typeof(p_changes) is distinct from 'array'
 or jsonb_array_length(p_changes)<>(case when p_move is null then 1 else 2 end) then raise exception 'Invalid request'; end if;
 if live then
  perform pg_advisory_xact_lock(67402027);
 else
  perform pg_advisory_xact_lock(67402026);
  if p_scope<>coalesce((select token from public.rebuilt_drill where kind='reset' order by seq desc limit 1),'00000000-0000-0000-0000-000000002026'::uuid) then raise exception 'STALE'; end if;
 end if;
 for c in select value from jsonb_array_elements(p_changes) loop
  n:=n+1; k:=(c->>'id')::uuid;
  select coalesce(max(seq),0) into ver from public.kickoff_group_changes where scope=p_scope and item=k;
  if ver is distinct from (c->>'version')::bigint then raise exception 'STALE'; end if;
  if live then
   select a.* into t from public.kickoff_jobs_2027 j join public.project_tasks a on a.id=j.task_id
   join public.team_projects b on b.id=a.project_id
   where j.item=k and a.id=(c->>'task')::uuid and not coalesce(a.archived,false)
   and b.status not in ('archived','completed') and public.has_permission('assign_team_work',b.subteam)
   and exists(select from public.kickoff_log_2027 l where l.item=k and l.topic='group')
   for update of a;
   if not found then raise exception 'Access or assignment unavailable'; end if;
   old_ids:=array_prepend(t.assignee_id,array(select member_id from public.project_task_collaborators where task_id=t.id and member_id<>t.assignee_id order by member_id));
   old_due:=to_char(t.due_at at time zone 'Asia/Jerusalem','YYYY-MM-DD HH24:MI');
   if t.due_at is distinct from (c->>'instant')::timestamptz then raise exception 'STALE';end if;
  else
   select * into r from public.rebuilt_drill a where a.token=k and a.run_id=p_scope and a.kind='task' and a.body like '🔍 %'
   and not exists(select from public.rebuilt_drill b where b.kind='task' and b.parent=a.token) for update;
   if not found then raise exception 'STALE';end if;
   old_ids:=r.assignees;
   old_due:=r.deadline::text||coalesce(' '||substring(r.body from '🕒 [0-9-]+ ([0-9]{2}:[0-9]{2}) [(]Israel[)]$'),'');
  end if;
  expected:=array(select jsonb_array_elements_text(c->'before')::uuid);
  new_ids:=array(select jsonb_array_elements_text(c->'members')::uuid);
  if old_ids[1] is distinct from expected[1] or not (old_ids @> expected and old_ids <@ expected)
   or old_due is distinct from (c->>'due') then raise exception 'STALE'; end if;
  if cardinality(new_ids) not between 1 and 50 or cardinality(new_ids)<>(select count(distinct id) from unnest(new_ids) id)
   or exists(select unnest(new_ids) except select id from public.scoped_assignee_directory()) then raise exception 'Invalid roster';end if;
  if p_move is not null then
   if n=1 then
    if not (p_move=any(old_ids)) or p_move=any(new_ids) or not (new_ids @> array_remove(old_ids,p_move)) or (old_ids[1]<>p_move and old_ids[1]<>new_ids[1]) or not (new_ids[2:] <@ old_ids) then raise exception 'Invalid source';end if;
   elsif p_move=any(old_ids) or new_ids[1]<>old_ids[1] or not(new_ids @> array_append(old_ids,p_move) and new_ids <@ array_append(old_ids,p_move)) then raise exception 'Invalid destination';end if;
  end if;
  new_due:=coalesce(c->>'nextDue',old_due);
  if new_due is distinct from old_due then
   if p_move is not null or new_due !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}$' then raise exception 'Invalid deadline';end if;
   when_due:=new_due::timestamp at time zone 'Asia/Jerusalem';
   if to_char(when_due at time zone 'Asia/Jerusalem','YYYY-MM-DD HH24:MI')<>new_due then raise exception 'Invalid local time';end if;
  end if;
  if old_due is not distinct from new_due and old_ids[1]=new_ids[1] and old_ids @> new_ids and old_ids <@ new_ids then continue;end if;
  changed:=true;
  if live then
   update public.project_tasks set assignee_id=new_ids[1],due_at=case when old_due is distinct from new_due then when_due else t.due_at end,updated_at=clock_timestamp() where id=t.id;
   perform public.set_task_collaborators(t.id,new_ids[2:]);
  else
   body_text:=r.body;
   if new_due<>old_due then body_text:=regexp_replace(r.body,E'\n🕒 [0-9-]+ [0-9]{2}:[0-9]{2} [(]Israel[)]$','')||chr(10)||'🕒 '||new_due||' (Israel)';end if;
   update public.rebuilt_drill set assignees=new_ids,deadline=left(new_due,10)::date,body=body_text where token=k;
  end if;
  insert into public.kickoff_group_changes(scope,item,actor,previous,current_members,previous_due,current_due,transfer)
   values(p_scope,k,auth.uid(),old_ids,new_ids,old_due,new_due,p_move);
 end loop;
 if not changed then raise exception 'No changes';end if;
end $$;
revoke all on function public.edit_kickoff_group(uuid,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.edit_kickoff_group(uuid,jsonb,uuid) to authenticated;
notify pgrst,'reload schema';
commit;
