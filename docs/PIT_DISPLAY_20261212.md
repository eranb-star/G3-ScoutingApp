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

## Release handoff — 12 December, 15:35 Israel
Source a416adb + 89bb7c3 + 2716da1; isolated release30348803dfe7aab9c1226c3cd3f655a4d5911cf0. CI445 passed: https://github.com/eranb-star/G3-ScoutingApp/actions/runs/48980217763 . Preview A5yDv5ofuvWgwz5QTzbkZifPotXA is Ready. Production promotion initiated and stopped at Vercel Verify Your Identity (authenticator code); production UI is NOT yet updated. Resume that exact dialog, verify rebuild/current production, then authenticated actual TBA results/rankings, shared publish/follow and offline preparation/reopen acceptance. Previous button after automatic rotation verified in browser: page2/3 to1/3 after pause. No APK. Public TBA API v3 specification confirms separate /matches/practice endpoint.

## Production acceptance — 12 December, 15:38–15:41 Israel
Production rebuild 9VZ3EECc7uX6htCnjcAx1AnzcEUG is Ready, aliased to g3-6740.com, from release3034880. This supersedes the pending-authentication handoff above.
- Authenticated production browser loaded actual TBA data for2026isios:36 teams,75 matches (including playoffs),36 rankings.6740 showed rank27/36 and9 qualification games;1690/Orbit rank1/36. Published scores visible (e.g.6740 QM2 red384/blue53;1690 QM6 red502/blue140). Practice rows with missing results remained explicitly without a score.
- Search by number1690 and nameOrbit, guest selection, team-specific schedule and playoff pages passed. Full-screen1280x720 rendered without page scrolling; no private briefing/assignment information on display.
- Publish returned success. A second tab displayed selected1690, then Follow shared displayed restored6740. Controller released afterwards. Both tabs share the same browser/device; this is not independent physical-device acceptance.
- Prepare pit offline reported36 teams,75 matches,36 rankings,0 media saved. Reload, open prepared competition from Competition center, choose Pit display: saved results/ranks appeared with saved-copy timestamp. Offline local searchOrbit/selection1690 passed. After another reload and reopening the prepared workspace, selection and data remained. Returned browser to normal online mode and left public display following home6740.
- This production test deliberately used the isolated local workspace while the browser still had network connectivity. It verifies preparation/persistence/local rendering, not physical airplane-mode cold start. Prior isolated server503/reload tests for the underlying shell remain in OFFLINE_COMPETITION_REOPEN_20261212.md. Actual phone airplane mode, TV legibility and separate-device remote control remain physical acceptance tasks.
- No production scouting report or attendance record submitted/edited. Public snapshot and display settings only were updated. No APK built.

## Focused usability correction — 12 December
User reported invisible search results, unwanted automatic paging and hidden navigation. Controls used flex children that could shrink the results list to zero; list/controls now retain their height. Trimmed number/name search selects and displays a team in one click, pinned until changed (no default two-minute expiry). Team/event/match modes no longer run a paging timer even with older saved paused=false settings. Only explicit carousel rotates. Persistent pink toolbar exposes Competition center, Choose team/settings, Previous page and Next page. No backend or stored attendance/scouting changes. TypeScript passed; data tests passed; synthetic browser number/name selection, page2 held beyond20 seconds, next/previous and390x844 search/display screenshots checked. Deployment pending.

Usability fix released: source1ae0963+b21ba36, isolatedf6be534. CI447 passed; production8AXnyYVSRaZ8ekV3q5FUjvKAqa71 Ready on g3-6740.com. Actual production search1690 -> Orbit, next2/3 -> previous1/3, return Competition center passed. Synthetic manual page2 remained unchanged for several minutes. Refresh online and repeat offline preparation per device to cache the new interface.

