import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for Product Detail (/product-garment/products/<id>),
 * where the wizard lands after "Create product & N SKUs". No actions or
 * assertions here, see src/pages/product/product-detail.page.ts for those.
 */
export class ProductDetailLocators {
  readonly overviewTab: Locator;
  /** "SKUs · 1" — the count follows the dot. */
  readonly skusTab: Locator;
  readonly itemNameInput: Locator;
  /** The header line under the name, e.g. "FG-QAC-00001 Finished Good Draft". */
  readonly statusBadge: Locator;

  constructor(private readonly page: Page) {
    this.overviewTab = page.getByRole('tab', { name: 'Overview' });
    this.skusTab = page.getByRole('tab', { name: /^SKUs · \d+$/ });
    this.itemNameInput = page.getByRole('tabpanel', { name: 'Overview' }).getByRole('textbox', {
      name: 'Item name',
    });
    this.statusBadge = page
      .getByRole('main')
      .getByText(/^(Draft|Pending Approval|Active|Rejected|Inactive)$/)
      .first();
  }

  heading(itemName: string): Locator {
    return this.page.getByRole('heading', { name: itemName, level: 1 });
  }
}
