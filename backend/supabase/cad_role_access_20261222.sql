begin;
insert into public.app_permissions(permission_key,permission_group,label,label_he,description,protected,sort_order)
values ('view_team_cad','Engineering','View shared Onshape designs','צפייה בשרטוטי Onshape המשותפים','Read all designs in the shared team connection. Import also requires project access.',false,85)
on conflict(permission_key) do nothing;
insert into public.role_permissions(role,permission_key,allowed)
select r,'view_team_cad',r in ('admin','mentor','team_leader')
from unnest(array['admin','mentor','team_leader','limited_mentor','member']) r
on conflict(role,permission_key) do nothing;

create or replace function public.cad_role_access(p_actor uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select from team_members m where m.id=p_actor and m.active and
 (m.role='admin' or exists(select from role_permissions rp where rp.role=m.role
 and rp.permission_key='view_team_cad' and rp.allowed)));
$$;
revoke all on function public.cad_role_access(uuid) from public,anon,authenticated;
grant execute on function public.cad_role_access(uuid) to service_role;

create or replace function public.cad_connection_access(p_actor uuid,p_connection uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select from cad_connections c join team_members owner on owner.id=c.member_id
 where c.id=p_connection and c.disconnected_at is null and owner.active and owner.role='admin'
 and (c.member_id=p_actor or (c.team_shared and public.cad_role_access(p_actor))));
$$;

create or replace function public.cad_build_manage(p_actor uuid,p_project uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select from team_projects p join team_members m on m.id=p_actor
 where p.id=p_project and p.status not in ('archived','completed') and public.cad_role_access(p_actor)
 and (m.role='admin' or (
 exists(select from role_permissions rp where rp.role=m.role and rp.permission_key='assign_team_work' and rp.allowed)
 and (m.role='mentor' or (m.role in ('team_leader','limited_mentor') and nullif(trim(p.subteam),'') is not null
 and exists(select from unnest(case when m.role='team_leader' then m.leader_subteams
 else array_append(m.subteams,m.subteam) end) t where normalize_team(t)=normalize_team(p.subteam)))))));
$$;
revoke all on function public.cad_connection_access(uuid,uuid),public.cad_build_manage(uuid,uuid) from public,anon,authenticated;
grant execute on function public.cad_connection_access(uuid,uuid),public.cad_build_manage(uuid,uuid) to service_role;
commit;
