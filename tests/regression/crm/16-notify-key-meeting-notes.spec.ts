import * as allure from 'allure-js-commons';
import { test, expect } from '../../../src/fixtures/crm.fixtures';

/**
 * CRM — Notify about a Key Meeting Notes (Sprint 2).
 *
 * Source of truth: test-cases/crm/notify-key-meeting-notes.md (ClickUp
 * task https://app.clickup.com/t/z941abtcnk, User Story
 * https://app.clickup.com/t/86eyja0jg). NOT yet confirmed against a
 * running app — locators and interactions in key-meeting-notes.page.ts are
 * a best guess from three related ClickUp user stories' text. Every test
 * here needs a real live run before it's trusted the way
 * create-contact.spec.ts and create-customer.spec.ts now are.
 *
 * Since the 2026-12-08 build CRM sends in-app + email notifications only
 * for an @mention in a Marked Trend comment or a Manager's review (see
 * 40-crm-mention-notifications.spec.ts). So TC:1 and TC:3 assert that no
 * notification is sent (TC:3 still exercises "Notify Internally", which
 * still toasts "Notifications sent"), and TC:2, TC:4, TC:5 and TC:6 are
 * skipped: they test a notification that no longer exists.
 */
test.describe('CRM - Notify about a Key Meeting Notes', () => {
  test.beforeEach(async () => {
    await allure.epic('CRM');
    await allure.feature('Notify about a Key Meeting Notes');
    await allure.owner('CRM QA');
  });

  /**
   * Every test here needs a Customer with an already-generated Key Meeting
   * Notes record — builds one via the (also unconfirmed) Generate flow.
   */
  async function createKeyMeetingNotesRecord(
    createCustomerPage: import('../../../src/pages/crm/create-customer.page').CreateCustomerPage,
    keyMeetingNotesPage: import('../../../src/pages/crm/key-meeting-notes.page').KeyMeetingNotesPage,
    page: import('@playwright/test').Page,
  ): Promise<{ customerId: string; title: string }> {
    const customerName = `Playwright Notify KMN Customer ${Date.now()}`;
    await createCustomerPage.openFromCrmHome();
    await createCustomerPage.fillProfile({
      name: customerName,
      email: `pw-notify-kmn-${Date.now()}@example.com`,
      city: 'Coimbatore',
      country: 'India',
      originType: 'Referral',
      origin: 'Internal Referral',
      buyer: 'Fabric',
      referredBy: 'Jordan Smith',
      crmStage: 'Lead',
    });
    // Create Customer no longer has a Departments & Assignees section
    // (removed on dev), so the customer is saved without assignees.
    await createCustomerPage.save();
    // A plain `.isVisible()` doesn't wait — it raced ahead of the
    // duplicate-check API response under 5-way parallel load (confirmed:
    // this file's own repeated "Playwright Notify KMN Customer ..."
    // names are similar enough to trip fuzzy matching after many runs),
    // landing on expectSavedSuccessfully() with the warning modal still
    // the only thing on screen. A short waitFor actually waits for it.
    const duplicateWarningShown = await createCustomerPage.locators.duplicateWarningModal
      .waitFor({ state: 'visible', timeout: 3_000 })
      .then(() => true)
      .catch(() => false);
    if (duplicateWarningShown) {
      await createCustomerPage.locators.saveAnywayButton.click();
    }
    await createCustomerPage.expectSavedSuccessfully();
    await createCustomerPage.locators.postSaveCancelButton.click();
    await expect(page).toHaveURL(/\/crm\/customers\/[0-9a-f-]+$/);
    const customerId = page.url().split('/').pop()!;

    await keyMeetingNotesPage.openGenerateFromCustomerDetail(customerId);
    await keyMeetingNotesPage.uploadSourceFile();
    await keyMeetingNotesPage.generateDraft();
    // No custom title to give it — confirmed against the running app (see
    // 14-generate-key-meeting-notes.spec.ts's TC:5/TC:6): generation
    // persists the note immediately with an AI-composed title, no
    // editable Title field or Save step exists. Read back whatever the
    // model actually produced instead.
    const title = await keyMeetingNotesPage.generatedTitle();

    return { customerId, title };
  }

  test('TC:1 Verify automatic dispatch of in-app and email notifications on Key Meeting Notes creation/update', async ({
    createCustomerPage,
    keyMeetingNotesPage,
    page,
    crmNotifications,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941abtg98', 'TC:1 (ClickUp)');
    // Real AI generation against a local model — confirmed 6-10s+ per
    // call, well past the default per-test budget, especially under
    // concurrent workers (see 14-generate-key-meeting-notes.spec.ts).
    test.slow();

    const mark = await crmNotifications.mark();
    await createKeyMeetingNotesRecord(createCustomerPage, keyMeetingNotesPage, page);

    // Since the 2026-12-08 build CRM notifies only on Marked Trend comment
    // mentions and Manager's review mentions: creating Key Meeting Notes
    // sends no in-app or email notification (the API carries the email
    // recipients, so both halves are covered by one check).
    await test.step('No in-app or email notification is sent for the new Key Meeting Notes', async () => {
      await crmNotifications.expectNoCrmNotificationSince(mark);
    });
  });

  test('TC:2 Verify deep-link redirection from in-app notifications', async () => {
    await allure.tms('https://app.clickup.com/t/z941abtg99', 'TC:2 (ClickUp)');
    test.skip(
      true,
      'CRM sends no notification for Key Meeting Notes, so there is no notification deep link to follow since 2026-12-08: only Marked Trend comment mentions and Manager’s review mentions notify.',
    );
  });

  test('TC:3 Verify manual re-triggering of repeat notifications', async ({
    createCustomerPage,
    keyMeetingNotesPage,
    page,
    crmNotifications,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941abtg9a', 'TC:3 (ClickUp)');
    // Real AI generation against a local model — confirmed 6-10s+ per
    // call, well past the default per-test budget, especially under
    // concurrent workers (see 14-generate-key-meeting-notes.spec.ts).
    test.slow();

    const { title } = await createKeyMeetingNotesRecord(
      createCustomerPage,
      keyMeetingNotesPage,
      page,
    );
    await keyMeetingNotesPage.openDetailFromHistory(title);

    // The "Notify Internally" dialog still exists and still toasts
    // "Notifications sent — <name>". Since the 2026-12-08 build CRM
    // notifies only on Marked Trend comment mentions and Manager's review
    // mentions, so nothing is delivered. Alice (the signed-in user) is the
    // recipient, so her own feed shows whether anything arrives.
    const mark = await crmNotifications.mark();
    await test.step('Send "Notify Internally" to Alice Planner', async () => {
      await keyMeetingNotesPage.sendInternalNotificationTo('Alice Planner');
    });

    await test.step('Send it again (manual re-trigger)', async () => {
      await keyMeetingNotesPage.sendInternalNotificationTo('Alice Planner');
    });

    await test.step('No in-app or email notification is delivered for either send', async () => {
      await crmNotifications.expectNoCrmNotificationSince(mark);
    });
  });

  test('TC:4 Verify audit history logging of notification dispatch events', async () => {
    await allure.tms('https://app.clickup.com/t/z941abtg9c', 'TC:4 (ClickUp)');
    test.skip(
      true,
      'CRM sends no notification for Key Meeting Notes, so there is no notification dispatch to audit since 2026-12-08: only Marked Trend comment mentions and Manager’s review mentions notify.',
    );
  });

  test('TC:5 Verify system behavior when no recipients are configured', async () => {
    await allure.tms('https://app.clickup.com/t/z941abtg9d', 'TC:5 (ClickUp)');
    test.skip(
      true,
      'CRM sends no notification for Key Meeting Notes, so a no-recipients state has nothing to warn about since 2026-12-08: only Marked Trend comment mentions and Manager’s review mentions notify.',
    );
  });

  test('TC:6 Verify deep-link access security for unauthorized users', async () => {
    await allure.tms('https://app.clickup.com/t/z941abtg9f', 'TC:6 (ClickUp)');
    test.skip(
      true,
      'CRM sends no notification for Key Meeting Notes, so there is no notification deep link to secure since 2026-12-08: only Marked Trend comment mentions and Manager’s review mentions notify.',
    );
  });
});
