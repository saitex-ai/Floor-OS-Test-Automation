import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for the Sample Requests listing's status tabs and
 * table (/sample-development) — no actions or assertions here, see
 * src/pages/sample-development/sample-request-list-table.page.ts.
 *
 * Kept apart from sample-request-list.locators.ts (header, search, New
 * sample request) so the listing-table checks of the "Listing
 * (Post-Creation) & Detail Page" story don't touch the shared list file.
 *
 * Confirmed live on dev (2026-12-03):
 * - Status tabs "All <n>", "Active <n>", "Master hold <n>" plus a "+4 more"
 *   menu (In development / Shipped to customer / Customer approved /
 *   Customer rejected, each with its count). There are no summary tiles.
 * - 11 columns: SR ID, Style, Buyer, Season, Type, Payment, Wash, Buyer / MO,
 *   Buyer date, Status, Assignee. Each row is clickable; the SR ID is a link.
 */
export class SampleRequestListTableLocators {
  readonly statusTabList: Locator;
  readonly moreStatusesButton: Locator;
  readonly table: Locator;
  readonly columnHeaders: Locator;
  readonly bodyRows: Locator;
  readonly srIdLinks: Locator;

  constructor(private readonly page: Page) {
    this.statusTabList = page.getByRole('tablist');
    this.moreStatusesButton = page.getByRole('button', { name: /^\+\d+ more$/ });
    this.table = page.getByRole('main').getByRole('table');
    this.columnHeaders = this.table.getByRole('columnheader');
    this.bodyRows = this.table.getByRole('rowgroup').nth(1).getByRole('row');
    this.srIdLinks = this.bodyRows.getByRole('link', { name: /^Sample_\d{4}_\d+$/ });
  }

  /** A status tab, e.g. statusTab('Active') → "Active 112". */
  statusTab(label: string): Locator {
    return this.statusTabList.getByRole('tab', { name: new RegExp(`^${label} \\d+$`) });
  }

  /** A status inside the "+n more" menu, e.g. "Customer approved 0". */
  statusMenuItem(label: string): Locator {
    return this.page.getByRole('menuitem', { name: new RegExp(`^${label} \\d+$`) });
  }

  /** The table row of one SR. */
  row(sampleRequestId: string): Locator {
    return this.bodyRows.filter({
      has: this.page.getByRole('link', { name: sampleRequestId, exact: true }),
    });
  }

  rowCells(sampleRequestId: string): Locator {
    return this.row(sampleRequestId).getByRole('cell');
  }

  rowLink(sampleRequestId: string): Locator {
    return this.row(sampleRequestId).getByRole('link', { name: sampleRequestId, exact: true });
  }

  /** Old-design summary tiles, checked for absence. */
  legacyTile(label: string): Locator {
    return this.page.getByRole('main').getByText(label, { exact: true });
  }
}
