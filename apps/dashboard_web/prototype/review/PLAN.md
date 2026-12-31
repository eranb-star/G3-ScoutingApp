## Connector review · QA only
[Component cards](https://g3-scouting-app-5qpe-cp43ilgjf-eranbos-projects.vercel.app/workspace?tab=parts&year=2027) · Chrome 1366 and emulated 390 touch passed both locally against QA and on protected preview with QA accounts. Fresh test design ending 74a77a saved and reloaded at both sizes. First run failed during profile fetch before browser launch. Repeat passed after a profile check. Both temporary keys confirmed absent after their respective runs. Each run selected 175 interface entries across 22 cards, including non-electrical choices. Build and static deployment hashes checked. No production action.
- Facing each end with LEDs up, left to right, [Vivid power end](https://www.chiefdelphi.com/t/vivid-hosting-robot-radio-v2/517417) AUX2 / ROBOT / 12V and [WCP opposite end](https://cdn.shopify.com/s/files/1/0440/0326/2624/files/WCP-2212_2.png?v=1790011761) DS / AUX1. DS is excluded from auto-assignment. [WCP V2](https://wcproducts.com/products/frc-radio-v2) describes PoE. The plan uses separate camera power.
- [Systemcore §§6–11](https://downloads.limelightvision.io/documents/systemcore_datasheet.pdf) pin numbers are local to each connector. Bridge H/L order differs from S0. Qwiic SDA and SCL differ from the roboRIO arrangement. [NI Fig. 2](https://www.ni.com/docs/en-US/bundle/roborio-20-specs/page/specs.html) supplies the 34 MXP positions. CANdle output labels follow the CTRE wired CANdle datasheet. Verify exact revision.
- Signal lists are not physical pin order. Fixed leads, standard cable assemblies and mechanical interfaces do not imply numbered contacts. CAD markers represent estimated connector areas only, not crimp instructions. Unverified areas stay logical. Tests cover selection and route assignment, not physical dimensions or continuity.

## Integrated component library and global phases • QA only
Protected [QA review](https://g3-scouting-app-5qpe-cp43ilgjf-eranbos-projects.vercel.app/review.html) deployed for 2027. No production migration or frontend release. Use QA accounts after Vercel authentication. Links on the QA page open workspace tabs parts and global. Existing task Gantt remains available. New global_phases.sql applied to G3 Release QA only. Global phase metadata, task UUID links and dependencies use a revision check and RLS. No replacement project_tasks, no edits to designs. Permission checks cover admin and four non-manager roles. Student updates poll when the view is idle. Refresh the project task list separately.
Chrome local Vite build with remote QA authenticated at 1366 and 390 touch. Admin applied G3 template and linked QA 04 Calibration to power and Systemcore. Student observed both revisions. Stale update returned no rows. Cycle rejected by server. TypeScript, build and separate offline prototype checks at 1366, 390 and 320 passed. Protected preview landing and G3 login verified. Protected remote QA passed in Chrome at 1366×860 (admin) and touch emulation 390×860 (member), all 22 cards, Gantt display and both new 3D route traces. Four non-manager roles denied phase writes. Created a separate QA design ending 0ed4a7 and saved both 2027 replacements through Save version, reloaded at desktop and 390×844. New designs need explicit first save. Temporary Vercel automation secret removed and absence confirmed. No physical device test.
Systemcore and VH-109 V2 use tessellated manufacturer STEP models plus reference photos. Start in Electronics on a new G3 design, choose Add, replace controller and radio, then save a version. Four CPU/radio pairings each routed 41 links in the reference layout. Each had 820 pair comparisons and no non-shared pair under 1 mm according to the planner. Controller movement changed Ethernet geometry. The planner uses S0, not independent multi-bus allocation. Card coverage includes interface roles and local checks. Physical port overlays are selective. Radio V2 socket labels verified against Vivid and WCP photos. DS is reserved. Shared endpoints, installed orientation, clearances, actual load/protection and harness motion require verification. No new production CAD, physical validation or 2027 competition approval. Existing G3 models vary in detail. Sample wiring is educational. Do not infer final installation or use this preview to manufacture hardware. No production changes approved.

# G3 engineering and season review • 2027
Earlier offline prototype scope. No production writes or deployment.
The local sample uses the existing G3 meshes, finishes, harness model, graph and Jerusalem dates. The robot and tasks are fictitious. No private CAD, student data, login or backend. No competition approval. Vendor data needs model/revision confirmation. Pin maps are logical unless measured.
## P0
1. Map scope and rights. Existing season, milestone, project, task, dependency, assembly and Studio IDs remain authoritative.
2. Preserve navigation context and distinguish local, pending, shared, failed and read-only states.
3. Separate model revision, design occurrence and physical inventory ID. No overwriting history.
4. Review PDH and roboRIO cards, then Kraken X60 and Limelight 4. Include teaching, ports, engineering, checks, references and links into a sample schedule.
5. After review expand verified manufacturer coverage by component family.
6. Use electrical assignments, endpoint evidence, CAD and 3D views. Unknown is never free. No pin assignment from color.
7. Add interfaces, ownership, requirements and validated weight/current/channel budgets.
8. Review global phases before tasks. Desktop timeline and phone agenda. Include manager and student views.
9. Start from G3, selected historical structure shifted to a new anchor, or empty. Never clone completion or owners.
10. Link projects, existing tasks and milestones by ID. One primary assignment. Additional references do not count twice.
11. Preview timing, multiple dependencies, lag, calendar, impact and capacity before approval. Preserve baseline. Reuse inbox and respect visibility.
12. Before production test roles, simultaneous edits, drafts, outages, keyboard, mobile, RTL/LTR and protected history. Enforce permissions on server. Local roles only illustrate UX.
## P1 after approval
13. Permanent Onshape library with backup and version checks. ORBIT remains paused.
14. Robot overlays for progress, budgets, risk.
15. Requirement acceptance evidence and interface handoffs.
16. Compare approved design, physical measurements and software assignments.
17. Reuse images in work, stock and purchase.
18. Link experiments, QC and academy.
19. Extend forecasting, load and mentor reporting.
20. Full QA, physical validation and release approval.
## Review gates
Check all four cards and map, compare software vs planned DIO, inspect route, link a task. Try a blank phase, dependency, date shift, cycle rejection, preview, undo, reload, student agenda. No inferred 2027 rules. All changes local to browser. Production accounts, shared saves, permissions and notifications remain outside this review.

## Local delivery and verification
From apps/dashboard_web run node prototype/review/build.mjs. Open ../../../g3-lab.local/G3-Review.html in Chrome. Keep one tab per file. The built file embeds G3 meshes and example data. External source links require internet. Moving the file can change browser storage.
Set PLAYWRIGHT_MODULE to an installed Playwright package and run node prototype/review/test.mjs. Offline Chrome passed 1366px and emulated touch 390/320px. Covered all cards, DIO conflict navigation, sample routing view, checks, blank plan, link, reload, cycle guard, task-to-phase round trip, unconfirmed edits guard and role switch. Desktop also covers picking a 3D endpoint and dragging a phase, impact and undo. This is a smoke test, not physical device validation.
Sample projects only. Changing roles is a preview. Content and technical data require engineering review before workshop use. Shared approval, production migration, alerts delivery and live discovery are intentionally excluded.
