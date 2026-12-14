import { type Download, type Page, expect } from '@playwright/test';
import * as fs from 'fs';
import { BasePage } from '../base.page';
import { NeedsheetListLocators } from '../../locators/sample-development/needsheet-list.locators';

export const NEEDSHEET_LIST_PATH = '/sample-development/needsheets';
const LIST_API = '/api/sample-development/needsheets';

/** The fields of one list row that the API returns (subset used by the tests). */
export interface NeedsheetApiRow {
  needsheetCode: string;
  customerCode: string;
  seasonCode: string;
  status: string;
  createdAt: string;
  neededBy: string | null;
  overdue: boolean;
  totals: unknown;
  styles: string[];
  saleOrders: { orderNbr: string; styleNumber: string }[];
  createdBy: { display: string };
}

/** Column order the story lists (FR Columns 1). */
export const NEEDSHEET_COLUMNS = [
  'Needsheet code',
  'Customer',
  'Season',
  'Sample type',
  'Sale orders covered',
  'Styles covered',
  'Total items',
  'Items short',
  'Total requirement',
  'Needed-by',
  'Status',
  'Created by',
  'Created date',
  'Approved by',
  'Approved date',
];

/**
 * Needsheet list (Sample Development → Needsheet). Owned by the Sample
 * Development QA. Locators live in NeedsheetListLocators.
 *
 * The list API needs the bearer token the page itself sends (cookies alone
 * get 401), so open() records the Authorization header of the page's own
 * list request and listViaApi() reuses it.
 */
export class NeedsheetListPage extends BasePage {
  readonly locators: NeedsheetListLocators;
  private authHeader: Record<string, string> = {};

  constructor(page: Page) {
    super(page);
    this.locators = new NeedsheetListLocators(page);
    page.on('request', (r) => {
      const a = r.headers()['authorization'];
      if (a && r.url().includes('/api/')) this.authHeader = { authorization: a };
    });
  }

  async open(): Promise<void> {
    await this.gotoAuthenticated(NEEDSHEET_LIST_PATH);
    await this.expectLoaded();
  }

  /** Opens the module and clicks Needsheet in the left menu, as a user would. */
  async openFromMenu(): Promise<void> {
    await this.gotoAuthenticated('/sample-development');
    await this.page
      .getByRole('link', { name: 'Needsheet', exact: true })
      .click({ timeout: 60_000 });
    await this.expectLoaded();
  }

  async expectLoaded(): Promise<void> {
    await expect(this.page).toHaveURL(new RegExp(`${NEEDSHEET_LIST_PATH}$`));
    // dev can take a while to load the list; rows or an empty state end the wait.
    await expect(this.locators.heading).toBeVisible({ timeout: 60_000 });
    // Skeleton rows render first with empty cells; wait for a real code.
    const firstCode = this.locators.bodyRows
      .locator('td:first-child')
      .filter({ hasText: /\S/ })
      .first();
    await expect(firstCode.or(this.locators.emptyModuleState)).toBeVisible({
      timeout: 60_000,
    });
  }

  async listViaApi(
    query = 'sortBy=createdAt&sortDir=desc&limit=50&offset=0',
  ): Promise<NeedsheetApiRow[]> {
    const base = new URL(this.page.url()).origin;
    const res = await this.page.request.get(`${base}${LIST_API}?${query}`, {
      headers: this.authHeader,
    });
    expect(res.ok(), `GET ${LIST_API} → ${res.status()}`).toBeTruthy();
    return (await res.json()).items as NeedsheetApiRow[];
  }

  async rowCodes(): Promise<string[]> {
    return (await this.locators.bodyRows.locator('td:first-child').allInnerTexts()).map((t) =>
      t.trim(),
    );
  }

  async headerNames(): Promise<string[]> {
    return (await this.locators.columnHeaders.allInnerTexts()).map((t) => t.trim()).filter(Boolean);
  }

  /** Types a search term and waits for the debounced search to settle on the expected codes. */
  async search(term: string): Promise<void> {
    await this.locators.searchInput.fill(term);
  }

