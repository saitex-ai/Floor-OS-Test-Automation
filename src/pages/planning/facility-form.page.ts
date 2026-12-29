import { type Locator, type Page, type Response, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { FacilityFormLocators } from '../../locators/planning/facility-form.locators';
import { alertsIn, fieldAlert, toast } from '../../locators/planning/form-field.locators';
import { pressDone, submitStepped, type SubmitResult } from './form-submit';
import { WAIT } from './waits';
import { ensureRoute } from './navigation';

export interface FacilityFieldValues {
  name: string;
  /** "What it is for" — carries the QA-AUTO marker. */
  purpose: string;
  /** Site / Operated by / Working day: the option to pick (default: first QA-looking one). */
  site?: RegExp;
  operator?: RegExp;
  workingDay?: RegExp;
  /** Left as the form has it unless set. */
  active?: boolean;
  links?: { system: string; id: string }[];
}

export interface AreaValues {
  name?: string;
  layout?: string;
  active?: boolean;
}

/** Outcome of one Save & continue: the server's answer, or 'blocked' when nothing was sent. */
export type StepOneResult = { status: number; body: string } | 'blocked';

const FACILITY_WRITE = /\/api\/planning\/facilities(\/[^/?]+)?$/;
const AREA_WRITE = /\/api\/planning\/facilities\/[^/]+\/areas(\/[^/?]+)?$/;

/**
 * The Facility form on Planning > Master Data > Facility & areas — New
 * (/planning/master-data/facilities/new) and Edit (/facilities/<CODE>/edit).
 * Step 1 is the facility itself ("Save & continue" creates or saves it);
 * step 2 is its Areas inline table, where each area saves on its own +/Save,
 * and "Done" opens the facility's detail page. Site, Operated by and Working
 * day are references to existing master data: each takes the first option
 * that looks like QA test data, else the first one offered (the facility is
 * the record this creates; the picks are only read).
 */
export class FacilityFormPage extends BasePage {
  readonly locators: FacilityFormLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new FacilityFormLocators(page);
  }

  async open(): Promise<void> {
    await this.gotoAuthenticated('/planning/master-data/facilities/new');
    await ensureRoute(this.page, '/planning/master-data/facilities/new');
    await expect(this.locators.newHeading).toBeVisible({ timeout: WAIT.PAGE_LOAD });
  }

  /** Opens New facility and returns the form's lookups (GET /api/planning/facilities/lookups). */
  async openAndReadLookups(): Promise<Record<string, unknown>> {
    const [response] = await Promise.all([
      this.page.waitForResponse(
        (r) => r.url().endsWith('/api/planning/facilities/lookups') && r.ok(),
        { timeout: WAIT.PAGE_LOAD },
      ),
      this.open(),
    ]);
    return (await response.json()) as Record<string, unknown>;
  }

  async openEdit(code: string): Promise<void> {
    await this.gotoAuthenticated(`/planning/master-data/facilities/${code}/edit`);
    await ensureRoute(this.page, `/planning/master-data/facilities/${code}/edit`);
    await this.expectOpenForEdit();
  }

  /** Edit form, step 1, with the record loaded into it. */
  async expectOpenForEdit(): Promise<void> {
    await expect(this.locators.stepOneLabel).toBeVisible({ timeout: WAIT.PAGE_LOAD });
    await expect(this.locators.name).not.toHaveValue('', { timeout: WAIT.PAGE_LOAD });
  }

  /** Opens `combo` (retrying a click made while the form still loads) and returns its option texts. */
  async optionsOf(combo: Locator): Promise<string[]> {
    const options = this.locators.options();
    await expect(async () => {
      if (!(await options.first().isVisible())) await combo.click();
      await expect(options.first()).toBeVisible({ timeout: WAIT.RETRY_STEP });
      // The lookups can take over 15 s under parallel load (dev, 2 workers, 2026-12-30).
    }).toPass({ timeout: WAIT.NAVIGATION });
    const texts = (await options.allInnerTexts()).map((t) => t.trim());
    await this.page.keyboard.press('Escape');
    await expect(options).toHaveCount(0);
    return texts;
  }

  /** Opens `combo` and picks an option matching `preferred`, else the first one offered. */
  private async pickReference(combo: Locator, preferred: RegExp): Promise<void> {
    const options = this.locators.options();
    await expect(async () => {
      if (!(await options.first().isVisible())) await combo.click();
      await expect(options.first()).toBeVisible({ timeout: WAIT.RETRY_STEP });
      // The lookups can take over 15 s under parallel load (dev, 2 workers, 2026-12-30).
    }).toPass({ timeout: WAIT.NAVIGATION });
    const qa = options.filter({ hasText: preferred });
    await ((await qa.count()) > 0 ? qa.first() : options.first()).click();
    await expect(options).toHaveCount(0);
  }

  async fillRequired(values: FacilityFieldValues): Promise<void> {
    await this.locators.name.fill(values.name);
    await this.locators.purpose.fill(values.purpose);
    await this.pickReference(this.locators.site, values.site ?? /QA|Playwright|PW /);
    await this.pickReference(this.locators.operator, values.operator ?? /QA/);
    await this.pickReference(this.locators.workingDay, values.workingDay ?? /.+/);
    if (values.active !== undefined) await this.setActive(values.active);
    for (const link of values.links ?? []) await this.addLink(link.system, link.id);
  }

  async setActive(on: boolean): Promise<void> {
    await this.locators.active.setChecked(on);
  }

  async addLink(system: string, id: string): Promise<void> {
    await this.locators.addSystemLinkButton.click();
    await this.locators.linkSystems.last().fill(system);
    await this.locators.linkIdentifiers.last().fill(id);
  }

  async removeLink(index: number): Promise<void> {
    await this.locators.removeLinkButtons.nth(index).click();
  }

  /** Step 1's "Save & continue", then Done on the Areas step. */
  async submitCreate(): Promise<SubmitResult> {
    return submitStepped(this.locators.createButton, this.locators.doneButton);
  }

  /**
   * Step 1's "Save & continue", reporting the facility write's answer — or
   * 'blocked' when the form refused to send (client-side validation).
   */
  async saveStepOne(): Promise<StepOneResult> {
    const write = this.page
      .waitForResponse(
        (r) =>
          FACILITY_WRITE.test(r.url()) && ['POST', 'PUT', 'PATCH'].includes(r.request().method()),
        { timeout: WAIT.SERVER },
      )
      .catch(() => null);
    await this.locators.createButton.click();
    const response: Response | null = await write;
    if (!response) return 'blocked';
    return { status: response.status(), body: await response.text() };
  }

  /** Creates the facility (step 1) and returns its generated code; leaves the form on step 2. */
  async createAndContinue(values: FacilityFieldValues): Promise<string> {
    await this.fillRequired(values);
    const result = await this.saveStepOne();
    expect(result, `create facility "${values.name}"`).not.toBe('blocked');
    const { status, body } = result as { status: number; body: string };
    expect(status, `create facility: ${body}`).toBeLessThan(300);
    await this.expectOnAreasStep();
    return (JSON.parse(body) as { code: string }).code;
  }

  async expectOnAreasStep(): Promise<void> {
    await expect(this.locators.stepTwoLabel).toBeVisible({ timeout: WAIT.NAVIGATION });
    await expect(this.locators.areasTable).toBeVisible();
  }

  async goToAreasStep(): Promise<void> {
    await this.locators.stepAreas.click();
    await this.expectOnAreasStep();
  }

  async done(): Promise<void> {
    await pressDone(this.locators.doneButton);
  }

  async cancel(): Promise<void> {
    await this.locators.cancelButton.click();
  }

  async expectRequired(control: Locator): Promise<void> {
    await expect(fieldAlert(control)).toHaveText('Required', { timeout: WAIT.VALIDATION });
  }

  async expectNotFlagged(control: Locator): Promise<void> {
    await expect(fieldAlert(control)).toHaveCount(0);
  }

  async expectToast(text: string | RegExp): Promise<void> {
    await expect(toast(this.page, text)).toBeVisible({ timeout: WAIT.SERVER });
  }

  // ── Step 1 checks ───────────────────────────────────────────────────

  /** Two steps, a disabled generated code, then the seven fields top to bottom. */
  async expectNewFormLayout(): Promise<void> {
    const l = this.locators;
    await expect(l.stepDetails).toBeVisible();
    await expect(l.stepAreas).toBeVisible();
    await expect(l.stepOneLabel).toBeVisible();
    await expect(l.code).toBeDisabled();
    await expect(l.code).toHaveAttribute('placeholder', 'Auto-generated');
    await expect(l.help(/^Assigned automatically when the record is saved/)).toBeVisible();
    const order = [
      l.code,
      l.name,
      l.purpose,
      l.site,
      l.operator,
      l.workingDay,
      l.active,
      l.addSystemLinkButton,
    ];
    const tops: number[] = [];
    for (const control of order) tops.push((await control.boundingBox())!.y);
    expect(tops, 'fields top to bottom').toEqual([...tops].sort((a, b) => a - b));
  }

  /** After an empty Save & continue: the four required fields flagged, What it is for not. */
  async expectRequiredFieldsFlagged(): Promise<void> {
    const l = this.locators;
    for (const field of [l.name, l.site, l.operator, l.workingDay])
      await this.expectRequired(field);
    await this.expectNotFlagged(l.purpose);
  }

  async expectNameRequired(): Promise<void> {
    await this.expectRequired(this.locators.name);
  }

  /** A fresh New facility form: Active on, the three pickers unset. */
  async expectNewDefaults(): Promise<void> {
    const l = this.locators;
    await expect(l.active).toBeChecked();
    for (const combo of [l.site, l.operator, l.workingDay])
      await expect(combo).toHaveText('Select...');
  }

  async siteOptions(): Promise<string[]> {
    return this.optionsOf(this.locators.site);
  }

  async operatorOptions(): Promise<string[]> {
    return this.optionsOf(this.locators.operator);
  }

  async workingDayOptions(): Promise<string[]> {
    return this.optionsOf(this.locators.workingDay);
  }

  async setName(name: string): Promise<void> {
    await this.locators.name.fill(name);
  }

  async setPurpose(purpose: string): Promise<void> {
    await this.locators.purpose.fill(purpose);
  }

  async expectStillOnStepOne(): Promise<void> {
    await expect(this.locators.stepOneLabel).toBeVisible();
  }

  async expectNoLinks(): Promise<void> {
    await expect(this.locators.noLinksText).toBeVisible();
  }

  async expectLastLinkIdentifierRequired(): Promise<void> {
    await this.expectRequired(this.locators.linkIdentifiers.last());
  }

  async setLastLinkIdentifier(id: string): Promise<void> {
    await this.locators.linkIdentifiers.last().fill(id);
  }

  /** Edit form: the code is shown, disabled, with the "fixed once the record exists" help. */
  async expectCodeFixed(code: string): Promise<void> {
    await expect(this.locators.code).toBeDisabled();
    await expect(this.locators.code).toHaveValue(code);
    await expect(this.locators.help(/^The code is fixed once the record exists/)).toBeVisible();
  }

  async expectSavesInPlaceNote(): Promise<void> {
    await expect(this.locators.savesInPlaceNote).toBeVisible();
  }

  async expectStaleEditMessage(): Promise<void> {
    await expect(this.locators.staleEditMessage).toBeVisible({ timeout: WAIT.SERVER });
  }

  // ── Step 2 checks ───────────────────────────────────────────────────

  async areaCount(): Promise<number> {
    const name = (await this.locators.areasHeading.innerText()).trim();
    return Number(/\((\d+)\)/.exec(name)![1]);
  }

  /** The new-area row: generated code, editable name and layout, no facility picker. */
  async expectNewAreaRow(): Promise<void> {
    const row = this.locators.newAreaRow();
    await expect(row.getByRole('cell').first()).toHaveText('Auto-generated');
    await expect(this.locators.areaName(row)).toBeEditable();
    await expect(this.locators.areaLayout(row)).toBeEditable();
    await expect(row.getByRole('combobox')).toHaveCount(0);
  }

  async expectNewAreaAlerts(texts: string[]): Promise<void> {
    await expect(this.newAreaAlerts()).toHaveText(texts, { timeout: WAIT.VALIDATION });
  }

  /** A too-long area name was refused: an inline message or a toast naming the 96 limit. */
  async expectAreaNameTooLong(): Promise<void> {
    await expect(
      this.newAreaAlerts()
        .or(toast(this.page, /at most 96|96 characters/))
        .first(),
    ).toBeVisible({ timeout: WAIT.SERVER });
  }

  /** Inline edit of a saved area: its code stays plain text and there's no facility picker. */
  async expectAreaCodeFixed(code: string): Promise<void> {
    const row = await this.editArea(code);
    await expect(row.getByRole('cell').first()).toHaveText(code);
    await expect(row.getByRole('cell').first().getByRole('textbox')).toHaveCount(0);
    await expect(row.getByRole('combobox')).toHaveCount(0);
    await this.locators.rowButton(row, 'Cancel').click();
  }

  // ── Step 2: Areas ───────────────────────────────────────────────────

  /**
   * Types a new area into the top row and presses "Add area"; returns the
   * area write's answer, or 'blocked' when the row refused to send.
   */
  async addArea(values: AreaValues): Promise<StepOneResult> {
    const row = this.locators.newAreaRow();
    if (values.name !== undefined) await this.locators.areaName(row).fill(values.name);
    if (values.layout !== undefined) await this.locators.areaLayout(row).fill(values.layout);
    return this.areaWrite(() => this.locators.addAreaButton().click());
  }

  /** Creates an area and returns its generated code (e.g. FAC-0006-A01). */
  async createArea(values: AreaValues): Promise<string> {
    const result = await this.addArea(values);
    expect(result, `create area "${values.name}"`).not.toBe('blocked');
    const { status, body } = result as { status: number; body: string };
    expect(status, `create area: ${body}`).toBeLessThan(300);
    const code = (JSON.parse(body) as { code: string }).code;
    await expect(this.locators.areaRow(code)).toBeVisible({ timeout: WAIT.SERVER });
    return code;
  }

  /** Opens a saved area's row for inline editing. */
  async editArea(code: string): Promise<Locator> {
    const row = this.locators.areaRow(code);
    await this.locators.editAreaButton(row).click();
    await expect(this.locators.rowButton(row, 'Save')).toBeVisible();
    return row;
  }

  /** Edits a saved area inline and presses its Save; returns the write's answer. */
  async updateArea(code: string, values: AreaValues): Promise<StepOneResult> {
    const row = await this.editArea(code);
    if (values.name !== undefined) await this.locators.areaName(row).fill(values.name);
    if (values.layout !== undefined) await this.locators.areaLayout(row).fill(values.layout);
    if (values.active !== undefined) await this.locators.areaActive(row).setChecked(values.active);
    return this.areaWrite(() => this.locators.rowButton(row, 'Save').click());
  }

  private async areaWrite(trigger: () => Promise<void>): Promise<StepOneResult> {
    const write = this.page
      .waitForResponse(
        (r) => AREA_WRITE.test(r.url()) && ['POST', 'PUT', 'PATCH'].includes(r.request().method()),
        { timeout: WAIT.SERVER },
      )
      .catch(() => null);
    await trigger();
    const response = await write;
    if (!response) return 'blocked';
    return { status: response.status(), body: await response.text() };
  }

  /** The validation messages on the new-area row. */
  newAreaAlerts(): Locator {
    return alertsIn(this.locators.newAreaRow());
  }

  async areaRowCells(code: string): Promise<string[]> {
    // A just-saved row leaves inline edit (Save → Edit area) a moment after the toast.
    await expect(this.locators.editAreaButton(this.locators.areaRow(code))).toBeVisible();
    return (await this.locators.areaRow(code).getByRole('cell').allInnerTexts()).map((c) =>
      c.trim(),
    );
  }
}
