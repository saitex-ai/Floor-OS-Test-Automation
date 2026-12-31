import { type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { BomMaterialsLocators } from '../../locators/bom/bom-materials.locators';
import { BomDetailPage } from './bom-detail.page';

/** One material to add from the "Add material" dialog. */
export interface BomMaterial {
  /** The dialog's Category filter option, e.g. "Inter Lining". */
  category: string;
  /** The product code shown in the Product column, e.g. "8864SF-W". */
  code: string;
  /** Which colour to pick, for a product that has colours (Required there). */
  colour?: string;
}

/**
 * The BOM detail page's materials redesign (uat since 2026-11-11): build
 * the product lines, give every line a SKU and a standard consumption,
 * confirm the items, Costing Approve and raise a costing request.
 * Element locators live in BomMaterialsLocators (`this.locators`); the
 * header and the page itself are BomDetailPage's (`this.detail`).
 *
 * Confirmed live on uat, 2026-12-07:
 * - Add material: one material is picked at a time while searching; its
 *   settings row (Colour buttons, "Changes with" radios) opens under it.
 *   A BOM with no sizes leaves every line "No split".
 * - A line with no SKU ("No SKU set") or no standard consumption ("No Std
 *   cons") blocks Costing Approve ("N issues block Costing Approve"). Both
 *   are set in the line's "Variants & consumption" dialog.
 * - Items Confirmed sets the status to "Items Confirmed" (no dialog), and
 *   Costing Approve stays disabled until then ("Fix the issues listed
 *   above first") even with no blockers left;
 *   Costing Approve asks "Are you sure…" and then locks the BOM
 *   ("BOM locked — snapshot v0.", status Approved).
 * - Create Costing Request answers 202 `{ accepted: true }`; the request
 *   shows up in Costing's list a few seconds later.
 */
export class BomMaterialsPage extends BasePage {
  readonly locators: BomMaterialsLocators;
  readonly detail: BomDetailPage;

  constructor(page: Page) {
    super(page);
    this.locators = new BomMaterialsLocators(page);
    this.detail = new BomDetailPage(page);
  }

  async open(code: string, revNo: number): Promise<void> {
    await this.detail.open(code, revNo);
    await expect(this.locators.addMaterialButton.or(this.locators.lockedBanner)).toBeVisible();
  }

  /**
   * Adds the materials through "Add material", each as one "No split" line.
   * Returns the dialog's footer summary from just before "Add N lines".
   */
  async addMaterials(materials: readonly BomMaterial[]): Promise<string> {
    const l = this.locators;
    await l.addMaterialButton.click();
    await expect(l.addMaterialDialog).toBeVisible();
    for (const material of materials) {
      await l.materialCategory.selectOption(material.category);
      await l.materialSearch.fill(material.code);
      const row = l.materialRow(material.code);
      await row.getByRole('checkbox').check();
      const settings = l.pickedMaterialSettings.first();
      if (material.colour) {
        await settings.getByRole('button', { name: material.colour, exact: true }).click();
      }
      await settings.getByRole('radio', { name: 'No split' }).check();
    }
    const summary = await l.addMaterialFooter.innerText();
    await expect(l.addLinesButton).toHaveText(`Add ${materials.length} lines`);
    await l.addLinesButton.click();
    await expect(l.addMaterialDialog).toBeHidden();
    return summary;
  }

  /** Expects the items table to hold exactly these product codes. */
  async expectLines(codes: readonly string[]): Promise<void> {
    for (const code of codes) await expect(this.locators.lineRow(code)).toHaveCount(1);
    await expect(this.page.getByRole('tab', { name: /^B\.O\.M Items/ })).toHaveText(
      new RegExp(`${codes.length}$`),
    );
  }

  /**
   * Opens line `lineNo`'s Variants & consumption dialog, picks the first
   * suggested SKU when the line has none ("Choose a SKU…") and sets the
   * standard consumption, then saves. Returns the SKU picked, if any.
   */
  async setSkuAndConsumption(lineNo: number, standardConsumption: string): Promise<string | null> {
    const l = this.locators;
    let picked: string | null = null;
    // Picking a SKU posts a preview first; a Save that lands before the
    // preview settles saves the line with `skuId: null` (seen on uat
    // 2026-12-07: the SKU showed in the dialog, the line still read "No SKU
    // set"). So the saved body is checked, and the dialog redone if needed.
    await expect(async () => {
      await l.variantsButton(lineNo).click();
      await expect(l.variantsDialog).toBeVisible();
      const row = l.variantRows.first();
      const consumption = row.getByRole('textbox', { name: /^Standard consumption for/ });
      // The row renders after the dialog; decide on the SKU only once it is there.
      await expect(consumption).toBeVisible();
      const sku = row.getByRole('combobox', { name: /^SKU for/ });
      picked = null;
      if (await sku.isVisible()) {
        await sku.click();
        const option = l.skuSuggestions.getByRole('option').first();
        // "AC1449-ANTIC-SILVER-15MM · antic silver · 15mm" — the code comes first.
        picked = (await option.innerText()).split('·')[0]?.trim() ?? '';
        await option.click();
        await expect(row).toContainText(picked);
      }
      await consumption.fill(standardConsumption);
      const [saved] = await Promise.all([
        this.page.waitForResponse(
          (r) => /\/product-lines\/\d+$/.test(r.url()) && r.request().method() !== 'GET',
        ),
        l.variantsSaveButton.click(),
      ]);
      await expect(l.variantsDialog).toBeHidden();
      expect(saved.status(), `save line ${lineNo}`).toBe(200);
      if (picked) expect(saved.request().postData() ?? '').not.toContain('"skuId":null');
    }).toPass({ timeout: 90_000 });
    return picked;
  }

  /** The number of product lines (the "B.O.M Items N" tab). */
  async lineCount(): Promise<number> {
    const tab = await this.page.getByRole('tab', { name: /^B\.O\.M Items/ }).innerText();
    return Number(tab.replace(/\D+/g, ''));
  }

  async expectCostingApproveBlocked(): Promise<void> {
    await expect(this.locators.costingApproveBlockers).toBeVisible();
    await expect(this.locators.costingApproveButton).toBeDisabled();
  }

  /** No "N issues block Costing Approve" banner. Costing Approve itself also waits for Items Confirmed. */
  async expectNoCostingApproveBlockers(): Promise<void> {
    const l = this.locators;
    // The banner is recomputed after the line saves land; reload until it
    // clears, and name the remaining issues ("Resolve all" lists them) if
    // it doesn't.
    await expect(async () => {
      if (await l.costingApproveBlockers.isVisible()) {
        await l.resolveAllButton.click();
        const issues = await l.blockerList.innerText().catch(() => '');
        await this.page.reload();
        await expect(l.addMaterialButton).toBeVisible({ timeout: 60_000 });
        throw new Error(`Costing Approve still blocked: ${issues.replace(/\s+/g, ' ')}`);
      }
    }).toPass({ timeout: 90_000, intervals: [5_000] });
  }

  async expectCostingApproveEnabled(): Promise<void> {
    await expect(this.locators.costingApproveButton).toBeEnabled();
  }

  async confirmItems(): Promise<void> {
    await this.locators.itemsConfirmedButton.click();
    await this.expectStatus('Items Confirmed');
  }

  async costingApprove(): Promise<void> {
    const l = this.locators;
    await l.costingApproveButton.click();
    await expect(l.costingApproveDialog).toContainText(
      'Are you sure you want to costing-approve this B.O.M TechPack?',
    );
    const [response] = await Promise.all([
      this.page.waitForResponse(
        (r) => /\/costing-approve$/.test(r.url()) && r.request().method() === 'POST',
      ),
      l.costingApproveDialog.getByRole('button', { name: 'Approve', exact: true }).click(),
    ]);
    expect(response.status(), 'Costing Approve').toBe(200);
    await expect(l.lockedBanner).toBeVisible();
  }

  async expectStatus(status: string): Promise<void> {
    await expect.poll(() => this.detail.headerField('B.O.M Status')).toBe(status);
  }

  /**
   * Create Costing Request: picks the first wash type the picker offers and
   * the estimated quantity, then submits. Returns the wash type picked.
   */
  async createCostingRequest(quantity: number): Promise<string> {
    const l = this.locators;
    await l.createCostingRequestButton.click();
    await expect(l.costingRequestDialog).toBeVisible();
    await l.washTypesButton.click();
    const wash = this.page.getByRole('option').first();
    const washName = (await wash.innerText()).trim();
    await wash.click();
    await this.page.keyboard.press('Escape');
    await expect(l.costingRequestDialog).toBeVisible();
    await l.estimatedQuantity.fill(String(quantity));
    const [response] = await Promise.all([
      this.page.waitForResponse(
        (r) => /\/request-costing$/.test(r.url()) && r.request().method() === 'POST',
      ),
      l.createRequestButton.click(),
    ]);
    expect(response.status(), 'Create costing request').toBe(202);
    await expect(l.costingRequestDialog).toBeHidden();
    return washName;
  }
}
