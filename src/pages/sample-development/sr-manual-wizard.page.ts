import * as path from 'path';
import { type Page, type Locator, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { MODULES } from '../../config/modules';
import { SrManualWizardLocators } from '../../locators/sample-development/sr-manual-wizard.locators';

/** The wizard's 8 steps as dev renders them (confirmed live 2026-12-03). */
export const WIZARD_STEPS = [
  { key: 'techpack', label: 'Techpack', sub: 'Upload & prefill', title: 'Start from the techpack' },
  { key: 'style', label: 'Style details', sub: 'Codes & dates', title: 'Describe the style' },
  { key: 'bom', label: 'BOM details', sub: 'Fabrics, trims, packing', title: 'BOM details' },
  {
    key: 'size',
    label: 'Sizes & quantity',
    sub: 'Waist × inseam',
    title: 'Build the size breakdown',
  },
  {
    key: 'legtube',
    label: 'Leg tube',
    sub: 'Buyer or Saitex qty',
    title: 'Is a leg tube required?',
  },
  {
    key: 'additional',
    label: 'Additional info',
    sub: 'Artwork & references',
    title: 'Anything else from the buyer',
  },
  { key: 'view3d', label: '3D view', sub: 'Digital sample', title: 'Do you need a 3D view?' },
  {
    key: 'costing',
    label: 'Costing request',
    sub: 'Required or not',
    title: 'Does this style need costing?',
  },
] as const;

export type WizardStepKey = (typeof WIZARD_STEPS)[number]['key'];

export interface PickOptions {
  /** Text typed into the lookup's search box first (the list only shows 100 at a time). */
  search?: string;
  /** Accept a Draft (not yet approved) master value. By default only "Approved" options are picked. */
  allowDraft?: boolean;
}

export interface ManualStyleValues {
  styleCode?: RegExp;
  deliverableType?: RegExp;
  productType?: RegExp;
  typeOfSample?: RegExp;
  washLevel?: RegExp;
  washCode?: RegExp;
  fabric?: RegExp;
  /** Lookups to leave empty on purpose (e.g. "Wash level" for a validation case). */
  skip?: string[];
  /** Leave the Buyer delivery date empty. */
  skipDate?: boolean;
}

/**
 * Dev's shared master data carries seeded placeholder rows; skipped when the
 * page picks "the first real option" so a create doesn't hinge on them.
 */
const AVOID = [/BROKEN/i, /\bTEST/i, /AUTOMATION QA/i, /AUTOTEST/i, /\bPW MD\b/i, /\bQA\b/];

/**
 * The "Create sample request" wizard (/sample-development/sample-requests/new)
 * in its current 8-step shape — Techpack, Style details, BOM details, Sizes &
 * quantity, Leg tube, Additional info, 3D view, Costing request — under a
 * request header (Buyer, Season, Assignee) and a styles switcher. Confirmed
 * live 2026-12-03 for the Sprint 1 "Manual Entry (Wizard)" story; the Sprint 3
 * changes (BOM details step, per-style Costing step, mandatory 3D Payment
 * details, Techpack code prefill) are what dev shows now.
 *
 * Element locators live in SrManualWizardLocators (`this.locators`).
 */
export class SrManualWizardPage extends BasePage {
  readonly locators: SrManualWizardLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new SrManualWizardLocators(page);
  }

  async open(): Promise<void> {
    await this.gotoAuthenticated(`${MODULES['sample-development'].path}/sample-requests/new`);
    await expect(this.locators.heading).toBeVisible({ timeout: 45_000 });
    await expect(this.locators.stepTitle).toHaveText(WIZARD_STEPS[0].title);
  }

  // ---------------------------------------------------------------- lookups

  /**
   * Opens a lookup (optionally typing a search) and waits until its
   * Suggestions list has options — matching `until` when given. The list is
   * fetched after the popover opens (Season only once a Buyer is set) and a
   * typed search is debounced, so an immediate read sees nothing or a stale
   * "No … match." line. On a loaded dev the list took over 20 s to arrive
   * (2026-12-03), hence the 45 s poll.
   */
  async openLookup(name: string, search?: string, until?: RegExp): Promise<void> {
    await this.locators.lookupTrigger(name).click();
    await expect(this.locators.suggestions).toBeVisible();
    if (search !== undefined) await this.locators.lookupSearch(name).fill(search);
    await expect
      .poll(
        async () => {
          const texts = await this.openLookupOptions();
          return until ? texts.some((t) => until.test(t)) : texts.length > 0;
        },
        { timeout: 45_000 },
      )
      .toBe(true);
  }

  /** Opens a lookup and types text that matches nothing; waits for its "No … match." line. */
  async searchLookupExpectingNoMatch(name: string, text: string): Promise<string> {
    await this.locators.lookupTrigger(name).click();
    await expect(this.locators.suggestions).toBeVisible();
    await this.locators.lookupSearch(name).fill(text);
    const line = this.locators.suggestions.getByText(/^No .* match\.$/);
    await expect(line).toBeVisible({ timeout: 20_000 });
    await expect(this.locators.suggestionOptions).toHaveCount(0);
    return (await line.innerText()).trim();
  }

  /** Every option text in the open lookup, whitespace-collapsed (e.g. "ACME Apparel CTC0000002 Approved"). */
  async openLookupOptions(): Promise<string[]> {
    return (await this.locators.suggestionOptions.allInnerTexts()).map((t) =>
      t.replace(/\s+/g, ' ').trim(),
    );
  }

  /** Reads a lookup's options without picking one (closes it again). */
  async lookupOptions(name: string, search?: string): Promise<string[]> {
    await this.openLookup(name, search);
    const texts = await this.openLookupOptions();
    await this.closeLookup();
    return texts;
  }

  async closeLookup(): Promise<void> {
    await this.page.keyboard.press('Escape');
    await expect(this.locators.suggestions).toBeHidden();
  }

  /**
   * Picks the first option matching `value` (or the first real Approved
   * option) and returns its text. Retried: an option clicked while the list
   * is still re-rendering is occasionally swallowed (same race documented in
   * create-sample-request.page.ts), so the trigger's text is re-read after
   * the click instead of trusting it.
   */
  async pick(name: string, value?: RegExp, opts: PickOptions = {}): Promise<string> {
    let last = '';
    for (let attempt = 1; attempt <= 3; attempt++) {
      await this.openLookup(name, opts.search, value);
      const texts = await this.openLookupOptions();
      const idx = texts.findIndex(
        (t) =>
          (opts.allowDraft || / Approved$/.test(t) || !/ (Draft|Approved)$/.test(t)) &&
          (value ? value.test(t) : !AVOID.some((p) => p.test(t))),
      );
      if (idx < 0) {
        await this.closeLookup();
        throw new Error(`pick(${name}): no option matches ${String(value)} in ${texts.length}`);
      }
      const picked = texts[idx]!;
      await this.locators.suggestionOptions.nth(idx).click();
      const firstToken = picked.split(' ')[0]!;
      try {
        await expect(this.locators.lookupTrigger(name)).toContainText(firstToken, {
          timeout: 5_000,
        });
        if (await this.locators.suggestions.isVisible()) await this.closeLookup();
        return picked;
      } catch {
        last = `trigger reads "${await this.locators.lookupTrigger(name).innerText()}" after "${picked}"`;
        if (await this.locators.suggestions.isVisible()) await this.closeLookup();
      }
    }
    throw new Error(`pick(${name}): ${last}`);
  }

  /** True while a lookup still shows its "Search …" placeholder. */
  async isLookupEmpty(name: string): Promise<boolean> {
    return /^Search /.test((await this.locators.lookupTrigger(name).innerText()).trim());
  }

  async lookupValue(name: string): Promise<string> {
    return (await this.locators.lookupTrigger(name).innerText()).replace(/\s+/g, ' ').trim();
  }

  /** Clicks "Add new value" in an open lookup and returns the tab it opens. */
  async addNewValueFromLookup(name: string): Promise<Page> {
    await this.openLookup(name);
    const [tab] = await Promise.all([
      this.page.context().waitForEvent('page'),
      this.locators.addNewValue.click(),
    ]);
    await tab.waitForLoadState();
    return tab;
  }

  // ----------------------------------------------------------------- header

  /** Buyer (searched by `buyerSearch`, since only 100 of ~3,500 buyers are listed) and Season. */
  async fillHeader(
    buyer: RegExp,
    buyerSearch: string,
    season?: RegExp,
  ): Promise<{ buyer: string; season: string }> {
    const b = await this.pick('Buyer', buyer, { search: buyerSearch });
    const s = await this.pick('Season', season);
    return { buyer: b, season: s };
  }

  async assigneeValue(): Promise<string> {
    // The default is resolved from the session after first paint.
    await expect(this.locators.assignee).not.toHaveText(/Loading/, { timeout: 30_000 });
    return (await this.locators.assignee.innerText()).trim();
  }

  async assigneeOptions(): Promise<string[]> {
    await this.locators.assignee.click();
    await expect(this.locators.suggestionOptions.first()).toBeVisible();
    const texts = await this.openLookupOptions();
    const hasAddNew = await this.locators.addNewValue.isVisible();
    await this.closeLookup();
    return hasAddNew ? [...texts, 'Add new value'] : texts;
  }

  async pickAssignee(name: RegExp): Promise<void> {
    await this.locators.assignee.click();
    await this.locators.option(name).click();
    await expect(this.locators.suggestions).toBeHidden();
  }

  // ------------------------------------------------------------- navigation

  async goToStep(key: WizardStepKey): Promise<void> {
    const step = WIZARD_STEPS.find((s) => s.key === key)!;
    await this.locators.railStep(key).click();
    await expect(this.locators.stepTitle).toHaveText(step.title);
  }

  /** The rail's own state for a step: data-state (complete / incomplete / optional / gap) and data-mark. */
  async railStepState(key: WizardStepKey): Promise<{ state: string; mark: string }> {
    const el = this.locators.railStep(key);
    return {
      state: (await el.getAttribute('data-state')) ?? '',
      mark: (await el.getAttribute('data-mark')) ?? '',
    };
  }

  async completionText(): Promise<string> {
    return (await this.locators.completion.innerText()).replace(/\s+/g, ' ').trim();
  }

  async summaryText(): Promise<string> {
    return (await this.locators.summaryBar.innerText()).replace(/\s+/g, ' ').trim();
  }

  async lastToast(): Promise<string> {
    await expect(this.locators.toasts.last()).toBeVisible();
    return (await this.locators.toasts.last().innerText()).trim();
  }

  // ---------------------------------------------------------------- step 1

  async setTechpack(answer: 'Yes' | 'No'): Promise<void> {
    await this.locators.techpackAnswer.getByRole('radio', { name: answer }).click();
    await expect(this.locators.techpackAnswer.getByRole('radio', { name: answer })).toBeChecked();
  }

  /** Uploads a techpack file on Step 1 (Techpack = Yes) and waits for the prefill note. */
  async uploadTechpack(filePath: string): Promise<void> {
    await this.locators.fileInputs.first().setInputFiles(filePath);
    // The file is read server-side before the prefill note shows (~3-5 s on dev).
    await expect(this.locators.techpackPrefillNote).toBeVisible({ timeout: 60_000 });
  }

  // ---------------------------------------------------------------- step 2

  /**
   * Fills every mandatory Style-details field that is still empty (a
   * techpack prefill may already have set some) and a Buyer delivery date.
   */
  async fillStyleDetails(values: ManualStyleValues = {}): Promise<void> {
    await this.goToStep('style');
    const fields: [string, RegExp | undefined][] = [
      ['Style code', values.styleCode],
      ['Deliverable type', values.deliverableType ?? /^Garment /],
      ['Product type', values.productType ?? /^Jeans /],
      ['Type of sample', values.typeOfSample ?? /^Development DEV /],
      ['Wash level', values.washLevel ?? /^Straightforward/],
      ['Wash code', values.washCode ?? /^Stone Wash /],
      ['Fabric', values.fabric ?? /^TWILL /],
    ];
    for (const [name, value] of fields) {
      if (values.skip?.includes(name)) continue;
      if (await this.isLookupEmpty(name)) await this.pick(name, value);
    }
    if (!values.skipDate && /Pick date/.test(await this.locators.buyerDeliveryDate.innerText())) {
      await this.pickBuyerDeliveryDate();
    }
    if (!values.skip?.length && !values.skipDate) {
      await expect
        .poll(async () => (await this.railStepState('style')).state, {
          message: 'Style details should be complete after filling every mandatory field',
        })
        .toBe('complete');
    }
  }

  /** Asserts the open style has every mandatory field filled (the rail reads 100%). */
  async expectStyleComplete(): Promise<void> {
    await expect(this.locators.completion).toHaveText(/^100%\s*complete/);
  }

  /** Opens the Buyer delivery date picker. */
  async openBuyerDatePicker(): Promise<void> {
    await this.locators.buyerDeliveryDate.click();
    await expect(this.locators.datePicker).toBeVisible();
  }

  /**
   * Picks a Buyer delivery date — by default the last selectable day of the
   * month the picker opens on (never one of the greyed neighbouring-month
   * days, whose click was seen not to stick) — and applies it; returns what
   * the field then reads. Retried once: an Apply right after the day click
   * occasionally left the field on "Pick date" (seen live 2026-12-03).
   */
  async pickBuyerDeliveryDate(day?: string | RegExp): Promise<string> {
    for (let attempt = 1; ; attempt++) {
      await this.openBuyerDatePicker();
      let target: Locator;
      if (day) {
        target = this.locators.calendarDay(day);
      } else {
        const [month, year] = (
          (await this.locators.datePickerGrid.getAttribute('aria-label')) ?? ''
        )
          .trim()
          .split(/\s+/);
        target = this.locators.datePickerGrid
          .getByRole('button', {
            disabled: false,
            name: new RegExp(`${month} \\d+(st|nd|rd|th), ${year}$`),
          })
          .last();
      }
      const name = (await target.getAttribute('aria-label')) ?? (await target.innerText());
      await target.click();
      await expect(target)
        .toHaveAttribute('aria-selected', 'true')
        .catch(() => undefined);
      // Apply can render below the viewport on a short window; a dispatched click still lands.
      await this.locators.datePickerApply.dispatchEvent('click');
      await expect(this.locators.datePicker).toBeHidden();
      try {
        await expect(this.locators.buyerDeliveryDate).not.toHaveText(/Pick date/, {
          timeout: 5_000,
        });
        return (await this.locators.buyerDeliveryDate.innerText()).trim();
      } catch {
        if (attempt >= 2) throw new Error(`Buyer delivery date stayed empty after picking ${name}`);
      }
    }
  }

  async closeDatePicker(): Promise<void> {
    await this.page.keyboard.press('Escape');
    await expect(this.locators.datePicker).toBeHidden();
  }

  currentUrl(): string {
    return this.page.url();
  }

  /** Types a date into the open picker's own text box, then Apply. */
  async typeBuyerDeliveryDate(text: string): Promise<void> {
    await this.openBuyerDatePicker();
    await this.locators.datePickerInput.fill(text);
    await this.locators.datePickerInput.press('Enter');
    if (await this.locators.datePickerApply.isVisible()) {
      await this.locators.datePickerApply.dispatchEvent('click');
    }
    if (await this.locators.datePicker.isVisible()) await this.page.keyboard.press('Escape');
    await expect(this.locators.datePicker).toBeHidden();
  }

  async buyerDeliveryDateText(): Promise<string> {
    return (await this.locators.buyerDeliveryDate.innerText()).trim();
  }

  async internalDeliveryDateText(): Promise<string> {
    return (await this.locators.internalDeliveryDate.innerText()).trim();
  }

  // ---------------------------------------------------------------- step 4

  /**
   * Picks an inseam by its exact code. Searched rather than scrolled to: the
   * list opens scrolled to its last-highlighted entry, and clicking an option
   * at the clipped top edge of the list was swallowed (seen live 2026-12-03).
   */
  async pickInseam(inseam: string): Promise<void> {
    // Step 4 now shows "Checking this buyer's garment size template..." and
    // keeps the Inseam picker disabled ("Loading…") until that check returns
    // (seen live 2026-12-03); on a slow dev it can take well over 20 s.
    await expect(this.locators.lookupTrigger('Inseam')).toBeEnabled({ timeout: 90_000 });
    await this.pick('Inseam', new RegExp(`^${inseam}$`), { search: inseam });
  }

  /** Picks an inseam, then the given waists, and clicks "Add N sizes"; returns the button text clicked. */
  async addSizes(inseam: string, waists: string[]): Promise<string> {
    await this.goToStep('size');
    await this.pickInseam(inseam);
    for (const w of waists) {
      await this.locators.waistChip(w).click();
      await expect(this.locators.waistChip(w)).toHaveAttribute('data-selected', 'true');
    }
    const label = (await this.locators.addSizesButton.innerText()).trim();
    await this.locators.addSizesButton.click();
    for (const w of waists) await expect(this.locators.waistChip(w)).toBeDisabled();
    return label;
  }

  /**
   * Sets one size row's Buyer quantity. For a valid quantity it waits for the
   * row's MO read-out and the request's MO total: MO comes back from the MO
   * Rule Set-up asynchronously, and a Save while it is still pending flags
   * every style's sizes as a gap (seen live 2026-12-03: "MO qty 0 pcs").
   */
  async setBuyerQuantity(sizeLabel: string, qty: string): Promise<void> {
    const box = this.locators.sizeRow(sizeLabel).getByRole('textbox', { name: 'Buyer quantity' });
    await box.fill(qty);
    await box.blur();
    if (/^[1-9]\d*$/.test(qty)) await this.waitForMo(sizeLabel);
  }

  /** Waits until a row's MO quantity and the summary's MO total are both calculated. */
  async waitForMo(sizeLabel: string): Promise<void> {
    await expect(this.moCell(sizeLabel)).toHaveText(/^\d[\d,]* pcs$/, { timeout: 20_000 });
    await expect(this.locators.summaryBar).not.toContainText(/MO qty\s*0 pcs/, { timeout: 20_000 });
  }

  async buyerQuantityValue(sizeLabel: string): Promise<string> {
    return this.locators
      .sizeRow(sizeLabel)
      .getByRole('textbox', { name: 'Buyer quantity' })
      .inputValue();
  }

  /** The MO quantity cell of a size row — a status read-out, not an input. */
  moCell(sizeLabel: string): Locator {
    return this.locators.sizeRow(sizeLabel).getByRole('status');
  }

  /** The MO quantity of a row as a number (from e.g. "115800 pcs"), or NaN while it shows "—". */
  async moQuantity(sizeLabel: string): Promise<number> {
    return Number((await this.moCell(sizeLabel).innerText()).replace(/[^\d]/g, '') || NaN);
  }

  /** The "Buyer vs MO" extra of a row, e.g. "+4". */
  async buyerVsMo(sizeLabel: string): Promise<string> {
    return (await this.locators.sizeRow(sizeLabel).getByRole('cell').nth(4).innerText()).trim();
  }

  async styleTotalText(): Promise<string> {
    return (await this.locators.styleTotal.innerText()).replace(/\s+/g, ' ').trim();
  }

  // ---------------------------------------------------------------- step 5

  async setLegTube(answer: 'Yes' | 'No'): Promise<void> {
    await this.goToStep('legtube');
    await this.locators.legTubeRequired.getByRole('radio', { name: answer }).click();
  }

  // ---------------------------------------------------------------- step 6

  async fillArtStyle(text: string): Promise<void> {
    await this.goToStep('additional');
    await this.locators.artStyle.fill(text);
  }

  async setReferenceGarment(answer: 'Yes' | 'No'): Promise<void> {
    await this.goToStep('additional');
    await this.locators.referenceGarment.getByRole('radio', { name: answer }).click();
  }

  /**
   * Uploads the reference-garment image (the first file input on Step 6 once
   * Reference garment = Yes) and waits for its file row. Leaving the step
   * before the upload lands drops the image and leaves the style with a gap
   * (seen live 2026-12-03).
   */
  async uploadReferenceImage(filePath: string): Promise<void> {
    await this.locators.fileInputs.first().setInputFiles(filePath);
    await expect(this.locators.main.getByText(path.basename(filePath))).toBeVisible({
      timeout: 30_000,
    });
    await expect(this.locators.downloadFileButton).toBeVisible();
  }

  // ---------------------------------------------------------------- step 7/8

  async setView3d(answer: 'Yes' | 'No'): Promise<void> {
    await this.goToStep('view3d');
    await this.locators.view3dRequired.getByRole('radio', { name: answer }).click();
  }

  async setCosting(answer: 'Yes' | 'No'): Promise<void> {
    await this.goToStep('costing');
    await this.locators.costingRequired.getByRole('radio', { name: answer }).click();
  }

  // ----------------------------------------------------------------- styles

  async addStyle(): Promise<void> {
    const before = await this.locators.stepPosition.innerText();
    await this.locators.addStyleButton.click();
    await expect(this.locators.stepPosition).not.toHaveText(before);
  }

  /** Switches to the n-th style (0-based) and waits for the wizard to show it. */
  async openStyle(index: number): Promise<void> {
    await this.locators.stylePillAt(index).click();
    await expect(this.locators.stylePillAt(index)).toHaveAttribute('aria-current', 'true');
    await expect(this.locators.stepPosition).toHaveText(new RegExp(`^Style ${index + 1} of `));
  }

  /**
   * Step 1 → an existing Techpack code, then waits for its prefill to land
   * (Techpacks count and a Style code), so later picks don't race it.
   */
  async pickTechpackCode(value?: RegExp): Promise<string> {
    const picked = await this.pick('Techpack code', value);
    await expect(this.locators.summaryBar).toContainText(/Techpacks\s*[1-9]/);
    await this.goToStep('style');
    await expect.poll(() => this.isLookupEmpty('Style code'), { timeout: 20_000 }).toBe(false);
    return picked;
  }

  // ------------------------------------------------------------------- save

  /** Clicks "Save & trigger" without confirming — for the validation cases. */
  async clickSave(): Promise<void> {
    await this.locators.saveButton.click();
  }

  /** Save & trigger → "Yes, submit"; waits for the new SR's detail page and returns its ID. */
  async saveAndSubmit(): Promise<string> {
    await expect(this.locators.summaryBar).not.toContainText(/MO qty\s*0 pcs/, { timeout: 20_000 });
    await this.locators.saveButton.click();
    await expect(
      this.locators.confirmDialog,
      'Save was blocked — see the toast / style gaps',
    ).toBeVisible();
    await this.locators.confirmSubmitButton.click();
    // Server-side create also triggers the downstream tasks (~5-20 s on dev).
    await expect(this.page).toHaveURL(/\/sample-development\/sample-requests\/Sample_\d{4}_\d+$/, {
      timeout: 60_000,
    });
    return this.page.url().split('/').pop()!;
  }
}
