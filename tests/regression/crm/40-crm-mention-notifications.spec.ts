import * as allure from 'allure-js-commons';
import type { Page } from '@playwright/test';
import { test, expect } from '../../../src/fixtures/crm.fixtures';
import { CreateCustomerPage } from '../../../src/pages/crm/create-customer.page';
import { LeadQualificationPage } from '../../../src/pages/crm/lead-qualification.page';
import { CRM_MENTION_TYPES } from '../../../src/pages/crm/crm-notifications.page';

/**
 * CRM — the only two notifications CRM sends (rule since the 2026-12-08
 * dev build): an @mention in a comment on a Marked Trend, and an @mention
 * in a Manager's review on Lead Qualification. The mentioned user gets an
 * in-app notification and an email. Every other CRM action sends none (the
 * other CRM specs assert that where they used to expect a notification).
 *
 * Doc: test-cases/crm/crm-mention-notifications.md. Confirmed live on dev,
 * 2026-12-09.
 *
 * How it is checked: the signed-in user (alice) mentions herself, so the
 * notification lands in her own feed. The notification service's API
 * (CrmNotificationsPage) gives the type, the text and the email recipients
 * (payload.recipientEmails — the service emails exactly those addresses);
 * the shell's bell must show the same text. No mailbox is read.
 *
 * Writes: QA-AUTO comments on the first Marked Trend in the list (comments
 * are internal team notes on a captured social post), and QA-AUTO Lead
 * customers with one Manager's review each. Nothing else is changed.
 */
const ME = { name: 'Alice Planner', email: 'alice@flooros.dev' };
const REVIEW = { department: 'Costing', manager: ME.name, score: 6 };

/** A suffix with no long digit runs: the notification text masks those as "[phone]". */
const runId = (): string => Date.now().toString(36);

const TREND_SUMMARY = new RegExp(
  `^${ME.name} Mentioned you in a comment on a Marked Trend in CRM in Floor OS posted by @\\S+$`,
);
const reviewSummary = (customer: string): string =>
  `${ME.name} Mentioned you in Lead Qualification for the Customer ${customer} in CRM in Floor OS`;

/** Creates a QA-AUTO Customer at Lead stage and opens its Lead Qualification tab. */
async function leadOnQualificationTab(page: Page): Promise<{ id: string; name: string }> {
  const createCustomerPage = new CreateCustomerPage(page);
  const name = `QA-AUTO Mention Lead ${runId()}`;
  await createCustomerPage.openFromCrmHome();
  await createCustomerPage.fillProfile({
    name,
    email: `qa-auto-mention-${runId()}@example.com`,
    city: 'Coimbatore',
    country: 'India',
    originType: 'Referral',
    origin: 'Internal Referral',
    buyer: 'Fabric',
    referredBy: 'Jordan Smith',
    crmStage: 'Lead',
  });
  await createCustomerPage.save();
  const duplicate = await createCustomerPage.locators.duplicateWarningModal
    .waitFor({ state: 'visible', timeout: 3_000 })
    .then(() => true)
    .catch(() => false);
  if (duplicate) await createCustomerPage.locators.saveAnywayButton.click();
  await createCustomerPage.expectSavedSuccessfully();
  await createCustomerPage.locators.postSaveCancelButton.click();
  await expect(page).toHaveURL(/\/crm\/customers\/[0-9a-f-]+$/);
  const id = page.url().split('/').pop()!;
  await new LeadQualificationPage(page).openFromCustomerDetail(id);
  return { id, name };
}

