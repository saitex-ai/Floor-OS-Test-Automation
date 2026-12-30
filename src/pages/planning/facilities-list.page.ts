import { type Locator, type Page, expect } from '@playwright/test';
import { MasterDataListPage } from './master-data-list.page';
import { FacilitiesListLocators } from '../../locators/planning/facilities-list.locators';
import { WAIT } from './waits';

/** One row of GET /api/planning/facilities (what the list renders). */
export interface FacilityRow {
  code: string;
  name: string;
  description: string | null;
  siteName: string;
  companyCode: string;
  companyName: string;
  calendarCode: string;
  externalRefs: Record<string, string>;
  lineCount: number;
  headcount: number;
  areaCount: number;
  isActive: boolean;
}

const LIST_API = /\/api\/planning\/facilities\?/;

/**
 * Planning > Master Data > Facility & areas list
 * (/planning/master-data/facilities). A row click opens the facility's
 * read-only detail page (/facilities/<CODE>) — see FacilityDetailPage.
 * Facilities are never deleted: selecting rows offers only Retire / Activate.
 */
export class FacilitiesListPage extends MasterDataListPage {
  readonly locators: FacilitiesListLocators;
  protected readonly route = '/planning/master-data/facilities';
  protected readonly heading: Locator;
  protected readonly newButton: Locator;

  constructor(page: Page) {
    super(page);
    this.locators = new FacilitiesListLocators(page);
    this.heading = this.locators.heading;
    this.newButton = this.locators.newFacilityButton;
  }

  /** Opens the list and returns every facility the server sent for it (first 200). */
  async openAndRead(): Promise<FacilityRow[]> {
    const [response] = await Promise.all([
      this.page.waitForResponse(
        // The page asks for a first 25 rows, then for up to 200 — read the full one.
        (r) =>
          LIST_API.test(r.url()) &&
          Number(new URL(r.url()).searchParams.get('limit') ?? 0) > 25 &&
          r.request().method() === 'GET' &&
          r.ok(),
        { timeout: WAIT.PAGE_LOAD },
      ),
      this.open(),
    ]);
    await this.expectLoaded();
    return ((await response.json()) as { items: FacilityRow[] }).items;
  }

  async expectHeader(): Promise<void> {
    await expect(this.locators.heading).toBeVisible({ timeout: WAIT.PAGE_LOAD });
    await expect(this.locators.subtitle).toBeVisible();
    await expect(this.locators.newFacilityButton).toBeVisible();
  }

  async expectNoMatchState(): Promise<void> {
    await expect(this.locators.noMatchTitle).toBeVisible({ timeout: WAIT.SERVER });
    await expect(this.locators.noMatchHint).toBeVisible();
  }

  /** Ticks `code`'s row checkbox (the bulk action bar appears). */
  async selectRow(code: string): Promise<void> {
    await this.locators.rowCheckbox(this.grid.row(code)).check();
  }

  /** With a row selected: bulk Retire and Activate are offered, and nothing deletes. */
  async expectOnlyRetireAndActivate(): Promise<void> {
    await expect(this.locators.bulkRetireButton.first()).toBeVisible({ timeout: WAIT.SERVER });
    await expect(this.locators.bulkActivateButton.first()).toBeVisible();
    await expect(this.locators.deleteControls()).toHaveCount(0);
  }

  async expectNoDeleteControls(): Promise<void> {
    await expect(this.locators.deleteControls()).toHaveCount(0);
  }

  /** The column chooser won't let `name` be hidden. */
  async expectColumnLocked(name: string): Promise<void> {
    await this.grid.configureColumnsButton.click();
    await expect(
      this.grid.columnsDialog.getByRole('checkbox', { name: `${name} is always visible` }),
    ).toBeDisabled();
    await this.grid.columnsDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(this.grid.columnsDialog).toBeHidden();
  }

  /** A column's numeric cells on the current page, in display order. */
  async numericColumn(column: string): Promise<number[]> {
    return (await this.columnValues(column)).map((v) => Number(v.trim()));
  }
}
