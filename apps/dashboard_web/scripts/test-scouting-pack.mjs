import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{build}=createRequire(require.resolve('vite'))('esbuild');
const result=await build({stdin:{contents:"export {cacheScoutingPack} from './src/lib/scoutingPack';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',plugins:[{name:'storage',setup(b){b.onResolve({filter:/offlineDb$/},()=>({path:'store',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:`export const cacheTemplate=(...a)=>globalThis.store('form',a);export const cacheMatches=(...a)=>globalThis.store('matches',a);export const cacheMatchTeams=(...a)=>globalThis.store('teams',a);export const cacheScouts=(...a)=>globalThis.store('scouts',a);`}));}}]});
const module={exports:{}};new Function('module','exports',result.outputFiles[0].text)(module,module.exports);const {cacheScoutingPack}=module.exports;
let calls=[];globalThis.store=async(kind,args)=>calls.push([kind,args]);
await assert.rejects(cacheScoutingPack('e',null,[],[]));assert.equal(calls.length,0);
const schema={phases:[{id:'auto'}]},matches=[{id:'m1',red_teams:[6740,1,2],blue_teams:[3,4,5]},{id:'m2',red_teams:[1,1,0],blue_teams:null}];
await cacheScoutingPack('e',schema,matches,[{name:'Scout',is_active:true},{name:'Inactive',is_active:false}]);
assert.deepEqual(calls.map(c=>c[0]),['form','matches','scouts','teams','teams']);
assert.deepEqual(calls[3][1],['m1',[6740,1,2,3,4,5]]);assert.deepEqual(calls[4][1],['m2',[1]]);assert.equal(calls[2][1][1].length,1);
for(const failure of ['form','matches','scouts','teams']){globalThis.store=async kind=>{if(kind===failure)throw Error('disk full')};await assert.rejects(cacheScoutingPack('e',schema,matches,[]),/disk full/);}
console.log('PASS: complete scouting dependencies, all match teams, inactive names excluded, missing form/storage failures reject readiness.');
