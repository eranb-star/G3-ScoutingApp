# Guided strategy release plan · 2026 practice and 2027

One journey runs in SessionGuide. Keep the 2026 run and private preview isolated from 2027 project tasks, decisions and notes. Preserve deep links, role checks, original estimates, weights and existing project assignments.

P0
1. Four primary destinations, explicit exit vs return, previous, group confirmation, private exploration and clear download scope.
2. Guide students to their own question, suggest balanced groups from selected participants and use the existing assignment forms.
3. Track references and revisions. Use the existing 2026 scoring function. No inferred 2027 scoring before the manual is checked.
4. Compare time-limited robot plans with delays, resource limits and reliability. Distinguish sources, constraints and estimates.
5. Save alternatives, link experiments and measurements, review a new version and hand off to existing assignments. Never overwrite prior evidence.

P1
6. Compare three roles per side with shared resources, defense and uncertainty. Separate qualifications from playoffs.
7. Rank marginal improvements and show crossover thresholds, assumptions and effort.
8. Project a public summary, prepare optional G3 Assist questions, retain private drafts and replay explicitly submitted work with stable IDs.

Release gates include bilingual phone and desktop fixtures, simulation boundaries, student/lead access, stale data, rehearsal reset isolation and deployment checks. Real projector, workshop network, phones and comprehension require an on-site rehearsal. P2 live scouting calibration stays separate.

## Facilitator runbook

