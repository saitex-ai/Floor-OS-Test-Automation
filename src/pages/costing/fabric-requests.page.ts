import { type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { MODULES } from '../../config/modules';
import { FabricRequestLocators } from '../../locators/costing/fabric-requests.locators';
import { COSTING_REMOTE_LOAD_TIMEOUT } from './costing-timeouts';

/** One article of a Fabric Yield Request: its fabric code, fabric type and Net YY. */
export interface YieldArticle {
  code: string;
  fabricType: string;
  netYy: string;
}

/** One article of a Fabric Cost Request: its fabric code and prices. */
export interface PricedArticle {
  code: string;
  fabFob: string;
  seaFreight: string;
  airFreight: string;
}

/**
 * The two requests a costing request raises for its fabric-type lines:
 * the Fabric Yield Request (the CAD team's Net YY, "Fab CAD") and the
 * Fabric Cost Request (the Fabric Mill team's prices). Element locators
 * live in FabricRequestLocators (`this.locators`).
 *
 * Confirmed live on uat, 2026-12-07:
 * - Both arrive New and Unassigned; editing unlocks once someone is
 *   picked in the header's assignee menu ("Assign first: pick yourself…").
 * - Yield: each article needs a Fabric type (a picker) and a Net
 *   YY, and the request needs a CAD file, which must be a .xlsx or .csv
 *   (anything else is a 422 fyr_invalid_cad_type). Only then is "Submit
 *   Net YY" enabled; "Confirm & submit" saves the draft and submits.
 * - Cost: Fab/FOB, sea and air freight per article, then "Confirm fabric
 *   cost" → "Confirm & lock".
 */
export class FabricRequestPage extends BasePage {
  readonly locators: FabricRequestLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new FabricRequestLocators(page);
  }

  async openYieldRequest(fyrNo: string): Promise<void> {
    await this.gotoAuthenticated(`${MODULES['costing'].path}/fabric-yield-requests/${fyrNo}`);
    await this.expectOpen(fyrNo);
  }

  async openCostRequest(fcrNo: string): Promise<void> {
    await this.gotoAuthenticated(`${MODULES['costing'].path}/fabric-cost-requests/${fcrNo}`);
    await this.expectOpen(fcrNo);
  }

  async expectOpen(requestNo: string): Promise<void> {
    await expect(this.locators.heading).toContainText(requestNo, {
      timeout: COSTING_REMOTE_LOAD_TIMEOUT,
    });
  }

  async expectStatus(status: string): Promise<void> {
    await expect(this.locators.heading).toContainText(status);
  }

  /** Picks `name` in the request's assignee menu (CAD team or Fabric Mill team). */
  async assignTo(name: string): Promise<void> {
    const l = this.locators;
    const trigger = l.assignToCadTeamButton.or(l.assignToFabricMillTeamButton);
    await trigger.click();
    await l.assignee(name).click();
    await expect(trigger).toContainText(name);
  }

  /** Fills each article's Fabric type and Net YY. */
  async fillYield(articles: readonly YieldArticle[]): Promise<void> {
    for (const article of articles) {
      const row = this.locators.articleRow(article.code);
      const picker = row.getByRole('combobox', { name: 'Fabric type' });
      await picker.click();
      // The picker opens a popup (an unnamed dialog with a "Suggestions"
      // listbox) that can stay open after a pick, so options are taken from
      // the newest popup and it is closed before the next row.
      const popup = this.locators.fabricTypePopups.last();
      await popup.getByRole('option', { name: article.fabricType, exact: true }).click();
      await expect(picker).toHaveText(article.fabricType);
      if (await this.locators.fabricTypePopups.count()) await this.page.keyboard.press('Escape');
      await expect(this.locators.fabricTypePopups).toHaveCount(0);
      await row.getByRole('textbox', { name: 'Net YY' }).fill(article.netYy);
    }
  }

  async uploadCadFile(file: string): Promise<void> {
    const [chooser] = await Promise.all([
      this.page.waitForEvent('filechooser'),
      this.locators.uploadCadFileButton.click(),
    ]);
    const [response] = await Promise.all([
      this.page.waitForResponse(
        (r) => /\/cad-file$/.test(r.url()) && r.request().method() === 'PUT',
      ),
      chooser.setFiles(file),
    ]);
    expect(response.status(), 'CAD file upload').toBe(200);
  }

  /** "Submit Net YY" → "Confirm & submit"; the request turns Submitted. */
  async submitNetYy(): Promise<void> {
    const l = this.locators;
    await expect(l.submitNetYyButton).toBeEnabled();
    await l.submitNetYyButton.click();
    await expect(l.confirmDialog).toContainText('Confirm submission?');
    await l.confirmDialog.getByRole('button', { name: 'Confirm & submit' }).click();
    await this.expectStatus('Submitted');
  }

  /** Fills each article's Fab/FOB, sea freight and air freight. */
  async fillPrices(articles: readonly PricedArticle[]): Promise<void> {
    for (const article of articles) {
      const row = this.locators.priceRow(article.code);
      await row.getByRole('textbox', { name: /Fab\/FOB$/ }).fill(article.fabFob);
      await row.getByRole('textbox', { name: /sea freight$/ }).fill(article.seaFreight);
      await row.getByRole('textbox', { name: /air freight$/ }).fill(article.airFreight);
    }
  }

  /** "Confirm fabric cost" → "Confirm & lock". */
  async confirmFabricCost(): Promise<void> {
    const l = this.locators;
    await l.confirmFabricCostButton.click();
    await expect(l.confirmDialog).toContainText('Confirm fabric cost?');
    const [response] = await Promise.all([
      this.page.waitForResponse(
        (r) => /\/confirm$/.test(r.url()) && r.request().method() === 'POST',
      ),
      l.confirmDialog.getByRole('button', { name: 'Confirm & lock' }).click(),
    ]);
    expect(response.status(), 'Confirm fabric cost').toBe(200);
  }
}
