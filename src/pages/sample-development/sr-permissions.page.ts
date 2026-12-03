import { type Locator, type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { MODULES } from '../../config/modules';
import { SrPermissionsLocators } from '../../locators/sample-development/sr-permissions.locators';

/**
 * Seeded placeholder / broken master values on dev's shared data, plus
 * "Draft" masters (a Draft buyer or season puts the new SR on "Master
 * hold") — skipped when the create helper picks the first usable option.
 */
const AVOID_OPTIONS = [/\bDraft\b/, /BROKEN/i, /\bTEST\b/i, /AUTOMATION QA/i, /Deactivate/i];

const SR_ROOT = `${MODULES['sample-development'].path}/sample-requests`;

/**
 * SR creation entry points and Assignee eligibility (story "Roles &
 * Responsibilities — SR Creation & Assignment Permissions", ClickUp
 * z941abtz9j). Works for whichever user owns the page: the suite's alice
 * session or an extra login from loginAsUser().
 */
export class SrPermissionsPage extends BasePage {
  readonly locators: SrPermissionsLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new SrPermissionsLocators(page);
  }

  // ---------- List and creation routes ----------

  async openList(): Promise<void> {
    await this.gotoAuthenticated(MODULES['sample-development'].path);
    await expect(this.locators.listHeading).toBeVisible({ timeout: 45_000 });
  }

  async expectNewSampleRequestAvailable(): Promise<void> {
    await expect(this.locators.newSampleRequestButton).toBeVisible();
    await expect(this.locators.newSampleRequestButton).toBeEnabled();
    await expect(this.locators.moreOptionsButton).toBeEnabled();
  }

  /** "New sample request" is hidden or disabled, and so is its route menu. */
  async expectNewSampleRequestUnavailable(): Promise<void> {
    for (const button of [this.locators.newSampleRequestButton, this.locators.moreOptionsButton]) {
      if ((await button.count()) > 0) await expect(button).toBeDisabled();
    }
  }

  /** The "More options" route menu lists exactly Manual entry and AI assistant. */
  async expectRouteMenuOffersManualAndAi(): Promise<void> {
    await this.locators.moreOptionsButton.click();
    await expect(this.locators.manualEntryItem).toBeVisible();
    await expect(this.locators.aiAssistantItem).toBeVisible();
    await this.page.keyboard.press('Escape');
  }

  async openManualEntry(): Promise<void> {
    await this.locators.moreOptionsButton.click();
    await this.locators.manualEntryItem.click();
    await this.expectManualWizardOpen();
  }

  async openAiAssistant(): Promise<void> {
    await this.locators.moreOptionsButton.click();
    await this.locators.aiAssistantItem.click();
    await expect(this.page).toHaveURL(new RegExp(`${SR_ROOT}/new/ai$`), { timeout: 30_000 });
    await expect(this.locators.aiHeading).toBeVisible({ timeout: 30_000 });
    await expect(this.locators.aiUseManualFormButton).toBeVisible();
  }

  async expectManualWizardOpen(): Promise<void> {
    await expect(this.page).toHaveURL(new RegExp(`${SR_ROOT}/new$`), { timeout: 30_000 });
    await expect(this.locators.createHeading).toBeVisible({ timeout: 30_000 });
    await expect(this.locators.saveButton).toBeVisible();
  }

  /** Opens the manual wizard by URL (the direct-URL access case). */
  async gotoNewSampleRequestUrl(): Promise<void> {
    await this.gotoAuthenticated(`${SR_ROOT}/new`);
  }

  /**
   * After gotoNewSampleRequestUrl() as a user without SR creation: the
   * wizard must not come up. Waits for whichever happens first — the wizard
   * rendering, an access-denied / not-found message, or a redirect away
   * from /new — so a slow page can't pass by not having rendered yet.
   */
  async expectCreatePageBlocked(): Promise<void> {
    const denied = this.page.getByText(
      /access denied|not authori[sz]ed|permission|not allowed|forbidden|not found/i,
    );
    const outcome = await Promise.race([
      this.locators.createHeading
        .waitFor({ state: 'visible', timeout: 45_000 })
        .then(() => 'wizard' as const),
      denied
        .first()
        .waitFor({ state: 'visible', timeout: 45_000 })
        .then(() => 'denied' as const),
      this.page
        .waitForURL((url) => !url.pathname.endsWith('/sample-requests/new'), { timeout: 45_000 })
        .then(() => 'redirected' as const),
    ]).catch(() => 'nothing rendered' as const);
    expect(outcome, 'the SR creation wizard opened for a user without SR creation').not.toBe(
      'wizard',
    );
    await expect(this.locators.saveButton).toHaveCount(0);
  }

  // ---------- Assignee pickers (wizard header and Reassign dialog) ----------

  /** Display names in the open popover, e.g. "Alice Planner" (email dropped). */
  private async openSuggestionNames(): Promise<string[]> {
    await expect(this.locators.suggestions).toBeVisible();
    // The listbox fills from /sample-requests/assignees after it opens.
    await expect(this.locators.suggestionOptions.first()).toBeVisible({ timeout: 15_000 });
    const names = await this.locators.suggestionOptions.allInnerTexts();
    return names.map((n) => n.split('\n')[0]!.trim());
  }

  private async closePopover(): Promise<void> {
    await this.page.keyboard.press('Escape');
    await expect(this.locators.suggestions).toBeHidden();
  }

  /** Every person the wizard's Assignee dropdown offers. */
  async assigneeNames(): Promise<string[]> {
    await this.locators.assigneeCombobox.click();
    const names = await this.openSuggestionNames();
    await this.closePopover();
    return names;
  }

  /**
   * Types `term` into the open picker's search and confirms `displayName`
   * is not offered. Waits for the list to settle on either some options or
   * the empty state first, so an un-filtered list can't make this pass.
   */
  private async expectSearchDoesNotOffer(term: string, displayName: string): Promise<void> {
    await this.locators.pickerSearch.fill(term);
    await expect(this.locators.pickerSearch).toHaveValue(term);
    await expect(
      this.locators.suggestionOptions
        .first()
        .or(this.locators.suggestionsText('Nobody holds an eligible role yet')),
    ).toBeVisible();
    await expect(this.locators.suggestion(displayName)).toHaveCount(0);
  }

  /** Searches the wizard's Assignee dropdown for each person; none may be offered. */
  async expectAssigneeSearchExcludes(people: { search: string; name: string }[]): Promise<void> {
    await this.locators.assigneeCombobox.click();
    for (const p of people) await this.expectSearchDoesNotOffer(p.search, p.name);
    await this.closePopover();
  }

  /** Searches the wizard's Assignee dropdown and confirms `displayName` is offered. */
  async expectAssigneeSearchFinds(search: string, displayName: string): Promise<void> {
    await this.locators.assigneeCombobox.click();
    await this.locators.pickerSearch.fill(search);
    await expect(this.locators.suggestion(displayName)).toBeVisible({ timeout: 15_000 });
    await this.closePopover();
  }

  async expectAssigneeValue(displayName: string): Promise<void> {
    await expect(this.locators.assigneeCombobox).toContainText(displayName);
  }

  private async pickSuggestion(combobox: Locator, displayName: string): Promise<void> {
    await combobox.click();
    await this.locators.pickerSearch.fill(displayName);
    await this.locators.suggestion(displayName).click();
    await expect(combobox).toContainText(displayName);
  }

  // ---------- Creating a QA-tagged SR (manual entry) ----------

  /**
   * Picks the first usable option of a wizard lookup (see AVOID_OPTIONS).
   * The popover's list is still settling when it first renders (the same
   * race CreateSampleRequestPage.pick() documents), hence the short settle
   * wait and the check that the lookup's button took the value.
   */
  private async pickLookup(group: string): Promise<void> {
    const button = this.locators.lookupButton(group);
    await button.click();
    await expect(this.locators.suggestionOptions.first()).toBeVisible({ timeout: 15_000 });
    await this.page.waitForTimeout(500);
    const texts = await this.locators.suggestionOptions.allInnerTexts();
    const index = Math.max(
      0,
      texts.findIndex((t) => !AVOID_OPTIONS.some((p) => p.test(t))),
    );
    await this.locators.suggestionOptions.nth(index).click();
    await expect(this.locators.suggestions).toBeHidden();
    await expect(button).not.toHaveText(/^Search /);
  }

  /** Clicks Continue and waits for the wizard's "Step <n> of 8" line. */
  private async continueToStep(step: number): Promise<void> {
    await this.locators.continueButton.click();
    await expect(this.page.getByText(`Step ${step} of 8`)).toBeVisible({ timeout: 15_000 });
  }

  /**
   * Creates a Sample Request through Manual entry with the first usable
   * master values, `assignee` as Assignee (defaults to the logged-in user)
   * and `tag` in Step 6's free-text "Art style", then saves it. Returns the
   * new SR id (e.g. "Sample_2026_0133"). Confirmed live on dev 2026-12-03:
   * the 10 mandatory fields are Buyer, Season, Style code (fills Style
   * name), Deliverable type, Product type, Type of sample, Wash level, Wash
   * code, Fabric and Buyer delivery date, plus one size row with a Buyer
   * quantity; Steps 1, 3 and 5-8 can be left as they are.
   */
  async createQaSampleRequest(tag: string, assignee?: string): Promise<string> {
    await this.openList();
    await this.openManualEntry();
    await this.pickLookup('Buyer');
    await this.pickLookup('Season');
    if (assignee) await this.pickSuggestion(this.locators.assigneeCombobox, assignee);

    await this.continueToStep(2);
    for (const group of [
      'Style code',
      'Deliverable type',
      'Product type',
      'Type of sample',
      'Wash level',
      'Wash code',
      'Fabric',
    ]) {
      await this.pickLookup(group);
    }
    // Buyer delivery date: the 8th selectable day (a week ahead), moving to
    // next month near a month's end. A day only sticks after "Apply".
    await this.locators.buyerDeliveryDateButton.click();
    await expect(this.locators.calendarEnabledDays.first()).toBeVisible();
    if ((await this.locators.calendarEnabledDays.count()) < 9) {
      await this.locators.calendarNextMonth.click();
    }
    await this.locators.calendarEnabledDays.nth(7).click();
    await this.locators.calendarApply.click();
    await expect(this.locators.buyerDeliveryDateButton).not.toContainText('Pick date');

    await this.continueToStep(3);
    await this.continueToStep(4);
    await this.pickLookup('Inseam');
    await this.locators.waistChips.first().click();
    await this.locators.addSizeButton.click();
    await this.locators.buyerQuantity.first().fill('2');

    await this.continueToStep(5);
    await this.continueToStep(6);
    await this.locators.artStyle.fill(tag);
    await this.continueToStep(7);
    await this.continueToStep(8);

    await this.locators.saveButton.click();
    await this.locators.confirmSubmitButton.click();
    await expect(this.page).toHaveURL(new RegExp(`${SR_ROOT}/Sample_\\d{4}_\\d+$`), {
      timeout: 45_000,
    });
    return this.page.url().split('/').pop()!;
  }

  // ---------- SR detail: Reassign ----------

  async openSampleRequest(id: string): Promise<void> {
    await this.gotoAuthenticated(`${SR_ROOT}/${id}`);
    await expect(this.page.getByRole('heading', { name: 'Request', level: 3 })).toBeVisible({
      timeout: 45_000,
    });
  }

  async expectDetailAssignee(displayName: string): Promise<void> {
    await expect(this.locators.detailMain).toContainText(new RegExp(`Assignee\\s*${displayName}`));
  }

  async openReassign(): Promise<void> {
    await this.locators.reassignButton.click();
    await expect(this.locators.reassignDialog).toBeVisible();
  }

  /** Every person the Reassign dialog's "New assignee" dropdown offers. */
  async reassignNames(): Promise<string[]> {
    await this.locators.newAssigneeCombobox.click();
    const names = await this.openSuggestionNames();
    await this.closePopover();
    return names;
  }

  async expectReassignSearchExcludes(people: { search: string; name: string }[]): Promise<void> {
    await this.locators.newAssigneeCombobox.click();
    for (const p of people) await this.expectSearchDoesNotOffer(p.search, p.name);
    await this.closePopover();
  }

  /** Picks `displayName` as New assignee, hands over, and waits for the dialog to close. */
  async handOverTo(displayName: string): Promise<void> {
    await this.pickSuggestion(this.locators.newAssigneeCombobox, displayName);
    await expect(this.locators.handOverButton).toBeEnabled();
    await this.locators.handOverButton.click();
    await expect(this.locators.reassignDialog).toBeHidden({ timeout: 30_000 });
  }
}
