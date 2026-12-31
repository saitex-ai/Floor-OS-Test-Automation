import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for a saved Sample Request's own page
 * (/sample-development/sample-requests/<Sample_YYYY_NNNN>), as the manual
 * wizard lands on it right after "Yes, submit". Confirmed live 2026-12-03.
 * Fields render as label/value <span> pairs inside the Request, Style
 * details and Options cards — no form controls, the page is read-only.
 */
export class SrCreatedDetailLocators {
  readonly root: Locator;
  readonly title: Locator;
  readonly status: Locator;
  readonly subtitle: Locator;
  readonly readOnlyBadge: Locator;
  readonly reassignButton: Locator;
  readonly createOrderButton: Locator;
  readonly stats: Locator;
  readonly downstreamItems: Locator;
  readonly editControls: Locator;

  constructor(private readonly page: Page) {
    this.root = page.getByTestId('sr-detail');
    this.title = page.getByTestId('detail-title');
    this.status = page.getByTestId('detail-status');
    this.subtitle = page.getByTestId('detail-subtitle');
    this.readOnlyBadge = this.root.getByText('Read-only once created', { exact: true });
    this.reassignButton = page.getByTestId('reassign-open');
    this.createOrderButton = page.getByTestId('detail-create-order');
    this.stats = page.getByTestId('detail-stats');
    this.downstreamItems = this.root
      .getByRole('heading', { name: 'Downstream status', level: 3 })
      .locator('xpath=ancestor::*[@data-slot="card"][1]')
      .getByRole('listitem');
    // Anything a user could type into or pick from.
    this.editControls = this.root.locator(
      'input:not([type="hidden"]), textarea, select, [role="combobox"], [role="spinbutton"], [contenteditable="true"]',
    );
  }

  /** A card's section heading, e.g. "Request", "Style details", "Options", "Downstream status". */
  section(name: string): Locator {
    return this.root.getByRole('heading', { name, level: 3, exact: true });
  }

  /** The value <span> next to a field label, e.g. field("Raised via") → "Manual entry". */
  field(label: string): Locator {
    return this.root.locator(
      `xpath=.//span[normalize-space(.)=${JSON.stringify(label)}]/following-sibling::span[1]`,
    );
  }

  /** A headline stat ("Styles", "Buyer qty", "MO qty", "Buyer date", "Internal date") — its value. */
  stat(label: string): Locator {
    return this.stats.locator(
      `xpath=.//span[normalize-space(.)=${JSON.stringify(label)}]/ancestor::div[1]/p[1]`,
    );
  }

  /** Any button on the page with this name (to prove edit/save actions are absent). */
  button(name: string | RegExp): Locator {
    return this.root.getByRole('button', { name });
  }

  /** A style on the "Styles in this SR" switcher, by style code (name: "<code> <type> · <qty> pcs · <payment>"). */
  styleSwitch(code: string): Locator {
    return this.root.getByRole('button', {
      name: new RegExp(`^${code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} `),
    });
  }
}
