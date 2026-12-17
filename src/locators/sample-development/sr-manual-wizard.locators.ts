import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for the "Create sample request" wizard as it renders
 * on dev since the Sprint 3 changes (confirmed live 2026-12-03) — no actions
 * or assertions here, see src/pages/sample-development/sr-manual-wizard.page.ts.
 *
 * Every master-data lookup (Buyer, Season, Style code, Fabric, Inseam, ...)
 * is a labelled `group` holding a trigger button ("Search buyers...") that
 * swaps to an unnamed search combobox while open, with its options in a
 * "Suggestions" listbox inside a popover dialog. CreateSampleRequestLocators
 * keeps the short create flow's own property names on top of the same shape;
 * this file covers every step's fields for the story-level spec.
 */
export class SrManualWizardLocators {
  readonly heading: Locator;
  readonly intro: Locator;
  readonly main: Locator;

  // Request header
  readonly requestDetails: Locator;
  readonly assignee: Locator;
  readonly assigneeHelp: Locator;

  // Lookup popover (one open at a time)
  readonly suggestions: Locator;
  readonly suggestionOptions: Locator;
  readonly lookupPopover: Locator;
  readonly addNewValue: Locator;

  // Styles switcher
  readonly addStyleButton: Locator;
  readonly styleGapIcons: Locator;

  // Left rail
  readonly rail: Locator;
  readonly railButtons: Locator;
  readonly completion: Locator;

  // Current step panel
  readonly stepEyebrow: Locator;
  readonly stepTitle: Locator;
  readonly stepPosition: Locator;
  readonly backButton: Locator;
  readonly continueButton: Locator;
  readonly summaryBar: Locator;

  // Step 1 — Techpack
  readonly techpackAnswer: Locator;
  readonly noTechpackNote: Locator;
  readonly techpackUploadButton: Locator;
  readonly techpackPrefillNote: Locator;
  readonly downloadFileButton: Locator;
  readonly removeFileButton: Locator;
  readonly fileInputs: Locator;

  // Step 2 — Style details
  readonly buyerDeliveryDate: Locator;
  readonly internalDeliveryDate: Locator;
  readonly internalDateHelp: Locator;
  readonly datePicker: Locator;
  readonly datePickerGrid: Locator;
  readonly datePickerInput: Locator;
  readonly datePickerApply: Locator;
  readonly paymentForGarment: Locator;

  // Step 3 — BOM details
  readonly addMaterialButton: Locator;
  readonly bomTable: Locator;

  // Step 4 — Sizes & quantity
  readonly waistChips: Locator;
  readonly addSizesButton: Locator;
  readonly sizesTable: Locator;
  readonly moRuleInForce: Locator;
  readonly styleTotal: Locator;

  // Step 5 — Leg tube
  readonly legTubeRequired: Locator;
  readonly legTubeLockedNote: Locator;
  readonly ltBuyerQuantity: Locator;
  readonly saitexLtQuantity: Locator;

  // Step 6 — Additional info
  readonly artStyle: Locator;
  readonly buyerUrl: Locator;
  readonly referenceGarment: Locator;
  readonly referenceImageLabel: Locator;

  // Step 7 — 3D view
  readonly view3dRequired: Locator;
  readonly view3dWhatIsRequired: Locator;
  readonly view3dRequestedBy: Locator;
  readonly view3dPayment: Locator;
  readonly view3dPurpose: Locator;
  readonly view3dDeliveryDate: Locator;
  readonly view3dWhatToSee: Locator;
  readonly view3dNote: Locator;

  // Step 8 — Costing request
  readonly costingRequired: Locator;
  readonly costingAlert: Locator;

  // Save
  readonly saveButton: Locator;
  readonly cancelButton: Locator;
  readonly confirmDialog: Locator;
  readonly confirmSubmitButton: Locator;
  readonly toasts: Locator;

