import { scheduleInstant } from './competitionSchedule';

export type PitMatch = { key:string; label:string; stage:string; scheduled:number|null; predicted:number|null; actual:number|null; red:number[]; blue:number[]; redScore:number|null; blueScore:number|null };
export type PitData = { eventId:string; eventName:string; timezone:string; fetchedAt:string; teams:{number:number;name:string}[]; matches:PitMatch[]; rankings:{team:number;rank:number;played:number;rankingScore?:number|null;totalRankingPoints?:number|null}[]; warnings:string[] };
export type PitSettings = { rankingLayout?:'auto'|'scroll'|'columns'; eventView?:'schedule'|'rankings'; home:number; mode:'team'|'event'|'match'|'carousel'; team:number; match:string; seconds:number; guestUntil:number|null; returnMode?:'team'|'event'|'match'|'carousel'; pinned:boolean; paused:boolean; language:'he'|'en'; today:boolean; cards:('team'|'event'|'match')[] };
export const defaultPitSettings: PitSettings = {home:6740,mode:'team',team:6740,match:'',seconds:20,guestUntil:null,pinned:false,paused:false,language:'he',today:false,cards:['team','event']};
export function normalizeSettings(value:Partial<PitSettings>|null):PitSettings {
  const s={...defaultPitSettings,...value};
  s.eventView=s.eventView==='rankings'?'rankings':'schedule';
  s.rankingLayout=s.rankingLayout==='scroll'||s.rankingLayout==='columns'?s.rankingLayout:'auto';
  s.mode=['team','event','match','carousel'].includes(s.mode)?s.mode:'team';
  s.home=Number.isInteger(s.home)&&s.home>0?s.home:6740;
  s.team=Number.isInteger(s.team)&&s.team>0?s.team:s.home;
  s.seconds=Math.max(10,Math.min(60,Number(s.seconds)||20));
  s.language=s.language==='en'?'en':'he';
  s.cards=Array.isArray(s.cards)?[...new Set(s.cards.filter(c=>['team','event','match'].includes(c)))]:['team','event'];
  if(!s.cards.length)s.cards=['team'];
  return s;
}
export const hasResult=(m:PitMatch)=>m.redScore!==null&&m.blueScore!==null&&m.redScore>=0&&m.blueScore>=0;
export const teamMatches=(data:PitData,team:number)=>data.matches.filter(m=>m.red.includes(team)||m.blue.includes(team));
export const nextTeamMatch=(data:PitData,team:number)=>{const all=teamMatches(data,team),competition=all.filter(m=>m.stage!=='pm');return (competition.length?competition:all).find(m=>!hasResult(m))??null;};
export function pitTime(seconds:number|null,zone='Asia/Jerusalem',language='he') {
  if(seconds===null)return '—';
  try{return new Intl.DateTimeFormat(language==='he'?'he-IL':'en-GB',{timeZone:zone,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(seconds*1000);}catch{return '—';}
}
export function eventDay(seconds:number,zone:string){return new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(seconds*1000);}
export function fallbackPitData(snapshot:any):PitData {
  const matches:PitMatch[]=(snapshot?.matches??[]).map((m:any)=>({key:m.match_key||m.id,label:`${m.match_type==='qual'?'QM':String(m.match_type||'M').toUpperCase()}${m.match_number??''}`,stage:m.match_type||'',scheduled:(scheduleInstant(m.scheduled_time)??0)/1000||null,predicted:null,actual:null,red:m.red_teams??[],blue:m.blue_teams??[],redScore:typeof m.result?.red_score==='number'&&m.result.red_score>=0?m.result.red_score:null,blueScore:typeof m.result?.blue_score==='number'&&m.result.blue_score>=0?m.result.blue_score:null}));
  return {eventId:snapshot?.event_id||'',eventName:snapshot?.event?.name||'',timezone:'Asia/Jerusalem',fetchedAt:snapshot?.cached_at||'',teams:[...new Set<number>(matches.flatMap(m=>[...m.red,...m.blue]))].sort((a,b)=>a-b).map(number=>({number,name:''})),matches,rankings:[],warnings:['schedule_only']};
}
export function readPitSettings(eventId:string):PitSettings {try{return normalizeSettings(JSON.parse(localStorage.getItem(`g3_pit_settings_${eventId}`)||'null'));}catch{return {...defaultPitSettings};}}
export function savePitSettings(eventId:string,settings:PitSettings){localStorage.setItem(`g3_pit_settings_${eventId}`,JSON.stringify(normalizeSettings(settings)));window.dispatchEvent(new Event('g3-pit-settings'));}
