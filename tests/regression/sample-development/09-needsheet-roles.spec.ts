import * as allure from 'allure-js-commons';
import type { Browser } from '@playwright/test';
import { test, expect } from '../../../src/fixtures/sample-development.fixtures';
import { loginAsUser, userCredentials } from '../../../src/fixtures/multi-user';
import { NeedsheetListPage } from '../../../src/pages/sample-development/needsheet-list.page';
import { NeedsheetDetailPage } from '../../../src/pages/sample-development/needsheet-detail.page';

/**
 * Sample Development — Needsheet: the five roles, access by action and
 * notification events.
 *
 * Story: https://app.clickup.com/t/z941ac05t8
 * ClickUp test-case set: https://app.clickup.com/t/z941ac4e0j (37 TCs)
 * Doc: test-cases/sample-development/needsheet-roles-access-notifications.md
 * Confirmed live on dev 2026-12-08.
 *
 * Strictly read-only: the tests only open pages, export, open History and
 * read the notification feed. Nothing is saved, submitted, approved,
 * rejected or reopened, because the needsheets are shared dev data and
 * can't be deleted.
 *
 * Test data: NS-2026-0001 (Approved, reopened and re-approved on 4 Dec) and
 * NS-2026-0002 (Awaiting audit since 8 Dec). Other testers can move them,
 * so each test checks the status first and skips when it no longer fits.
 *
 * Logins (optional, tests skip when blank): SAMPLE_DEVELOPMENT_MERCH_*
 * (merchandiser, Merchandiser only), _AUDIT_* (audit1, the only approver),
 * _BOMMERCH_* (bommerch1) and _DEVMANAGER_* (devmanager3d). The project's
 * default login, alice, holds Merchandiser plus the approver role (TC:22).
 * There is no shared Merchandising manager login.
 */
const NS = {
  approved: 'NS-2026-0001',
  awaiting: 'NS-2026-0002',
};

const TMS: Record<number, string> = {
  1: 'z941ac4e13',
  2: 'z941ac4e14',
  3: 'z941ac4e15',
  4: 'z941ac4e16',
  5: 'z941ac4e17',
  6: 'z941ac4e18',
  7: 'z941ac4e19',
  8: 'z941ac4e1a',
  9: 'z941ac4e1b',
  10: 'z941ac4e1c',
  11: 'z941ac4e1m',
  12: 'z941ac4e1n',
  13: 'z941ac4e1p',
  14: 'z941ac4e1q',
  15: 'z941ac4e1r',
  16: 'z941ac4e1t',
  17: 'z941ac4e1u',
  18: 'z941ac4e1v',
  19: 'z941ac4e1w',
  20: 'z941ac4e1x',
  21: 'z941ac4e25',
  22: 'z941ac4e26',
  23: 'z941ac4e27',
  24: 'z941ac4e28',
  25: 'z941ac4e29',
  26: 'z941ac4e2a',
  27: 'z941ac4e2b',
  28: 'z941ac4e2c',
  29: 'z941ac4e2d',
  30: 'z941ac4e2e',
  31: 'z941ac4e2g',
  32: 'z941ac4e2h',
  33: 'z941ac4e2j',
  34: 'z941ac4e2k',
  35: 'z941ac4e2m',
  36: 'z941ac4e2n',
  37: 'z941ac4e2p',
};
const tms = (n: number) => allure.tms(`https://app.clickup.com/t/${TMS[n]}`, `TC:${n} (ClickUp)`);

type Role = 'MERCH' | 'AUDIT' | 'BOMMERCH' | 'DEVMANAGER';
const ROLE_ENV: Record<Role, string> = {
  MERCH: 'SAMPLE_DEVELOPMENT_MERCH_USER_<ENV> / _PASSWORD_<ENV>',
  AUDIT: 'SAMPLE_DEVELOPMENT_AUDIT_USER_<ENV> / _PASSWORD_<ENV>',
  BOMMERCH: 'SAMPLE_DEVELOPMENT_BOMMERCH_USER_<ENV> / _PASSWORD_<ENV>',
  DEVMANAGER: 'SAMPLE_DEVELOPMENT_DEVMANAGER_USER_<ENV> / _PASSWORD_<ENV>',
};

