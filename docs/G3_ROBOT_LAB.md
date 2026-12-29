# G3 engineering workspace · approved plan and prototype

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
