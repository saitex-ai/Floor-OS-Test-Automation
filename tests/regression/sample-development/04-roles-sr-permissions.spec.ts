import * as allure from 'allure-js-commons';
import type { Browser } from '@playwright/test';
import { test, expect } from '../../../src/fixtures/sample-development-sprint1.fixtures';
import { loginAsUser, userCredentials } from '../../../src/fixtures/multi-user';
import type { ModuleCredentials } from '../../../src/config/env';
import { SrPermissionsPage } from '../../../src/pages/sample-development/sr-permissions.page';

/**
 * Sample Development — Roles & Responsibilities: SR Creation & Assignment
 * Permissions (Sprint 1).
 *
 * Story: https://app.clickup.com/t/z941abtz9j
 * Test-case set: https://app.clickup.com/t/z941abwhcr (14 TCs)
 * Test-case doc: test-cases/sample-development/roles-sr-creation-assignment-permissions.md
 *
 * Confirmed live on dev 2026-12-03, as alice (Admin) and the merchandiser
 * login (SAMPLE_DEVELOPMENT_MERCH_*_DEV, "Mia Merchandiser", job role
 * job.sd-tech-merch = Tech Merch).
 *
 * How dev implements the story (asserted as it behaves, not as worded in
 * the TCs):
 * - The Role Master is Control Center → Access → Permissions
 *   (/admin/roles). The "Can create Sample Request" flag is the capability
 *   role `sd.request.create`, granted as an associated (composite) role of
 *   the four permitted job roles job.sd-merchandising-manager,
 *   job.sd-tech-merch, job.sd-development-manager and
 *   job.sd-development-merch. Its description says it is "also what makes
 *   a person eligible to be an Assignee". There is no Final QC job role in
 *   Sample Development on dev; Cutting / Sewing / Wash / Finishing share
 *   job.sd-production-floor. TC:1 reads these roles and never edits them.
 * - Creation routes: "New sample request" (opens Manual entry) with a
 *   "More options" menu of "Manual entry" and "AI assistant". There is no
 *   Buyer portal route on dev (/sample-development/buyer-portal is "Not
 *   Found"), so every Buyer portal step is fixme'd as not implemented yet.
 * - Assignee: the wizard header's "Assignee" combobox and the detail
 *   page's "Reassign" → "New assignee" both list the same 10 people (from
 *   /sample-requests/assignees), out of ~95 enabled users. Every one of
 *   them holds a permitted job role, directly or through a composite (bob
 *   and Rocket Raja through `tech-mer`, Sathish through the superseded
 *   job.merchandising-manager). Not listed, even when searched: Dave
 *   QCLead (qc-lead), Vera SRViewer and Phan Planning (both
 *   job.sd-sample-planner). The disabled qa.merch.tc20 is rightly absent.
 *
 * Logins: only alice and the Tech Merch login exist on dev. Cases that need
 * another role read SAMPLE_DEVELOPMENT_<ROLE>_USER_DEV / _PASSWORD_DEV (see
 * ROLE_LOGINS) and are fixme'd while those are unset, so they light up once
 * the logins are added. Cases that need a user's roles changed (TC:12,
 * TC:13) stay fixme: the roles are shared by every tester.
 *
 * Test data: TC:2 and TC:8 each create one Sample Request through Manual
 * entry. An SR can't be deleted (its detail page only offers Reassign), so
 * each carries QA_TAG in its free-text "Art style" field. TC:8 reassigns
 * only the SR it created itself.
 *
 * Findings (2026-12-03): no candidate bugs — every permission check that
 * could be run behaves as the story says.
 */

const QA_TAG = 'QA-AUTO pw-hybrid-framework test data - safe to delete';

const ENV_PREFIX = 'SAMPLE_DEVELOPMENT';

