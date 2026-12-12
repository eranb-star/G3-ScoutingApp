export const score=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
const seconds=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>0?v:null;
const numbers=(keys:unknown)=>Array.isArray(keys)?keys.map(k=>Number(String(k).replace(/^frc/,''))).filter(n=>Number.isInteger(n)&&n>0):[];
export function normalizeMatches(rows:any[]){
  const unique=new Map<string,any>();
  for(const m of rows){
    if(typeof m.key!=='string'||!['pm','qm','ef','qf','sf','f'].includes(m.comp_level))continue;
    const stage=m.comp_level,key=m.key;
    unique.set(key,{key,label:key.split('_').slice(1).join('_').toUpperCase(),stage,scheduled:seconds(m.time),predicted:seconds(m.predicted_time),actual:seconds(m.actual_time),red:numbers(m.alliances?.red?.team_keys),blue:numbers(m.alliances?.blue?.team_keys),redScore:score(m.alliances?.red?.score),blueScore:score(m.alliances?.blue?.score)});
  }
  const stages=['pm','qm','ef','qf','sf','f'];
  return [...unique.values()].sort((a,b)=>(a.scheduled??Infinity)-(b.scheduled??Infinity)||stages.indexOf(a.stage)-stages.indexOf(b.stage)||a.key.localeCompare(b.key,undefined,{numeric:true}));
}
export function normalizeRankings(payload:any){
  // Match year-specific metadata, never positions or rounded RS * games.
  const metric=(row:any,name:string)=>{
    for(const [info,values] of [['sort_order_info','sort_orders'],['extra_stats_info','extra_stats']]){
      const index=Array.isArray(payload?.[info])?payload[info].findIndex((field:any)=>String(field?.name??'').toLowerCase().replace(/[^a-z]/g,'')===name):-1;
      if(index>=0)return score(row[values]?.[index]);
    }
    return null;
  };
  return (Array.isArray(payload?.rankings)?payload.rankings:[]).filter((r:any)=>Number.isInteger(r.rank)&&r.rank>0&&/^frc\d+$/.test(r.team_key)).map((r:any)=>({team:Number(r.team_key.slice(3)),rank:r.rank,played:Number.isInteger(r.matches_played)?r.matches_played:0,rankingScore:metric(r,'rankingscore'),totalRankingPoints:metric(r,'totalrankingpoints')}));
}
