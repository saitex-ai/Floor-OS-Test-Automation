import * as allure from 'allure-js-commons';
import { test } from '../../../src/fixtures/master-data.fixtures';

/**
 * Master Data — Smoke suite. Module-loads check plus one happy-path test
 * per capability as they're built out, same shape as CRM's smoke suite
 * (tests/smoke/crm/smoke-recent.spec.ts) — minimal, no exhaustive field
 * coverage (that's what regression is for).
 *
 * Create Department and Create Employee are skipped since 2026-12-16: dev's
 * data migration removed the "New department" and "New Employee" buttons
 * (Departments is now "one row per code, edited in place"). They're kept
 * so they can be pointed at the new way to add records, if there is one.
 */
test.describe('Master Data module', () => {
  test.beforeEach(async () => {
    await allure.epic('Master Data');
    await allure.feature('Smoke');
    await allure.owner('Master Data QA');
  });

  test('loads after shell login', async ({ masterDataPage }) => {
    await masterDataPage.open();
    await masterDataPage.expectLoaded();
  });

  test.skip('Create Department: successful creation with code, name and calendar', async ({
    departmentsListPage,
    departmentFormPage,
  }) => {
    await departmentsListPage.open();
    await departmentsListPage.expectLoaded();
    await departmentsListPage.openNewDepartment();
    await departmentFormPage.expectOnCreatePage();

    await departmentFormPage.fillRequired({
      code: `PW${Date.now().toString().slice(-8)}`,
      name: `Playwright Smoke Dept ${Date.now()}`,
    });
    await departmentFormPage.create();
    await departmentFormPage.expectCreatedSuccessfully();
  });

  test.skip('Create Employee: successful creation with a department assigned', async ({
    employeesListPage,
    employeeFormPage,
  }) => {
    await employeesListPage.open();
    await employeesListPage.expectLoaded();
    await employeesListPage.openNewEmployee();
    await employeeFormPage.expectOnCreatePage();

    await employeeFormPage.fillRequired({
      fullName: `Playwright Smoke Employee ${Date.now()}`,
    });
    await employeeFormPage.create();
    await employeeFormPage.expectCreatedSuccessfully();
  });

  test('Create Site: successful creation with code, name, country and timezone', async ({
    sitesListPage,
    siteFormPage,
  }) => {
    await sitesListPage.open();
    await sitesListPage.expectLoaded();
    await sitesListPage.openNewSite();
    await siteFormPage.expectOnCreatePage();

    await siteFormPage.fillRequired({
      code: `PWS${Date.now().toString().slice(-7)}`,
      name: `Playwright Smoke Site ${Date.now()}`,
    });
    await siteFormPage.create();
    await siteFormPage.expectCreatedSuccessfully();
  });
});
