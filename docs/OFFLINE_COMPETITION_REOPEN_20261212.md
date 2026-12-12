# Offline competition reopening — 12 December 2026

## Scope and workflow
While online: sign in, select the event, select Prepare for offline use, wait for confirmation. Preparation caches the exact running web shell (bootstrap, main and CSS), form, matches, teams, names and competition snapshot. The entry is tied to the same browser/account for seven days. The browser must retain its site storage; private browsing/storage deletion cannot guarantee persistence.

After disconnecting, reopening enters the isolated local competition workspace when the browser reports offline. If Wi-Fi exists but internet/server access fails, use Open prepared offline competition at the top (also available at the account-check error). No fresh login is attempted through this local workspace. Schedule/pit selection is local, not live field status or cross-device synchronization. The existing Hebrew/English scouting form writes to the durable queue. Save before closing; an unsaved form is not a submitted report. Switching local tabs keeps the form mounted.

When internet returns: save the report, select Return online & sync. The account/profile is checked again and the normal scouting page synchronizes queued reports with entry_uuid idempotency. Failed or other-owner queued reports remain stored. This does not add offline attendance, administration, fresh authentication, or a way around home check-out restrictions.

## Boundaries
No role or membership authorization is restored from storage. The continuation record contains member ID/name, prepared event, timestamp and auth-storage key (no added token copy). It must match the locally retained sign-in identity. Logout, missing/inactive membership and required password change invalidate it. A remote revocation cannot be detected with no network; continuation expires after seven days and reconnect uses normal server enforcement. Server auth/RLS are unchanged. Old unowned legacy queue entries keep their existing sync semantics; newly created reports record owner ID in report data and do not sync under a different profile.

## Verification
- Focused executable tests: profile recovery, offline identity/missing-session/account-switch/expiry/clock rollback/corrupt or blocked storage, IDB commit versus request success/abort, scouting pack dependencies and schedule tests.
- TypeScript and Vite production build passed. Shell manifest includes bootstrap, dynamically bootstrapped main and CSS, not downloadable robot assets.
- Actual internal browser at isolated localhost fixture: online preparation; server changed to503; reload from SW cache; Hebrew schedule and form; save QM1/team6740/fuel1; reload retained one queued report; server restored; return online sent exactly one matching UUID/payload. Mobile390x844 layout inspected. No production report created.
- This is not a physical airplane-mode test on the team's phones. After deployment, repeat preparation on each device and test reload/save/reconnect. Existing old offline packs need preparation again.

## Release
Pending release branch, required CI, Vercel promotion and production shell verification. Preserve unfinished Play review work outside the production release. No database or attendance changes; no APK requested for this browser fix.
