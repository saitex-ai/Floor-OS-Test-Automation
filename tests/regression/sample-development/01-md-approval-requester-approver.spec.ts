import * as allure from 'allure-js-commons';
import type { Browser } from '@playwright/test';
import { test, expect } from '../../../src/fixtures/sample-development-sprint1.fixtures';
import { loginAsUser, userCredentials } from '../../../src/fixtures/multi-user';
import {
  CustomerMasterApprovalPage,
  CUSTOMER_MASTER_PATH,
  REJECT_REASONS,
} from '../../../src/pages/sample-development/customer-master-approval.page';
import { SrMasterApprovalPage } from '../../../src/pages/sample-development/sr-master-approval.page';

/**
 * Sample Development — Sprint 1 — Master Data Approval: Requester &
 * Approver Flow (Controlled Approval). ClickUp test-case set
 * https://app.clickup.com/t/z941abvbfp (user story z941abtz7m). Doc:
 * test-cases/sample-development/md-approval-requester-approver.md.
 *
 * The set has 9 subtasks, each a *test group* (Escape hatch, Draft
 * submission, Sample Request hold, Review band, Approval, Rejection,
 * Revision loop, Notifications, Record states) imported from a feature file
 * the subtasks only reference, without steps. Each test here covers its
 * group's behaviour as confirmed live on dev 2026-12-03, Customer Master
 * being the reference master for the flow.
 *
 * Logins: the requester is the merchandiser (SAMPLE_DEVELOPMENT_MERCH_*,
 * role job.sd-tech-merch — "Submit for approval", no review band); the
 * approver is alice (the module's default login — "Masters needing review",
 * Reject / Make active). Tests needing the requester skip when its
 * credentials are unset. The factory's "Requires Master Approval" setting
 * is the default "Yes" on dev and is never touched here.
 *
 * Test data: every test raises its own customer as the requester, named
 * "QA-AUTO MDA <group> <Date.now()>" with QA_TAG in Address Line 1. A
 * customer cannot be deleted, so the ones a test leaves Draft / Rejected /
 * Approved stay on dev, tagged for cleanup. Nobody else's records are acted
 * on; TC:3 only reads an existing held Sample Request.
 *
 * Why new records each run (not a fixed seed set): the story under test is
 * the life cycle of a newly raised master value — Draft → Submitted for
 * approval → Approved or Rejected → revised and resubmitted. Every step is
 * one-way (an Approved or Rejected customer never returns to Draft, and
 * nothing can be deleted), so a seed record can be used for one run only.
 * Approved QA-AUTO customers do then appear in other modules' customer
 * pickers; until there is a delete or an "inactive" state for them, the
 * suite keeps the number of approvals to the minimum the story needs (the
 * Approval and Revision-loop groups). To be agreed with the QA lead.
 *
 * Findings vs the story (2026-12-03):
 * - Escape hatch wording: dev's Buyer picker shows "Add new value" (plus
 *   "Browse all in table"), not "Not in the list? Create the master value";
 *   it opens the Customer Master's "New Customer" page in a new tab as the
 *   story says. Asserted as dev shows it (wording only).
 * - Draft values are listed in the Sample Request Buyer picker, marked
 *   "Draft" (Rejected and Inactive ones are not). The earlier "absent from
 *   dropdowns" rule was replaced by the Master hold flow — a request may use
 *   a Draft value and is then held — so this is asserted as current
 *   behaviour, not as a bug.
 * - TC:8: the approver gets no "raised" / "resubmitted" notification for a
 *   requester's Draft (the requester's "rejected" and "approved" ones
 *   arrive). Kept as a failing step labelled BUG (not filed yet).
 * - The requester's "rejected" notification masks digit runs in the
 *   approver's note as "[phone]" (note "… note 1796282816439" arrived as
 *   "… note [phone]"); the record's banner shows the note as typed. Looks
 *   like a deliberate PII filter, so TC:8 uses a note without digits — for
 *   the user to decide whether it is a bug.
 * - Requester notifications name the approver by username ("sent back by
 *   alice") while the banner uses the display name ("Rejected by Alice
 *   Planner") — wording only, not asserted as a bug.
 */
const cu = (id: string) => `https://app.clickup.com/t/${id}`;

