begin;
-- Keep every visit and its existing ID. Only simultaneous open visits are prohibited.
create unique index if not exists attendance_one_open_visit on public.attendance_records(member_id) where checked_out_at is null;
alter table public.attendance_records drop constraint if exists attendance_records_meeting_id_member_id_key;
create or replace function public.default_workshop_cutoff() returns trigger language plpgsql set search_path=public as $$
begin
 if new.meeting_type='workshop' and new.status in ('scheduled','open') then
  new.attendance_closes_at:=greatest(new.attendance_closes_at,new.ends_at,((new.starts_at at time zone 'Asia/Jerusalem')::date+time '23:59') at time zone 'Asia/Jerusalem');
 else
  new.attendance_closes_at:=coalesce(new.attendance_closes_at,new.ends_at);
 end if;
 if new.attendance_closes_at<new.ends_at then raise exception 'Attendance cutoff must not precede the scheduled end';end if;
 return new;
end$$;
drop trigger if exists workshop_default_cutoff on public.team_meetings;
create trigger workshop_default_cutoff before insert or update of attendance_closes_at,ends_at,starts_at,meeting_type on public.team_meetings for each row execute function public.default_workshop_cutoff();
-- Do not reopen closed meetings or rewrite historical attendance/absence requests.
update public.team_meetings set attendance_closes_at=greatest(ends_at,((starts_at at time zone 'Asia/Jerusalem')::date+time '23:59') at time zone 'Asia/Jerusalem')
where meeting_type='workshop' and status in ('open','scheduled')
and (starts_at at time zone 'Asia/Jerusalem')::date >= (now() at time zone 'Asia/Jerusalem')::date
and attendance_closes_at<greatest(ends_at,((starts_at at time zone 'Asia/Jerusalem')::date+time '23:59') at time zone 'Asia/Jerusalem');
create or replace function public.open_verified_workshop(p_member_id uuid) returns public.team_meetings
language plpgsql security definer set search_path=public as $$
declare m public.team_meetings;
begin
 if coalesce(auth.role(),'')<>'service_role' then raise exception 'Verified attendance service required'; end if;
 if not exists(select 1 from public.team_members where id=p_member_id and active and not must_change_password) then raise exception 'Active member required'; end if;
 perform pg_advisory_xact_lock(hashtext('g3-workshop-opening'));
 select * into m from public.team_meetings where status='open' and starts_at<=now()+interval '1 hour' and attendance_closes_at>now() order by starts_at limit 1;
 if found then return m; end if;
 select * into m from public.team_meetings where status='scheduled' and meeting_type='workshop' and starts_at<=now()+interval '1 hour' and attendance_closes_at>now() order by starts_at limit 1 for update;
 if found then
   update public.team_meetings set status='open',opened_by=p_member_id where id=m.id returning * into m;
 else
   insert into public.team_meetings(meeting_date,title,starts_at,ends_at,status,meeting_type,is_ad_hoc,created_by,opened_by)
   values((now() at time zone 'Asia/Jerusalem')::date,'Member-opened workshop',now(),greatest(now()+interval '1 minute',((now() at time zone 'Asia/Jerusalem')::date+time '23:59') at time zone 'Asia/Jerusalem'),'open','workshop',true,p_member_id,p_member_id) returning * into m;
 end if;
 return m;
end $$;

create or replace function public.save_meeting_attendance_roster(p_meeting_id uuid,p_present_members uuid[],p_note text) returns integer
language plpgsql security definer set search_path=public as $$
declare m public.team_meetings; target uuid; row_id uuid; old_record record; saved integer:=0;
begin
 if not coalesce(public.has_permission('correct_attendance'),false) and coalesce(public.current_team_role(),'')<>'mentor' then raise exception 'Not authorized to record attendance'; end if;
 if length(trim(coalesce(p_note,'')))<3 then raise exception 'A roster audit note is required'; end if;
 select * into m from public.team_meetings where id=p_meeting_id for update;
 if not found or m.ends_at>now() then raise exception 'Choose a completed meeting'; end if;
 for old_record in select * from public.attendance_records where meeting_id=m.id and check_in_method='admin'
 and not(member_id=any(coalesce(p_present_members,'{}'::uuid[]))) loop
   insert into public.attendance_audit_log(attendance_id,actor_id,action,reason,previous_values)
   values(old_record.id,auth.uid(),'roster_absent',trim(p_note),to_jsonb(old_record));
   delete from public.attendance_records where id=old_record.id;
 end loop;
 foreach target in array coalesce(p_present_members,'{}'::uuid[]) loop
   row_id:=null;
   insert into public.attendance_records(meeting_id,member_id,checked_in_at,checked_out_at,check_in_method,check_out_method,corrected_by,correction_reason)
   select m.id,target,m.starts_at,m.ends_at,'admin','admin',auth.uid(),trim(p_note)
   where not exists(select 1 from public.attendance_records where meeting_id=m.id and member_id=target)
   on conflict do nothing returning id into row_id;
   if row_id is not null then
     insert into public.attendance_audit_log(attendance_id,actor_id,action,reason,new_values)
     values(row_id,auth.uid(),'roster_present',trim(p_note),jsonb_build_object('meeting_id',m.id,'member_id',target));
     saved:=saved+1;
   end if;
 end loop;
 return saved;
end $$;

commit;
