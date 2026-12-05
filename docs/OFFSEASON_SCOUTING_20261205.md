# Offseason scouting readiness — 5 December 2026

## Production event configured
Event key2026isios; ID4a8e35b7-2124-4c4d-81a8-02ef41c6bba0; FIRST Israel Off Season2026; Enerbox,Hadera; December6–8 per https://www.thebluealliance.com/event/2026isios . Added36 teams, copied existing REBUILT2026 schema v3 from District1 without changing field IDs, and populated active student scout names excluding QA/test/mentor roles. Additive repeatable script: backend/supabase/prepare_event_2026isios.sql. No old events, reports or attendance updated/deleted. No student assignments or messages sent.
Authenticated production UI confirms event selection and Hebrew form headings/choices/counters. Existing TBA sync called with replace:false succeeded with0 matches: schedule not published. Never invent competition matches or mix practice reports into this event.

## Focused client fixes
Offline preparation now caches the scouting form, match list, every match team list, and active scout names before registering readiness. Missing form/storage failures reject readiness; zero matches register stale, with explicit re-prepare message. Device registration errors are displayed. Zero assignments no longer claims complete coverage. Scout names fall back to cached names.
Tests: scouting-pack failure/dependency test, Hebrew rendering/unchanged values test, TypeScript passed. Synthetic browser fixture using actual ScoutingPage and IndexedDB: failed network save queued1 Hebrew report; reconnect synchronized exactly1 report with original team6740/fuel1/entry UUID and emptied queue. No production test report. This is network-failure simulation, not airplane-mode phone acceptance.

## Operational boundaries and next steps
1. Owner supplies scouting lead, six stations and backups; question pending. Do not invent assignments.
2. Once TBA publishes schedule, admin selects this event and syncs; verify six teams per match and6740 matches. Prepare each device again after schedule/assignment changes.
3. Each student installs latest APK or uses website, signs in online, selects Hebrew and this event, prepares offline pack, opens Match scouting while connected. Keep app open and signed in. Full cold restart offline is NOT guaranteed: membership/auth refresh requires network. No authentication/RLS relaxation was made.
4. Real-phone acceptance still required: prepare online, select correct match/team, disconnect, save, reconnect, verify server receipt and no duplicate. Use a separately identified practice event for drills; do not pollute real-event statistics. Never uninstall/clear storage/log out with queued reports.
5. At event: hotspot fallback; recharge devices; coordinator verifies queued reports=0 and coverage at breaks; resync schedule when changed. Pit/strategy live data needs connection; offline match collection does not provide real-time cross-device control.
6. No new charges, no Google Play submission. Store work remains paused.

## Release
Client fixes and signed APK2.8.7/code39 are being prepared; not yet claimed deployed or delivered. Production baseline remains attendance release f8ce238 until promotion evidence is added.
