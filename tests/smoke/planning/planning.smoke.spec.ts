import * as allure from 'allure-js-commons';
import { test, expect } from '../../../src/fixtures/planning.fixtures';
import { ensureQaFacility } from '../../../src/pages/planning/qa-facility';

const QA_AUTO_MARKER = 'QA-AUTO — Planning smoke test data (pw-hybrid-framework). Safe to delete.';

/**
 * Planning — Smoke suite. Module-loads check plus one happy-path test per
 * capability as they're built out, same shape as CRM's smoke suite
 * (tests/smoke/crm/smoke-recent.spec.ts) — minimal, no exhaustive field
 * coverage (that's what regression is for).
 */
test.describe('Planning module', () => {
  test.beforeEach(async () => {
    await allure.epic('Planning');
    await allure.feature('Smoke');
    await allure.owner('Planning QA');
  });

  test('loads after shell login', async ({ planningPage }) => {
    await planningPage.open();
    await planningPage.expectLoaded();
  });

  // Since the 2026-10-16 dev deploy the create forms generate the code on save
  // (CAL-0001…, and likewise for work centres and machines), so none is typed.
  // Since the 2026-10-28 dev deploy they're in two steps: step 1's "Save &
  // continue" creates the record.
  test('Create Calendar: successful creation with a name only', async ({
    calendarsListPage,
    calendarFormPage,
  }) => {
    await calendarsListPage.open();
    await calendarsListPage.expectLoaded();
    await calendarsListPage.openNewCalendar();
    await calendarFormPage.expectOnCreatePage();

    await calendarFormPage.fillRequired({ name: `Playwright Smoke Calendar ${Date.now()}` });
    await calendarFormPage.create();
    await calendarFormPage.expectCreatedSuccessfully();
    expect(await calendarFormPage.finish()).toMatch(/^CAL-\d+$/);
  });

  test('Create Work Centre: successful creation with the required fields set', async ({
    workCentresListPage,
    workCentreFormPage,
  }) => {
    await workCentresListPage.open();
    await workCentresListPage.expectLoaded();
    await workCentresListPage.openNewWorkCentre();
    await workCentreFormPage.expectOnCreatePage();

    await workCentreFormPage.fillRequired({ name: `Playwright Smoke WC ${Date.now()}` });
    await workCentreFormPage.create();
    await workCentreFormPage.expectCreatedSuccessfully();
  });

  // Qualifications moved into operator profiles on the 2026-10-14 dev deploy
  // (the old Qualifications screen is gone). Read-only on purpose: adding a
  // row would edit a seed profile the suite doesn't own, so this checks the
  // add-a-qualification path is there and cancels without saving. It opens a
  // profile whose employee resolves: "Operator unavailable" profiles have no
  // add row, and on dev they fill the first page.
  test('Operators & Qualifications: a profile shows its qualifications and the add row', async ({
    operatorsListPage,
    operatorProfilePage,
  }) => {
    await operatorsListPage.open();
    await operatorsListPage.expectLoaded();
    await operatorsListPage.openFirstResolvedProfile();
    await operatorProfilePage.expectLoaded();

    await operatorProfilePage.startEditing();
    await operatorProfilePage.openQualificationsStep();
    await operatorProfilePage.expectAddQualificationRow();
    await operatorProfilePage.cancelEditing();
  });

  test('Create Machine: successful creation with a work centre assigned', async ({
    machinesListPage,
    machineFormPage,
    facilityFormPage,
    workCentreFormPage,
    workCentresListPage,
  }) => {
    // Facility is required since the 2026-11 build and has no default: the machine goes in a
    // QA-AUTO facility (created on the first run on an environment, reused after) and on a QA
    // work centre this test creates. Never a real one. Work centre codes are generated
    // (WC-0001…), so the centre is found by its name and picked by the code it was given.
    const facility = await ensureQaFacility(facilityFormPage, machineFormPage);
    const centreName = `QA-AUTO Playwright Smoke WC ${Date.now()}`;
    await workCentreFormPage.open();
    await workCentreFormPage.fillRequired({ name: centreName });
    expect(await workCentreFormPage.submitCreate(), `create work centre ${centreName}`).toBe(
      'submitted',
    );
    const workCentre = await workCentresListPage.codeOf(centreName);

    await machinesListPage.open();
    await machinesListPage.expectLoaded();
    await machinesListPage.openNewMachine();
    await machineFormPage.expectOnCreatePage();
    await machineFormPage.fillRequired({ facility, workCentre });
    // A machine has no name, so a system link carries the QA-AUTO marker.
    await machineFormPage.addSystemLink(
      'QA-AUTO',
      'Planning smoke test data (pw-hybrid-framework). Safe to delete.',
    );
    await machineFormPage.create();
    await machineFormPage.expectCreatedSuccessfully();
  });

  test('Create Facility: successful creation with the required fields set', async ({
    facilityFormPage,
  }) => {
    await facilityFormPage.open();
    await facilityFormPage.fillRequired({
      name: `QA-AUTO Playwright Smoke Facility ${Date.now()}`,
      purpose: QA_AUTO_MARKER,
    });
    expect(await facilityFormPage.submitCreate()).toBe('submitted');
  });

  // A new activity is saved as a Draft; required fields are only enforced at
  // Send for approval, so the draft is all the smoke needs.
  test('Create Activity: saved as a draft', async ({ activitiesListPage, activityFormPage }) => {
    await activitiesListPage.open();
    await activitiesListPage.openNew();
    await activityFormPage.expectOnCreatePage();
    await activityFormPage.fillAllRequired(`QA-AUTO Playwright Smoke Activity ${Date.now()}`);
    expect(await activityFormPage.create()).toBe('submitted');
    await activityFormPage.expectCreatedAsDraft();
  });

  test('Create Recipe: successful creation, then one operation added', async ({
    recipesListPage,
    recipeFormPage,
    recipeDetailPage,
    operationFormPage,
  }) => {
    // Not expectLoaded(): it waits for a row, and uat had no recipes on 2026-12-30.
    await recipesListPage.open();
    await recipesListPage.openNew();
    await recipeFormPage.expectOnCreatePage();
    await recipeFormPage.fillAllRequired(`QA-AUTO Playwright Smoke ${Date.now()}`, {
      fillsActivity: undefined, // picked below
    });
    await recipeFormPage.selectAnyFillsActivity();
    expect(await recipeFormPage.create()).toBe('submitted');
    const code = await recipeDetailPage.createdCode();
    await recipeDetailPage.expectLoaded(code);

    const operation = 'QA-AUTO smoke operation';
    await recipeDetailPage.openNewOperation();
    await operationFormPage.expectOpenForCreate();
    await operationFormPage.fill({ step: '10', name: operation, standardMinutes: '15' });
    expect(await operationFormPage.create()).toBe('submitted');
    await recipeDetailPage.expectOperationRow(operation);
  });

  // Stops at step 2 on purpose: a TAC takes up a real order line and can't carry
  // a QA-AUTO marker, so the smoke checks the cycles get planned (plan-preview,
  // no write) and cancels. Every line of every offered order can be taken by
  // real TACs (uat had one free line on 2026-12-30), hence the skip.
  test('New TAC: an order line plans its proposed cycles', async ({ tacNewPage }) => {
    await tacNewPage.open();
    const order = await tacNewPage.pickOrderWithFreeLine();
    test.skip(order === null, 'No offered order has a line without a live TAC on this environment');

    await tacNewPage.continueToLeadTime();
    await tacNewPage.expectProposedCycles();
    await tacNewPage.cancel();
  });

  test('Planning board: every department it offers opens on the Board view', async ({
    planningBoardPage,
  }) => {
    test.setTimeout(240_000);
    await planningBoardPage.open();
    await planningBoardPage.expectLoaded();
    const departments = await planningBoardPage.departments();
    expect(departments, 'departments offered').toContain('Sewing');
    for (const department of departments) {
      await planningBoardPage.selectDepartment(department);
      await planningBoardPage.expectLoaded();
    }
  });

  test('Approvals: the Inbox and Policies pages load', async ({ approvalsPage }) => {
    await approvalsPage.openInbox();
    await approvalsPage.expectInboxLoaded();
    await approvalsPage.openPolicies();
    await approvalsPage.expectPoliciesLoaded();
  });
});
