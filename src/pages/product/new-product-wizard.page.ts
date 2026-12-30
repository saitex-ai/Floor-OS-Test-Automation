import { expect, type Page } from '@playwright/test';
import { BasePage } from '../base.page';
import { NewProductWizardLocators } from '../../locators/product/new-product-wizard.locators';

/** The wizard's rail, in order (TC:1). */
export const WIZARD_STEPS = [
  'Core details',
  'Supplier details',
  'Customer details',
  'Units of measure',
  'Custom attributes',
  'Images',
  'SKU axes',
  'SKU preview',
] as const;

export interface CoreDetails {
  itemName: string;
  /**
   * Option text in the Collection picker, e.g. /^QA Inline Collection/. A
   * list is tried in order and the first one the environment has is picked.
   */
  collection: string | RegExp | (string | RegExp)[];
  /** Option text in the Product type picker, e.g. "Jeans JEANS". */
  productType: string | RegExp;
}

/**
 * The "+ New product" wizard (8 steps). Seen live on dev, 2026-12-11:
 *
 * - **Continue on step 1 saves a Draft** (the URL gains `?draft=<id>`), so
 *   only call continueToStep() when the test means to create a record.
 * - **Six mandatory fields**, counted on the rail. Product class (Finished
 *   Good is preselected), Item name, Collection and Product type make 4/6;
 *   the units for the ticked Item types (Inventory and Sales by default)
 *   make 6/6. Create bounces back to the first step with a missing field
 *   ("Required: Product type").
 * - **SKU axes is optional** since dev's 2026-12-15 build (a client-requested
 *   change): axes are picked from a "SKU axes" search picker instead of
 *   chips, and with no axis the product gets one SKU. Once an axis is
 *   picked, no SKU is created until it has a value.
 * - **Once the product has SKUs it can't be discarded** ("This draft has
 *   SKUs, so it cannot be discarded"), so a created product stays on the
 *   environment. Name it so it's recognisable as test data.
 */
