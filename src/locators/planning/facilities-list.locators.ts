import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for Planning > Master Data > Facility & areas list
 * (/planning/master-data/facilities). The grid, search, filters and column
 * chooser are the shared ones in master-data-list.locators.ts.
 */
export class FacilitiesListLocators {
  readonly heading: Locator;
  readonly subtitle: Locator;
  readonly newFacilityButton: Locator;
  readonly noMatchTitle: Locator;
  readonly noMatchHint: Locator;
  readonly bulkRetireButton: Locator;
  readonly bulkActivateButton: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Facility & areas', level: 1 });
    this.subtitle = page.getByText(/^Every facility - a building an order can be booked against/);
    this.newFacilityButton = page.getByRole('button', { name: 'New facility' });
    this.noMatchTitle = page.getByText('No facilities match your filters');
    this.noMatchHint = page.getByText(/^Try a different search/);
    this.bulkRetireButton = page.getByRole('button', { name: /^Retire/ });
    this.bulkActivateButton = page.getByRole('button', { name: /^Activate/ });
  }

  /** Any delete-like control on the page: there must be none. */
  deleteControls(): Locator {
    // "Remove link" (a row in Links to other systems) is not a record delete.
    return this.page.getByRole('button', { name: /^(?!Remove link$).*(delete|remove)/i });
  }

  /** A row's selection checkbox ("Select row <uuid>"). */
  rowCheckbox(row: Locator): Locator {
    return row.getByRole('checkbox');
  }
}
