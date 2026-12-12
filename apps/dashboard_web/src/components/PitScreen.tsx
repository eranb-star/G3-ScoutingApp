import { useEffect, useRef, useState } from 'react';
import { eventDay, hasResult, nextTeamMatch, pitTime, teamMatches, type PitData, type PitMatch, type PitSettings } from '../lib/pitDisplay';
import './pitScreen.css';

export default function PitScreen({data,settings,connected,syncStatus,step=0,media=[],onSelectTeam}:{data:PitData;settings:PitSettings;connected:boolean;syncStatus?:string;step?:number;onSelectTeam?:(team:number)=>void;media?:{url:string;type:string;name:string}[]}) {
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
  const rankingMode=mode==='event'&&settings.eventView==='rankings';
  const scrollRankings=rankingMode&&settings.rankingLayout==='scroll';
  const rankings=[...data.rankings].sort((a,b)=>a.rank-b.rank||a.team-b.team);
  const all=mode==='team'?teamMatches(data,team):data.matches;
  const visible=settings.today?all.filter(m=>m.scheduled!==null&&eventDay(m.scheduled,data.timezone)===eventDay(now/1000,data.timezone)):all;
  const rowCount=rankingMode?rankings.length:visible.length;
  const listRef=useRef<HTMLElement>(null),rowRef=useRef<HTMLDivElement>(null);
  const [rowsPerPage,setRowsPerPage]=useState(1),[rankColumns,setRankColumns]=useState(1);
  useEffect(()=>{if(listRef.current)listRef.current.scrollTop=0;},[scrollRankings,pageTick]);
  useEffect(()=>{
    const list=listRef.current,row=rowRef.current;if(!list||!row)return;
    const measure=()=>{const header=list.querySelector('header');const available=list.clientHeight-(header?.getBoundingClientRect().height??0)-2;const rowHeight=list.querySelector('.pit-match-row')?.getBoundingClientRect().height;if(!rowHeight)return;const columns=rankingMode&&!scrollRankings?(list.clientWidth>=1650?3:list.clientWidth>=1100?2:1):1;setRankColumns(columns);setRowsPerPage(Math.max(1,Math.min(rankingMode?20:10,Math.floor(available/Math.max(1,rowHeight))))*columns);};
    const observer=new ResizeObserver(measure);observer.observe(list);observer.observe(row);const header=list.querySelector('header');if(header)observer.observe(header);measure();return()=>observer.disconnect();
  },[mode,rankingMode,scrollRankings,team,settings.language,rowCount,pageTick,rowsPerPage,rankColumns]);
  const pages=Math.max(1,Math.ceil(rowCount/rowsPerPage)),page=pageTick%pages;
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
    <div className="pit-title"><div><small>{mode==='team'?p('TEAM SPOTLIGHT','זרקור על קבוצה'):mode==='match'?p('SELECTED MATCH · NOT LIVE STATUS','משחק נבחר · אינו חיווי חי'):p('AROUND THE EVENT','לוח האירוע')}</small><h1>{mode==='team'?team:mode==='match'?selected?.label||p('Choose a match','בחרו משחק'):rankingMode?p('Team rankings','דירוג הקבוצות'):p('Matches & results','משחקים ותוצאות')}</h1><p>{mode==='team'?data.teams.find(t=>t.number===team)?.name||p('Event team','קבוצת האירוע'):rankingMode?p('Event qualification rankings · TBA','דירוג מוקדמות באירוע · TBA'):settings.today?p('Today','היום'):p('All event days','כל ימי האירוע')}</p></div>{mode==='team'&&<div className="pit-ranking"><small>{p('EVENT RANK','דירוג באירוע')}</small><strong>{rank?`#${rank.rank}`:'—'}</strong><span>{rank?p(`of ${data.rankings.length} · ${rank.played} played`,`מתוך ${data.rankings.length} · ${rank.played} משחקים`):p('Not published','טרם פורסם')}</span></div>}</div>
    {mode==='team'&&<div className="pit-next-strip">{next?<><strong>{p('Next match without a result','המשחק הבא ללא תוצאה')}: {next.label}</strong><span>{pitTime(next.scheduled,data.timezone,settings.language)} · {p('Scheduled · delays possible','מתוכנן · ייתכנו עיכובים')}</span><span className="red">{next.red.join(' · ')}</span><span className="blue">{next.blue.join(' · ')}</span></>:<span>{all.length?p('All published competition matches have results','לכל משחקי התחרות שפורסמו יש תוצאות'):p('No matches published yet','טרם פורסמו משחקים')}</span>}</div>}
    <div className={`pit-body ${mode==='match'?'match-only':''}`}>
      {mode==='match'&&<article className="pit-feature"><small>{mode==='match'?p('MATCH DETAILS','פרטי המשחק'):p('NEXT UNFINISHED MATCH','המשחק הבא ללא תוצאה')}</small>{featured?<><div className="pit-feature-heading"><h2>{featured.label}</h2><div><b>{pitTime(featured.scheduled,data.timezone,settings.language)}</b><small>{stage(featured.stage)} · {status(featured)}</small></div></div><Teams m={featured} score/>{featured.predicted&&!hasResult(featured)&&<p>{p('Estimated','משוער')}: {pitTime(featured.predicted,data.timezone,settings.language)}</p>}<p className="pit-footnote">{hasResult(featured)?p('Alliance scores · not individual robot points','ניקוד בריתות · לא ניקוד אישי לכל רובוט'):p('Scheduled time · matches may be delayed','שעה מתוכננת · ייתכנו עיכובים')}</p></>:<div className="pit-empty">{mode==='match'?p('Select a match in display controls','בחרו משחק בניהול התצוגה'):all.length?p('All published matches have results','לכל המשחקים שפורסמו יש תוצאות'):p('No matches published yet','טרם פורסמו משחקים')}</div>}</article>}
      {rankingMode&&<article ref={listRef} className={'pit-match-list pit-rank-list '+(scrollRankings?'pit-rank-scroll':'')} tabIndex={scrollRankings?0:undefined} aria-label={scrollRankings?p('Team rankings · scroll to see all teams','דירוג הקבוצות · גללו לכל הקבוצות'):p('Team rankings','דירוג הקבוצות')}>
        <header><div><h2>{p('Qualification rankings','דירוג מוקדמות')}</h2>{onSelectTeam&&<small className="pit-rank-hint">{p('Select a team for matches & results','לחצו על קבוצה למשחקים ותוצאות')}</small>}</div><span>{scrollRankings?rankings.length+p(' teams · scroll',' קבוצות · גלילה'):(page+1)+'/'+pages}</span></header>
        {rankings.length?<div className="pit-rank-columns" style={{gridTemplateColumns:'repeat('+(scrollRankings?1:rankColumns)+',minmax(0,1fr))'}}>{Array.from({length:scrollRankings?1:rankColumns},(_,column)=>{
          const perColumn=Math.max(1,Math.floor(rowsPerPage/rankColumns));
          const rows=scrollRankings?rankings:rankings.slice(page*rowsPerPage+column*perColumn,page*rowsPerPage+(column+1)*perColumn);
          return <div className="pit-rank-column" key={column}>{rows.map((r,index)=><div ref={column===0&&index===0?rowRef:undefined} key={r.team} role={onSelectTeam?'button':undefined} tabIndex={onSelectTeam?0:undefined} aria-label={onSelectTeam?p('Show matches and results for team '+r.team,'הצגת משחקים ותוצאות של קבוצה '+r.team):undefined} onClick={()=>onSelectTeam?.(r.team)} onKeyDown={e=>{if(onSelectTeam&&(e.key==='Enter'||e.key===' ')){e.preventDefault();onSelectTeam(r.team);}}} className={'pit-match-row pit-rank-row '+(r.team===team?'pit-rank-selected':'')}>
            <strong>#{r.rank}</strong><div><b>{r.team}</b><span className="pit-rank-name" title={data.teams.find(t=>t.number===r.team)?.name}>{data.teams.find(t=>t.number===r.team)?.name||p('Team','קבוצה')}</span></div>
            <span title="Ranking Score"><b dir="ltr">{typeof r.rankingScore==='number'&&Number.isFinite(r.rankingScore)?r.rankingScore.toFixed(2):'—'}</b><small>RS</small></span>
            <span title="Total Ranking Points"><b dir="ltr">{typeof r.totalRankingPoints==='number'&&Number.isFinite(r.totalRankingPoints)?r.totalRankingPoints:'—'}</b><small>{p('Total RP','סה״כ RP')}</small></span>
            <span>{r.played}<small>{p('played','משחקים')}</small></span>
          </div>)}</div>;
        })}</div>:<div className="pit-empty">{p('Rankings have not been published or are not in this saved copy. Refresh online.','הדירוג טרם פורסם או אינו בעותק השמור. עדכנו כשיש אינטרנט.')}</div>}
      </article>}
      {mode!=='match'&&!rankingMode&&<article ref={listRef} className="pit-match-list"><header><h2>{mode==='team'?p('All team matches','כל משחקי הקבוצה'):p('Event schedule','לוח המשחקים')}</h2><span>{page+1}/{pages}</span></header>{visible.length?visible.slice(page*rowsPerPage,(page+1)*rowsPerPage).map((m,index)=><div ref={index===0?rowRef:undefined} className="pit-match-row" key={m.key}><div><b>{m.label}</b><small>{stage(m.stage)} · {pitTime(m.scheduled,data.timezone,settings.language)}</small></div><div className="pit-row-teams"><span className="red">{m.red.map(n=><b key={n} className={n===team?'pit-highlight':''}>{n}</b>)}</span><span className="blue">{m.blue.map(n=><b key={n} className={n===team?'pit-highlight':''}>{n}</b>)}</span></div><div className="pit-row-result">{hasResult(m)?<b dir="ltr"><span className="red">{m.redScore}</span> : <span className="blue">{m.blueScore}</span></b>:<small>{status(m)}</small>}</div></div>):<div className="pit-empty">{p('No published matches for this selection','אין משחקים שפורסמו לבחירה הזו')}</div>}</article>}
    </div></>}
    <footer className="pit-status"><span><i className={fresh?'fresh':''}/>{syncStatus||(!navigator.onLine?p('Offline · saved copy','ללא אינטרנט · עותק שמור'):fresh?p('Updated from TBA','מעודכן מ־TBA'):p('Saved copy · waiting for update','עותק שמור · ממתין לעדכון'))} · {p('Last data sync: ','סנכרון נתונים אחרון: ')} {data.fetchedAt?pitTime(Date.parse(data.fetchedAt)/1000,data.timezone,settings.language):p('Update time unavailable','זמן עדכון לא זמין')}</span><span>{settings.mode==='carousel'&&settings.paused?p('Rotation paused','הסבב מושהה'):p('Schedules and published results · not live field status','לוח ותוצאות שפורסמו · לא חיווי חי מהמגרש')}{data.warnings.length?` · ${p('Some data unavailable','חלק מהמידע לא זמין')}`:''}</span></footer>
  </section>;
}
