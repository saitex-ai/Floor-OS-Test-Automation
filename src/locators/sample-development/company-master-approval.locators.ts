import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for the Company Master form
 * (/master-data/system-management/company?create=true and ?edit=<code>) —
 * only the parts the Master Data Approval stories need: the per-company
 * "Master Data Approval Required" switch (the story's factory-level
 * "Requires Master Approval" setting), the "Default company" switch and the
 * few fields a new QA company needs. No actions or assertions here, see
 * src/pages/sample-development/company-master-approval.page.ts.
 * Confirmed live on dev (2026-12-03).
 */
export class CompanyMasterApprovalLocators {
  readonly listHeading: Locator;

  readonly companyCode: Locator;
  readonly prefixCode: Locator;
  readonly companyName: Locator;
  readonly address: Locator;
  readonly active: Locator;
  readonly primaryCurrency: Locator;
  readonly secondaryCurrency: Locator;

  readonly approvalSwitch: Locator;
  readonly approvalDescription: Locator;
  readonly approvalForwardOnlyNote: Locator;
  readonly approvalAdminOnlyNote: Locator;
  readonly defaultCompanySwitch: Locator;

  readonly createButton: Locator;
  readonly saveChangesButton: Locator;
  readonly cancelButton: Locator;

  constructor(private readonly page: Page) {
    this.listHeading = page.getByRole('heading', { name: 'Company Master', level: 1 });

    this.companyCode = page.getByRole('textbox', { name: 'Company Code *' });
    this.prefixCode = page.getByRole('textbox', { name: 'Prefix Code *' });
    this.companyName = page.getByRole('textbox', { name: 'Company Name *' });
    this.address = page.getByRole('textbox', { name: 'Address *' });
    this.active = page.getByRole('checkbox', { name: 'Active', exact: true });
    // On a company with an active Costing Setup the accessible name gains a
    // trailing "Locked" — never the case for a brand-new QA company.
    this.primaryCurrency = page.getByRole('combobox', { name: 'Primary Currency *' });
    this.secondaryCurrency = page.getByRole('combobox', { name: 'Secondary Currency *' });

    this.approvalSwitch = page.getByRole('switch', { name: 'Master Data Approval Required' });
    this.approvalDescription = page.getByText(
      'New master values raised in this company are saved as Draft and wait for an approver.',
    );
    this.approvalForwardOnlyNote = page.getByText(
      'Applies to master records created from now on; existing Draft / Active / Rejected / Inactive records keep their state.',
    );
    // Shown only to non-admins (confirmed live: present for the merchandiser, absent for alice).
    this.approvalAdminOnlyNote = page.getByText('Only an administrator can change this setting.');
    this.defaultCompanySwitch = page.getByRole('switch', { name: 'Default company' });

    this.createButton = page.getByRole('button', { name: 'Create', exact: true });
    this.saveChangesButton = page.getByRole('button', { name: 'Save changes' });
    this.cancelButton = page.getByRole('button', { name: 'Cancel' });
  }

  /** The edit form's h1 — the company's name. */
  formHeading(name: string | RegExp): Locator {
    return this.page.getByRole('heading', { name, level: 1 });
  }

  /** An option in whichever select popover is open. */
  option(name?: string | RegExp): Locator {
    return name ? this.page.getByRole('option', { name }) : this.page.getByRole('option');
  }
}
