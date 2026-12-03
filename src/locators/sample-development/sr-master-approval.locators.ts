import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for the Sample Request side of Master Data
 * Approval: the Buyer picker's escape hatch on "Create sample request",
 * the "Master hold" tab of the Sample Requests list, and the hold alert on
 * a held request's detail page. No actions or assertions here, see
 * src/pages/sample-development/sr-master-approval.page.ts.
 *
 * Confirmed against dev 2026-12-03. Kept apart from
 * create-sample-request.locators.ts on purpose: the Buyer field is no
 * longer a named combobox on dev (it is a "Buyer" group holding a "Search
 * buyers..." button, which turns into an unnamed combobox once opened),
 * and that wizard's page object is being reworked separately.
 */
export class SrMasterApprovalLocators {
  // ── Create sample request: the Buyer picker ───────────────────────
  readonly createHeading: Locator;
  readonly buyerGroup: Locator;
  readonly buyerPickerButton: Locator;
  readonly buyerPickerInput: Locator;
  readonly buyerPicker: Locator;
  readonly buyerOptions: Locator;
  readonly buyerNoMatch: Locator;
  /** "3545 buyers" (no search) or "100 of 3545" (first page shown). */
  readonly buyerCount: Locator;
  readonly addNewValueButton: Locator;
  readonly browseAllInTableButton: Locator;

  // ── Sample Requests list ──────────────────────────────────────────
  readonly listHeading: Locator;
  readonly masterHoldTab: Locator;
  readonly heldRows: Locator;

  // ── Sample Request detail ─────────────────────────────────────────
  readonly holdAlert: Locator;
  readonly holdAlertHeading: Locator;
  readonly holdAlertItems: Locator;
  readonly createOrderButton: Locator;

  constructor(private readonly page: Page) {
    this.createHeading = page.getByRole('heading', { name: 'Create sample request', level: 1 });
    this.buyerGroup = page.getByRole('group', { name: 'Buyer', exact: true });
    this.buyerPickerButton = this.buyerGroup.getByRole('button', { name: 'Search buyers...' });
    this.buyerPickerInput = this.buyerGroup.getByRole('combobox');
    this.buyerPicker = page.getByRole('dialog').filter({
      has: page.getByRole('listbox', { name: 'Suggestions' }),
    });
    this.buyerOptions = this.buyerPicker.getByRole('option');
    this.buyerNoMatch = this.buyerPicker.getByText('No buyers match.');
    this.buyerCount = this.buyerPicker.getByText(/^(\d+ buyers|\d+ of \d+)$/);
    this.addNewValueButton = this.buyerPicker.getByRole('button', { name: 'Add new value' });
    this.browseAllInTableButton = this.buyerPicker.getByRole('button', {
      name: 'Browse all in table',
    });

    this.listHeading = page.getByRole('heading', { name: 'Sample Requests', level: 1 });
    this.masterHoldTab = page.getByRole('tab', { name: /^Master hold \d+$/ });
    this.heldRows = page.getByRole('row').filter({ hasText: 'Master hold' });

    this.holdAlert = page
      .getByRole('main')
      .getByRole('alert')
      .filter({
        has: page.getByRole('heading', { name: /^Held in Draft/ }),
      });
    this.holdAlertHeading = this.holdAlert.getByRole('heading');
    this.holdAlertItems = this.holdAlert.getByRole('listitem');
    this.createOrderButton = page.getByRole('button', { name: 'Create order' });
  }

  /** A Buyer picker option by its accessible name ("<name> <code> <status>"). */
  buyerOption(name: string | RegExp): Locator {
    return this.buyerOptions.filter({ hasText: name });
  }

  /** The SR ID link inside a list row. */
  rowLink(row: Locator): Locator {
    return row.getByRole('link', { name: /^Sample_\d{4}_\d+$/ });
  }

  /** The status badge under a Sample Request's heading, e.g. "Master hold". */
  detailStatus(status: string): Locator {
    return this.page.getByRole('main').getByText(status, { exact: true }).first();
  }
}
