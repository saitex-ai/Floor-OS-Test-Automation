import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for the Role Master — Control Center → Access →
 * Permissions, one role at /admin/roles/<role> — as the Sample Development
 * permission cases read it. No actions or assertions here, see
 * src/pages/sample-development/role-master.page.ts.
 *
 * Confirmed live on dev (2026-12-03): a role's page has the tabs
 * "Details", "Associated roles <n>" (composite roles only) and
 * "Users in role". This file deliberately holds no locator for the page's
 * write controls ("Save", "Add associated roles", the row checkboxes):
 * the roles are shared by every tester and the suite only reads them.
 */
export class RoleMasterLocators {
  readonly associatedRolesTab: Locator;
  readonly associatedRolesPanel: Locator;
  readonly associatedRoleLinks: Locator;
  readonly notCompositeText: Locator;
  readonly associatedNextPage: Locator;

  constructor(private readonly page: Page) {
    this.associatedRolesTab = page.getByRole('tab', { name: /^Associated roles/ });
    this.associatedRolesPanel = page.getByRole('tabpanel', { name: /^Associated roles/ });
    // One link per granted role (the table's "Role" column).
    this.associatedRoleLinks = this.associatedRolesPanel.getByRole('table').getByRole('link');
    // The table pages 10 roles at a time; the pager (above and below it)
    // only renders when there is more than one page.
    this.associatedNextPage = this.associatedRolesPanel
      .getByRole('button', { name: 'Next page' })
      .first();
    this.notCompositeText = this.associatedRolesPanel.getByText(
      'Not a composite role — it grants only itself.',
    );
  }

  heading(role: string): Locator {
    return this.page.getByRole('heading', { name: role, level: 1, exact: true });
  }
}
