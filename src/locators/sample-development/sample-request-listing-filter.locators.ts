import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for the search / status-tab / Filter-builder part of
 * the Sample Requests list (/sample-development) — story "Sample Request
 * Listing — Search / Filter & Insight Tiles". No actions or assertions here,
 * see src/pages/sample-development/sample-request-listing-filter.page.ts.
 *
 * Confirmed against dev (2026-12-03). On that build the story's four insight
 * tiles are not rendered; the list has a status tablist instead ("All 132",
 * "Active 112", "Master hold 20", "+4 more" menu for the other statuses),
 * and applied filters show only as a "Filters (n applied)" badge.
 */
export class SampleRequestListingFilterLocators {
  readonly heading: Locator;
  readonly statusTabs: Locator;
  readonly moreStatusesButton: Locator;
  readonly searchInput: Locator;
  readonly filtersButton: Locator;
  /** "20 of 132 requests" above the table — only rendered while something narrows the list. */
  readonly resultSummary: Locator;
  /** "Showing 1 to 25 of 132" in the pager. */
  readonly pagerSummary: Locator;
  readonly rowsPerPage: Locator;
  readonly table: Locator;
  readonly headerCells: Locator;
  readonly bodyRows: Locator;
  readonly rowIdLinks: Locator;
  readonly emptyTitle: Locator;
  readonly emptyHint: Locator;

  // Filter builder (a right-hand drawer)
  readonly filterDialog: Locator;
  readonly fieldCombos: Locator;
  readonly operatorCombos: Locator;
  readonly valueControls: Locator;
  readonly removeConditionButtons: Locator;
  readonly addConditionButton: Locator;
  readonly clearAllButton: Locator;
  readonly applyButton: Locator;
  readonly closeButton: Locator;
  /** The open dropdown's options (Field / Operator / Value pickers render in a popover). */
  readonly options: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Sample Requests', level: 1 });
    this.statusTabs = page.getByRole('tablist').getByRole('tab');
    this.moreStatusesButton = page.getByRole('button', { name: /^\+\d+ more$/ });
    this.searchInput = page.getByRole('textbox', { name: 'Search' });
    this.filtersButton = page.getByRole('button', { name: /^Filters/ });
    this.resultSummary = page.getByText(/^\d+ of \d+ requests$/);
    this.pagerSummary = page.getByText(/^Showing \d+ to \d+ of \d+$/);
    this.rowsPerPage = page.getByRole('combobox', { name: 'Rows per page' });
    this.table = page.getByRole('table');
    this.headerCells = this.table.getByRole('columnheader');
    this.bodyRows = this.table.getByRole('rowgroup').nth(1).getByRole('row');
    this.rowIdLinks = this.bodyRows.getByRole('link', { name: /^Sample_\d{4}_\d+$/ });
    this.emptyTitle = page.getByText('No sample requests match', { exact: true });
    this.emptyHint = page.getByText('Clear the search or the filters to see every request.', {
      exact: true,
    });

    this.filterDialog = page.getByRole('dialog', { name: /^Filter sample requests/ });
    this.fieldCombos = this.filterDialog.getByRole('combobox', { name: 'Field' });
    this.operatorCombos = this.filterDialog.getByRole('combobox', { name: 'Operator' });
    // A combobox (list values), spinbutton (numbers) or textbox (dates), by type.
    this.valueControls = this.filterDialog.getByLabel('Value', { exact: true });
    this.removeConditionButtons = this.filterDialog.getByRole('button', {
      name: 'Remove condition',
    });
    this.addConditionButton = this.filterDialog.getByRole('button', { name: 'Add condition' });
    this.clearAllButton = this.filterDialog.getByRole('button', { name: 'Clear all' });
    this.applyButton = this.filterDialog.getByRole('button', { name: 'Apply' });
    this.closeButton = this.filterDialog.getByRole('button', { name: 'Close' });
    this.options = page.getByRole('option');
  }

  /** A status tab by its label, e.g. "Master hold" (its name also carries the count). */
  statusTab(label: string): Locator {
    return this.page.getByRole('tab', { name: new RegExp(`^${label} \\d+$`) });
  }

  /** A status in the "+n more" menu, e.g. "In development". */
  moreStatusItem(label: string): Locator {
    return this.page.getByRole('menuitem', { name: new RegExp(`^${label} \\d+$`) });
  }

  option(name: string): Locator {
    return this.page.getByRole('option', { name, exact: true });
  }

  /**
   * The story's removable chip above the table for an applied condition,
   * i.e. its remove control naming the field (e.g. "Remove Buyer …"). Not
   * rendered on dev 2026-12-03 — there is only the "Filters (n applied)" badge.
   */
  filterChipRemove(field: string): Locator {
    return this.page.getByRole('button', { name: new RegExp(`(remove|clear|×).*${field}`, 'i') });
  }
}
