import { type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { ApprovalsLocators } from '../../locators/planning/approvals.locators';
import { WAIT } from './waits';

/**
 * The Approvals app's Inbox (/approvals) and Policies (/approvals/policies),
 * where Planning's recipe / activity / routing-template approvals go.
 * Read-only: the rows are other people's requests and policies.
 */
export class ApprovalsPage extends BasePage {
  readonly locators: ApprovalsLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new ApprovalsLocators(page);
  }

  async openInbox(): Promise<void> {
    await this.gotoAuthenticated('/approvals');
  }

  async openPolicies(): Promise<void> {
    await this.gotoAuthenticated('/approvals/policies');
  }

  async expectInboxLoaded(): Promise<void> {
    await expect(this.locators.inboxHeading).toBeVisible({ timeout: WAIT.PAGE_LOAD });
    await expect(this.locators.allTab).toBeVisible({ timeout: WAIT.SERVER });
    await expect(this.locators.requestColumn).toBeVisible();
  }

  async expectPoliciesLoaded(): Promise<void> {
    await expect(this.locators.policiesHeading).toBeVisible({ timeout: WAIT.PAGE_LOAD });
    await expect(this.locators.allTab).toBeVisible({ timeout: WAIT.SERVER });
    await expect(this.locators.policyColumn).toBeVisible();
    await expect(this.locators.newPolicy).toBeVisible();
  }
}