- [Shared REBUILT](https://g3-6740.com/season-planning?season=2027&view=rehearsal) uses the resettable room. [Guided 2027](https://g3-6740.com/season-planning?season=2027&view=game) stays on preparation until reviewed content is published. Select private practice to explore without posting. The main season destinations retain the older tools under More.
- Step 1. Send the student link. Students confirm readiness. This counts responses for the current opening and revision, not device presence or attendance. Start together. Use the visible previous button or numbered steps to change the group step. Student exploration is private. Return to group before submitting. Pause under facilitator tools to resume another day.
- Steps 2–3. Play official video separately, capture impressions, discuss each chapter and add questions at the source. Download the HTML backup from the deck. Download in chapter four with the field loaded to include its still. Open the file before disconnecting. Save video and manual separately.
- Step 4. Select participants, leads first. Pick group count and a question. Use Fill suggested group for a matching topic. Verify the owner, members and due date before assigning. Suggestions are tab-local and round-robin. 2027 requires an accessible project. Practice never creates project tasks. Students open their own question and submit a finding with source or ask for help.
- Steps 5–6. Read the scoring references. Start with one repeatable action, enter the available driver window including the finish, delays, units per cycle, accuracy and points per unit. Auto contributes separately. Try the alliance, comparison and improvement tabs. Save named versions with a reference. Check eligibility, weight, cost, build days, integration and practice time. Missing values remain unknown. Retain old estimates and team weights. Approval remains with facilitators. No deadline forces advancement.
- Steps 7–8. From a saved comparison plan a test. Record actual mean cycle seconds, successes and attempts with notes on conditions. A facilitator can accept a linked report as a separate model. Review unresolved risks, work assignments and decisions. On 2027 use the project link and the existing prototype decision action.
- AI links prepare a question only. The user reviews and submits separately. Keep school or student information out of prompts. Recheck against the manual.
- In an already open guide, explicit submissions use a per-user, per-run and per-revision local queue with stable IDs. Keep the guide open or return to the same account, revision and run to sync. Resolve pending sends before reset or changing revisions. Unsent drafts stay local. Room controls, assignments and approvals need connectivity. Full offline reload of an authenticated guide is not promised.

## Simulation assumptions

Results are conditional comparisons and training aids. The deterministic estimate uses complete cycles, availability and expected finish, less points ceded. The scenario generator uses 1,000 seeded trials with independent unit successes and robot availability, fixed defense delay, optional per-side cap, other robots' successful units including auto and separate finish inputs. It reports the win/tie frequency, margin and 10th–90th percentile alliance scores for those assumptions. It does not infer collision physics, actual possessions or tournament odds. Opposing extra points and alliance auto climbs are fixed. Use the REBUILT thresholds only for the matching practice format. Playoffs omit RP. The generic 2027 what-if covers one configurable unit bonus and user-specified win/tie values. After reveal verify the real format, bonus conditions, timings and exceptions against FIRST examples and extend rules as needed before relying on results. Never transfer 2026 thresholds to 2027.
- Improvement estimates change one input at a time. Days are local what-if estimates. Constraint limits are entered manually. Scouting availability risk uses the existing threshold helper. Live data calibration remains P2.
- Regression commands in apps/dashboard_web include node scripts/test-strategy-model.mjs, test-session-guide.mjs, test-rebuilt-drill.mjs, test-kickoff-night.mjs and test-kickoff-2027.mjs. For browser fixtures run node scripts/preview-guided-kickoff.mjs then node scripts/check-strategy-ui.mjs with Chrome and Playwright. GUIDE_PORT selects a loopback port. PLAYWRIGHT_MODULE can point at an existing Playwright install.

## Guided kickoff · student reflections and facilitator follow-up

Both shared REBUILT 2026 rehearsal and BIOCORE 2027 use the same guide. After the video, answer one or more prompts (winning idea, engineering challenge, remaining question). Send once. All nonempty answers travel together in one existing session log entry. The question field flags the entry for review. The count is by submission with a question, not by individual sentences. Private preview stays local. The shared log is team-visible. A question does not send a private message or a push notification.

The facilitator sees participants, open questions, category filters and search by student name or text. Students see their own submissions and feedback here. Earlier free-text submissions remain readable under all responses. Existing browser drafts start in the first field for review. Check pending sync before leaving a shared device. Chapter questions retain the chapter reference. In group analysis and experiments choose finding/result or question before sending. Strategy links back to responses. Open questions carry into handoff until the latest facilitator review marks them resolved. Ordinary feedback leaves them open.

Chrome checks in apps/dashboard_web use local fixtures only. Run node scripts/check-kickoff-impressions.mjs and node scripts/check-kickoff-reconnect.mjs sequentially with Playwright and Chrome installed. The latter checks the separate measured-results workflow through approval. No new tables, privileges or data migrations.

## Manual analysis groups · 2026 rehearsal and 2027 kickoff

In guided step 4 or the analysis management screen, use Add group, choose a topic or type a custom task, set the expected deliverable, pick the leader and search for participants. Select a due date, required deadline time (Israel) and, in 2027, an active project. Apply backend/supabase/kickoff_assignment_time.sql after kickoff_night.sql before deploying the client. The timed RPC converts local date and time in Asia/Jerusalem to the project task timestamp. The rehearsal displays the selected time in its isolated instructions. Existing tasks and legacy clients are unchanged. Save drafts and review names before confirming. Drafts are local to that browser tab and account, scoped to the rehearsal round or 2027. There is no shared draft lock across facilitators.

Only the chosen leader is the owner. The optional distribution action adds remaining students to the drafts without moving selected people or changing leaders. The list uses the scoped active directory, excludes QA-labelled profiles and can include mentors/admins. Role lookup is permission-scoped. If incomplete, verify names manually and automatic distribution is disabled. Duplicate memberships are warnings, not blocks.

Confirmation writes one group at a time. Rehearsal uses the existing run and task token, never project tasks. For 2027, the existing task RPC links a single group item to one project task with collaborators. If interrupted, review saved groups before resuming the remaining drafts. A saved topic with no linked task can be completed in management. Published assignments are separate from new drafts. Students see their own leader, participants and task in guided analysis. No schema or access changes.

Chrome fixture check in apps/dashboard_web: node scripts/check-kickoff-groups.mjs (Playwright and Chrome). Covers both languages, rehearsal and simulated live, exact leader/member, duplicate warning, reload, second group preservation and student visibility. Physical check with two devices remains.

## Editing published analysis groups

In guided step 4, use Published groups above the draft planner. Also available in 2026 Analysis and 2027 management. Edit the leader, choose whether the previous leader stays, adjust participants and change the Israel deadline. Move student changes both groups together and requires a replacement if moving the leader. Prior submissions and author attribution stay with the source. For intentional multi-group membership use Edit instead. Existing duplicate memberships are flagged. These controls cover analysis groups, not prototype assignments.

Apply backend/supabase/kickoff_group_changes.sql after the rehearsal, kickoff and collaborator migrations. The RPC validates active run, scoped people, live project authorization, snapshot, edit version and both rosters. One transaction retains the original token or project task ID. The history table is facilitator-readable with scoped live links. History starts with edits made here. Previous replacement records remain in the earlier log. No backfill. For a stale snapshot reopen the current version. A lost confirmation requires checking the refreshed record before retry. Assignment changes require connectivity and are never queued.

Open guided screens refresh about every 15 seconds and on reconnect. A moved student can copy their unsent browser draft from the previous group. Unauthorized queued rehearsal results stay on the device for recovery instead of being silently attributed to another group. Local edits do not move across devices. Run scripts/test-published-groups.mjs with PGLITE_MODULE and scripts/check-kickoff-groups.mjs with PLAYWRIGHT_MODULE for both paths.
