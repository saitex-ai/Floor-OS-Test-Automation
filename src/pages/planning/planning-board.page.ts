import { type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { PlanningBoardLocators } from '../../locators/planning/planning-board.locators';
import { WAIT } from './waits';

/**
 * The Planning board (/planning/planner). Read-only here: it opens the board,
 * lists the departments its picker offers and switches between them. Which
 * departments exist differs by environment (uat's `?department=CUT` opens
 * Sewing), so callers iterate what the picker offers rather than a fixed list.
 */
export class PlanningBoardPage extends BasePage {
  readonly locators: PlanningBoardLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new PlanningBoardLocators(page);
  }

  async open(): Promise<void> {
    await this.gotoAuthenticated('/planning/planner');
  }

  /** Heading, Board tab and the Orders to place panel shown, and the board done loading. */
  async expectLoaded(): Promise<void> {
    await expect(this.locators.heading).toBeVisible({ timeout: WAIT.PAGE_LOAD });
    // The Cutting board has taken 15–40 s to fetch on dev (2026-12-30).
    await expect(this.locators.loading).toBeHidden({ timeout: WAIT.PAGE_LOAD });
    await expect(this.locators.boardTab).toHaveAttribute('aria-selected', 'true');
    await expect(this.locators.ordersToPlace).toBeVisible();
  }

  async departments(): Promise<string[]> {
    await this.locators.department.click();
    await expect(this.locators.options().first()).toBeVisible({ timeout: WAIT.SERVER });
    const names = (await this.locators.options().allInnerTexts()).map((t) => t.trim());
    await this.page.keyboard.press('Escape');
    return names;
  }

  async selectDepartment(name: string): Promise<void> {
    await this.locators.department.click();
    await this.locators.options().filter({ hasText: name }).first().click();
    await expect(this.locators.department).toContainText(name);
  }
}
