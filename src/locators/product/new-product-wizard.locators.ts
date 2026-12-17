import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for the "+ New product" wizard
 * (/product-garment/products/new, then `?draft=<id>` once step 1 has been
 * continued). No actions or assertions here, see
 * src/pages/product/new-product-wizard.page.ts for those.
 *
 * Pickers (Collection, Product type, units, …) are buttons that open a
 * dialog holding a `listbox "Suggestions"`; their first option is "None".
 */
export class NewProductWizardLocators {
  readonly heading: Locator;
  readonly stepButtons: Locator;
  /** Rail footer, e.g. "50% complete · saved automatically". */
  readonly railProgress: Locator;
  /** Rail footer counter, e.g. "4/6 mandatory fields". */
  readonly mandatoryCounter: Locator;
  /** Footer beside Continue, e.g. "1 SKU will be created". */
  readonly skuCountNote: Locator;

  readonly itemNameInput: Locator;
  readonly productClassGroup: Locator;

  /**
   * The "SKU axes" picker on step 7 (reads "0 selected"); opens the
   * Suggestions list of axes, each named "<name> <code>" ("Size size").
   */
  readonly skuAxesPicker: Locator;
  /** The attached axes, one chip per axis, under the picker. */
  readonly skuAxesGroup: Locator;
  readonly skuCodes: Locator;

  readonly backButton: Locator;
  readonly continueButton: Locator;
  /** "Create product & N SKUs" on the SKU preview step. */
  readonly createProductButton: Locator;
  readonly finishOrSubmitButton: Locator;
  readonly suggestions: Locator;

  constructor(private readonly page: Page) {
    const main = page.getByRole('main').last();
    this.heading = page.getByRole('heading', { name: 'New product', level: 1 });
    this.stepButtons = page.getByRole('list', { name: 'Steps' }).getByRole('button');
    this.railProgress = page.getByText(/\d+% complete · /);
    this.mandatoryCounter = page.getByText(/^\d+\/\d+ mandatory fields$/);
    this.skuCountNote = page.getByText(/^\d+ SKUs? will be created$/);

    this.itemNameInput = page.getByRole('textbox', { name: 'Item name' });
    this.productClassGroup = page.getByRole('group', { name: 'Product class' });

    this.skuAxesPicker = main.getByRole('button', { name: 'SKU axes', exact: true });
    this.skuAxesGroup = page.getByRole('group', { name: 'SKU axes' });
    this.skuCodes = page.getByRole('region', { name: 'SKU codes' });

    this.backButton = main.getByRole('button', { name: 'Back', exact: true });
    this.continueButton = main.getByRole('button', { name: 'Continue', exact: true });
    this.createProductButton = main.getByRole('button', { name: /^Create product & \d+ SKUs?$/ });
    this.finishOrSubmitButton = main.getByRole('button', { name: /^(Finish|Submit)\b/ });
    this.suggestions = page.getByRole('listbox', { name: 'Suggestions' });
  }

  /** Whichever "STEP n OF 8 - …" label is showing. */
  get anyStepLabel(): Locator {
    return this.page.getByText(/^STEP \d OF 8\b/);
  }

  /** The "STEP n OF 8 - …" label above each step's heading. */
  stepLabel(step: number): Locator {
    return this.page.getByText(new RegExp(`^STEP ${step} OF 8\\b`));
  }

  /** A single-select picker on Core details, e.g. "Collection" or "Product type". */
  picker(label: string): Locator {
    return this.page.getByRole('main').last().getByRole('button', { name: label, exact: true });
  }

  /** An option in the open picker's "Suggestions" list. */
  option(name: string | RegExp): Locator {
    return this.suggestions.getByRole('option', { name }).first();
  }

  /** The unit picker for one purpose on Units of measure ("Inventory", "Sales"). */
  unitPicker(purpose: string): Locator {
    return this.page.getByRole('region', { name: purpose }).getByRole('button', { name: purpose });
  }

  unitRegion(purpose: string): Locator {
    return this.page.getByRole('region', { name: purpose });
  }

  /** An attached axis's chip on SKU axes, e.g. "Size". */
  axisChip(axis: string): Locator {
    return this.skuAxesGroup.getByRole('button', { name: axis, exact: true });
  }

  /**
   * A value checkbox under an attached axis. `.first()`: right after an axis
   * is attached dev briefly renders its "<axis> values" region twice.
   */
  axisValue(axis: string, value: string): Locator {
    return this.page
      .getByRole('region', { name: `${axis} values` })
      .first()
      .getByRole('checkbox', { name: value, exact: true });
  }
}
