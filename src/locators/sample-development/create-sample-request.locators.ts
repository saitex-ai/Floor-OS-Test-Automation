import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for the "Create sample request" wizard
 * (/sample-development/sample-requests/new) — no actions or assertions
 * here, see src/pages/sample-development/create-sample-request.page.ts.
 *
 * Re-confirmed live 2026-12-03 (Sprint 3 build): every master-data field is
 * now a labelled `group` holding a trigger button ("Search buyers...") that
 * opens a "Suggestions" listbox, not a `combobox` named after the field.
 * Property names are kept from the 2026-10 version so callers don't change;
 * each lookup property is that field's trigger button. Fabric moved to Step 2
 * (Step 3 is now "BOM details", optional) and "Garment type" is "Product
 * type" — `garmentType` points at Product type. The full current wizard,
 * including every step's own fields, is in sr-manual-wizard.locators.ts.
 */
export class CreateSampleRequestLocators {
  readonly heading: Locator;

  // Request-level (always visible, above the per-style wizard)
  readonly buyer: Locator;
  readonly season: Locator;

  // Step 2 — Style details (now also holds Fabric)
  readonly styleNumber: Locator;
  readonly deliverableType: Locator;
  /** Now labelled "Product type". */
  readonly garmentType: Locator;
  readonly typeOfSample: Locator;
  readonly washLevel: Locator;
  readonly washCode: Locator;
  readonly buyerDeliveryDateButton: Locator;
  readonly fabric: Locator;

  // Step 4 — Sizes & quantity. Waist chips are specific to the picked Inseam.
  readonly inseam: Locator;
  readonly waistChips: Locator;
  readonly addSizesButton: Locator;
  readonly buyerQuantity: Locator;

  // Step 6 — Additional info: the free-text field carrying the QA-AUTO tag.
  readonly artStyle: Locator;

  readonly continueButton: Locator;
  readonly saveButton: Locator;
  readonly confirmSubmitButton: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Create sample request', level: 1 });

    this.buyer = this.lookup('Buyer');
    this.season = this.lookup('Season');

    this.styleNumber = this.lookup('Style code');
    this.deliverableType = this.lookup('Deliverable type');
    this.garmentType = this.lookup('Product type');
    this.typeOfSample = this.lookup('Type of sample');
    this.washLevel = this.lookup('Wash level');
    this.washCode = this.lookup('Wash code');
    this.buyerDeliveryDateButton = page.getByRole('button', { name: 'Buyer delivery date *' });
    this.fabric = this.lookup('Fabric');

    this.inseam = this.lookup('Inseam');
    // Scoped to the chip container: a bare-number name also matches a style tab badge.
    this.waistChips = page.getByTestId('waist-chips').getByRole('button');
    // "Add size" with nothing picked, "Add N sizes" once chips are selected.
    this.addSizesButton = page.getByRole('button', { name: /^Add (size|\d+ sizes)$/ });
    this.buyerQuantity = page
      .getByRole('table', { name: 'Sizes and quantities' })
      .getByRole('textbox', { name: 'Buyer quantity' });

    this.artStyle = page.getByRole('textbox', { name: 'Art style' });

    this.continueButton = page.getByRole('button', { name: 'Continue', exact: true });
    this.saveButton = page.getByRole('button', { name: 'Save & trigger', exact: true });
    this.confirmSubmitButton = page.getByRole('button', { name: 'Yes, submit', exact: true });
  }

  /** A master-data lookup's trigger button, by the field's label. */
  private lookup(name: string): Locator {
    return this.page.getByRole('group', { name, exact: true }).getByRole('button').first();
  }

  /** An option inside whichever lookup popover is currently open. */
  option(name: string | RegExp): Locator {
    return this.page.getByRole('option', { name });
  }

  /** A wizard step's own heading, e.g. "Describe the style" — see CreateSampleRequestPage.STEPS. */
  stepHeading(name: string): Locator {
    return this.page.getByRole('heading', { name, exact: true });
  }

  /** Every selectable day in the open date picker (past days are disabled). */
  enabledDates(): Locator {
    return this.page.getByRole('grid').getByRole('button', { disabled: false });
  }
}
