import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for the Master Data "escape hatch" as reached from a
 * Sample Request: the Buyer picker on "Create sample request"
 * (/sample-development/sample-requests/new) and the Customer Master screens
 * it hands off to (/master-data/system-management/customers — the "New
 * Customer" form, the list, and its "Masters needing review" band). No
 * actions or assertions here, see
 * src/pages/sample-development/customer-escape-hatch.page.ts.
 * Confirmed live on dev (2026-12-03).
 */
export class CustomerEscapeHatchLocators {
  // ── Create sample request: Buyer picker ──
  readonly srHeading: Locator;
  readonly buyerGroup: Locator;
  readonly buyerTrigger: Locator;
  readonly buyerSearch: Locator;
  readonly pickerDialog: Locator;
  readonly noBuyersMatch: Locator;
  /** The escape hatch itself — the story calls it "Not in the list? Create the master value". */
  readonly addNewValueButton: Locator;

  // ── Customer Master: New Customer form ──
  readonly newCustomerHeading: Locator;
  readonly prefixId: Locator;
  readonly customerName: Locator;
  readonly country: Locator;
  readonly currency: Locator;
  readonly activeToggle: Locator;
  readonly submitForApprovalButton: Locator;
  readonly createButton: Locator;
  readonly saveButton: Locator;
  readonly requiredErrors: Locator;

  // ── Customer Master: list ──
  readonly listHeading: Locator;
  readonly listSearchButton: Locator;
  readonly listSearchInput: Locator;
  readonly reviewBand: Locator;
  readonly reviewQueueSearch: Locator;

  constructor(private readonly page: Page) {
    this.srHeading = page.getByRole('heading', { name: 'Create sample request', level: 1 });
    this.buyerGroup = page.getByRole('group', { name: 'Buyer', exact: true });
    // A button ("Search buyers..." or the picked buyer) that turns into a
    // combobox while the picker is open.
    this.buyerTrigger = this.buyerGroup.getByRole('button');
    this.buyerSearch = this.buyerGroup.getByRole('combobox');
    this.pickerDialog = page.getByRole('dialog');
    this.noBuyersMatch = this.pickerDialog.getByText('No buyers match.');
    this.addNewValueButton = this.pickerDialog.getByRole('button', { name: 'Add new value' });

    this.newCustomerHeading = page.getByRole('heading', { name: 'New Customer', level: 1 });
    this.prefixId = page.getByRole('textbox', { name: 'Prefix ID *' });
    this.customerName = page.getByRole('textbox', { name: 'Customer Name *' });
    this.country = page.getByRole('combobox', { name: 'Country *' });
    this.currency = page.getByRole('combobox', { name: 'Currency *' });
    this.activeToggle = page.getByRole('checkbox', { name: 'Active', exact: true });
    this.submitForApprovalButton = page.getByRole('button', { name: 'Submit for approval' });
    this.createButton = page.getByRole('button', { name: 'Create', exact: true });
    this.saveButton = page.getByRole('button', { name: 'Save', exact: true });
    this.requiredErrors = page.getByRole('main').getByText('Required', { exact: true });

    this.listHeading = page.getByRole('heading', { name: 'Customer Master', level: 1 });
    this.listSearchButton = page.getByRole('button', { name: 'Search', exact: true });
    this.listSearchInput = page.getByRole('textbox', { name: 'Search', exact: true });
    this.reviewBand = page.getByRole('region', { name: 'Masters needing review' });
    this.reviewQueueSearch = this.reviewBand.getByRole('searchbox', {
      name: 'Search the review queue',
    });
  }

  /** A suggestion in the open Buyer picker, e.g. "<name> CTC0004170 Draft". */
  buyerOption(name: string | RegExp): Locator {
    return this.pickerDialog.getByRole('option', { name });
  }

  /** An option in whichever select popover is open (Country, Currency). */
  selectOption(): Locator {
    return this.page.getByRole('option');
  }

  /** A Customer Master list row carrying `text` (customer name or code). */
  customerRow(text: string): Locator {
    return this.page.getByRole('row').filter({ hasText: text });
  }

  /** A status filter tab on the Customer Master list, e.g. "Draft 129". */
  statusTab(status: 'Draft' | 'Approved' | 'Inactive' | 'Rejected'): Locator {
    return this.page.getByRole('tab', { name: new RegExp(`^${status} \\d+$`) });
  }

  /** A "Masters needing review" queue item carrying `text`. */
  reviewItem(text: string): Locator {
    return this.reviewBand.getByRole('listitem').filter({ hasText: text });
  }
}