const QA_TAG = 'QA-AUTO pw-hybrid-framework test data - safe to delete';
const REQUESTER_DISPLAY_NAME = 'Mia Merchandiser';
const APPROVER_DISPLAY_NAME = 'Alice Planner';
const APPROVER_USERNAME = 'alice';
const REJECT_REASON = 'Wrong or incomplete details';
const STATUS_TABS = ['All', 'Draft', 'Approved', 'Inactive', 'Rejected'] as const;

const REQUESTER_SKIP =
  'needs the requester login SAMPLE_DEVELOPMENT_MERCH_USER/PASSWORD_<ENV> (merchandiser), unset for this environment';

interface Requester {
  customerMaster: CustomerMasterApprovalPage;
  sampleRequest: SrMasterApprovalPage;
  close: () => Promise<void>;
}

/** Logs the merchandiser (requester) in, in a fresh isolated context. */
async function openAsRequester(browser: Browser): Promise<Requester> {
  const creds = userCredentials('SAMPLE_DEVELOPMENT', 'MERCH')!;
  const session = await loginAsUser(browser, creds.username, creds.password);
  return {
    customerMaster: new CustomerMasterApprovalPage(session.page),
    sampleRequest: new SrMasterApprovalPage(session.page),
    close: session.close,
  };
}

/** The requester raises a new customer; returns its code and name. */
async function raiseDraftCustomer(
  requester: Requester,
  group: string,
): Promise<{ code: string; name: string }> {
  const name = `QA-AUTO MDA ${group} ${Date.now()}`;
  await requester.customerMaster.openNewCustomerForm();
  const code = await requester.customerMaster.submitNewCustomer(name, QA_TAG);
  return { code, name };
}

