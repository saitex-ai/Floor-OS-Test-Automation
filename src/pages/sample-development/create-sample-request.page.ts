import { type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { MODULES } from '../../config/modules';
import { CreateSampleRequestLocators } from '../../locators/sample-development/create-sample-request.locators';
import { SrManualWizardPage, WIZARD_STEPS } from './sr-manual-wizard.page';

export interface SampleRequestFieldValues {
  /** Live-sourced master data — defaults to a real Approved option when omitted. */
  buyer?: string | RegExp;
  season?: string | RegExp;
  styleNumber?: string | RegExp;
  deliverableType?: string | RegExp;
  /** Now "Product type" on the wizard. */
  garmentType?: string | RegExp;
  typeOfSample?: string | RegExp;
  washLevel?: string | RegExp;
  washCode?: string | RegExp;
  fabric?: string | RegExp;
  inseam?: string;
  /** A real whole number as a string, e.g. "10". Defaults to "10". */
  buyerQuantity?: string;
}

/**
 * Dev buyer used when none is given: it has seasons, brand styles and a
 * size master on dev (re-confirmed 2026-12-03). The Buyer list shows only 100
 * of ~3,500 buyers, so it is searched for rather than scrolled to, and not
 * every buyer has seasons/styles — the plain "first option" no longer works.
 */
const DEFAULT_BUYER = { match: /^ACME Apparel CTC/, search: 'ACME Apparel' };

const asRegExp = (v?: string | RegExp): RegExp | undefined =>
  v === undefined
    ? undefined
    : v instanceof RegExp
      ? v
      : new RegExp(`^${v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);

/**
 * The "Create sample request" wizard (/sample-development/sample-requests/new)
 * — the short happy-path flow used by the module's create test. Method names
 * are kept from the 2026-10 version; since the Sprint 3 build (re-confirmed
 * live 2026-12-03) they drive the current wizard through SrManualWizardPage:
 * popover lookups instead of comboboxes, Fabric and Wash code on Step 2, an
 * optional "BOM details" Step 3, a date picker with Apply, and a per-style
 * Costing request step 8. Steps 1, 3 and 5-8 default to "No"/empty and need
 * no input.
 *
 * Element locators live in CreateSampleRequestLocators (`this.locators`).
 */
export class CreateSampleRequestPage extends BasePage {
  readonly locators: CreateSampleRequestLocators;
  private readonly wizard: SrManualWizardPage;

  /** Each wizard step's own heading. `fabric` is now Step 3 "BOM details". */
  static readonly STEPS = {
    techpack: WIZARD_STEPS[0].title,
    styleDetails: WIZARD_STEPS[1].title,
    fabric: WIZARD_STEPS[2].title,
    sizes: WIZARD_STEPS[3].title,
    legTube: WIZARD_STEPS[4].title,
    additionalInfo: WIZARD_STEPS[5].title,
    view3d: WIZARD_STEPS[6].title,
    costing: WIZARD_STEPS[7].title,
  } as const;

  constructor(page: Page) {
    super(page);
    this.locators = new CreateSampleRequestLocators(page);
    this.wizard = new SrManualWizardPage(page);
  }

  async open(): Promise<void> {
    await this.gotoAuthenticated(`${MODULES['sample-development'].path}/sample-requests/new`);
    await expect(this.locators.heading).toBeVisible({ timeout: 45_000 });
    await expect(this.locators.stepHeading(CreateSampleRequestPage.STEPS.techpack)).toBeVisible();
  }

  /** Clicks "Continue" and waits for the next step's heading. */
  private async continueTo(step: string): Promise<void> {
    await this.locators.continueButton.click();
    await expect(this.locators.stepHeading(step)).toBeVisible({ timeout: 15_000 });
  }

  /** Buyer + Season. Assignee already defaults to the signed-in user. */
  async fillRequestDetails(
    values: Pick<SampleRequestFieldValues, 'buyer' | 'season'> = {},
  ): Promise<void> {
    if (values.buyer === undefined) {
      await this.wizard.pick('Buyer', DEFAULT_BUYER.match, { search: DEFAULT_BUYER.search });
    } else {
      await this.wizard.pick('Buyer', asRegExp(values.buyer), {
        search: typeof values.buyer === 'string' ? values.buyer : undefined,
      });
    }
    await this.wizard.pick('Season', asRegExp(values.season));
  }

  /** Step 1 (Techpack) defaults to "No techpack for this style" — just advance. */
  async continueFromTechpackStep(): Promise<void> {
    await this.continueTo(CreateSampleRequestPage.STEPS.styleDetails);
  }

  /**
   * Step 2 (Style details) — every mandatory field, now including Wash code and
   * Fabric, plus a Buyer delivery date; then advances to Step 3.
   */
  async fillStyleDetails(values: SampleRequestFieldValues = {}): Promise<void> {
    await this.wizard.fillStyleDetails({
      styleCode: asRegExp(values.styleNumber),
      deliverableType: asRegExp(values.deliverableType),
      productType: asRegExp(values.garmentType),
      typeOfSample: asRegExp(values.typeOfSample),
      washLevel: asRegExp(values.washLevel),
      washCode: asRegExp(values.washCode),
      fabric: asRegExp(values.fabric),
    });
    await this.continueTo(CreateSampleRequestPage.STEPS.fabric);
  }

  /**
   * Fabric now sits on Step 2 (filled by fillStyleDetails); Step 3 is the
   * optional "BOM details". Picks a different fabric on Step 2 only when one
   * is asked for, then advances to Sizes & quantity.
   */
  async fillFabric(values: Pick<SampleRequestFieldValues, 'fabric'> = {}): Promise<void> {
    if (values.fabric !== undefined) {
      await this.wizard.goToStep('style');
      await this.wizard.pick('Fabric', asRegExp(values.fabric));
      await this.wizard.goToStep('bom');
    }
    await this.continueTo(CreateSampleRequestPage.STEPS.sizes);
  }

  /**
   * Step 4 — picks an inseam (default "30"), the first waist chip it offers,
   * adds it and sets a Buyer quantity; waits for the MO quantity, then advances.
   */
  async fillSizesAndQuantity(values: SampleRequestFieldValues = {}): Promise<void> {
    const inseam = values.inseam ?? '30';
    await this.wizard.pickInseam(inseam);
    const waist = this.locators.waistChips.and(this.page.locator(':not([disabled])')).first();
    await waist.click();
    const waistLabel = (await waist.innerText()).trim();
    await this.locators.addSizesButton.click();
    await this.wizard.setBuyerQuantity(`${waistLabel} × ${inseam}`, values.buyerQuantity ?? '10');
    await this.continueTo(CreateSampleRequestPage.STEPS.legTube);
  }

  /**
   * Steps 5-8 default to "No" — advance through each. `artStyle`, when given,
   * fills Step 6's optional "Art style" (used for the QA-AUTO tag). Step 8 is
   * the last step and has no Continue of its own.
   */
  async continueThroughRemainingSteps(artStyle?: string): Promise<void> {
    await this.continueTo(CreateSampleRequestPage.STEPS.additionalInfo);
    if (artStyle) await this.locators.artStyle.fill(artStyle);
    await this.continueTo(CreateSampleRequestPage.STEPS.view3d);
    await this.continueTo(CreateSampleRequestPage.STEPS.costing);
  }

  /** "Save & trigger" → "Submit this sample request?" → "Yes, submit". */
  async save(): Promise<void> {
    await this.locators.saveButton.click();
    await this.locators.confirmSubmitButton.click();
  }

  /** A successful save() lands on /sample-development/sample-requests/<Sample_YYYY_NNNN>. */
  async expectCreatedSuccessfully(): Promise<void> {
    await expect(this.page).toHaveURL(/\/sample-development\/sample-requests\/Sample_\d{4}_\d+$/, {
      timeout: 60_000,
    });
  }

  /** Reads the real Sample Request ID off the detail view right after a successful save(). */
  currentSampleRequestId(): string {
    return this.page.url().split('/').pop()!;
  }
}
