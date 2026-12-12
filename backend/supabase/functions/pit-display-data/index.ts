import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import {normalizeMatches,normalizeRankings} from './normalize.ts';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,x-client-info,apikey,content-type'};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store'}});
Deno.serve(async request=>{
 if(request.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(request.method!=='POST')return json({error:'Method not allowed'},405);
 try{
  const url=Deno.env.get('SUPABASE_URL')!,anon=Deno.env.get('SUPABASE_ANON_KEY')!,secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,key=Deno.env.get('TBA_AUTH_KEY');
  const authorization=request.headers.get('Authorization');if(!authorization)return json({error:'Authentication required'},401);
  const caller=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false}});
  const {data:user,error:authError}=await caller.auth.getUser();if(authError||!user.user)return json({error:'Invalid session'},401);
  const admin=createClient(url,secret,{auth:{persistSession:false}});
  const {data:member}=await admin.from('team_members').select('active,must_change_password').eq('id',user.user.id).maybeSingle();
  if(!member?.active||member.must_change_password)return json({error:'Active verified membership required'},403);
  const body=await request.json();if(typeof body.event_id!=='string'||!/^[0-9a-f-]{36}$/i.test(body.event_id))return json({error:'Invalid event'},400);
  const [{data:event},{data:state}]=await Promise.all([admin.from('events').select('id,name,tba_event_key').eq('id',body.event_id).maybeSingle(),admin.from('competition_command_state').select('pit_data,pit_settings,pit_settings_updated_at').eq('event_id',body.event_id).maybeSingle()]);
  if(!event?.tba_event_key)return json({error:'Event has no TBA connection'},404);
  const old=state?.pit_data,settings=state?.pit_settings,settingsRevision=state?.pit_settings_updated_at;
  // Shared one-minute cache avoids a full TBA fetch per screen. Never modify scouting matches/reports.
  if(old?.fetchedAt&&Date.now()-Date.parse(old.fetchedAt)<60000)return json({data:old,settings,settingsRevision,stale:false});
  if(!key)return old?json({data:old,settings,settingsRevision,stale:true}):json({error:'TBA not configured'},503);
  const get=async(path:string)=>{const response=await fetch(`https://www.thebluealliance.com/api/v3/event/${encodeURIComponent(event.tba_event_key)}${path}`,{headers:{'X-TBA-Auth-Key':key,Accept:'application/json'},signal:AbortSignal.timeout(10000)});if(!response.ok)throw new Error(`TBA ${response.status}`);return response.json();};
  const results=await Promise.allSettled([get('/matches'),get('/matches/practice'),get('/teams/simple'),get('/rankings'),get('')]);
  const value=(i:number)=>results[i].status==='fulfilled'?(results[i] as PromiseFulfilledResult<any>).value:null;
  if(!Array.isArray(value(0))||!Array.isArray(value(2)))return old?json({data:old,settings,settingsRevision,stale:true}):json({error:'TBA unavailable; retry with internet'},502);
  const warnings:string[]=[];if(results[1].status==='rejected')warnings.push('practice_unavailable');if(results[3].status==='rejected')warnings.push('rankings_unavailable');
  // On a partial upstream outage retain the whole prior snapshot and its true timestamp.
  if(warnings.length&&old)return json({data:{...old,warnings},settings,settingsRevision,stale:true});
  let timezone=value(4)?.timezone||'Asia/Jerusalem';try{new Intl.DateTimeFormat('en',{timeZone:timezone});}catch{timezone='Asia/Jerusalem';}
  const data={eventId:event.id,eventName:event.name,timezone,fetchedAt:new Date().toISOString(),teams:value(2).filter((t:any)=>Number.isInteger(t.team_number)).map((t:any)=>({number:t.team_number,name:String(t.nickname||t.name||'')})).sort((a:any,b:any)=>a.number-b.number),matches:normalizeMatches([...value(0),...(Array.isArray(value(1))?value(1):[])]),rankings:normalizeRankings(value(3)),warnings};
  const {error:saveError}=await admin.from('competition_command_state').upsert({event_id:event.id,pit_data:data},{onConflict:'event_id'});
  return json({data,settings,settingsRevision,stale:false,cacheSaved:!saveError});
 }catch{return json({error:'Display data unavailable; keep the saved copy'},502);}
});
