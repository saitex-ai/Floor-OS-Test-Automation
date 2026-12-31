import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for the Approvals app (/approvals Inbox,
 * /approvals/policies), which Planning's approval flows submit to. No
 * actions or assertions here, see src/pages/planning/approvals.page.ts.
 */
export class ApprovalsLocators {
  readonly inboxHeading: Locator;
  readonly policiesHeading: Locator;
  readonly allTab: Locator;
  readonly newPolicy: Locator;
  readonly requestColumn: Locator;
  readonly policyColumn: Locator;

  constructor(page: Page) {
    this.inboxHeading = page.getByRole('heading', { name: 'Inbox', level: 1 });
    this.policiesHeading = page.getByRole('heading', { name: 'Policies', level: 1 });
    this.allTab = page.getByRole('tab', { name: /^All \d+/ });
    this.newPolicy = page.getByRole('button', { name: 'New policy' });
    this.requestColumn = page.getByRole('columnheader', { name: /^Request/ });
    this.policyColumn = page.getByRole('columnheader', { name: /^Policy/ });
  }
}
