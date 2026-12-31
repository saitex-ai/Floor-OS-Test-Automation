import { type Locator, type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { MODULES } from '../../config/modules';
import { CustomerMasterApprovalLocators } from '../../locators/sample-development/customer-master-approval.locators';

export const CUSTOMER_MASTER_PATH = `${MODULES['master-data'].path}/system-management/customers`;

/** The reasons offered by the Reject dialog, confirmed live 2026-12-03. */
export const REJECT_REASONS = [
  'Duplicate of an existing master',
  'Wrong or incomplete details',
  "Naming doesn't follow the convention",
  'Not approved commercially',
  'Needs supporting document',
] as const;

/**
 * Master Data Approval (Controlled Approval) on the Customer Master — the
 * requester's "Submit for approval", the approver's "Masters needing
 * review" band, Reject / Make active / Resubmit, the rejection banner and
 * the notification bell. Used for both logins: the default alice context
 * (approver) and a merchandiser context from loginAsUser() (requester).
 *
 * Every wait here is an auto-retrying assertion; the long timeouts on the
 * first element of a screen cover dev's slow Master Data bundle load (see
 * agent-notes/master-data-module.md, "Genuine slow load").
 */
export class CustomerMasterApprovalPage extends BasePage {
  readonly locators: CustomerMasterApprovalLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new CustomerMasterApprovalLocators(page);
  }

  // ── Navigation ────────────────────────────────────────────────────

  async open(): Promise<void> {
    await this.gotoAuthenticated(CUSTOMER_MASTER_PATH);
    await expect(this.locators.heading).toBeVisible({ timeout: 60_000 });
    await expect(this.locators.statusTabs.first()).toBeVisible({ timeout: 60_000 });
    // The selected status tab survives a reload; start every visit from "All".
    const all = this.locators.statusTab('All');
    if ((await all.getAttribute('aria-selected')) !== 'true') await this.selectStatusTab('All');
  }

  async openNewCustomerForm(): Promise<void> {
    await this.gotoAuthenticated(`${CUSTOMER_MASTER_PATH}?create=true`);
    await this.expectNewCustomerFormLoaded();
  }

  /** Opens a customer record (the Review / edit page) by its code. */
  async openRecord(code: string): Promise<void> {
    await this.gotoAuthenticated(`${CUSTOMER_MASTER_PATH}?edit=${code}`);
    await expect(this.page.getByRole('main').getByText(`Editing ${code}`)).toBeVisible({
      timeout: 60_000,
    });
  }

  // ── New customer form ─────────────────────────────────────────────

  async expectNewCustomerFormLoaded(): Promise<void> {
    await expect(this.page).toHaveURL(/\/customers\?create=true$/, { timeout: 60_000 });
    await expect(this.locators.newCustomerHeading).toBeVisible({ timeout: 60_000 });
  }

  /** Requester view: "Submit for approval", no Active toggle. */
  async expectRequesterFormFooter(): Promise<void> {
    await expect(this.locators.submitForApprovalButton).toBeVisible();
    await expect(this.locators.cancelButton).toBeVisible();
    await expect(this.locators.activeCheckbox).toHaveCount(0);
    await expect(this.locators.createButton).toHaveCount(0);
  }

  /** Approver view: an Active toggle (on by default) and "Create". */
  async expectApproverFormFooter(): Promise<void> {
    await expect(this.locators.createButton).toBeVisible();
    await expect(this.locators.activeCheckbox).toBeChecked();
    await expect(this.locators.submitForApprovalButton).toHaveCount(0);
  }

  /**
   * Fills the required fields (Prefix ID, Customer Name, Country,
   * Currency — the first option of each select) plus Address Line 1 with
   * the QA tag, and clicks the primary action. Returns the new customer
   * code read from the success toast ("Customer CTC0004168 created —
   * submitted for approval.") — the only place the code is shown before
   * the app returns to the list.
   */
  async submitNewCustomer(name: string, qaTag: string): Promise<string> {
    await this.locators.prefixId.fill('QA');
    await this.locators.customerName.fill(name);
    await this.locators.addressLine1.fill(qaTag);
    await this.pickFirst(this.locators.country);
    await this.pickFirst(this.locators.currency);
    await this.locators.submitForApprovalButton.click();
    const toast = this.locators.toast(/^Customer CTC\d+ created — submitted for approval\.$/);
    await expect(toast).toBeVisible({ timeout: 30_000 });
    return (await toast.innerText()).match(/CTC\d+/)![0];
  }

  private async pickFirst(select: Locator): Promise<void> {
    await expect(async () => {
      await select.click();
      await this.locators.option().first().click({ timeout: 5_000 });
      await expect(select).not.toHaveText(/^Select/, { timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
  }

  // ── List ──────────────────────────────────────────────────────────

  async expectStatusTabs(names: readonly string[]): Promise<void> {
    await expect(this.locators.statusTabs).toHaveCount(names.length);
    for (const [i, name] of names.entries()) {
      await expect(this.locators.statusTabs.nth(i)).toHaveText(new RegExp(`^${name}\\s*\\d+$`));
    }
  }

  /** The number on a status tab, e.g. 127 for "Draft 127". */
  async statusTabCount(status: string): Promise<number> {
    const text = await this.locators.statusTab(status).innerText();
    return Number(text.replace(/\D/g, ''));
  }

  async selectStatusTab(status: string): Promise<void> {
    await this.locators.statusTab(status).click();
    await expect(this.locators.statusTab(status)).toHaveAttribute('aria-selected', 'true');
  }

  /** Searches the list by code until the row shows (the search is debounced). */
  async searchList(code: string): Promise<void> {
    if (!(await this.locators.searchInput.isVisible())) await this.locators.searchToggle.click();
    await expect(async () => {
      await this.locators.searchInput.fill(code);
      await expect(this.locators.row(code)).toBeVisible({ timeout: 10_000 });
    }).toPass({ timeout: 60_000 });
  }

  /** The row's last cell before Actions reads the status ("Draft", "Approved", …). */
  async expectRowStatus(code: string, status: string): Promise<void> {
    await this.searchList(code);
    await expect(
      this.locators.row(code).getByRole('cell', { name: status, exact: true }),
    ).toBeVisible();
  }

  async expectRowHasNoReviewActions(code: string): Promise<void> {
    await this.searchList(code);
    const row = this.locators.row(code);
    await expect(row.getByRole('button', { name: 'Reject' })).toHaveCount(0);
    await expect(row.getByRole('button', { name: 'Make active' })).toHaveCount(0);
  }

  async expectRowHasReviewActions(code: string): Promise<void> {
    await this.searchList(code);
    const row = this.locators.row(code);
    await expect(row.getByRole('button', { name: 'Reject' })).toBeVisible();
    await expect(row.getByRole('button', { name: 'Make active' })).toBeVisible();
  }

  // ── Approver: the "Masters needing review" band ──────────────────

  async expectReviewBandShown(): Promise<void> {
    await expect(this.locators.reviewBand).toBeVisible({ timeout: 60_000 });
    await expect(this.locators.reviewBandHeading).toHaveText(/^Masters needing review\s*\d+$/);
    await expect(
      this.locators.reviewBand.getByText(
        'Draft customers waiting on Master Approval — review, reject, or make active.',
      ),
    ).toBeVisible();
    await expect(this.locators.reviewBandSearch).toBeVisible();
    await expect(this.locators.reviewBandOldestFirst).toHaveAttribute('aria-pressed', 'true');
    await expect(this.locators.reviewBandNewestFirst).toBeVisible();
  }

  async expectNoReviewBand(): Promise<void> {
    await expect(this.locators.heading).toBeVisible({ timeout: 60_000 });
    // Retrying negative: the band is fetched after the page renders.
    await expect(this.locators.statusTabs.first()).toBeVisible({ timeout: 60_000 });
    await expect(this.locators.reviewBand).toHaveCount(0);
  }

  /** Narrows the band to one record and waits for its row-card. */
  async findInReviewBand(code: string): Promise<void> {
    await expect(this.locators.reviewBandSearch).toBeVisible({ timeout: 60_000 });
    await expect(async () => {
      await this.locators.reviewBandSearch.fill(code);
      await expect(this.locators.reviewBandItem(code)).toBeVisible({ timeout: 10_000 });
    }).toPass({ timeout: 60_000 });
  }

  /** "<code> <name> <country> · raised by <requester> · <date> Draft" plus Review · Reject · Make active. */
  async expectReviewBandItem(code: string, name: string, raisedBy: string): Promise<void> {
    const item = this.locators.reviewBandItem(code);
    await expect(item).toContainText(name);
    await expect(item).toContainText(`raised by ${raisedBy}`);
    await expect(item.getByText('Draft', { exact: true })).toBeVisible();
    for (const action of ['Review', 'Reject', 'Make active']) {
      await expect(item.getByRole('button', { name: action, exact: true })).toBeVisible();
    }
  }

  async expectNotInReviewBand(code: string): Promise<void> {
    await expect(this.locators.heading).toBeVisible({ timeout: 60_000 });
    await expect(this.locators.statusTabs.first()).toBeVisible({ timeout: 60_000 });
    // The band disappears altogether when the search leaves nothing queued.
    if (await this.locators.reviewBandSearch.isVisible()) {
      await this.locators.reviewBandSearch.fill(code);
    }
    await expect(this.locators.reviewBandItem(code)).toHaveCount(0);
  }

  async reviewFromBand(code: string): Promise<void> {
    await this.locators.reviewBandItem(code).getByRole('button', { name: 'Review' }).click();
    await expect(this.page).toHaveURL(new RegExp(`\\?edit=${code}$`), { timeout: 30_000 });
    await expect(this.page.getByRole('main').getByText(`Editing ${code}`)).toBeVisible({
      timeout: 60_000,
    });
  }

  async openRejectFromBand(code: string): Promise<void> {
    await this.locators.reviewBandItem(code).getByRole('button', { name: 'Reject' }).click();
    await expect(this.locators.rejectDialog).toBeVisible();
  }

  async makeActiveFromBand(code: string): Promise<void> {
    await this.locators.reviewBandItem(code).getByRole('button', { name: 'Make active' }).click();
    await expect(this.locators.toast('Customer status updated.')).toBeVisible({ timeout: 30_000 });
  }

  /** The approver's footer on a Draft record. */
  async expectApproverRecordActions(): Promise<void> {
    await expect(this.locators.approveAndMakeActiveButton).toBeVisible();
    await expect(this.locators.rejectButton).toBeVisible();
    await expect(this.locators.saveChangesButton).toBeVisible();
  }

  /** On an open Draft record: Reject → reason + note → Send. */
  async rejectFromRecord(reason: string, note: string): Promise<void> {
    await this.locators.rejectButton.click();
    await expect(this.locators.rejectDialog).toBeVisible();
    await this.chooseRejectReason(reason);
    await this.fillRejectNote(note);
    await this.sendRejection();
  }

  async approveFromRecord(): Promise<void> {
    await this.locators.approveAndMakeActiveButton.click();
    // The approver's actions leave the footer once the record is Approved.
    await expect(this.locators.approveAndMakeActiveButton).toBeHidden({ timeout: 30_000 });
  }

  // ── Reject dialog ─────────────────────────────────────────────────

  async expectRejectDialog(code: string): Promise<void> {
    await expect(this.locators.rejectDialog.getByRole('heading')).toHaveText(`Reject ${code}?`);
    await expect(
      this.locators.rejectDialog.getByText(
        'Send this Draft back to its requester. Pick a reason and explain what needs to change — both are required.',
      ),
    ).toBeVisible();
    await expect(this.locators.rejectReason).toHaveText('Select a reason…');
    await expect(this.locators.rejectNote).toHaveAttribute(
      'placeholder',
      'What is wrong, and what should the requester correct before resubmitting?',
    );
    await expect(this.locators.rejectDialogAlert).toHaveText(
      'The record moves to Rejected and stays out of every dropdown. Sample Requests that use this value remain on Master hold until it is corrected, resubmitted and approved.',
    );
  }

  async expectRejectReasons(reasons: readonly string[]): Promise<void> {
    await this.locators.rejectReason.click();
    await expect(this.locators.option()).toHaveText([...reasons]);
    await this.page.keyboard.press('Escape');
    await expect(this.locators.option()).toHaveCount(0);
  }

  async chooseRejectReason(reason: string): Promise<void> {
    await this.locators.rejectReason.click();
    await this.locators.option(reason).click();
    await expect(this.locators.rejectReason).toHaveText(reason);
  }

  async fillRejectNote(note: string): Promise<void> {
    await this.locators.rejectNote.fill(note);
  }

  async expectSendRejectionEnabled(enabled: boolean): Promise<void> {
    if (enabled) await expect(this.locators.sendRejectionButton).toBeEnabled();
    else await expect(this.locators.sendRejectionButton).toBeDisabled();
  }

  async sendRejection(): Promise<void> {
    await this.locators.sendRejectionButton.click();
    await expect(this.locators.rejectDialog).toBeHidden({ timeout: 30_000 });
  }

  async expectRejectedToast(): Promise<void> {
    await expect(
      this.locators.toast('Customer rejected and sent back to the requester.'),
    ).toBeVisible({ timeout: 30_000 });
  }

  /** Band → Reject → reason + note → Send, in one go. */
  async rejectFromBand(code: string, reason: string, note: string): Promise<void> {
    await this.findInReviewBand(code);
    await this.openRejectFromBand(code);
    await this.chooseRejectReason(reason);
    await this.fillRejectNote(note);
    await this.sendRejection();
  }

  // ── Requester: rejected band, banner, resubmit ────────────────────

  async expectRejectedBandItem(code: string, name: string): Promise<void> {
    await expect(this.locators.rejectedBand).toBeVisible({ timeout: 60_000 });
    await expect(this.locators.rejectedBandHeading).toHaveText(/^Rejected — needs revision\s*\d+$/);
    await expect(
      this.locators.rejectedBand.getByText(
        'Customers you raised that Master Approval sent back. Correct them and resubmit.',
      ),
    ).toBeVisible();
    const item = this.locators.rejectedBandItem(code);
    await expect(item).toContainText(name);
    await expect(item.getByText('Rejected', { exact: true })).toBeVisible();
    await expect(item.getByRole('button', { name: 'Correct & resubmit' })).toBeVisible();
  }

  async expectRejectionBanner(
    revision: number,
    reason: string,
    note: string,
    rejectedBy: string,
  ): Promise<void> {
    await expect(this.locators.rejectionBannerHeading).toHaveText(
      `Rejected — needs revision (revision ${revision})`,
      { timeout: 60_000 },
    );
    await expect(this.locators.rejectionBanner).toContainText(`Reason: ${reason}`);
    await expect(this.locators.rejectionBanner).toContainText(note);
    await expect(this.locators.rejectionBanner).toContainText(`Rejected by ${rejectedBy} · `);
  }

  async expectNoRejectionBanner(): Promise<void> {
    await expect(this.locators.saveChangesButton).toBeVisible({ timeout: 60_000 });
    await expect(this.locators.rejectionBanner).toHaveCount(0);
  }

  async expectResubmitFooter(nextRevision: number): Promise<void> {
    await expect(this.locators.revisionFooter).toHaveText(
      `Revision ${nextRevision} — goes back to Master Approval`,
    );
    await expect(this.locators.resubmitButton).toBeVisible();
  }

  async resubmit(): Promise<void> {
    await this.locators.resubmitButton.click();
    await expect(this.locators.toast('Customer resubmitted for Master Approval.')).toBeVisible({
      timeout: 30_000,
    });
  }

  // ── Notification bell ─────────────────────────────────────────────

  /**
   * Opens the bell and waits for a notification mentioning `text`.
   * Delivery is asynchronous (event bus → notification service), so the
   * panel is reopened until it shows, for up to 90 s.
   */
  async expectNotification(text: string | RegExp): Promise<void> {
    await expect(async () => {
      if (await this.locators.notificationsPanel.isVisible())
        await this.page.keyboard.press('Escape');
      await this.locators.bellButton.click();
      await expect(this.locators.notificationsPanel).toBeVisible();
      await expect(this.locators.notification(text).first()).toBeVisible({ timeout: 10_000 });
    }).toPass({ timeout: 90_000 });
  }

  /** The notification's link target, e.g. "/master-data/system-management/customers?edit=CTC…". */
  async expectNotificationLinksTo(text: string | RegExp, href: string): Promise<void> {
    await expect(this.locators.notification(text).first()).toHaveAttribute('href', href);
  }

  async closeNotifications(): Promise<void> {
    await this.page.keyboard.press('Escape');
    await expect(this.locators.notificationsPanel).toBeHidden();
  }
}
