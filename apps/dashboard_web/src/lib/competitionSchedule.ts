export type ScheduleMatch={id:string;match_type:string|null;match_number:number|null;scheduled_time:string|null;red_teams:number[]|null;blue_teams:number[]|null};
// TBA writes UTC to the legacy timestamp-without-time-zone column.
export function scheduleInstant(v:string|null){if(!v)return null;const n=v.trim().replace(' ','T'),t=Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(n)?n:n+'Z');return Number.isFinite(t)?t:null;}
export function scheduleTime(v:string|null){const t=scheduleInstant(v);return t===null?'—':new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jerusalem',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(t);}
export function selectedMatch<T extends ScheduleMatch>(m:T[],id:string|null):T|null{return m.find(x=>x.id===id)??null;}
export function scheduleLabel(m:ScheduleMatch){return (m.match_type?.toUpperCase()==='QUAL'?'QM':m.match_type?.toUpperCase()||'M')+(m.match_number??'?');}
