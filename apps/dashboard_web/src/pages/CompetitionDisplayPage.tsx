import {useEffect,useState} from 'react';
import {NavLink} from 'react-router-dom';
import {supabase} from '../supabase';
import {getCompetitionSnapshot,getPitCache} from '../lib/offlineDb';
import {fallbackPitData,type PitData} from '../lib/pitDisplay';
import PitStudio from '../components/PitStudio';
import {useLocalization} from '../lib/localization';
export default function CompetitionDisplayPage(){
 const {pick}=useLocalization(),[data,setData]=useState<PitData|null>(null),[error,setError]=useState('');
 const eventId=new URLSearchParams(location.search).get('event_id')||localStorage.getItem('g3_event_id')||'';
 useEffect(()=>{let stopped=false;void(async()=>{try{
  if(!eventId){setError(pick('Choose an event in Competition center first.','בחרו תחילה אירוע במרכז התחרות.'));return;}
  const cached=await getPitCache(eventId);if(cached){if(!stopped)setData(cached.data);return;}
  const snapshot=await getCompetitionSnapshot(eventId);if(snapshot){if(!stopped)setData(fallbackPitData(snapshot));return;}
  const [e,m]=await Promise.all([supabase.from('events').select('id,name').eq('id',eventId).maybeSingle(),supabase.from('matches').select('id,match_key,match_type,match_number,scheduled_time,red_teams,blue_teams,result').eq('event_id',eventId).order('scheduled_time')]);
  if(e.error||m.error||!e.data)throw new Error(pick('Connect and prepare this event first.','יש להתחבר ולהכין את האירוע תחילה.'));
  if(!stopped)setData(fallbackPitData({event_id:eventId,event:e.data,matches:m.data}));
 }catch(e){if(!stopped)setError(e instanceof Error?e.message:String(e));}})();return()=>{stopped=true;};},[eventId]);
 return data?<PitStudio key={eventId} initialData={data}/>:<main className="hub-page"><h1>{pick('Pit display','תצוגת פיט')}</h1><p>{error||pick('Loading…','טוען…')}</p><NavLink to="/competition">{pick('Competition center','מרכז התחרות')}</NavLink></main>;
}
