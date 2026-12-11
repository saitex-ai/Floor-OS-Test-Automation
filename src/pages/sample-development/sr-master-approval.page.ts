import { type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { MODULES } from '../../config/modules';
import { SrMasterApprovalLocators } from '../../locators/sample-development/sr-master-approval.locators';

const SR_PATH = `${MODULES['sample-development'].path}/sample-requests`;

/**
 * The Sample Request side of Master Data Approval: the Buyer picker's
 * escape hatch ("Add new value" opens the Customer Master in a new tab),
 * how Draft / Approved / Rejected buyers show in the picker, and the
 * "Master hold" state of a request that uses an unapproved master value.
 * Confirmed live on dev 2026-12-03.
 */
export class SrMasterApprovalPage extends BasePage {
  readonly locators: SrMasterApprovalLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new SrMasterApprovalLocators(page);
  }

  // ── Create sample request: Buyer picker ───────────────────────────

  async openCreate(): Promise<void> {
    await this.gotoAuthenticated(`${SR_PATH}/new`);
    await expect(this.locators.createHeading).toBeVisible({ timeout: 60_000 });
    await expect(this.locators.buyerPickerButton).toBeVisible({ timeout: 60_000 });
  }

  async openBuyerPicker(): Promise<void> {
    await expect(async () => {
      await this.locators.buyerPickerButton.click();
      await expect(this.locators.buyerOptions.first()).toBeVisible({ timeout: 10_000 });
    }).toPass({ timeout: 60_000 });
  }

  /** Types into the open picker's search (debounced, server-side). */
  async searchBuyer(text: string): Promise<void> {
    await this.locators.buyerPickerInput.fill(text);
  }

  /** The picker's footer: a count plus the escape hatch and "Browse all in table". */
  async expectBuyerPickerFooter(): Promise<void> {
    await expect(this.locators.buyerCount).toBeVisible();
    await expect(this.locators.addNewValueButton).toBeVisible();
    await expect(this.locators.browseAllInTableButton).toBeVisible();
  }

  /** Every option ends with its master status — Approved or Draft, never Rejected / Inactive. */
  async expectOnlyApprovedOrDraftBuyers(): Promise<void> {
    const names = await this.locators.buyerOptions.allInnerTexts();
    expect(names.length).toBeGreaterThan(0);
    const statuses = new Set(names.map((n) => n.trim().split(/\s+/).pop()));
    expect(statuses.has('Approved')).toBe(true);
    for (const s of statuses) expect(['Approved', 'Draft']).toContain(s);
  }

  async expectNoBuyerMatch(text: string): Promise<void> {
    await expect(async () => {
      await this.searchBuyer(text);
      await expect(this.locators.buyerNoMatch).toBeVisible({ timeout: 10_000 });
    }).toPass({ timeout: 60_000 });
    await expect(this.locators.buyerOptions).toHaveCount(0);
    await expect(this.locators.addNewValueButton).toBeVisible();
  }

  /**
   * Opens Create sample request, searches the Buyer picker for `name` and
   * expects exactly one option "<name> <code> <status>".
   *
   * The picker's buyer list lags a master change by up to a minute or so
   * (confirmed live 2026-12-03: a customer raised seconds earlier was "No
   * buyers match." in the same session, then listed on a later load), and a
   * search in an already-open picker does not refetch — so each retry
   * reloads the page.
   */
  async expectBuyerOption(name: string, code: string, status: string): Promise<void> {
    const expected = new RegExp(`^${escapeRegExp(name)}\\s*${code}\\s*${status}$`);
    await expect(async () => {
      await this.openCreate();
      await this.openBuyerPicker();
      await this.searchBuyer(name);
      await expect(this.locators.buyerOption(name)).toHaveText(expected, { timeout: 10_000 });
    }).toPass({ timeout: 180_000, intervals: [5_000, 15_000] });
  }

  /** As expectBuyerOption(), but waits for `name` to have left the picker. */
  async expectBuyerNotListed(name: string): Promise<void> {
    await expect(async () => {
      await this.openCreate();
      await this.openBuyerPicker();
      await this.searchBuyer(name);
      await expect(this.locators.buyerNoMatch).toBeVisible({ timeout: 10_000 });
    }).toPass({ timeout: 180_000, intervals: [5_000, 15_000] });
    await expect(this.locators.buyerOptions).toHaveCount(0);
  }

  /**
   * Clicks "Add new value" and returns the tab it opens. The wizard's own
   * tab must stay where it was — its draft lives in memory only.
   */
  async clickAddNewValue(): Promise<Page> {
    const [tab] = await Promise.all([
      this.page.context().waitForEvent('page', { timeout: 30_000 }),
      this.locators.addNewValueButton.click(),
    ]);
    return tab;
  }

  async expectStillOnCreate(): Promise<void> {
    await expect(this.page).toHaveURL(new RegExp(`${SR_PATH}/new$`));
    await expect(this.locators.createHeading).toBeVisible();
  }

  // ── Master hold ───────────────────────────────────────────────────

  async openList(): Promise<void> {
    await this.gotoAuthenticated(SR_PATH);
    await expect(this.locators.listHeading).toBeVisible({ timeout: 60_000 });
  }

  async selectMasterHoldTab(): Promise<number> {
    await expect(this.locators.masterHoldTab).toBeVisible({ timeout: 60_000 });
    // The tab renders "Master hold 0" until the counts arrive, so wait (up
    // to 30 s) for a non-zero count before concluding there is none.
    const readCount = async () =>
      Number((await this.locators.masterHoldTab.innerText()).replace(/\D/g, ''));
    let count = 0;
    await expect(async () => {
      count = await readCount();
      expect(count).toBeGreaterThan(0);
    })
      .toPass({ timeout: 30_000 })
      .catch(() => undefined);
    await this.locators.masterHoldTab.click();
    await expect(this.locators.masterHoldTab).toHaveAttribute('aria-selected', 'true');
    return count;
  }

  /** Every row of the Master hold tab reads "Master hold" in its Status column. */
  async expectOnlyHeldRows(): Promise<void> {
    // Retried as a whole: the table re-renders from All to the tab's rows
    // after the click, so a row-by-row walk can race that swap.
    await expect(async () => {
      const rows = await this.page.getByRole('rowgroup').nth(1).getByRole('row').allInnerTexts();
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) expect(row).toContain('Master hold');
    }).toPass({ timeout: 60_000 });
  }

  /** Opens the first held request; returns its SR ID. */
  async openFirstHeldRequest(): Promise<string> {
    const link = this.locators.rowLink(this.locators.heldRows.first());
    const id = (await link.innerText()).trim();
    await link.click();
    await expect(this.page).toHaveURL(new RegExp(`${SR_PATH}/${id}$`), { timeout: 30_000 });
    return id;
  }

  /**
   * The held request's detail: status "Master hold", the hold alert naming
   * each unapproved master value as "<Master>: <value> (awaiting approval)",
   * and "Create order" disabled until the request is active.
   */
  async expectHeldDetail(sampleRequestId: string): Promise<void> {
    await expect(this.page).toHaveURL(new RegExp(`/${sampleRequestId}$`));
    await expect(this.locators.detailStatus('Master hold')).toBeVisible({ timeout: 60_000 });
    await expect(this.locators.holdAlertHeading).toHaveText(
      'Held in Draft - a new master value was used. Waiting on the Master Manager to approve it before this SR goes live.',
    );
    await expect(this.locators.holdAlertItems.first()).toBeVisible();
    for (const item of await this.locators.holdAlertItems.allInnerTexts()) {
      // e.g. "Buyer: 3sixteen (awaiting approval)"
      expect(item).toMatch(/^[A-Za-z ]+: .+ \(.+\)$/);
    }
    await expect(this.locators.createOrderButton).toBeDisabled();
  }
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
