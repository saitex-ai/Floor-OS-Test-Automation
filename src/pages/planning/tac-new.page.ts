import { type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { TacNewLocators } from '../../locators/planning/tac-new.locators';
import { WAIT } from './waits';

/**
 * The New TAC wizard (/planning/time-and-action/new). Nothing is saved
 * before step 3's Create TAC: Intake and Lead time & TAC only call the
 * lead-time-preview / plan-preview endpoints. A TAC can't carry a QA-AUTO
 * marker and takes up a real order line, so callers stop before Create.
 */
export class TacNewPage extends BasePage {
  readonly locators: TacNewLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new TacNewLocators(page);
  }

  async open(): Promise<void> {
    await this.gotoAuthenticated('/planning/time-and-action/new');
    await expect(this.locators.intakeHeading).toBeVisible({ timeout: WAIT.PAGE_LOAD });
  }

  /**
   * Picks the first offered order that still has a line without a live TAC,
   * and that line. Returns the order's label, or null when none of the first
   * `maxOrders` has a free line (a PO stays listed while some line has no TAC).
   */
  async pickOrderWithFreeLine(maxOrders = 15): Promise<string | null> {
    await this.locators.order.click();
    const options = this.locators.enabledOptions();
    await expect(options.first()).toBeVisible({ timeout: WAIT.SERVER });
    const count = Math.min(await options.count(), maxOrders);
    await this.page.keyboard.press('Escape');
    for (let i = 0; i < count; i++) {
      await this.locators.order.click();
      const order = options.nth(i);
      const label = (await order.innerText()).trim();
      await order.click();
      await expect(this.locators.lineItem).toBeEnabled({ timeout: WAIT.SERVER });
      await this.locators.lineItem.click();
      // Lines with a live TAC are listed disabled; an empty list renders no options.
      const line = options.first();
      // waitFor, not isVisible({ timeout }): isVisible ignores the timeout and checks once.
      const free = await line.waitFor({ state: 'visible', timeout: WAIT.OPTIONS_RENDER }).then(
        () => true,
        () => false,
      );
      if (free) {
        await line.click();
        return label;
      }
      await this.page.keyboard.press('Escape');
    }
    return null;
  }

  /** Continue from Intake: plans the cycles (plan-preview, no write). */
  async continueToLeadTime(): Promise<void> {
    const [preview] = await Promise.all([
      this.page.waitForResponse(
        (r) => r.url().includes('/tacs/plan-preview') && r.request().method() === 'POST',
        { timeout: WAIT.NAVIGATION },
      ),
      this.locators.continueButton.click(),
    ]);
    expect(preview.status(), 'plan-preview status').toBe(200);
    await expect(this.locators.leadTimeHeading).toBeVisible({ timeout: WAIT.NAVIGATION });
  }

  async expectProposedCycles(): Promise<void> {
    await expect(this.locators.proposedCycles).toBeVisible();
  }

  /** Leaves the wizard without creating anything. */
  async cancel(): Promise<void> {
    await this.locators.cancelButton.first().click();
    await expect(this.page).not.toHaveURL(/\/time-and-action\/new/, { timeout: WAIT.NAVIGATION });
  }
}
