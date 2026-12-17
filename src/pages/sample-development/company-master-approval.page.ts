import { type Locator, type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { CompanyMasterApprovalLocators } from '../../locators/sample-development/company-master-approval.locators';

const COMPANY_PATH = '/master-data/system-management/company';

/**
 * Company Master form, as used by the Master Data Approval stories. The
 * story's factory-level "Requires Master Approval" setting is the per-company
 * switch "Master Data Approval Required" here; users whose sign-in names no
 * company fall under the company marked "Default company" (confirmed live on
 * dev 2026-12-03: SAITEX-VN, switch on). Admin-only to change — non-admins
 * see every field disabled plus "Only an administrator can change this
 * setting."
 *
 * This page never saves a change to an existing company: the only writes are
 * to brand-new, inactive QA-AUTO companies the suite creates itself.
 */
export class CompanyMasterApprovalPage extends BasePage {
  readonly locators: CompanyMasterApprovalLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new CompanyMasterApprovalLocators(page);
  }

  /** Opens an existing company's edit form (read-only unless a caller saves). */
  async openCompany(code: string, name: string | RegExp): Promise<void> {
    await this.gotoAuthenticated(`${COMPANY_PATH}?edit=${encodeURIComponent(code)}`);
    // Master Data's slow first load (see agent-notes/master-data-module.md).
    await expect(this.locators.formHeading(name)).toBeVisible({ timeout: 60_000 });
    await expect(this.locators.approvalSwitch).toBeVisible();
  }

  async openNewCompanyForm(): Promise<void> {
    await this.gotoAuthenticated(`${COMPANY_PATH}?create=true`);
    await expect(this.locators.formHeading('New Company')).toBeVisible({ timeout: 60_000 });
  }

  async expectApprovalRequired(on: boolean): Promise<void> {
    await expect(this.locators.approvalSwitch).toHaveAttribute('aria-checked', String(on));
  }

  async expectDefaultCompany(on: boolean): Promise<void> {
    await expect(this.locators.defaultCompanySwitch).toHaveAttribute('aria-checked', String(on));
  }

  /** Admin view: the switch can be changed and no "administrator only" note is shown. */
  async expectApprovalEditable(): Promise<void> {
    await expect(this.locators.approvalSwitch).toBeEnabled();
    await expect(this.locators.approvalAdminOnlyNote).toBeHidden();
  }

  /** Non-admin view: the switch is disabled, the note says why, and nothing can be saved. */
  async expectApprovalReadOnly(): Promise<void> {
    await expect(this.locators.approvalSwitch).toBeDisabled();
    await expect(this.locators.approvalAdminOnlyNote).toBeVisible();
    await expect(this.locators.saveChangesButton).toBeDisabled();
  }

  async expectApprovalHelpText(): Promise<void> {
    await expect(this.locators.approvalDescription).toBeVisible();
    await expect(this.locators.approvalForwardOnlyNote).toBeVisible();
  }

  /** Leaves a form without saving. */
  async cancel(): Promise<void> {
    await this.locators.cancelButton.click();
    await expect(this.locators.listHeading).toBeVisible({ timeout: 30_000 });
  }

  /**
   * Picks the first option of a Radix select. A click while the popover is
   * still mounting can miss, so open-and-pick is retried until the select
   * shows a value.
   */
  private async pickFirst(combo: Locator): Promise<void> {
    await expect(async () => {
      if (!(await this.locators.option().first().isVisible())) await combo.click();
      await this.locators.option().first().click({ timeout: 5_000 });
      await expect(combo).not.toHaveText(/Select|^$/, { timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
  }

  /**
   * Creates a QA-AUTO company with the given approval setting. It is created
   * **inactive** so it never shows up in anyone's company pickers, and it is
   * never the default company, so no user falls under it.
   */
  async createQaCompany(code: string, name: string, approvalRequired: boolean): Promise<void> {
    await this.openNewCompanyForm();
    await this.locators.companyCode.fill(code);
    // Guards against the field silently truncating a longer code.
    await expect(this.locators.companyCode).toHaveValue(code);
    await this.locators.prefixCode.fill(code);
    await this.locators.companyName.fill(name);
    await this.locators.address.fill('QA-AUTO pw-hybrid-framework test data - safe to delete');
    await this.pickFirst(this.locators.primaryCurrency);
    await this.pickFirst(this.locators.secondaryCurrency);
    if ((await this.locators.active.isChecked()) === true) await this.locators.active.uncheck();
    await this.expectDefaultCompany(false);
    if (
      (await this.locators.approvalSwitch.getAttribute('aria-checked')) !== String(approvalRequired)
    ) {
      await this.locators.approvalSwitch.click();
    }
    await this.expectApprovalRequired(approvalRequired);
    await this.locators.createButton.click();
    await expect(this.locators.listHeading).toBeVisible({ timeout: 30_000 });
  }

  /** Flips the approval switch on the open (QA-owned) company and saves. */
  async setApprovalRequiredAndSave(on: boolean): Promise<void> {
    if ((await this.locators.approvalSwitch.getAttribute('aria-checked')) !== String(on)) {
      await this.locators.approvalSwitch.click();
    }
    await this.expectApprovalRequired(on);
    await this.locators.saveChangesButton.click();
    await expect(this.locators.listHeading).toBeVisible({ timeout: 30_000 });
  }
}
