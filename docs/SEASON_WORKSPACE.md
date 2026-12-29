# G3 season workspace — approved scope

P0 in order
1. Inventory the release routes, roles, season partition and source records.
2. Shared web and native navigation, preserve deep links and contextual back.
3. Role-specific home shortcuts beside the existing inbox.
4. Work → Season plan across engineering, outreach and operations. Keep milestones in SeasonPlanningPage.
5. Gantt and phone agenda over team_projects, project_tasks and project_task_dependencies. No task copies.
6. Show delay impact, constraints and targeted alerts. Keep agreed dates unchanged without approval.
7. Add season manager and project systems engineer, assigned by admins. No implicit grants to CAD, finance, accounts or project tasks.
8. Reuse robot_build_subsystems, subsystem tasks and robot_components. Hierarchy and references instead of duplicating assemblies.
9. Use engineering records for requirements, decisions, provider and consumer handoffs. Preserve project review permissions.

P1 in order
10. Baseline, working dates, forecast, zero float and capacity. Missing facts must remain unknown.
11. Device and port definitions with links to registered assets.
12. Wiring canvas, endpoints and net list. Support touch, keyboard and forms.
13. Physical layout, clearance and routing checks. Manufacturer specifications and actual moving volumes must be verified.
14. Version and review designed vs installed configurations with build inspections and retests.
15. Recovery, offline drafts, access checks, end-to-end language and size matrix, CI and staged release.

Safety: synthetic rehearsal separate from live projects. Existing links and sources remain authoritative. A diagram is never electrical certification. Test denied access, stale updates, disconnected devices, loops, missing data, linked tasks, read-only history and failed loads. Do not overwrite a colleague's update. Release and workshop acceptance are separate milestones.
## Release scope and verification

Introduces /workspace from Work, Home, the season page and the robot builder. Existing milestone, task, approval and build forms remain the sources. A task without an estimate stays unscheduled. Forecasts use remaining whole days, project closure exceptions, Jerusalem dates and finish-to-start dependencies. Float is calculated against dated downstream targets. Baseline starts at first estimate. Changes to forecasts update the existing assignee inbox via sync_team_action. Assignments are scoped to a year or a project. No new account privilege for assigning project tasks.

Use backend/supabase/season_workspace.sql once in a transaction. QA only rollback test in docs/season-workspace-rollback.sql. Frontend tolerates absent extensions with source-only mode. To revert, restore previous site alias and keep additive records. No irreversible project changes or source task migrations.

Local evidence: test-season-workspace.mjs, test-season-flow.mjs, test-season-planning.mjs, test-store-preparation.mjs, check-portfolio.mjs at 360/1366 HE/EN, test-workspace-browser.mjs with synthetic data in Chrome at 375/1366 HE/EN admin/member, draft replay after offline save rejection. QA SQL rollback validated current role, rejected stale and cross-role writes, revocation and one downstream inbox entry after two forecasts. No physical approvals or production write tests.

Limits: simulation uses explicit closure days and dependency deadlines. Dragging a forecast opens impact preview. Hours comparison uses an entered capacity. Electrical checks compare entered values only. Resource leveling, automatic workshop exceptions, automatic cross-team date approval, full push and digest delivery, electronics vendor profiles, moving geometry and production electrical approvals remain open. Layout is a schematic draft. The opt-in tab snapshot covers plan data only. 2026 archive remains separate from rehearsal. No synthetic test inserts on production.