/** Extra logins, read from SAMPLE_DEVELOPMENT_<key>_USER_<ENV> / _PASSWORD_<ENV>. */
const ROLE_LOGINS = {
  techMerch: 'MERCH',
  merchandisingManager: 'MERCHMANAGER',
  developmentManager: 'DEVMANAGER',
  developmentMerch: 'DEVMERCH',
  /** A Cutting Operator (job.sd-production-floor only), i.e. no permitted role. */
  noAccess: 'NOACCESS',
  washMerch: 'WASHMERCH',
  samplePlanner: 'SAMPLEPLANNER',
  cadOperator: 'CADOPERATOR',
  finalQc: 'FINALQC',
  /** User B of TC:11: several roles, none of them permitted (e.g. Wash Operator + Final QC). */
  multiRoleNoAccess: 'MULTIROLE_NOACCESS',
} as const;

const creds = (key: keyof typeof ROLE_LOGINS): ModuleCredentials | undefined =>
  userCredentials(ENV_PREFIX, ROLE_LOGINS[key]);

const needsLogin = (what: string, key: keyof typeof ROLE_LOGINS): string =>
  `needs ${what} login on dev — set ${ENV_PREFIX}_${ROLE_LOGINS[key]}_USER_DEV / _PASSWORD_DEV`;

/** Runs `fn` as another user in an isolated browser context. */
async function asUser(
  browser: Browser,
  login: ModuleCredentials,
  fn: (sr: SrPermissionsPage) => Promise<void>,
): Promise<void> {
  const session = await loginAsUser(browser, login.username, login.password);
  try {
    await fn(new SrPermissionsPage(session.page));
  } finally {
    await session.close();
  }
}

/** The four job roles the story permits, as dev names them. */
const PERMITTED_JOB_ROLES = [
  'job.sd-merchandising-manager',
  'job.sd-tech-merch',
  'job.sd-development-manager',
  'job.sd-development-merch',
];

/** Every other Sample Development job role the TC names (no Final QC role exists on dev). */
const OTHER_JOB_ROLES = [
  'job.sd-wash-merch',
  'job.sd-sample-planner',
  'job.sd-cad-operator', // CAD Operator / Consumptionist
  'job.sd-cad-pattern-operator',
  'job.sd-cad-marker-operator',
  'job.sd-production-floor', // Cutting / Sewing / Wash / Finishing
];

const CREATE_CAPABILITY = 'sd.request.create';

/** Dev users holding a permitted role (checked in the Role Master 2026-12-03). */
const PERMITTED_PEOPLE = [
  'Mia Merchandiser', // Tech Merch
  'Erin TechMer', // Tech Merch (via tech-mer)
  'Mina MerchManager', // Merchandising Manager
  'Devi DevManager', // Development Manager
];

/** Dev users with no permitted role (checked in the Role Master 2026-12-03). */
const NOT_PERMITTED_PEOPLE = [
  { search: 'Dave', name: 'Dave QCLead' }, // qc-lead
  { search: 'Vera', name: 'Vera SRViewer' }, // Sample Planner
  { search: 'Phan', name: 'Phan Planning' }, // Sample Planner
];

/** Fewer than this many people means the picker is not the whole user master (~95 enabled). */
const FULL_USER_MASTER_FLOOR = 30;

