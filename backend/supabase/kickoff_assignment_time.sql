begin;
set local lock_timeout='4s';
create or replace function public.kickoff_assign_timed_2027(p_item uuid,p_project uuid,p_owner uuid,p_members uuid[],p_due date,p_revision int,p_time time)
returns uuid language plpgsql security invoker set search_path='' as $$
declare job uuid; doc jsonb; due_instant timestamptz;
begin
 if coalesce(public.current_team_role(),'') not in ('admin','mentor','team_leader') or p_due is null or p_owner is null or p_project is null then raise exception 'Missing assignment or permission';end if;
 if p_time is null or p_time>=time '24:00' then raise exception 'Choose an Israel deadline time';end if;
 due_instant:=(p_due+p_time) at time zone 'Asia/Jerusalem';
 if due_instant at time zone 'Asia/Jerusalem' <> p_due+p_time then raise exception 'Nonexistent local time';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_item::text,0));
 select task_id into job from public.kickoff_jobs_2027 where item=p_item;
 if job is not null then raise exception 'Already assigned' using errcode='23505';end if;
 select payload into doc from public.kickoff_log_2027 where item=p_item and topic in ('prototype','group') and revision=p_revision and not exists(select from public.kickoff_log_2027 where item=p_item and topic in ('prototype','group') and revision>p_revision);
 if doc is null or nullif(trim(doc->>'title'),'') is null or nullif(trim(doc->>'criteria'),'') is null then raise exception 'Refresh draft';end if;
 job:=public.create_described_project_task(p_project,left(doc->>'title',100),p_owner,due_instant,p_members,concat_ws(chr(10),'BIOCORE 2027',doc->>'goal',doc->>'criteria'));
 insert into public.kickoff_jobs_2027(item,task_id) values(p_item,job);
 return job;
end $$;
revoke all on function public.kickoff_assign_timed_2027(uuid,uuid,uuid,uuid[],date,int,time) from public,anon;
grant execute on function public.kickoff_assign_timed_2027(uuid,uuid,uuid,uuid[],date,int,time) to authenticated;
notify pgrst, 'reload schema';
commit;
