import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for a costing request's cost sheet
 * (/costing/costing-requests/{CST code}) and the Costing list's "Send for
 * approval" dialog. No actions or assertions here — see
 * src/pages/costing/cost-sheet.page.ts.
 *
 * Confirmed live on uat, 2026-12-07.
 */
export class CostSheetLocators {
  readonly main: Locator;
  readonly tabPanel: Locator;
  /** The cost sheet header's status badge sits next to its <h1>; read with the header text. */
  readonly header: Locator;
  readonly confirmCostSheetButton: Locator;
  readonly confirmCostSheetDialog: Locator;
  readonly generateQuotationButton: Locator;
  /** The linked Fabric Yield / Fabric Cost Request's "Open" button on its tab. */
  readonly openLinkedRequestButton: Locator;

  // Costing list › Send for approval
  readonly sendForApprovalBarButton: Locator;
  readonly sendForApprovalDialog: Locator;
  readonly firstLevelReviewers: Locator;
  readonly sendForApprovalHeading: Locator;
  readonly sendForApprovalSubmit: Locator;

  constructor(private readonly page: Page) {
    this.main = page.getByRole('main').last();
    this.tabPanel = page.getByRole('tabpanel');
    this.header = page.getByRole('heading', { level: 1, name: /\| Cost Sheet$/ }).locator('..');
    this.confirmCostSheetButton = page.getByRole('button', { name: 'Confirm cost sheet' });
    this.confirmCostSheetDialog = page.getByRole('dialog', { name: 'Confirm cost sheet' });
    this.generateQuotationButton = page.getByRole('button', { name: 'Generate Quotation' });
    this.openLinkedRequestButton = this.tabPanel
      .getByRole('button', { name: /^Open/ })
      .or(this.tabPanel.getByRole('link', { name: /^Open/ }))
      .first();

    this.sendForApprovalBarButton = page.getByRole('button', {
      name: /^Send for approval \(\d+\)$/,
    });
    this.sendForApprovalDialog = page.getByRole('dialog', { name: 'Send for approval' });
    this.firstLevelReviewers = this.sendForApprovalDialog.getByRole('button', { name: /^L1\b/ });
    this.sendForApprovalHeading = this.sendForApprovalDialog.getByRole('heading', {
      name: 'Send for approval',
    });
    this.sendForApprovalSubmit = this.sendForApprovalDialog.getByRole('button', {
      name: 'Send for approval',
      exact: true,
    });
  }

  heading(code: string): Locator {
    return this.page.getByRole('heading', { level: 1, name: `${code} | Cost Sheet` });
  }

  tab(name: string): Locator {
    return this.page.getByRole('tab', { name, exact: true });
  }

  /** A row of the Costing list, by its costing code. */
  listRow(code: string): Locator {
    return this.page.getByRole('row').filter({ hasText: code });
  }

  /**
   * A reviewer in the Send for approval level picker. Each is a plain
   * button named "<name> <email>" (no option/checkbox role).
   */
  reviewer(email: string): Locator {
    return this.sendForApprovalDialog.getByRole('button', {
      name: new RegExp(email.replace(/[.@]/g, '\\$&')),
    });
  }
}
