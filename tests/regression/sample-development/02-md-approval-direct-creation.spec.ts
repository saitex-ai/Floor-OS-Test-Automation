import * as allure from 'allure-js-commons';
import type { Browser } from '@playwright/test';
import { test } from '../../../src/fixtures/sample-development-sprint1.fixtures';
import { loginAsUser, userCredentials } from '../../../src/fixtures/multi-user';
import { CompanyMasterApprovalPage } from '../../../src/pages/sample-development/company-master-approval.page';
import { CustomerEscapeHatchPage } from '../../../src/pages/sample-development/customer-escape-hatch.page';

/**
 * Sample Development — Sprint 1 — Master Data Approval — Direct Creation Mode
 * (No Master Approver).
 *
 * ClickUp test-case set: https://app.clickup.com/t/z941abvecw (23 TCs).
 * Doc: test-cases/sample-development/md-approval-direct-creation.md.
 * Confirmed live on dev 2026-12-03.
 *
 * Where the setting lives: the story's factory-level "Requires Master
 * Approval" is the per-company switch **"Master Data Approval Required"** on
 * Master Data → Company Master (…/company?edit=<code>). Users whose sign-in
 * names no company fall under the company marked "Default company" — on dev
 * that is SAITEX-VN "Saitex Vietnam Manufacturing", with the switch **on
 * (Yes)**. Only an administrator can change it.
 *
 * Shared-setting rule: SAITEX-VN's switch is shared by every tester on dev,
 * so this suite never changes it. Every TC that needs it at "No" (or needs it
 * flipped) is test.fixme'd with "changes a shared factory setting — needs user
 * OK"; whatever is checkable at the current "Yes" is automated (for TC:05 and
 * TC:15–TC:23 in a separate test with the same ClickUp link).
 *
 * Logins: alice (admin) is the module login. The Requester is the
 * merchandiser (SAMPLE_DEVELOPMENT_MERCH_*_DEV, role job.sd-tech-merch); there
 * is no Master Manager login, so those cases are fixme'd.
 *
 * Test data (all QA-AUTO + Date.now(), never deleted — the app has no delete):
 * - Draft customers "QA-AUTO MDA02 … <ts>" raised by the merchandiser through
 *   the escape hatch (TC:05, TC:15). They stay in the review queue.
 * - Inactive, non-default companies "QA-AUTO MDA02 Company <code>" (TC:04,
 *   TC:05) — the suite's own, so flipping their switch touches nobody.
 *
 * Why new records each run (not a fixed seed set): the story is about how a
 * *new* master value is created under each setting of the company switch,
 * and a raised customer's state change is one-way (no delete, no return to
 * Draft), so seed records would only last one run. The companies are created
 * inactive and non-default so no user falls under them and they never show
 * in company pickers; the customers stay Draft (never approved here), so they
 * don't reach other modules' customer pickers. To be agreed with the QA lead.
 *
 * App vs. ClickUp wording (asserted as the app has it, not bugs):
 * - The escape hatch is "Add new value" under "No buyers match." (ClickUp:
 *   "Not in the list? Create the master value"); it opens the Customer Master
 *   "New Customer" form in a new tab.
 * - The SR field is "Buyer" (ClickUp: "Customer"); an active customer's
 *   status reads "Approved" (ClickUp: "Active").
 *
 * Observed, not asserted (no TC covers it): under "Yes", alice (admin) still
 * gets "Create" and an Active checkbox on the escape-hatch form, while the
 * merchandiser gets "Submit for approval" with no Active toggle.
 */

/** Read-only reference record (dev, 2026-12-03). The tests re-assert both flags, so a change shows up as a failure. */
const DEFAULT_COMPANY = { code: 'SAITEX-VN', name: 'Saitex Vietnam Manufacturing' };

const cu = (id: string) => `https://app.clickup.com/t/${id}`;
const SHARED_SETTING =
  'changes a shared factory setting — needs user OK. Needs "Master Data Approval Required" = No on the default company SAITEX-VN, which is Yes on dev (2026-12-03) and shared by every tester.';
const NO_MASTER_MANAGER =
  'needs a Master Manager login — none is provisioned on dev (only alice/admin and the merchandiser).';

const uniqueName = (label: string) => `QA-AUTO MDA02 ${label} ${Date.now()}`;
/** 5 characters: "Q" + 4 random base-36 (a 6-character code never opened on dev 2026-12-03). */
const uniqueCompanyCode = () =>
  `Q${Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, '0')}`;