test.describe('CRM - Mention notifications (Marked Trend comment, Manager’s review)', () => {
  test.beforeEach(async () => {
    await allure.epic('CRM');
    await allure.feature('Mention notifications');
    await allure.owner('CRM QA');
  });

  test('TC:1 Verify an @Mention in a Marked Trend Comment Notifies the Mentioned User In-App and by Email (Positive)', async ({
    markedTrendsPage,
    crmNotifications,
  }) => {
    const trendId = await markedTrendsPage.openFirstTrend();
    const mark = await crmNotifications.mark();
    const text = `QA-AUTO mention check ${runId()}`;

    await test.step(`Post a comment mentioning @${ME.email}`, async () => {
      await markedTrendsPage.postComment(text, { email: ME.email });
    });

    await test.step('The mentioned user gets the notification in-app and by email', async () => {
      await crmNotifications.expectMentionNotification({
        mark,
        typeKey: CRM_MENTION_TYPES.trendComment,
        recipientEmail: ME.email,
        summary: TREND_SUMMARY,
        match: (n) => n.payload.interactionId === trendId,
      });
    });
  });

  test('TC:2 Verify the Marked Trend Mention Notification Opens the Trend (Positive)', async ({
    page,
    markedTrendsPage,
    crmNotifications,
  }) => {
    const trendId = await markedTrendsPage.openFirstTrend();
    const mark = await crmNotifications.mark();
    const text = `QA-AUTO deep link check ${runId()}`;
    await markedTrendsPage.postComment(text, { email: ME.email });
    const notification = await crmNotifications.expectMentionNotification({
      mark,
      typeKey: CRM_MENTION_TYPES.trendComment,
      recipientEmail: ME.email,
      summary: TREND_SUMMARY,
      match: (n) => n.payload.interactionId === trendId,
    });

    await test.step('Following the notification opens the same Marked Trend with the comment', async () => {
      const href = await crmNotifications.followLink(notification);
      expect(href).toBe(`/crm/marked-trends/${trendId}`);
      await expect(page).toHaveURL(new RegExp(`/crm/marked-trends/${trendId}$`));
      await expect(markedTrendsPage.locators.comment(text)).toBeVisible({ timeout: 60_000 });
    });
  });

  test('TC:3 Verify a Marked Trend Comment Without a Mention Sends No Notification (Negative)', async ({
    markedTrendsPage,
    crmNotifications,
  }) => {
    const trendId = await markedTrendsPage.openFirstTrend();
    const mark = await crmNotifications.mark();

    await test.step('Post a comment that mentions nobody', async () => {
      await markedTrendsPage.postComment(`QA-AUTO comment without mention ${runId()}`);
    });

    await test.step('No notification is sent for it', async () => {
      await crmNotifications.expectNoMentionSince(
        mark,
        CRM_MENTION_TYPES.trendComment,
        (n) => n.payload.interactionId === trendId,
      );
      await crmNotifications.expectNoCrmNotificationSince(mark, 0);
    });
  });

  test('TC:4 Verify an @Mention in a Manager’s Review Notifies the Mentioned User In-App and by Email (Positive)', async ({
    page,
    crmNotifications,
  }) => {
    const customer = await leadOnQualificationTab(page);
    const lq = new LeadQualificationPage(page);
    const mark = await crmNotifications.mark();

    await test.step(`Save a Manager's review mentioning @${ME.email}`, async () => {
      await lq.submitReviewMentioning(REVIEW, { email: ME.email }, `QA-AUTO review ${runId()}`);
      await lq.expectReviewCount(1);
    });

    await test.step('The mentioned user gets the notification in-app and by email', async () => {
      await crmNotifications.expectMentionNotification({
        mark,
        typeKey: CRM_MENTION_TYPES.managersReview,
        recipientEmail: ME.email,
        summary: reviewSummary(customer.name),
        match: (n) => n.payload.accountId === customer.id,
      });
    });
  });

  test('TC:5 Verify the Manager’s Review Mention Notification Opens the Customer’s Lead Qualification Tab (Positive)', async ({
    page,
    crmNotifications,
  }) => {
    const customer = await leadOnQualificationTab(page);
    const lq = new LeadQualificationPage(page);
    const mark = await crmNotifications.mark();
    const text = `QA-AUTO review deep link ${runId()}`;
    await lq.submitReviewMentioning(REVIEW, { email: ME.email }, text);
    await lq.expectReviewCount(1);
    const notification = await crmNotifications.expectMentionNotification({
      mark,
      typeKey: CRM_MENTION_TYPES.managersReview,
      recipientEmail: ME.email,
      summary: reviewSummary(customer.name),
      match: (n) => n.payload.accountId === customer.id,
    });

    await test.step('Following the notification opens the Customer on its Lead Qualification tab', async () => {
      const href = await crmNotifications.followLink(notification);
      expect(href).toBe(`/crm/customers/${customer.id}?tab=leadqual`);
      await expect(page.getByText(text).first()).toBeVisible({ timeout: 60_000 });
    });
  });

  test('TC:6 Verify a Manager’s Review Without a Mention Sends No Notification (Negative)', async ({
    page,
    crmNotifications,
  }) => {
    const customer = await leadOnQualificationTab(page);
    const lq = new LeadQualificationPage(page);
    const mark = await crmNotifications.mark();

    await test.step("Save a Manager's review that mentions nobody", async () => {
      await lq.submitReview({ ...REVIEW, review: `QA-AUTO review without mention ${runId()}` });
      await lq.expectReviewCount(1);
    });

    await test.step('No notification is sent for it', async () => {
      await crmNotifications.expectNoMentionSince(
        mark,
        CRM_MENTION_TYPES.managersReview,
        (n) => n.payload.accountId === customer.id,
      );
      await crmNotifications.expectNoCrmNotificationSince(mark, 0);
    });
  });
});
