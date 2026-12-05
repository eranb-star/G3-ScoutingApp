-- Additive event preparation; no changes to existing events, reports or attendance.
-- Team source: https://www.thebluealliance.com/event/2026isios (2026-12-05)
begin;
insert into events(tba_event_key,name,location,start_date,end_date,active)
values('2026isios','FIRST Israel Off Season 2026','Enerbox, Hadera','2026-12-06','2026-12-08',true)
on conflict(tba_event_key) do nothing;
insert into form_templates(event_id,name,schema_version,schema)
select e.id,t.name,t.schema_version,t.schema from events e cross join lateral
(select name,schema_version,schema from form_templates where event_id='f34e67ec-bac9-433e-a97a-1e295aef8f30' order by created_at desc limit 1)t
where e.tba_event_key='2026isios' and not exists(select 1 from form_templates f where f.event_id=e.id);
insert into teams(event_id,team_number,team_name,tba_team_key)
select e.id,v.n,v.name,'frc'||v.n from events e cross join(values (1574,'MisCar'),
(1690,'Orbit'),
(2096,'RoboActive'),
(2230,'General Angels'),
(2231,'OnyxTronix'),
(2630,'Thunderbolts'),
(2679,'Atlantis'),
(3065,'Jatt High School'),
(3211,'The Y Team'),
(3316,'D-Bug'),
(3388,'Flash in memory of Margarita Gusak'),
(4320,'The Joker'),
(4586,'PRIMO'),
(4590,'GreenBlitz'),
(4661,'Cypher'),
(4744,'Da Vinci'),
(5614,'Team Sycamore'),
(5715,'DRC'),
(5928,'MetalBoost'),
(5951,'Makers Assemble'),
(5990,'TRIGON'),
(6104,'Desert Eagles in memory of Yehonatan Maimon'),
(6740,'G3 - Glue Gun & Glitter'),
(7039,'X O'),
(7845,'8BIT'),
(8175,'Piece of Mind'),
(9304,'legend''s'),
(9739,'Firefly'),
(9740,'CANBus in memory of Roney Tal'),
(10695,'Galileo'),
(10935,'Krono'),
(11070,'RoboRex'),
(11329,'G-Force'),
(11332,'Sunrise'),
(11390,'Habsor'),
(11905,'Pulse'))v(n,name)
where e.tba_event_key='2026isios' and not exists(select 1 from teams t where t.event_id=e.id and t.team_number=v.n);
insert into event_scouts(event_id,display_name,name,is_active)
select distinct e.id,m.display_name,m.display_name,true from events e cross join team_members m
where e.tba_event_key='2026isios' and m.active and m.role in ('member','team_leader')
and coalesce(m.subteam,'') not ilike '%qa%' and m.display_name !~* '(^QA|test|בדיקה)' and m.email !~* '(example\.|qa[+._-]|test[+._-])'
and not exists(select 1 from event_scouts s where s.event_id=e.id and s.display_name=m.display_name);
do $$ begin
if not exists(select 1 from form_templates f join events e on e.id=f.event_id where e.tba_event_key='2026isios' and f.schema->'meta'->>'created_for'='FRC 2026 REBUILT') then raise exception 'Expected season template missing'; end if;
end $$;
commit;
select e.id,e.name,(select count(*) from teams t where t.event_id=e.id) teams,(select count(*) from form_templates t where t.event_id=e.id) templates,(select count(*) from event_scouts s where s.event_id=e.id) scouts,(select count(*) from matches m where m.event_id=e.id) matches from events e where tba_event_key='2026isios';