test.describe('Sample Development - Roles & Responsibilities: SR Creation & Assignment Permissions', () => {
  test.beforeEach(async () => {
    await allure.epic('Sample Development');
    await allure.feature('Roles & Responsibilities — SR Creation & Assignment Permissions');
    await allure.owner('Sample Development QA');
  });

  test('TC:1 Verify "Can create Sample Request" is set only for the 4 permitted roles in the Role Master', async ({
    roleMasterPage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941abwhct', 'TC:1 (ClickUp)');
    test.setTimeout(180_000);

    for (const role of PERMITTED_JOB_ROLES) {
      await test.step(`${role} grants ${CREATE_CAPABILITY}`, async () => {
        expect(await roleMasterPage.associatedRoles(role)).toContain(CREATE_CAPABILITY);
      });
    }
    for (const role of OTHER_JOB_ROLES) {
      await test.step(`${role} does not grant ${CREATE_CAPABILITY}`, async () => {
        expect(await roleMasterPage.associatedRoles(role)).not.toContain(CREATE_CAPABILITY);
      });
    }
  });

  test('TC:2 Verify a Tech Merch user can use all three SR creation routes', async ({
    browser,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941abwhcu', 'TC:2 (ClickUp)');
    const login = creds('techMerch');
    test.skip(!login, needsLogin('a Tech Merch', 'techMerch'));
    test.setTimeout(300_000);

    await asUser(browser, login!, async (sr) => {
      await test.step('"New sample request" is visible and enabled', async () => {
        await sr.openList();
        await sr.expectNewSampleRequestAvailable();
        await sr.expectRouteMenuOffersManualAndAi();
      });
      await test.step('Manual entry opens the wizard without a permission error', async () => {
        await sr.openManualEntry();
      });
      await test.step('AI assistant opens without a permission error', async () => {
        await sr.openList();
        await sr.openAiAssistant();
      });
      await test.step('An SR saves via Manual entry', async () => {
        const id = await sr.createQaSampleRequest(QA_TAG);
        expect(id).toMatch(/^Sample_\d{4}_\d+$/);
      });
    });
  });

  test('TC:2 Verify a Tech Merch user can use all three SR creation routes — Buyer portal review and AI assistant save', async () => {
    await allure.tms('https://app.clickup.com/t/z941abwhcu', 'TC:2 (ClickUp)');
    test.fixme(
      true,
      'not implemented yet: dev has no Buyer portal route (2026-12-03); saving through the AI ' +
        'assistant is a free-form conversation, covered by the AI assistant story',
    );
  });

  test('TC:3 Verify Merchandising Manager, Development Manager and Development Merch can create an SR', async ({
    browser,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941abwhcv', 'TC:3 (ClickUp)');
    const logins = (
      [
        ['Merchandising Manager', 'merchandisingManager'],
        ['Development Manager', 'developmentManager'],
        ['Development Merch', 'developmentMerch'],
      ] as const
    ).flatMap(([role, key]) => {
      const login = creds(key);
      return login ? [{ role, login }] : [];
    });
    test.fixme(
      logins.length === 0,
      'needs Merchandising Manager, Development Manager and Development Merch logins on dev — set ' +
        `${ENV_PREFIX}_{MERCHMANAGER,DEVMANAGER,DEVMERCH}_USER_DEV / _PASSWORD_DEV ` +
        '(merchmgr1 and devmanager3d hold the first two roles; nobody holds Development Merch yet)',
    );
    test.setTimeout(150_000 + logins.length * 150_000);

    for (const { role, login } of logins) {
      await asUser(browser, login, async (sr) => {
        await test.step(`${role}: "New sample request" offers Manual entry and AI assistant`, async () => {
          await sr.openList();
          await sr.expectNewSampleRequestAvailable();
          await sr.expectRouteMenuOffersManualAndAi();
          await sr.openAiAssistant();
        });
        await test.step(`${role}: an SR saves via Manual entry`, async () => {
          expect(await sr.createQaSampleRequest(QA_TAG)).toMatch(/^Sample_\d{4}_\d+$/);
        });
      });
    }
  });

  test('TC:4 Verify a Cutting Operator cannot create an SR on any route', async ({ browser }) => {
    await allure.tms('https://app.clickup.com/t/z941abwhcw', 'TC:4 (ClickUp)');
    const login = creds('noAccess');
    test.fixme(
      !login,
      `needs a non-permitted role login (e.g. Finance) on dev — ${needsLogin('a Cutting Operator', 'noAccess')}`,
    );

    await asUser(browser, login!, async (sr) => {
      await test.step('"New sample request" and its Manual entry / AI assistant routes are not available', async () => {
        await sr.openList();
        await sr.expectNewSampleRequestUnavailable();
      });
      // Buyer portal review: not implemented on dev yet (no route exists).
    });
  });

  test('TC:5 Verify other non-permitted roles cannot create an SR (Wash Merch, Sample Planner, CAD, QC)', async ({
    browser,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941abwhcx', 'TC:5 (ClickUp)');
    const logins = (
      [
        ['Wash Merch', 'washMerch'],
        ['Sample Planner', 'samplePlanner'],
        ['CAD Operator', 'cadOperator'],
        ['Final QC', 'finalQc'],
      ] as const
    ).flatMap(([role, key]) => {
      const login = creds(key);
      return login ? [{ role, login }] : [];
    });
    test.fixme(
      logins.length === 0,
      'needs a non-permitted role login (e.g. Finance) on dev — set ' +
        `${ENV_PREFIX}_{WASHMERCH,SAMPLEPLANNER,CADOPERATOR,FINALQC}_USER_DEV / _PASSWORD_DEV`,
    );
    test.setTimeout(90_000 + logins.length * 90_000);

    for (const { role, login } of logins) {
      await asUser(browser, login, async (sr) => {
        await test.step(`${role}: "New sample request" is not available on any route`, async () => {
          await sr.openList();
          await sr.expectNewSampleRequestUnavailable();
        });
      });
    }
  });

  test('TC:6 Verify a non-permitted user cannot open the SR creation page by direct URL', async ({
    browser,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941abwhcy', 'TC:6 (ClickUp)');
    const login = creds('noAccess');
    test.fixme(
      !login,
      `needs a non-permitted role login (e.g. Finance) on dev — ${needsLogin('a Cutting Operator', 'noAccess')}`,
    );

    await asUser(browser, login!, async (sr) => {
      await test.step('The New sample request URL does not open the wizard', async () => {
        await sr.gotoNewSampleRequestUrl();
        await sr.expectCreatePageBlocked();
      });
    });
  });

  test('TC:7 Verify the Assignee dropdown lists only users holding one of the 4 permitted roles', async ({
    browser,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941abwhcz', 'TC:7 (ClickUp)');
    // The TC logs in as a Development Merch; nobody holds that role on dev,
    // so the Tech Merch login (another permitted role) opens the wizard.
    const login = creds('techMerch');
    test.skip(!login, needsLogin('a Tech Merch', 'techMerch'));
    test.setTimeout(150_000);

    await asUser(browser, login!, async (sr) => {
      await sr.openList();
      await sr.openManualEntry();

      await test.step('Assignee lists the permitted-role users and not the user master', async () => {
        const names = await sr.assigneeNames();
        for (const person of PERMITTED_PEOPLE) expect(names).toContain(person);
        for (const person of NOT_PERMITTED_PEOPLE) expect(names).not.toContain(person.name);
        expect(names.length).toBeLessThan(FULL_USER_MASTER_FLOOR);
      });
      await test.step('Sample Planner and QC users are not offered even when searched by name', async () => {
        await sr.expectAssigneeSearchExcludes(NOT_PERMITTED_PEOPLE);
      });
    });
  });

  test('TC:8 Verify reassigning an SR enforces the same 4-role restriction', async ({
    srPermissionsPage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941abwhd0', 'TC:8 (ClickUp)');
    test.setTimeout(240_000);

    // The TC starts from an SR owned by a Development Merch; nobody holds
    // that role on dev, so the SR is created for Mia Merchandiser (Tech Merch).
    const id = await test.step('Create an SR assigned to a Tech Merch', async () => {
      const created = await srPermissionsPage.createQaSampleRequest(QA_TAG, 'Mia Merchandiser');
      await srPermissionsPage.expectDetailAssignee('Mia Merchandiser');
      return created;
    });

    await test.step('Reassign offers only permitted-role users', async () => {
      await srPermissionsPage.openSampleRequest(id);
      await srPermissionsPage.openReassign();
      const names = await srPermissionsPage.reassignNames();
      expect(names).toContain('Mina MerchManager');
      for (const person of NOT_PERMITTED_PEOPLE) expect(names).not.toContain(person.name);
      expect(names.length).toBeLessThan(FULL_USER_MASTER_FLOOR);
    });
    await test.step('A Sample Planner or QC user cannot be found to select', async () => {
      await srPermissionsPage.expectReassignSearchExcludes(NOT_PERMITTED_PEOPLE);
    });
    await test.step('Reassigning to the Merchandising Manager saves', async () => {
      await srPermissionsPage.handOverTo('Mina MerchManager');
      await srPermissionsPage.openSampleRequest(id);
      await srPermissionsPage.expectDetailAssignee('Mina MerchManager');
    });
  });

  test('TC:9 Verify a Buyer portal submission lands with, or is claimable by, a permitted Assignee', async () => {
    await allure.tms('https://app.clickup.com/t/z941abwhd1', 'TC:9 (ClickUp)');
    test.fixme(
      true,
      'not implemented yet: dev has no Buyer portal submission route (2026-12-03); also needs a Wash Merch login',
    );
  });

  test('TC:10 Verify the AI Assistant route applies the same Assignee restriction', async () => {
    await allure.tms('https://app.clickup.com/t/z941abwhd2', 'TC:10 (ClickUp)');
    test.fixme(
      true,
      'needs a Development Manager login, and asking the AI assistant to assign by name is a ' +
        'free-form LLM conversation with no stable prompts/answers to assert (manual status: skip)',
    );
  });

  test('TC:11 Verify a user with multiple roles is eligible when at least one role is permitted', async ({
    srPermissionsPage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941abwhd3', 'TC:11 (ClickUp)');
    test.setTimeout(150_000);

    // alice holds Tech Merch (through tech-mer) next to many non-permitted
    // roles (planner, supervisor, qc and costing roles); Pat Proposer holds
    // Tech Merch + Wash Merch; Dave QCLead holds qc-lead, operator and no
    // permitted role. Confirmed in the Role Master 2026-12-03.
    await test.step('A multi-role user with one permitted role can create an SR', async () => {
      await srPermissionsPage.openList();
      await srPermissionsPage.expectNewSampleRequestAvailable();
      await srPermissionsPage.openManualEntry();
      await srPermissionsPage.expectAssigneeValue('Alice Planner');
    });
    await test.step('Multi-role users with a permitted role appear in the Assignee dropdown', async () => {
      await srPermissionsPage.expectAssigneeSearchFinds('Alice', 'Alice Planner');
      await srPermissionsPage.expectAssigneeSearchFinds('Pat', 'Pat Proposer');
    });
    await test.step('A multi-role user with no permitted role does not appear', async () => {
      await srPermissionsPage.expectAssigneeSearchExcludes([
        { search: 'Dave', name: 'Dave QCLead' },
      ]);
    });
  });

  test('TC:11 Verify a user with multiple roles is eligible when at least one role is permitted — User B cannot create', async ({
    browser,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941abwhd3', 'TC:11 (ClickUp)');
    const login = creds('multiRoleNoAccess');
    test.fixme(
      !login,
      `needs a non-permitted role login (e.g. Finance) on dev — ${needsLogin('a multi-role user with no permitted role (e.g. Wash Operator + Final QC)', 'multiRoleNoAccess')}`,
    );

    await asUser(browser, login!, async (sr) => {
      await test.step('"New sample request" is not available to User B', async () => {
        await sr.openList();
        await sr.expectNewSampleRequestUnavailable();
      });
    });
  });

  test('TC:12 Verify losing a permitted role removes SR creation and Assignee eligibility', async () => {
    await allure.tms('https://app.clickup.com/t/z941abwhd4', 'TC:12 (ClickUp)');
    test.fixme(
      true,
      "needs an Admin to change a test user's role (Development Merch → Wash Operator) and back; " +
        'this suite never edits roles, which every tester shares — needs a dedicated disposable user',
    );
  });

  test('TC:13 Verify gaining a permitted role grants SR creation and Assignee eligibility', async () => {
    await allure.tms('https://app.clickup.com/t/z941abwhd8', 'TC:13 (ClickUp)');
    test.fixme(
      true,
      "needs an Admin to add Merchandising Manager to a Sample Planner user's roles and back; " +
        'this suite never edits roles, which every tester shares — needs a dedicated disposable user',
    );
  });

  test('TC:14 Verify non-permitted roles can still be assigned downstream tasks generated by an SR', async () => {
    await allure.tms('https://app.clickup.com/t/z941abwhdb', 'TC:14 (ClickUp)');
    test.fixme(
      true,
      'needs operator users: nobody holds job.sd-cad-operator or job.sd-production-floor on dev ' +
        '(2026-12-03), and a new SR shows Cutting / Sewing / Washing / QC as "Not applicable" until ' +
        'its downstream stages are reached',
    );
  });
});
