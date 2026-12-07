import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{build}=createRequire(require.resolve('vite'))('esbuild');
const r=await build({entryPoints:['src/lib/competitionSchedule.ts'],bundle:true,write:false,platform:'node',format:'cjs'}),m={exports:{}};new Function('module','exports',r.outputFiles[0].text)(m,m.exports);
const {scheduleInstant,scheduleTime,selectedMatch}=m.exports;
for(const tz of ['UTC','Asia/Jerusalem','America/New_York']){process.env.TZ=tz;assert.equal(scheduleInstant('2026-12-07T08:10:00'),Date.parse('2026-12-07T08:10:00Z'));assert.match(scheduleTime('2026-12-07T08:10:00'),/10:10/);assert.equal(scheduleInstant('2026-12-07T10:10:00+02:00'),Date.parse('2026-12-07T08:10:00Z'));}
assert.equal(scheduleInstant(null),null);assert.equal(scheduleInstant('invalid'),null);
const matches=[{id:'pm1'},{id:'pm6'}];assert.equal(selectedMatch(matches,null),null);assert.equal(selectedMatch(matches,'missing'),null);assert.equal(selectedMatch(matches,'pm6'),matches[1]);
console.log('PASS: UTC/Israel timestamps and explicit-only selection.');
