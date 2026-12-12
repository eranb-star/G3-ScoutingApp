import { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { supabase } from '../supabase';
import { useMemberAuth } from '../lib/memberAuth';
import { getPitCache, savePitCache, type PitCache } from '../lib/offlineDb';
import { normalizeSettings, readPitSettings, savePitSettings, type PitData, type PitSettings } from '../lib/pitDisplay';
import { prepareBrowserShell, readOfflineAccess, saveOfflineAccess } from '../lib/offlineCompetitionAccess';
import PitScreen from './PitScreen';

export default function PitStudio({initialData,localOnly=false,onExit}:{initialData:PitData;localOnly?:boolean;onExit?:()=>void}) {
  const {profile}=useMemberAuth();
  const [data,setData]=useState(initialData),[settings,setSettings]=useState(()=>readPitSettings(initialData.eventId));
  const [open,setOpen]=useState(new URLSearchParams(location.search).has('manage')),[query,setQuery]=useState(''),[chosen,setChosen]=useState(settings.team);
  const [message,setMessage]=useState(''),[busy,setBusy]=useState(false),[connected,setConnected]=useState(false),[step,setStep]=useState(0);
  const [remote,setRemote]=useState(false),[allowed,setAllowed]=useState(false),[media,setMedia]=useState<NonNullable<PitCache['media']>>([]),[urls,setUrls]=useState<{url:string;type:string;name:string}[]>([]);
  const [device]=useState(()=>{let id=localStorage.getItem('g3_competition_device_id');if(!id){id=crypto.randomUUID();localStorage.setItem('g3_competition_device_id',id);}return id;});
  const revision=useRef(''),dirty=useRef(localStorage.getItem(`g3_pit_local_${initialData.eventId}`)==='true'),loading=useRef(false);
  const he=settings.language==='he',p=(en:string,heb:string)=>he?heb:en;
  const eventId=initialData.eventId;
  function change(next:Partial<PitSettings>){const s=normalizeSettings({...settings,...next});setSettings(s);dirty.current=true;localStorage.setItem(`g3_pit_local_${eventId}`,'true');try{savePitSettings(eventId,s);}catch{setMessage(p('Settings could not be saved on this device.','לא ניתן לשמור הגדרות במכשיר הזה.'));}}
  function selectTeam(team:number){change({mode:'team',team,pinned:true,guestUntil:null,paused:true});setChosen(team);setStep(0);setOpen(false);}
  useEffect(()=>setStep(0),[settings.mode,settings.team,settings.match,settings.today]);
  async function refresh(){
    if(localOnly||!navigator.onLine||loading.current)return;
    loading.current=true;
    try{
      const {data:payload,error}=await supabase.functions.invoke('pit-display-data',{body:{event_id:eventId}});
      if(error||!payload?.data)throw new Error('refresh');
      setData(payload.data);setConnected(!payload.stale);await savePitCache(eventId,payload.data);
      if(payload.settings&&payload.settingsRevision!==revision.current){
        if(!dirty.current){const s=normalizeSettings(payload.settings);setSettings(s);savePitSettings(eventId,s);revision.current=payload.settingsRevision;}
        else setMessage(p('A shared display update is available. Choose Follow shared or publish your local settings.','יש עדכון משותף לתצוגה. בחרו מעקב משותף או פרסמו את ההגדרות המקומיות.'));
      }
      return payload.data as PitData;
    }catch{setConnected(false);}finally{loading.current=false;}
  }
  useEffect(()=>{
    let disposed=false;
    void getPitCache(eventId).then(c=>{if(c&&!disposed){setData(c.data);setMedia(c.media??[]);}}).finally(()=>{if(!disposed)void refresh();});
    if(!localOnly)void supabase.rpc('can_control_competition',{target_event:eventId}).then(({data})=>{if(!disposed)setAllowed(Boolean(data));});
    const timer=setInterval(()=>void refresh(),60000);
    const off=()=>setConnected(false),on=()=>void refresh(),local=()=>{if(!dirty.current)setSettings(readPitSettings(eventId));};
    window.addEventListener('offline',off);window.addEventListener('online',on);window.addEventListener('storage',local);
    let channel:ReturnType<typeof supabase.channel>|null=null;
    if(!localOnly)channel=supabase.channel(`pit-public-${eventId}`).on('postgres_changes',{event:'UPDATE',schema:'public',table:'competition_command_state',filter:`event_id=eq.${eventId}`},()=>void refresh()).subscribe();
    return()=>{disposed=true;clearInterval(timer);window.removeEventListener('offline',off);window.removeEventListener('online',on);window.removeEventListener('storage',local);if(channel)void supabase.removeChannel(channel);};
  },[eventId,localOnly]);
  useEffect(()=>{const rows=media.map(m=>({url:URL.createObjectURL(m.blob),type:m.blob.type,name:m.name}));setUrls(rows);return()=>rows.forEach(r=>URL.revokeObjectURL(r.url));},[media]);
  async function publish(){setBusy(true);try{
    const claim=await supabase.rpc('claim_competition_controller',{target_event:eventId,target_device:device,target_match:null});
    if(claim.error||!claim.data)throw new Error(p('Another operator controls the display. Ask them to hand over or wait for the lease to expire.','מפעיל אחר שולט בתצוגה. בקשו העברת שליטה או המתינו לפקיעתה.'));
    const result=await supabase.rpc('set_pit_display_settings',{target_event:eventId,target_device:device,target_settings:settings});
    if(result.error)throw new Error(result.error.message);
    dirty.current=false;localStorage.removeItem(`g3_pit_local_${eventId}`);setRemote(true);setMessage(p('Published to connected pit displays.','פורסם למסכי הפיט המחוברים.'));await refresh();
  }catch(e){setMessage(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
  async function prepare(){setBusy(true);try{
    if(!profile?.active||profile.must_change_password)throw new Error(p('Connect and verify your account first.','יש להתחבר ולאמת את החשבון תחילה.'));
    const prepared=await refresh()??data;await prepareBrowserShell();await savePitCache(eventId,prepared,media);savePitSettings(eventId,settings);
    const access=readOfflineAccess();
    saveOfflineAccess({memberId:profile.id,name:profile.display_name,eventId,preparedAt:Date.now(),authKey:access?.authKey||`sb-${new URL(import.meta.env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`});
    setMessage(p(`Pit display saved on this device: ${prepared.teams.length} teams, ${prepared.matches.length} matches, ${prepared.rankings.length} rankings, ${media.length} media files. Match scouting preparation is separate in Competition center.`,`תצוגת הפיט נשמרה במכשיר הזה: ${prepared.teams.length} קבוצות, ${prepared.matches.length} משחקים, ${prepared.rankings.length} דירוגים, ${media.length} קובצי מדיה. הכנת טופס הסקאוטינג מתבצעת במרכז התחרות.`));
  }catch(e){setMessage(p('Preparation failed: ','ההכנה נכשלה: ')+(e instanceof Error?e.message:String(e)));}finally{setBusy(false);}}
  const results=data.teams.filter(t=>`${t.number} ${t.name}`.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>(a.number===settings.home?-1:b.number===settings.home?1:a.number-b.number));
  return <div className="pit-studio"><PitScreen data={data} settings={settings} connected={connected} step={step} media={urls}/><nav className="pit-toolbar" dir={he?'rtl':'ltr'} aria-label={p('Pit navigation','ניווט בתצוגת פיט')}>
      {onExit?<button onClick={onExit}>{p('Back to competition','חזרה לתחרות')}</button>:<NavLink to="/competition">{p('Competition center','מרכז התחרות')}</NavLink>}
      <button onClick={()=>setOpen(true)}>{p('Choose team / settings','בחירת קבוצה / הגדרות')}</button>
      <button onClick={()=>setStep(s=>settings.mode==='carousel'?s-1:Math.max(0,s-1))}>{p('Previous page','עמוד קודם')}</button><button onClick={()=>setStep(s=>s+1)}>{p('Next page','עמוד הבא')}</button>
    </nav>
    {open&&<aside className="pit-controls" dir={he?'rtl':'ltr'} aria-label={p('Display controls','ניהול תצוגה')}><header><h2>{p('Pit display','תצוגת פיט')}</h2><button onClick={()=>setOpen(false)}>{p('Show screen','הצגת המסך')}</button></header><div className="pit-control-links">{onExit?<button onClick={onExit}>{p('Back','חזרה')}</button>:<NavLink to="/competition">{p('Competition center','מרכז התחרות')}</NavLink>}<button onClick={()=>{void document.documentElement.requestFullscreen?.().catch(()=>setMessage(p('Use the browser fullscreen option.','השתמשו באפשרות מסך מלא בדפדפן.')));setOpen(false);}}>{p('Fullscreen','מסך מלא')}</button></div>
    <p>{data.eventName} · {localOnly?p('Local controls only','שליטה במכשיר הזה בלבד'):p('Changes preview here. Publish to update connected screens.','שינויים מוצגים כאן בתצוגה מקדימה. פרסמו לעדכון המסכים המחוברים.')}</p>
    <label>{p('Find a team by number or name','חיפוש קבוצה לפי מספר או שם')}<input value={query} onChange={e=>setQuery(e.target.value)} placeholder={p('e.g. 6740','למשל 6740')}/></label><div className="pit-team-results">{results.map(t=><button key={t.number} aria-pressed={chosen===t.number} onClick={()=>selectTeam(t.number)}>{t.number} · {t.name||p('Team','קבוצה')}</button>)}{!results.length&&<p>{p('No team matches this search','לא נמצאה קבוצה בחיפוש')}</p>}</div>
    <p>{p('Select a team above to show it immediately. It stays until you choose another.','לחצו על קבוצה ברשימה להצגתה. היא תישאר עד שתבחרו קבוצה אחרת.')}</p>
    <label>{p('Display mode','מצב תצוגה')}<select value={settings.mode} onChange={e=>change({mode:e.target.value as PitSettings['mode'],paused:e.target.value!=='carousel'})}><option value="team">{p('Team spotlight','זרקור על קבוצה')}</option><option value="event">{p('Event schedule','לוח האירוע')}</option><option value="match">{p('Selected match','משחק נבחר')}</option><option value="carousel">{p('Automatic rotation','סבב אוטומטי')}</option></select></label>
    {(settings.mode==='match'||settings.mode==='carousel')&&<label>{p('Match','משחק')}<select value={settings.match} onChange={e=>change({match:e.target.value})}><option value="">{p('Choose a match','בחירת משחק')}</option>{data.matches.map(m=><option key={m.key} value={m.key}>{m.label} · {[...m.red,...m.blue].join(' / ')}</option>)}</select></label>}
    <div className="pit-control-row"><button onClick={()=>setStep(s=>settings.mode==='carousel'?s-1:Math.max(0,s-1))}>{p('Previous','הקודם')}</button>{settings.mode==='carousel'&&<button onClick={()=>change({paused:!settings.paused})}>{settings.paused?p('Resume rotation','המשך סבב'):p('Pause rotation','השהיית סבב')}</button>}<button onClick={()=>setStep(s=>s+1)}>{p('Next','הבא')}</button></div>
    <details><summary>{p('Display settings & media','הגדרות תצוגה ומדיה')}</summary><label>{p('Home team','קבוצה ראשית')}<select value={settings.home} onChange={e=>change({home:Number(e.target.value),team:Number(e.target.value),pinned:false,guestUntil:null})}>{data.teams.map(t=><option key={t.number} value={t.number}>{t.number} · {t.name}</option>)}</select></label><label>{p('Language','שפה')}<select value={settings.language} onChange={e=>change({language:e.target.value as 'he'|'en'})}><option value="he">עברית</option><option value="en">English</option></select></label><label>{p('Seconds per page','שניות לכל עמוד')}<select value={settings.seconds} onChange={e=>change({seconds:Number(e.target.value)})}>{[10,15,20,30,60].map(n=><option key={n} value={n}>{n}</option>)}</select></label><label className="pit-check"><input type="checkbox" checked={settings.today} onChange={e=>change({today:e.target.checked})}/>{p('Today only','היום בלבד')}</label><p>{p('Rotation cards','כרטיסים בסבב')}</p>{(['team','event','match'] as const).map((c,i)=><label key={c} className="pit-check"><input type="checkbox" checked={settings.cards.includes(c)} onChange={e=>change({cards:e.target.checked?[...settings.cards,c]:settings.cards.filter(x=>x!==c)})}/>{[p('Team','קבוצה'),p('Event','אירוע'),p('Match','משחק')][i]}</label>)}
    <label>{p('Local images / video · up to 50 MB total','תמונות / סרטון במכשיר הזה · עד 50 מ״ב יחד')}<input type="file" accept="image/png,image/jpeg,image/webp,video/mp4,video/webm" multiple onChange={async e=>{const files=Array.from(e.target.files??[]);if([...media.map(m=>m.blob),...files].reduce((n,f)=>n+f.size,0)>50*1024*1024){setMessage(p('Media exceeds 50 MB.','המדיה חורגת מ־50 מ״ב.'));return;}const next=[...media,...files.map(f=>({name:f.name,blob:f}))];try{await savePitCache(eventId,data,next);setMedia(next);setMessage(p('Media saved on this device. Included in automatic rotation.','המדיה נשמרה במכשיר הזה ותוצג בסבב האוטומטי.'));}catch{setMessage(p('Media could not be saved.','לא ניתן לשמור את המדיה.'));}}}/></label>{media.map((m,i)=><div className="pit-control-row" key={i}><span>{m.name}</span><button onClick={async()=>{const next=media.filter((_,j)=>j!==i);try{await savePitCache(eventId,data,next);setMedia(next);}catch{setMessage(p('Storage unavailable','האחסון לא זמין'));}}}>{p('Remove','הסרה')}</button></div>)}<p>{p('Media is local to this screen; it is not sent to other devices.','המדיה מקומית למסך הזה ואינה נשלחת למכשירים אחרים.')}</p></details>
    {!localOnly&&<><button disabled={busy||!navigator.onLine} onClick={()=>void prepare()}>{busy?p('Working…','מבצע…'):p('Prepare this screen for offline','הכנת המסך הזה לאופליין')}</button>{allowed&&<button disabled={busy||!navigator.onLine} onClick={()=>void publish()}>{p('Publish to connected displays','פרסום למסכי הפיט המחוברים')}</button>}<button onClick={()=>{dirty.current=false;localStorage.removeItem(`g3_pit_local_${eventId}`);revision.current='';void refresh();}}>{p('Follow shared display settings','מעקב אחרי ההגדרות המשותפות')}</button>{remote&&<button onClick={async()=>{await supabase.rpc('release_competition_controller',{target_event:eventId,target_device:device});setRemote(false);setMessage(p('Control released','השליטה שוחררה'));}}>{p('Hand over control','העברת שליטה')}</button>}</>}
    {message&&<p role="status" className="pit-notice">{message}</p>}</aside>}
  </div>;
}