  constructor(private readonly page: Page) {
    // The wizard renders inside the shell's own <main>, so the panel is the inner one.
    this.main = page.getByRole('main').getByRole('main');
    this.heading = page.getByRole('heading', { name: 'Create sample request', level: 1 });
    this.intro = page.getByText(
      'One request, one buyer and season — then as many styles as you need, each with its own techpacks and size breakdown.',
    );

    this.requestDetails = page.getByRole('region', { name: 'Request details' });
    this.assignee = page.getByRole('combobox', { name: 'Assignee' });
    this.assigneeHelp = page.getByText(
      'Defaults to you. Only the people listed here can own a request.',
    );

    // A closing popover can linger in the DOM for a moment next to the one just
    // opened (seen live: two "Suggestions" listboxes), so take the newest visible one.
    this.suggestions = page
      .getByRole('listbox', { name: 'Suggestions' })
      .filter({ visible: true })
      .last();
    this.suggestionOptions = this.suggestions.getByRole('option');
    this.lookupPopover = page.getByRole('dialog').filter({ has: this.suggestions });
    this.addNewValue = this.lookupPopover.getByRole('button', { name: 'Add new value' });

    this.addStyleButton = this.main.getByRole('button', { name: 'Add style', exact: true });
    this.styleGapIcons = this.main.getByRole('img', { name: 'This style has unresolved gaps' });

    this.rail = page.getByRole('navigation', { name: 'Wizard steps' });
    this.railButtons = this.rail.getByRole('button');
    this.completion = this.rail.getByText(/% complete/);

    this.stepEyebrow = this.main.getByText(/^Step \d+ of \d+ · /);
    this.stepTitle = this.main.getByRole('heading', { level: 2 });
    this.stepPosition = this.main.getByText(/^Style \d+ of \d+/);
    this.backButton = this.main.getByRole('button', { name: 'Back', exact: true });
    this.continueButton = this.main.getByRole('button', { name: 'Continue', exact: true });
    this.summaryBar = page.getByTestId('draft-summary');

    this.techpackAnswer = page.getByRole('radiogroup', {
      name: 'I have a techpack for this style',
    });
    this.noTechpackNote = this.main.getByText(/^No techpack for this style — /);
    this.techpackUploadButton = this.main.getByRole('button', {
      name: /^Drop this style's techpack or browse/,
    });
    this.techpackPrefillNote = this.main.getByText(/^Prefilled from this techpack/);
    this.downloadFileButton = this.main.getByRole('button', { name: 'Download', exact: true });
    this.removeFileButton = this.main.getByRole('button', { name: 'Remove', exact: true });
    this.fileInputs = this.main.locator('input[type="file"]');

    this.buyerDeliveryDate = page.getByRole('button', { name: 'Buyer delivery date *' });
    this.internalDeliveryDate = page.getByRole('button', {
      name: 'Internal delivery date',
      exact: true,
    });
    this.internalDateHelp = this.main.getByText('Defaults to 14 days after the request date.');
    this.datePicker = page.getByRole('dialog', { name: 'Choose a date' });
    this.datePickerGrid = this.datePicker.getByRole('grid');
    this.datePickerInput = this.datePicker.getByRole('textbox', { name: 'Date' });
    this.datePickerApply = this.datePicker.getByRole('button', { name: 'Apply' });
    this.paymentForGarment = page.getByRole('group', { name: 'Payment for garment *' });

    this.addMaterialButton = this.main.getByRole('button', { name: 'Add material', exact: true });
    this.bomTable = this.main.getByRole('table', { name: 'BOM details' });

    this.waistChips = page.getByTestId('waist-chips').getByRole('button');
    this.addSizesButton = this.main.getByRole('button', { name: /^Add (size|\d+ sizes)$/ });
    this.sizesTable = this.main.getByRole('table', { name: 'Sizes and quantities' });
    this.moRuleInForce = this.main.getByText(/^MO rule in force: /);
    this.styleTotal = page.getByTestId('size-count').locator('..');

    this.legTubeRequired = page.getByRole('radiogroup', { name: 'Leg tube required' });
    this.legTubeLockedNote = this.main.getByText(
      'Locked to Yes - the leg tube is the deliverable for this style',
    );
    this.ltBuyerQuantity = page.getByRole('spinbutton', { name: 'LT buyer quantity' });
    this.saitexLtQuantity = page.getByRole('spinbutton', { name: 'Saitex LT quantity' });

    this.artStyle = page.getByRole('textbox', { name: 'Art style' });
    this.buyerUrl = page.getByRole('textbox', { name: 'URL / website from buyer' });
    this.referenceGarment = page.getByRole('radiogroup', { name: 'Reference garment provided' });
    this.referenceImageLabel = this.main.getByText('Image of the reference garment *', {
      exact: true,
    });

    this.view3dRequired = page.getByRole('radiogroup', { name: '3D view required? *' });
    this.view3dWhatIsRequired = page.getByRole('radiogroup', {
      name: 'What is required for this style? *',
    });
    this.view3dRequestedBy = page.getByRole('radiogroup', { name: 'Requested by *' });
    this.view3dPayment = page.getByRole('radiogroup', { name: 'Payment details *' });
    this.view3dPurpose = page.getByRole('combobox', { name: 'What is this for? *' });
    this.view3dDeliveryDate = page.getByRole('button', { name: 'Requested delivery date *' });
    this.view3dWhatToSee = page.getByRole('group', { name: 'What do you want to see? *' });
    this.view3dNote = page.getByRole('textbox', { name: 'Note to the 3D team *' });

    this.costingRequired = page.getByRole('radiogroup', {
      name: 'Costing required for this style',
    });
    this.costingAlert = this.main.getByRole('alert');

    this.saveButton = this.main.getByRole('button', { name: 'Save & trigger', exact: true });
    this.cancelButton = this.main.getByRole('button', { name: 'Cancel', exact: true });
    this.confirmDialog = page.getByRole('dialog', { name: 'Submit this sample request?' });
    this.confirmSubmitButton = this.confirmDialog.getByRole('button', { name: 'Yes, submit' });
    this.toasts = page.getByRole('region', { name: /^Notifications/ }).getByRole('listitem');
  }

