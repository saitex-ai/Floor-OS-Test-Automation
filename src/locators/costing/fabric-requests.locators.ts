import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for a Fabric Yield Request (the CAD team's "Fab CAD"
 * step, /costing/fabric-yield-requests/{FYR no}) and a Fabric Cost Request
 * (/costing/fabric-cost-requests/{FCR no}). Both are raised automatically
 * with the costing request, one article per fabric-type BOM line. No
 * actions or assertions here — see src/pages/costing/fabric-requests.page.ts.
 *
 * Confirmed live on uat, 2026-12-07.
 */
export class FabricRequestLocators {
  readonly main: Locator;
  /** A request's <h1>: its number plus status ("FYR-2026-00966 New"). */
  readonly heading: Locator;
  /** The assignee menu's people are plain buttons/items named after them. */
  readonly assigneeMenu: Locator;
  readonly saveAsDraftButton: Locator;
  readonly confirmDialog: Locator;

  // Fabric Yield Request
  readonly assignToCadTeamButton: Locator;
  readonly articlesTable: Locator;
  readonly uploadCadFileButton: Locator;
  readonly submitNetYyButton: Locator;
  /** A Fabric type picker's popup: an unnamed dialog with a "Suggestions" listbox. */
  readonly fabricTypePopups: Locator;

  // Fabric Cost Request
  readonly assignToFabricMillTeamButton: Locator;
  readonly fabricPricesTable: Locator;
  readonly confirmFabricCostButton: Locator;

  constructor(private readonly page: Page) {
    this.main = page.getByRole('main').last();
    this.heading = page.getByRole('heading', { level: 1, name: /^F[YC]R-\d{4}-\d+/ });
    this.assigneeMenu = page
      .getByRole('menu')
      .or(page.getByRole('listbox'))
      .or(page.getByRole('dialog'));
    this.saveAsDraftButton = page.getByRole('button', { name: 'Save as draft' });
    this.confirmDialog = page.getByRole('dialog').or(page.getByRole('alertdialog')).first();

    this.assignToCadTeamButton = page.getByRole('button', { name: 'Assign to CAD team' });
    this.articlesTable = page.getByRole('table', { name: 'Articles' });
    this.uploadCadFileButton = page.getByRole('button', { name: 'Upload CAD file' });
    this.submitNetYyButton = page.getByRole('button', { name: 'Submit Net YY' });
    this.fabricTypePopups = page
      .getByRole('dialog')
      .filter({ has: page.getByRole('listbox', { name: 'Suggestions' }) });

    this.assignToFabricMillTeamButton = page.getByRole('button', {
      name: 'Assign to Fabric Mill team',
    });
    this.fabricPricesTable = page.getByRole('table', { name: 'Fabric prices' });
    this.confirmFabricCostButton = page.getByRole('button', { name: 'Confirm fabric cost' });
  }

  /** A person in the open assignee menu. */
  assignee(name: string): Locator {
    return this.page
      .getByRole('menuitem')
      .or(this.page.getByRole('option'))
      .or(this.page.getByRole('button'))
      .filter({ hasText: name })
      .first();
  }

  /** An article's row in the yield request's Articles table, by its fabric code. */
  articleRow(code: string): Locator {
    return this.articlesTable.getByRole('row').filter({ hasText: code });
  }

  /** An article's row in the cost request's Fabric prices table, by its fabric code. */
  priceRow(code: string): Locator {
    return this.fabricPricesTable.getByRole('row').filter({ hasText: code });
  }
}
