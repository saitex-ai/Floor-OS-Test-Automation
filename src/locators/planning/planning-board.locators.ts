import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for the Planning board (/planning/planner, nav
 * Planner > Planning board). No actions or assertions here, see
 * src/pages/planning/planning-board.page.ts for those.
 */
export class PlanningBoardLocators {
  readonly heading: Locator;
  readonly department: Locator;
  readonly boardTab: Locator;
  readonly ordersToPlace: Locator;
  readonly loading: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Planning board', level: 1 });
    this.department = page.getByRole('combobox', { name: 'Department' });
    this.boardTab = page.getByRole('tablist', { name: 'Board view' }).getByRole('tab', {
      name: 'Board',
      exact: true,
    });
    this.ordersToPlace = page.getByRole('heading', { name: 'Orders to place', level: 2 });
    this.loading = page.getByText('Loading the board');
  }

  /** An option of the open Department picker. */
  options(): Locator {
    return this.page.getByRole('option');
  }
}
