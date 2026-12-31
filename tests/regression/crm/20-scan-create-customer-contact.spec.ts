import * as allure from 'allure-js-commons';
import { test, expect } from '../../../src/fixtures/crm.fixtures';
import type { CreateCustomerPage } from '../../../src/pages/crm/create-customer.page';
import type { ExternalEventsPage } from '../../../src/pages/crm/external-events.page';
import {
  renderBlankImage,
  renderBusinessCard,
  uniqueCompanyName,
} from '../../../src/utils/business-card';

/**
 * CRM — Scan & Create Customer/Contact with the Floor OS Assistant.
 *
 * Source of truth: test-cases/crm/scan-create-floor-os-assistant.md and the
 * ClickUp set https://app.clickup.com/t/z941abzcx1, written from the Floor
 * OS CRM prototype and checked against dev on 2026-10-21.
 *
 * Every scan uses a business card generated for that test (unique company
 * and contact email), so duplicates only happen where a test makes them.
 *
 * Where dev still has an open bug against the prototype, the test asserts
 * the prototype's behaviour and is marked test.fail() with the bug link, so
 * it reports "unexpectedly passed" once dev is fixed. Where the expected
 * behaviour was changed to dev's, the test title says so and a code comment
 * links the decision recorded on the ClickUp test case.
 */

/**
 * Creates a Customer for the duplicate-name cases to collide with, so they
 * don't depend on a seeded record (as in 01-create-customer.spec.ts). The
 * name is word-based rather than a timestamp because the scan's vision
 * model misreads long digit runs.
 */
async function createDuplicateTarget(createCustomerPage: CreateCustomerPage): Promise<string> {
  const name = uniqueCompanyName();
  await createCustomerPage.openFromCrmHome();
  await createCustomerPage.fillProfile({
    name,
    email: `pw-dup-${Date.now()}@example.com`,
    city: 'Coimbatore',
    country: 'India',
    crmStage: 'Lead',
    originType: 'Referral',
    origin: 'Internal Referral',
    buyer: 'Fabric',
    referredBy: 'Jordan Smith',
  });
  await createCustomerPage.save();
  await createCustomerPage.expectSavedSuccessfully();
  return name;
}

/**
 * From automation, "Save customer & contact" on dev stays on "Nothing was
 * saved — Checking whether this customer already exists…" (re-checked
 * 2026-10-23: only resolve-by-name is called, no create request after
 * 25s). It is not logged as a bug, so tests that need a completed save are
 * parked until the save completes in automation.
 */
function needsCompletedSave(): void {
  test.fixme(
    true,
    'Save does not complete from automation on dev (stays on "Checking whether this customer already exists…"); re-enable once it does.',
  );
}

/**
 * Open bug: a missing contact email or customer name isn't asked for
 * (TC:17, 18, 21, 23 assert the prototype's behaviour as known failures).
 */
function knownMissingValueBug(): void {
  test.fail(
    true,
    'Known bug: a missing contact email or customer name is not asked for; the assistant offers to create the other record alone — https://app.clickup.com/t/z941abzd2p',
  );
}

const MISSING_EMAIL_PROMPT =
  "No contact email on the scan. It's mandatory and identifies the contact — what's their email?";

/** A manual External Event is born Attended, so its Leads tab is open. */
async function createAttendedEvent(externalEventsPage: ExternalEventsPage): Promise<string> {
  const title = `Playwright Scan Event ${Date.now()}`;
  await externalEventsPage.openFromEventsList();
  await externalEventsPage.fill({
    title,
    venue: 'Regression City / Venue',
    date: '2026-09-20',
    about: 'Created by the Scan & Create regression suite.',
    attendee: 'Alice Planner',
    score: 7,
    numberOfLeads: 1,
    wentWell: 'Good turnout.',
    couldBeBetter: 'Nothing major.',
    attendNextEditions: 'Yes',
  });
  await externalEventsPage.submit();
  await externalEventsPage.expectConfirmDialogVisible();
  await externalEventsPage.confirmSaveEvent();
  await externalEventsPage.expectSavedSuccessfully();
  return title;
}

