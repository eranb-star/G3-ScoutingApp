# Repeat attendance visits and workshop closing — 5 December 2026

## Approved behavior
- Each check-in after a completed checkout creates a new visit with a new attendance ID. Previous times, corrections and automatic-checkout evidence remain attached to the original visit.
- Only one open visit per member is allowed, including concurrent requests. Every new manual entry/exit retains existing location/Wi-Fi verification; there is no home checkout exception.
- Remembered Android consent enrolls each new successful check-in. Old automatic-checkout grants remain bound to the old attendance ID. Actual background departure still requires device/workshop acceptance.
- All workshop days, including ad-hoc and one-time sessions, keep attendance open until at least 23:59 Israel time. Scheduled meeting hours are unchanged. Explicit later extensions are preserved; supervisors may still close early manually. Closed/historical meetings are not reopened.
- Reports sum visit durations, excluding breaks, and count distinct attendees/meetings. Visit rows remain individually correctable. Roster completion does not overwrite measured visits.

## Implementation and evidence
`backend/supabase/attendance_repeat_visits_20261205.sql` replaces the one-record-per-meeting constraint with a unique open-visit index, updates the cutoff trigger/opening helper, and makes roster insertion compatible with multiple visits.
Check-in UI reads the latest visit and offers “Check in again”. Checkout pins the active visit ID and rejects a stale supplied ID. Counts and latest-visit wording are updated.

Focused checks passed: isolated PostgreSQL repeated visits/active uniqueness/roster preservation/history/rerun/all weekdays/winter-summer cutoff; manual browser/Edge location/auth/duplicate/stale checkout; reporting; missing-entry corrections; time corrections; date safeguards; automatic-checkout SQL/HTTP/enrollment. TypeScript passed. These are local tests, not physical phone acceptance.

Production DB migration applied through the authenticated SQL editor. A transaction compared full-row attendance and absence hashes before/after and confirmed both unchanged. Production preflight found zero members with multiple open records. Only eligible current/future workshop cutoffs were extended. Edge/frontend/APK release status must be recorded below after verification.

## Acceptance and rollback
Workshop: check in, leave/check out, return/check in, check out again; verify two visits and time excluding the break. With remembered consent verify automatic checkout reactivates for the second visit. Try manual checkout away from the workshop and confirm rejection. Do not uninstall the existing APK or clear app data during upgrade.
Rollback: restore prior frontend/Edge if needed, retain all visit rows. Do not restore the old unique constraint after multiple visits exist or merge/delete historical records.

## Competition preparation (read-only audit)
Owner supplied https://www.thebluealliance.com/event/2026isios . TBA lists December 6–8, 2026, Enerbox Hadera, 36 teams including 6740. Owner describes Monday–Tuesday competition; confirm the operational arrival timetable separately. At inspection, TBA had no match schedule displayed. Production contains no event with `tba_event_key='2026isios'`; no event, match or assignment was created by this audit.
Required: configure the event with that exact key; import/check teams and the correct 2026 scouting form; synchronize matches when published without replacing existing reports; assign six scouting stations and backups plus pit/drive/strategy responsibilities; prepare the offline pack on each device; perform a clearly identified test report offline then reconnect and check synchronization; verify Hebrew, logins and permissions; prepare chargers/hotspot and end-of-day backup/export. Attendance geofencing remains at the workshop, not automatically moved to the venue.

Google Play preparation remains paused as requested; verification approval is recorded in the current checkpoint. No paid resource added.
