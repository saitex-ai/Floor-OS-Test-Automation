import { type Locator, type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { MODULES } from '../../config/modules';
import { CustomerEscapeHatchLocators } from '../../locators/sample-development/customer-escape-hatch.locators';

const CUSTOMERS_PATH = '/master-data/system-management/customers';

/**
 * The Master Data escape hatch reached from a Sample Request's Buyer field,
 * and the Customer Master screens it opens. Confirmed live on dev
 * (2026-12-03):
 *
 * - Typing a buyer that doesn't exist shows "No buyers match." and an "Add
 *   new value" button (the story's "Not in the list? Create the master
 *   value"). It opens the Customer Master "New Customer" form in a **new
 *   browser tab** (…/customers?create=true); the SR tab stays as it was.
 * - Under "Master Data Approval Required" = Yes, a requester (merchandiser)
 *   gets "Submit for approval" and no Active toggle, and the customer lands
 *   as Draft. An admin (alice) gets "Create" plus an Active checkbox even
 *   under Yes.
 * - The Buyer picker search matches from the start of the name, so a new
 *   customer is looked up by its full name prefix.
 *
 * One instance per browser tab: `openAddNewValue()` returns a second
 * instance bound to the new tab.
 */
export class CustomerEscapeHatchPage extends BasePage {
  readonly locators: CustomerEscapeHatchLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new CustomerEscapeHatchLocators(page);
  }

  // ── Create sample request: Buyer picker ──

  async openSampleRequestForm(): Promise<void> {
    await this.gotoAuthenticated(`${MODULES['sample-development'].path}/sample-requests/new`);
    await expect(this.locators.srHeading).toBeVisible({ timeout: 60_000 });
  }

  /** Opens the Buyer picker and types `term`. */
  async searchBuyer(term: string): Promise<void> {
    await this.locators.buyerTrigger.click();
    await expect(this.locators.pickerDialog).toBeVisible();
    await this.locators.buyerSearch.pressSequentially(term, { delay: 20 });
  }

  async expectNoBuyerMatchWithEscapeHatch(): Promise<void> {
    await expect(this.locators.noBuyersMatch).toBeVisible({ timeout: 15_000 });
    await expect(this.locators.addNewValueButton).toBeVisible();
  }

  /** Clicks "Add new value" and returns the Customer Master form opened in the new tab. */
  async openAddNewValue(): Promise<CustomerEscapeHatchPage> {
    const tab = this.page.context().waitForEvent('page');
    await this.locators.addNewValueButton.click();
    const form = new CustomerEscapeHatchPage(await tab);
    await expect(form.page).toHaveURL(/\/master-data\/system-management\/customers\?create=/);
    await expect(form.locators.newCustomerHeading).toBeVisible({ timeout: 60_000 });
    return form;
  }

  /**
   * Reopens the Sample Request form and looks the new customer up in the
   * Buyer picker until it is offered carrying `status` (e.g. "Draft").
   * `searchTerm` is a leading part of the name: the picker matches from the
   * start of the name, and a customer raised seconds earlier can take a
   * moment to be searchable (seen on dev 2026-12-03: "No buyers match." on
   * the first look-up ~10 s after creating it), hence the retry.
   */
  async expectBuyerOffered(searchTerm: string, name: string, status: string): Promise<void> {
    const option = this.locators.buyerOption(new RegExp(`^${escape(name)} .*${status}$`));
    await expect(async () => {
      await this.openSampleRequestForm();
      await this.searchBuyer(searchTerm);
      await expect(option).toBeVisible({ timeout: 10_000 });
    }).toPass({ timeout: 120_000 });
  }

  async pickBuyer(name: string): Promise<void> {
    await this.locators.buyerOption(new RegExp(`^${escape(name)} `)).click();
    await expect(this.locators.buyerTrigger).toContainText(name);
  }

  // ── Customer Master: New Customer form ──

  /** Requester view under approval: "Submit for approval", no Active toggle, no Save/Create. */
  async expectApprovalForm(): Promise<void> {
    await expect(this.locators.submitForApprovalButton).toBeVisible();
    await expect(this.locators.activeToggle).toBeHidden();
    await expect(this.locators.saveButton).toBeHidden();
    await expect(this.locators.createButton).toBeHidden();
  }

  /** The standard Customer Master fields are on the form. */
  async expectStandardFields(): Promise<void> {
    for (const field of [
      this.locators.prefixId,
      this.locators.customerName,
      this.locators.country,
      this.locators.currency,
    ]) {
      await expect(field).toBeVisible();
    }
  }

  /** Submits the empty form and expects the four required fields to be flagged. */
  async expectRequiredValidationOnEmptySubmit(): Promise<void> {
    await this.locators.submitForApprovalButton.click();
    await expect(this.locators.requiredErrors).toHaveCount(4);
    await expect(this.locators.newCustomerHeading).toBeVisible();
  }

  /** Picks the first option of a Radix select, retrying open-and-pick until it takes. */
  private async pickFirst(combo: Locator): Promise<void> {
    await expect(async () => {
      if (!(await this.locators.selectOption().first().isVisible())) await combo.click();
      await this.locators.selectOption().first().click({ timeout: 5_000 });
      await expect(combo).not.toHaveText(/^Select/, { timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
  }

  /** Fills the minimum the form needs: Prefix ID, Customer Name, Country, Currency. */
  async fillCustomer(name: string): Promise<void> {
    await this.locators.prefixId.fill('QA');
    await this.locators.customerName.fill(name);
    await this.pickFirst(this.locators.country);
    await this.pickFirst(this.locators.currency);
  }

  /** Clicks "Submit for approval"; the tab returns to the Customer Master list. */
  async submitForApproval(): Promise<void> {
    await this.locators.submitForApprovalButton.click();
    await expect(this.locators.listHeading).toBeVisible({ timeout: 30_000 });
  }

  async closeTab(): Promise<void> {
    await this.page.close();
  }

  // ── Customer Master: list ──

  async openCustomerList(): Promise<void> {
    await this.gotoAuthenticated(CUSTOMERS_PATH);
    await expect(this.locators.listHeading).toBeVisible({ timeout: 60_000 });
  }

  /** Searches the list and expects the customer's row to show `status`. */
  async expectCustomerStatus(name: string, status: string): Promise<void> {
    if (!(await this.locators.listSearchInput.isVisible())) {
      await this.locators.listSearchButton.click();
    }
    await this.locators.listSearchInput.fill(name);
    const row = this.locators.customerRow(name);
    await expect(row).toHaveCount(1, { timeout: 20_000 });
    await expect(row.getByRole('cell').filter({ hasText: new RegExp(`^${status}$`) })).toHaveCount(
      1,
    );
  }

  /** The "Masters needing review" band lists the customer as Draft. */
  async expectInReviewBand(name: string): Promise<void> {
    await expect(this.locators.reviewBand).toBeVisible();
    await this.locators.reviewQueueSearch.fill(name);
    const item = this.locators.reviewItem(name);
    await expect(item).toHaveCount(1, { timeout: 20_000 });
    await expect(item).toContainText('Draft');
    await expect(item).toContainText('raised by');
  }

  async expectReviewBandShown(): Promise<void> {
    await expect(this.locators.reviewBand).toBeVisible();
  }

  /** The list's status tab shows at least one record (e.g. an existing Rejected customer). */
  async expectStatusHasRecords(
    status: 'Draft' | 'Approved' | 'Inactive' | 'Rejected',
  ): Promise<number> {
    const tab = this.locators.statusTab(status);
    await expect(tab).toBeVisible();
    // The tab renders "<Status> 0" until the counts load, then the real count.
    const count = () => tab.innerText().then((t) => Number(t.replace(/\D+/g, '')));
    await expect
      .poll(count, { message: `${status} customers on the list`, timeout: 30_000 })
      .toBeGreaterThan(0);
    return count();
  }
}

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
