function competitionRoute(){
  return /^\/competition(?:\/|$)/.test(location.pathname) || (location.pathname === '/' && !!readOfflineAccess());
}
import { useEffect, useState, type ReactNode } from 'react';
import { useLocalization } from '../lib/localization';
import { useMemberAuth } from '../lib/memberAuth';
import { readOfflineAccess } from '../lib/offlineCompetitionAccess';
import { getCompetitionSnapshot, type CompetitionSnapshot } from '../lib/offlineDb';
import ScoutingPage from '../pages/ScoutingPage';
import CompetitionSchedule from './CompetitionSchedule';
import PitStudio from './PitStudio';
import { fallbackPitData, type PitData } from '../lib/pitDisplay';
import { getPitCache } from '../lib/offlineDb';
import './offlineCompetition.css';

export default function OfflineCompetitionBoundary({ children }: { children: ReactNode }) {

  const { pick, setLanguage } = useLocalization();
  const { profile, refreshProfile } = useMemberAuth();
  const [online, setOnline] = useState(navigator.onLine);
  const [localMode, setLocalMode] = useState(() => !navigator.onLine && (competitionRoute() || location.pathname === "/scouting"));
  const [access, setAccess] = useState(readOfflineAccess);
  const [snapshot, setSnapshot] = useState<CompetitionSnapshot | null>(null);
  const [view, setView] = useState<'schedule' | 'scouting' | 'pit'>(location.pathname === '/scouting' ? 'scouting' : location.pathname === '/competition/display' ? 'pit' : 'schedule');
  const [selected, setSelected] = useState<string | null>(null);
  const [pitData,setPitData]=useState<PitData|null>(null);
  useEffect(()=>{if(localMode&&access)void getPitCache(access.eventId).then(c=>setPitData(c?.data??null));},[localMode,access?.eventId]);
  const [checking, setChecking] = useState(false);
  useEffect(() => {
    const update = () => { setOnline(navigator.onLine); setAccess(readOfflineAccess()); if (!navigator.onLine && competitionRoute()) setLocalMode(true); };
    const enter = () => { setAccess(readOfflineAccess()); setLocalMode(true); };
    window.addEventListener('online', update); window.addEventListener('offline', update);
    window.addEventListener('storage', update); window.addEventListener('g3-offline-access', update); window.addEventListener('g3-enter-offline', enter);
    const timer = setInterval(update, 30000);
    return () => { clearInterval(timer); window.removeEventListener('online', update); window.removeEventListener('offline', update); window.removeEventListener('storage', update); window.removeEventListener('g3-offline-access', update); window.removeEventListener('g3-enter-offline', enter); };
  }, []);
  useEffect(() => { if (localMode && access) void getCompetitionSnapshot(access.eventId).then(setSnapshot).catch(() => setSnapshot(null)); }, [localMode, access?.eventId]);
  if (!localMode) return <>{access && <div className="local-competition-entry"><button className="hub-button" onClick={() => setLocalMode(true)}>{pick("Open prepared offline competition", "פתיחת התחרות שהוכנה לאופליין")}</button></div>}{children}</>;
  const valid = access && readOfflineAccess()?.memberId === access.memberId && (!profile || profile.id === access.memberId && profile.active && !profile.must_change_password);

  return <><main hidden={Boolean(valid&&view==='pit')} className="local-competition" dir={document.documentElement.dir}>
    <header className="local-competition-header"><div><h1>{pick('Competition on this device', 'תחרות במכשיר הזה')}</h1><p>{online ? pick('Saved reports sync automatically after account verification. Your current draft is not sent until you save.', 'דוחות שמורים מסתנכרנים אוטומטית לאחר אימות החשבון. הטיוטה הנוכחית לא נשלחת עד שתשמרו.') : pick('Offline · saved data only', 'ללא אינטרנט · נתונים שמורים בלבד')}</p></div><div><button onClick={() => setLanguage('he')}>עברית</button><button onClick={() => setLanguage('en')}>English</button><button disabled={!online || checking} onClick={async () => { setChecking(true); try { await refreshProfile(); setLocalMode(false); } finally { setChecking(false); } }}>{checking ? pick('Checking…','בודק…') : pick('Return online & sync', 'חזרה לחיבור וסנכרון')}</button></div></header>
    {!valid ? <section className="hub-card"><h2>{pick('Prepare this browser while online', 'יש להכין את הדפדפן עם אינטרנט')}</h2><p>{pick('No valid preparation for this account. Sign in and prepare the competition on this device. Preparation lasts 7 days and ends when you sign out. Unsent reports are retained.', 'אין הכנה תקפה לחשבון הזה. התחברו והכינו את התחרות במכשיר הזה. ההכנה תקפה לשבעה ימים ומסתיימת בהתנתקות מהחשבון. דיווחים שלא נשלחו נשמרים.')}</p></section> : <>
      <p>{access.name} · {snapshot?.event?.name} · {pick('Saved', 'נשמר')} {new Date(access.preparedAt).toLocaleString()} · {pick('Attendance and administration require online access.', 'נוכחות וניהול דורשים חיבור לאינטרנט.')}</p>
      <nav aria-label={pick('Offline competition','תחרות באופליין')}>{(['schedule','scouting','pit'] as const).map((item, i) => <button key={item} aria-pressed={view === item} onClick={() => setView(item)}>{[pick('Schedule','לוח משחקים'),pick('Match scouting','סקאוטינג משחק'),pick('Pit display','תצוגת פיט')][i]}</button>)}</nav>
      <div hidden={view !== 'scouting'}><ScoutingPage offlineAccess={access} /></div>
      {view === 'schedule' && <><p>{pick('Select a match locally. This does not indicate live play or update other devices.', 'בחרו משחק לתצוגה במכשיר הזה. הבחירה אינה מציינת משחק פעיל ואינה מעדכנת מכשירים אחרים.')}</p><select aria-label={pick('Display match','משחק לתצוגה')} value={selected ?? ''} onChange={e => setSelected(e.target.value || null)}><option value="">{pick('Not selected','לא נבחר')}</option>{snapshot?.matches.map(m => <option key={m.id} value={m.id}>{String(m.match_type ?? '').toUpperCase()}{m.match_number}</option>)}</select><CompetitionSchedule matches={snapshot?.matches ?? []} selectedId={selected} /></>}
    </>}
  </main>{valid&&view==='pit'&&(pitData||snapshot)&&<PitStudio key={access.eventId} initialData={pitData??fallbackPitData(snapshot)} localOnly onExit={()=>setView('scouting')}/>}</>;
}
