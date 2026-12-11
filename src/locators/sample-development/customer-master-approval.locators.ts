import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for Master Data Approval on the Customer Master
 * (/master-data/system-management/customers) — the screen a Sample
 * Request's "Add new value" escape hatch opens, and where the Controlled
 * Approval flow (Draft → Master Approval → Approved / Rejected) lives. No
 * actions or assertions here, see
 * src/pages/sample-development/customer-master-approval.page.ts.
 *
 * Confirmed against dev 2026-12-03 as alice (approver: the "Masters
 * needing review" band) and as the merchandiser (requester: "Submit for
 * approval", the "Rejected — needs revision" band).
 */
export class CustomerMasterApprovalLocators {
  // ── List ──────────────────────────────────────────────────────────
  readonly heading: Locator;
  readonly newCustomerButton: Locator;
  readonly statusTabs: Locator;
  /** The list's own search is collapsed behind an icon button until clicked. */
  readonly searchToggle: Locator;
  readonly searchInput: Locator;

  // ── Review bands (above the table) ────────────────────────────────
  readonly reviewBand: Locator;
  readonly reviewBandHeading: Locator;
  readonly reviewBandSearch: Locator;
  readonly reviewBandOldestFirst: Locator;
  readonly reviewBandNewestFirst: Locator;
  readonly rejectedBand: Locator;
  readonly rejectedBandHeading: Locator;

  // ── New / edit customer form (a full page at ?create=true / ?edit=<code>) ──
  readonly newCustomerHeading: Locator;
  readonly prefixId: Locator;
  readonly customerName: Locator;
  readonly addressLine1: Locator;
  readonly country: Locator;
  readonly currency: Locator;
  readonly activeCheckbox: Locator;
  readonly submitForApprovalButton: Locator;
  readonly createButton: Locator;
  readonly cancelButton: Locator;
  readonly saveChangesButton: Locator;
  readonly approveAndMakeActiveButton: Locator;
  readonly rejectButton: Locator;
  readonly resubmitButton: Locator;
  readonly rejectionBanner: Locator;
  readonly rejectionBannerHeading: Locator;
  /** "Revision N — goes back to Master Approval", above the footer of a Rejected record. */
  readonly revisionFooter: Locator;

  // ── Reject dialog ─────────────────────────────────────────────────
  readonly rejectDialog: Locator;
  readonly rejectReason: Locator;
  readonly rejectNote: Locator;
  readonly rejectDialogAlert: Locator;
  readonly sendRejectionButton: Locator;

  // ── Shell: toasts and the notification bell ───────────────────────
  readonly toastRegion: Locator;
  readonly bellButton: Locator;
  readonly notificationsPanel: Locator;

  constructor(private readonly page: Page) {
    const main = page.getByRole('main');

    this.heading = page.getByRole('heading', { name: 'Customer Master', level: 1 });
    this.newCustomerButton = page.getByRole('button', { name: 'New Customer' });
    this.statusTabs = main.getByRole('tablist').first().getByRole('tab');
    // exact: the shell's own "Search ⌘K" button also matches a plain "Search".
    this.searchToggle = main.getByRole('button', { name: 'Search', exact: true });
    this.searchInput = main.getByRole('textbox', { name: 'Search', exact: true });

    this.reviewBand = page.getByRole('region', { name: 'Masters needing review' });
    this.reviewBandHeading = this.reviewBand.getByRole('heading', { level: 3 });
    this.reviewBandSearch = this.reviewBand.getByRole('searchbox', {
      name: 'Search the review queue',
    });
    this.reviewBandOldestFirst = this.reviewBand.getByRole('button', { name: 'Oldest first' });
    this.reviewBandNewestFirst = this.reviewBand.getByRole('button', { name: 'Newest first' });
    this.rejectedBand = page.getByRole('region', { name: 'Rejected — needs revision' });
    this.rejectedBandHeading = this.rejectedBand.getByRole('heading', { level: 3 });

    this.newCustomerHeading = page.getByRole('heading', { name: 'New Customer', level: 1 });
    this.prefixId = page.getByRole('textbox', { name: 'Prefix ID *' });
    this.customerName = page.getByRole('textbox', { name: 'Customer Name *' });
    this.addressLine1 = page.getByRole('textbox', { name: 'Address Line 1' });
    this.country = page.getByRole('combobox', { name: 'Country *' });
    this.currency = page.getByRole('combobox', { name: 'Currency *' });
    this.activeCheckbox = main.getByRole('checkbox', { name: 'Active', exact: true });
    this.submitForApprovalButton = page.getByRole('button', { name: 'Submit for approval' });
    this.createButton = page.getByRole('button', { name: 'Create', exact: true });
    this.cancelButton = main.getByRole('button', { name: 'Cancel', exact: true });
    this.saveChangesButton = page.getByRole('button', { name: 'Save changes' });
    this.approveAndMakeActiveButton = page.getByRole('button', { name: 'Approve & make active' });
    this.rejectButton = main.getByRole('button', { name: 'Reject', exact: true });
    this.resubmitButton = page.getByRole('button', { name: 'Resubmit for approval' });
    this.rejectionBanner = main.getByRole('alert').filter({
      has: page.getByRole('heading', { name: /^Rejected — needs revision/ }),
    });
    this.rejectionBannerHeading = this.rejectionBanner.getByRole('heading');
    this.revisionFooter = main.getByText(/^Revision \d+ — goes back to Master Approval$/);

    this.rejectDialog = page.getByRole('dialog', { name: /^Reject / });
    this.rejectReason = this.rejectDialog.getByRole('combobox', { name: 'Reason *' });
    this.rejectNote = this.rejectDialog.getByRole('textbox', { name: 'Note to the requester *' });
    this.rejectDialogAlert = this.rejectDialog.getByRole('alert');
    this.sendRejectionButton = this.rejectDialog.getByRole('button', { name: 'Send rejection' });

    this.toastRegion = page.getByRole('region', { name: /^Notifications alt/ });
    // The bell's name carries the unread count ("Notifications, 2303 unread").
    this.bellButton = page.getByRole('button', { name: /^Notifications(,|$)/ });
    this.notificationsPanel = page.getByRole('dialog', { name: 'Notifications' });
  }

  /** A tab of the status strip, e.g. statusTab('Draft') for "Draft 127". */
  statusTab(status: string): Locator {
    return this.page.getByRole('tab', { name: new RegExp(`^${status} \\d+$`) });
  }

  /** The list row for a customer code (row names start "Select row <code> …"). */
  row(code: string): Locator {
    return this.page.getByRole('row', { name: new RegExp(`^Select row ${code}\\b`) });
  }

  /** The approver's queued row-card for a customer code. */
  reviewBandItem(code: string): Locator {
    return this.reviewBand.getByRole('listitem').filter({ hasText: code });
  }

  /** The requester's "Rejected — needs revision" row-card for a customer code. */
  rejectedBandItem(code: string): Locator {
    return this.rejectedBand.getByRole('listitem').filter({ hasText: code });
  }

  /** An option of whichever Radix select is open (Country, Currency, Reason). */
  option(name?: string | RegExp): Locator {
    return name ? this.page.getByRole('option', { name }) : this.page.getByRole('option');
  }

  /** A notification in the open bell panel mentioning `text` (e.g. a customer code). */
  notification(text: string | RegExp): Locator {
    return this.notificationsPanel.getByRole('link', { name: text });
  }

  /** A toast message. */
  toast(text: string | RegExp): Locator {
    return this.toastRegion.getByText(text);
  }
}
