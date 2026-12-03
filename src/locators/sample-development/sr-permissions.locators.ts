import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for the SR creation entry points and the SR
 * Assignee pickers (story "Roles & Responsibilities — SR Creation &
 * Assignment Permissions", ClickUp z941abtz9j) — no actions or assertions
 * here, see src/pages/sample-development/sr-permissions.page.ts for those.
 *
 * Confirmed against dev on 2026-12-03:
 * - Sample Requests list: a "New sample request" split button (the main
 *   part opens the manual wizard) plus "More options", a menu with
 *   "Manual entry" and "AI assistant". There is no Buyer portal route.
 * - Create wizard (/sample-development/sample-requests/new): the request
 *   header's "Assignee" combobox ("Defaults to you. Only the people listed
 *   here can own a request."). Every lookup on the wizard — Buyer, Season,
 *   Style code, ... — is now a group with one button that opens the same
 *   search popover as the Assignee: an unnamed dialog holding a search
 *   combobox and a "Suggestions" listbox.
 * - SR detail page: "Reassign" opens a "Reassign <SR id>" dialog with a
 *   "New assignee" combobox (same popover) and a "Hand over" button.
 *
 * Kept separate from create-sample-request.locators.ts on purpose: that
 * pair belongs to the manual-wizard story and is being reworked in
 * parallel; this file only holds what the permission cases need.
 */
export class SrPermissionsLocators {
  // List
  readonly listHeading: Locator;
  readonly newSampleRequestButton: Locator;
  readonly moreOptionsButton: Locator;
  readonly manualEntryItem: Locator;
  readonly aiAssistantItem: Locator;

  // AI assistant route (/sample-development/sample-requests/new/ai)
  readonly aiHeading: Locator;
  readonly aiUseManualFormButton: Locator;

  // Manual wizard
  readonly createHeading: Locator;
  readonly assigneeCombobox: Locator;
  readonly pickerSearch: Locator;
  readonly suggestions: Locator;
  readonly suggestionOptions: Locator;
  readonly continueButton: Locator;
  readonly buyerDeliveryDateButton: Locator;
  readonly calendar: Locator;
  readonly calendarEnabledDays: Locator;
  readonly calendarNextMonth: Locator;
  readonly calendarApply: Locator;
  readonly waistChips: Locator;
  readonly addSizeButton: Locator;
  readonly buyerQuantity: Locator;
  readonly artStyle: Locator;
  readonly saveButton: Locator;
  readonly confirmSubmitButton: Locator;

  // SR detail
  readonly reassignButton: Locator;
  readonly reassignDialog: Locator;
  readonly newAssigneeCombobox: Locator;
  readonly handOverButton: Locator;
  readonly detailMain: Locator;

  constructor(private readonly page: Page) {
    this.listHeading = page.getByRole('heading', { name: 'Sample Requests', level: 1 });
    this.newSampleRequestButton = page.getByRole('button', {
      name: 'New sample request',
      exact: true,
    });
    this.moreOptionsButton = page.getByRole('button', { name: 'More options', exact: true });
    this.manualEntryItem = page.getByRole('menuitem', { name: /^Manual entry/ });
    this.aiAssistantItem = page.getByRole('menuitem', { name: /^AI assistant/ });

    this.aiHeading = page.getByRole('heading', { name: 'New sample request', level: 1 });
    this.aiUseManualFormButton = page.getByRole('button', { name: 'Use the manual form' });

    this.createHeading = page.getByRole('heading', { name: 'Create sample request', level: 1 });
    this.assigneeCombobox = page.getByRole('combobox', { name: 'Assignee', exact: true });
    this.suggestions = page.getByRole('listbox', { name: 'Suggestions' });
    // The popover's own search box: an unnamed combobox inside the
    // unnamed dialog that also holds the "Suggestions" listbox.
    this.pickerSearch = page
      .getByRole('dialog')
      .filter({ has: this.suggestions })
      .getByRole('combobox');
    this.suggestionOptions = this.suggestions.getByRole('option');
    this.continueButton = page.getByRole('button', { name: 'Continue', exact: true });
    this.buyerDeliveryDateButton = page.getByRole('button', { name: 'Buyer delivery date *' });
    this.calendar = page.getByRole('dialog', { name: 'Choose a date' });
    this.calendarEnabledDays = this.calendar
      .getByRole('grid')
      .getByRole('button', { disabled: false });
    this.calendarNextMonth = this.calendar.getByRole('button', { name: 'Next month' });
    // A picked day only lands in the field once "Apply" is clicked.
    this.calendarApply = this.calendar.getByRole('button', { name: 'Apply', exact: true });
    // Scoped to the chip container: the Inseam lookup's own button shows the
    // same bare number once an inseam is picked.
    this.waistChips = page.getByTestId('waist-chips').getByRole('button');
    this.addSizeButton = page.getByRole('button', { name: 'Add size', exact: true });
    this.buyerQuantity = page.getByRole('textbox', { name: 'Buyer quantity' });
    this.artStyle = page.getByRole('textbox', { name: 'Art style' });
    this.saveButton = page.getByRole('button', { name: 'Save & trigger', exact: true });
    this.confirmSubmitButton = page.getByRole('button', { name: 'Yes, submit', exact: true });

    this.reassignButton = page.getByRole('button', { name: 'Reassign', exact: true });
    this.reassignDialog = page.getByRole('dialog', { name: /^Reassign / });
    this.newAssigneeCombobox = this.reassignDialog.getByRole('combobox', { name: 'New assignee' });
    this.handOverButton = this.reassignDialog.getByRole('button', { name: 'Hand over' });
    // The SR detail page's content (its "Request" card lists Sample request
    // ID, Buyer, Season, Assignee, ...). The shell wraps it in a second <main>.
    this.detailMain = page
      .locator('main[data-scroll-root]')
      .filter({ has: page.getByRole('heading', { name: 'Request', level: 3 }) });
  }

  /** The one button of a wizard lookup group, e.g. "Buyer", "Style code", "Inseam". */
  lookupButton(group: string): Locator {
    return this.page.getByRole('group', { name: group, exact: true }).getByRole('button').first();
  }

  /** A person in the open Assignee / New assignee popover, by display name. */
  suggestion(displayName: string): Locator {
    return this.suggestions.getByRole('option', { name: new RegExp(`^${displayName}\\b`) });
  }

  /** The popover's empty state, e.g. "Nobody holds an eligible role yet". */
  suggestionsText(text: string | RegExp): Locator {
    return this.suggestions.getByText(text);
  }
}