test.describe('CRM - Scan & Create Customer/Contact (Floor OS Assistant)', () => {
  test.describe.configure({ timeout: 180_000 });

  test.beforeEach(async () => {
    await allure.epic('CRM');
    await allure.feature('Scan & Create Customer/Contact');
    await allure.owner('CRM QA');
  });

  test('TC:1 Verify Scan & Create Opens the Floor OS Assistant with a Greeting and Four Options', async ({
    scanCreatePage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941abzcx4', 'TC:1 (ClickUp)');

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.expectAssistantReady();
  });

  test('TC:2 Verify Scan & Create Is Available from CRM Home, Customers List and Contacts List', async ({
    scanCreatePage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941abzcx5', 'TC:2 (ClickUp)');

    // CRM Home and Contacts were missing until dev added them on
    // 2026-10-21 (https://app.clickup.com/t/z941abzd2n, fixed).
    await test.step('CRM Home → Scan & Create opens the assistant', async () => {
      await scanCreatePage.openFromCrmHome();
      await scanCreatePage.expectAssistantReady();
      await scanCreatePage.closeAssistant();
    });

    await test.step('Customers list → More actions → Scan & Create opens the assistant', async () => {
      await scanCreatePage.openFromCustomersList();
      await scanCreatePage.expectAssistantReady();
      await scanCreatePage.closeAssistant();
    });

    await test.step('Contacts list → More actions → Scan & Create opens the assistant', async () => {
      await scanCreatePage.openFromContactsList();
      await scanCreatePage.expectAssistantReady();
    });
  });

  test('TC:3 Verify Uploading a Business Card Shows Scan Progress and Disables the Other Options', async ({
    scanCreatePage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcx6', 'TC:3 (ClickUp)');
    const card = await renderBusinessCard(testInfo.outputDir);
    const l = scanCreatePage.locators;

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.upload(card.filePath);

    await test.step('The file name is echoed and every option is disabled', async () => {
      await scanCreatePage.expectChatLine(card.filePath.split('/').pop()!);
      await expect(l.uploadFileOption).toHaveAttribute('aria-pressed', 'true');
      await scanCreatePage.expectOptionsDisabled();
    });

    await test.step('The assistant reports the scan was read', async () => {
      await scanCreatePage.expectChatLine(
        'Scan read. Checking mandatory fields before I pre-fill the form…',
        90_000,
      );
    });
  });

  test('TC:4 Verify the Assistant Runs the Mandatory Checks and Offers Review & Save', async ({
    scanCreatePage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcx7', 'TC:4 (ClickUp)');
    const card = await renderBusinessCard(testInfo.outputDir);

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.scanToReview(card);
  });

  test('TC:5 Verify Review & Save Opens the Pre-Filled Review Form', async ({
    scanCreatePage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcx8', 'TC:5 (ClickUp)');
    const card = await renderBusinessCard(testInfo.outputDir);

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.scanToReview(card);
    await scanCreatePage.reviewAndSave();

    await test.step('Scanned values are filled in and CRM Stage is Lead', async () => {
      await scanCreatePage.expectReviewFormPrefilled(card);
    });

    await test.step('Cancel sits to the left of Save customer & contact', async () => {
      await scanCreatePage.expectCancelLeftOfSave();
    });
  });

  test('TC:6 Verify Every Pre-Filled Field on the Review Form Is Editable', async ({
    scanCreatePage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcx9', 'TC:6 (ClickUp)');
    const card = await renderBusinessCard(testInfo.outputDir);
    const l = scanCreatePage.locators;

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.scanToReview(card);
    await scanCreatePage.reviewAndSave();

    await test.step('Pre-filled fields in each section accept a new value', async () => {
      await l.designationInput.fill('Head of Sourcing');
      await expect(l.designationInput).toHaveValue('Head of Sourcing');
      await l.customerNameInput.fill(`${card.companyName} Edited`);
      await expect(l.customerNameInput).toHaveValue(`${card.companyName} Edited`);
      await scanCreatePage.selectComboboxOption(l.crmStageCombobox, 'Qualified Lead');
    });

    await test.step('An empty optional field can be filled in', async () => {
      await l.customerCityInput.fill('Austin');
      await expect(l.customerCityInput).toHaveValue('Austin');
    });
  });

  test('TC:7 Verify Saving Creates the Customer and Its Linked Contact', async ({
    scanCreatePage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxa', 'TC:7 (ClickUp)');
    needsCompletedSave();
    const card = await renderBusinessCard(testInfo.outputDir);

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.scanToReview(card);
    await scanCreatePage.reviewAndSave();
    await scanCreatePage.save();

    await test.step('"Contact and Customer created successfully!" is shown', async () => {
      await scanCreatePage.expectCreatedDialog();
    });

    await test.step('The new Customer opens with the scanned Contact linked', async () => {
      await scanCreatePage.viewCreatedCustomer();
      await scanCreatePage.expectCreatedCustomerDetails(card);
    });
  });

  test('TC:8 Verify the Created Customer Has Stage Lead and Status Active', async ({
    scanCreatePage,
    customerDetailPage,
    crmNotifications,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxb', 'TC:8 (ClickUp)');
    needsCompletedSave();
    const card = await renderBusinessCard(testInfo.outputDir);

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.scanToReview(card);
    await scanCreatePage.reviewAndSave();
    const mark = await crmNotifications.mark();
    await scanCreatePage.save();
    await scanCreatePage.expectCreatedDialog();
    // Creation Method isn't shown anywhere on the Customer screen (the
    // System section has only Created On / Created By), so TC:8 checks
    // only what the user can see (ClickUp TC:8 updated 2026-10-22).
    await scanCreatePage.viewCreatedCustomer();

    await test.step('CRM Stage is Lead and Status is Active', async () => {
      await scanCreatePage.expectCreatedCustomerDetails(card);
      await customerDetailPage.expectStatus('Active');
    });

    // Since the 2026-12-08 build CRM notifies only on Marked Trend comment
    // mentions and Manager's review mentions, so creating a Customer and
    // Contact from a scan sends no in-app or email notification.
    await test.step('No in-app or email notification is sent', async () => {
      await crmNotifications.expectNoCrmNotificationSince(mark);
    });
  });

  test('TC:9 Verify Saying "save" in the Chat Opens the Review Form Once Checks Pass', async ({
    scanCreatePage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxc', 'TC:9 (ClickUp)');
    const card = await renderBusinessCard(testInfo.outputDir);

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.scanToReview(card);
    // "save" opens the form straight away, so its echo isn't waited for.
    await scanCreatePage.send('save', { expectEcho: false });
    await scanCreatePage.expectReviewFormLoaded();
    // CRM Stage's Lead default is checked by TC:5 (Review & save). Opened
    // via "save", it intermittently still reads "Select" under load on dev
    // (2026-10-22), which isn't what TC:9 is about.
    await scanCreatePage.expectReviewFormPrefilled(card, { checkCrmStage: false });
  });

  test('TC:10 Verify a Field Can Be Changed from the Chat Before Review', async ({
    scanCreatePage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxd', 'TC:10 (ClickUp)');
    const card = await renderBusinessCard(testInfo.outputDir);

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.scanToReview(card);
    await scanCreatePage.send('set the contact designation to Head of Sourcing');

    // Works on dev since 2026-10-22 (it used to reply "You can change any
    // field…" and leave the value unchanged).
    await test.step('The assistant confirms the change', async () => {
      await scanCreatePage.expectChatLine('Designation set to Head of Sourcing.');
    });

    await test.step('The review form shows the new Designation', async () => {
      await scanCreatePage.reviewAndSave();
      await expect(scanCreatePage.locators.designationInput).toHaveValue('Head of Sourcing');
    });
  });

  test('TC:11 Verify Details Typed in the Chat Are Used Instead of a Scan', async ({
    scanCreatePage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxe', 'TC:11 (ClickUp)');
    const typed = {
      companyName: uniqueCompanyName(),
      contactName: 'Priya Raman',
      contactEmail: `priya.${Date.now().toString(36)}@cardscan.example`,
    };

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.send(
      `Customer ${typed.companyName}, contact ${typed.contactName}, ${typed.contactEmail}`,
    );

    // Works on dev since 2026-10-22 (it used to reply with a generic
    // "Pick an option above…" and ignore the details).
    await test.step('The typed details are used: checks run and Review & save is offered', async () => {
      await scanCreatePage.expectAllChecksPassed(typed, { typed: true });
    });
  });

  test('TC:12 Verify "scan again" Restarts the Assistant', async ({ scanCreatePage }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxf', 'TC:12 (ClickUp)');
    const card = await renderBusinessCard(testInfo.outputDir);

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.scanToReview(card);
    await scanCreatePage.send('scan again', { expectEcho: false });

    await test.step('The conversation resets and the options are enabled again', async () => {
      await scanCreatePage.expectAssistantReady();
      await expect(scanCreatePage.locators.reviewAndSaveButton).toHaveCount(0);
    });

    await test.step('Nothing was saved', async () => {
      await scanCreatePage.expectCustomerNotInList(card.companyName!);
    });
  });

  test('TC:13 Verify Scan & Create from an External Event’s Leads Tab Links the Customer to It', async ({
    scanCreatePage,
    externalEventsPage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxg', 'TC:13 (ClickUp)');
    needsCompletedSave();
    const card = await renderBusinessCard(testInfo.outputDir);
    const l = scanCreatePage.locators;

    const title =
      await test.step('Create an Attended External Event and open its Leads tab', async () => {
        const eventTitle = await createAttendedEvent(externalEventsPage);
        await externalEventsPage.openList();
        await externalEventsPage.search(eventTitle);
        await externalEventsPage.openEventRow(eventTitle);
        await externalEventsPage.openLeadsTab();
        return eventTitle;
      });

    await test.step('Scan & Create from the Leads tab pre-sets Origin Type to External Event', async () => {
      await scanCreatePage.openFromCurrentPage();
      await scanCreatePage.scanToReview(card);
      await scanCreatePage.reviewAndSave();
      await expect(l.originTypeCombobox).toHaveText(/External Event/);
    });

    await test.step('After saving, the new Customer is listed under the event’s Leads', async () => {
      await scanCreatePage.save();
      await scanCreatePage.expectCreatedDialog();
      await externalEventsPage.openList();
      await externalEventsPage.search(title);
      await externalEventsPage.openEventRow(title);
      await externalEventsPage.openLeadsTab();
      await expect(externalEventsPage.locators.leadsTabButton).toHaveText(/Leads \(1\)/);
      await scanCreatePage.expectTextOnPage(card.companyName!);
    });
  });

  test('TC:14 Verify the Capture a Photo Option Opens the Camera with Capture and Cancel', async ({
    scanCreatePage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxh', 'TC:14 (ClickUp)');
    const l = scanCreatePage.locators;

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.openCamera();

    await test.step('The camera opens in the assistant or in a separate window, with Cancel', async () => {
      await expect(
        l
          .chatLine('Fit the business card or document inside the frame.')
          .or(
            l.chatLine(
              /Your camera opened in a separate window|Your browser blocked the camera window/,
            ),
          ),
      ).toBeVisible();
      await expect(l.cameraCancelButton).toBeVisible();
    });

    test.info().annotations.push({
      type: 'not checked',
      description: 'Taking a real photo needs a webcam; the capture itself is a manual check.',
    });
  });

  test('TC:15 Verify Uploading a QR Code Pre-Fills the Customer and Contact', async () => {
    await allure.tms('https://app.clickup.com/t/z941abzcxj', 'TC:15 (ClickUp)');
    test.fixme(
      true,
      'Needs a QR code image holding a vCard; the repo has no QR generator. Manual check.',
    );
  });

  test('TC:16 Verify Send Is Disabled When the Message Box Is Empty or Only Spaces', async ({
    scanCreatePage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxk', 'TC:16 (ClickUp)');
    const l = scanCreatePage.locators;

    await scanCreatePage.openFromCustomersList();
    await expect(l.sendButton).toBeDisabled();
    await l.messageBox.fill('   ');
    await expect(l.sendButton).toBeDisabled();
    await l.messageBox.press('Enter');
    await l.messageBox.fill('hello');
    await expect(l.sendButton).toBeEnabled();

    await test.step('Only the real message is sent; no blank line was posted', async () => {
      // Sending "hello" and waiting for its echo means anything the blank
      // Enter posted would already be in the thread.
      await scanCreatePage.send('hello');
      await expect(l.chatLine(/^\s+$/)).toHaveCount(0);
    });
  });

  test('TC:17 Verify the Assistant Asks for a Missing Contact Email and Accepts It from the Chat', async ({
    scanCreatePage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxn', 'TC:17 (ClickUp)');
    knownMissingValueBug();
    const card = await renderBusinessCard(testInfo.outputDir, { contactEmail: null });
    const l = scanCreatePage.locators;

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.upload(card.filePath);

    await test.step('The missing email is asked for and Review & save is not offered', async () => {
      await scanCreatePage.expectChatLine(MISSING_EMAIL_PROMPT, 90_000);
      await expect(l.reviewAndSaveButton).toHaveCount(0);
    });

    await test.step('A typed email is accepted and Review & save is offered', async () => {
      const email = `pw.${Date.now()}@cardscan.example`;
      await scanCreatePage.send(email);
      await scanCreatePage.expectChatLine(`Contact email ${email} is unique.`);
      await expect(l.reviewAndSaveButton).toBeVisible();
    });
  });

  test('TC:18 Verify the Assistant Asks for a Missing Customer Name', async ({
    scanCreatePage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxp', 'TC:18 (ClickUp)');
    knownMissingValueBug();
    const card = await renderBusinessCard(testInfo.outputDir, { companyName: null });

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.upload(card.filePath);
    await test.step('The missing customer name is asked for', async () => {
      await scanCreatePage.expectChatLine(
        "I couldn't find a customer name on the scan. It's mandatory — what's the customer called?",
        90_000,
      );
      await expect(scanCreatePage.locators.reviewAndSaveButton).toHaveCount(0);
    });
  });

  test('TC:19 Verify a Duplicate Customer Name Is Flagged and Linking to the Existing Customer Is Offered', async ({
    scanCreatePage,
    createCustomerPage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxq', 'TC:19 (ClickUp)');
    // Expected behaviour changed from the prototype ("enter a different
    // name") to dev's linking offer — decision recorded on the test case:
    // https://app.clickup.com/t/z941abzcxq?comment=1100750000203919
    const existingName = await test.step('Create a Customer to collide with', () =>
      createDuplicateTarget(createCustomerPage));
    const card = await renderBusinessCard(testInfo.outputDir, { companyName: existingName });

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.upload(card.filePath);

    await test.step('The existing customer is flagged and linking the contact to it is offered', async () => {
      await scanCreatePage.expectChatLine(
        `Customer ${existingName} already exists, so the contact will be linked to that customer. Shall I proceed?`,
        90_000,
      );
      await expect(scanCreatePage.locators.yesButton).toBeVisible();
      await expect(scanCreatePage.locators.noButton).toBeVisible();
    });
  });

  test('TC:20 Verify a Duplicate Contact Email Ends the Scan with Nothing to Create', async ({
    scanCreatePage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxr', 'TC:20 (ClickUp)');
    // Expected behaviour changed from the prototype ("enter a different
    // email") to dev's reply — decision recorded on the test case:
    // https://app.clickup.com/t/z941abzcxr?comment=1100750000203921
    needsCompletedSave();
    const first = await renderBusinessCard(testInfo.outputDir);

    await test.step('Create a Contact with Scan & Create', async () => {
      await scanCreatePage.openFromCustomersList();
      await scanCreatePage.scanToReview(first);
      await scanCreatePage.reviewAndSave();
      await scanCreatePage.save();
      await scanCreatePage.expectCreatedDialog();
    });

    const second = await renderBusinessCard(testInfo.outputDir, {
      contactEmail: first.contactEmail,
    });
    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.upload(second.filePath);

    await test.step('The scan ends with "nothing to create" and Start again', async () => {
      await scanCreatePage.expectChatLine(
        'I found nothing to create on this scan: no customer and no contact.',
        90_000,
      );
      await expect(scanCreatePage.locators.startAgainButton).toBeVisible();
    });
  });

  test('TC:21 Verify an Invalid Contact Email Typed in the Chat Is Rejected', async ({
    scanCreatePage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxt', 'TC:21 (ClickUp)');
    knownMissingValueBug();
    const card = await renderBusinessCard(testInfo.outputDir, { contactEmail: null });

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.upload(card.filePath);
    await scanCreatePage.expectChatLine(MISSING_EMAIL_PROMPT, 90_000);
    await scanCreatePage.send('not-an-email');

    await test.step('The invalid email is rejected and asked for again', async () => {
      await scanCreatePage.expectChatLine(/not-an-email isn.t a valid email/);
      await expect(scanCreatePage.locators.reviewAndSaveButton).toHaveCount(0);
    });
  });

  test('TC:22 Verify "save" Before Any Scan Says There Is Nothing to Save', async ({
    scanCreatePage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxu', 'TC:22 (ClickUp)');

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.send('save');

    await test.step('The assistant says there is nothing to save yet', async () => {
      await scanCreatePage.expectChatLine(
        "Nothing to save yet — pick an option to scan, or type the contact's details.",
      );
    });
    await expect(scanCreatePage.locators.contactProfileHeading).toHaveCount(0);
  });

  test('TC:23 Verify "save" While a Mandatory Field Is Missing Asks for It', async ({
    scanCreatePage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxv', 'TC:23 (ClickUp)');
    knownMissingValueBug();
    const card = await renderBusinessCard(testInfo.outputDir, { contactEmail: null });

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.upload(card.filePath);
    await scanCreatePage.expectChatLine(MISSING_EMAIL_PROMPT, 90_000);
    await scanCreatePage.send('save');

    await test.step('The assistant says it still needs the contact email', async () => {
      await scanCreatePage.expectChatLine(/still need the contact email/);
    });
    await expect(scanCreatePage.locators.contactProfileHeading).toHaveCount(0);
  });

  test('TC:24 Verify an Unreadable File Is Reported as Nothing to Create with Start Again', async ({
    scanCreatePage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxw', 'TC:24 (ClickUp)');
    // Expected behaviour changed from the prototype ("I couldn't read…" +
    // Try again) to dev's reply — decision recorded on the test case:
    // https://app.clickup.com/t/z941abzcxw?comment=1100750000203922
    const blank = await renderBlankImage(testInfo.outputDir);
    const l = scanCreatePage.locators;

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.upload(blank);

    await test.step('It is reported as "nothing to create" with Start again', async () => {
      await scanCreatePage.expectChatLine(
        'I found nothing to create on this scan: no customer and no contact.',
        90_000,
      );
      await expect(l.startAgainButton).toBeVisible();
      await expect(l.reviewAndSaveButton).toHaveCount(0);
    });

    await test.step('Start again re-enables the options', async () => {
      await l.startAgainButton.click();
      await scanCreatePage.expectAssistantReady();
    });
  });

  test('TC:25 Verify "stop" Ends the Session and Nothing Is Saved', async ({
    scanCreatePage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxx', 'TC:25 (ClickUp)');
    const card = await renderBusinessCard(testInfo.outputDir);

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.scanToReview(card);
    await scanCreatePage.send('stop', { expectEcho: false });

    await test.step('The assistant closes and the user is back on the Customers list', async () => {
      await scanCreatePage.expectBackOnCustomersList();
    });

    await test.step('Nothing was saved', async () => {
      await scanCreatePage.expectCustomerNotInList(card.companyName!);
    });
  });

  test('TC:26 Verify Closing the Assistant Returns to the List and Nothing Is Saved', async ({
    scanCreatePage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxy', 'TC:26 (ClickUp)');
    const card = await renderBusinessCard(testInfo.outputDir);

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.scanToReview(card);
    await scanCreatePage.closeAssistant();
    await scanCreatePage.expectBackOnCustomersList();
    await scanCreatePage.expectCustomerNotInList(card.companyName!);
  });

  test('TC:27 Verify Cancel on the Review Form Discards the Scan', async ({
    scanCreatePage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcxz', 'TC:27 (ClickUp)');
    const card = await renderBusinessCard(testInfo.outputDir);

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.scanToReview(card);
    await scanCreatePage.reviewAndSave();
    await scanCreatePage.cancel();

    await test.step('The review form closes and nothing is saved', async () => {
      await scanCreatePage.expectReviewFormClosed();
      await scanCreatePage.expectCustomerNotInList(card.companyName!);
    });
  });

  test('TC:28 Verify Invalid Data on the Review Form Blocks Save with Inline Errors', async ({
    scanCreatePage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcy0', 'TC:28 (ClickUp)');
    needsCompletedSave();
    const card = await renderBusinessCard(testInfo.outputDir);
    const l = scanCreatePage.locators;

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.scanToReview(card);
    await scanCreatePage.reviewAndSave();

    await test.step('An invalid email and a blank Contact Name block Save', async () => {
      await l.contactEmailInput.fill('avery@');
      await l.contactNameInput.fill('');
      await scanCreatePage.save();
      await scanCreatePage.expectFieldErrors('Required', 'Enter a valid email address');
      await expect(l.attentionBanner).toHaveText(/^2 fields need attention/);
      await expect(l.createdDialog).toHaveCount(0);
    });

    await test.step('After correcting both fields, Save succeeds', async () => {
      await l.contactEmailInput.fill(card.contactEmail!);
      await l.contactNameInput.fill(card.contactName);
      await scanCreatePage.save();
      await scanCreatePage.expectCreatedDialog();
    });
  });

  test('TC:29 Verify a Customer Name Changed to an Existing One on the Review Form Shows Nothing Was Saved', async ({
    scanCreatePage,
    createCustomerPage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcy1', 'TC:29 (ClickUp)');
    // Expected behaviour changed from the prototype (inline "already
    // exists" error) to dev's "Nothing was saved" dialog — decision recorded
    // on the test case: https://app.clickup.com/t/z941abzcy1?comment=1100750000203923
    const existingName = await test.step('Create a Customer to collide with', () =>
      createDuplicateTarget(createCustomerPage));
    const card = await renderBusinessCard(testInfo.outputDir);
    const l = scanCreatePage.locators;

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.scanToReview(card);
    await scanCreatePage.reviewAndSave();
    await l.customerNameInput.fill(existingName);
    await scanCreatePage.save();

    await test.step('"Nothing was saved — Checking whether this customer already exists…" is shown', async () => {
      await scanCreatePage.expectNothingSavedDialog();
      await expect(l.createdDialog).toHaveCount(0);
    });

    await test.step('No second Customer with that name is created', async () => {
      await scanCreatePage.expectCustomerCountInList(existingName, 1);
    });
  });

  test('TC:30 Verify a Blocked Camera Shows a Message and a Way Back to the Options', async () => {
    await allure.tms('https://app.clickup.com/t/z941abzcy3', 'TC:30 (ClickUp)');
    test.fixme(
      true,
      'On dev the camera opens in a separate browser window, whose permission prompt automation can’t drive. Manual check.',
    );
  });

  test('TC:31 Verify Typing "cancel" While the Camera Is Open Closes Only the Camera', async ({
    scanCreatePage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941abzcy4', 'TC:31 (ClickUp)');
    const l = scanCreatePage.locators;

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.openCamera();
    await expect(l.cameraCancelButton).toBeVisible();
    await scanCreatePage.send('cancel', { expectEcho: false });

    await test.step('The camera closes, the assistant stays open, and the options are back', async () => {
      await scanCreatePage.expectChatLine(
        "Camera closed. Pick another option, or type the contact's details.",
      );
      await expect(l.assistant).toBeVisible();
      await expect(l.uploadFileOption).toBeEnabled();
    });
  });

  test('TC:32 Verify Origin Is Cleared When Origin Type Changes on the Review Form', async ({
    scanCreatePage,
  }, testInfo) => {
    await allure.tms('https://app.clickup.com/t/z941abzcy5', 'TC:32 (ClickUp)');
    const card = await renderBusinessCard(testInfo.outputDir);
    const l = scanCreatePage.locators;

    await scanCreatePage.openFromCustomersList();
    await scanCreatePage.scanToReview(card);
    await scanCreatePage.reviewAndSave();

    const firstOrigin =
      await test.step('Choose Origin Type External Event and an Origin', async () => {
        await scanCreatePage.selectComboboxOption(l.originTypeCombobox, 'External Event');
        const origins = await scanCreatePage.comboboxOptions(l.originCombobox);
        expect(origins.length).toBeGreaterThan(0);
        await scanCreatePage.selectComboboxOption(l.originCombobox, origins[0]!);
        return origins;
      });

    await test.step('Changing Origin Type clears Origin and changes its options', async () => {
      await scanCreatePage.selectComboboxOption(l.originTypeCombobox, 'Web Form');
      await expect(l.originCombobox).toHaveText(/Select/);
      expect(await scanCreatePage.comboboxOptions(l.originCombobox)).not.toEqual(firstOrigin);
    });

    await test.step('Referred By appears only for Origin Type Referral', async () => {
      await expect(l.referredByLabel).toHaveCount(0);
      await scanCreatePage.selectComboboxOption(l.originTypeCombobox, 'Referral');
      await expect(l.referredByLabel).toBeVisible();
    });
  });
});
