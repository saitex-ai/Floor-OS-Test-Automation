import type { Locator, Page } from '@playwright/test';

export const MARKED_TRENDS_PATH = '/crm/marked-trends';

/**
 * CRM → Marked Trends: the list of social posts marked as a trend, and a
 * trend's detail page with its team comments. Confirmed live on dev,
 * 2026-12-09:
 * - The list is a table; a row opens /crm/marked-trends/:id.
 * - The detail page has "Unmark as Trend", the post, and "Comments" with one
 *   textarea ("Post comment", placeholder "Comment as <user>…") and a
 *   "Post comment" button.
 * - Typing "@" plus a few letters in the textarea lists matching users
 *   (GET .../mention-candidates?q=) as options "<email> <name>".
 */
export class MarkedTrendsLocators {
  readonly rows: Locator;
  readonly unmarkButton: Locator;
  readonly commentBox: Locator;
  readonly postCommentButton: Locator;

  constructor(private readonly page: Page) {
    this.rows = page.getByRole('row').filter({ has: page.getByRole('cell') });
    this.unmarkButton = page.getByRole('button', { name: 'Unmark as Trend' });
    this.commentBox = page.getByRole('textbox', { name: 'Post comment' });
    this.postCommentButton = page.getByRole('button', { name: 'Post comment' });
  }

  /** A mention suggestion for `email`, while the "@" picker is open. */
  mentionOption(email: string): Locator {
    return this.page.getByRole('option').filter({ hasText: email }).first();
  }

  /** A posted comment, matched by its text. */
  comment(text: string): Locator {
    return this.page.getByText(text).first();
  }
}
