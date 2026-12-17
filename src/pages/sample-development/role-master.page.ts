import { type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { RoleMasterLocators } from '../../locators/sample-development/role-master.locators';

/**
 * The Role Master (Control Center → Access → Permissions, /admin/roles),
 * read-only. On dev the story's "Can create Sample Request" flag is the
 * capability role `sd.request.create`, granted by being an associated
 * (composite) role of a job role — confirmed live 2026-12-03. Its own
 * description: "create a sample request (the wizard and the master
 * dropdowns it calls). Also what makes a person eligible to be an
 * Assignee."
 *
 * Never add write actions here: roles are shared by every tester.
 */
export class RoleMasterPage extends BasePage {
  readonly locators: RoleMasterLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new RoleMasterLocators(page);
  }

  async openRole(role: string): Promise<void> {
    await this.gotoAuthenticated(`/admin/roles/${encodeURIComponent(role)}`);
    await expect(this.locators.heading(role)).toBeVisible({ timeout: 45_000 });
  }

  /**
   * Every role `role` grants (its "Associated roles" tab), or [] when it
   * isn't a composite. The table shows 10 roles per page, so this pages
   * through with "Next page" (navigation only) and checks the total
   * against the tab's own count, so a half-rendered page can't hide a role.
   */
  async associatedRoles(role: string): Promise<string[]> {
    await this.openRole(role);
    const l = this.locators;
    await l.associatedRolesTab.click();
    // The tab label gains its count ("Associated roles 16") only once the
    // composites have loaded; a non-composite shows its own message instead.
    await expect(
      l.associatedRolesTab.filter({ hasText: /\d+\s*$/ }).or(l.notCompositeText),
    ).toBeVisible({
      timeout: 20_000,
    });
    const label = (await l.associatedRolesTab.innerText()).trim();
    const expected = Number(label.match(/(\d+)\s*$/)?.[1] ?? 0);
    if (expected === 0) {
      await expect(l.notCompositeText).toBeVisible();
      return [];
    }
    const names: string[] = [];
    for (;;) {
      await expect(l.associatedRoleLinks.first()).toBeVisible({ timeout: 20_000 });
      names.push(...(await l.associatedRoleLinks.allInnerTexts()).map((t) => t.trim()));
      // No pager at all when every role fits on one page.
      if ((await l.associatedNextPage.count()) === 0 || (await l.associatedNextPage.isDisabled())) {
        break;
      }
      const firstOnPage = await l.associatedRoleLinks.first().innerText();
      await l.associatedNextPage.click();
      await expect(l.associatedRoleLinks.first()).not.toHaveText(firstOnPage);
    }
    expect(names, `${role}: associated roles read across every page`).toHaveLength(expected);
    return names;
  }
}
