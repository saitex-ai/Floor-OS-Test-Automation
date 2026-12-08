import { type Locator, type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { GarmentProductsLocators } from '../../locators/sample-development/garment-products.locators';

/** The Garment Products master lists this page object drives. */
export type GarmentMaster =
  'brand-styles' | 'brand-fabrics' | 'brand-washes' | 'style-files' | 'colourways';

export const MASTER: Record<GarmentMaster, { heading: string; newButton: string }> = {
  'brand-styles': { heading: 'Brand Styles', newButton: 'New brand style' },
  'brand-fabrics': { heading: 'Brand Fabrics', newButton: 'New brand fabric' },
  'brand-washes': { heading: 'Brand Washes', newButton: 'New brand wash' },
  'style-files': { heading: 'Style Files', newButton: 'New Style File' },
  colourways: { heading: 'Colourways', newButton: 'New colourway' },
};

/** A brand word: brand style, brand fabric or brand wash. */
export type WordMaster = 'brand-styles' | 'brand-fabrics' | 'brand-washes';

/**
 * Garment Products masters (brand words, style files, colourways) and a
 * product's Colourway tab. Owned by the Sample Development QA. Creates only
 * the records the caller names (QA-AUTO data); never retires or edits
 * anything else.
 */
export class GarmentProductsPage extends BasePage {
  readonly locators: GarmentProductsLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new GarmentProductsLocators(page);
  }

  async openList(master: GarmentMaster): Promise<void> {
    await this.gotoAuthenticated(`/product-garment/${master}`);
    await expect(this.locators.heading(MASTER[master].heading)).toBeVisible({ timeout: 120_000 });
  }

  /** Opens the list's "New …" dialog and waits until its customer picker has loaded. */
  async openNewDialog(master: GarmentMaster): Promise<void> {
    await this.locators.newButton(MASTER[master].newButton).click();
    await expect(this.locators.dialog).toBeVisible();
    await expect(this.locators.dialogPicker('Customer')).toBeEnabled({ timeout: 60_000 });
  }

  /** Picks a customer in the open dialog by its code (e.g. "CTC0000003"). */
  async pickCustomer(code: string): Promise<void> {
    await this.locators.dialogPicker('Customer').click();
    await this.page.keyboard.type(code, { delay: 30 });
    await this.locators.option(new RegExp(code)).first().click();
    await expect(this.locators.dialogPicker('Customer')).toContainText(code);
  }

  /** Opens a picker (dialog or detail page), types `query` and returns the options shown. */
  async searchPicker(picker: Locator, query: string): Promise<string[]> {
    await picker.click();
    await this.page.keyboard.type(query, { delay: 30 });
    await this.page.waitForTimeout(2_000);
    const texts = await this.locators.options.allInnerTexts();
    return texts;
  }

  async pickFromPicker(
    picker: Locator,
    query: string,
    option: RegExp = new RegExp(query),
  ): Promise<void> {
    await picker.click();
    // A set picker keeps its text in the search field; clear it first.
    await this.page.keyboard.press('ControlOrMeta+a');
    await this.page.keyboard.press('Backspace');
    await this.page.keyboard.type(query, { delay: 30 });
    await this.locators.option(option).first().click();
  }

  async closePicker(): Promise<void> {
    await this.page.keyboard.press('Escape');
  }

  async cancelDialog(): Promise<void> {
    await this.locators.dialogButton('Cancel').click();
    await expect(this.locators.dialog).toBeHidden();
  }

  /** Fills a word dialog (Customer, Code, Name; Brand left blank) and clicks Create. */
  async submitWord(customerCode: string | null, code: string, name: string): Promise<void> {
    if (customerCode) await this.pickCustomer(customerCode);
    await this.locators.dialogTextbox('Code').fill(code);
    await this.locators.dialogTextbox('Name').fill(name);
    await this.locators.dialogButton('Create').click();
  }

  /** Creates a brand style / fabric / wash with Brand blank and waits until the dialog closes. */
  async createWord(
    master: WordMaster,
    customerCode: string,
    code: string,
    name: string,
  ): Promise<void> {
    await this.openList(master);
    await this.openNewDialog(master);
    await this.submitWord(customerCode, code, name);
    await expect(this.locators.dialog).toBeHidden({ timeout: 60_000 });
  }

  /** Creates a style file with Brand blank and waits until the dialog closes. */
  async createStyleFile(customerCode: string, name: string): Promise<void> {
    await this.openList('style-files');
    await this.openNewDialog('style-files');
    await this.pickCustomer(customerCode);
    await this.locators.dialogTextbox('Name').fill(name);
    await this.locators.dialogButton('Create').click();
    await expect(this.locators.dialog).toBeHidden({ timeout: 60_000 });
  }

  /**
   * Creates a colourway from three words of the customer, Brand left blank,
   * and waits for its detail page (the app opens it after Create).
   */
  async createColourway(
    customerCode: string,
    words: { style: string; fabric: string; wash: string },
  ): Promise<void> {
    await this.openList('colourways');
    await this.openNewDialog('colourways');
    await this.pickCustomer(customerCode);
    await this.pickFromPicker(this.locators.dialogPicker('Brand style'), words.style);
    await this.pickFromPicker(this.locators.dialogPicker('Brand fabric'), words.fabric);
    await this.pickFromPicker(this.locators.dialogPicker('Brand wash'), words.wash);
    await this.locators.dialogButton('Create').click();
    await expect(this.page).toHaveURL(/\/product-garment\/colourways\/[0-9a-f-]{36}/, {
      timeout: 60_000,
    });
    await expect(
      this.locators.heading(`${words.style} x ${words.fabric} x ${words.wash}`),
    ).toBeVisible({ timeout: 60_000 });
  }

  /** Searches the open list and returns the first row containing `text`. */
  async findRow(text: string): Promise<Locator> {
    await this.locators.searchBox.fill(text);
    const row = this.locators.row(text).first();
    await expect(row).toBeVisible({ timeout: 60_000 });
    return row;
  }

  /**
   * Finds a just-created style file by name. The list opens oldest first,
   * 25 rows a page, so this sorts by Updated until the file is on page 1.
   */
  async findStyleFileRow(name: string): Promise<Locator> {
    await this.openList('style-files');
    const row = this.locators.row(name).first();
    const sortByUpdated = this.page.getByRole('button', { name: 'Updated', exact: true });
    for (let i = 0; i < 2 && !(await row.isVisible()); i++) {
      await sortByUpdated.click();
      await row.waitFor({ timeout: 15_000 }).catch(() => undefined);
    }
    await expect(row).toBeVisible({ timeout: 30_000 });
    return row;
  }

  /** Opens the detail page of the row containing `text` in the open list. */
  async openRow(text: string): Promise<void> {
    await (await this.findRow(text)).click();
    await expect(this.locators.detailBrand).toBeVisible({ timeout: 60_000 });
  }

  /** On a detail page: sets Brand to the option matching `brand`, then saves with `save`. */
  async setDetailBrand(brand: string, save: Locator): Promise<void> {
    await this.pickFromPicker(this.locators.detailBrand, brand);
    await expect(this.locators.detailBrand).toContainText(brand);
    await save.click();
    await expect(save).toBeDisabled({ timeout: 60_000 });
  }

  /** On a detail page: clears Brand, then saves with `save`. */
  async clearDetailBrand(save: Locator): Promise<void> {
    // Right after a save the page refetches and can refill Brand, undoing a
    // clear made too early (seen on style files), so retry until Save enables.
    await expect(async () => {
      if (await this.locators.clearBrand.isVisible()) await this.locators.clearBrand.click();
      await expect(this.locators.detailBrand).toContainText('Search brands...', { timeout: 2_000 });
      await expect(save).toBeEnabled({ timeout: 2_000 });
    }).toPass({ timeout: 60_000 });
    await save.click();
    await expect(save).toBeDisabled({ timeout: 60_000 });
  }

  /** Opens a product's Colourway tab. */
  async openProductColourwayTab(productId: string): Promise<void> {
    await this.gotoAuthenticated(`/product-garment/products/${productId}?tab=colourway`);
    await expect(this.locators.colourwayTabSubtitle).toBeVisible({ timeout: 120_000 });
  }
}
