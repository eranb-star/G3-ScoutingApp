begin;
set local lock_timeout='4s';
-- One shared practice room. No foreign keys or triggers on operational tables.
create table public.rebuilt_drill (
 seq bigint generated always as identity primary key,
 run_id uuid not null,
 token uuid unique not null,
 kind text not null check(kind in ('reset','note','task','result','decision','status','priority','plan','route','answer')),
 actor uuid not null default auth.uid(),
 body text not null check(length(trim(body)) between 1 and 3500),
 parent uuid references public.rebuilt_drill(token),
 assignees uuid[] not null default '{}',
 deadline date,
 created_at timestamptz default now() not null,
 check(cardinality(assignees)<=50),
 check(kind='task' or (cardinality(assignees)=0 and deadline is null)),
 check(kind<>'task' or (cardinality(assignees)>0 and deadline is not null)),
 check(kind not in ('result','status','answer','priority') or parent is not null)
);
alter table public.rebuilt_drill enable row level security;
revoke all on public.rebuilt_drill from public,anon,authenticated;
grant select,insert(run_id,token,kind,body,parent,assignees,deadline) on public.rebuilt_drill to authenticated;
create policy drill_read on public.rebuilt_drill for select to authenticated using ((select public.current_team_role()) is not null);
create policy drill_write on public.rebuilt_drill for insert to authenticated with check(
 actor=(select auth.uid()) and (select public.current_team_role()) is not null and (
 kind in ('note','route','plan','status','result') or
 (select public.current_team_role())='admin' or
 (kind<>'reset' and (select public.current_team_role()) in ('mentor','team_leader'))));
create unique index drill_single_task on public.rebuilt_drill(run_id,parent) where kind='task' and parent is not null;
create function public.rebuilt_drill_guard() returns trigger language plpgsql security invoker set search_path='' as $$
declare active_run uuid; previous public.rebuilt_drill;
begin
 perform pg_advisory_xact_lock(67402026);
 select token into active_run from public.rebuilt_drill where kind='reset' order by seq desc limit 1;
 if new.run_id<>coalesce(active_run,'00000000-0000-0000-0000-000000002026'::uuid) then raise exception 'Refresh rehearsal';end if;
 if new.parent is not null then
  select * into previous from public.rebuilt_drill where token=new.parent and run_id=new.run_id and kind<>'reset';
  if not found then raise exception 'Wrong rehearsal';end if;
 end if;
 if new.kind in ('status','result') and (previous.kind is distinct from 'task' or
  (public.current_team_role() not in ('admin','mentor','team_leader') and not coalesce(auth.uid()=any(previous.assignees),false))) then raise exception 'Assignee required';end if;
 if new.kind='status' and (new.body not in ('1','2','3') or (new.body='3' and public.current_team_role() not in ('admin','mentor','team_leader'))) then raise exception 'Invalid status';end if;
 if new.kind='task' and exists(select unnest(new.assignees) except select id from public.scoped_assignee_directory()) then raise exception 'Invalid assignment';end if;
 return new;
end $$;
revoke all on function public.rebuilt_drill_guard() from public,anon,authenticated;
create trigger rebuilt_drill_check before insert on public.rebuilt_drill for each row execute function public.rebuilt_drill_guard();
commit;
