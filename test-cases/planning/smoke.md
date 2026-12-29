# Planning — Smoke suite

- **Purpose:** a quick check that each main Planning area opens and that its core create flow saves. One happy path per area; field-level coverage is in `tests/regression/planning/`.
- **Automated in:** [`tests/smoke/planning/planning.smoke.spec.ts`](../../tests/smoke/planning/planning.smoke.spec.ts), project `smoke-planning` (`npm run test:smoke:dev` runs it with the other modules).
- **Page objects:** the master-data pages in [`src/pages/planning/`](../../src/pages/planning/), plus [`planning-board.page.ts`](../../src/pages/planning/planning-board.page.ts), [`tac-new.page.ts`](../../src/pages/planning/tac-new.page.ts) and [`approvals.page.ts`](../../src/pages/planning/approvals.page.ts) (fixtures `planningBoardPage`, `tacNewPage`, `approvalsPage`).
- **Latest run:** 2026-12-30 as `alice`: all 11 cases pass on uat and on dev, each with 1 and with 2 workers.

**Test data:** the create tests leave one record per run, each marked QA-AUTO: a calendar, a work centre, a machine (in the shared QA-AUTO facility, with a QA-AUTO system link), a facility, an activity draft, and a recipe draft with one operation. The TAC, board and Approvals tests save nothing.

| #     | Test case                                                    | Steps                                                                                            | Expected result                                                                 |
| ----- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| SM-01 | Planning loads after shell login                             | 1. Open /planning.                                                                               | The Planning landing page.                                                      |
| SM-02 | Create Calendar with a name only                             | 1. New calendar → name → Save & continue → Finish.                                               | "Calendar created."; a generated CAL-n code.                                    |
| SM-03 | Create Work Centre with the required fields                  | 1. New work centre → required fields → Create.                                                   | "Work centre created."                                                          |
| SM-04 | Operators & Qualifications: a profile shows the add row      | 1. Open a resolved profile → Edit → Qualifications step → Cancel.                                | The add-a-qualification row is shown; nothing saved.                            |
| SM-05 | Create Machine with a work centre assigned                   | 1. QA-AUTO work centre → New machine in the QA-AUTO facility → Create.                           | "Machine created."                                                              |
| SM-06 | Create Facility with the required fields                     | 1. New facility → name, purpose (QA-AUTO), site, operator, working day → Save & continue → Done. | Saved.                                                                          |
| SM-07 | Create Activity as a draft                                   | 1. New activity → required fields → Create draft.                                                | "Activity created as a draft."                                                  |
| SM-08 | Create Recipe, then add one operation                        | 1. New recipe → required fields, any published activity → Create. 2. Edit → add an operation.    | Recipe detail page with its code; the operation's row is listed.                |
| SM-09 | New TAC: an order line plans its proposed cycles             | 1. New TAC → an order with a free line → that line → Continue. 2. Cancel.                        | plan-preview 200; "Lead time & TAC" step with "Proposed cycles"; nothing saved. |
| SM-10 | Planning board: every department offered opens on Board view | 1. Open /planning/planner. 2. Pick each department in the picker.                                | Each board finishes loading with the Board tab and "Orders to place".           |
| SM-11 | Approvals: Inbox and Policies load                           | 1. Open /approvals. 2. Open /approvals/policies.                                                 | Inbox and Policies headings, status tabs and table columns; New policy button.  |

## Notes for whoever picks this up next

- **SM-08:** "Fills activity" only offers published activities (drafts aren't, and its search matches names, not codes), and no seed activity exists on every environment (uat has no CUT-BULK). So the test picks any offered activity, a QA-AUTO one first, and only reads it. uat had no recipes at all on 2026-12-30, so the test doesn't wait for a list row.
- **SM-09 stops before Create TAC on purpose:** a TAC takes up a real order line and can't carry a QA-AUTO marker. The test skips when no offered order has a line without a live TAC (uat had exactly one free line on 2026-12-30).
- **SM-10:** departments differ by environment (uat's `?department=CUT` opens Sewing), so the test goes through whatever the Department picker offers and only requires Sewing. The Cutting board has taken 15–40 s to load on dev.
- UI changes found while building this (2026-12-30, dev + uat), fixed in the shared page objects: Activity "Closed by" is a picker (was a text box); the recipe's "Operations (N)" table is now "Operations and activities (N)", its add button "Add operation or activity", and the operation name column "Name".
