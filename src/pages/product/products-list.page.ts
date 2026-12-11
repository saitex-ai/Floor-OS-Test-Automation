import { expect, type Page } from '@playwright/test';
import { BasePage } from '../base.page';
import { MODULES } from '../../config/modules';
import { ProductsListLocators } from '../../locators/product/products-list.locators';

/** The garment Products listing — Product → Products. */
export class ProductsListPage extends BasePage {
  readonly locators: ProductsListLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new ProductsListLocators(page);
  }

  async open(): Promise<void> {
    await this.gotoAuthenticated(`${MODULES.product.path}/products`);
  }

  /** The heading, the New product action, the status tabs and the table. */
  async expectLoaded(): Promise<void> {
    const l = this.locators;
    await expect(l.heading).toBeVisible({ timeout: 60_000 });
    await expect(l.newProductButton).toBeVisible();
    for (const status of ['All', 'Draft', 'Pending Approval', 'Active', 'Rejected', 'Inactive']) {
      await expect(l.statusTab(status)).toBeVisible();
    }
    await expect(l.statusTab('All')).toHaveAttribute('aria-selected', 'true');
    await expect(l.table).toBeVisible();
  }

  async openNewProduct(): Promise<void> {
    await this.locators.newProductButton.click();
    await expect(this.page).toHaveURL(/\/product-garment\/products\/new/);
  }
}
