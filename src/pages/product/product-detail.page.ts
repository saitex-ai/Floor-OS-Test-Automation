import { expect, type Page } from '@playwright/test';
import { BasePage } from '../base.page';
import { ProductDetailLocators } from '../../locators/product/product-detail.locators';

/** Product Detail — where "Create product & N SKUs" lands. */
export class ProductDetailPage extends BasePage {
  readonly locators: ProductDetailLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new ProductDetailLocators(page);
  }

  /** Opened on Overview for this product. */
  async expectOpenedFor(itemName: string): Promise<void> {
    const l = this.locators;
    await expect(l.heading(itemName)).toBeVisible({ timeout: 60_000 });
    await expect(l.overviewTab).toHaveAttribute('aria-selected', 'true');
    await expect(l.itemNameInput).toHaveValue(itemName);
  }

  async expectStatus(status: string): Promise<void> {
    await expect(this.locators.statusBadge).toHaveText(status);
  }

  async expectSkuCount(count: number): Promise<void> {
    await expect(this.locators.skusTab).toHaveText(`SKUs · ${count}`);
  }
}
