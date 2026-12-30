import * as allure from 'allure-js-commons';
import { test, expect } from '../../../src/fixtures/product.fixtures';

/**
 * Product — Smoke suite. The garment Products app (Product → Products) and
 * its "+ New product" wizard, from the story
 * [Product Creation — Multi-step Wizard](https://app.clickup.com/t/z941abw58r)
 * and its test scenario (https://app.clickup.com/t/z941aby8c2, 36 cases).
 * Smoke covers the creation path only: TC:1 (the wizard and its rail) and
 * TC:24 (Create makes a Draft and opens Product Detail). The other cases
 * belong to a regression suite.
 *
 * SM-PROD-03 creates a real product on the environment every run, and it
 * can't be discarded once it has a SKU (dev, 2026-12-11), so it's named
 * "QA-AUTO Product smoke <timestamp>". SM-PROD-02 never presses Continue,
 * so it saves nothing.
 *
 * Test data, all picked by name (seen on dev 2026-12-11): Collection
 * "QA Inline Collection" (or "Garments GMT" where that doesn't exist, as
 * on UAT and production, 2026-12-28), Product type "Jeans", unit "Pieces" for
 * Inventory and Sales, axis "Size" (option "Size size") with value "Small".
 *
 * Since dev's 2026-12-15 build (a client-requested change) SKU axes is
 * optional and picked from a search picker; the counter reaches 6/6 with
 * the units. SM-PROD-03 still attaches Size → Small so it creates exactly
 * one SKU through the axis path.
 */
const DATA = {
  // dev has a QA collection; UAT and production don't, so they use Garments.
  // First one the environment has; the last falls back to any real option.
  collection: [/^QA Inline Collection\b/, /^Garments GMT\b/, /^(?!None$)\S/],
  productType: /^Jeans JEANS\b/,
  // "Pieces" on dev; UAT's piece unit is "PCS".
  unit: ['Pieces', 'PCS'],
  axis: 'Size',
  axisOption: /^Size size$/,
  axisValue: 'Small',
};

test.describe('Product module', () => {
  test.beforeEach(async () => {
    await allure.epic('Product');
    await allure.feature('Smoke');
    await allure.owner('Product QA');
  });

  test('SM-PROD-01: Products loads with the New product action and the status tabs', async ({
    productsListPage,
  }) => {
    await productsListPage.open();
    await productsListPage.expectLoaded();
  });

  test('SM-PROD-02: New product opens the 8-step wizard with its rail and mandatory counter', async ({
    productsListPage,
    newProductWizardPage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941aby8c3', 'TC:1 (ClickUp)');
    await productsListPage.open();
    await productsListPage.expectLoaded();
    await productsListPage.openNewProduct();

    const w = newProductWizardPage;
    await w.expectOpened();
    await w.expectRailSteps();
    await expect(w.locators.railProgress).toBeVisible();
    // Product class (Finished Good) is preselected, so 1 of the 6 is filled.
    await w.expectMandatoryCount(1);
    await expect(w.locators.backButton).toBeDisabled();
    // Filling the item name counts at once; nothing is saved until Continue.
    await w.locators.itemNameInput.fill(`QA-AUTO Product smoke ${Date.now()} (not saved)`);
    await w.expectMandatoryCount(2);
  });

  test('SM-PROD-03: Create product makes a Draft with its SKU and opens Product Detail', async ({
    page,
    productsListPage,
    newProductWizardPage,
    productDetailPage,
  }) => {
    test.setTimeout(180_000);
    await allure.tms('https://app.clickup.com/t/z941aby8cz', 'TC:24 (ClickUp)');
    const itemName = `QA-AUTO Product smoke ${Date.now()}`;

    await productsListPage.open();
    await productsListPage.expectLoaded();
    await productsListPage.openNewProduct();

    const w = newProductWizardPage;
    await w.expectOpened();
    await w.fillCoreDetails({
      itemName,
      collection: DATA.collection,
      productType: DATA.productType,
    });
    await w.expectMandatoryCount(4);

    // Continue on Core details saves the Draft.
    await w.continueToStep(2);
    await expect(page).toHaveURL(/[?&]draft=[\w-]+/);

    await w.continueToStep(4);
    await w.setUnit('Inventory', DATA.unit);
    await w.setUnit('Sales', DATA.unit);

    await w.continueToStep(7);
    // SKU axes is optional now: the units (counted once Continue saves
    // step 4) already complete the mandatory fields.
    await w.expectMandatoryCount(6);
    // dev has a "Size" axis; UAT's axes are per category ("Color ADJ" ...).
    // Without it the product is created with no axis, which still makes one SKU.
    if (await w.hasAxisOption(DATA.axisOption)) {
      await w.attachAxisValue(DATA.axis, DATA.axisValue, DATA.axisOption);
    } else {
      test.info().annotations.push({
        type: 'note',
        description: `No "${DATA.axis}" SKU axis here: created with no axis (one SKU).`,
      });
    }
    await w.expectMandatoryCount(6);

    await w.continueToStep(8);
    await expect(w.locators.skuCodes.getByRole('listitem')).toHaveCount(1);
    await expect(w.locators.createProductButton).toHaveText('Create product & 1 SKU');
    // TC:24: the wizard has no Finish or Submit control.
    await expect(w.locators.finishOrSubmitButton).toHaveCount(0);

    await w.createProduct();
    await productDetailPage.expectOpenedFor(itemName);
    await productDetailPage.expectStatus('Draft');
    await productDetailPage.expectSkuCount(1);
  });
});
