import { type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import {
  MarkedTrendsLocators,
  MARKED_TRENDS_PATH,
} from '../../locators/crm/marked-trends.locators';

/**
 * CRM → Marked Trends (see MarkedTrendsLocators for what was confirmed).
 * Comments posted here are internal team notes on a captured social post;
 * an @mention in one is one of the two CRM actions that notify (in-app +
 * email) — see CrmNotificationsPage.
 */
export class MarkedTrendsPage extends BasePage {
  readonly locators: MarkedTrendsLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new MarkedTrendsLocators(page);
  }

  /** Opens the first marked trend in the list. Returns its id (from the URL). */
  async openFirstTrend(): Promise<string> {
    await this.gotoAuthenticated(MARKED_TRENDS_PATH);
    // A post row shows its author's handle ("@..."); the table renders
    // before its rows are clickable, so retry until the click navigates.
    const firstPost = this.locators.rows.filter({ hasText: '@' }).first();
    await expect(firstPost).toBeVisible({ timeout: 60_000 });
    await expect(async () => {
      if (!/\/crm\/marked-trends\/[0-9a-f-]{36}$/.test(this.page.url())) await firstPost.click();
      await expect(this.page).toHaveURL(/\/crm\/marked-trends\/[0-9a-f-]{36}$/, { timeout: 5_000 });
    }).toPass({ timeout: 60_000 });
    await expect(this.locators.commentBox).toBeVisible({ timeout: 60_000 });
    return this.page.url().split('/').pop()!;
  }

  /** Opens a marked trend by id. */
  async openTrend(id: string): Promise<void> {
    await this.gotoAuthenticated(`${MARKED_TRENDS_PATH}/${id}`);
    await expect(this.locators.commentBox).toBeVisible({ timeout: 60_000 });
  }

  /**
   * Posts a comment. With `mention`, the comment starts with an @mention of
   * that user picked from the "@" suggestions, followed by `text`.
   */
  async postComment(text: string, mention?: { email: string }): Promise<void> {
    const box = this.locators.commentBox;
    await box.click();
    if (mention) {
      await box.pressSequentially(`@${mention.email.slice(0, 4)}`, { delay: 80 });
      await this.locators.mentionOption(mention.email).click();
      await box.press('End');
      await box.pressSequentially(` ${text}`);
      await expect(box).toHaveValue(new RegExp(`@${escape(mention.email)}`));
    } else {
      await box.fill(text);
    }
    await this.locators.postCommentButton.click();
    await expect(this.locators.comment(text)).toBeVisible({ timeout: 30_000 });
    await expect(box).toHaveValue('');
  }
}

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