  /** A master-data lookup on the wizard, by its label, e.g. "Buyer", "Style code", "Inseam". */
  lookup(name: string): Locator {
    return this.page.getByRole('group', { name, exact: true });
  }

  /** The lookup's trigger button; its text is the picked value, or "Search …" when empty. */
  lookupTrigger(name: string): Locator {
    return this.lookup(name).getByRole('button').first();
  }

  /** The search box a lookup swaps to while its popover is open. */
  lookupSearch(name: string): Locator {
    return this.lookup(name).getByRole('combobox');
  }

  /** A field's visible label (plain text, with " *" when mandatory). */
  fieldLabel(text: string): Locator {
    return this.main.getByText(text, { exact: true });
  }

  /** A rail step, by its key: techpack, style, bom, size, legtube, additional, view3d, costing. */
  railStep(key: string): Locator {
    return this.page.getByTestId(`step-${key}`);
  }

  /** A style pill on the styles switcher, by its label (style code, or "New style"). */
  stylePill(label: string): Locator {
    return this.page
      .locator('[data-testid^="style-pill-"]')
      .filter({ hasText: new RegExp(`^\\s*\\d*\\s*${escapeRe(label)}\\s*$`) });
  }

  /** The n-th style pill (0-based, as dev numbers its test ids). */
  stylePillAt(index: number): Locator {
    return this.page.getByTestId(`style-pill-${index}`);
  }

  /** The x on a style pill — only rendered while more than one style exists. */
  removeStyleButton(label: string): Locator {
    return this.main.getByRole('button', { name: `Remove ${label}`, exact: true });
  }

  /** A waist chip under the Inseam lookup, e.g. "32". */
  waistChip(waist: string): Locator {
    return this.page.getByTestId(`waist-${waist}`);
  }

  /** A size row, by its "<waist> × <inseam>" label. */
  sizeRow(label: string): Locator {
    return this.sizesTable.getByRole('row').filter({ hasText: label });
  }

  /** An inline validation message under a field, e.g. "Season is required.". */
  message(text: string | RegExp): Locator {
    return this.main.getByText(text);
  }

  /** A day button in the open date picker, e.g. "Thursday, December 3rd, 2026" (prefix match). */
  calendarDay(accessibleName: string | RegExp): Locator {
    return this.datePickerGrid.getByRole('button', { name: accessibleName });
  }

  option(name: string | RegExp): Locator {
    return this.page.getByRole('option', { name });
  }
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
