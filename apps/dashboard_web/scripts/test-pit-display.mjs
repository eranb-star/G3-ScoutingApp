import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{build}=createRequire(require.resolve('vite'))('esbuild');
async function load(path){const r=await build({entryPoints:[path],bundle:true,write:false,platform:'node',format:'cjs'}),m={exports:{}};new Function('module','exports',r.outputFiles[0].text)(m,m.exports);return m.exports;}
const p=await load('src/lib/pitDisplay.ts'),n=await load('../../backend/supabase/functions/pit-display-data/normalize.ts');
const raw=(key,stage,score,time=100)=>({key,comp_level:stage,match_number:1,set_number:1,time,predicted_time:120,actual_time:null,alliances:{red:{team_keys:['frc6740','frc1','frc2'],score},blue:{team_keys:['frc3','frc4','frc5'],score:score===-1?-1:0}}});
const matches=n.normalizeMatches([raw('event_qm1','qm',0),raw('event_sf1m1','sf',-1,200),raw('event_sf2m1','sf',null,210),raw('event_pm1','pm',-1,50),raw('event_qm1','qm',0)]);
assert.equal(matches.length,4);assert.equal(matches[0].stage,'pm');assert.equal(matches[1].scheduled,100);assert.equal(matches[1].predicted,120);
assert.equal(p.hasResult(matches[1]),true,'0-0 is a published result');assert.equal(p.hasResult(matches[2]),false);assert.equal(n.score(-1),null);assert.equal(n.score(null),null);
assert.equal(new Set(matches.map(m=>m.key)).size,4,'playoff sets stay separate');
const data={matches,rankings:[],teams:[]};assert.equal(p.teamMatches(data,6740).length,4);assert.equal(p.teamMatches(data,999).length,0);assert.equal(p.nextTeamMatch(data,6740).key,'event_sf1m1','practice without results does not block competition matches');
assert.deepEqual(n.normalizeRankings(null),[]);assert.deepEqual(n.normalizeRankings({rankings:[{team_key:'frc6740',rank:2,matches_played:5}]}),[{team:6740,rank:2,played:5,rankingScore:null,totalRankingPoints:null}]);
assert.equal(p.normalizeSettings({seconds:1}).seconds,10);assert.equal(p.normalizeSettings({seconds:900}).seconds,60);assert.deepEqual(p.normalizeSettings({cards:[]}).cards,['team']);
assert.match(p.pitTime(1796626800,'Asia/Jerusalem','en'),/\d{2}:\d{2}/);
assert.equal(p.fallbackPitData({event_id:'e',matches:[{id:'id',match_type:'qm',match_number:1,result:{red_score:-1,blue_score:-1}}]}).matches[0].redScore,null);
console.log('PASS: team selection, unpublished/zero scores, practice/playoff identities, distinct time semantics, settings limits and missing rankings.');

assert.equal(p.normalizeSettings({mode:'event',eventView:'rankings'}).eventView,'rankings');
assert.equal(p.normalizeSettings({eventView:'unknown'}).eventView,'schedule');
assert.equal(p.normalizeSettings({mode:'event',eventView:'rankings'}).mode,'event','rankings remain compatible with the existing shared-settings RPC');

const ranked={sort_order_info:[{name:'Avg Match'},{name:'Ranking Score'}],extra_stats_info:[{name:'Other'},{name:'Total Ranking Points'}],rankings:[{team_key:'frc6740',rank:27,matches_played:9,sort_orders:[194.44,1.56],extra_stats:[999,14]},{team_key:'frc1',rank:28,matches_played:9,sort_orders:[9,0],extra_stats:[3,0]}]};
assert.deepEqual(n.normalizeRankings(ranked).map(r=>[r.rankingScore,r.totalRankingPoints]),[[1.56,14],[0,0]]);
ranked.rankings[0].sort_orders[1]=NaN;ranked.rankings[0].extra_stats[1]=-1;
assert.equal(n.normalizeRankings(ranked)[0].rankingScore,null);assert.equal(n.normalizeRankings(ranked)[0].totalRankingPoints,null);
assert.equal(p.normalizeSettings({rankingLayout:'invalid'}).rankingLayout,'auto');
assert.equal(p.normalizeSettings({rankingLayout:'scroll'}).rankingLayout,'scroll');assert.equal(p.normalizeSettings({rankingLayout:'columns'}).rankingLayout,'columns');
console.log('PASS: metadata-based RS/RP including zero, absent/invalid values, no rounded-total inference, layout compatibility.');
