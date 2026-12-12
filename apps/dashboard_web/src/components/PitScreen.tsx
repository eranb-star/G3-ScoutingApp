import { useEffect, useRef, useState } from 'react';
import { eventDay, hasResult, nextTeamMatch, pitTime, teamMatches, type PitData, type PitMatch, type PitSettings } from '../lib/pitDisplay';
import './pitScreen.css';

export default function PitScreen({data,settings,connected,step=0,media=[]}:{data:PitData;settings:PitSettings;connected:boolean;step?:number;media?:{url:string;type:string;name:string}[]}) {
  const [now,setNow]=useState(Date.now()),[tick,setTick]=useState(0);
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
  useEffect(()=>{if(settings.mode!=='carousel'||settings.paused)return;const timer=setInterval(()=>setTick(v=>v+1),settings.seconds*1000);return()=>clearInterval(timer);},[settings.mode,settings.paused,settings.seconds]);
  useEffect(()=>setTick(0),[settings.mode,settings.team,settings.match]);
  const he=settings.language==='he',p=(en:string,heb:string)=>he?heb:en;
  const guest=settings.pinned||settings.guestUntil!==null&&now<settings.guestUntil;
  const team=guest?settings.team:settings.home;
  const effectiveMode=!guest&&settings.guestUntil&&settings.returnMode?settings.returnMode:settings.mode;
  const slides=effectiveMode==='carousel'?[...settings.cards,...(media.length?['media']:[])]:[effectiveMode];
  const cursor=Math.max(0,tick+step),mode=slides[cursor%slides.length];
  const pageTick=Math.floor(cursor/slides.length);
  const all=mode==='team'?teamMatches(data,team):data.matches;
  const visible=settings.today?all.filter(m=>m.scheduled!==null&&eventDay(m.scheduled,data.timezone)===eventDay(now/1000,data.timezone)):all;
  const listRef=useRef<HTMLElement>(null),rowRef=useRef<HTMLDivElement>(null);
  const [rowsPerPage,setRowsPerPage]=useState(1);
  useEffect(()=>{
    const list=listRef.current,row=rowRef.current;if(!list||!row)return;
    const measure=()=>{const header=list.querySelector('header');const available=list.clientHeight-(header?.getBoundingClientRect().height??0)-2;const rowHeight=list.querySelector('.pit-match-row')?.getBoundingClientRect().height;if(!rowHeight)return;setRowsPerPage(Math.max(1,Math.min(10,Math.floor(available/Math.max(1,rowHeight)))));};
    const observer=new ResizeObserver(measure);observer.observe(list);observer.observe(row);const header=list.querySelector('header');if(header)observer.observe(header);measure();return()=>observer.disconnect();
  },[mode,team,settings.language,visible.length,pageTick,rowsPerPage]);
  const pages=Math.max(1,Math.ceil(visible.length/rowsPerPage)),page=pageTick%pages;
  const next=nextTeamMatch(data,team),rank=data.rankings.find(r=>r.team===team);
  const selected=data.matches.find(m=>m.key===settings.match)??null;
  const featured=mode==='match'?selected:next;
  const fresh=connected&&!!data.fetchedAt&&now-Date.parse(data.fetchedAt)<180000;
  const stage=(s:string)=>s==='pm'?p('Practice','אימון'):s==='qm'||s==='qual'?p('Qualification','מוקדמות'):p('Playoffs','פלייאוף');
  const Teams=({m,score=false}:{m:PitMatch;score?:boolean})=><div className="pit-alliances">{(['red','blue'] as const).map(color=><div key={color} className={`pit-alliance ${color}`}><small>{color==='red'?p('RED ALLIANCE','ברית אדומה'):p('BLUE ALLIANCE','ברית כחולה')}</small><div>{m[color].map(n=><b className={n===team?'pit-highlight':''} key={n}>{n}</b>)}</div>{score&&hasResult(m)&&<strong className="pit-score">{color==='red'?m.redScore:m.blueScore}</strong>}</div>)}</div>;
  const status=(m:PitMatch)=>hasResult(m)?p('Published result','תוצאה שפורסמה'):m.actual?p('Started · awaiting result','התחיל · ממתינים לתוצאה'):m.scheduled&&m.scheduled*1000<now?p('Awaiting update','ממתינים לעדכון'):p('Scheduled','מתוכנן');
  return <section className={`pit-screen pit-compact ${mode==='match'?'pit-detail-mode':''}`} dir={he?'rtl':'ltr'} aria-label={p('Pit display','תצוגת פיט')}>
    <header className="pit-masthead"><strong>G3 <span>6740</span></strong><div><b>{data.eventName||p('Competition','תחרות')}</b><small>{p('ONE TEAM · BUILT TOGETHER','קבוצה אחת · בונים ביחד')}</small></div><time>{new Date(now).toLocaleTimeString(he?'he-IL':'en-GB',{timeZone:data.timezone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}</time></header>
    {mode==='media'&&media.length?<div className="pit-media">{media[pageTick%media.length].type.startsWith('video/')?<video key={media[pageTick%media.length].url} src={media[pageTick%media.length].url} autoPlay muted loop playsInline/>:<img src={media[pageTick%media.length].url} alt={media[pageTick%media.length].name}/>}</div>:<>
    <div className="pit-title"><div><small>{mode==='team'?p('TEAM SPOTLIGHT','זרקור על קבוצה'):mode==='match'?p('SELECTED MATCH · NOT LIVE STATUS','משחק נבחר · אינו חיווי חי'):p('AROUND THE EVENT','לוח האירוע')}</small><h1>{mode==='team'?team:mode==='match'?selected?.label||p('Choose a match','בחרו משחק'):p('Matches & results','משחקים ותוצאות')}</h1><p>{mode==='team'?data.teams.find(t=>t.number===team)?.name||p('Event team','קבוצת האירוע'):settings.today?p('Today','היום'):p('All event days','כל ימי האירוע')}</p></div>{mode==='team'&&<div className="pit-ranking"><small>{p('EVENT RANK','דירוג באירוע')}</small><strong>{rank?`#${rank.rank}`:'—'}</strong><span>{rank?p(`of ${data.rankings.length} · ${rank.played} played`,`מתוך ${data.rankings.length} · ${rank.played} משחקים`):p('Not published','טרם פורסם')}</span></div>}</div>
    {mode==='team'&&<div className="pit-next-strip">{next?<><strong>{p('Next match without a result','המשחק הבא ללא תוצאה')}: {next.label}</strong><span>{pitTime(next.scheduled,data.timezone,settings.language)} · {p('Scheduled · delays possible','מתוכנן · ייתכנו עיכובים')}</span><span className="red">{next.red.join(' · ')}</span><span className="blue">{next.blue.join(' · ')}</span></>:<span>{all.length?p('All published competition matches have results','לכל משחקי התחרות שפורסמו יש תוצאות'):p('No matches published yet','טרם פורסמו משחקים')}</span>}</div>}
    <div className={`pit-body ${mode==='match'?'match-only':''}`}>
      {mode==='match'&&<article className="pit-feature"><small>{mode==='match'?p('MATCH DETAILS','פרטי המשחק'):p('NEXT UNFINISHED MATCH','המשחק הבא ללא תוצאה')}</small>{featured?<><div className="pit-feature-heading"><h2>{featured.label}</h2><div><b>{pitTime(featured.scheduled,data.timezone,settings.language)}</b><small>{stage(featured.stage)} · {status(featured)}</small></div></div><Teams m={featured} score/>{featured.predicted&&!hasResult(featured)&&<p>{p('Estimated','משוער')}: {pitTime(featured.predicted,data.timezone,settings.language)}</p>}<p className="pit-footnote">{hasResult(featured)?p('Alliance scores · not individual robot points','ניקוד בריתות · לא ניקוד אישי לכל רובוט'):p('Scheduled time · matches may be delayed','שעה מתוכננת · ייתכנו עיכובים')}</p></>:<div className="pit-empty">{mode==='match'?p('Select a match in display controls','בחרו משחק בניהול התצוגה'):all.length?p('All published matches have results','לכל המשחקים שפורסמו יש תוצאות'):p('No matches published yet','טרם פורסמו משחקים')}</div>}</article>}
      {mode!=='match'&&<article ref={listRef} className="pit-match-list"><header><h2>{mode==='team'?p('All team matches','כל משחקי הקבוצה'):p('Event schedule','לוח המשחקים')}</h2><span>{page+1}/{pages}</span></header>{visible.length?visible.slice(page*rowsPerPage,(page+1)*rowsPerPage).map((m,index)=><div ref={index===0?rowRef:undefined} className="pit-match-row" key={m.key}><div><b>{m.label}</b><small>{stage(m.stage)} · {pitTime(m.scheduled,data.timezone,settings.language)}</small></div><div className="pit-row-teams"><span className="red">{m.red.map(n=><b key={n} className={n===team?'pit-highlight':''}>{n}</b>)}</span><span className="blue">{m.blue.map(n=><b key={n} className={n===team?'pit-highlight':''}>{n}</b>)}</span></div><div className="pit-row-result">{hasResult(m)?<b dir="ltr"><span className="red">{m.redScore}</span> : <span className="blue">{m.blueScore}</span></b>:<small>{status(m)}</small>}</div></div>):<div className="pit-empty">{p('No published matches for this selection','אין משחקים שפורסמו לבחירה הזו')}</div>}</article>}
    </div></>}
    <footer className="pit-status"><span><i className={fresh?'fresh':''}/>{fresh?p('Updated from TBA','מעודכן מ־TBA'):p('Saved copy','עותק שמור')} · {data.fetchedAt?pitTime(Date.parse(data.fetchedAt)/1000,data.timezone,settings.language):p('Update time unavailable','זמן עדכון לא זמין')}</span><span>{settings.mode==='carousel'&&settings.paused?p('Rotation paused','הסבב מושהה'):p('Schedules and published results · not live field status','לוח ותוצאות שפורסמו · לא חיווי חי מהמגרש')}{data.warnings.length?` · ${p('Some data unavailable','חלק מהמידע לא זמין')}`:''}</span></footer>
  </section>;
}