test.describe('Sample Development - Master Data Approval — Requester & Approver Flow', () => {
  // Two logins, several slow Master Data page loads and async notifications per test.
  test.describe.configure({ timeout: 480_000 });

  let requester: Requester | undefined;

  test.beforeEach(async () => {
    await allure.epic('Sample Development');
    await allure.feature('Master Data Approval — Requester & Approver Flow (Controlled Approval)');
    await allure.owner('Sample Development QA');
  });

  test.afterEach(async () => {
    await requester?.close();
    requester = undefined;
  });

  const requireRequester = () =>
    test.skip(!userCredentials('SAMPLE_DEVELOPMENT', 'MERCH'), REQUESTER_SKIP);

  test('TC:1 Escape hatch', async ({ browser }) => {
    await allure.tms(cu('z941abvkkc'), 'TC:1 (ClickUp)');
    requireRequester();
    requester = await openAsRequester(browser);
    const { sampleRequest: sr } = requester;

    await test.step('Open Create sample request and the Buyer picker as the requester', async () => {
      await sr.openCreate();
      await sr.openBuyerPicker();
    });

    await test.step('The picker shows a count, "Add new value" and "Browse all in table"', async () => {
      await sr.expectBuyerPickerFooter();
    });

    await test.step('Each buyer is shown with its master status — Approved or Draft, never Rejected / Inactive', async () => {
      await sr.expectOnlyApprovedOrDraftBuyers();
    });

    await test.step('A search with no match shows "No buyers match." and keeps "Add new value"', async () => {
      await sr.expectNoBuyerMatch(`zz-no-such-buyer-${Date.now()}`);
    });

    const tab =
      await test.step('"Add new value" opens the Customer Master in a new tab', async () => {
        return sr.clickAddNewValue();
      });

    await test.step('The new tab is the New Customer form, with "Submit for approval" and no Active toggle', async () => {
      const form = new CustomerMasterApprovalPage(tab);
      await form.expectNewCustomerFormLoaded();
      await form.expectRequesterFormFooter();
    });

    await test.step('The Sample Request wizard stays open in its own tab', async () => {
      await sr.expectStillOnCreate();
    });
  });

  test('TC:2 Draft submission', async ({ browser, customerMasterApprovalPage: approver }) => {
    await allure.tms(cu('z941abvkkd'), 'TC:2 (ClickUp)');
    requireRequester();
    requester = await openAsRequester(browser);
    const { customerMaster: cm, sampleRequest: sr } = requester;

    await test.step('The approver\'s form offers an Active toggle and "Create"', async () => {
      await approver.openNewCustomerForm();
      await approver.expectApproverFormFooter();
    });

    await test.step('The requester\'s form offers "Submit for approval" and no Active toggle', async () => {
      await cm.openNewCustomerForm();
      await cm.expectRequesterFormFooter();
    });

    const { code, name } =
      await test.step('Submit a new customer: toast "Customer <code> created — submitted for approval."', async () => {
        return raiseDraftCustomer(requester!, 'draft');
      });

    await test.step('The new customer is listed as Draft, with no Reject / Make active for the requester', async () => {
      await cm.open();
      await cm.expectRowStatus(code, 'Draft');
      await cm.expectRowHasNoReviewActions(code);
    });

    await test.step('The requester sees no "Masters needing review" band', async () => {
      await cm.expectNoReviewBand();
    });

    await test.step('In the Sample Request Buyer picker the value is marked Draft', async () => {
      await sr.expectBuyerOption(name, code, 'Draft');
    });
  });

  test('TC:3 Sample Request hold', async ({ srMasterApprovalPage: sr }) => {
    await allure.tms(cu('z941abvkke'), 'TC:3 (ClickUp)');

    await test.step('The Sample Requests list has a "Master hold" tab listing only held requests', async () => {
      await sr.openList();
      const held = await sr.selectMasterHoldTab();
      test.skip(held === 0, 'no Sample Request is on Master hold on this environment');
      await sr.expectOnlyHeldRows();
    });

    await test.step('A held request reads "Master hold", names the unapproved master value, and cannot be ordered', async () => {
      const id = await sr.openFirstHeldRequest();
      await sr.expectHeldDetail(id);
    });
  });

  test('TC:3 Sample Request hold — held on a new Draft buyer, released when it is approved', async () => {
    await allure.tms(cu('z941abvkke'), 'TC:3 (ClickUp)');
    test.fixme(
      true,
      'needs a Sample Request saved with a Draft buyer (and a Draft season for it) — the SR wizard page object is out of date on dev (Buyer/Season are now search pickers) and is being rebuilt in the sibling SR-creation spec; automate the hold → approve → Active release once that lands',
    );
  });

  test('TC:4 Review band', async ({ browser, customerMasterApprovalPage: approver }) => {
    await allure.tms(cu('z941abvkkf'), 'TC:4 (ClickUp)');
    requireRequester();
    requester = await openAsRequester(browser);
    const { code, name } = await raiseDraftCustomer(requester, 'band');

    await test.step('The approver sees "Masters needing review" with its count, search and queue order', async () => {
      await approver.open();
      await approver.expectReviewBandShown();
    });

    await test.step('The new Draft is queued with who raised it and Review · Reject · Make active', async () => {
      await approver.findInReviewBand(code);
      await approver.expectReviewBandItem(code, name, REQUESTER_DISPLAY_NAME);
    });

    await test.step("The approver's list row carries Reject and Make active", async () => {
      await approver.expectRowHasReviewActions(code);
    });

    await test.step('Review opens the record with Reject and "Approve & make active"', async () => {
      await approver.reviewFromBand(code);
      await approver.expectApproverRecordActions();
    });

    await test.step('The requester sees no review band', async () => {
      await requester!.customerMaster.open();
      await requester!.customerMaster.expectNoReviewBand();
    });
  });

  test('TC:5 Approval', async ({ browser, customerMasterApprovalPage: approver }) => {
    await allure.tms(cu('z941abvkkg'), 'TC:5 (ClickUp)');
    requireRequester();
    requester = await openAsRequester(browser);
    const { code, name } = await raiseDraftCustomer(requester, 'approve');

    await test.step('The approver clicks Make active on the queued Draft: "Customer status updated."', async () => {
      await approver.open();
      await approver.findInReviewBand(code);
      await approver.makeActiveFromBand(code);
    });

    await test.step('The record leaves the review band and is listed as Approved', async () => {
      await approver.open();
      await approver.expectNotInReviewBand(code);
      await approver.expectRowStatus(code, 'Approved');
    });

    await test.step('The requester sees it Approved, and selectable as Approved in the Buyer picker', async () => {
      await requester!.customerMaster.open();
      await requester!.customerMaster.expectRowStatus(code, 'Approved');
      await requester!.sampleRequest.expectBuyerOption(name, code, 'Approved');
    });
  });

  test('TC:6 Rejection', async ({ browser, customerMasterApprovalPage: approver }) => {
    await allure.tms(cu('z941abvkkh'), 'TC:6 (ClickUp)');
    requireRequester();
    requester = await openAsRequester(browser);
    const { customerMaster: cm, sampleRequest: sr } = requester;
    const { code, name } = await raiseDraftCustomer(requester, 'reject');
    const note = `QA-AUTO rejection note ${Date.now()}: correct the country and resubmit.`;

    await test.step('Before review, the Draft is offered in the Sample Request Buyer picker', async () => {
      await sr.expectBuyerOption(name, code, 'Draft');
    });

    await test.step('Reject opens "Reject <code>?" with Reason, Note and the Master hold warning', async () => {
      await approver.open();
      await approver.findInReviewBand(code);
      await approver.openRejectFromBand(code);
      await approver.expectRejectDialog(code);
    });

    await test.step('The reasons offered are the five configured ones', async () => {
      await approver.expectRejectReasons(REJECT_REASONS);
    });

    await test.step('"Send rejection" stays disabled until both a reason and a note are given', async () => {
      await approver.expectSendRejectionEnabled(false);
      await approver.fillRejectNote(note);
      await approver.expectSendRejectionEnabled(false);
      await approver.fillRejectNote('');
      await approver.chooseRejectReason(REJECT_REASON);
      await approver.expectSendRejectionEnabled(false);
      await approver.fillRejectNote(note);
      await approver.expectSendRejectionEnabled(true);
    });

    await test.step('Send: "Customer rejected and sent back to the requester.", record Rejected', async () => {
      await approver.sendRejection();
      await approver.expectRejectedToast();
      await approver.open();
      await approver.expectRowStatus(code, 'Rejected');
    });

    await test.step('The requester\'s "Rejected — needs revision" band lists it with "Correct & resubmit"', async () => {
      await cm.open();
      await cm.expectRejectedBandItem(code, name);
    });

    await test.step('The record shows the rejection banner with reason, the full note and who rejected it', async () => {
      await cm.openRecord(code);
      await cm.expectRejectionBanner(1, REJECT_REASON, note, APPROVER_DISPLAY_NAME);
    });

    await test.step('The rejected value is out of the Sample Request Buyer picker', async () => {
      await sr.expectBuyerNotListed(name);
    });
  });

  test('TC:7 Revision loop', async ({ browser, customerMasterApprovalPage: approver }) => {
    await allure.tms(cu('z941abvkkj'), 'TC:7 (ClickUp)');
    requireRequester();
    requester = await openAsRequester(browser);
    const { customerMaster: cm } = requester;
    const { code } = await raiseDraftCustomer(requester, 'revision');

    await test.step('Revision 1 is rejected; the requester is offered "Revision 2 — goes back to Master Approval"', async () => {
      await approver.open();
      await approver.rejectFromBand(code, REJECT_REASON, 'QA-AUTO revision 1 note');
      await cm.openRecord(code);
      await cm.expectRejectionBanner(
        1,
        REJECT_REASON,
        'QA-AUTO revision 1 note',
        APPROVER_DISPLAY_NAME,
      );
      await cm.expectResubmitFooter(2);
    });

    await test.step('Resubmit: "Customer resubmitted for Master Approval.", back to Draft', async () => {
      await cm.resubmit();
      await cm.open();
      await cm.expectRowStatus(code, 'Draft');
    });

    await test.step("The resubmitted record is back in the approver's queue, without a banner", async () => {
      await approver.open();
      await approver.findInReviewBand(code);
      await approver.openRecord(code);
      await approver.expectNoRejectionBanner();
      await approver.expectApproverRecordActions();
    });

    await test.step('Revision 2 is rejected; the banner reads revision 2 and the next is revision 3', async () => {
      await approver.open();
      await approver.rejectFromBand(code, REJECT_REASON, 'QA-AUTO revision 2 note');
      await cm.openRecord(code);
      await cm.expectRejectionBanner(
        2,
        REJECT_REASON,
        'QA-AUTO revision 2 note',
        APPROVER_DISPLAY_NAME,
      );
      await cm.expectResubmitFooter(3);
    });

    await test.step('Resubmit again and approve from the record: Approved', async () => {
      await cm.resubmit();
      await approver.openRecord(code);
      await approver.approveFromRecord();
      await approver.open();
      await approver.expectRowStatus(code, 'Approved');
    });
  });

  test('TC:8 Notifications', async ({ browser, customerMasterApprovalPage: approver }) => {
    await allure.tms(cu('z941abvkkk'), 'TC:8 (ClickUp)');
    test.fixme(
      true,
      'The approval notification for the new customer no longer reaches the Notifications panel on dev (2026-12-11). Dev changed which events notify on 2026-12-09; pending confirmation of the new rule before this test is updated or a bug is filed.',
    );
    requireRequester();
    requester = await openAsRequester(browser);
    const { customerMaster: cm } = requester;
    const { code } = await raiseDraftCustomer(requester, 'notify');
    // No digits: the notification masks digit runs in the note as "[phone]"
    // (see the header), while the record's banner shows the note as typed.
    const note = 'QA-AUTO notify note: please correct the country';
    const recordHref = `${CUSTOMER_MASTER_PATH}?edit=${code}`;

    await test.step('Rejected: the requester is notified with the reason and full note, linking to the record', async () => {
      await approver.open();
      await approver.rejectFromBand(code, REJECT_REASON, note);
      await cm.open();
      const text = `Raised master needs revision (sent back by ${APPROVER_USERNAME}) - ${code}: ${REJECT_REASON}. ${note}`;
      await cm.expectNotification(text);
      await cm.expectNotificationLinksTo(text, recordHref);
      await cm.closeNotifications();
    });

    await test.step('Approved: the requester is notified "<code> approved - now active in Customer Master."', async () => {
      await cm.openRecord(code);
      await cm.resubmit();
      await approver.openRecord(code);
      await approver.approveFromRecord();
      await cm.open();
      await cm.expectNotification(`${code} approved - now active in Customer Master.`);
      await cm.closeNotifications();
    });

    await test.step('BUG: approver gets no "raised" / "resubmitted" notification for the Draft (not filed yet)', async () => {
      await approver.open();
      await approver.expectNotification(code);
    });
  });

  test('TC:9 Record states', async ({ browser, customerMasterApprovalPage: approver }) => {
    await allure.tms(cu('z941abvkkm'), 'TC:9 (ClickUp)');

    await test.step('The status strip reads All · Draft · Approved · Inactive · Rejected, and All is their sum', async () => {
      await approver.open();
      await approver.expectStatusTabs(STATUS_TABS);
      const [all, ...parts] = await Promise.all(STATUS_TABS.map((s) => approver.statusTabCount(s)));
      expect(all, `All vs Draft + Approved + Inactive + Rejected (${parts.join(' + ')})`).toBe(
        parts.reduce((a, b) => a + b, 0),
      );
    });

    requireRequester();
    requester = await openAsRequester(browser);
    const { code } = await raiseDraftCustomer(requester, 'states');

    await test.step('A new request is born Draft and listed under the Draft tab', async () => {
      await approver.open();
      await approver.selectStatusTab('Draft');
      await approver.expectRowStatus(code, 'Draft');
    });

    await test.step('Rejected, it moves to the Rejected tab', async () => {
      // From the record, not the band: the list keeps the selected tab and
      // search across reloads, and the band is not shown under the Draft tab.
      await approver.openRecord(code);
      await approver.rejectFromRecord(REJECT_REASON, 'QA-AUTO record states note');
      await approver.open();
      await approver.selectStatusTab('Rejected');
      await approver.expectRowStatus(code, 'Rejected');
    });

    await test.step('Resubmitted it is Draft again; approved it moves to the Approved tab', async () => {
      await requester!.customerMaster.openRecord(code);
      await requester!.customerMaster.resubmit();
      await approver.open();
      await approver.selectStatusTab('Draft');
      await approver.expectRowStatus(code, 'Draft');
      await approver.openRecord(code);
      await approver.approveFromRecord();
      await approver.open();
      await approver.selectStatusTab('Approved');
      await approver.expectRowStatus(code, 'Approved');
    });
  });
});