## Offline pit verification — 12 December 2026, 16:02–16:05 Israel
Tested current released UI in an isolated localhost fixture with actual OfflineCompetitionBoundary, PitStudio/PitScreen, IndexedDB and public service worker, synthetic data and mocked online service. Prepared shell, competition and pit caches, then configured the server to return503 for every request. Cold reload still opened cached application; entered prepared local competition and Pit display. Passed: trimmed name search Orbit, number6740, explicit no-results message, immediate pinned team selection, Previous at page1 followed by Next to2/3, Previous back, return to local competition, second reload preserving selected1690, and reselection6740. Browser viewport390x844 screenshots checked search list and persistent four-button toolbar;360x640 all four buttons visible within viewport and clicked successfully. No report submission or production data mutation. This exercises a server-unavailable cold reload, not Android/iOS physical airplane mode or virtual-keyboard behavior. Existing production build remainsf6be534; no code fix or redeployment required by these checks. Real phones should prepare with internet and test one airplane-mode reopening before the event.

## Adaptive match row correction — 12 December
Owner screenshot showed row overlap and clipping. Replaced forced five compressed flex rows with natural-height rows and ResizeObserver page capacity based on actual list/header/row size. Row content keeps explicit line-height and spacing; no shrinking below content. Short viewports compact headings; oversized feature content can scroll rather than clip. Synthetic checks1144x600,390x844 and760x440: whole rows, list scrollHeight equals clientHeight, repeated next pages and resizing retain correct capacity. Source tests/CI/release status recorded in checkpoint.

Adaptive row release: source983b49c, isolated912f6f1, TypeScript passed, CI448 passed48983747134, Vercel preview6J9mbDzU1ZoFrBNzc9ZYzdWmctHm Ready. Promotion requires owner OTP at Verify Your Identity; production acceptance pending.

Adaptive row production acceptance16:16 Israel: owner verified; ECR9q34hytsaa4kbE1JihdHghFmM Ready on g3-6740.com,912f6f1. Actual6740 PM6/QM2 and QM11/QM18, five-digit team numbers, screenshot1144x600 and390x844 verified. List client/scroll329/329 desktop and297/297 mobile; individual row client/scroll107/107 and87/87 respectively. Manual next1/7->2/7 works. No production attendance/scouting changes.

## Compact schedule-first layout — 12 December 2026

Owner requested more matches in fullscreen and adaptation to window/phone. Team spotlight now uses a compact identity/rank header, thin next-match status strip, and full-width schedule; the oversized empty next-match card is removed. Measured pagination allows up to10 natural-height rows. Match-detail mode remains available. Same renderer serves saved offline data; storage/auth/data paths are unchanged.

Local TypeScript passed. Internal-browser synthetic saved-data checks:1920x1080 shows9 rows,1144x600 shows3,390x844 shows5; list content fits without overlap and mobile next/previous works. Counts depend on actual content and available height. Physical phone/fullscreen hardware acceptance is not claimed. Production release pending.

