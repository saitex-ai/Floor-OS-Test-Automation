import { type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { SampleRequestListTableLocators } from '../../locators/sample-development/sample-request-list-table.locators';

/** Collapses the line breaks the table's stacked cells (code over name, avatar + name) render. */
function normalise(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * The Sample Requests listing's status tabs and table — the part of
 * /sample-development the "Listing (Post-Creation) & Detail Page" story
 * covers. Open the listing (and search) with SampleRequestListPage first;
 * this page object only reads and clicks the tabs and rows.
 */
export class SampleRequestListTablePage extends BasePage {
  readonly locators: SampleRequestListTableLocators;

  static readonly COLUMNS = [
    'SR ID',
    'Style',
    'Buyer',
    'Season',
    'Type',
    'Payment',
    'Wash',
    'Buyer / MO',
    'Buyer date',
    'Status',
    'Assignee',
  ] as const;

  static readonly STATUSES = ['All', 'Active', 'Master hold'] as const;
  static readonly MORE_STATUSES = [
    'In development',
    'Shipped to customer',
    'Customer approved',
    'Customer rejected',
  ] as const;

  constructor(page: Page) {
    super(page);
    this.locators = new SampleRequestListTableLocators(page);
  }

  async expectTableLoaded(): Promise<void> {
    await expect(this.locators.srIdLinks.first()).toBeVisible({ timeout: 45_000 });
  }

  async expectStatusTabs(): Promise<void> {
    for (const label of SampleRequestListTablePage.STATUSES) {
      await expect(this.locators.statusTab(label)).toBeVisible();
    }
    await expect(this.locators.statusTab('All')).toHaveAttribute('aria-selected', 'true');
  }

  /** Opens the "+n more" status menu and checks the later lifecycle statuses are offered. */
  async expectMoreStatuses(labels: readonly string[]): Promise<void> {
    await this.locators.moreStatusesButton.click();
    for (const label of labels) {
      await expect(this.locators.statusMenuItem(label)).toBeVisible();
    }
    await this.page.keyboard.press('Escape');
  }

  /** The number on a status tab, e.g. 112 for "Active 112". */
  async statusCount(label: string): Promise<number> {
    const tab = this.locators.statusTab(label);
    await expect(tab).toBeVisible({ timeout: 45_000 });
    return Number((await tab.innerText()).replace(/\D+/g, ''));
  }

  async expectNoLegacyTiles(labels: readonly string[]): Promise<void> {
    for (const label of labels) {
      await expect(this.locators.legacyTile(label)).toHaveCount(0);
    }
  }

  async expectColumns(columns: readonly string[]): Promise<void> {
    await expect
      .poll(async () => (await this.locators.columnHeaders.allInnerTexts()).map(normalise))
      .toEqual([...columns]);
  }

  /** Every listed row is a distinct SR (one row per SR). */
  async expectOneRowPerSr(): Promise<void> {
    const rows = await this.locators.bodyRows.count();
    const ids = await this.locators.srIdLinks.allInnerTexts();
    expect(ids.length).toBe(rows);
    expect(new Set(ids).size).toBe(ids.length);
  }

  /** Each cell of the SR's row contains the given text, column by column. */
  async expectRowValues(sampleRequestId: string, values: readonly string[]): Promise<void> {
    const cells = this.locators.rowCells(sampleRequestId);
    await expect(cells).toHaveCount(values.length);
    const texts = (await cells.allInnerTexts()).map(normalise);
    values.forEach((value, i) => {
      expect(texts[i], `column ${i + 1} of ${sampleRequestId}`).toContain(value);
    });
  }

  /** The row has every listing column, and its first cells contain the given texts. */
  async expectRowStartsWith(sampleRequestId: string, values: readonly string[]): Promise<void> {
    const cells = this.locators.rowCells(sampleRequestId);
    await expect(cells).toHaveCount(SampleRequestListTablePage.COLUMNS.length);
    const texts = (await cells.allInnerTexts()).map(normalise);
    values.forEach((value, i) => {
      expect(texts[i], `column ${i + 1} of ${sampleRequestId}`).toContain(value);
    });
  }

  async cellText(sampleRequestId: string, column: string): Promise<string> {
    const index = SampleRequestListTablePage.COLUMNS.indexOf(
      column as (typeof SampleRequestListTablePage.COLUMNS)[number],
    );
    return normalise(await this.locators.rowCells(sampleRequestId).nth(index).innerText());
  }

  async expectStatus(sampleRequestId: string, status: string): Promise<void> {
    const index = SampleRequestListTablePage.COLUMNS.indexOf('Status');
    await expect(this.locators.rowCells(sampleRequestId).nth(index)).toHaveText(status);
  }

  /** Clicks one cell of the row (not the SR ID link), e.g. "Buyer" or "Status". */
  async clickCell(sampleRequestId: string, column: string): Promise<void> {
    const index = SampleRequestListTablePage.COLUMNS.indexOf(
      column as (typeof SampleRequestListTablePage.COLUMNS)[number],
    );
    await this.locators.rowCells(sampleRequestId).nth(index).click();
  }

  async clickSrIdLink(sampleRequestId: string): Promise<void> {
    await this.locators.rowLink(sampleRequestId).click();
  }
}
