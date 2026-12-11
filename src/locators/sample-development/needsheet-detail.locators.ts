import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for a needsheet's detail page
 * (/sample-development/needsheets/<code>). No actions or assertions here —
 * see src/pages/sample-development/needsheet-detail.page.ts.
 *
 * Confirmed live on dev 2026-12-08 (merchandiser, audit1, bommerch1,
 * devmanager3d, alice):
 * - Header: code heading, History button, a status badge (plain span) and,
 *   depending on role and status, Refresh stock / Save / Export / Reopen /
 *   Withdraw, or a blocked action's reason in its place ("Refresh stock: no
 *   stock source yet", "Raise supplier PO: Purchase Orders module
 *   unavailable").
 * - View-only roles get an alert starting "View only." Audit on an Approved
 *   needsheet: "View only. The audit team acts once the merchandiser submits
 *   it for audit."; BOM merchandiser / Development manager: "View only. You
 *   can open and export this needsheet; only the merchandiser edits it, and
 *   the audit team approves or rejects it."
 * - Audit while Awaiting audit: an approval card "L1 · Audit team" /
 *   "Reviewing" with Reject, Approve and add levels, Approve. The card has
 *   its own History button, so the header one is the first.
 * - Item cells are textboxes named "<Field> of <SKU>" (Overridden qty,
 *   Override reason, Remark); read-only ones carry the readonly attribute.
 * - History opens a dialog "<code> · newest first" with only a Close button.
 */
export class NeedsheetDetailLocators {
  readonly historyButton: Locator;
  readonly exportButton: Locator;
  readonly viewOnlyNote: Locator;
  readonly waitingForAuditNote: Locator;
  readonly itemSearch: Locator;
  readonly itemCount: Locator;
  readonly overriddenQtyInputs: Locator;
  readonly overrideReasonInputs: Locator;
  readonly remarkInputs: Locator;
  readonly itemEditInputs: Locator;
  readonly historyDialog: Locator;
  readonly historyEntriesTitle: Locator;
  readonly historyEntryDates: Locator;
  readonly approvalLevel: Locator;
  readonly approvalReviewing: Locator;

  constructor(private readonly page: Page) {
    this.historyButton = page.getByRole('button', { name: 'History', exact: true }).first();
    this.exportButton = page.getByRole('button', { name: 'Export', exact: true }).first();
    this.viewOnlyNote = page.getByText(/^View only\./).first();
    this.waitingForAuditNote = page.getByText('Waiting for the audit team.', { exact: true });
    this.itemSearch = page.getByRole('textbox', { name: 'Search items' });
    // "4 items" beside the item Filters button, shown once the items have loaded.
    this.itemCount = page.getByText(/^\d+ items?$/).first();
    this.overriddenQtyInputs = page.getByRole('textbox', { name: /^Overridden qty of / });
    this.overrideReasonInputs = page.getByRole('textbox', { name: /^Override reason of / });
    this.remarkInputs = page.getByRole('textbox', { name: /^Remark of / });
    this.itemEditInputs = page.getByRole('textbox', {
      name: /^(Overridden qty|Override reason|Remark|Supplier[\w ]*) of /,
    });
    this.historyDialog = page.getByRole('dialog').filter({ hasText: 'newest first' });
    this.historyEntriesTitle = this.historyDialog.getByText(/· newest first$/);
    // Each entry ends "<who> · Dec 4, 2026, 4:59 PM"; entries load after the dialog opens.
    this.historyEntryDates = this.historyDialog.getByText(/\d{4}, \d{1,2}:\d{2} [AP]M$/);
    this.approvalLevel = page.getByText('L1 · Audit team', { exact: true });
    this.approvalReviewing = page.getByText('Reviewing', { exact: true });
  }

  heading(code: string): Locator {
    return this.page.getByRole('heading', { name: code, exact: true });
  }

  button(name: string): Locator {
    return this.page.getByRole('button', { name, exact: true });
  }

  text(value: string | RegExp): Locator {
    return typeof value === 'string'
      ? this.page.getByText(value, { exact: true })
      : this.page.getByText(value);
  }
}
