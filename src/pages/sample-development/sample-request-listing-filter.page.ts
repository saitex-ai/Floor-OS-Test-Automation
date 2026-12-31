import { type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { MODULES } from '../../config/modules';
import { SampleRequestListingFilterLocators } from '../../locators/sample-development/sample-request-listing-filter.locators';

/** Status keys as the list API returns them, with the label the UI shows. */
export const SR_STATUS_LABELS = {
  active: 'Active',
  master_hold: 'Master hold',
  in_development: 'In development',
  shipped_to_customer: 'Shipped to customer',
  customer_approved: 'Customer approved',
  customer_rejected: 'Customer rejected',
} as const;
export type SrStatus = keyof typeof SR_STATUS_LABELS;

/** One condition as the list API takes it in `filters=[…]` (same shape the Filter builder sends). */
export interface FilterClause {
  attribute: string;
  comparator: string;
  values: string[];
}

export interface ListQuery {
  filters?: FilterClause[];
  search?: string;
}

/** A row of GET /api/sample-development/sample-requests (first style's values for multi-style SRs). */
export interface SrListItem {
  sampleRequestId: string;
  srCode: string;
  customerName: string;
  seasonLabel: string;
  stylesCount: number;
  styleNumber: string | null;
  styleName: string | null;
  sampleTypeName: string | null;
  washLevelCode: string | null;
  dyeingCode: string | null;
  totalBuyerQty: number;
  totalMoQty: number;
  moExtraQty: number;
  buyerDeliveryDate: string | null;
  status: SrStatus;
  assigneeDisplay: string | null;
}

export interface SrCount {
  total: number;
  byStatus: Record<SrStatus, number>;
}

export interface SrStyleDetail {
  position: number;
  styleNumber: string;
  styleName: string | null;
  garmentTypeName: string | null;
  sampleTypeName: string | null;
  deliverableTypeName: string | null;
  fabricCode: string | null;
  washLevelCode: string | null;
  washCode: string | null;
  dyeingCode: string | null;
  dyeingName: string | null;
  gmtNumber: string | null;
  buyerDeliveryDate: string | null;
  internalDeliveryDate: string | null;
  sizes: { sizeCode: string; waistCode: string; inseamCode: string }[];
}

export interface SrDetail {
  srCode: string;
  customerName: string;
  seasonName: string;
  ownerDisplay: string;
  assigneeDisplay: string;
  summary: { totalBuyerQty: number; totalMoQty: number };
  styles: SrStyleDetail[];
}

const API_BASE = '/api/sample-development/sample-requests';

/**
 * Sample Requests list — search, status tabs and the Filter builder (story
 * "Sample Request Listing — Search / Filter & Insight Tiles", z941abtw1v).
 * Element locators live in SampleRequestListingFilterLocators.
 *
 * The list is paged server-side (25 rows by default), so expectations about
 * "every matching row" are computed from the same list API the page calls
 * (`apiList` / `apiCount`), with the bearer token the page itself sends —
 * the API rejects the cookie alone (401).
 */
export class SampleRequestListingFilterPage extends BasePage {
  readonly locators: SampleRequestListingFilterLocators;
  private authorization = '';

  constructor(page: Page) {
    super(page);
    this.locators = new SampleRequestListingFilterLocators(page);
    page.on('request', (r) => {
      const header = r.headers()['authorization'];
      if (header && r.url().includes('/api/sample-development/')) this.authorization = header;
    });
  }

  async open(): Promise<void> {
    await this.gotoAuthenticated(MODULES['sample-development'].path);
    await expect(this.locators.heading).toBeVisible({ timeout: 45_000 });
    // The rows load after the shell; 45 s like the heading (slow dev under parallel workers).
    await expect(this.locators.rowIdLinks.first()).toBeVisible({ timeout: 45_000 });
    // The tab counts come from a separate /count call and read 0 until it returns:
    // wait until "All n" agrees with the pager's "… of n".
    await expect
      .poll(
        async () => {
          const pager = (await this.locators.pagerSummary.innerText()).match(/of (\d+)$/)?.[1];
          const all = (await this.locators.statusTab('All').innerText()).match(/(\d+)\s*$/)?.[1];
          return pager !== undefined && pager === all;
        },
        { timeout: 30_000 },
      )
      .toBe(true);
  }

  // ---------------------------------------------------------------- API

  private async apiGet<T>(path: string): Promise<T> {
    await expect.poll(() => this.authorization !== '', { timeout: 30_000 }).toBe(true);
    const res = await this.page.request.get(path, {
      headers: { authorization: this.authorization },
    });
    expect(res.status(), `GET ${path}`).toBe(200);
    return (await res.json()) as T;
  }

  private static query(q: ListQuery, extra: Record<string, string> = {}): string {
    const params = new URLSearchParams(extra);
    if (q.filters?.length) params.set('filters', JSON.stringify(q.filters));
    if (q.search) params.set('search', q.search);
    const s = params.toString();
    return s ? `?${s}` : '';
  }

  async apiCount(q: ListQuery = {}): Promise<SrCount> {
    return this.apiGet<SrCount>(`${API_BASE}/count${SampleRequestListingFilterPage.query(q)}`);
  }

  /** Every SR matching the query (pages through the API, 100 at a time). */
  async apiList(q: ListQuery = {}): Promise<SrListItem[]> {
    const items: SrListItem[] = [];
    for (let offset = 0; ; offset += 100) {
      const page = await this.apiGet<{ items: SrListItem[]; total: number }>(
        `${API_BASE}${SampleRequestListingFilterPage.query(q, { limit: '100', offset: String(offset) })}`,
      );
      items.push(...page.items);
      if (page.items.length < 100 || items.length >= page.total) return items;
    }
  }

  async apiDetail(srCode: string): Promise<SrDetail> {
    return this.apiGet<SrDetail>(`${API_BASE}/${srCode}`);
  }

  /**
   * Whether every word of `term` appears in one of the SR's own text values
   * (header and styles; ids, uploaded files and the MO-rule snapshot left out).
   */
  async detailMentions(srCode: string, term: string): Promise<boolean> {
    const skip = new Set(['files', 'moRuleSnapshot', 'downstreamTriggers', 'assignmentHistory']);
    const texts: string[] = [];
    const walk = (value: unknown, key = ''): void => {
      if (skip.has(key) || /id$/i.test(key)) return;
      if (typeof value === 'string') texts.push(value.toLowerCase());
      else if (Array.isArray(value)) value.forEach((v) => walk(v));
      else if (value && typeof value === 'object')
        Object.entries(value).forEach(([k, v]) => walk(v, k));
    };
    walk(await this.apiDetail(srCode));
    return term
      .toLowerCase()
      .split(/\s+/)
      .every((word) => texts.some((t) => t.includes(word)));
  }

  // ---------------------------------------------------------------- status tabs

  async statusTabLabels(): Promise<string[]> {
    return (await this.locators.statusTabs.allInnerTexts()).map((t) =>
      t.replace(/\s*\d+\s*$/, '').trim(),
    );
  }

  /**
   * Every status count the page shows — the tabs plus the "+n more" menu —
   * keyed by label (e.g. { All: 133, Active: 113, 'Master hold': 20, … }).
   */
  async statusCounts(): Promise<Record<string, number>> {
    const parse = (texts: string[]) =>
      Object.fromEntries(
        texts.map((t) => {
          const m = t
            .replace(/\s+/g, ' ')
            .trim()
            .match(/^(.*?) (\d+)$/);
          return [m?.[1] ?? t, Number(m?.[2])];
        }),
      );
    const counts = parse(await this.locators.statusTabs.allInnerTexts());
    await this.locators.moreStatusesButton.click();
    const items = this.page.getByRole('menuitem');
    await expect(items.first()).toBeVisible();
    Object.assign(counts, parse(await items.allInnerTexts()));
    await this.page.keyboard.press('Escape');
    await expect(items).toHaveCount(0);
    return counts;
  }

  /** The count one status tab (or a status in the "+n more" menu) shows. */
  async statusTabCount(label: string): Promise<number> {
    const tab = this.locators.statusTab(label);
    if (await tab.isVisible()) return Number((await tab.innerText()).match(/(\d+)\s*$/)?.[1]);
    const n = (await this.statusCounts())[label];
    expect(n, `status "${label}"`).toBeDefined();
    return n!;
  }

  async selectStatusTab(label: string): Promise<void> {
    await this.locators.statusTab(label).click();
  }

  async expectOnlyStatusTabSelected(label: string): Promise<void> {
    await expect(this.locators.statusTab(label)).toHaveAttribute('aria-selected', 'true');
    await expect(
      this.locators.statusTabs.and(this.page.locator('[aria-selected="true"]')),
    ).toHaveCount(1);
  }

  // ---------------------------------------------------------------- list state

  /** Waits until the pager reads "… of <total>", i.e. the list reflects the latest query. */
  async expectListTotal(total: number): Promise<void> {
    // 30 s: search is debounced and each change re-queries list + count on a slow dev.
    await expect(this.locators.pagerSummary).toHaveText(new RegExp(` of ${total}$`), {
      timeout: 30_000,
    });
  }

  async expectResultSummary(shown: number, total: number): Promise<void> {
    await expect(this.locators.resultSummary).toHaveText(`${shown} of ${total} requests`, {
      timeout: 30_000,
    });
  }

  async expectNoResultSummary(): Promise<void> {
    await expect(this.locators.resultSummary).toBeHidden({ timeout: 30_000 });
  }

  async expectEmptyState(): Promise<void> {
    await expect(this.locators.emptyTitle).toBeVisible({ timeout: 30_000 });
    await expect(this.locators.emptyHint).toBeVisible();
    await expect(this.locators.rowIdLinks).toHaveCount(0);
  }

  async showRowsPerPage(n: 10 | 25 | 50 | 100): Promise<void> {
    await this.locators.rowsPerPage.click();
    await this.locators.option(String(n)).click();
    await expect(this.locators.rowsPerPage).toContainText(`${n} rows`);
  }

  async visibleSrIds(): Promise<string[]> {
    return this.locators.rowIdLinks.allInnerTexts();
  }

  /*
   * The row checks below poll: the "n of m" line can update a moment before
   * the table re-renders, so a one-off read may still see the previous rows.
   */

  /** The rows on the current page are exactly these SR IDs (any order). */
  async expectVisibleSrIds(expected: string[]): Promise<void> {
    await expect
      .poll(async () => (await this.visibleSrIds()).sort(), { timeout: 30_000 })
      .toEqual([...expected].sort());
  }

  /** Every row on the current page has one of `allowed` in the column. */
  async expectColumnValues(header: string, allowed: string[]): Promise<void> {
    await expect
      .poll(async () => (await this.columnTexts(header)).filter((v) => !allowed.includes(v)), {
        timeout: 30_000,
        message: `${header} values outside ${allowed.join(', ')}`,
      })
      .toEqual([]);
  }

  /** No row on the current page has any of `excluded` in the column. */
  async expectColumnExcludes(header: string, excluded: string[]): Promise<void> {
    await expect
      .poll(async () => (await this.columnTexts(header)).filter((v) => excluded.includes(v)), {
        timeout: 30_000,
        message: `${header} values in ${excluded.join(', ')}`,
      })
      .toEqual([]);
  }

  /** The text of one column for every row on the current page, by header name. */
  async columnTexts(header: string): Promise<string[]> {
    const headers = (await this.locators.headerCells.allInnerTexts()).map((h) => h.trim());
    const idx = headers.indexOf(header);
    expect(idx, `column "${header}" in ${headers.join(', ')}`).toBeGreaterThanOrEqual(0);
    return (await this.locators.bodyRows.locator(`td:nth-child(${idx + 1})`).allInnerTexts()).map(
      (t) => t.replace(/\s+/g, ' ').trim(),
    );
  }

  // ---------------------------------------------------------------- search

  async search(term: string): Promise<void> {
    await this.locators.searchInput.fill(term);
  }

  async clearSearch(): Promise<void> {
    await this.locators.searchInput.fill('');
  }

  // ---------------------------------------------------------------- Filter builder

  async openFilters(): Promise<void> {
    await this.locators.filtersButton.click();
    await expect(this.locators.filterDialog).toBeVisible();
  }

  async closeFilters(): Promise<void> {
    if (await this.locators.filterDialog.isVisible()) await this.locators.closeButton.click();
    await expect(this.locators.filterDialog).toBeHidden();
  }

  /** Applies the builder's conditions and closes the drawer (it stays open after Apply). */
  async applyFilters(): Promise<void> {
    await this.locators.applyButton.click();
    await this.closeFilters();
  }

  /**
   * Opens the builder with no conditions carried over (Clear all), so a new
   * condition doesn't toggle off values still ticked from the previous one.
   */
  async openFreshFilters(): Promise<void> {
    await this.openFilters();
    await this.locators.clearAllButton.click();
    if (!(await this.locators.filterDialog.isVisible())) await this.openFilters();
    // Clear all leaves no condition rows; setCondition(0, …) adds the first one.
    await expect(this.locators.fieldCombos).toHaveCount(0);
  }

  async addCondition(): Promise<void> {
    await this.locators.addConditionButton.click();
  }

  async removeCondition(index: number): Promise<void> {
    await this.locators.removeConditionButtons.nth(index).click();
  }

  async conditionCount(): Promise<number> {
    return this.locators.fieldCombos.count();
  }

  async dialogText(): Promise<string> {
    return this.locators.filterDialog.innerText();
  }

  private async openOptions(combo: import('@playwright/test').Locator): Promise<string[]> {
    await combo.click();
    await expect(this.locators.options.first()).toBeVisible({ timeout: 15_000 });
    const names = (await this.locators.options.allInnerTexts()).map((t) => t.trim());
    await this.page.keyboard.press('Escape');
    return names;
  }

  async fieldOptions(index = 0): Promise<string[]> {
    return this.openOptions(this.locators.fieldCombos.nth(index));
  }

  async operatorOptions(index = 0): Promise<string[]> {
    return this.openOptions(this.locators.operatorCombos.nth(index));
  }

  /** The value picker's options (only for list / Yes-No fields, which use a combobox). */
  async valueOptions(index = 0): Promise<string[]> {
    return this.openOptions(this.locators.valueControls.nth(index));
  }

  /** The role of the value control on a condition row: combobox, spinbutton or textbox. */
  async valueControlRole(index = 0): Promise<string> {
    const control = this.locators.valueControls.nth(index);
    const role = await control.getAttribute('role');
    if (role) return role;
    const type = await control.getAttribute('type');
    return type === 'number' ? 'spinbutton' : 'textbox';
  }

  async valueControlType(index = 0): Promise<string | null> {
    return this.locators.valueControls.nth(index).getAttribute('type');
  }

  async setField(index: number, field: string): Promise<void> {
    await this.locators.fieldCombos.nth(index).click();
    await this.locators.option(field).click();
    await expect(this.locators.fieldCombos.nth(index)).toHaveText(field);
  }

  async setOperator(index: number, operator: string): Promise<void> {
    await this.locators.operatorCombos.nth(index).click();
    await this.locators.option(operator).click();
    await expect(this.locators.operatorCombos.nth(index)).toHaveText(operator);
  }

  /** Ticks each value in the multi-select value picker. */
  async pickValues(index: number, values: string[]): Promise<void> {
    await this.locators.valueControls.nth(index).click();
    for (const v of values) await this.locators.option(v).click();
    await this.page.keyboard.press('Escape');
  }

  /** Types into a number (stepper) or date value control. */
  async fillValue(index: number, value: string): Promise<void> {
    await this.locators.valueControls.nth(index).fill(value);
  }

  /** Builds one condition row (adding a row first unless it is the first and empty). */
  async setCondition(
    index: number,
    field: string,
    operator: string,
    value: string[] | string,
  ): Promise<void> {
    if (index >= (await this.conditionCount())) await this.addCondition();
    await this.setField(index, field);
    await this.setOperator(index, operator);
    if (Array.isArray(value)) await this.pickValues(index, value);
    else await this.fillValue(index, value);
  }
}
