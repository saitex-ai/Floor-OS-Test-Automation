import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for the New TAC wizard (/planning/time-and-action/new):
 * Intake, then Lead time & TAC. No actions or assertions here, see
 * src/pages/planning/tac-new.page.ts for those.
 */
export class TacNewLocators {
  readonly intakeHeading: Locator;
  readonly order: Locator;
  readonly lineItem: Locator;
  readonly continueButton: Locator;
  readonly cancelButton: Locator;
  readonly leadTimeHeading: Locator;
  readonly proposedCycles: Locator;

  constructor(private readonly page: Page) {
    this.intakeHeading = page.getByRole('heading', {
      name: 'Where the order comes from',
      level: 1,
    });
    this.order = page.getByRole('combobox', { name: 'Order', exact: true });
    this.lineItem = page.getByRole('combobox', { name: 'Line item', exact: true });
    this.continueButton = page.getByRole('button', { name: 'Continue', exact: true });
    this.cancelButton = page.getByRole('button', { name: 'Cancel', exact: true });
    this.leadTimeHeading = page.getByRole('heading', { name: 'Lead time & TAC', level: 1 });
    this.proposedCycles = page.getByRole('heading', { name: 'Proposed cycles', level: 2 });
  }

  /** Options of the open picker that can be picked. */
  enabledOptions(): Locator {
    return this.page.locator('[role=option]:not([aria-disabled=true])');
  }
}
