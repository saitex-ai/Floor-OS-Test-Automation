import { test as base } from '@playwright/test';
import { ProductsListPage } from '../pages/product/products-list.page';
import { NewProductWizardPage } from '../pages/product/new-product-wizard.page';
import { ProductDetailPage } from '../pages/product/product-detail.page';

interface ProductFixtures {
  productsListPage: ProductsListPage;
  newProductWizardPage: NewProductWizardPage;
  productDetailPage: ProductDetailPage;
}

/** Page objects for the garment Products app (module "product"). */
export const test = base.extend<ProductFixtures>({
  productsListPage: async ({ page }, use) => {
    await use(new ProductsListPage(page));
  },
  newProductWizardPage: async ({ page }, use) => {
    await use(new NewProductWizardPage(page));
  },
  productDetailPage: async ({ page }, use) => {
    await use(new ProductDetailPage(page));
  },
});

export { expect } from '@playwright/test';
