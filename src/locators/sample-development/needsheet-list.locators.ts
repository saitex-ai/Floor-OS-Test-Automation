import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for the Needsheet list (/sample-development/needsheets).
 * No actions or assertions here — see
 * src/pages/sample-development/needsheet-list.page.ts.
 *
 * Confirmed live on dev 2026-12-04:
 * - Header "Needsheet" with the sub-line below and a "Create needsheet"
 *   button. Toolbar: Search textbox, "Filters" button (renamed
 *   "Filters (n applied)" once filters are set), Configure columns,
 *   Best-fit columns, Export. No status pills.
 * - The Filter panel is a dialog "Filter needsheets" with seven dropdown
 *   buttons (Customer, Season, Sample type, Status, Created by, Has items
 *   short, Has a PO raised) plus the "Needed-by from" / "Needed-by to"
 *   date inputs, and Clear / Apply / Close. Picking a value opens a
 *   listbox of `option`s; the panel stays open after Apply.
 * - Every column header is a sort button named after the column.
 */
export class NeedsheetListLocators {
  readonly heading: Locator;
  readonly subLine: Locator;
  readonly createButton: Locator;
  readonly searchInput: Locator;
  readonly filtersButton: Locator;
  readonly exportButton: Locator;
  readonly table: Locator;
  readonly bodyRows: Locator;
  readonly columnHeaders: Locator;
  readonly emptySearchState: Locator;
  readonly emptyModuleState: Locator;
  readonly loadError: Locator;
  readonly retryButton: Locator;
  readonly pagerSummary: Locator;
  readonly pageSize: Locator;
  readonly statusPills: Locator;
  readonly clearAllButton: Locator;

  readonly filterDialog: Locator;
  readonly filterTitle: Locator;
  readonly filterApply: Locator;
  readonly filterClear: Locator;
  readonly filterClose: Locator;
  readonly neededByFrom: Locator;
  readonly neededByTo: Locator;
  readonly rangeError: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Needsheet', level: 1 });
    this.subLine = page.getByText(
      'BOM consumption x order quantity per size, across one or more sale orders: checked against stock, short items sent to purchasing.',
    );
    this.createButton = page.getByRole('button', { name: 'Create needsheet' });
    this.searchInput = page.getByRole('textbox', { name: 'Search' });
    this.filtersButton = page.getByRole('button', { name: /^Filters/ });
    this.exportButton = page.getByRole('button', { name: 'Export', exact: true });
    this.table = page.getByRole('table');
    this.bodyRows = page.locator('tbody tr');
    this.columnHeaders = page.getByRole('columnheader');
    // The message is two paragraphs inside a status region.
    this.emptySearchState = page
      .getByRole('status')
      .filter({ hasText: 'No needsheets match.' })
      .filter({ hasText: 'Try a different search or clear the filters.' });
    this.emptyModuleState = page.getByText('No needsheets yet.');
    this.loadError = page.getByText(/Could not load needsheets/);
    this.retryButton = page.getByRole('button', { name: 'Try again' });
    this.pagerSummary = page.getByText(/^Showing \d+ to \d+ of \d+$/);
    this.pageSize = page.getByRole('combobox', { name: 'Rows per page' });
    // The story forbids status pills (All / Draft / … tabs) above the table.
    this.statusPills = page.getByRole('tablist');
    this.clearAllButton = page.getByRole('button', { name: 'Clear all' });

    this.filterDialog = page.getByRole('dialog');
    this.filterTitle = this.filterDialog.getByText('Filter needsheets');
    this.filterApply = this.filterDialog.getByRole('button', { name: 'Apply' });
    this.filterClear = this.filterDialog.getByRole('button', { name: 'Clear', exact: true });
    this.filterClose = this.filterDialog.getByRole('button', { name: 'Close' });
    this.neededByFrom = page.getByRole('textbox', { name: 'Needed-by from' });
    this.neededByTo = page.getByRole('textbox', { name: 'Needed-by to' });
    this.rangeError = page.getByText('The end date must be on or after the start date.');
  }

  row(needsheetCode: string): Locator {
    return this.bodyRows.filter({
      has: this.page.getByRole('cell', { name: needsheetCode, exact: true }),
    });
  }

  sortButton(column: string): Locator {
    return this.page.getByRole('button', { name: column, exact: true });
  }

  filterField(label: string): Locator {
    return this.filterDialog.getByRole('button', { name: label, exact: true });
  }

  option(name: string | RegExp): Locator {
    return this.page.getByRole('option', { name, exact: typeof name === 'string' });
  }

  /** The "n order(s)" toggle in a row's Sale orders covered cell. */
  saleOrdersToggle(needsheetCode: string): Locator {
    return this.row(needsheetCode).getByRole('button', { name: /\d+ orders?/ });
  }
}