const VIEW_ONLY_NOTE =
  'View only. You can open and export this needsheet; only the merchandiser edits it, and the audit team approves or rejects it.';
const AUDIT_VIEW_ONLY_NOTE =
  'View only. The audit team acts once the merchandiser submits it for audit.';
const EDIT_ACTIONS = ['Save', 'Submit for audit', 'Resubmit for audit', 'Reopen', 'Add sale order'];
const AUDIT_ACTIONS = ['Approve', 'Approve and add levels', 'Reject'];
const isApproved = (s: string) => s === 'approved';
const isAwaitingAudit = (s: string) => /await/i.test(s);

/**
 * Runs `body` as `role` in its own browser context, or skips the test when
 * that role's login isn't configured.
 */
async function asRole(
  browser: Browser,
  role: Role,
  body: (pages: { list: NeedsheetListPage; detail: NeedsheetDetailPage }) => Promise<void>,
): Promise<void> {
  const creds = userCredentials('SAMPLE_DEVELOPMENT', role);
  test.skip(!creds, `needs ${ROLE_ENV[role]}`);
  const session = await loginAsUser(browser, creds!.username, creds!.password);
  try {
    await body({
      list: new NeedsheetListPage(session.page),
      detail: new NeedsheetDetailPage(session.page),
    });
  } finally {
    await session.close();
  }
}

/** Opens `code` and skips the test when it is no longer in the status the case needs. */
async function openInStatus(
  detail: NeedsheetDetailPage,
  code: string,
  fits: (status: string) => boolean,
  wanted: string,
): Promise<void> {
  const status = await detail.open(code);
  test.skip(!fits(status), `${code} is now "${status}", the case needs ${wanted}`);
}

