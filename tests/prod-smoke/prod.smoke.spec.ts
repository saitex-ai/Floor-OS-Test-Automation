import * as allure from 'allure-js-commons';
import { test, expect } from './read-only';
import { CrmPage } from '../../src/pages/crm/crm.page';
import { TechpackPage } from '../../src/pages/techpack/techpack.page';
import { BomListPage } from '../../src/pages/bom/bom-list.page';
import { CostingPage } from '../../src/pages/costing/costing.page';
import { ProductsListPage } from '../../src/pages/product/products-list.page';
import { NewProductWizardPage } from '../../src/pages/product/new-product-wizard.page';

/**
 * Production smoke, read-only. The go-live modules (CRM, Techpack, BOM,
 * Costing, Product) open, and their main screens and actions are there.
 *
 * Nothing is created, saved, uploaded or sent: forms and wizards are
 * opened and cancelled or left. No check needs existing records, so they
 * also pass on a production with little data yet. read-only.ts blocks any
 * write request as a second line of defence.
 *
 * Picked from the dev/uat smoke suites (tests/smoke/), keeping only their
 * read-only steps.
 */
test.beforeEach(async () => {
  await allure.epic('Production');
  await allure.feature('Smoke (read-only)');
});

test('PROD-SM-00: the read-only guard blocks a write request before it leaves the browser', async ({
  page,
}) => {
  await page.goto('/');
  // A string expression: tsconfig has no "dom" lib. The URL doesn't exist;
  // the guard aborts the POST in the browser, so the server never sees it.
  const outcome = await page.evaluate<string>(
    `fetch('/api/__read_only_guard_check__', { method: 'POST', body: '{}' })
       .then(() => 'sent', () => 'blocked')`,
  );
  expect(outcome).toBe('blocked');
});

test.describe('CRM', () => {
  test('PROD-SM-01: CRM loads after login', async ({ page }) => {
    const crm = new CrmPage(page);
    await crm.open();
    await crm.expectLoaded();
  });
});

test.describe('Techpack', () => {
  test('PROD-SM-02: Techpack loads after login', async ({ page }) => {
    const techpack = new TechpackPage(page);
    await techpack.open();
    await techpack.expectLoaded();
  });
});

test.describe('BOM', () => {
  test('PROD-SM-03: BOM list loads with its status tabs and New BOM', async ({ page }) => {
    const bom = new BomListPage(page);
    await bom.open();
    await bom.expectLoaded();
    await expect(bom.locators.allTab).toBeVisible();
    await expect(bom.locators.openTab).toBeVisible();
    await expect(bom.locators.approvedTab).toBeVisible();
    await expect(bom.locators.newBomButton).toBeVisible();
  });

  test('PROD-SM-04: New BOM opens with Create BOM disabled, and Cancel saves nothing', async ({
    page,
  }) => {
    const bom = new BomListPage(page);
    await bom.open();
    await bom.openNewBomDialog();
    await expect(bom.locators.noTechpackSelected).toBeVisible();
    await expect(bom.locators.createBomButton).toBeDisabled();
    await bom.cancelNewBomDialog();
  });
});

test.describe('Costing', () => {
  test('PROD-SM-05: Costing loads after login', async ({ page }) => {
    const costing = new CostingPage(page);
    await costing.open();
    await costing.expectLoaded();
  });

  test('PROD-SM-06: Company Costing Setup opens with its Create Setup action', async ({ page }) => {
    const costing = new CostingPage(page);
    await costing.openScreen('companyCostingSetup');
    await expect(costing.screens.createSetupButton).toBeVisible();
  });

  test('PROD-SM-07: Costing list opens on the All tab with Import, and no New Request', async ({
    page,
  }) => {
    const costing = new CostingPage(page);
    const s = costing.screens;
    await costing.openScreen('costingRequests');
    await expect(s.allTab).toHaveAttribute('aria-selected', 'true');
    await expect(s.importButton).toBeVisible();
    await expect(s.newRequestButton).toHaveCount(0);
  });

  test('PROD-SM-08: Import opens the Excel import wizard at the Upload step', async ({ page }) => {
    const costing = new CostingPage(page);
    const s = costing.screens;
    await costing.openScreen('costingRequests');
    await s.importButton.click();
    await expect(page).toHaveURL(/\/costing\/costing-requests\/imports\/new$/);
    await expect(s.importUploadStep).toBeVisible();
    await expect(s.chooseFileButton).toBeVisible();
    // No file is chosen, so nothing is imported.
  });

  test('PROD-SM-09: Costing Report opens with Saved views and Download', async ({ page }) => {
    const costing = new CostingPage(page);
    await costing.openScreen('costingReport');
    await expect(costing.screens.savedViewsButton).toBeVisible();
    await expect(costing.screens.downloadButton).toBeVisible();
  });
});

test.describe('Product', () => {
  test('PROD-SM-10: Products loads with New product and the status tabs', async ({ page }) => {
    const products = new ProductsListPage(page);
    await products.open();
    await products.expectLoaded();
  });

  test('PROD-SM-11: New product opens the 8-step wizard (left without saving)', async ({
    page,
  }) => {
    const products = new ProductsListPage(page);
    await products.open();
    await products.expectLoaded();
    await products.openNewProduct();
    const wizard = new NewProductWizardPage(page);
    await wizard.expectOpened();
    await wizard.expectRailSteps();
    await wizard.expectMandatoryCount(1);
    // Nothing is typed and Continue is never pressed, so nothing is saved.
  });
});