Production acceptance: Source cbea7f8; isolated release643a025. Compact header/rank, full-width schedule and thin next-match status replace oversized team feature/empty card. Adaptive natural-height pagination up to10 rows. TypeScript and CI449 passed (https://github.com/eranb-star/G3-ScoutingApp/actions/runs/48985752280). Production5cJnYdFRefEBkNqoTgBwx4ifP6hS Ready on g3-6740.com. Actual6740/TBA production acceptance:1920x1080 shows9 games,1144x600 shows3,390x844 shows5, mobile next page2/3 works. Row/list scroll and client dimensions match; five-digit team numbers fit. Same renderer used for saved offline data; no storage/auth/backend/attendance changes and no APK. Refresh online and reprepare offline devices to cache the new shell. Physical phone/TV acceptance remains separate.

## Rankings and explicit display control — 12 December 2026

Added Team rankings to the display-mode selector (above team search): rank-sorted place, team/name, played count, selected-team highlight, adaptive manual pages, missing-data message, and shared saved-data renderer. Persisted as event mode plus eventView=rankings, compatible with the existing validated settings RPC; no schema/permission changes.

Controls now distinguish local control and receiving shared settings, show last published timestamp, explicit no-settings/network-failure feedback and a publish success explanation. Publish targets online followers for the same event, not local-only screens; no individual delivery acknowledgement is claimed. Release control is renamed and placed under advanced controls, with two-minute expiry explanation. Manual paging/media remain local. Concurrent local edits prevent an in-flight settings fetch from overwriting the newer selection. Status messages scroll into view.

TypeScript and focused pit data/settings tests passed. Isolated browser mocked-service acceptance: no shared settings, ranking publish, local mode change, follow restoring published rankings, release, explicit fetch failure and saved local-only ranking display at390x844. No production attendance/scouting changes. Physical independent-device/airplane-mode acceptance remains separate. Deployment pending.

## Pit rankings and control clarity awaiting publication — 12 December 2026

Source3e858d9; isolated releaseb51d2aa. TypeScript, focused pit tests and synthetic browser publish/follow/release/failure/mobile/local-only rankings passed. CI450 passed (https://github.com/eranb-star/G3-ScoutingApp/actions/runs/48987935469), preview6qnQcJZJQ1nZYK8HxcNGDvn8L2cC Ready. Production promotion is blocked only by Vercel Verify Your Identity in internal tab2. Resume after owner OTP; verify production rebuild/current, actual36-team ranking table/paging, and shared controls. Production remains643a025 until completion. No database/permission/attendance changes; no APK. Details in PIT_DISPLAY_20261212.md.

## Pit rankings and control clarity deployed — 12 December 2026

Source3e858d9; isolated releaseb51d2aa. CI450 passed (https://github.com/eranb-star/G3-ScoutingApp/actions/runs/48987935469). Owner verified; Production SykguHK4NQsbQgV99G3B3Y3mqNFt Ready on g3-6740.com. Actual TBA36-team ranking table, next page, successful publish receipt, local change then Follow restoring published rankings and clear receipt verified. Restored shared team6740 display and released control; local preview left on rankings. Mobile390x844 shows8 ranking rows without overflow (list580/580). Prior synthetic missing-shared/network-failure/local-only checks and TypeScript passed. No database/permission/attendance changes, no APK. Refresh online and repeat preparation for updated offline shell. Independent physical-device/airplane-mode acceptance remains separate. See PIT_DISPLAY_20261212.md.

## Responsive ranking columns — 12 December 2026

Ranking-only layout now uses3 columns at list width1400+,2 at800+,1 below; measured height sets rows per column. Read down each column then across (right-to-left Hebrew, left-to-right English). Compact64px rows preserve team number, rank, played count and two-line name with full-name title. Selected-team highlight retained. Match schedule layout, shared settings and offline storage unchanged.

TypeScript passed. Synthetic saved/local-only36-team browser check:1920x1080 all36 in3x12 with rank ranges1–12/13–24/25–36 and correct RTL column positions;1144x600 two columns of4, next page starts9;390x844 one column of8. All list scrollHeight/clientHeight equal, no overlapping rows. Production publication pending; no new APK.

## Ranking columns awaiting Vercel verification — 12 December 2026

Sourcef86d4a3; isolated release1d6fc8f. TypeScript and synthetic local-only36-team checks passed:1920x1080 three columns of12, all36 in one page;1144x600 two columns of4 and next starts9;390x844 one column of8. Correct down-column RTL order, no list overflow. CI451 passed (https://github.com/eranb-star/G3-ScoutingApp/actions/runs/48992513974); previewGg8dKaK7NhAb2nKauTrw6F23UawA Ready. Promotion stopped at Vercel Verify Your Identity in internal tab2; resume after owner OTP, verify production rebuild/current and actual TBA rankings. Production remainsb51d2aa until completion. No data/backend/auth/offline storage changes or APK.

## Ranking columns deployed — 12 December 2026

Sourcef86d4a3; isolated release1d6fc8f. CI451 passed48992513974. Owner verified; Production HBnUgHFkq14sswGjkxAKMPp7obSn Ready on g3-6740.com. Actual TBA36-team acceptance:1920x1080 all36 in3 columns of12 (1–12,13–24,25–36), page1/1;1144x600 two columns of4, next page starts rank9;390x844 one column of8. List client/scroll heights827/827,352/352,580/580 respectively. No overlap; mobile screenshot reviewed. No data/backend/attendance/offline-storage changes or APK. Refresh online and reprepare offline shell. Physical phone/TV acceptance separate.


## Ranking metrics and scrolling — 12 December 2026

Approved: add Ranking Score and Total Ranking Points from TBA; scroll for interactive use, columns for pit screens. Backend maps named sort_order_info/extra_stats_info to each row, never assumes positions or multiplies rounded RS by played count. Unknown/old-snapshot metrics remain null/undefined and show a dash; zero stays zero. Total RP is the TBA-provided total, which TBA identifies as an extra statistic. No schema/auth/attendance changes.

Ranking layout setting: auto (default) scrolls in a regular window and uses columns in application fullscreen; explicit scroll/columns overrides persist and can be shared through existing settings. Scrolling renders all ranked teams with sticky heading and no paging buttons. Columns remain measured/manual with 3 at1650px+,2 at1100px+,1 otherwise. RS, total RP and played are labeled per row; team names retain accessible full title. Fullscreen through browser F11 may require choosing columns explicitly if the Fullscreen API does not report it.

Focused normalizer/settings tests and TypeScript passed. Synthetic localOnly browser test:390x844 all36 rankings in scroll, Control+End reaches36, no horizontal overflow;1920x1080 columns display36 with827px client/scroll height, metrics and missing dashes visible. Selection survives reload. Deployment and real TBA acceptance pending. No physical phone/airplane-mode claim.


## Ranking metrics and scrolling deployed — 12 December 2026

Source2ebfac1; isolated release10e247da4bc859d0c2cfb7627460e499dbecb206. CI452 passed in2m57s (https://github.com/eranb-star/G3-ScoutingApp/actions/runs/48995396557). Production ARLr4yBc7aLwwHZrDEt7FQNzK1eL Ready on g3-6740.com; no new OTP required. pit-display-data production Edge updated only in normalizeRankings, preserving deployed code/auth; actual cached TBA1690 RS4.888889/RP44 and6740 RS1.5555556/RP14 verified read-only. Website renders4.89/44 and1.56/14 correctly,36 scroll rows, sticky heading, no horizontal overflow; columns/manual pages verified. Production offline preparation saved36teams/75matches/36rankings.

TypeScript and focused pit tests passed. Synthetic390x844 metrics/scroll and1920x1080 all36 in3 columns inspected. Isolated real-service-worker/IndexedDB fixture: prepared shell/data, changed server to503, cold reload, reopened saved pit, retained36 ranking metrics and scroll selection; reached finalrank36 and switched to columns/manualpage2 starting13 without server. These are browser/synthetic outage checks, not physical phone/TV or airplane-mode certification. No attendance/auth/schema changes, no APK. Refresh website online and repeat offline preparation per device. Settings: ranking layout auto scrolls normally and uses columns through app fullscreen; explicit scroll/columns available. F11 fullscreen may require manual columns.


## Ranking to team match drill-down — 12 December 2026

Each ranking row is now clickable and keyboard-operable (Enter/Space), with a visible instruction. It opens that team's existing all-match/results display and an explicit Back to rankings button. The ranking screen stays mounted but hidden/accessibility-hidden, preserving scroll, page and focus; match paging is separate. The drill-down is transient/local, does not publish or save a different team, ignores the Today filter to show all team games, and pauses incoming shared-setting application until returning. TBA data refresh continues. No new network dependency, data schema, auth, attendance or backend change.

Focused pit tests and TypeScript passed. Synthetic browser:6740 results and separate match paging; return focus/scroll retained; page2 ranking preserved after keyboard-open of a team with no games;390x844 back and paging controls visible. Production and outage acceptance pending.
