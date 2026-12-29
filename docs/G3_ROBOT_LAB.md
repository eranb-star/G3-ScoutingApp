# G3 engineering workspace · approved plan and prototype

## Electronics draft status · production verified

[Production f89b920](https://vercel.com/eranbos-projects/g3-scouting-app-5qpe/DrmStY7evCrpztYo6NoEVTbK5Vmw) Ready and Current on g3-6740.com. Live BIOCORE 2027 prototype test used only a new G3 electronics design dated 12/29/2026, 11:06:53 PM. Desktop 1366×844 saved v1, reopened and reversed a 10 mm Kraken move. Simulated mobile 390×844 reversed a move, saved v2 at Y=10 and reversed another move. Each save and full reversal cleared the draft and disabled Save without refresh. Desktop reload confirmed v2 with 620 mm power and 418 mm CAN estimates. Both prior designs remained at v2, neither edited. Test design retained, editor released. No physical phone test.

## Automatic wiring inside Electronics · production verified

[Production 2653bf9](https://vercel.com/eranbos-projects/g3-scouting-app-5qpe/5bQueFvRTLhAAJ5LPnK2FhPeaFpR) Ready and Current on [G3 Electronics](https://g3-6740.com/workspace?tab=wiring&year=2027&project=bad66efd-921e-4f16-bdaf-4e923fd8dd1f). [CI passed](https://github.com/eranb-star/G3-ScoutingApp/actions/runs/52605565813).

Live signed-in browser, 1366 × 844 and 390 × 844 simulated viewport. Created separate G3 · אלקטרוניקה · 12/29/2026, 10:26:27 PM in BIOCORE 2027 prototypes. Started with 41/41 routes (14 CAN, 23 power, 3 Ethernet and 1 signal). Added Kraken X60, CH 13, CAN ID 2, then moved Y from 0 to 10 mm. Power 630 → 620 mm, CAN legs 467 → 418 and 447 → 397 mm. Example copper 12 AWG, 20 A, 25 °C changed 0.134 → 0.132 V and 2.68 → 2.64 W. Saved v1 with 43/43 and 24119 mm. Fresh phone-width tab restored the values and reproduced the inverse and forward movements. Front camera X 35 → 45 mm changed CH 17 from 500 to 490 mm and Ethernet AUX1 from 696 to 706 mm. Saved v2, released editing, reloaded on desktop and confirmed both lengths. This is a test design, not an approved build.

Existing 8:45:11 PM v2 opened without editing. Matched all 28 recorded UI lines for revision, channels, cable lengths and totals before and after, 12 parts, 16/16 and 5788 mm. Historical 2026 Concept Test v23 still had 11 parts. No full database comparison. No physical device or workshop validation. After saving v1 the same tab still displayed a resume-draft label until reload. A reverse move may leave a dirty draft even when displayed lengths match. Use explicit Save version to retain changes across devices.

Robot → Electronics. Empty projects start on G3 automatic wiring. For an existing design choose ＋ G3 חדש · חיווט אוטומטי to start a separate design. Basic board, Onshape, existing versions and 2D paths stay available. Only new automatic options carry g3Harness version 1. Changes use the Studio tab draft, edit lease, revision and save APIs. No migrations. No automatic rewrites. Keep the private signed-in v1 mesh pack. The perimeter rails are schematic and the generic Studio view uses a board envelope. Changes outside the harness editor that invalidate its part mapping fall back to Studio.

Chrome fixture 390 and 1366, tested blank project and existing design, 41 routes, 14 CAN links, add Kraken, nudge Y and save a new ID, reopen 43 routes. 12 AWG / 20 A / 25 °C example changed from 0.134 V and 2.68 W to 0.132 V and 2.64 W. Values are planning estimates. The automatic editor is Hebrew. Hardware verification remains as below.

## CAN and harness review · current private prototype

The isolated sample clears all 15 previously tight pairs at the 1 mm review threshold. Independent check covers 820 pairs of 41 routes. Of 81 original intersections, 73 are separated and eight modelled Kraken junctions still require physical review within 12 mm along each lead. Five sensor exits use proposed fan-outs. All 13 CAN junctions checked logically. Colours and twist are illustrative. No approval for cutting, powering or production.

Choose CAN, a cable and the close-up button. Use 3D to reset the camera. Checks lists individual junctions for comparison. Run node prototype/test-clearance.mjs for G3-audit-15.csv, G3-CAN-13.csv, G3-audit-81.csv and G3-audit-820.csv in the private lab folder. The sample and reports are local only.

## Previous cable pair audit · 7eca98b

[Design and source register](G3_WIRING_DESIGN.md). Run node prototype/test-clearance.mjs after building the desk. Independent check of 820 pairs against the db3695f seed, with 68 routed apart and 13 common CAN ends still flagged within the first 12 mm. Fifteen pairs under 1 mm outside the joint area, minimum 0.347 mm. These are model clearances only. New sample uses two SB50 halves. Older layouts and measured points are retained. No deployment or remote changes.

## Connector survey preview · local only

Same private G3-Wiring.html and build commands below. Chrome at 320, 390 touch emulation and 1366. New sample allocates 20–22 separately and leaves 23 unused. Existing browser drafts retain assignments. Battery pair split. 41/41 proposed runs, 72/82 ends projected onto reduced meshes near candidate faces, 10 geometric estimates. Zero documented port surveys supplied. Conservative envelope proximity for 81 pairs across 41 runs needs inspection, including shared breakouts. No cut or energization release. See [survey scope](G3_WIRING_DESIGN.md). Surface picking and connector-aware routing are opt-in hooks. No deployment, shared writes or Onshape changes.

## Isolated wiring prototype · awaiting user review

[Approved design](G3_WIRING_DESIGN.md). Run from apps/dashboard_web with the existing private G3 lab assets. Use node prototype/build-desk.mjs then node prototype/test-auto.mjs and node prototype/test-routes.mjs. Set PLAYWRIGHT_MODULE to the local playwright package for node prototype/test-desk.mjs. Open docs/staging/g3-lab.local/G3-Wiring.html in the main workspace. Keep this bundled file private.

Chrome 390px touch emulation, 320px and 1366px passed. 40 proposed segments initially, 42 with one Kraken. Camera replacement reuses AUX1 and keeps AUX2. Third camera reports a missing Ethernet port. Tested power exhaustion, movement, filters, undo, redo, reload and no HTTP requests. Example equipment and reduced library geometry, estimated board paths and assumed allocations. Fixed drivetrain. No physical termination, current protection or installation approval. No shared edits or deployment.

## One Electronics canvas · 5015e9f

[CI passed](https://github.com/eranb-star/G3-ScoutingApp/actions/runs/52587709727) in 4m06s. [Production 5015e9f](https://vercel.com/eranbos-projects/g3-scouting-app-5qpe/2ES6EfFJ4XQ8LKXErgt3s26dpmFU) Ready on [g3-6740.com](https://g3-6740.com). Live Home → Robot → Electronics, one new unshared design in BIOCORE 2027 prototypes (אלקטרוניקה · 12/29/2026, 8:45:11 PM). Desktop 1366×844 added Limelight 4 and MK4i, nudged X and Y, inspected wiring and saved v1 (10 routes, 3535 mm). Fresh 390×844 browser matched v1, added a second camera and MK4i, moved both and saved v2 (12 parts, 16 routes, 5788 mm). Fresh desktop matched all cable and diagram rows. Editing released after each save. Model remained present on /workspace. Existing Concept Test v23 inspected read-only, 11 parts and five assignments but no deck. Confirm Belly pan orientation before mapping it. No existing designs edited. Browser emulation only. Planning estimates, not wiring approval. Physical device and workshop checks remain.

The previous inline handoff still replaced the viewer. Electronics now mounts one Studio session per design. Parts, Add, Wiring, Checks and More share its live model. Wiring includes the diagram and device roles. Only explicitly opening the legacy board loads its editor. More includes Onshape. New designs and drawing selection live above the workspace.

Opening a saved design does not request the writer lease. Enable editing here or Add requests it for permitted editors. A draft stays in this tab. Save version persists it. Team sync retains the existing optional auto-save and editor handoff. Known parts on an unbound drawing can be proposed for explicit confirmation. No implicit change to saved data or MK5i substitution. Verify suggested roles, mounting, terminals and cable lengths physically.

Chrome fixture at 390×844 and 1366×844 with the G3 pack and simulated persistence passed starter, saved and unbound 2026 scenarios. Same canvas identity and viewport height, 2 Limelight 4 units and MK4i, 12 routes, movement, unique channels, restore and revision conflict as alternative. Route, Studio integration, geometry and catalogue suites passed. Fixtures used no production writes. No schema changes. Live checks above exercised explicit server saves, not opt-in cloud auto-save.

## MK4i perimeter routing follow-up

[Production 85a29a5](https://vercel.com/eranbos-projects/g3-scouting-app-5qpe/5ifQ4H84YNbwVMeNYHirdSnjU5bp) Ready with g3-6740.com assigned. [CI passed](https://github.com/eranb-star/G3-ScoutingApp/actions/runs/52581131397). Fresh signed-in sessions through Home → Robot → Electronics, 2027 competition project at 1366×850 and simulated 390×844. Both widths stayed on Electronics. Starter 4/4, Limelight 4 6/6 (1721 → 1701 mm after X+), MK4i 10/10 (3555 → 3535 mm after Y+), second camera 12/12 (4111 mm). Close with draft → Resume restored identical wiring rows, channels and lengths. No project version saved or CAD changed in production. These are planar estimates to the board edge for the motors. Physical phones, cable runs and live shared cloud writes were not tested. Keep the private pack if rolling back. 939b2ba has a known off-board routing issue.

[939b2ba production](https://vercel.com/eranbos-projects/g3-scouting-app-5qpe/9eJWTYYUqu6Xj5x3fB6HnS9raPnt) passed [CI 488](https://github.com/eranb-star/G3-ScoutingApp/actions/runs/52578199860). A live tab-only test from Home → Robot → Electronics loaded the private pack. Moving Limelight 4 updated six paths from 1801 to 1781 mm. Adding a module then revealed a routing stop for off-board motors. No team version was saved.

The follow-up uses clear positions beside the deck for MK4i units. External motor branches end at the deck perimeter. Do not use planar lengths as cut lengths. An unmeasured external segment excludes the branch from resistance estimates. Confirm cable travel and measure full runs. Existing scenes keep their placements. Blocked routing now displays the reason instead of 0/0. Regression coverage includes two cameras, a module and both motors, movement and twelve actual paths.

## Inline electronics editor and G3 library

Robot & engineering → Electronics → Add components & edit. Open G3 equipment, select or drag a part, then review Connections, channels and measurements. The same Studio scene powers the canvas, harness, diagrams, checks, history and Onshape import. The existing 2D planner stays separate. The new starter uses PDH, roboRIO 2 and VH-109 planning meshes. Existing scenes retain their own geometry.

Drafts save automatically within the signed-in tab. Reopen the same project and draft type to resume. Save version persists to Studio with existing ownership, editor lease and revision checks. After saving, shared auto-save and Onshape checks remain opt-in. Closing the browser tab or signing out can remove local drafts. A newer server version requires explicit recovery as a separate alternative. Recheck surveys after recovery or movement.

The private v1 pack contains 18 selectable items plus the wheel mesh. It uses the locally prepared reduced meshes from prototype/mesh.py and prototype/catalog.py, excluding the frame and beam. Keep the binary out of Git and public assets. Storage policy g3_read_studio_parts_v1 permits active authenticated members to read only g3-studio-library/g3-parts-v1.bin. The loader checks the pinned SHA-256. Retain this version for existing scenes. Do not replace the pack in place.

MK4i places a module with wheel and two parented Kraken models. Limelight 4 binds the first available front/back role. Channel and CAN assignments are proposals. The battery is a reference and the encoder is a housing. Check travel, mounting, connector positions, cable paths and loads before fabrication. There is no automatic CAD writeback.

Isolated Chrome, 390 and 1366 px, prototype/test-electronics.mjs with G3_PACK and PLAYWRIGHT_MODULE. Verified all 18 bounds, four modules with eight unique motor channels and CAN IDs, two cameras, empty and saved project entry, four views, draft resume, version save and reopen, and newer-version recovery. Existing Studio domain, public catalogue, route and electrical tests passed.

## Project electronics entry · previous release

[Production edfc1fb](https://vercel.com/eranbos-projects/g3-scouting-app-5qpe/GjEBxQBiArpBhv6agSsBfwV5j7ut) verified on g3-6740.com through Home and Robot navigation. The signed-in admin session at desktop 1280x720 and simulated phone 390x844 reached Systems and Electronics for the 2027 competition robot. Verified the Systems form, project link, 3D, diagram, wiring, checks, existing 2D panel and unsaved Studio template round trip with four planned paths (1139 mm planar estimate). On mobile, switching to the prototype project retained that selection across Systems, Electronics and Studio. The Onshape picker loaded 15 Assembly/Part Studio options. Both projects showed the labelled G3 example for this account. No linked model was visible. No imports, saves or changes to team records. Physical devices and electrical installation remain unverified.

Open Robot & engineering → Electronics or Systems. An explicit project wins. A single active robot or sole project is selected when unambiguous. Otherwise choose a project. Systems uses existing Build records, permissions and tasks. Name suggestions only fill the existing form.

Electronics opens the latest accessible Studio design linked to the project. Switch designs in the selector. Model, connection pairs, planar lengths and checks use the active option and shared routing engine. Open Studio to move parts, edit assignments, measure and save versions. The Electronics return link retains project and season. Independent designs remain available through All designs. Existing 2D boards and drafts remain separate and accessible through the expandable 2D panel. No migration or automatic copy.

With no accessible linked scene, an unsaved example shows the board, reference PDH envelope, simplified controller and radio. Start with that kit, a new Onshape import or an empty draft. New designs use normal Studio sharing. Geometry and routes are planning estimates only.

Local verification used prototype/test-electronics.mjs with isolated data, actual catalogue files, Chrome at 390 and 1366 px, saved and empty states, four views, starter → Studio → return and 4/4 routes. The isolated SQL and two-tab suite separately exercised permissions, versioning and handoff. No live edits to project designs required.

## Revision and lease follow-up · production aa8018d

[CI 486](https://github.com/eranb-star/G3-ScoutingApp/actions/runs/52558883068) passed and [production](https://vercel.com/eranbos-projects/g3-scouting-app-5qpe/8x8kXmEnwjQooT1Jta6HMcAw6bgi) was Ready. Changed only the [Onshape intake copy](https://cad.onshape.com/documents/74d19977c71ec8d7d0c8c7db/w/8facb1fbf501bb1f7e39a57d/e/8bfee87cbf6812da9aea8e56). The [isolated live design](https://g3-6740.com/robot-build/studio?design=3d1ac0c7-1db6-460e-bb41-819ef04ce683) uses the whole imported Part Studio as a reserved zone, a test deck and synthetic PDH and VH-109 envelopes. Earlier changes that left the active path clear did not affect the length.

For the controlled comparison keep the zone at (-230,-280,341) mm, rotation (90,90,0) degrees. With roller radius 40 mm change Reach beyond frame from 180 to 340 mm. Manual source check detected the revision with auto-save enabled and retained v15 until approval. v16 saved automatically. All four assignments, PDH CH 0, 18 AWG, 3 A, 25 °C copper, 2 mΩ contacts and 20 mm reserve survived the handover and full reload.

| Estimate | v15 | v16 |
|---|---:|---:|
| Planar path (mm) | 510 | 840 |
| Connector span (mm) | 538 | 868 |
| Drop (V) | 0.078 | 0.120 |
| Loss (W) | 0.233 | 0.359 |

Two live tabs of one account switched editor in 668 and 1497 ms and on normal exit in 2237 ms. The incoming tab briefly displayed v15 before catching up to v16 without reload. Confirm latest saved version before editing. Lock released after verification. Automatic review blocked granting QA Mentor edit access. Separate identities verified only in isolated SQL. This was a single simulated branch, with no physical measurements or installation sign-off.

Save pending changes before pressing שחרור העריכה לצוות. The releasing tab pauses its claim until חזרה לעריכה. An eligible foreground editor retries a busy lease every two seconds. Normal exit awaits the release RPC inside the cleanup task, and pagehide also attempts a keepalive release. Disconnections and crashes can still require server expiry. Viewers do not participate in the claim loop.

With automatic saving enabled, בדיקה עכשיו מול Onshape checks the next source without replacing geometry. Review the selected whole imported instance and confirm the newer snapshot. Replacement is restricted to the same source, scale and part instance. The previous binding must still match. The last 16 approved source identities support recalculation from the original survey. Assignment, channels, wiring inputs, inventory and connector records remain. Recheck mass, mounting, connector positions, physical routing and electrical sign-off. Subcomponents selected by node path require separate review.

Local tests cover simulated revision notification, cross-source rejection, retained inputs, changed resistance and losses, normal exit and explicit handover using the real SQL in isolated PostgreSQL. A writable Onshape copy and production verification are separate gates.

## Shared Studio wiring · production e2cc302

[CI 485](https://github.com/eranb-star/G3-ScoutingApp/actions/runs/52554343233) passed. [Vercel production](https://vercel.com/eranbos-projects/g3-scouting-app-5qpe/6jKF3rcMbe8BqDiqoeaPEXaZT38s) Ready on g3-6740.com. Live [isolated QA design](https://g3-6740.com/robot-build/studio?design=ad64149d-2405-4a1b-87ce-ed1da5aa4668) retained privately at v13. QA Mentor was granted temporary viewer access only. The grant was removed and the QA session ended.

The admin imported griper plate 1.STEP through the production Onshape connector. Both accounts loaded a 228.0 × 171.7 × 4.0 mm envelope. The current revision check matched the pinned snapshot and automatic checks returned 1/1 on both editor sizes. No changes to the source drawing were made. Detection of a deliberately modified upstream revision remains untested.

Three browser tabs, two accounts, desktop 1366 × 850 and mobile 390 × 844. The test used the catalogue VH-109, simplified roboRIO, a labelled dummy PDH envelope, a 3 A input, 25 °C copper, 2 mΩ additional branch contact resistance and 20 mm reserve. Values are planning estimates. The power feed was incomplete so absolute load voltage was unavailable.

| Version and action | Available routes | Total planar mm | Radio estimate mm before reserve | Drop V | Loss W |
| --- | --- | --- | --- | --- | --- |
| 9 · radio X 140 mm | 4/4 | 813 | 327 | 0.050 | 0.151 |
| 10 · desktop moves to X 160 mm | 4/4 | 853 | 347 | 0.053 | 0.159 |
| 11 · imported plate obstructs routes | 0/4 | unavailable | unavailable | unavailable | unavailable |
| 12 · clear the plate and reopen | 4/4 | 853 | 347 | 0.053 | 0.159 |
| 13 · mobile restores X 140 mm | 4/4 | 813 | 327 | 0.050 | 0.151 |

Followers received each tested move without refreshing. QA Mentor could read the measurements with editing disabled. During handover a new tab temporarily remained read-only until the previous lease cleared. The lease lasts 90 seconds and clients retry every 40 seconds. The blocked state displays zero aggregate routed length for zero available paths. Do not treat that as a cut length. Physical mobile testing, connector surveys and electrical sign-off remain separate.

Supersedes the tab-only limitation in Studio. Both standalone demos remain local. In the web Studio, save once, share through the existing Share panel, and enable automatic saving on a clean saved design for this editing session. It saves the entire design after 2.6 seconds of idle time. Apply pending inspector edits first. Wiring data is optional per alternative in the same version as the transforms. Existing role checks, CAD access, single writer lease, request identity, optimistic revision and recovery drafts apply. Viewers can open the overlay. Foreground design tabs check revision every 8 seconds and upon reconnect or becoming visible. An incoming revision cannot replace dirty local work. Explicitly reconcile a conflict before continuing. Historical views never follow the head.

Automatic saving also checks linked Onshape sources through the authorized snapshot action, one source per interval, approximately every five minutes per source with a minimum of one minute between different sources. It displays detected changes. Use the selected part's revision review to approve a replacement, then verify the wiring assignment. CAD geometry remains pinned until approved. No writeback to Onshape. Imported geometry remains subject to original access rights. Sharing Studio does not automatically grant source access.

QA uses an isolated live design with an imported griper plate STEP document. Run prototype/test-team-wiring.mjs with PLAYWRIGHT_MODULE and PGLITE_MODULE to exercise the shared hooks across two Chrome contexts using the repository SQL with synthetic users. No production roles or table definitions were changed.

## Studio wiring integration · local preview

In an editable Studio design, open תכנון חיווט בתלת־ממד. Choose a flat board with its top along local +Z and bind it as the deck. Select individual parts and bind their electrical roles once. Review proposed PDH channels, CAN IDs and DIO in שיוכים וערוצים מוצעים. A monolithic import must first be split into selectable parts with Studio's existing tools. The additional standalone G3-Studio-Wiring.html uses local demo meshes and offers one-click binding. Its placements reset on reload.

The overlay reads the active option and loaded geometry through Studio's existing catalogue, upload and authorized Onshape snapshot path. CAD changes require a refresh in Studio. A different source, version or component path requires rebinding. Unverified coverage is flagged. Missing and explicitly partial mapped sources suppress the overlay. There is no CAD polling or writeback. Session storage holds a separate draft per account, drawing, project and option in the tab. Saving a design does not publish wiring or synchronize it with other users. The standalone lab and Studio use the same calculation code and separate data.

Committed transforms (including parent changes) trigger routing in board coordinates. The search uses a 5 mm grid within the central 610 × 600 mm. Unmapped solids intersecting the nominal cable plane are obstacles. This is rectangular-envelope screening. The model cannot infer sockets, real slotted board boundaries, connector orientation, cable clips or moving joints. Review unmodelled areas as keepouts. Nominal handoffs and estimated lengths are planning aids. Surveyed XYZ endpoints move with parts while intermediate anchors stay fixed. Reinspect the route after changes. Applicable electrical inputs survive movement. Changed assignments invalidate old surveys. Blocked paths withhold resistance. Voltage, heating, movement and protection screens require the corresponding measured inputs. Keep the workshop and 2027 rule review gates.

Local verification from apps/dashboard_web uses node prototype/test-routes.mjs, node prototype/test-studio.mjs, node prototype/build.mjs, then node prototype/test.mjs and node prototype/test-studio-ui.mjs with PLAYWRIGHT_MODULE set. Automated browser sizes were 390 and 1366 px. The Onshape test uses synthetic geometry through onshapeObject. No authenticated CAD round trip, physical validation or deployment was performed.

## Harness survey revision · local only

Supersedes the single-pulse, Z-only and missing main-curve limitations below. The wiring sheet captures face markings per net and per end, requires manual orientation review, flags repeated identifiers within a device, and clears review after end edits. Labels are functional signals, not inferred cavity numbers. Use unique connector and cavity labels. The AndyMark light must be identified independently of the 855PB jumper rule in FIRST 2026 R709. The printed and CSV schedules include the mapping. Use prototype/equipment.html to collect missing data.

The CB185-120 selection uses a broad visual reading from [Bussmann BIF 2065 Rev A](https://4donline.ihs.com/images/VipMasterIC/IC/COOI/COOIS08973/COOIS08973-1.pdf?hkey=CECEF36DEECDED6468708AAF2E19C0C6) for the family. Check exact revision and ambient derating against the installed device. The time axis is nonuniform. Use adjacent bounds between samples and suppress estimates outside 150–600%. These readings are approximate for a single pulse. They cannot certify ride-through, coordination or opening time.

Repeated cycles alternate a peak and a working-current interval. The adiabatic estimate compares isolated conductors with a perfectly mixed shared bundle per metre using initial resistance and linear copper temperature dependence. Enter matching AWG for all named members and include only the common run. Contact resistance contributes to voltage loss, not local terminal temperature. No heat transfer, ambient cooling, breaker memory, arcing, short-circuit or contact temperature prediction. Missing loads invalidate totals.

The harness viewer samples translations and rotations around X, Y and Z. Three projections show the moving suffix and destination bounding box. Contact with another panel box is a conservative warning. No full moving assembly, free-loop dynamics or torsion model. Browser tests include pin edit invalidation, a repeated identifier, motion scrubbing, side projection and CSV. Unit fixtures include pulse trains, bundle screening, breaker band boundaries, rotated endpoints and moving enclosure overlap. No robot connection, CAD publication or electrical sign-off.

## Current revision · catalogue, motion and electrical screening

Supersedes the planning-only and DC-only scope below. The local prototype includes 20 geometry entries, with no production release. Existing planning records remain unchanged until converted. Add a new TX/RX pair for legacy beam placeholders. The connected print fixture still represents the baseline 30 segments. Additional devices and measurements belong to the browser profile.

Run prototype/catalog.py with the same Python environment as mesh.py. It uses the cached local STEP files and generates catalog.json next to models.json. The build now needs both. CTRE files come from [CANcoder housing](https://ctre.download/cad/Cancoder_CAD.zip) and [CTRE CAD](https://github.com/CrossTheRoadElec/Device-CADs) for CANrange, CANdi, CANdle, Pigeon 2 and CANivore. The housing excludes the separate PCB. [Zippy 817](https://github.com/adafruit/Adafruit_CAD_Parts/tree/main/817%20Zippy%20Micro%20Switch) is a reference switch. [Adafruit 2168](https://www.adafruit.com/product/2168) uses a paired envelope with approximate lenses based on the QT50CM drawing. Confirm revision, dimensions and actual wiring. Four faces were skipped by the STL converter during the catalogue run. Reduced meshes and simplified bounds have no manufacturing tolerance guarantee. Do not publish supplier assets without reviewing rights.

The sample supports a secondary USB CANivore bus, explicit DIO, beam alignment and line-of-sight checks. Addresses remain globally unique by conservative policy. CTRE downstream connections such as LED loads, sensor supply rails, USB current and actual termination are unresolved engineering inputs. WAGO series and SB50 contact references are identification aids. Connector mating geometry, individual pins, crimp tooling and variant-specific leads are not surveyed. See source URLs in workshop.mjs.

Under Wiring open the workshop, set simultaneous current and voltage scenarios and identify actual protection and gauge. Mismatch suppresses the corresponding curve or resistance. The single-pulse adiabatic copper estimate assumes 8.96 g/cm³ density and 0.385 J/(g K) heat capacity. Displayed pulse energy uses initial resistance. Exact REV ATO and Littelfuse ATO Smart Glow test points are checked without interpolation. No opening prediction for CB185, repeated pulses, conductor bundles or contacts. Data outside the reference model needs review.

Under each segment enter surveyed XYZ points then motion parameters, moving the destination and suffix of the path relative to a fixed source. Straight translation and Z rotation use up to 2 mm or 1 degree per sample, limited to 3000 steps. Checks include polyline length, segment tangent allowance for bends, keepouts and other panel envelopes. The test cannot prove physical routing, twist, connector strain, moving-body clearance or slack shape. Tests cover all eight new device profiles, beam occlusion, short harness, tight bend, intermediate collision, overload, missing loads, and browser checks at 1366 and 390 pixels. No robot test was run.

## Workshop survey · local prototype only

From Wiring open the workshop sheet. The example PDF uses the connected fixture (DFL channel 2 and CAN ID 2). A fresh interactive session intentionally starts before assigning DFL. Saved browser designs can differ. Use the in-app print option for the current configuration. CSV and print cover all routed and blocked segments regardless of filter. Unassigned loads and planning-only entries require separate reconciliation with the inventory. Signoffs in the task simulator never constitute electrical release.

The reference card profiles in workshop.mjs cite FIRST 2026 R609–622, REV PDH, WCP, Power Sonic, Vivid Hosting, Limelight and WPILib. No 2027 rule certification. This sample uses high-current PDH slots 0–19, individual protection choices, direct radio power and two data-only AUX camera ports. Ratings are proposed, not observations. The common feed includes two battery-side wires, two positive segments and the return. DC screening assumes equal outgoing and return lengths on paired segments, nominal copper resistivity 0.01724 Ω mm²/m at 20°C and linear coefficient 0.00393/°C. Sum simultaneous PDH input currents, not motor phase currents. Additional common resistance is entered in mΩ. No branch contact resistance, transient, thermal, breaker trip or battery simulation. Missing circuits invalidate a whole-robot interpretation.

Record disconnected mock-up lengths, reserve, physical connector IDs and optional XYZ points in model mm. A path change marks a previous measurement stale. Invalid points cannot replace the automatic 3D path. Validation checks endpoint proximity to envelopes, broad bounds, other panel boxes and user keepouts. It cannot verify individual pins, CAD surfaces, moving geometry, actual bend radius or service clearance. Automatic suggestions still stop at deck handoffs. The printed sheet and CSV are survey aids only.

Before release obtain the actual harness BOM and connector/contact variants, physical mounting and terminal coordinates, cable data, as-built network and protection, simultaneous load logs and season rule review. Require independent inspection including crimp tooling, retention, routing at full travel, continuity, polarity, isolation and supervised tests. The eight planning-only types remain unqualified. No production or robot connection.

Tests cover reference segment count, resistance, shared drop, load voltage, stale allocation, survey collision rejection, desktop and simulated mobile data entry, overload warnings and CSV download. Print fixture generated in Chrome with 30 entries.

## Deck routing and parts selection · local revision

Open the cables overlay, filter by device or network, then open the route map. Move a device on the panel or reserve a rectangle for service access. The board recomputes while dragging and the 3D view uses committed coordinates. Existing saved positions take precedence over revised sample defaults. A blocked path has a reason and no fallback geometry. A changed bundle invalidates the affected connection signoffs and pit clearance. The app does not check actual installation.

The 5 mm grid reserves corners and uses rectangular component envelopes with a nominal 6 mm margin, estimated perimeter exits, and penalties for turns and congestion. Feed, return, branches, CAN and signals are separate. CAN order is a proximity suggestion independent of addresses. One line represents a bundle. Lengths exclude connector drops, strain relief, service slack and runs beyond deck handoffs. Paths can overlap or cross. Do not cut cable or energize from this example. Validate exact ports and orientation, moving envelopes, clamps, bend radii, network topology, polarity, gauge, protection, ratings and current rules before workshop use.

20 searchable entries include 12 geometry types (including an approximate battery). Single-instance assemblies open the installed example. Eight planning entries do not participate in physical routing. Future catalogue additions need verified geometry, ports, compatibility and scoped availability. No universal FRC catalogue is assumed.

Run node prototype/test-routes.mjs with the local mesh cache and node prototype/test.mjs with PLAYWRIGHT_MODULE configured after building. The connected seed has 30 deck segments. Chrome desktop and touch emulation cover filters, reserved-area blocking and removal, movement, search and adding CANcoder as planning data.

The 2027 robot project anchors a configuration. Systems describe function, assemblies describe manufacture, planned instances describe positions, and serialized components describe actual hardware. A device can serve several systems without duplicate demand. Key each link by project, configuration, option, occurrence and version. Never match interchangeable units by display name. Private Studio concepts and approved competition, prototype, practice and rehearsal scopes stay separate.

## Ordered delivery

P0
1. Inventory routes, roles, permissions, current sources and regression cases against b7b23f3.
2. Local interactive lab using sample records and existing Studio rendering. Validate interaction before changing live screens.
3. Contextual back, season and primary robot selection with explicit choice on ambiguity.
4. Extend robot_studio_build_mappings, subsystem, assembly, BOM, configuration and component links with planned identity. Preserve source revisions.
5. Shared device catalogue. Track model fidelity, provenance and permitted distribution.
6. G3 template preview and selective application. Keep all previous projects intact.
7. Functional tree plus requirement, interface and decision records. Retain task and inspection history.
8. Studio selection and placement sync. One mounting frame, explicit units, review for unmapped geometry.
9. Use existing Onshape snapshots, freshness, revision comparison and release holds. Reconcile manually if ambiguous.
10. Separate project-scoped engineering, wiring, task, CAD, software and approval rights. Enforce server-side.

P1
11. Validate component imagery, exact models and port definitions.
12. Port wiring editor and equivalent touch controls.
13. Power and CAN proposals with explicit review, scope and conflict checks.
14. Panel geometry and bidirectional placement with Studio.
15. Hardware configuration, software references and calibration review.
16. Reuse project tasks, dependencies, workshop calendar and alerts.
17. Reuse build packages, procurement, inventory and installations.
18. Invalidate affected inspection evidence on change. Use existing event handoff and maintenance records.
19. Phone workflow, offline drafts, expiry, version conflict and performance tests.
20. Isolated role and accessibility tests, recovery, release gates, live readback and workshop acceptance.

P2 includes motion-aware cable routing, optimisation and telemetry comparison after hardware verification.

## Lab boundary

Steps 1–2 only. The standalone file bundles the existing RobotStudioCanvas, build revision comparison and season graph with synthetic local state. No credentials, network calls, controller writes, purchases, real assignments or Onshape edits. Local mesh sources stay outside public assets. Positions, dimensions, channels, wiring, scoring of readiness, sample roles, dates and stock are demonstration data. The panel is a planning plane, not a mounting drawing. Rounded or reduced meshes can omit faces. A real design needs manufacturer drawings, measured clearances, electrical review and physical tests.

Run prototype/mesh.py in the local engineering environment, then node prototype/build.mjs from apps/dashboard_web. Output lives in docs/staging/g3-lab.local. Do not publish team or supplier CAD before rights and model review.
