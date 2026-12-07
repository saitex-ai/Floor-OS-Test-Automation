import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for an internal approval's detail page
 * (/costing/approvals/{id}) and a quotation's page
 * (/costing/quotations/{id}). No actions or assertions here — see
 * src/pages/costing/approval-quotation.page.ts.
 *
 * Confirmed live on uat, 2026-12-07.
 */
export class ApprovalQuotationLocators {
  readonly main: Locator;
  readonly dialog: Locator;

  // Approval detail
  readonly approveButton: Locator;

  // Quotation
  /** "QT-2026-00046 | Quotation". */
  readonly quotationHeading: Locator;
  readonly sendQuoteButton: Locator;
  readonly sendDialog: Locator;
  /** The To field (pre-filled with the buyer's primary contact). */
  readonly sendTo: Locator;
  readonly confirmAndSendButton: Locator;

  constructor(private readonly page: Page) {
    this.main = page.getByRole('main').last();
    this.dialog = page.getByRole('dialog').or(page.getByRole('alertdialog')).first();

    this.approveButton = this.main.getByRole('button', { name: 'Approve', exact: true });

    this.quotationHeading = page.getByRole('heading', {
      level: 1,
      name: /^QT-\d{4}-\d+ \| Quotation$/,
    });
    this.sendQuoteButton = page.getByRole('button', { name: 'Send quote to buyer' });
    this.sendDialog = page.getByRole('dialog', { name: 'Send quotation to buyer' });
    // The first textbox, under "To (from Buyer Master)"; Subject and Message follow.
    this.sendTo = this.sendDialog.getByRole('textbox').first();
    this.confirmAndSendButton = this.sendDialog.getByRole('button', { name: 'Confirm & send' });
  }

  /** A Quotations list row, by its costing code (the list's first column). */
  quotationRow(costingCode: string): Locator {
    return this.page.getByRole('row').filter({ hasText: costingCode }).first();
  }
}
