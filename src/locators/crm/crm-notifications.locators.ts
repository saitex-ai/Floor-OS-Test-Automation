import type { Locator, Page } from '@playwright/test';

/**
 * The shell's notification bell and its popover, as CRM tests use them.
 * Confirmed live on dev, 2026-12-09.
 */
export class CrmNotificationsLocators {
  /** "Notifications, N unread". "^" keeps "Control Center Notifications" out. */
  readonly bellButton: Locator;
  /** The popover's footer button, only present while it is open. */
  readonly panel: Locator;

  constructor(private readonly page: Page) {
    this.bellButton = page.getByRole('button', { name: /^Notifications/ }).first();
    this.panel = page.getByRole('button', { name: 'View all notifications' });
  }

  /** A notification in the open popover, matched by its text. */
  entry(text: string | RegExp): Locator {
    return this.page.getByText(text).first();
  }
}
