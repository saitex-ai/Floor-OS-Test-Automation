import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for the garment Products listing
 * (/product-garment/products). No actions or assertions here, see
 * src/pages/product/products-list.page.ts for those.
 */
export class ProductsListLocators {
  readonly heading: Locator;
  readonly newProductButton: Locator;
  readonly statusTabs: Locator;
  readonly table: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Products', level: 1 });
    this.newProductButton = page.getByRole('button', { name: 'New product' });
    this.statusTabs = page.getByRole('tablist').getByRole('tab');
    this.table = page.getByRole('main').getByRole('table');
  }

  /** A status tab, e.g. "All 153" or "Draft 98" — the count changes, so match the label only. */
  statusTab(label: string): Locator {
    return this.page.getByRole('tab', { name: new RegExp(`^${label}\\b`) });
  }
}