  async expectRowsExactly(codes: string[]): Promise<void> {
    // Search/filter apply after a short debounce and a server round trip.
    await expect(async () => {
      expect((await this.rowCodes()).sort()).toEqual([...codes].sort());
    }).toPass({ timeout: 30_000 });
  }

  async expectRowsInclude(codes: string[]): Promise<void> {
    await expect(async () => {
      const shown = await this.rowCodes();
      for (const c of codes) expect(shown).toContain(c);
    }).toPass({ timeout: 30_000 });
  }

  /** Create needsheet is shown only to roles that may create one; Export is shown to every role. */
  async expectCreateButtonShown(shown: boolean): Promise<void> {
    await expect(this.locators.exportButton).toBeVisible({ timeout: 30_000 });
    if (shown) await expect(this.locators.createButton).toBeVisible();
    else await expect(this.locators.createButton).toHaveCount(0);
  }

  async expectEveryRowContains(text: string): Promise<void> {
    await expect(async () => {
      const rows = await this.locators.bodyRows.allInnerTexts();
      expect(rows.length).toBeGreaterThan(0);
      for (const r of rows) expect(r.toLowerCase()).toContain(text.toLowerCase());
    }).toPass({ timeout: 30_000 });
  }

  async openFilters(): Promise<void> {
    await this.locators.filtersButton.click();
    await expect(this.locators.filterTitle).toBeVisible();
  }

  /** Picks one value in a filter dropdown, then clicks the panel title to close the dropdown (Escape would close the whole panel). */
  async pickFilter(field: string, value: string | RegExp): Promise<void> {
    await this.locators.filterField(field).click();
    await this.locators.option(value).first().click();
    await this.locators.filterTitle.click();
  }

  async filterOptions(field: string): Promise<string[]> {
    await this.locators.filterField(field).click();
    await expect(this.page.getByRole('option').first()).toBeVisible();
    const opts = (await this.page.getByRole('option').allInnerTexts()).map((t) => t.trim());
    await this.locators.filterTitle.click();
    return opts;
  }

  async applyFiltersAndClose(): Promise<void> {
    await this.locators.filterApply.click();
    await this.locators.filterClose.click();
    await expect(this.locators.filterTitle).toBeHidden();
  }

  async setNeededByRange(from: string, to: string): Promise<void> {
    await this.locators.neededByFrom.fill(from);
    await this.locators.neededByTo.fill(to);
    await this.locators.filterTitle.click();
  }

  async sortBy(column: string): Promise<void> {
    await this.locators.sortButton(column).click();
  }

  async export(): Promise<{ download: Download; text: string }> {
    const [download] = await Promise.all([
      this.page.waitForEvent('download'),
      this.locators.exportButton.click(),
    ]);
    const file = await download.path();
    return { download, text: fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '') };
  }

  async openRow(needsheetCode: string): Promise<void> {
    await this.locators
      .row(needsheetCode)
      .getByRole('cell', { name: needsheetCode, exact: true })
      .click();
    await expect(this.page).toHaveURL(new RegExp(`${NEEDSHEET_LIST_PATH}/${needsheetCode}$`), {
      timeout: 30_000,
    });
    await expect(this.page.getByRole('heading', { name: needsheetCode })).toBeVisible({
      timeout: 30_000,
    });
  }

  /**
   * Whether the row carries the red left edge. Confirmed live: the overdue
   * marker is an inset 3px box-shadow in the destructive red
   * (rgb(194, 0, 6)) on the row's first cell, not a border.
   */
  async hasRedLeftEdge(needsheetCode: string): Promise<boolean> {
    const shadow = await this.locators
      .row(needsheetCode)
      .locator('td')
      .first()
      .evaluate((el) => el.ownerDocument.defaultView!.getComputedStyle(el).boxShadow);
    const m = shadow.match(/rgb\((\d+), (\d+), (\d+)\) [1-9]\d*px 0px 0px 0px inset/);
    if (!m) return false;
    const [r, g, b] = m.slice(1).map(Number);
    return r >= 150 && g <= 80 && b <= 80;
  }

  /** The removable chip the story expects beneath the search box for an applied filter. */
  filterChip(text: RegExp) {
    return this.page.getByRole('button', { name: text });
  }
}
