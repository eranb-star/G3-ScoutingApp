import {cacheTemplate,cacheMatches,cacheMatchTeams,cacheScouts} from './offlineDb';

// Only report readiness after every scouting dependency is durably stored.
export async function cacheScoutingPack(eventId:string,schema:unknown,matches:any[],scouts:any[]) {
  if(!eventId || !schema || !Array.isArray((schema as any).phases) || !(schema as any).phases.length) throw new Error('Missing scouting form');
  await cacheTemplate(eventId,schema);
  await cacheMatches(eventId,matches);
  await cacheScouts(eventId,scouts.filter(s=>s.is_active!==false));
  for(const match of matches){
    const teams=[...new Set([...(match.red_teams??[]),...(match.blue_teams??[])].map(Number).filter(n=>Number.isInteger(n)&&n>0))];
    await cacheMatchTeams(match.id,teams);
  }
}
