import { type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { FacilityDetailLocators } from '../../locators/planning/facility-detail.locators';
import { detailValue } from '../../locators/planning/form-field.locators';
import { ensureRoute } from './navigation';
import { expectAbsentOrDisabled } from './master-data-list.page';
import { WAIT } from './waits';

/** Departments running in a facility (GET /api/planning/facilities/<CODE>/departments). */
export interface FacilityDepartment {
  departmentCode: string;
}

/**
 * A facility's read-only detail page (/planning/master-data/facilities/<CODE>):
 * header, field grid, "From its work centres" roll-ups, its Areas table (areas
 * are added and edited on Edit facility, step 2) and "Departments running
 * here" (read-only; set on the Master Data department).
 */
export class FacilityDetailPage extends BasePage {
  readonly locators: FacilityDetailLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new FacilityDetailLocators(page);
  }

  async open(code: string): Promise<void> {
    await this.gotoAuthenticated(`/planning/master-data/facilities/${code}`);
    await ensureRoute(this.page, `/planning/master-data/facilities/${code}`);
    await this.expectLoaded();
  }

  /** Opens the page and returns the departments the server says run there. */
  async openAndReadDepartments(code: string): Promise<FacilityDepartment[]> {
    const [response] = await Promise.all([
      this.page.waitForResponse(
        (r) => r.url().endsWith(`/api/planning/facilities/${code}/departments`) && r.ok(),
        { timeout: WAIT.PAGE_LOAD },
      ),
      this.open(code),
    ]);
    const body = (await response.json()) as FacilityDepartment[] | { items: FacilityDepartment[] };
    return Array.isArray(body) ? body : body.items;
  }

  async expectLoaded(): Promise<void> {
    await expect(this.locators.areasHeading).toBeVisible({ timeout: WAIT.PAGE_LOAD });
    await expect(this.locators.rollUpHeading).toBeVisible();
  }

  async expectOn(code: string): Promise<void> {
    await expect(this.page).toHaveURL(new RegExp(`/planning/master-data/facilities/${code}$`), {
      timeout: WAIT.NAVIGATION,
    });
    await this.expectLoaded();
  }

  async startEditing(): Promise<void> {
    await this.locators.editButton.click();
  }

  async backToList(): Promise<void> {
    await this.locators.allFacilitiesLink.click();
  }

  async expectTitle(name: string): Promise<void> {
    await expect(this.locators.title).toHaveText(name);
  }

  /** The header under the title: code, operator code, Active/Retired, "site · calendar". */
  async expectHeaderLine(parts: (string | RegExp)[]): Promise<void> {
    const header = this.locators.title.locator('xpath=../..');
    for (const part of parts) await expect(header).toContainText(part);
  }

  async fieldValue(label: string): Promise<string> {
    return (await detailValue(this.page, label).innerText()).trim();
  }

  async expectRetired(): Promise<void> {
    await expect(this.locators.retiredBadge).toBeVisible({ timeout: WAIT.SERVER });
  }

  /** Lines / Standard heads tiles: the value and its note, e.g. ["0", "Across 2 areas"]. */
  async rollUps(): Promise<{ lines: string; heads: string }> {
    await expect(this.locators.rollUpHeading).toBeVisible();
    return {
      lines: (await this.locators.linesValue.innerText()).replace(/\s+/g, ' ').trim(),
      heads: (await this.locators.headsValue.innerText()).replace(/\s+/g, ' ').trim(),
    };
  }

  async areaCount(): Promise<number> {
    const name = (await this.locators.areasHeading.innerText()).trim();
    return Number(/\((\d+)\)/.exec(name)![1]);
  }

  /** Cell texts of each area row: [code, name, work centres, layout, active]. */
  async areaRowCells(): Promise<string[][]> {
    await this.areasSettled();
    const rows = await this.locators.areaDataRows().all();
    const cells: string[][] = [];
    for (const row of rows)
      cells.push((await row.getByRole('cell').allInnerTexts()).map((c) => c.trim()));
    return cells;
  }

  async searchAreas(term: string): Promise<void> {
    await this.locators.areasSearch.fill(term);
  }

  async expectAreasHeading(count: number): Promise<void> {
    await expect(this.locators.areasHeading).toHaveText(`Areas (${count})`);
  }

  async expectAreaColumns(columns: string[]): Promise<void> {
    await expect(this.locators.areaColumnHeaders()).toHaveText(columns);
    await expect(this.locators.areasNote).toBeVisible();
  }

  /** Exactly these area codes are listed (after any search). */
  async expectAreaRows(codes: string[]): Promise<void> {
    await this.areasSettled();
    await expect(this.locators.areaDataRows()).toHaveCount(codes.length, { timeout: WAIT.SERVER });
    for (const code of codes) await expect(this.locators.areaRow(code)).toBeVisible();
  }

  /** Waits out the loading placeholders until real rows, or the empty/no-match row, show. */
  private async areasSettled(): Promise<void> {
    await expect(this.locators.areaLoadingRows()).toHaveCount(0, { timeout: WAIT.SERVER });
    await expect(this.locators.areaRows().first()).toHaveText(/\S/, { timeout: WAIT.SERVER });
  }

  async expectNoAreas(): Promise<void> {
    await this.expectAreasHeading(0);
    await expect(this.locators.areasEmptyRow).toBeVisible();
  }

  async expectNoDepartments(): Promise<void> {
    await expect(this.locators.noDepartmentsText).toBeVisible();
    await expect(this.locators.departmentsReadOnlyNote).toBeVisible();
  }

  async expectRulesBanner(text: string): Promise<void> {
    await expect(this.locators.rulesBanner).toHaveText(text);
  }

  /** The roll-up tiles hold no input of any kind. */
  async expectRollUpsReadOnly(): Promise<void> {
    const section = this.locators.rollUpHeading.locator('xpath=..');
    await expect(section.getByRole('textbox')).toHaveCount(0);
    await expect(section.getByRole('spinbutton')).toHaveCount(0);
  }

  async expectNoVersionShown(): Promise<void> {
    await expect(this.page.getByRole('main').last()).not.toContainText(/\bversion\b/i);
  }

  /** A read-only user: the page shows but "Edit facility" is absent or disabled. */
  async expectNoWorkingEdit(): Promise<void> {
    await expect(this.locators.areasHeading).toBeVisible({ timeout: WAIT.PAGE_LOAD });
    await expectAbsentOrDisabled(this.locators.editButton);
  }

  /** The Departments running here section has the read-only note and no controls. */
  async expectDepartmentsReadOnly(): Promise<void> {
    await expect(this.locators.departmentsHeading).toBeVisible();
    await expect(this.locators.departmentsReadOnlyNote).toBeVisible();
    await expect(this.locators.departmentsSectionButtons()).toHaveCount(0);
    await expect(this.locators.noDepartmentsText).toHaveCount(0);
  }
}