export class NewProductWizardPage extends BasePage {
  readonly locators: NewProductWizardLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new NewProductWizardLocators(page);
  }

  async expectOnStep(step: number): Promise<void> {
    await expect(this.locators.stepLabel(step)).toBeVisible({ timeout: 30_000 });
  }

  async expectOpened(): Promise<void> {
    await expect(this.locators.heading).toBeVisible({ timeout: 60_000 });
    await this.expectOnStep(1);
  }

  /** The rail lists the 8 steps in order; each button reads "<step> <subtitle>". */
  async expectRailSteps(): Promise<void> {
    const texts = await this.locators.stepButtons.allInnerTexts();
    expect(
      texts.map((t) =>
        t
          .split('\n')
          .map((s) => s.trim())
          .find((s) => /[A-Za-z]/.test(s)),
      ),
    ).toEqual([...WIZARD_STEPS]);
  }

  async expectMandatoryCount(filled: number, total = 6): Promise<void> {
    await expect(this.locators.mandatoryCounter).toHaveText(`${filled}/${total} mandatory fields`);
  }

  /**
   * Opens a picker and picks an option. Given a list, picks the first one
   * this environment offers (dev, uat and prod have different master data).
   */
  private async pick(label: string, option: string | RegExp | (string | RegExp)[]): Promise<void> {
    const candidates = Array.isArray(option) ? option : [option];
    await this.locators.picker(label).click();
    if (candidates.length > 1) {
      // Wait for the list to load before checking which candidates it has.
      await expect(this.locators.suggestions.getByRole('option').first()).toBeVisible();
    }
    let chosen = candidates[candidates.length - 1]!;
    for (const candidate of candidates.slice(0, -1)) {
      if ((await this.locators.option(candidate).count()) > 0) {
        chosen = candidate;
        break;
      }
    }
    await this.locators.option(chosen).click();
    await expect(this.locators.suggestions).toBeHidden();
  }

  /** Item name, Collection and Product type. Product class keeps its default (Finished Good). */
  async fillCoreDetails(details: CoreDetails): Promise<void> {
    await this.locators.itemNameInput.fill(details.itemName);
    await this.pick('Collection', details.collection);
    await this.pick('Product type', details.productType);
  }

  /** Presses Continue until `step` is showing. From step 1 this saves the Draft. */
  async continueToStep(step: number): Promise<void> {
    for (let next = (await this.currentStep()) + 1; next <= step; next++) {
      await this.locators.continueButton.click();
      await this.expectOnStep(next);
    }
  }

  /** The step number from the "STEP n OF 8" label. */
  async currentStep(): Promise<number> {
    const text = await this.locators.anyStepLabel.innerText();
    return Number(/STEP (\d) OF 8/.exec(text)?.[1] ?? NaN);
  }

  /**
   * Picks one unit by name for a purpose on Units of measure ("Inventory",
   * "Sales"). An option reads "<name> <code> <status>" ("Pieces PCS
   * Approved"); once picked the purpose shows "<code> <name>".
   */
  async setUnit(purpose: string, unitName: string | string[]): Promise<void> {
    const names = Array.isArray(unitName) ? unitName : [unitName];
    await this.locators.unitPicker(purpose).click();
    // Given several names, use the first one this environment has.
    let chosen = names[names.length - 1]!;
    if (names.length > 1) {
      await expect(this.locators.suggestions.getByRole('option').first()).toBeVisible();
      for (const name of names.slice(0, -1)) {
        if ((await this.locators.option(new RegExp(`^${name}\\b`)).count()) > 0) {
          chosen = name;
          break;
        }
      }
    }
    await this.locators.option(new RegExp(`^${chosen}\\b`)).click();
    if (await this.locators.suggestions.isVisible()) await this.page.keyboard.press('Escape');
    await expect(this.locators.unitRegion(purpose)).toContainText(chosen);
  }

  /**
   * Picks an axis in the "SKU axes" picker and ticks one of its values.
   * `axisOption` matches the axis's option, "<name> <code>"; the default
   * matches a one-word code ("Size size"), not "Size – Fabric size-fab".
   * Each pick and tick saves to the server, so wait for the chip, the
   * checkbox and the SKU count to settle rather than using check(), which
   * reads the state too early.
   */
  async attachAxisValue(
    axis: string,
    value: string,
    axisOption: RegExp = new RegExp(`^${axis} \\S+$`),
  ): Promise<void> {
    // The step shows "Loading" until its axes arrive.
    await expect(this.locators.skuAxesPicker).toBeVisible({ timeout: 20_000 });
    const chip = this.locators.axisChip(axis);
    if (!(await chip.isVisible())) {
      await this.locators.skuAxesPicker.click();
      await this.locators.option(axisOption).click();
      if (await this.locators.suggestions.isVisible()) await this.page.keyboard.press('Escape');
    }
    await expect(chip).toHaveAttribute('aria-pressed', 'true', { timeout: 15_000 });
    const checkbox = this.locators.axisValue(axis, value);
    await expect(checkbox).toBeEnabled({ timeout: 20_000 });
    if ((await checkbox.getAttribute('aria-checked')) !== 'true') await checkbox.click();
    await expect(checkbox).toHaveAttribute('aria-checked', 'true', { timeout: 15_000 });
    await expect(this.locators.skuCountNote).toHaveText('1 SKU will be created', {
      timeout: 15_000,
    });
  }

  /**
   * Whether the "SKU axes" picker offers an axis, e.g. /^Size size$/.
   * Opens the picker, looks, and closes it again without picking.
   */
  async hasAxisOption(axisOption: RegExp): Promise<boolean> {
    await expect(this.locators.skuAxesPicker).toBeVisible({ timeout: 20_000 });
    await this.locators.skuAxesPicker.click();
    await expect(this.locators.suggestions.getByRole('option').first()).toBeVisible();
    const found = (await this.locators.option(axisOption).count()) > 0;
    await this.page.keyboard.press('Escape');
    await expect(this.locators.suggestions).toBeHidden();
    return found;
  }

  /** Clicks "Create product & N SKUs" and waits to leave the wizard for Product Detail. */
  async createProduct(): Promise<void> {
    await this.locators.createProductButton.click();
    await expect(this.page).toHaveURL(/\/product-garment\/products\/(?!new)[\w-]+$/, {
      timeout: 60_000,
    });
  }
}
