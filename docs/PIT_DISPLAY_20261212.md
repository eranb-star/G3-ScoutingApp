# Public pit display — 12 December 2026

## Approved scope
Competition center → Open pit display opens controls over a full-screen public presentation. Existing /competition/display stays valid. Modes: team spotlight (home team 6740 by default), event schedule, explicit match, automatic rotation. Search event roster by number/name, show guest for two minutes or pin; restore prior mode/home after expiry. All games paginate five rows at a time. Scheduled/predicted/actual times are separate; time passing never proves play. Published alliance scores are not individual robot points. Event rank is not a world rank. Missing rankings/results are labeled unavailable.

Public screen excludes private briefings, pit work owners, student assignments and internal scouting. Those remain in Competition center. Optional local PNG/JPEG/WebP/MP4/WebM media (50 MB total) joins carousel and is saved in IndexedDB; it is not shared across devices. No robot asset required. Public QR/self-service and arbitrary audience control are not part of this release.

## Implementation
- PitScreen: shared online/offline renderer, RTL/English, fixed viewport, G3 branding, alliance colors, pagination, snapshot timestamps, stale status and explicit non-live labels.
- PitStudio: persistent per-event local settings, home/guest selection, carousel duration/pause, page stepping, language, day filter, preview, fullscreen, local media and offline preparation. Online operators publish through the existing controller lease; local edits are not silently overwritten on reconnect. Follow shared is explicit.
- pit-display-data: authenticated active, password-verified member only; existing server TBA key; bounded fetches for matches, practice, teams, rankings and event timezone. Public snapshot stored separately in command metadata, reused for one minute. On failure retains old snapshot/time. Does not mutate matches or scouting records. Full TBA keys preserve playoff set identity. This does not extend the legacy QM-only scouting importer.
- Additive pit_data/pit_settings/pit_settings_updated_at columns and lease-checked RPC; no existing role permission expansion, attendance change, deletion or modification of reports. SQL and Edge deployed through existing authenticated dashboard (connector is scoped to QA only). Legacy JWT verification remains enabled.
- Separate `pit:eventId` IndexedDB key avoids overwriting scouting snapshots or pending queue. Existing offline preparation also attempts the public pit snapshot; failure reports a retained old copy and does not cancel successful scouting preparation. Dedicated pit preparation does not claim the scouting form is prepared. Offline account identity/expiry/logout rules remain unchanged.

## Verification and release status
- TypeScript and production build passed locally.
- Executable data tests passed: guest/team filtering, zero vs missing results, practice/playoff identifiers, planned vs predicted time, limits/defaults and absent rankings.
- Isolated SQL tests passed: authorized lease holder, wrong device/event, expired lease, invalid settings, student/anonymous denial and unchanged existing active_match_id.
- Existing focused offline identity/transaction, member recovery, scouting pack and schedule tests passed.
- Browser synthetic preview: 1280×720 team spotlight, guest1690, published scores; 390×844 controls and display, saved selection reload and guest expiry. Mobile control overflow found and fixed. These are synthetic fixture data, not claimed production TBA results.
- Legacy verify-phase-1-2 static scanner was updated for the intentional new public-display architecture. Its unrelated pre-existing Work qualified-training assertion fails; no Work code changed. Required CI gates are retained, plus new data/SQL tests.
- Website build/CI, production acceptance of actual TBA snapshot and cross-device settings, and real-phone/TV offline preparation remain pending until recorded below. No APK requested/built for this release.

## Operator instructions
Choose event in Competition center, open Pit display, choose team/mode and Show screen. For remote control, use the same event on both devices; Publish sends settings to connected displays, Hand over releases control. Local media must be added on the laptop that displays it. Prepare every device separately while connected and wait for the result. Test reopening that same browser without network. Offline cannot receive new results or remote control commands; it shows the saved copy and local controls. Save any scouting report before leaving the offline workspace. Physical TV legibility, device storage persistence and actual venue networking require on-device acceptance.
