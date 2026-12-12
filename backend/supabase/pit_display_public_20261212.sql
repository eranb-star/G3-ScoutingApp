-- Additive public-display metadata only. Existing match selection, reports and attendance are untouched.
begin;
alter table public.competition_command_state add column if not exists pit_data jsonb;
alter table public.competition_command_state add column if not exists pit_settings jsonb;
alter table public.competition_command_state add column if not exists pit_settings_updated_at timestamptz;

create or replace function public.set_pit_display_settings(target_event uuid,target_device text,target_settings jsonb)
returns timestamptz language plpgsql security definer set search_path=public as $$
declare stamp timestamptz;
begin
  if auth.uid() is null or public.current_team_role() is null or not public.can_control_competition(target_event) then raise exception 'Display control access required'; end if;
  if jsonb_typeof(target_settings) is distinct from 'object' or octet_length(target_settings::text)>4096
    or coalesce(target_settings->>'mode','') not in ('team','event','match','carousel')
    or coalesce(target_settings->>'language','') not in ('he','en')
    or coalesce((target_settings->>'seconds')::numeric,0) not between 10 and 60
    or coalesce((target_settings->>'home')::numeric,0)<=0
    or coalesce((target_settings->>'team')::numeric,0)<=0 then raise exception 'Invalid display settings'; end if;
  -- Only the current authenticated lease holder can publish. Never touch active_match_id.
  update public.competition_command_state set pit_settings=target_settings,pit_settings_updated_at=clock_timestamp(),lease_expires_at=now()+interval '2 minutes'
    where event_id=target_event and controller_id=auth.uid() and controller_device_id=target_device and lease_expires_at>now()
    returning pit_settings_updated_at into stamp;
  if stamp is null then raise exception 'Controller lease is not active'; end if;
  return stamp;
end $$;
revoke all on function public.set_pit_display_settings(uuid,text,jsonb) from public,anon;
grant execute on function public.set_pit_display_settings(uuid,text,jsonb) to authenticated;
commit;