test.describe('Sample Development — Needsheet roles, access and notifications', () => {
  // One worker for the whole file: parallel sign-ins of the same dev user
  // (audit1, merchandiser) were intermittently refused with "Invalid username
  // or password" (2026-12-08). 'default' keeps going after a failure.
  test.describe.configure({ mode: 'default', timeout: 180_000 });

  // ---------------------------------------------------------------- Create needsheet by role

  test('TC:1 Verify The Merchandiser Sees Create Needsheet On The List', async ({ browser }) => {
    await tms(1);
    await asRole(browser, 'MERCH', async ({ list }) => {
      await test.step('Sign in as the merchandiser and open Needsheet', async () => {
        await list.open();
      });
      await test.step('Create needsheet and Export are shown', async () => {
        await list.expectCreateButtonShown(true);
      });
    });
  });

  test('TC:2 Verify Create Needsheet Is Hidden For The Audit Team', async ({ browser }) => {
    await tms(2);
    await asRole(browser, 'AUDIT', async ({ list }) => {
      await test.step('Sign in as audit1 and open Needsheet', async () => {
        await list.open();
      });
      await test.step('Every needsheet is listed; Create needsheet is not shown', async () => {
        await list.expectRowsInclude([NS.approved, NS.awaiting]);
        await list.expectCreateButtonShown(false);
      });
    });
  });

  test('TC:3 Verify Create Needsheet Is Hidden For The Merchandising Manager, Development Manager And BOM Merchandiser', async ({
    browser,
  }) => {
    await tms(3);
    // No shared Merchandising manager login on dev: checked for the other two roles.
    for (const role of ['BOMMERCH', 'DEVMANAGER'] as const) {
      await asRole(browser, role, async ({ list }) => {
        await test.step(`${role}: the list loads and Create needsheet is not shown`, async () => {
          await list.open();
          await list.expectRowsInclude([NS.approved, NS.awaiting]);
          await list.expectCreateButtonShown(false);
        });
      });
    }
  });

  // ---------------------------------------------------------------- View-only roles

  test('TC:4 Verify The Audit Team Can Open A Needsheet, Export It And Open History', async ({
    browser,
  }) => {
    await tms(4);
    await asRole(browser, 'AUDIT', async ({ detail }) => {
      await test.step(`Open ${NS.approved}`, async () => {
        await detail.open(NS.approved);
      });
      await test.step('Export downloads the needsheet items', async () => {
        expect(await detail.exportItems()).toBe(`${NS.approved}-items.csv`);
      });
      await test.step('History opens, newest first', async () => {
        expect(await detail.openHistory()).toContain(`${NS.approved} · newest first`);
        await detail.closeHistory();
      });
    });
  });

  test('TC:5 Verify The Merchandising Manager Sees A View Only Note With Fields As Text', async () => {
    await tms(5);
    test.skip(
      true,
      'no shared Merchandising manager login on dev (sathish.nagarajan is a personal account)',
    );
  });

  for (const [n, role, label] of [
    [6, 'DEVMANAGER', 'The Development Manager'],
    [7, 'BOMMERCH', 'The BOM Merchandiser'],
  ] as const) {
    test(`TC:${n} Verify ${label} Has No Edit Control At Any Status`, async ({ browser }) => {
      await tms(n);
      // No Draft needsheet on dev: checked on Awaiting audit and Approved.
      await asRole(browser, role, async ({ detail }) => {
        for (const code of [NS.awaiting, NS.approved]) {
          await test.step(`${code}: View only note, no edit or audit control`, async () => {
            await detail.open(code);
            await detail.expectViewOnlyNote(VIEW_ONLY_NOTE);
            await detail.expectNoItemEditControls();
            await detail.expectActionsHidden([...EDIT_ACTIONS, ...AUDIT_ACTIONS]);
          });
        }
      });
    });
  }

  test('TC:8 Verify View-only Roles Can Export And Open History', async ({ browser }) => {
    await tms(8);
    for (const role of ['BOMMERCH', 'DEVMANAGER'] as const) {
      await asRole(browser, role, async ({ detail }) => {
        await test.step(`${role}: Export downloads and History opens`, async () => {
          await detail.open(NS.approved);
          expect(await detail.exportItems()).toBe(`${NS.approved}-items.csv`);
          expect(await detail.openHistory()).toContain('Approved');
          await detail.closeHistory();
        });
      });
    }
  });

  // ---------------------------------------------------------------- Merchandiser by status

  test('TC:9 Verify The Merchandiser Can Edit Every Item And Save In Draft', async () => {
    await tms(9);
    test.skip(
      true,
      'no Draft needsheet on dev (NS-2026-0002 was submitted 8 Dec); a new one cannot be created (z941ac3vef). Saving would also change shared data.',
    );
  });

  test('TC:10 Verify The Merchandiser Gets No Item Edit Control In Awaiting Audit Except The Remark', async ({
    browser,
  }) => {
    await tms(10);
    await asRole(browser, 'MERCH', async ({ detail }) => {
      await test.step(`Open ${NS.awaiting} (Awaiting audit)`, async () => {
        await openInStatus(detail, NS.awaiting, isAwaitingAudit, 'Awaiting audit');
      });
      await test.step('The header says it is waiting for the audit team', async () => {
        await detail.expectTextShown(['Awaiting audit', 'Waiting for the audit team.']);
      });
      await test.step('Overridden qty and Override reason are read-only', async () => {
        await detail.expectOverridesReadOnly();
      });
      await test.step('No Submit, Add sale order or Remove line', async () => {
        await detail.expectActionsHidden([
          'Submit for audit',
          'Resubmit for audit',
          'Add sale order',
          'Remove line',
        ]);
      });
    });
  });

  test('TC:11 Verify The Merchandiser Can Edit The Remark In Awaiting Audit And Approved', async ({
    browser,
  }) => {
    await tms(11);
    // §5.1: remark editable in any status except Locked. The AC disagree — raised as z941ac4e34.
    await allure.issue('https://app.clickup.com/t/z941ac4e34', 'z941ac4e34 (story conflict)');
    await asRole(browser, 'MERCH', async ({ detail }) => {
      for (const [code, fits, wanted] of [
        [NS.awaiting, isAwaitingAudit, 'Awaiting audit'],
        [NS.approved, isApproved, 'Approved'],
      ] as const) {
        await test.step(`${code} (${wanted}): every Remark is editable and Save is shown`, async () => {
          await openInStatus(detail, code, fits, wanted);
          await detail.expectRemarksEditable();
          await detail.expectActionsVisible(['Save']);
        });
      }
    });
  });

  test('TC:12 Verify Approve And Reject Are Never Shown To The Merchandiser', async ({
    browser,
  }) => {
    await tms(12);
    await asRole(browser, 'MERCH', async ({ detail }) => {
      for (const code of [NS.awaiting, NS.approved]) {
        await test.step(`${code}: no Approve, Approve and add levels or Reject`, async () => {
          await detail.open(code);
          await detail.expectActionsHidden(AUDIT_ACTIONS);
        });
      }
    });
  });

  test('TC:13 Verify The Merchandiser Sees Reopen And The PO Action On An Approved Sample Needsheet', async ({
    browser,
  }) => {
    await tms(13);
    await asRole(browser, 'MERCH', async ({ detail }) => {
      await test.step(`Open ${NS.approved} (Approved, Sample)`, async () => {
        await openInStatus(detail, NS.approved, isApproved, 'Approved');
      });
      await test.step('Reopen is shown, and Raise supplier PO or its reason', async () => {
        await detail.expectActionsVisible(['Reopen']);
        await detail.expectTextShown([/^Raise supplier PO/]);
      });
    });
  });

  test('TC:14 Verify A Blocked Action Shows Its Reason In Place Of The Button', async ({
    browser,
  }) => {
    await tms(14);
    await asRole(browser, 'MERCH', async ({ detail }) => {
      await test.step(`Open ${NS.approved} (Approved)`, async () => {
        await openInStatus(detail, NS.approved, isApproved, 'Approved');
      });
      await test.step('Refresh stock is blocked: its reason shows instead of a button', async () => {
        await detail.expectTextShown(['Refresh stock: no stock source yet']);
        await detail.expectActionsHidden(['Refresh stock']);
      });
      // Dev 2026-12-09: Purchase Orders is live, so Raise supplier PO is now a
      // real button here (it was "Purchase Orders module unavailable").
      await test.step('Raise supplier PO is available as a button', async () => {
        await detail.expectActionsVisible(['Raise supplier PO']);
      });
    });
  });

  test('TC:15 Verify Raise Supplier PO Is Not Shown On An Approved Bulk Needsheet', async () => {
    await tms(15);
    test.skip(true, 'no Bulk needsheet on dev');
  });

  test('TC:16 Verify Nothing Is Editable For Anyone In Locked, Including The Remark', async () => {
    await tms(16);
    test.skip(true, 'Locked needs POs and receipts — Purchase Orders module not on dev');
  });

  test("TC:17 Verify In Reopened PO'd Items Are Locked Except Their Remark", async () => {
    await tms(17);
    test.skip(true, 'needs supplier POs — Purchase Orders module not on dev');
  });

  // ---------------------------------------------------------------- Audit team

  test('TC:18 Verify The Audit Team Sees Approve And Reject While Awaiting Audit', async ({
    browser,
  }) => {
    await tms(18);
    await asRole(browser, 'AUDIT', async ({ detail }) => {
      await test.step(`Open ${NS.awaiting} (Awaiting audit)`, async () => {
        await openInStatus(detail, NS.awaiting, isAwaitingAudit, 'Awaiting audit');
      });
      await test.step('The approval card shows L1 · Audit team Reviewing', async () => {
        await detail.expectAwaitingAuditApprovalCard();
      });
      await test.step('Approve, Approve and add levels and Reject are shown (not clicked)', async () => {
        await detail.expectActionsVisible(AUDIT_ACTIONS);
      });
    });
  });

  test('TC:19 Verify The Audit Team Sees A View Only Note On An Approved Needsheet', async ({
    browser,
  }) => {
    await tms(19);
    await asRole(browser, 'AUDIT', async ({ detail }) => {
      await test.step(`Open ${NS.approved} (Approved)`, async () => {
        await openInStatus(detail, NS.approved, isApproved, 'Approved');
      });
      await test.step('View only note; no Approve or Reject', async () => {
        await detail.expectViewOnlyNote(AUDIT_VIEW_ONLY_NOTE);
        await detail.expectActionsHidden(AUDIT_ACTIONS);
      });
    });
  });

  test('TC:20 Verify The Audit Team Sees A View Only Note On A Draft Needsheet', async () => {
    await tms(20);
    test.skip(true, 'no Draft needsheet on dev (create blocked by z941ac3vef)');
  });

  test('TC:21 Verify The Audit Team Has No Item Edit Control', async ({ browser }) => {
    await tms(21);
    await asRole(browser, 'AUDIT', async ({ detail }) => {
      for (const code of [NS.awaiting, NS.approved]) {
        await test.step(`${code}: only the item search box, no edit action`, async () => {
          await detail.open(code);
          await detail.expectNoItemEditControls();
          await detail.expectActionsHidden([...EDIT_ACTIONS, 'Refresh stock']);
        });
      }
    });
  });

  // ---------------------------------------------------------------- Multi-role and enforcement

  test('TC:22 Verify A User With Merchandiser And Audit Roles Gets Both Sets Of Actions', async ({
    needsheetListPage: list,
    needsheetDetailPage: detail,
  }) => {
    await tms(22);
    // alice (project login) holds Merchandiser plus the needsheet approver role.
    await test.step('Create needsheet is shown on the list', async () => {
      await list.open();
      await list.expectCreateButtonShown(true);
    });
    await test.step(`Open ${NS.awaiting} (Awaiting audit)`, async () => {
      await openInStatus(detail, NS.awaiting, isAwaitingAudit, 'Awaiting audit');
    });
    await test.step('Merchandiser and audit actions are both shown (not clicked)', async () => {
      await detail.expectActionsVisible(['Save', 'Withdraw', 'Approve', 'Reject']);
    });
  });

  test("TC:23 Verify A View-only Role's Direct API Call To Edit A Needsheet Is Refused Without Disclosing Data", async () => {
    await tms(23);
    test.skip(
      true,
      "direct write API calls not run on shared dev data — needs a manual check with the API owner's ok",
    );
  });

  test("TC:24 Verify A Merchandiser's Direct API Call To Approve Is Refused", async () => {
    await tms(24);
    test.skip(
      true,
      'not run (would change state if not refused); the merchandiser already gets 403 reading the approval request',
    );
  });

  test('TC:25 Verify Removing A Role Mid-session Changes Access At The Next Request', async () => {
    await tms(25);
    test.skip(true, 'needs a user admin to change roles');
  });

  test('TC:26 Verify Every Denied Attempt Is Logged With User, Role, Endpoint And Time', async () => {
    await tms(26);
    test.skip(true, 'needs server log access');
  });

  // ---------------------------------------------------------------- History

  test('TC:27 Verify History Records The Role Held At The Time For Every Entry', async () => {
    await tms(27);
    await allure.issue('https://app.clickup.com/t/z941ac3vec', 'z941ac3vec');
    test.fixme(
      true,
      'BUG: audit approve / reject History entries show "Ada Audit" with no role (ClickUp z941ac3vec)',
    );
  });

  test("TC:28 Verify History Keeps The Old Role After A User's Role Changes", async () => {
    await tms(28);
    test.skip(true, 'needs a user admin to change roles');
  });

  test('TC:29 Verify History Has No Edit Or Delete Control For Any Role', async ({ browser }) => {
    await tms(29);
    for (const role of ['MERCH', 'AUDIT'] as const) {
      await asRole(browser, role, async ({ detail }) => {
        await test.step(`${role}: History lists entries newest first, Close is the only button`, async () => {
          await detail.open(NS.approved);
          expect(await detail.openHistory()).toContain(`${NS.approved} · newest first`);
          await detail.expectHistoryReadOnly();
          await detail.closeHistory();
        });
      });
    }
  });

  // ---------------------------------------------------------------- Notifications

  test('TC:30 Verify Submit For Audit Notifies The Audit Team', async ({ browser }) => {
    await tms(30);
    await asRole(browser, 'AUDIT', async ({ detail }) => {
      await detail.open(NS.approved);
      await test.step('audit1 has a "sent … for approval" notification per needsheet submission', async () => {
        const submitted = (await detail.notifications()).filter(
          (n) => n.type_key === 'approval.request.awaiting' && n.payload.entityType === 'needsheet',
        );
        expect(submitted.map((n) => n.payload.entityCode)).toEqual(
          expect.arrayContaining([NS.approved, NS.awaiting]),
        );
        for (const n of submitted) {
          expect(n.rendered_summary).toMatch(
            /sent Needsheet NS-\d{4}-\d{4} .* for approval\. You are on Audit team\./,
          );
        }
      });
    });
  });

  test('TC:31 Verify Resubmit After Reopen Tells Audit The Reason And Items To Approve', async () => {
    await tms(31);
    await allure.issue('https://app.clickup.com/t/z941ac4e32', 'z941ac4e32');
    test.fixme(
      true,
      'BUG: resubmit after reopen sends only the generic "sent for approval" message, without the reason or items (ClickUp z941ac4e32)',
    );
  });

  test('TC:32 Verify Approve Notifies The Merchandiser And The Merchandising Manager', async ({
    browser,
  }) => {
    await tms(32);
    // No shared Merchandising manager login: checked for the merchandiser.
    await asRole(browser, 'MERCH', async ({ detail }) => {
      await detail.open(NS.approved);
      await test.step(`The merchandiser has "… approved Needsheet ${NS.approved}"`, async () => {
        const approved = (await detail.notifications()).filter(
          (n) => n.type_key === 'approval.request.approved' && n.payload.entityCode === NS.approved,
        );
        expect(approved.length).toBeGreaterThan(0);
        for (const n of approved) {
          expect(n.rendered_summary).toContain(`approved Needsheet ${NS.approved}`);
        }
      });
    });
  });

  test('TC:33 Verify Reject Notifies The Merchandiser And The Merchandising Manager With The Note', async () => {
    await tms(33);
    test.skip(true, "the only rejection on dev was of alice's submission; needs a fresh reject");
  });

  test('TC:34 Verify Reopen Notifies The Audit Team And The Merchandising Manager With The Reason', async () => {
    await tms(34);
    await allure.issue('https://app.clickup.com/t/z941ac4e31', 'z941ac4e31');
    test.fixme(
      true,
      'BUG: reopening a needsheet sends no notification to the audit team (ClickUp z941ac4e31)',
    );
  });

  test('TC:35 Verify Raising A Supplier PO Notifies Purchasing And The Merchandiser', async () => {
    await tms(35);
    test.skip(true, 'Purchase Orders module not on dev');
  });

  test('TC:36 Verify A Receipt Notifies The Merchandiser And The Development Manager', async () => {
    await tms(36);
    test.skip(true, 'Purchase Orders module not on dev');
  });

  test('TC:37 Verify A New Approved BOM Revision Notifies The Merchandiser And BOM Merchandiser', async () => {
    await tms(37);
    test.skip(true, 'needs a BOM revision approved on a style with an open needsheet');
  });
});
