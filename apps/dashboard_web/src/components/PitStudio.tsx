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
  const [syncing,setSyncing]=useState(false),[syncIssue,setSyncIssue]=useState('');
  const dataRef=useRef(initialData);
  const [detailTeam,setDetailTeam]=useState<number|null>(null),[detailStep,setDetailStep]=useState(0);
  const detailRef=useRef<number|null>(null),returnFocus=useRef<HTMLElement|null>(null);
  function openTeamMatches(team:number){returnFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;detailRef.current=team;setDetailTeam(team);setDetailStep(0);setOpen(false);}
  function closeTeamMatches(){detailRef.current=null;setDetailTeam(null);requestAnimationFrame(()=>returnFocus.current?.focus({preventScroll:true}));}
  const [sharedStamp,setSharedStamp]=useState(''),[following,setFollowing]=useState(()=>localStorage.getItem(`g3_pit_local_${initialData.eventId}`)!=='true');
  const [remote,setRemote]=useState(false),[allowed,setAllowed]=useState(false),[media,setMedia]=useState<NonNullable<PitCache['media']>>([]),[urls,setUrls]=useState<{url:string;type:string;name:string}[]>([]);
  const [device]=useState(()=>{let id=localStorage.getItem('g3_competition_device_id');if(!id){id=crypto.randomUUID();localStorage.setItem('g3_competition_device_id',id);}return id;});
  const editVersion=useRef(0);
  const revision=useRef(''),dirty=useRef(localStorage.getItem(`g3_pit_local_${initialData.eventId}`)==='true'),loading=useRef(false);
  const [fullscreen,setFullscreen]=useState(Boolean(document.fullscreenElement));
  useEffect(()=>{const update=()=>setFullscreen(Boolean(document.fullscreenElement));document.addEventListener('fullscreenchange',update);return()=>document.removeEventListener('fullscreenchange',update);},[]);
  const rankingLayout=settings.rankingLayout&&settings.rankingLayout!=='auto'?settings.rankingLayout:fullscreen?'columns':'scroll';
  const scrollingRankings=settings.mode==='event'&&settings.eventView==='rankings'&&rankingLayout==='scroll';
  const he=settings.language==='he',p=(en:string,heb:string)=>he?heb:en;
  const noticeRef=useRef<HTMLParagraphElement>(null);
  useEffect(()=>{if(message&&open)noticeRef.current?.scrollIntoView({block:'nearest'});},[message,open]);
  const eventId=initialData.eventId;
  function change(next:Partial<PitSettings>){detailRef.current=null;setDetailTeam(null);editVersion.current++;setFollowing(false);setMessage('');const s=normalizeSettings({...settings,...next});setSettings(s);dirty.current=true;localStorage.setItem(`g3_pit_local_${eventId}`,'true');try{savePitSettings(eventId,s);}catch{setMessage(p('Settings could not be saved on this device.','לא ניתן לשמור הגדרות במכשיר הזה.'));}}
  function selectTeam(team:number){change({mode:'team',team,pinned:true,guestUntil:null,paused:true});setChosen(team);setStep(0);setOpen(false);}
  useEffect(()=>setStep(0),[settings.mode,settings.team,settings.match,settings.today,settings.eventView,rankingLayout]);
  async function refresh(follow=false){
    if(!navigator.onLine){if(follow)setMessage(p('Internet is required. Your local display is unchanged.','נדרש אינטרנט. התצוגה המקומית לא השתנתה.'));return;}
    if(loading.current)return;
    const version=editVersion.current;
    loading.current=true;setSyncing(true);setSyncIssue('');
    try{
      if(localOnly&&!readOfflineAccess())throw new Error('offline-access');
      const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
      const {data:payload,error}=await supabase.functions.invoke('pit-display-data',{body:{event_id:eventId},signal:controller.signal}).finally(()=>clearTimeout(timeout));
      if(error||!payload?.data)throw new Error('refresh');
      if(payload.data.eventId!==eventId||!Array.isArray(payload.data.matches)||!Array.isArray(payload.data.rankings)||!Array.isArray(payload.data.teams)||!Number.isFinite(Date.parse(payload.data.fetchedAt)))throw new Error('invalid-data');
      if(localOnly&&!readOfflineAccess())throw new Error('offline-access');
      if(Date.parse(payload.data.fetchedAt)<Date.parse(dataRef.current.fetchedAt))throw new Error('older-data');
      dataRef.current=payload.data;setData(payload.data);setConnected(!payload.stale);
      try{await savePitCache(eventId,payload.data);}catch{setSyncIssue(p('Updated on screen; device save failed','מעודכן במסך; השמירה במכשיר נכשלה'));}
      if(!localOnly&&payload.settingsRevision)setSharedStamp(payload.settingsRevision);
      if(!localOnly&&payload.settings&&(follow||payload.settingsRevision!==revision.current)&&version===editVersion.current&&detailRef.current===null){
        if(follow||!dirty.current){const s=normalizeSettings(payload.settings);setSettings(s);setChosen(s.team);setStep(0);savePitSettings(eventId,s);revision.current=payload.settingsRevision;dirty.current=false;localStorage.removeItem(`g3_pit_local_${eventId}`);setFollowing(true);if(follow)setMessage(p('Shared settings received. This screen will follow future updates while online.','ההגדרות המשותפות התקבלו. המסך יקבל עדכונים נוספים כל עוד הוא מחובר לאינטרנט.'));}
      }else if(follow&&!payload.settings)setMessage(p('No shared display has been published for this event yet.','עדיין לא פורסמה תצוגה משותפת לאירוע הזה.'));
      return payload.data as PitData;
    }catch{setConnected(false);setSyncIssue(p('Update unavailable · retrying automatically','העדכון לא זמין · ניסיון חוזר אוטומטי'));if(follow)setMessage(p('Could not receive shared settings. Check the connection and try again.','לא ניתן לקבל את ההגדרות המשותפות. בדקו את החיבור ונסו שוב.'));}finally{loading.current=false;setSyncing(false);}
  }
  useEffect(()=>{
    let disposed=false;
    void getPitCache(eventId).then(c=>{if(c&&!disposed){dataRef.current=c.data;setData(c.data);setMedia(c.media??[]);}}).finally(()=>{if(!disposed)void refresh();});
    if(!localOnly)void supabase.rpc('can_control_competition',{target_event:eventId}).then(({data})=>{if(!disposed)setAllowed(Boolean(data));});
    const timer=setInterval(()=>void refresh(),60000);
    const off=()=>setConnected(false),on=()=>void refresh(),visible=()=>{if(document.visibilityState==='visible')void refresh();},local=()=>{if(!dirty.current)setSettings(readPitSettings(eventId));};
    document.addEventListener('visibilitychange',visible);window.addEventListener('offline',off);window.addEventListener('online',on);window.addEventListener('storage',local);
    let channel:ReturnType<typeof supabase.channel>|null=null;
    if(!localOnly)channel=supabase.channel(`pit-public-${eventId}`).on('postgres_changes',{event:'UPDATE',schema:'public',table:'competition_command_state',filter:`event_id=eq.${eventId}`},()=>void refresh()).subscribe();
    return()=>{disposed=true;clearInterval(timer);document.removeEventListener('visibilitychange',visible);window.removeEventListener('offline',off);window.removeEventListener('online',on);window.removeEventListener('storage',local);if(channel)void supabase.removeChannel(channel);};
  },[eventId,localOnly]);
  useEffect(()=>{const rows=media.map(m=>({url:URL.createObjectURL(m.blob),type:m.blob.type,name:m.name}));setUrls(rows);return()=>rows.forEach(r=>URL.revokeObjectURL(r.url));},[media]);
  async function publish(){setBusy(true);try{
    const claim=await supabase.rpc('claim_competition_controller',{target_event:eventId,target_device:device,target_match:null});
    if(claim.error||!claim.data)throw new Error(p('Another operator controls the display. Ask them to hand over or wait for the lease to expire.','מפעיל אחר שולט בתצוגה. בקשו העברת שליטה או המתינו לפקיעתה.'));
    const result=await supabase.rpc('set_pit_display_settings',{target_event:eventId,target_device:device,target_settings:settings});
    if(result.error)throw new Error(result.error.message);
    setSharedStamp(result.data||new Date().toISOString());setRemote(true);setMessage(p('Published successfully. Screens following this event will receive these settings while online, usually within one minute. Local-only and offline screens are unchanged. Delivery to each screen is not confirmed.','פורסם בהצלחה. מסכים שעוקבים אחרי האירוע יקבלו את ההגדרות כשיש אינטרנט, בדרך כלל בתוך דקה. מסכים בשליטה מקומית או באופליין לא משתנים. אין אישור קבלה מכל מסך.'));await refresh();
  }catch(e){setMessage(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
  async function release(){setBusy(true);try{const {error}=await supabase.rpc('release_competition_controller',{target_event:eventId,target_device:device});if(error)throw error;setRemote(false);setMessage(p('Control released. Another authorized operator can publish. Displayed content is unchanged.','השליטה שוחררה. מפעיל מורשה אחר יכול לפרסם. התוכן המוצג לא השתנה.'));}catch{setMessage(p('Could not release control. Try again.','לא ניתן לשחרר שליטה. נסו שוב.'));}finally{setBusy(false);}}
  async function prepare(){setBusy(true);try{
    if(!profile?.active||profile.must_change_password)throw new Error(p('Connect and verify your account first.','יש להתחבר ולאמת את החשבון תחילה.'));
    const prepared=await refresh()??data;await prepareBrowserShell();await savePitCache(eventId,prepared,media);savePitSettings(eventId,settings);
    const access=readOfflineAccess();
    saveOfflineAccess({memberId:profile.id,name:profile.display_name,eventId,preparedAt:Date.now(),authKey:access?.authKey||`sb-${new URL(import.meta.env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`});
    setMessage(p(`Pit display saved on this device: ${prepared.teams.length} teams, ${prepared.matches.length} matches, ${prepared.rankings.length} rankings, ${media.length} media files. Match scouting preparation is separate in Competition center.`,`תצוגת הפיט נשמרה במכשיר הזה: ${prepared.teams.length} קבוצות, ${prepared.matches.length} משחקים, ${prepared.rankings.length} דירוגים, ${media.length} קובצי מדיה. הכנת טופס הסקאוטינג מתבצעת במרכז התחרות.`));
  }catch(e){setMessage(p('Preparation failed: ','ההכנה נכשלה: ')+(e instanceof Error?e.message:String(e)));}finally{setBusy(false);}}
  const results=data.teams.filter(t=>`${t.number} ${t.name}`.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>(a.number===settings.home?-1:b.number===settings.home?1:a.number-b.number));
  const pageBy=(delta:number)=>detailTeam!==null?setDetailStep(v=>Math.max(0,v+delta)):setStep(v=>settings.mode==='carousel'?v+delta:Math.max(0,v+delta));
  return <div className="pit-studio"><div aria-hidden={detailTeam!==null} className={detailTeam!==null?'pit-ranking-background':undefined}><PitScreen data={data} settings={{...settings,rankingLayout}} connected={connected} syncStatus={syncing?p('Syncing…','מסנכרן…'):syncIssue} step={step} media={urls} onSelectTeam={openTeamMatches}/></div>{detailTeam!==null&&<div className="pit-team-detail"><PitScreen data={data} settings={{...settings,mode:'team',team:detailTeam,pinned:true,guestUntil:null,today:false,paused:true}} connected={connected} syncStatus={syncing?p('Syncing…','מסנכרן…'):syncIssue} step={detailStep}/></div>}<nav className="pit-toolbar" dir={he?'rtl':'ltr'} aria-label={p('Pit navigation','ניווט בתצוגת פיט')}>
      {detailTeam!==null&&<button className="pit-back-rankings" onClick={closeTeamMatches}>{p('Back to rankings','חזרה לדירוג')}</button>}
      {onExit?<button onClick={onExit}>{p('Back to competition','חזרה לתחרות')}</button>:<NavLink to="/competition">{p('Competition center','מרכז התחרות')}</NavLink>}
      {detailTeam===null&&<button onClick={()=>setOpen(true)}>{p('Choose team / settings','בחירת קבוצה / הגדרות')}</button>}
      {(!scrollingRankings||detailTeam!==null)&&<><button onClick={()=>pageBy(-1)}>{p('Previous page','עמוד קודם')}</button><button onClick={()=>pageBy(1)}>{p('Next page','עמוד הבא')}</button></>}
    </nav>
    {open&&<aside className="pit-controls" dir={he?'rtl':'ltr'} aria-label={p('Display controls','ניהול תצוגה')}><header><h2>{p('Pit display','תצוגת פיט')}</h2><button onClick={()=>setOpen(false)}>{p('Show screen','הצגת המסך')}</button></header><div className="pit-control-links">{onExit?<button onClick={onExit}>{p('Back','חזרה')}</button>:<NavLink to="/competition">{p('Competition center','מרכז התחרות')}</NavLink>}<button onClick={()=>{void document.documentElement.requestFullscreen?.().catch(()=>setMessage(p('Use the browser fullscreen option.','השתמשו באפשרות מסך מלא בדפדפן.')));setOpen(false);}}>{p('Fullscreen','מסך מלא')}</button></div>
    <p>{data.eventName} · {localOnly?p('Local controls only','שליטה במכשיר הזה בלבד'):p('Changes preview here. Publish to update connected screens.','שינויים מוצגים כאן בתצוגה מקדימה. פרסמו לעדכון המסכים המחוברים.')}</p>
    {message&&<p ref={noticeRef} role="status" className="pit-notice">{message}</p>}
    {!localOnly&&<section className="pit-sharing"><h3>{p('Screen control','שליטה במסך')}</h3><div className="pit-control-row"><button aria-pressed={!following} onClick={()=>{editVersion.current++;dirty.current=true;localStorage.setItem(`g3_pit_local_${eventId}`,'true');setFollowing(false);setMessage(p('Local control enabled. Shared updates will not replace your choices.','שליטה מקומית הופעלה. עדכונים משותפים לא יחליפו את הבחירות שלכם.'));}}>{p('Control this screen','שליטה במסך הזה')}</button><button aria-pressed={following} disabled={busy} onClick={async()=>{setBusy(true);await refresh(true);setBusy(false);}}>{p('Receive shared updates','קבלת עדכונים מהמסך המנהל')}</button></div><p role="status">{following?p('Following shared settings','מצב: קבלת הגדרות משותפות'):p('Local control','מצב: שליטה מקומית')}{(!navigator.onLine||!connected)?p(' · No fresh connection; showing saved content',' · אין חיבור עדכני; מוצג תוכן שמור'):''}</p><p>{p('Last published update: ','עדכון משותף אחרון: ')}{sharedStamp?new Date(sharedStamp).toLocaleString(he?'he-IL':'en-GB',{timeZone:data.timezone}):p('Not received','טרם התקבל')}</p><p>{p('Use the same event on each screen. Changing team or mode switches to local control. Manual paging and media stay local.','בחרו אותו אירוע בכל המסכים. שינוי קבוצה או מצב תצוגה מעביר לשליטה מקומית. דפדוף ידני ומדיה נשארים מקומיים.')}</p></section>}
    <label>{p('Display mode','מצב תצוגה')}<select value={settings.mode==='event'&&settings.eventView==='rankings'?'rankings':settings.mode} onChange={e=>change({mode:e.target.value==='rankings'?'event':e.target.value as PitSettings['mode'],eventView:e.target.value==='rankings'?'rankings':'schedule',paused:e.target.value!=='carousel'})}><option value="team">{p('Team spotlight','זרקור על קבוצה')}</option><option value="event">{p('Event schedule','לוח האירוע')}</option><option value="rankings">{p('Team rankings','דירוג הקבוצות')}</option><option value="match">{p('Selected match','משחק נבחר')}</option><option value="carousel">{p('Automatic rotation','סבב אוטומטי')}</option></select></label>
    {settings.eventView==='rankings'&&<><label>{p('Ranking layout','תצוגת הדירוג')}<select value={settings.rankingLayout||'auto'} onChange={e=>change({rankingLayout:e.target.value as PitSettings['rankingLayout']})}><option value="auto">{p('Automatic · scroll; columns in fullscreen','אוטומטי · גלילה; עמודות במסך מלא')}</option><option value="scroll">{p('Scrollable list','רשימה לגלילה')}</option><option value="columns">{p('Columns for display','עמודות למסך')}</option></select></label><p>{p('RS = Ranking Score · Total RP = Total Ranking Points. Values from TBA; — means unavailable in this copy.','RS = Ranking Score · סה״כ RP = סך נקודות הדירוג. נתונים מ־TBA; מקף מציין נתון שאינו זמין בעותק הזה.')}</p></>}
    <label>{p('Find a team by number or name','חיפוש קבוצה לפי מספר או שם')}<input value={query} onChange={e=>setQuery(e.target.value)} placeholder={p('e.g. 6740','למשל 6740')}/></label><div className="pit-team-results">{results.map(t=><button key={t.number} aria-pressed={chosen===t.number} onClick={()=>selectTeam(t.number)}>{t.number} · {t.name||p('Team','קבוצה')}</button>)}{!results.length&&<p>{p('No team matches this search','לא נמצאה קבוצה בחיפוש')}</p>}</div>
    <p>{p('Select a team above to show it immediately. It stays until you choose another.','לחצו על קבוצה ברשימה להצגתה. היא תישאר עד שתבחרו קבוצה אחרת.')}</p>

    {(settings.mode==='match'||settings.mode==='carousel')&&<label>{p('Match','משחק')}<select value={settings.match} onChange={e=>change({match:e.target.value})}><option value="">{p('Choose a match','בחירת משחק')}</option>{data.matches.map(m=><option key={m.key} value={m.key}>{m.label} · {[...m.red,...m.blue].join(' / ')}</option>)}</select></label>}
    {!scrollingRankings&&<div className="pit-control-row"><button onClick={()=>setStep(s=>settings.mode==='carousel'?s-1:Math.max(0,s-1))}>{p('Previous','הקודם')}</button>{settings.mode==='carousel'&&<button onClick={()=>change({paused:!settings.paused})}>{settings.paused?p('Resume rotation','המשך סבב'):p('Pause rotation','השהיית סבב')}</button>}<button onClick={()=>setStep(s=>s+1)}>{p('Next','הבא')}</button></div>}
    <details><summary>{p('Display settings & media','הגדרות תצוגה ומדיה')}</summary><label>{p('Home team','קבוצה ראשית')}<select value={settings.home} onChange={e=>change({home:Number(e.target.value),team:Number(e.target.value),pinned:false,guestUntil:null})}>{data.teams.map(t=><option key={t.number} value={t.number}>{t.number} · {t.name}</option>)}</select></label><label>{p('Language','שפה')}<select value={settings.language} onChange={e=>change({language:e.target.value as 'he'|'en'})}><option value="he">עברית</option><option value="en">English</option></select></label><label>{p('Seconds per page','שניות לכל עמוד')}<select value={settings.seconds} onChange={e=>change({seconds:Number(e.target.value)})}>{[10,15,20,30,60].map(n=><option key={n} value={n}>{n}</option>)}</select></label><label className="pit-check"><input type="checkbox" checked={settings.today} onChange={e=>change({today:e.target.checked})}/>{p('Today only','היום בלבד')}</label><p>{p('Rotation cards','כרטיסים בסבב')}</p>{(['team','event','match'] as const).map((c,i)=><label key={c} className="pit-check"><input type="checkbox" checked={settings.cards.includes(c)} onChange={e=>change({cards:e.target.checked?[...settings.cards,c]:settings.cards.filter(x=>x!==c)})}/>{[p('Team','קבוצה'),p('Event','אירוע'),p('Match','משחק')][i]}</label>)}
    <label>{p('Local images / video · up to 50 MB total','תמונות / סרטון במכשיר הזה · עד 50 מ״ב יחד')}<input type="file" accept="image/png,image/jpeg,image/webp,video/mp4,video/webm" multiple onChange={async e=>{const files=Array.from(e.target.files??[]);if([...media.map(m=>m.blob),...files].reduce((n,f)=>n+f.size,0)>50*1024*1024){setMessage(p('Media exceeds 50 MB.','המדיה חורגת מ־50 מ״ב.'));return;}const next=[...media,...files.map(f=>({name:f.name,blob:f}))];try{await savePitCache(eventId,data,next);setMedia(next);setMessage(p('Media saved on this device. Included in automatic rotation.','המדיה נשמרה במכשיר הזה ותוצג בסבב האוטומטי.'));}catch{setMessage(p('Media could not be saved.','לא ניתן לשמור את המדיה.'));}}}/></label>{media.map((m,i)=><div className="pit-control-row" key={i}><span>{m.name}</span><button onClick={async()=>{const next=media.filter((_,j)=>j!==i);try{await savePitCache(eventId,data,next);setMedia(next);}catch{setMessage(p('Storage unavailable','האחסון לא זמין'));}}}>{p('Remove','הסרה')}</button></div>)}<p>{p('Media is local to this screen; it is not sent to other devices.','המדיה מקומית למסך הזה ואינה נשלחת למכשירים אחרים.')}</p></details>
    {!localOnly&&<><button disabled={busy||!navigator.onLine} onClick={()=>void prepare()}>{busy?p('Working…','מבצע…'):p('Prepare this screen for offline','הכנת המסך הזה לאופליין')}</button>{allowed&&<><button disabled={busy||!navigator.onLine} onClick={()=>void publish()}>{p('Send display to following screens','שליחת התצוגה למסכים העוקבים')}</button><p>{p('Sends team and display settings for this event. It does not open screens or stream video.','שולח קבוצה והגדרות תצוגה לאירוע הזה. אינו פותח מסכים ואינו משדר וידאו.')}</p>{remote&&<details><summary>{p('Advanced control','שליטה מתקדמת')}</summary><p>{p('Release control so another operator can publish immediately. It also expires after two minutes.','שחררו שליטה כדי שמפעיל אחר יוכל לפרסם מיד. היא פוקעת גם אוטומטית לאחר שתי דקות.')}</p><button disabled={busy||!navigator.onLine} onClick={()=>void release()}>{p('Release control for another operator','שחרור שליטה למפעיל אחר')}</button></details>}</>}</>}
    </aside>}
  </div>;
}