/** Logs in as the merchandiser (the story's Requester) in a fresh context; skips when the login isn't set. */
async function asRequester(browser: Browser) {
  const creds = userCredentials('SAMPLE_DEVELOPMENT', 'MERCH');
  test.skip(!creds, 'SAMPLE_DEVELOPMENT_MERCH_USER/PASSWORD not set for this environment');
  const session = await loginAsUser(browser, creds!.username, creds!.password);
  session.page.setDefaultTimeout(30_000);
  return {
    ...session,
    escapeHatch: new CustomerEscapeHatchPage(session.page),
    companyForm: new CompanyMasterApprovalPage(session.page),
  };
}

test.describe('Sample Development - Master Data Approval — Direct Creation Mode', () => {
  test.beforeEach(async () => {
    // Fresh merchandiser logins, Master Data's slow first load and a new tab per escape hatch.
    test.setTimeout(300_000);
    await allure.epic('Sample Development');
    await allure.feature('Master Data Approval — Direct Creation Mode');
    await allure.owner('Sample Development QA');
  });

  // ── 1. The setting itself ─────────────────────────────────────────────

  test('TC:1 [Setting] Verify the setting defaults to Yes, matching current Saitex behaviour', async ({
    companyMasterApprovalPage,
  }) => {
    await allure.tms(cu('z941abved0'), 'TC:1 (ClickUp)');
    await test.step('Open the factory settings of the default company: "Requires Master Approval" shows Yes', async () => {
      await companyMasterApprovalPage.openCompany(DEFAULT_COMPANY.code, DEFAULT_COMPANY.name);
      await companyMasterApprovalPage.expectDefaultCompany(true);
      await companyMasterApprovalPage.expectApprovalRequired(true);
      await companyMasterApprovalPage.expectApprovalHelpText();
    });
    await test.step('A brand-new factory starts with the setting on (Yes)', async () => {
      await companyMasterApprovalPage.openNewCompanyForm();
      await companyMasterApprovalPage.expectApprovalRequired(true);
      await companyMasterApprovalPage.cancel();
    });
  });

  test('TC:2 [Setting] Verify only an Admin can change the setting - Requester', async ({
    browser,
  }) => {
    await allure.tms(cu('z941abved1'), 'TC:2 (ClickUp)');
    const requester = await asRequester(browser);
    try {
      await test.step('As the Requester, open the factory settings: the setting is read-only', async () => {
        await requester.companyForm.openCompany(DEFAULT_COMPANY.code, DEFAULT_COMPANY.name);
        await requester.companyForm.expectApprovalRequired(true);
        await requester.companyForm.expectApprovalReadOnly();
      });
    } finally {
      await requester.close();
    }
  });

  test('TC:3 [Setting] Verify only an Admin can change the setting - Master Manager', async () => {
    await allure.tms(cu('z941abved2'), 'TC:3 (ClickUp)');
    test.fixme(true, NO_MASTER_MANAGER);
  });

  test('TC:4 [Setting] Verify an Admin can switch the gate off for the factory', async ({
    companyMasterApprovalPage,
  }) => {
    await allure.tms(cu('z941abved3'), 'TC:4 (ClickUp)');
    await test.step('As Admin, open the default factory: the setting is editable (not changed — shared)', async () => {
      await companyMasterApprovalPage.openCompany(DEFAULT_COMPANY.code, DEFAULT_COMPANY.name);
      await companyMasterApprovalPage.expectApprovalRequired(true);
      await companyMasterApprovalPage.expectApprovalEditable();
      await companyMasterApprovalPage.cancel();
    });

    // The switch itself is exercised on the suite's own (inactive, non-default) QA factory.
    const code = uniqueCompanyCode();
    const name = `QA-AUTO MDA02 Company ${code}`;
    await test.step('Create a QA factory with "Requires Master Approval" = Yes', async () => {
      await companyMasterApprovalPage.createQaCompany(code, name, true);
    });
    await test.step('As Admin, set it to No and save', async () => {
      await companyMasterApprovalPage.openCompany(code, name);
      await companyMasterApprovalPage.expectApprovalEditable();
      await companyMasterApprovalPage.setApprovalRequiredAndSave(false);
    });
    await test.step('Reopen the factory settings: the setting shows No', async () => {
      await companyMasterApprovalPage.openCompany(code, name);
      await companyMasterApprovalPage.expectApprovalRequired(false);
    });
  });

  test('TC:5 [Setting] Verify the setting is scoped to one factory, not to the whole instance', async ({
    browser,
    companyMasterApprovalPage,
  }) => {
    await allure.tms(cu('z941abved4'), 'TC:5 (ClickUp)');
    const code = uniqueCompanyCode();
    const name = `QA-AUTO MDA02 Company ${code}`;
    await test.step('Factory A (a QA factory) holds "No" while Factory B (the default factory) holds "Yes"', async () => {
      await companyMasterApprovalPage.createQaCompany(code, name, false);
      await companyMasterApprovalPage.openCompany(code, name);
      await companyMasterApprovalPage.expectApprovalRequired(false);
      await companyMasterApprovalPage.openCompany(DEFAULT_COMPANY.code, DEFAULT_COMPANY.name);
      await companyMasterApprovalPage.expectApprovalRequired(true);
    });

    const requester = await asRequester(browser);
    try {
      const customer = uniqueName('scope');
      await test.step('Factory B (Yes): a customer created through the escape hatch is Draft', async () => {
        await requester.escapeHatch.openSampleRequestForm();
        await requester.escapeHatch.searchBuyer(customer);
        const form = await requester.escapeHatch.openAddNewValue();
        await form.fillCustomer(customer);
        await form.submitForApproval();
        await form.expectCustomerStatus(customer, 'Draft');
      });
    } finally {
      await requester.close();
    }
  });

  test('TC:5 [Setting] Verify the setting is scoped to one factory - Factory A creates Active', async () => {
    await allure.tms(cu('z941abved4'), 'TC:5 (ClickUp)');
    test.fixme(
      true,
      'needs a Requester login whose sign-in names a factory with "Requires Master Approval" = No — every dev login falls under the default company SAITEX-VN (Yes); making another company the default, or switching SAITEX-VN off, changes a shared factory setting — needs user OK.',
    );
  });

  // ── 2. Direct creation — happy path when the setting is No ────────────

  test('TC:6 [Direct creation] Verify the master form offers Active and Save instead of Submit for approval', async () => {
    await allure.tms(cu('z941abved5'), 'TC:6 (ClickUp)');
    test.fixme(true, SHARED_SETTING);
  });

  test('TC:7 [Direct creation] Verify a new master value is created directly as Active', async () => {
    await allure.tms(cu('z941abved6'), 'TC:7 (ClickUp)');
    test.fixme(true, SHARED_SETTING);
  });

  test('TC:8 [Direct creation] Verify the brand-new value is immediately usable and the SR goes straight to Active', async () => {
    await allure.tms(cu('z941abved7'), 'TC:8 (ClickUp)');
    test.fixme(true, SHARED_SETTING);
  });

  // ── 3. Nothing to review anywhere in this factory ─────────────────────

  test('TC:9 [No review] Verify the review surface is absent for every role - Requester', async () => {
    await allure.tms(cu('z941abved8'), 'TC:9 (ClickUp)');
    test.fixme(true, SHARED_SETTING);
  });

  test('TC:10 [No review] Verify the review surface is absent for every role - Admin', async () => {
    await allure.tms(cu('z941abved9'), 'TC:10 (ClickUp)');
    test.fixme(true, SHARED_SETTING);
  });

  test('TC:11 [No review] Verify the review surface is absent for every role - Master Manager', async () => {
    await allure.tms(cu('z941abveda'), 'TC:11 (ClickUp)');
    test.fixme(true, `${NO_MASTER_MANAGER} Also ${SHARED_SETTING}`);
  });

  // ── 4. Parity — only the gate differs ─────────────────────────────────

  test('TC:12 [Parity] Verify the escape hatch is identical under both settings - No', async () => {
    await allure.tms(cu('z941abvedb'), 'TC:12 (ClickUp)');
    test.fixme(true, SHARED_SETTING);
  });

  test('TC:13 [Parity] Verify the escape hatch is identical under both settings - Yes', async ({
    browser,
  }) => {
    await allure.tms(cu('z941abvedc'), 'TC:13 (ClickUp)');
    const requester = await asRequester(browser);
    try {
      await test.step('Start a Sample Request and reach a Buyer with no matching value: the escape hatch is offered', async () => {
        await requester.escapeHatch.openSampleRequestForm();
        await requester.escapeHatch.searchBuyer(uniqueName('nomatch'));
        await requester.escapeHatch.expectNoBuyerMatchWithEscapeHatch();
      });
      await test.step('Select it: the Customer Master form opens with the standard fields and validation', async () => {
        const form = await requester.escapeHatch.openAddNewValue();
        await form.expectStandardFields();
        await form.expectRequiredValidationOnEmptySubmit();
        await form.closeTab();
      });
    } finally {
      await requester.close();
    }
  });

  test('TC:14 [Parity] Verify what the switch changes, end to end - No / Save / available / Active / hidden / Active', async () => {
    await allure.tms(cu('z941abvedd'), 'TC:14 (ClickUp)');
    test.fixme(true, SHARED_SETTING);
  });

  test('TC:15 [Parity] Verify what the switch changes, end to end - Yes / Submit for approval / hidden / Draft / shown / Master hold', async ({
    browser,
    customerEscapeHatchPage,
  }) => {
    await allure.tms(cu('z941abvedf'), 'TC:15 (ClickUp)');
    const customer = uniqueName('yes-e2e');
    const requester = await asRequester(browser);
    try {
      await test.step('Open the Customer Master form through the escape hatch: primary action "Submit for approval", Active toggle hidden', async () => {
        await requester.escapeHatch.openSampleRequestForm();
        await requester.escapeHatch.searchBuyer(customer);
        const form = await requester.escapeHatch.openAddNewValue();
        await form.expectApprovalForm();
        await test.step('Fill a unique customer and submit: it is created as Draft', async () => {
          await form.fillCustomer(customer);
          await form.submitForApproval();
          await form.expectCustomerStatus(customer, 'Draft');
        });
        await form.closeTab();
      });
      await test.step('Back on a Sample Request, the new customer is offered as Draft in the Buyer field', async () => {
        await requester.escapeHatch.expectBuyerOffered('QA-AUTO MDA02 yes-e2e', customer, 'Draft');
        await requester.escapeHatch.pickBuyer(customer);
      });
    } finally {
      await requester.close();
    }
    await test.step('The "Masters needing review" band is shown, listing the new Draft customer', async () => {
      await customerEscapeHatchPage.openCustomerList();
      await customerEscapeHatchPage.expectInReviewBand(customer);
    });
  });

  test('TC:15 [Parity] Verify what the switch changes, end to end - Yes / SR on Master hold', async () => {
    await allure.tms(cu('z941abvedf'), 'TC:15 (ClickUp)');
    test.fixme(
      true,
      'Step 4 (submit the SR with the new Draft customer → "Master hold") needs a full SR submission: the Draft customer has no seasons, so a Draft season must be raised too, then the 8-step wizard completed — the existing CreateSampleRequestPage wizard flow fails on dev 2026-12-03 (wizard changed); the manual wizard is being rebuilt in spec 03.',
    );
  });

  test('TC:16 [Parity] Verify every master-backed dropdown behaves the same way when the setting is No - Customer Master', async () => {
    await allure.tms(cu('z941abvedh'), 'TC:16 (ClickUp)');
    test.fixme(true, SHARED_SETTING);
  });

  // ── 5. Switching the setting — forward-only ───────────────────────────
  // Each case has a read-only part (the setting's own forward-only note, and
  // an existing customer in the starting status) and a fixme'd switch.

  const switching: Array<{
    tc: number;
    id: string;
    title: string;
    status?: 'Draft' | 'Approved' | 'Inactive' | 'Rejected';
  }> = [
    {
      tc: 17,
      id: 'z941abvedk',
      title: 'Verify switching to Yes governs only records created after the switch',
    },
    {
      tc: 18,
      id: 'z941abvedm',
      title: 'Verify flipping the switch never rewrites an existing record - Draft / Yes / No',
      status: 'Draft',
    },
    {
      tc: 19,
      id: 'z941abvedp',
      title: 'Verify flipping the switch never rewrites an existing record - Active / Yes / No',
      status: 'Approved',
    },
    {
      tc: 20,
      id: 'z941abvedq',
      title: 'Verify flipping the switch never rewrites an existing record - Rejected / Yes / No',
      status: 'Rejected',
    },
    {
      tc: 21,
      id: 'z941abvedr',
      title: 'Verify flipping the switch never rewrites an existing record - Inactive / Yes / No',
      status: 'Inactive',
    },
    {
      tc: 22,
      id: 'z941abvedt',
      title: 'Verify flipping the switch never rewrites an existing record - Active / No / Yes',
      status: 'Approved',
    },
    {
      tc: 23,
      id: 'z941abvedu',
      title: 'Verify flipping the switch never rewrites an existing record - Inactive / No / Yes',
      status: 'Inactive',
    },
  ];

  for (const c of switching) {
    test(`TC:${c.tc} [Switching] ${c.title} - read-only part`, async ({
      companyMasterApprovalPage,
      customerEscapeHatchPage,
    }) => {
      await allure.tms(cu(c.id), `TC:${c.tc} (ClickUp)`);
      await test.step('The setting states it applies only to records created from now on', async () => {
        await companyMasterApprovalPage.openCompany(DEFAULT_COMPANY.code, DEFAULT_COMPANY.name);
        await companyMasterApprovalPage.expectApprovalHelpText();
      });
      if (c.status) {
        const status = c.status;
        await test.step(`A customer record exists with status "${status}"`, async () => {
          await customerEscapeHatchPage.openCustomerList();
          await customerEscapeHatchPage.expectStatusHasRecords(status);
        });
      }
    });

    test(`TC:${c.tc} [Switching] ${c.title}`, async () => {
      await allure.tms(cu(c.id), `TC:${c.tc} (ClickUp)`);
      test.fixme(true, SHARED_SETTING.replace('Needs', 'Flips'));
    });
  }
});
