import { type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { NeedsheetDetailLocators } from '../../locators/sample-development/needsheet-detail.locators';

const DETAIL_API = (code: string) => new RegExp(`/api/sample-development/needsheets/${code}$`);
const ITEMS_API = (code: string) => new RegExp(`/api/sample-development/needsheets/${code}/items`);
const NOTIFICATIONS_API = /\/api\/notification\/notifications\?/;

/** One entry of the signed-in user's notification feed (subset used by the tests). */
export interface NotificationItem {
  type_key: string;
  rendered_summary: string;
  payload: { entityCode?: string; entityType?: string; requestCode?: string };
}

/**
 * A needsheet's detail page (Sample Development → Needsheet → <code>).
 * Owned by the Sample Development QA. Read-only helpers only: nothing here
 * saves, submits, approves, rejects or reopens.
 */
export class NeedsheetDetailPage extends BasePage {
  readonly locators: NeedsheetDetailLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new NeedsheetDetailLocators(page);
  }

  /**
   * Opens the needsheet, waits until its items have loaded (they arrive
   * after the header, and Export and the item fields depend on them) and
   * returns its status as the API reports it (e.g. "approved").
   */
  async open(code: string): Promise<string> {
    const detail = this.page.waitForResponse((r) => DETAIL_API(code).test(r.url()), {
      timeout: 60_000,
    });
    const items = this.page.waitForResponse((r) => ITEMS_API(code).test(r.url()), {
      timeout: 60_000,
    });
    await this.gotoAuthenticated(`/sample-development/needsheets/${code}`);
    const body = (await (await detail).json()) as { status: string };
    await items;
    await expect(this.locators.heading(code)).toBeVisible({ timeout: 30_000 });
    await expect(this.locators.historyButton).toBeVisible({ timeout: 30_000 });
    await expect(this.locators.itemCount).toBeVisible({ timeout: 30_000 });
    return body.status;
  }

  async expectActionsVisible(names: string[]): Promise<void> {
    for (const name of names) {
      await expect(this.locators.button(name).first(), `${name} is shown`).toBeVisible();
    }
  }

  async expectActionsHidden(names: string[]): Promise<void> {
    for (const name of names) {
      await expect(this.locators.button(name), `${name} is not shown`).toHaveCount(0);
    }
  }

  async expectTextShown(texts: (string | RegExp)[]): Promise<void> {
    for (const t of texts) {
      await expect(this.locators.text(t).first()).toBeVisible();
    }
  }

  async expectViewOnlyNote(text?: string): Promise<void> {
    await expect(this.locators.viewOnlyNote).toBeVisible();
    if (text) await expect(this.locators.viewOnlyNote).toHaveText(text);
  }

  /** Only the item search box: no Overridden qty / reason / supplier / remark input. */
  async expectNoItemEditControls(): Promise<void> {
    await expect(this.locators.itemSearch).toBeVisible();
    await expect(this.locators.itemEditInputs).toHaveCount(0);
  }

  async expectOverridesReadOnly(): Promise<void> {
    const qty = await this.locators.overriddenQtyInputs.all();
    expect(qty.length, 'items have an Overridden qty field').toBeGreaterThan(0);
    for (const input of [...qty, ...(await this.locators.overrideReasonInputs.all())]) {
      await expect(input).not.toBeEditable();
    }
  }

  async expectRemarksEditable(): Promise<void> {
    const remarks = await this.locators.remarkInputs.all();
    expect(remarks.length, 'items have a Remark field').toBeGreaterThan(0);
    for (const input of remarks) await expect(input).toBeEditable();
  }

  async expectAwaitingAuditApprovalCard(): Promise<void> {
    await expect(this.locators.approvalLevel).toBeVisible();
    await expect(this.locators.approvalReviewing.first()).toBeVisible();
  }

  /** Clicks Export and returns the downloaded file's name. */
  async exportItems(): Promise<string> {
    const download = this.page.waitForEvent('download', { timeout: 30_000 });
    await this.locators.exportButton.click();
    return (await download).suggestedFilename();
  }

  /** Opens History and returns its text. */
  async openHistory(): Promise<string> {
    await this.locators.historyButton.click();
    await expect(this.locators.historyEntriesTitle).toBeVisible({ timeout: 30_000 });
    await expect(this.locators.historyEntryDates.first()).toBeVisible({ timeout: 30_000 });
    return this.locators.historyDialog.innerText();
  }

  /** History offers no edit or delete: Close is its only button. */
  async expectHistoryReadOnly(): Promise<void> {
    await expect(this.locators.historyDialog.getByRole('button')).toHaveText(['Close']);
  }

  async closeHistory(): Promise<void> {
    await this.locators.historyDialog.getByRole('button', { name: 'Close' }).click();
    await expect(this.locators.historyDialog).toHaveCount(0);
  }

  /** Reloads the page and returns the signed-in user's notification feed. */
  async notifications(): Promise<NotificationItem[]> {
    const feed = this.page.waitForResponse((r) => NOTIFICATIONS_API.test(r.url()), {
      timeout: 60_000,
    });
    await this.page.reload();
    const body = (await (await feed).json()) as { items: NotificationItem[] };
    return body.items ?? [];
  }
}
